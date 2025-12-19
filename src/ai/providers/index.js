import { OpenAIProvider } from './openai.js';
import { AnthropicProvider } from './anthropic.js';
import { LocalProvider } from './local.js';
import { config, validateConfig } from '../../utils/config.js';

// Provider registry
const providers = new Map();

/**
 * Initialize a provider by name
 * @param {string} name - Provider name (openai, anthropic, local)
 * @returns {Object} Provider instance
 */
export function initProvider(name) {
  // Return cached provider if exists
  if (providers.has(name)) {
    return providers.get(name);
  }

  // Validate config for this provider
  validateConfig(config, name);

  let provider;
  
  switch (name) {
    case 'openai':
      provider = new OpenAIProvider(config.OPENAI_API_KEY);
      break;
      
    case 'anthropic':
      provider = new AnthropicProvider(config.ANTHROPIC_API_KEY);
      break;
      
    case 'local':
      provider = new LocalProvider(
        config.LOCAL_LLM_URL, 
        config.LOCAL_LLM_MODEL,
        config.LOCAL_LLM_BACKUP_MODELS
      );
      break;
      
    default:
      throw new Error(`Unknown provider: ${name}`);
  }

  // Cache provider instance
  providers.set(name, provider);
  return provider;
}

/**
 * Get the default provider
 * @returns {Object} Provider instance
 */
export function getDefaultProvider() {
  return initProvider(config.DEFAULT_PROVIDER);
}

/**
 * Get a specific provider
 * @param {string} name - Provider name
 * @returns {Object} Provider instance
 */
export function getProvider(name) {
  return initProvider(name);
}

/**
 * Check if a provider supports vision
 * @param {string} name - Provider name
 * @returns {boolean}
 */
export function providerSupportsVision(name) {
  const provider = initProvider(name);
  return provider.supportsVision();
}

/**
 * Clear provider cache (useful for testing)
 */
export function clearProviders() {
  providers.clear();
}

