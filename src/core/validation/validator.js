import { ZodError } from 'zod';

/**
 * Validates data against a Zod schema
 * @param {any} data - Data to validate
 * @param {import('zod').ZodSchema} schema - Zod schema
 * @returns {{ success: boolean, data?: any, errors?: string[] }}
 */
export function validate(data, schema) {
  try {
    const parsed = schema.parse(data);
    return { success: true, data: parsed };
  } catch (error) {
    if (error instanceof ZodError) {
      const errors = error.errors.map(err => 
        `${err.path.join('.')}: ${err.message}`
      );
      return { success: false, errors };
    }
    return { success: false, errors: [error.message] };
  }
}

/**
 * Validates and returns parsed data or throws
 * @param {any} data - Data to validate
 * @param {import('zod').ZodSchema} schema - Zod schema
 * @returns {any} Parsed data
 * @throws {Error} If validation fails
 */
export function validateOrThrow(data, schema) {
  const result = validate(data, schema);
  if (!result.success) {
    throw new Error(`Validation failed:\n${result.errors.join('\n')}`);
  }
  return result.data;
}

/**
 * Regenerates data using a generator function until it passes validation
 * @param {Function} generator - Async function that generates data
 * @param {import('zod').ZodSchema} schema - Zod schema
 * @param {number} maxRetries - Maximum number of retries
 * @returns {Promise<any>} Validated data
 */
export async function regenerateUntilValid(generator, schema, maxRetries = 10) {
  let lastErrors = null;
  let rateLimitDetected = false;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Pass previous errors to generator for self-correction
      const data = await generator(lastErrors);
      
      // Try to parse if it's a string
      let parsedData = data;
      if (typeof data === 'string') {
        try {
          // Remove markdown code blocks if present
          let cleaned = data.trim();
          if (cleaned.startsWith('```json')) {
            cleaned = cleaned.replace(/^```json\s*/, '').replace(/```\s*$/, '');
          } else if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/^```\s*/, '').replace(/```\s*$/, '');
          }
          parsedData = JSON.parse(cleaned);
        } catch (parseError) {
          lastErrors = [`Response is a string, not JSON. Parse error: ${parseError.message}`];
          console.warn(`Attempt ${attempt}/${maxRetries}: Could not parse response as JSON`);
          continue;
        }
      }
      
      const result = validate(parsedData, schema);
      
      if (result.success) {
        if (rateLimitDetected) {
          console.log(`✅ Successfully recovered using backup model`);
        }
        return result.data;
      }
      
      lastErrors = result.errors;
      console.warn(`Validation attempt ${attempt}/${maxRetries} failed:`, result.errors);
      
    } catch (error) {
      // Check if this is a rate limit error
      const errorStr = error.message.toLowerCase();
      const isRateLimit = errorStr.includes('429') || 
                         errorStr.includes('too many requests') || 
                         errorStr.includes('rate limit') ||
                         errorStr.includes('hourly usage limit');
      
      if (isRateLimit) {
        rateLimitDetected = true;
        console.warn(`⚠️  Rate limit detected on attempt ${attempt}/${maxRetries}, backup model should activate`);
      }
      
      lastErrors = [error.message];
      console.warn(`Generation attempt ${attempt}/${maxRetries} failed:`, error.message);
      
      // Add a small delay between retries to avoid hammering the API
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }
  
  throw new Error(
    `Failed to generate valid data after ${maxRetries} attempts.\n` +
    `Last errors: ${lastErrors?.join(', ')}`
  );
}

/**
 * Safely parses data with a schema, returning default on failure
 * @param {any} data - Data to parse
 * @param {import('zod').ZodSchema} schema - Zod schema
 * @param {any} defaultValue - Default value if parsing fails
 * @returns {any} Parsed data or default
 */
export function parseWithDefault(data, schema, defaultValue) {
  const result = validate(data, schema);
  return result.success ? result.data : defaultValue;
}

/**
 * Creates a validation wrapper for async functions
 * @param {Function} fn - Async function to wrap
 * @param {import('zod').ZodSchema} outputSchema - Schema for output validation
 * @returns {Function} Wrapped function with validation
 */
export function withOutputValidation(fn, outputSchema) {
  return async (...args) => {
    const result = await fn(...args);
    return validateOrThrow(result, outputSchema);
  };
}

