import Anthropic from '@anthropic-ai/sdk';

/**
 * Anthropic provider implementation
 */
export class AnthropicProvider {
  constructor(apiKey) {
    if (!apiKey) {
      throw new Error('Anthropic API key is required');
    }
    this.client = new Anthropic({ apiKey });
    this.name = 'anthropic';
  }

  /**
   * Execute a text-only request
   * @param {Object} params
   * @param {string} params.prompt - User prompt
   * @param {string} params.systemPrompt - System instructions
   * @param {string} params.model - Model name
   * @param {Object} params.jsonSchema - JSON schema for structured output
   * @returns {Promise<Object>} Response object
   */
  async textRequest({ prompt, systemPrompt = '', model = 'claude-3-5-haiku-20241022', jsonSchema = null }) {
    let finalPrompt = prompt;
    
    // If schema provided, instruct model to output JSON
    if (jsonSchema) {
      finalPrompt += '\n\nRespond with valid JSON only, matching this structure:\n' + 
                     JSON.stringify(jsonSchema, null, 2);
    }

    const params = {
      model,
      max_tokens: 4096,
      messages: [{ role: 'user', content: finalPrompt }]
    };

    if (systemPrompt) {
      params.system = systemPrompt;
    }

    const response = await this.client.messages.create(params);
    const content = response.content[0].text;

    return jsonSchema ? JSON.parse(content) : content;
  }

  /**
   * Execute a vision request with image
   * @param {Object} params
   * @param {string} params.prompt - User prompt
   * @param {string} params.imageUrl - Image URL or base64
   * @param {string} params.model - Model name
   * @param {Object} params.jsonSchema - JSON schema for structured output
   * @returns {Promise<Object>} Response object
   */
  async visionRequest({ prompt, imageUrl, model = 'claude-3-5-sonnet-20241022', jsonSchema = null }) {
    let finalPrompt = prompt;
    
    if (jsonSchema) {
      finalPrompt += '\n\nRespond with valid JSON only, matching this structure:\n' + 
                     JSON.stringify(jsonSchema, null, 2);
    }

    // Handle base64 or URL
    const imageContent = imageUrl.startsWith('data:') 
      ? {
          type: 'image',
          source: {
            type: 'base64',
            media_type: 'image/png',
            data: imageUrl.split(',')[1]
          }
        }
      : {
          type: 'image',
          source: {
            type: 'url',
            url: imageUrl
          }
        };

    const response = await this.client.messages.create({
      model,
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: finalPrompt },
            imageContent
          ]
        }
      ]
    });

    const content = response.content[0].text;
    return jsonSchema ? JSON.parse(content) : content;
  }

  /**
   * Check if provider supports vision requests
   * @returns {boolean}
   */
  supportsVision() {
    return true;
  }
}

