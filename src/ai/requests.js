import { getDefaultProvider, getProvider } from './providers/index.js';
import { validateOrThrow, regenerateUntilValid } from '../core/validation/validator.js';
import { config } from '../utils/config.js';
import { zodToJsonSchema } from 'zod-to-json-schema';

/**
 * Convert Zod schema to JSON schema with better formatting
 * @param {import('zod').ZodSchema} zodSchema - Zod schema
 * @returns {Object} JSON schema
 */
function convertZodSchema(zodSchema) {
  try {
    return zodToJsonSchema(zodSchema, { 
      name: 'response',
      $refStrategy: 'none'
    });
  } catch (error) {
    console.warn('Could not convert Zod schema:', error.message);
    return null;
  }
}

/**
 * Execute a text-only AI request with validation
 * @param {Object} params
 * @param {string} params.prompt - User prompt
 * @param {string} params.systemPrompt - System instructions
 * @param {import('zod').ZodSchema} params.schema - Zod schema for output validation
 * @param {string} params.provider - Provider name (optional, uses default)
 * @param {string} params.model - Model name (optional)
 * @returns {Promise<Object>} Validated response
 */
export async function runTextRequest({ 
  prompt, 
  systemPrompt = '', 
  schema = null, 
  provider = null,
  model = null 
}) {
  const aiProvider = provider ? getProvider(provider) : getDefaultProvider();
  
  // If schema provided, use regenerateUntilValid for auto-retry
  if (schema) {
    return await regenerateUntilValid(
      async (previousErrors) => {
        // Build enhanced prompt with clear JSON instructions
        let enhancedPrompt = prompt;
        
        // Add previous errors to prompt for self-correction
        if (previousErrors) {
          enhancedPrompt += '\n\n⚠️ PREVIOUS ATTEMPT FAILED:\n' +
                           previousErrors.join('\n') +
                           '\n\n🔧 FIX REQUIRED: Address the above errors in your response.';
        }
        
        // Add explicit JSON formatting instructions
        enhancedPrompt += '\n\n📋 OUTPUT FORMAT:\n' +
                         '- Respond with ONLY a JSON object\n' +
                         '- NO markdown code blocks\n' +
                         '- NO explanatory text\n' +
                         '- Start with { and end with }\n' +
                         '- Ensure all fields match the schema below';
        
        const jsonSchema = convertZodSchema(schema);
        const response = await aiProvider.textRequest({
          prompt: enhancedPrompt,
          systemPrompt: systemPrompt + '\n\nIMPORTANT: You must respond with valid JSON only. No markdown, no text, just the JSON object.',
          model: model || config.IMPLEMENTATION_MODEL,
          jsonSchema
        });
        
        // Response will be parsed in regenerateUntilValid
        return response;
      },
      schema,
      config.MAX_RETRIES || 10
    );
  }
  
  // No schema - just return raw response
  return await aiProvider.textRequest({
    prompt,
    systemPrompt,
    model: model || config.IMPLEMENTATION_MODEL
  });
}

/**
 * Execute a vision AI request with validation
 * @param {Object} params
 * @param {string} params.prompt - User prompt
 * @param {string} params.imageUrl - Image URL or base64
 * @param {import('zod').ZodSchema} params.schema - Zod schema for output validation
 * @param {string} params.provider - Provider name (optional, uses default)
 * @param {string} params.model - Model name (optional)
 * @returns {Promise<Object>} Validated response
 */
export async function runVisionRequest({ 
  prompt, 
  imageUrl, 
  schema = null, 
  provider = null,
  model = null 
}) {
  const aiProvider = provider ? getProvider(provider) : getDefaultProvider();
  
  // Check if provider supports vision
  if (!aiProvider.supportsVision()) {
    throw new Error(`Provider ${aiProvider.name} does not support vision requests`);
  }
  
  // If schema provided, use regenerateUntilValid for auto-retry
  if (schema) {
    return await regenerateUntilValid(
      async (previousErrors) => {
        let enhancedPrompt = prompt;
        
        if (previousErrors) {
          enhancedPrompt += '\n\n⚠️ PREVIOUS ATTEMPT FAILED:\n' +
                           previousErrors.join('\n') +
                           '\n\n🔧 FIX REQUIRED: Address the above errors.';
        }
        
        enhancedPrompt += '\n\n📋 OUTPUT FORMAT: Respond with valid JSON only. No markdown, no text.';
        
        const jsonSchema = convertZodSchema(schema);
        const response = await aiProvider.visionRequest({
          prompt: enhancedPrompt,
          imageUrl,
          model: model || config.VISION_MODEL,
          jsonSchema
        });
        
        return response;
      },
      schema,
      config.MAX_RETRIES || 10
    );
  }
  
  // No schema - just return raw response
  return await aiProvider.visionRequest({
    prompt,
    imageUrl,
    model: model || config.VISION_MODEL
  });
}

