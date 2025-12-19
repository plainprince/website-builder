import { phaseIntake } from './phases/01-intake.js';
import { phaseSpecGeneration } from './phases/02-spec-generation.js';
import { phaseMissingFeatures } from './phases/03-missing-features.js';
import { phaseClarification } from './phases/04-clarification.js';
import { phaseSpecLock } from './phases/05-spec-lock.js';
import { phaseDecomposition } from './phases/06-decomposition.js';
import { phaseImplementation } from './phases/07-implementation.js';
import { phaseGlobalTesting } from './phases/08-global-testing.js';
import { phaseSummary } from './phases/09-summary.js';
import { setPhase, phase as logPhase, error as logError, success } from './utils/logger.js';
import { ensureDir } from './utils/file-ops.js';
import { config } from './utils/config.js';

/**
 * Main orchestrator - executes all phases sequentially
 * @param {string} userPrompt - Initial user prompt
 * @param {Object} options - Execution options
 * @returns {Promise<Object>} Final summary
 */
export async function buildWebsite(userPrompt, options = {}) {
  const {
    includeScreenshot = true,
    maxTestRetries = 2,
    autoMode = false
  } = options;

  // Ensure output directories exist
  ensureDir(config.OUTPUT_DIR);
  ensureDir(config.TEMP_DIR);

  try {
    // Phase 1: Prompt Intake
    setPhase('Phase 1');
    logPhase('Prompt Intake', 'starting');
    const promptRef = await phaseIntake(userPrompt);
    logPhase('Prompt Intake', 'completed');

    // Phase 2: Spec Generation
    setPhase('Phase 2');
    logPhase('Spec Generation', 'starting');
    const initialSpec = await phaseSpecGeneration(promptRef);
    logPhase('Spec Generation', 'completed');

    // Phase 3: Missing Features
    setPhase('Phase 3');
    logPhase('Missing Feature Detection', 'starting');
    const missingFeatures = await phaseMissingFeatures(initialSpec);
    logPhase('Missing Feature Detection', 'completed');

    // Phase 4: Clarification
    setPhase('Phase 4');
    logPhase('Clarification', 'starting');
    const clarifications = await phaseClarification(missingFeatures, initialSpec, {
      autoMode,
      originalPrompt: userPrompt
    });
    logPhase('Clarification', 'completed');

    // Phase 5: Spec Lock-In
    setPhase('Phase 5');
    logPhase('Spec Lock-In', 'starting');
    const lockedSpec = await phaseSpecLock(initialSpec, clarifications);
    logPhase('Spec Lock-In', 'completed');

    // Phase 6: Feature Decomposition
    setPhase('Phase 6');
    logPhase('Feature Decomposition', 'starting');
    const featureList = await phaseDecomposition(lockedSpec, lockedSpec.projectDir);
    logPhase('Feature Decomposition', 'completed');

    // Phase 7: Implementation
    setPhase('Phase 7');
    logPhase('Feature Implementation', 'starting');
    const implResults = await phaseImplementation(
      featureList,
      lockedSpec.projectDir,
      lockedSpec.spec
    );
    logPhase('Feature Implementation', 'completed');

    // Phase 8: Global Testing
    setPhase('Phase 8');
    logPhase('Global Testing', 'starting');
    const testResults = await phaseGlobalTesting(
      lockedSpec.projectDir,
      lockedSpec.spec,
      maxTestRetries
    );
    logPhase('Global Testing', 'completed');

    // Phase 9: Summary
    setPhase('Phase 9');
    logPhase('Final Summary', 'starting');
    const summary = await phaseSummary(
      lockedSpec.projectDir,
      lockedSpec.spec,
      testResults,
      includeScreenshot
    );
    logPhase('Final Summary', 'completed');

    success('\n\nWebsite build complete!');
    success(`Project: ${summary.project.name}`);
    success(`Location: ${lockedSpec.projectDir}`);
    success(`Tests: ${summary.testResults.passed}/${summary.testResults.total} passed`);

    return {
      success: true,
      projectDir: lockedSpec.projectDir,
      projectName: summary.project.name,
      summary,
      testResults,
      implementationResults: implResults
    };

  } catch (error) {
    logPhase('Build', 'failed');
    logError('Build failed', error);
    throw error;
  }
}

/**
 * Main entry point for programmatic usage
 * @param {string} prompt - User prompt
 * @param {Object} options - Options
 * @returns {Promise<Object>} Build result
 */
export default async function main(prompt, options = {}) {
  return await buildWebsite(prompt, options);
}

