/**
 * Local LLM provider implementation (Ollama/LM Studio)
 */
export class LocalProvider {
  constructor(baseUrl, model, backupModels = null) {
    if (!baseUrl) {
      throw new Error('Local LLM URL is required');
    }
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.model = model || 'llama2';
    
    // Parse backup models from semicolon-separated string
    if (backupModels) {
      this.backupModels = backupModels.split(';').map(m => m.trim()).filter(m => m);
    } else {
      this.backupModels = [];
    }
    
    this.name = 'local';
    this.currentBackupIndex = -1; // -1 means using primary model
  }

  /**
   * Check if error is a rate limit error
   * @param {Error} error
   * @returns {boolean}
   */
  isRateLimitError(error) {
    const errorStr = error.message.toLowerCase();
    return errorStr.includes('429') || 
           errorStr.includes('too many requests') || 
           errorStr.includes('rate limit') ||
           errorStr.includes('hourly usage limit');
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
  async textRequest({ prompt, systemPrompt = '', model = null, jsonSchema = null }) {
    // Determine which model to use (always start with primary unless model specified)
    let useModel;
    if (model) {
      useModel = model;
    } else {
      useModel = this.model;
      // Reset backup index for each new request to always try primary first
      this.currentBackupIndex = -1;
    }
    
    // If schema provided, instruct model to output JSON
    let finalPrompt = prompt;
    if (jsonSchema) {
      finalPrompt += '\n\nRespond with valid JSON only. No markdown, no code blocks, just the JSON object matching this structure:\n' + 
                     JSON.stringify(jsonSchema, null, 2);
    }

    // Try with current model, cascade through backups on rate limit
    try {
      return await this._executeRequest(useModel, finalPrompt, systemPrompt, jsonSchema);
    } catch (error) {
      // If rate limit or timeout, try next backup model
      const shouldTryBackup = this.isRateLimitError(error) || 
                             error.message.includes('timed out') ||
                             error.message.includes('timeout');
      
      if (shouldTryBackup && this.backupModels.length > 0) {
        // Try next backup in the list
        const nextBackupIndex = this.currentBackupIndex + 1;
        
        if (nextBackupIndex < this.backupModels.length) {
          const nextBackup = this.backupModels[nextBackupIndex];
          console.warn(`⚠️  Issue with ${useModel} (${error.message.split('\n')[0]}), switching to backup model ${nextBackupIndex + 1}/${this.backupModels.length}: ${nextBackup}`);
          this.currentBackupIndex = nextBackupIndex;
          
          try {
            return await this._executeRequest(nextBackup, finalPrompt, systemPrompt, jsonSchema);
          } catch (backupError) {
            // If this backup also fails, try the next one recursively
            if ((this.isRateLimitError(backupError) || backupError.message.includes('timed out')) && 
                nextBackupIndex + 1 < this.backupModels.length) {
              // Recursively try next backup
              return await this.textRequest({ prompt, systemPrompt, model: null, jsonSchema });
            }
            throw backupError;
          }
        } else {
          throw new Error(`All models exhausted (primary + ${this.backupModels.length} backups). Last error: ${error.message}`);
        }
      }
      throw error;
    }
  }

  /**
   * Internal method to execute the actual request
   * @private
   */
  async _executeRequest(model, prompt, systemPrompt, jsonSchema) {
    // Import config for timeout settings
    const { config } = await import('../../utils/config.js');
    
    // Check if URL looks like OpenAI-compatible endpoint (has /v1)
    const isOpenAICompatible = this.baseUrl.includes('/v1');

    // Create timeout controller with smart timeout detection
    const isReasoningModel = model.includes('deepseek-r1') || model.includes('qwen-r');
    const isCloudModel = model.includes(':cloud') || model.includes('cloud');
    const isLargeModel = model.includes('671b') || model.includes('480b') || model.includes('120b');
    
    // Set timeout based on model type (in seconds from config, convert to ms)
    let timeoutSeconds;
    if (isReasoningModel) {
      timeoutSeconds = config.LLM_TIMEOUT_REASONING;
    } else if (isCloudModel || isLargeModel) {
      timeoutSeconds = config.LLM_TIMEOUT_CLOUD;
    } else {
      timeoutSeconds = config.LLM_TIMEOUT_REGULAR;
    }
    
    // If timeout is 0, don't set a timeout (infinite wait)
    const controller = new AbortController();
    let timeoutId = null;
    
    if (timeoutSeconds > 0) {
      const timeoutMs = timeoutSeconds * 1000;
      timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    }

    try {
      if (isOpenAICompatible) {
        // Use OpenAI-compatible chat completions API
        const messages = [
          { role: 'system', content: systemPrompt || 'You are a helpful assistant.' },
          { role: 'user', content: prompt }
        ].filter(m => m.content);

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7,
          options: {
            num_predict: 2048,  // Limit output tokens for faster response
            num_ctx: 4096,      // Context window
            top_p: 0.9,
            top_k: 40
          },
          ...(jsonSchema && { response_format: { type: 'json_object' } })
        }),
        signal: controller.signal
      });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Local LLM request failed: ${response.statusText}\n${errorText}`);
        }

        const data = await response.json();
        const content = data.choices[0].message.content;

        return jsonSchema ? JSON.parse(content) : content;

      } else {
        // Use Ollama native API
        let ollamaPrompt = prompt;
        if (systemPrompt) {
          ollamaPrompt = `${systemPrompt}\n\n${prompt}`;
        }

      const response = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: ollamaPrompt,
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: 2048,  // Limit output tokens for faster response
            num_ctx: 4096,      // Context window
            top_p: 0.9,
            top_k: 40
          }
        }),
        signal: controller.signal
      });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Local LLM request failed: ${response.statusText}\n${errorText}`);
        }

        const data = await response.json();
        const content = data.response;

        return jsonSchema ? JSON.parse(content) : content;
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        const timeoutDisplay = timeoutSeconds > 0 ? `${timeoutSeconds}s` : 'no timeout set';
        throw new Error(`The operation timed out after ${timeoutDisplay} for model ${model}`);
      }
      throw error;
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    }
  }

  /**
   * Execute a vision request with image
   * Note: Most local models don't support vision
   * @param {Object} params
   * @returns {Promise<Object>} Response object
   */
  async visionRequest({ prompt, imageUrl, model = null, jsonSchema = null }) {
    throw new Error('Vision requests are not supported by most local models');
  }

  /**
   * Check if provider supports vision requests
   * @returns {boolean}
   */
  supportsVision() {
    return false;
  }
}

