import OpenAI from 'openai';

/**
 * OpenAI provider implementation
 */
export class OpenAIProvider {
  constructor(apiKey) {
    if (!apiKey) {
      throw new Error('OpenAI API key is required');
    }
    this.client = new OpenAI({ apiKey });
    this.name = 'openai';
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
  async textRequest({ prompt, systemPrompt = '', model = 'gpt-4o-mini', jsonSchema = null }) {
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ].filter(m => m.content);

    const params = {
      model,
      messages,
      temperature: 0.7
    };

    // Use structured output if schema provided
    if (jsonSchema) {
      params.response_format = {
        type: 'json_schema',
        json_schema: {
          name: 'response',
          strict: true,
          schema: jsonSchema
        }
      };
    }

    const response = await this.client.chat.completions.create(params);
    const content = response.choices[0].message.content;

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
  async visionRequest({ prompt, imageUrl, model = 'gpt-4o', jsonSchema = null }) {
    const messages = [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: imageUrl } }
        ]
      }
    ];

    const params = {
      model,
      messages,
      temperature: 0.7
    };

    if (jsonSchema) {
      params.response_format = {
        type: 'json_schema',
        json_schema: {
          name: 'response',
          strict: true,
          schema: jsonSchema
        }
      };
    }

    const response = await this.client.chat.completions.create(params);
    const content = response.choices[0].message.content;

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

