import { runTextRequest } from '../ai/requests.js';
import { initialSpecSchema, projectMetadataSchema } from '../core/validation/schemas.js';
import { config } from '../utils/config.js';
import { info, success, warn } from '../utils/logger.js';
import { writeFile, fileExists } from '../utils/file-ops.js';
import { join } from 'path';

/**
 * Check if project name and URL are unique
 * @param {string} name - Project name
 * @param {string} url - Project URL
 * @returns {boolean}
 */
function checkUniqueness(name, url) {
  const projectDir = join(config.OUTPUT_DIR, name.toLowerCase().replace(/\s+/g, '-'));
  return !fileExists(projectDir);
}

/**
 * Generate initial specification with AI
 * @param {string} prompt - User prompt
 * @returns {Promise<Object>} Initial specification
 */
async function generateSpec(prompt, previousErrors = null) {
  const systemPrompt = `You are a website specification expert. Generate a comprehensive specification for a website based on the user's prompt.

Include:
1. Project metadata (name, shortName, url, logo)
2. Functional requirements
3. Non-functional requirements
4. UI/UX expectations
5. Technical constraints
6. Assumptions

The logo must be valid SVG markup starting with <svg> and ending with </svg>.

Return your response as JSON matching this structure:
{
  "project": {
    "name": "Full Project Name",
    "shortName": "Short",
    "url": "https://example.com",
    "logo": {
      "content": "<svg>...</svg>",
      "description": "Logo description"
    }
  },
  "requirements": [
    {
      "id": "req-1",
      "type": "functional",
      "description": "Requirement description",
      "priority": "high"
    }
  ],
  "assumptions": ["assumption 1", "assumption 2"],
  "constraints": ["constraint 1", "constraint 2"],
  "uiuxExpectations": "Overall UI/UX description"
}`;

  let enhancedPrompt = `Generate a website specification for:\n\n${prompt}`;

  if (previousErrors) {
    enhancedPrompt += `\n\nPrevious specification had validation errors:\n${previousErrors.join('\n')}\n\nPlease fix these issues.`;
  }

  const response = await runTextRequest({
    prompt: enhancedPrompt,
    systemPrompt,
    schema: initialSpecSchema,
    model: config.SPEC_MODEL
  });

  return response;
}

/**
 * Phase 2: Initial Specification Generation
 * Generates a comprehensive specification from the prompt
 * 
 * @param {Object} promptRef - Prompt reference from phase 1
 * @returns {Promise<Object>} Initial specification
 */
export async function phaseSpecGeneration(promptRef) {
  info('Starting Phase 2: Initial Specification Generation');

  let spec = null;
  let attempts = 0;
  const maxAttempts = config.MAX_RETRIES;

  while (attempts < maxAttempts) {
    attempts++;
    
    try {
      // Generate specification
      spec = await generateSpec(promptRef.canonical);

      // Check uniqueness of project name and URL
      const isUnique = checkUniqueness(spec.project.name, spec.project.url);

      if (!isUnique) {
        warn(`Project name/URL collision detected. Regenerating... (attempt ${attempts})`);
        
        // Regenerate with uniqueness requirement
        spec = await generateSpec(
          promptRef.canonical + '\n\nIMPORTANT: Use a unique project name and URL that does not conflict with existing projects.',
          ['Project name or URL already exists']
        );
      }

      // Verify uniqueness again
      if (checkUniqueness(spec.project.name, spec.project.url)) {
        break;
      }

    } catch (error) {
      warn(`Specification generation attempt ${attempts} failed: ${error.message}`);
      if (attempts >= maxAttempts) {
        throw error;
      }
    }
  }

  if (!spec) {
    throw new Error('Failed to generate valid specification');
  }

  // Save specification
  const specPath = join(config.TEMP_DIR, `${promptRef.id}_spec.json`);
  writeFile(specPath, JSON.stringify(spec, null, 2));

  success(`Specification generated for project: ${spec.project.name}`);
  info(`Requirements: ${spec.requirements.length}`);
  info(`Assumptions: ${spec.assumptions.length}`);
  info(`Constraints: ${spec.constraints.length}`);

  return {
    ...spec,
    promptRef
  };
}

