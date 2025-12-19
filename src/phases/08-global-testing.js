import { runTextRequest } from '../ai/requests.js';
import { buildGlobalContext, bundleToText } from '../core/context/builder.js';
import { config } from '../utils/config.js';
import { info, success, warn } from '../utils/logger.js';
import { writeFile } from '../utils/file-ops.js';
import { join } from 'path';
import { testPlanSchema } from '../core/validation/schemas.js';
import { startTestServer } from './07-implementation/browser-test.js';
import { runCustomBrowserTests } from './07-implementation/custom-browser-test.js';

/**
 * Generate global test plan
 * @param {Object} spec - Full specification
 * @param {Object} context - Global context
 * @returns {Promise<Object>} Test plan
 */
async function generateTestPlan(spec, context) {
  const systemPrompt = `You are a QA engineer. Generate a comprehensive end-to-end test plan.

IMPORTANT: Test steps must be SPECIFIC and ACTIONABLE:
- Use EXACT button/link/element text (e.g., "Click the 'Add Todo' button", NOT "Click the button")
- Specify EXACT input values (e.g., "Type 'Test Todo' in the todo input")
- Include SPECIFIC verification targets (e.g., "Verify 'Test Todo' appears in the list")
- Avoid vague instructions like "navigate to page" or "locate item"
- Assume the page starts loaded at http://localhost:3000

Good step examples:
- "Click the 'Create Account' button"
- "Type 'john@example.com' in the email field"
- "Verify the welcome message 'Hello, John!' appears"
- "Click the 'X' button next to the first todo"

Bad step examples:
- "Navigate to the homepage" (already there!)
- "Locate a todo" (which one? be specific!)
- "Click the button" (which button?)
- "Verify it works" (verify WHAT specifically?)

Return JSON:
{
  "tests": [
    {
      "id": "e2e-1",
      "name": "Test name",
      "description": "What this tests",
      "steps": ["Click the 'Submit' button", "Verify 'Success!' message appears"],
      "expectedOutcome": "Expected result",
      "featureIds": ["feature-1"]
    }
  ],
  "executionOrder": ["e2e-1", "e2e-2"]
}`;

  const contextText = bundleToText(context);
  const prompt = `Generate global test plan for:\n\n${JSON.stringify(spec, null, 2)}\n\nCodebase context:\n${contextText}`;

  const response = await runTextRequest({
    prompt,
    systemPrompt,
    schema: testPlanSchema,
    model: config.IMPLEMENTATION_MODEL
  });

  return response;
}

/**
 * Convert test failures to fix-features
 * @param {Array} failures - Failed test results
 * @returns {Array} Fix features
 */
function createFixFeatures(failures) {
  return failures.map((failure, index) => ({
    id: `fix-${index + 1}`,
    name: `Fix: ${failure.testId}`,
    description: `Fix test failure: ${failure.error}`,
    dependencies: [],
    acceptanceCriteria: [`Test ${failure.testId} passes`],
    requiresBrowserTest: true,
    priority: 0,
    isFix: true
  }));
}

/**
 * Phase 8: Global Testing
 * Runs comprehensive end-to-end tests
 * 
 * @param {string} projectDir - Project directory
 * @param {Object} spec - Full specification
 * @param {number} maxRetries - Maximum retry attempts
 * @returns {Promise<Object>} Test results
 */
export async function phaseGlobalTesting(projectDir, spec, maxRetries = 2) {
  info('Starting Phase 8: Global Testing');

  let attempt = 0;
  let allPassed = false;
  let finalResults = null;

  while (attempt < maxRetries && !allPassed) {
    attempt++;
    info(`Test attempt ${attempt}/${maxRetries}`);

    // Build global context
    const context = await buildGlobalContext(projectDir);

    // Generate test plan
    const testPlan = await generateTestPlan(spec, context);
    info(`Generated ${testPlan.tests.length} test cases`);

    // Start test server on port 3000
    const server = await startTestServer(projectDir, 3000);

    try {
      // Execute tests in order
      const orderedTests = testPlan.executionOrder.map(id =>
        testPlan.tests.find(t => t.id === id)
      ).filter(Boolean);

      const results = await runCustomBrowserTests(orderedTests, server.url, server);

      const passed = results.filter(r => r.passed).length;
      const failed = results.filter(r => !r.passed).length;

      info(`Test results: ${passed} passed, ${failed} failed`);

      allPassed = failed === 0;
      finalResults = {
        attempt,
        testPlan,
        results,
        passed,
        failed,
        allPassed
      };

      if (!allPassed && attempt < maxRetries) {
        warn('Tests failed, generating fix-features...');
        
        const failures = results.filter(r => !r.passed);
        const fixFeatures = createFixFeatures(failures);

        // In a full implementation, we would implement fix-features here
        // For now, we just log them
        info(`Generated ${fixFeatures.length} fix-features`);
        writeFile(
          join(projectDir, `fix-features-attempt-${attempt}.json`),
          JSON.stringify(fixFeatures, null, 2)
        );
      }

    } finally {
      server.stop();
    }
  }

  // Save final test results
  const resultsPath = join(projectDir, 'test-results.json');
  writeFile(resultsPath, JSON.stringify(finalResults, null, 2));

  if (finalResults.allPassed) {
    success('All global tests passed!');
  } else {
    warn(`Testing complete with ${finalResults.failed} failures after ${attempt} attempts`);
  }

  return finalResults;
}

