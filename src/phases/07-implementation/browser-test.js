import { Stagehand } from '@browserbasehq/stagehand';
import { info, warn, error as logError } from '../../utils/logger.js';
import { join } from 'path';

/**
 * Initialize Stagehand browser
 * @returns {Promise<Object>} Stagehand instance
 */
async function initBrowser() {
  const stagehand = new Stagehand({
    env: 'LOCAL',
    verbose: 0,
    debugDom: false
  });

  await stagehand.init();
  return stagehand;
}

/**
 * Execute a single test step
 * @param {Object} stagehand - Stagehand instance
 * @param {string} step - Test step description
 * @returns {Promise<Object>} Step result
 */
async function executeStep(stagehand, step) {
  try {
    // Use AI to execute the step
    await stagehand.act({ action: step });
    return { success: true, step };
  } catch (error) {
    return { success: false, step, error: error.message };
  }
}

/**
 * Run a browser test for a feature
 * @param {Object} testCase - Test case object
 * @param {string} baseUrl - Base URL to test
 * @param {Object} server - Server instance
 * @returns {Promise<Object>} Test result
 */
export async function runBrowserTest(testCase, baseUrl, server) {
  info(`Running browser test: ${testCase.name}`);

  let stagehand = null;
  const startTime = Date.now();
  const browserLogs = [];
  const consoleLogs = [];
  const networkErrors = [];

  try {
    // Check server is still alive
    if (!server.isAlive()) {
      throw new Error('Server died before test execution');
    }

    stagehand = await initBrowser();
    const { page } = stagehand;

    // Capture console logs
    page.on('console', msg => {
      consoleLogs.push({
        type: msg.type(),
        text: msg.text(),
        timestamp: new Date().toISOString()
      });
    });

    // Capture page errors
    page.on('pageerror', error => {
      browserLogs.push({
        type: 'error',
        message: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString()
      });
    });

    // Capture failed requests
    page.on('requestfailed', request => {
      networkErrors.push({
        url: request.url(),
        method: request.method(),
        failure: request.failure()?.errorText,
        timestamp: new Date().toISOString()
      });
    });

    // Navigate to the base URL
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 30000 });

    // Check server after navigation
    if (!server.isAlive()) {
      throw new Error('Server died during page load');
    }

    // Execute each step
    const stepResults = [];
    for (const step of testCase.steps) {
      info(`  Executing: ${step}`);
      
      if (!server.isAlive()) {
        stepResults.push({
          success: false,
          step,
          error: 'Server crashed during test execution'
        });
        break;
      }

      const result = await executeStep(stagehand, step);
      stepResults.push(result);

      if (!result.success) {
        warn(`  Step failed: ${step}`);
        break;
      }
    }

    // Check if all steps passed
    const allPassed = stepResults.every(r => r.success);

    // Take screenshot
    const screenshot = await page.screenshot({ fullPage: true, encoding: 'base64' });

    const duration = Date.now() - startTime;

    await stagehand.close();

    return {
      testId: testCase.id,
      passed: allPassed,
      stepResults,
      screenshot: `data:image/png;base64,${screenshot}`,
      duration,
      consoleLogs,
      browserLogs,
      networkErrors,
      serverLogs: server.getLogs(),
      error: allPassed ? undefined : 'One or more steps failed'
    };

  } catch (error) {
    logError(`Browser test failed: ${testCase.name}`, error);

    if (stagehand) {
      try {
        await stagehand.close();
      } catch (closeError) {
        // Ignore close errors
      }
    }

    return {
      testId: testCase.id,
      passed: false,
      error: error.message,
      stack: error.stack,
      duration: Date.now() - startTime,
      consoleLogs,
      browserLogs,
      networkErrors,
      serverLogs: server?.getLogs() || { stdout: [], stderr: [] }
    };
  }
}

/**
 * Run multiple browser tests
 * @param {Array} testCases - Array of test cases
 * @param {string} baseUrl - Base URL to test
 * @param {Object} server - Server instance
 * @returns {Promise<Array>} Test results
 */
export async function runBrowserTests(testCases, baseUrl, server) {
  const results = [];

  for (const testCase of testCases) {
    // Check server health before each test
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

    const result = await runBrowserTest(testCase, baseUrl, server);
    results.push(result);

    // Stop on first failure for feature-level testing
    if (!result.passed) {
      break;
    }
  }

  return results;
}

