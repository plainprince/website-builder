import { runTextRequest } from '../ai/requests.js';
import { buildFeatureContext, bundleToText } from '../core/context/builder.js';
import { config } from '../utils/config.js';
import { info, success, warn, error as logError } from '../utils/logger.js';
import { writeFile, getAllFiles } from '../utils/file-ops.js';
import { join } from 'path';
import { z } from 'zod';
import { 
  executeFileOperation, 
  batchExecuteOperations 
} from './07-implementation/tools.js';
import { startTestServer } from './07-implementation/browser-test.js';
import { runCustomBrowserTests } from './07-implementation/custom-browser-test.js';
import {
  generateBugReport,
  saveBugReport,
  bugReportToFixFeature,
  analyzeServerCrash
} from './07-implementation/bug-reporter.js';
import { createProjectStructure } from './07-implementation/project-structure.js';

const microTodosSchema = z.object({
  todos: z.array(z.object({
    id: z.string(),
    action: z.enum(['create', 'update', 'delete']),
    target: z.string(),
    description: z.string(),
    content: z.string().optional(),
    isBackend: z.boolean().optional()
  }))
});

const testCasesSchema = z.object({
  testCases: z.array(z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    steps: z.array(z.string()),
    expectedOutcome: z.string()
  }))
});

/**
 * Generate micro-todos for a feature
 * @param {Object} feature - Feature object
 * @param {Object} context - Context bundle
 * @param {Object} projectStructure - Project structure info
 * @returns {Promise<Array>} Micro-todos
 */
async function generateTodos(feature, context, projectStructure) {
  const systemPrompt = `You are a full-stack web developer. Generate atomic micro-todos to implement this feature.

Project structure:
${projectStructure.hasBackend ? `
BACKEND (Node.js + Express):
- index.js: Express server entry point (already exists)
- src/: Backend modules (routes, controllers, models)
${projectStructure.needsSocketIO ? '- Socket.IO enabled for real-time features\n' : ''}
FRONTEND:
- public/index.html: Main HTML file
- public/css/: Stylesheets
- public/js/: JavaScript modules
- public/assets/: Images, fonts, etc.

Backend files go in: index.js (server logic) or src/ (modules)
Frontend files go in: public/ directory
` : `
FRONTEND ONLY:
- public/index.html: Main HTML
- public/css/: Stylesheets  
- public/js/: JavaScript
- public/assets/: Images, etc.

All files go in public/ directory
`}

Rules:
- Backend routes/logic: src/ or index.js
- Frontend HTML/CSS/JS: public/
- Use ES modules (import/export)
- No TypeScript, pure JavaScript
- Include full file content in each todo
- **IMPORTANT**: If you need npm packages, add them to package.json dependencies
  - Create/update package.json with required dependencies
  - System will auto-install before server starts
  - Example: axios, lodash, date-fns, etc.

Return JSON with path relative to project root:
{
  "todos": [
    {
      "id": "todo-1",
      "action": "create",
      "target": "public/js/feature.js",
      "description": "Create feature module",
      "content": "full file content here",
      "isBackend": false
    }
  ]
}`;

  const contextText = bundleToText(context);
  const prompt = `Generate implementation todos for this feature:\n\n${JSON.stringify(feature, null, 2)}\n\nContext:\n${contextText}`;

  const response = await runTextRequest({
    prompt,
    systemPrompt,
    schema: microTodosSchema,
    model: config.IMPLEMENTATION_MODEL
  });

  return response.todos;
}

/**
 * Generate test cases for a feature
 * @param {Object} feature - Feature object
 * @returns {Promise<Array>} Test cases
 */
