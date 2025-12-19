import { runTextRequest } from '../ai/requests.js';
import { config } from '../utils/config.js';
import { info, success } from '../utils/logger.js';
import { writeFile } from '../utils/file-ops.js';
import { join } from 'path';
import { featureListSchema } from '../core/validation/schemas.js';

/**
 * Decompose specification into ordered features
 * @param {Object} spec - Final specification
 * @returns {Promise<Object>} Feature list
 */
async function decompose(spec) {
  const systemPrompt = `You are a software architect. Decompose the specification into ordered, implementable features.

Each feature should:
- Be atomic and independently testable
- Have clear acceptance criteria
- List dependencies on other features
- Indicate if browser testing is required
- Be ordered by priority and dependencies

Return JSON:
{
  "features": [
    {
      "id": "feature-1",
      "name": "Feature name",
      "description": "Detailed description",
      "dependencies": [],
      "acceptanceCriteria": ["criterion 1", "criterion 2"],
      "requiresBrowserTest": true,
      "priority": 0
    }
  ],
  "totalCount": 5
}`;

  const prompt = `Decompose this specification into features:\n\n${JSON.stringify(spec, null, 2)}`;

  const response = await runTextRequest({
    prompt,
    systemPrompt,
    schema: featureListSchema,
    model: config.SPEC_MODEL
  });

  return response;
}

/**
 * Validate feature dependencies
 * @param {Array} features - Feature list
 * @returns {boolean}
 */
function validateDependencies(features) {
  const featureIds = new Set(features.map(f => f.id));
  
  for (const feature of features) {
    for (const dep of feature.dependencies) {
      if (!featureIds.has(dep)) {
        throw new Error(`Invalid dependency: ${dep} (referenced by ${feature.id})`);
      }
    }
  }

  return true;
}

/**
 * Sort features by dependencies and priority
 * @param {Array} features - Feature list
 * @returns {Array} Sorted features
 */
function sortFeatures(features) {
  const sorted = [];
  const processed = new Set();

  function addFeature(feature) {
    if (processed.has(feature.id)) {
      return;
    }

    // Process dependencies first
    for (const depId of feature.dependencies) {
      const dep = features.find(f => f.id === depId);
      if (dep) {
        addFeature(dep);
      }
    }

    sorted.push(feature);
    processed.add(feature.id);
  }

  // Sort by priority first
  const byPriority = [...features].sort((a, b) => a.priority - b.priority);

  for (const feature of byPriority) {
    addFeature(feature);
  }

  return sorted;
}

/**
 * Phase 6: Feature Decomposition
 * Breaks specification into ordered features
 * 
 * @param {Object} lockedSpec - Locked specification
 * @param {string} projectDir - Project directory
 * @returns {Promise<Object>} Feature list
 */
export async function phaseDecomposition(lockedSpec, projectDir) {
  info('Starting Phase 6: Feature Decomposition');

  const featureList = await decompose(lockedSpec.spec);

  // Validate dependencies
  validateDependencies(featureList.features);

  // Sort by dependencies and priority
  const sortedFeatures = sortFeatures(featureList.features);

  const result = {
    features: sortedFeatures,
    totalCount: sortedFeatures.length
  };

  // Save feature list
  const featuresPath = join(projectDir, 'features.json');
  writeFile(featuresPath, JSON.stringify(result, null, 2));

  success(`Decomposed into ${result.totalCount} features`);
  info(`Features requiring browser tests: ${sortedFeatures.filter(f => f.requiresBrowserTest).length}`);

  return result;
}