/**
 * Check if server is responding
 * @param {string} url - Server URL
 * @param {number} maxAttempts - Maximum attempts
 * @returns {Promise<boolean>}
 */
async function checkServerHealth(url, maxAttempts = 10) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      if (response.ok || response.status === 404) {
        return true;
      }
    } catch (error) {
      // Server not ready yet
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  return false;
}

/**
 * Kill any process using the specified port
 * @param {number} port - Port number
 */
async function killPortProcess(port) {
  const { exec } = await import('child_process');
  const { promisify } = await import('util');
  const execAsync = promisify(exec);
  
  try {
    // Try to kill process on port (works on macOS/Linux)
    await execAsync(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`);
    // Wait a moment for the port to be released
    await new Promise(resolve => setTimeout(resolve, 500));
  } catch (error) {
    // Ignore errors - port might not be in use
  }
}

/**
 * Install dependencies if package.json exists
 * @param {string} directory - Project directory
 */
async function installDependencies(directory) {
  const { existsSync } = await import('fs');
  const { join } = await import('path');
  const { exec } = await import('child_process');
  const { promisify } = await import('util');
  const execAsync = promisify(exec);
  
  const packageJsonPath = join(directory, 'package.json');
  const nodeModulesPath = join(directory, 'node_modules');
  
  // Check if package.json exists and node_modules doesn't
  if (existsSync(packageJsonPath) && !existsSync(nodeModulesPath)) {
    info('Installing dependencies...');
    try {
      // Try bun first (faster), fall back to npm
      try {
        await execAsync('bun install', { cwd: directory });
        info('Dependencies installed with bun');
      } catch {
        await execAsync('npm install', { cwd: directory });
        info('Dependencies installed with npm');
      }
    } catch (error) {
      warn(`Failed to install dependencies: ${error.message}`);
    }
  }
}

/**
 * Start a simple HTTP server for testing
 * @param {string} directory - Directory to serve
 * @param {number} port - Port number
 * @returns {Promise<Object>} Server info
 */
export async function startTestServer(directory, port = 3000) {
  const { exec } = await import('child_process');
  
  // Kill any existing process on this port
  await killPortProcess(port);
  
  // Install dependencies if needed
  await installDependencies(directory);
  
  info(`Starting test server on port ${port}...`);

  // Track server lifecycle
  let serverExited = false;
  let exitCode = null;
  let serverLogs = [];
  let serverErrors = [];

  // Start Python HTTP server
  const serverProcess = exec(`python3 -m http.server ${port}`, { cwd: directory });

  // Capture stdout
  serverProcess.stdout.on('data', (data) => {
    const log = data.toString().trim();
    if (log) {
      serverLogs.push({ timestamp: new Date().toISOString(), message: log });
    }
  });

  // Capture stderr
  serverProcess.stderr.on('data', (data) => {
    const error = data.toString().trim();
    if (error) {
      serverErrors.push({ timestamp: new Date().toISOString(), message: error });
    }
  });

  // Track exit
  serverProcess.on('exit', (code) => {
    serverExited = true;
    exitCode = code;
  });

  // Wait a bit for server to start
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Check if server exited immediately
  if (serverExited) {
    throw new Error(
      `Server exited immediately with code ${exitCode}\n` +
      `Logs: ${JSON.stringify(serverLogs, null, 2)}\n` +
      `Errors: ${JSON.stringify(serverErrors, null, 2)}`
    );
  }

  // Check if server is responding
  const url = `http://localhost:${port}`;
  const isHealthy = await checkServerHealth(url);

  if (!isHealthy) {
    serverProcess.kill();
    throw new Error(
      `Server failed health check on ${url}\n` +
      `Logs: ${JSON.stringify(serverLogs, null, 2)}\n` +
      `Errors: ${JSON.stringify(serverErrors, null, 2)}`
    );
  }

  info(`Test server healthy at ${url}`);

  return {
    url,
    port,
    process: serverProcess,
    logs: serverLogs,
    errors: serverErrors,
    isAlive: () => !serverExited,
    stop: () => {
      if (!serverExited) {
        serverProcess.kill();
      }
    },
    getLogs: () => ({ stdout: serverLogs, stderr: serverErrors })
  };
}

