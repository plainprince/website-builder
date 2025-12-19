import { writeFile } from '../utils/file-ops.js';
import { join } from 'path';
import { config } from '../utils/config.js';
import { info, success } from '../utils/logger.js';
import { validateOrThrow } from '../core/validation/validator.js';
import { finalSpecSchema } from '../core/validation/schemas.js';

/**
 * Merge clarifications into specification
 * @param {Object} spec - Initial specification
 * @param {Object} clarifications - Clarification responses
 * @returns {Object} Merged specification
 */
function mergeSpecification(spec, clarifications) {
  const { responses, assumptions } = clarifications;

  // Add clarified features to requirements
  const newRequirements = responses
    .filter(r => r.shouldInclude)
    .map((r, index) => ({
      id: `clarified-${index + 1}`,
      type: 'functional',
      description: r.answer,
      priority: 'medium'
    }));

  // Merge requirements
  const allRequirements = [...spec.requirements, ...newRequirements];

  // Add assumptions
  const allAssumptions = [...spec.assumptions, ...assumptions];

  return {
    ...spec,
    requirements: allRequirements,
    assumptions: allAssumptions,
    clarifications: responses
  };
}

/**
 * Phase 5: Spec Lock-In
 * Finalizes and locks the specification
 * 
 * @param {Object} spec - Initial specification
 * @param {Object} clarifications - Clarification responses
 * @returns {Promise<Object>} Final locked specification
 */
export async function phaseSpecLock(spec, clarifications) {
  info('Starting Phase 5: Specification Lock-In');

  // Merge specification with clarifications
  const mergedSpec = mergeSpecification(spec, clarifications);

  // Create final specification
  const finalSpec = {
    ...mergedSpec,
    timestamp: new Date().toISOString(),
    locked: true
  };

  // Validate against final spec schema
  const validatedSpec = validateOrThrow(finalSpec, finalSpecSchema);

  // Save to permanent location
  const projectSlug = validatedSpec.project.name
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

  const projectDir = join(config.OUTPUT_DIR, projectSlug);
  const specPath = join(projectDir, 'specification.json');

  writeFile(specPath, JSON.stringify(validatedSpec, null, 2));

  // Also save logo SVG
  const logoPath = join(projectDir, 'logo.svg');
  writeFile(logoPath, validatedSpec.project.logo.content);

  success('Specification locked and saved');
  info(`Project directory: ${projectDir}`);
  info(`Total requirements: ${validatedSpec.requirements.length}`);

  return {
    spec: validatedSpec,
    projectDir,
    projectSlug
  };
}