async function generateTestCases(feature) {
  const systemPrompt = `Generate browser test cases for this feature.

IMPORTANT: Test steps must be SPECIFIC and ACTIONABLE. Each step should:
- Use EXACT button/link/element text or descriptions (e.g., "Click the 'Add Todo' button")
- Specify EXACT input values (e.g., "Type 'Buy groceries' in the todo input field")
- Include SPECIFIC elements to verify (e.g., "Verify 'Buy groceries' appears in the todo list")
- Avoid vague instructions like "Locate a specific item" - specify WHAT item
- Be executable by a simple browser automation tool that finds elements by text/aria-label/button text

Good examples:
- "Click the 'Add Category' button"
- "Type 'Work Tasks' in the category name input"
- "Verify the text 'Work Tasks' appears in the category list"
- "Click the checkbox next to 'Buy groceries'"
- "Verify the todo 'Buy groceries' has a strikethrough style"

Bad examples:
- "Locate a specific todo item" (Which one? Be specific!)
- "Click the toggle button for that todo" (Which todo? Use specific text!)
- "Verify that changes occur" (What changes? Be specific!)
- "Load the page" (Page is already loaded, skip this!)

Return JSON:
{
  "testCases": [
    {
      "id": "test-1",
      "name": "Test name",
      "description": "What this tests",
      "steps": ["Click the 'Submit' button", "Type 'test@email.com' in the email input", "Verify 'Success' message appears"],
      "expectedOutcome": "Expected result"
    }
  ]
}`;

  const prompt = `Generate 1-2 focused test cases for:\n\n${JSON.stringify(feature, null, 2)}\n\nMake test steps SPECIFIC with EXACT button/input/element text.`;

  const response = await runTextRequest({
    prompt,
    systemPrompt,
    schema: testCasesSchema,
    model: config.IMPLEMENTATION_MODEL
  });

  return response.testCases;
}

/**
 * Implement a single feature
 * @param {Object} feature - Feature object
 * @param {string} projectDir - Project directory
 * @param {Object} spec - Full specification
 * @param {Object} projectStructure - Project structure info
 * @returns {Promise<Object>} Implementation result
 */
async function implementFeature(feature, projectDir, spec, projectStructure) {
  info(`Implementing feature: ${feature.name}`);

  // Build context for this feature
  const existingFiles = getAllFiles(projectDir, ['.html', '.css', '.js', '.json']);
  const context = await buildFeatureContext(feature.description, existingFiles);

  // Generate todos with project structure context
  const todos = await generateTodos(feature, context, projectStructure);
  info(`  Generated ${todos.length} todos`);

  // Execute todos
  const operations = todos.map(todo => ({
    type: todo.action,
    path: todo.target,
    content: todo.content,
    reason: todo.description
  }));

  const results = await batchExecuteOperations(operations, projectDir);
  const failures = results.filter(r => !r.success);

  if (failures.length > 0) {
    warn(`  ${failures.length} operations failed`);
    return { success: false, failures, feature };
  }

  success(`  Feature implemented: ${feature.name}`);

  return { success: true, feature, results };
}

/**
 * Test a feature with browser automation
 * @param {Object} feature - Feature object
 * @param {string} projectDir - Project directory
 * @param {Object} spec - Full specification
 * @returns {Promise<Object>} Test result
 */
async function testFeature(feature, projectDir, spec) {
  if (!feature.requiresBrowserTest) {
    return { skipped: true, reason: 'No browser test required' };
  }

  info(`Testing feature: ${feature.name}`);

  // Generate test cases
  const testCases = await generateTestCases(feature);

  let server = null;
  
  try {
    // Start test server on port 3000
    server = await startTestServer(projectDir, 3000);
    
    info(`Server started successfully on ${server.url}`);

    // Run tests with custom browser library (Node.js subprocess)
    const results = await runCustomBrowserTests(testCases, server.url, server);
    const allPassed = results.every(r => r.passed);

    // Check if server crashed during tests
    if (!server.isAlive()) {
      warn('Server crashed during testing');
      
      // Analyze crash
      const crashAnalysis = await analyzeServerCrash(
        server.getLogs(),
        `Feature: ${feature.name}\nProject: ${spec.project?.name || 'Unknown'}`
      );

      // Generate bug report for server crash
      const crashBug = {
        testId: `server-crash-${feature.id}`,
        error: 'Server crashed during test execution',
        serverLogs: server.getLogs(),
        consoleLogs: [],
        browserLogs: [],
        networkErrors: [],
        stepResults: []
      };

      const bugReport = await generateBugReport(crashBug, {
        feature,
        crashAnalysis
      });

      const bugPath = saveBugReport(bugReport, projectDir);
      info(`Bug report saved: ${bugPath}`);

      return {
        success: false,
        results,
        testCases,
        serverCrashed: true,
        crashAnalysis,
        bugReport,
        fixFeature: bugReportToFixFeature(bugReport)
      };
    }

    if (allPassed) {
      success(`  All tests passed for: ${feature.name}`);
      return { success: true, results, testCases };
    } else {
      warn(`  Some tests failed for: ${feature.name}`);

      // Generate bug reports for failed tests
      const bugReports = [];
      const fixFeatures = [];

      for (const result of results) {
        if (!result.passed) {
          const bugReport = await generateBugReport(result, { feature });
          const bugPath = saveBugReport(bugReport, projectDir);
          
          info(`Bug report generated: ${bugPath}`);
          
          bugReports.push(bugReport);
          fixFeatures.push(bugReportToFixFeature(bugReport));
        }
      }

      return {
        success: false,
        results,
        testCases,
        bugReports,
        fixFeatures
      };
    }

  } catch (error) {
    logError(`Test execution failed: ${feature.name}`, error);

    // Check if error is server-related
    if (error.message.includes('Server exited') || error.message.includes('health check')) {
      const crashAnalysis = await analyzeServerCrash(
        server?.getLogs() || { stdout: [], stderr: [] },
        error.message
      );

      const bugReport = {
        title: 'Server failed to start',
        description: error.message,
        severity: 'critical',
        category: 'server',
        rootCause: crashAnalysis.analysis || error.message,
        suggestedFix: 'Fix server startup issues',
        affectedFiles: [],
        reproductionSteps: ['Start server', 'Server crashes immediately'],
        timestamp: new Date().toISOString(),
        rawLogs: server?.getLogs() || { stdout: [], stderr: [] }
      };

      const bugPath = saveBugReport(bugReport, projectDir);
      info(`Server crash bug report: ${bugPath}`);

      return {
        success: false,
        error: error.message,
        serverFailed: true,
        crashAnalysis,
        bugReport,
        fixFeature: bugReportToFixFeature(bugReport)
      };
    }

    return {
      success: false,
      error: error.message,
      stack: error.stack
    };

  } finally {
    if (server) {
      server.stop();
    }
  }
}

