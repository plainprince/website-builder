import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

// Default configuration
const defaults = {
  DEFAULT_PROVIDER: 'openai',
  SPEC_MODEL: 'gpt-4o-mini',
  IMPLEMENTATION_MODEL: 'gpt-4o-mini',
  VISION_MODEL: 'gpt-4o',
  SUMMARIZATION_MODEL: 'gpt-4o-mini',
  MAX_RETRIES: 3,
  CONTEXT_MAX_SIZE: 100000,
  ENABLE_CACHE: true,
  LOG_LEVEL: 'info',
  OUTPUT_DIR: './projects',
  TEMP_DIR: './.tmp'
};

/**
 * Loads configuration from environment variables and .env file
 * @returns {Object} Configuration object
 */
export function loadConfig() {
  // Try to load .env file if it exists
  const envPath = join(process.cwd(), '.env');
  if (existsSync(envPath)) {
    const envContent = readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const match = line.match(/^([^=:#]+)=(.*)$/);
      if (match && !process.env[match[1]]) {
        process.env[match[1]] = match[2].trim();
      }
    });
  }

  return {
    // API Keys
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    LOCAL_LLM_URL: process.env.LOCAL_LLM_URL || 'http://localhost:11434',
    LOCAL_LLM_MODEL: process.env.LOCAL_LLM_MODEL || 'llama2',
    LOCAL_LLM_BACKUP_MODELS: process.env.LOCAL_LLM_BACKUP_MODELS || 'llama3.2:1b',
    
    // Provider Configuration
    DEFAULT_PROVIDER: process.env.DEFAULT_PROVIDER || defaults.DEFAULT_PROVIDER,
    
    // Model Configuration
    SPEC_MODEL: process.env.SPEC_MODEL || defaults.SPEC_MODEL,
    IMPLEMENTATION_MODEL: process.env.IMPLEMENTATION_MODEL || defaults.IMPLEMENTATION_MODEL,
    VISION_MODEL: process.env.VISION_MODEL || defaults.VISION_MODEL,
    SUMMARIZATION_MODEL: process.env.SUMMARIZATION_MODEL || defaults.SUMMARIZATION_MODEL,
    
    // System Configuration
    MAX_RETRIES: parseInt(process.env.MAX_RETRIES || '10'),
    CONTEXT_MAX_SIZE: parseInt(process.env.CONTEXT_MAX_SIZE || defaults.CONTEXT_MAX_SIZE),
    ENABLE_CACHE: process.env.ENABLE_CACHE !== 'false',
    LOG_LEVEL: process.env.LOG_LEVEL || defaults.LOG_LEVEL,
    
    // Output Configuration
    OUTPUT_DIR: process.env.OUTPUT_DIR || defaults.OUTPUT_DIR,
    TEMP_DIR: process.env.TEMP_DIR || defaults.TEMP_DIR,
    
    // Server Configuration
    TEST_SERVER_PORT: parseInt(process.env.TEST_SERVER_PORT || '3000'),
    SERVER_HEALTH_CHECK_TIMEOUT: parseInt(process.env.SERVER_HEALTH_CHECK_TIMEOUT || '10000'),
    
    // LLM Request Timeouts (in seconds, 0 = no timeout)
    LLM_TIMEOUT_REGULAR: parseInt(process.env.LLM_TIMEOUT_REGULAR || '300'),      // 5 minutes default
    LLM_TIMEOUT_CLOUD: parseInt(process.env.LLM_TIMEOUT_CLOUD || '600'),          // 10 minutes default
    LLM_TIMEOUT_REASONING: parseInt(process.env.LLM_TIMEOUT_REASONING || '900')   // 15 minutes default
  };
}

/**
 * Validates that required configuration is present
 * @param {Object} config - Configuration object
 * @param {string} provider - Provider name
 * @throws {Error} If required config is missing
 */
export function validateConfig(config, provider) {
  if (provider === 'openai' && !config.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is required for OpenAI provider');
  }
  
  if (provider === 'anthropic' && !config.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is required for Anthropic provider');
  }
  
  if (provider === 'local' && !config.LOCAL_LLM_URL) {
    throw new Error('LOCAL_LLM_URL is required for local provider');
  }
}

// Export singleton instance
export const config = loadConfig();

