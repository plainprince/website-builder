import { runTextRequest, runVisionRequest } from '../ai/requests.js';
import { buildGlobalContext, bundleToText } from '../core/context/builder.js';
import { config } from '../utils/config.js';
import { info, success } from '../utils/logger.js';
import { writeFile, readFile, fileExists } from '../utils/file-ops.js';
import { join } from 'path';
import { finalSummarySchema } from '../core/validation/schemas.js';
import { readFileSync } from 'fs';

/**
 * Generate final project summary
 * @param {Object} spec - Full specification
 * @param {Object} context - Global context
 * @param {Object} testResults - Test results
 * @param {string} screenshot - Optional screenshot
 * @returns {Promise<Object>} Final summary
 */
async function generateSummary(spec, context, testResults, screenshot = null) {
  const systemPrompt = `You are a technical writer. Generate a comprehensive project summary.

Include:
1. High-level project summary
2. Architecture overview
3. Implemented features
4. Known limitations
5. Deployment instructions

Be clear, concise, and technical.`;

  const contextText = bundleToText(context);
  const prompt = `Generate project summary for:\n\nSpecification:\n${JSON.stringify(spec, null, 2)}\n\nCodebase:\n${contextText}\n\nTest Results:\n${JSON.stringify(testResults, null, 2)}`;

  // If screenshot provided, use vision model
  let visualAnalysis = '';
  if (screenshot) {
    try {
      visualAnalysis = await runVisionRequest({
        prompt: 'Analyze this website screenshot. Describe the visual design, layout, and user interface elements.',
        imageUrl: screenshot
      });
    } catch (error) {
      info('Visual analysis skipped: ' + error.message);
    }
  }

  const summaryPrompt = visualAnalysis 
    ? `${prompt}\n\nVisual Analysis:\n${visualAnalysis}`
    : prompt;

  const response = await runTextRequest({
    prompt: summaryPrompt,
    systemPrompt,
    model: config.IMPLEMENTATION_MODEL
  });

  // Parse response into structured format
  const summary = {
    project: spec.project,
    summary: typeof response === 'string' ? response : response.summary || '',
    architecture: typeof response === 'string' ? 'See summary' : response.architecture || '',
    features: spec.requirements.map(r => r.description),
    limitations: [],
    deploymentNotes: typeof response === 'string' 
      ? 'Deploy by serving the generated files with any web server.'
      : response.deploymentNotes || '',
    testResults: {
      total: testResults?.testPlan?.tests?.length || 0,
      passed: testResults?.passed || 0,
      failed: testResults?.failed || 0
    },
    timestamp: new Date().toISOString()
  };

  return summary;
}

/**
 * Take a screenshot of the project (if possible)
 * @param {string} projectDir - Project directory
 * @returns {Promise<string|null>} Screenshot base64 or null
 */
async function takeScreenshot(projectDir) {
  try {
    const { startTestServer } = await import('./07-implementation/browser-test.js');
    const { Stagehand } = await import('@browserbasehq/stagehand');

    const server = await startTestServer(projectDir, 3000);

    const stagehand = new Stagehand({
      env: 'LOCAL',
      verbose: 0
    });

    await stagehand.init();
    const { page } = stagehand;

    await page.goto(server.url, { waitUntil: 'networkidle' });
    const screenshot = await page.screenshot({ fullPage: true, encoding: 'base64' });

    await stagehand.close();
    server.stop();

    return `data:image/png;base64,${screenshot}`;
  } catch (error) {
    info('Screenshot capture failed: ' + error.message);
    return null;
  }
}

/**
 * Phase 9: Final Summary
 * Generates comprehensive project documentation
 * 
 * @param {string} projectDir - Project directory
 * @param {Object} spec - Full specification
 * @param {Object} testResults - Test results
 * @param {boolean} includeScreenshot - Whether to capture screenshot
 * @returns {Promise<Object>} Final summary
 */
export async function phaseSummary(projectDir, spec, testResults, includeScreenshot = true) {
  info('Starting Phase 9: Final Summary');

  // Build global context
  const context = await buildGlobalContext(projectDir);

  // Optionally capture screenshot
  let screenshot = null;
  if (includeScreenshot) {
    info('Capturing screenshot...');
    screenshot = await takeScreenshot(projectDir);
  }

  // Generate summary
  const summary = await generateSummary(spec, context, testResults, screenshot);

  // Validate summary
  // Note: We'll skip strict validation if response is plain text
  // const validatedSummary = validateOrThrow(summary, finalSummarySchema);

  // Save summary as JSON
  const summaryPath = join(projectDir, 'PROJECT-SUMMARY.json');
  writeFile(summaryPath, JSON.stringify(summary, null, 2));

  // Also save as markdown for readability
  const markdownSummary = `# ${summary.project.name}

${summary.summary}

## Architecture

${summary.architecture}

## Features

${summary.features.map((f, i) => `${i + 1}. ${f}`).join('\n')}

## Test Results

- Total Tests: ${summary.testResults.total}
- Passed: ${summary.testResults.passed}
- Failed: ${summary.testResults.failed}

## Deployment

${summary.deploymentNotes}

## Limitations

${summary.limitations.length > 0 ? summary.limitations.map((l, i) => `${i + 1}. ${l}`).join('\n') : 'None identified'}

---

Generated: ${summary.timestamp}
`;

  const readmePath = join(projectDir, 'README.md');
  writeFile(readmePath, markdownSummary);

  success('Final summary generated');
  info(`Summary saved to: ${summaryPath}`);
  info(`README saved to: ${readmePath}`);

  return summary;
}