/**
 * Phase 7: Feature Implementation
 * Implements all features with testing
 * 
 * @param {Object} featureList - Feature list
 * @param {string} projectDir - Project directory
 * @param {Object} spec - Full specification
 * @returns {Promise<Object>} Implementation results
 */
export async function phaseImplementation(featureList, projectDir, spec) {
  info('Starting Phase 7: Feature Implementation');

  // STEP 1: Create project structure (package.json, folders, etc.)
  const projectStructure = await createProjectStructure(projectDir, spec, featureList.features);
  success('Project structure created');

  const results = {
    implemented: [],
    failed: [],
    tested: [],
    projectStructure
  };

  for (const feature of featureList.features) {
    try {
      // Implement feature with structure context
      const implResult = await implementFeature(feature, projectDir, spec, projectStructure);

      if (!implResult.success) {
        results.failed.push({ feature, error: 'Implementation failed', details: implResult.failures });
        continue;
      }

      results.implemented.push(feature);

      // Test feature
      const testResult = await testFeature(feature, projectDir, spec);

      if (testResult.skipped) {
        continue;
      }

      results.tested.push({ feature, testResult });

      // If tests failed, add fix features to queue
      if (!testResult.success) {
        if (testResult.serverCrashed || testResult.serverFailed) {
          logError(`Server issues detected for ${feature.name}`);
          
          // Add crash details to results
          results.serverIssues = results.serverIssues || [];
          results.serverIssues.push({
            feature,
            testResult
          });

          // Add fix feature if available
          if (testResult.fixFeature) {
            warn(`Generated fix feature for server issue: ${testResult.fixFeature.name}`);
            results.fixFeaturesNeeded = results.fixFeaturesNeeded || [];
            results.fixFeaturesNeeded.push(testResult.fixFeature);
          }
        } else if (testResult.bugReports && testResult.bugReports.length > 0) {
          warn(`Tests failed for ${feature.name}, ${testResult.bugReports.length} bugs found`);
          
          // Add bug reports to results
          results.bugs = results.bugs || [];
          results.bugs.push(...testResult.bugReports);

          // Add fix features
          if (testResult.fixFeatures && testResult.fixFeatures.length > 0) {
            results.fixFeaturesNeeded = results.fixFeaturesNeeded || [];
            results.fixFeaturesNeeded.push(...testResult.fixFeatures);
          }
        } else {
          warn(`Tests failed for ${feature.name}`);
        }
      }

    } catch (error) {
      logError(`Feature implementation failed: ${feature.name}`, error);
      results.failed.push({ feature, error: error.message });
    }
  }

  // Save implementation report
  const reportPath = join(projectDir, 'implementation-report.json');
  writeFile(reportPath, JSON.stringify(results, null, 2));

  success(`Implementation complete: ${results.implemented.length}/${featureList.features.length} features`);
  if (results.failed.length > 0) {
    warn(`Failed features: ${results.failed.length}`);
  }

  return results;
}

