/**
 * Custom Browser Testing Library
 * Uses Node.js subprocess to run Playwright (works around Bun limitation)
 */

import { spawn } from 'child_process';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { info, warn, error as logError } from '../../utils/logger.js';
import { config } from '../../utils/config.js';

/**
 * Execute browser test in Node.js subprocess
 * @param {Object} testCase - Test case
 * @param {string} url - URL to test
 * @param {Object} server - Server instance
 * @returns {Promise<Object>} Test result
 */
export async function runCustomBrowserTest(testCase, url, server) {
  info(`Running browser test: ${testCase.name}`);

  const startTime = Date.now();
  const testFile = join(config.TEMP_DIR, `test-${testCase.id}-${Date.now()}.js`);
  const resultFile = join(config.TEMP_DIR, `result-${testCase.id}-${Date.now()}.json`);

  // Create standalone Node.js test script
  const testScript = `
const { chromium } = require('playwright');
const fs = require('fs');

async function runTest() {
  const result = {
    testId: '${testCase.id}',
    passed: false,
    stepResults: [],
    consoleLogs: [],
    browserLogs: [],
    networkErrors: [],
    error: null,
    screenshot: null,
    duration: 0
  };

  const startTime = Date.now();
  let browser = null;
  let page = null;

  try {
    // Launch browser
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 375, height: 667 }, // Mobile viewport
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15'
    });
    
    page = await context.newPage();

    // Capture console logs
    page.on('console', msg => {
      result.consoleLogs.push({
        type: msg.type(),
        text: msg.text(),
        timestamp: new Date().toISOString()
      });
    });

    // Capture page errors
    page.on('pageerror', error => {
      result.browserLogs.push({
        type: 'error',
        message: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString()
      });
    });

    // Capture network failures
    page.on('requestfailed', request => {
      result.networkErrors.push({
        url: request.url(),
        method: request.method(),
        failure: request.failure()?.errorText,
        timestamp: new Date().toISOString()
      });
    });

    // Navigate to URL
    await page.goto('${url}', { waitUntil: 'networkidle', timeout: 30000 });

    // Execute test steps
    const steps = ${JSON.stringify(testCase.steps)};
    
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const stepResult = { step, success: false, error: null };

      try {
        // Parse step and execute action
        if (step.includes('click') || step.includes('Click')) {
          // Extract selector or text
          const match = step.match(/["']([^"']+)["']|button[^.]*|toggle[^.]*|link[^.]*/i);
          if (match) {
            const target = match[1] || match[0];
            const cleanTarget = target.replace(/^(the|a|an)\\s+/i, '').trim();
            
            // Try multiple selector strategies
            let clicked = false;
            const selectors = [
              \`text=\${cleanTarget}\`,
              \`button:has-text("\${cleanTarget}")\`,
              \`[aria-label*="\${cleanTarget}" i]\`,
              \`[title*="\${cleanTarget}" i]\`,
              \`.\\${cleanTarget.replace(/\\s+/g, '-')}\`,
              \`#\\${cleanTarget.replace(/\\s+/g, '-')}\`
            ];
            
            for (const selector of selectors) {
              try {
                await page.click(selector, { timeout: 2000 });
                clicked = true;
                break;
              } catch {}
            }
            
            if (!clicked) {
              throw new Error(\`Could not find element to click: \${cleanTarget}\`);
            }
          } else {
            throw new Error(\`Could not parse click target from: \${step}\`);
          }
          stepResult.success = true;
        } 
        else if (step.includes('type') || step.includes('enter') || step.includes('Enter') || step.includes('input')) {
          const match = step.match(/["']([^"']+)["']/g);
          if (match && match.length >= 2) {
            const selector = match[0].replace(/["']/g, '');
            const text = match[1].replace(/["']/g, '');
            
            // Find input field
            const inputs = await page.locator('input:visible, textarea:visible').all();
            if (inputs.length > 0) {
              await inputs[0].fill(text, { timeout: 5000 });
            } else {
              throw new Error(\`No visible input fields found\`);
            }
          } else if (match && match.length === 1) {
            // Just text to type, find first visible input
            const text = match[0].replace(/["']/g, '');
            const inputs = await page.locator('input:visible, textarea:visible').all();
            if (inputs.length > 0) {
              await inputs[0].fill(text, { timeout: 5000 });
            } else {
              throw new Error(\`No visible input fields found\`);
            }
          } else {
            throw new Error(\`Could not parse input from: \${step}\`);
          }
          stepResult.success = true;
        }
        else if (step.includes('verify') || step.includes('Verify') || step.includes('see') || step.includes('should')) {
          const match = step.match(/["']([^"']+)["']|verify (.+)|see (.+)|should (.+)/i);
          if (match) {
            const target = match[1] || match[2] || match[3] || match[4];
            const cleanTarget = target.replace(/^(that|the|a|an)\\s+/i, '').replace(/\\.$/, '').trim();
            
            // Try to find the element
            try {
              await page.waitForSelector(\`text=\${cleanTarget}\`, { timeout: 5000 });
            } catch {
              // Try checking if any element with partial text exists
              const found = await page.locator(\`text=/.*\${cleanTarget}.*/i\`).count();
              if (found === 0) {
                throw new Error(\`Could not verify: \${cleanTarget}\`);
              }
            }
          } else {
            throw new Error(\`Could not parse verification from: \${step}\`);
          }
          stepResult.success = true;
        }
        else if (step.includes('wait') || step.includes('Wait')) {
          await page.waitForTimeout(1000);
          stepResult.success = true;
        }
        else if (step.includes('load') || step.includes('Load') || step.includes('navigate') || step.includes('Navigate') || step.includes('open') || step.includes('Open')) {
          // Page already loaded, just wait for any dynamic content
          await page.waitForLoadState('networkidle', { timeout: 5000 });
          stepResult.success = true;
        }
        else if (step.includes('locate') || step.includes('Locate') || step.includes('find') || step.includes('Find')) {
          // Try to locate the element mentioned
          const match = step.match(/["']([^"']+)["']|locate (.+)|find (.+)/i);
          if (match) {
            const target = match[1] || match[2] || match[3];
            const cleanTarget = target.replace(/^(the|a|an)\\s+/i, '').replace(/\\.$/, '').trim();
            
            // Check if element exists
            const count = await page.locator(\`text=/.*\${cleanTarget}.*/i\`).count();
            if (count === 0) {
              throw new Error(\`Could not locate: \${cleanTarget}\`);
            }
          } else {
            throw new Error(\`Could not parse locate target from: \${step}\`);
          }
          stepResult.success = true;
        }
        else {
          // Unknown step type, try to wait and see if anything happens
          await page.waitForTimeout(500);
          stepResult.success = true;
          stepResult.warning = 'Step type not recognized, only waited';
        }
      } catch (error) {
        stepResult.success = false;
        stepResult.error = error.message;
      }

      result.stepResults.push(stepResult);

      if (!stepResult.success) {
        break; // Stop on first failure
      }
    }

    // Check if all steps passed
    result.passed = result.stepResults.every(r => r.success);

    // Take screenshot
    const screenshot = await page.screenshot({ fullPage: true, encoding: 'base64' });
    result.screenshot = \`data:image/png;base64,\${screenshot}\`;

    await browser.close();

  } catch (error) {
    result.passed = false;
    result.error = error.message;
    result.stack = error.stack;
    
    if (browser) {
      try { await browser.close(); } catch {}
    }
  }

  result.duration = Date.now() - startTime;
  
  // Write result to file
  fs.writeFileSync('${resultFile}', JSON.stringify(result, null, 2));
}

runTest().catch(error => {
  fs.writeFileSync('${resultFile}', JSON.stringify({
    testId: '${testCase.id}',
    passed: false,
    error: error.message,
    stack: error.stack
  }, null, 2));
  process.exit(1);
});
`;

  // Write test script
  writeFileSync(testFile, testScript);

  // Run in Node.js subprocess
  return new Promise((resolve) => {
    const nodeProcess = spawn('node', [testFile], {
      cwd: process.cwd(),
      env: process.env
    });

    let stdout = '';
    let stderr = '';

    nodeProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    nodeProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    nodeProcess.on('close', (code) => {
      // Read result file
      let result;
      try {
        if (existsSync(resultFile)) {
          result = JSON.parse(readFileSync(resultFile, 'utf-8'));
        } else {
          result = {
            testId: testCase.id,
            passed: false,
            error: 'Test result file not created',
            stdout,
            stderr
          };
        }
      } catch (error) {
        result = {
          testId: testCase.id,
          passed: false,
          error: `Failed to read result: ${error.message}`,
          stdout,
          stderr
        };
      }

      // Add server logs
      result.serverLogs = server?.getLogs() || { stdout: [], stderr: [] };

      resolve(result);
    });

    // Timeout after 60 seconds
    setTimeout(() => {
      nodeProcess.kill();
      resolve({
        testId: testCase.id,
        passed: false,
        error: 'Test timeout (60s)',
        duration: Date.now() - startTime,
        serverLogs: server?.getLogs() || { stdout: [], stderr: [] }
      });
    }, 60000);
  });
}

/**
 * Run multiple browser tests
 * @param {Array} testCases - Array of test cases
 * @param {string} url - Base URL
 * @param {Object} server - Server instance
 * @returns {Promise<Array>} Test results
 */
export async function runCustomBrowserTests(testCases, url, server) {
  const results = [];

  for (const testCase of testCases) {
    // Check server health
    if (!server.isAlive()) {
      info('Server died, stopping tests');
      results.push({
        testId: testCase.id,
        passed: false,
        error: 'Server is not running',
        serverLogs: server.getLogs()
      });
      break;
    }

    const result = await runCustomBrowserTest(testCase, url, server);
    results.push(result);

    // Stop on first failure
    if (!result.passed) {
      break;
    }
  }

  return results;
}

