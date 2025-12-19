import { runTextRequest } from '../../ai/requests.js';
import { config } from '../../utils/config.js';
import { writeFile } from '../../utils/file-ops.js';
import { join } from 'path';
import { z } from 'zod';

const bugReportSchema = z.object({
  title: z.string(),
  description: z.string(),
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  category: z.enum(['server', 'frontend', 'browser', 'network']),
  rootCause: z.string(),
  suggestedFix: z.string(),
  affectedFiles: z.array(z.string()),
  reproductionSteps: z.array(z.string())
});

/**
 * Generate a bug report from test failure
 * @param {Object} testResult - Test result with logs
 * @param {Object} context - Additional context (feature, code)
 * @returns {Promise<Object>} Bug report
 */
export async function generateBugReport(testResult, context = {}) {
  const systemPrompt = `You are a debugging expert. Analyze test failures and generate detailed bug reports.

Focus on:
1. Identifying root cause from logs
2. Categorizing the issue (server/frontend/browser/network)
3. Providing actionable fix suggestions
4. Listing affected files

Be specific and technical.`;

  const prompt = `Analyze this test failure and generate a bug report:

Test ID: ${testResult.testId}
Error: ${testResult.error}
${testResult.stack ? `Stack: ${testResult.stack}` : ''}

Server Logs:
${JSON.stringify(testResult.serverLogs, null, 2)}

Console Logs:
${JSON.stringify(testResult.consoleLogs, null, 2)}

Browser Errors:
${JSON.stringify(testResult.browserLogs, null, 2)}

Network Errors:
${JSON.stringify(testResult.networkErrors, null, 2)}

Step Results:
${JSON.stringify(testResult.stepResults, null, 2)}

Context:
${JSON.stringify(context, null, 2)}

Generate a comprehensive bug report.`;

  const report = await runTextRequest({
    prompt,
    systemPrompt,
    schema: bugReportSchema,
    model: config.IMPLEMENTATION_MODEL
  });

  return {
    ...report,
    testId: testResult.testId,
    timestamp: new Date().toISOString(),
    rawLogs: {
      server: testResult.serverLogs,
      console: testResult.consoleLogs,
      browser: testResult.browserLogs,
      network: testResult.networkErrors
    }
  };
}

/**
 * Save bug report to file
 * @param {Object} bugReport - Bug report
 * @param {string} projectDir - Project directory
 * @returns {string} File path
 */
export function saveBugReport(bugReport, projectDir) {
  const filename = `bug-${bugReport.testId}-${Date.now()}.json`;
  const filepath = join(projectDir, 'bugs', filename);
  
  writeFile(filepath, JSON.stringify(bugReport, null, 2));
  
  return filepath;
}

/**
 * Convert bug report to fix-feature
 * @param {Object} bugReport - Bug report
 * @returns {Object} Fix feature
 */
export function bugReportToFixFeature(bugReport) {
  return {
    id: `fix-${bugReport.testId}-${Date.now()}`,
    name: `Fix: ${bugReport.title}`,
    description: `${bugReport.description}\n\nRoot Cause: ${bugReport.rootCause}\n\nSuggested Fix: ${bugReport.suggestedFix}`,
    dependencies: [],
    acceptanceCriteria: [
      `Test ${bugReport.testId} passes`,
      'Server starts and stays running',
      'No console errors',
      'All browser tests pass'
    ],
    requiresBrowserTest: true,
    priority: 0,
    isFix: true,
    severity: bugReport.severity,
    affectedFiles: bugReport.affectedFiles
  };
}

/**
 * Analyze server crash
 * @param {Object} serverLogs - Server logs
 * @param {string} context - Additional context
 * @returns {Promise<Object>} Crash analysis
 */
export async function analyzeServerCrash(serverLogs, context = '') {
  const systemPrompt = `You are a server debugging expert. Analyze server crashes and identify root causes.`;

  const prompt = `The server crashed unexpectedly. Analyze the logs:

Server stdout:
${JSON.stringify(serverLogs.stdout, null, 2)}

Server stderr:
${JSON.stringify(serverLogs.stderr, null, 2)}

Additional context:
${context}

Identify:
1. Why did the server crash?
2. What code is responsible?
3. How to fix it?

Provide a detailed analysis.`;

  const analysis = await runTextRequest({
    prompt,
    systemPrompt,
    model: config.IMPLEMENTATION_MODEL
  });

  return {
    analysis,
    serverLogs,
    timestamp: new Date().toISOString()
  };
}

