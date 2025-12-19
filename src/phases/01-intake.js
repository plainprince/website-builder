import { writeFile } from '../utils/file-ops.js';
import { join } from 'path';
import { config } from '../utils/config.js';
import { info, success } from '../utils/logger.js';

/**
 * Phase 1: Prompt Intake
 * Accepts and canonicalizes the user's initial prompt
 * 
 * @param {string} prompt - User's initial prompt
 * @returns {Promise<Object>} Prompt reference
 */
export async function phaseIntake(prompt) {
  info('Starting Phase 1: Prompt Intake');

  // Validate prompt
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw new Error('Prompt must be a non-empty string');
  }

  // Canonicalize: trim and normalize whitespace
  const canonicalPrompt = prompt.trim().replace(/\s+/g, ' ');

  // Create timestamp for uniqueness
  const timestamp = new Date().toISOString();

  // Store prompt immutably
  const promptRef = {
    original: prompt,
    canonical: canonicalPrompt,
    timestamp,
    id: `prompt_${Date.now()}`
  };

  // Save to temp directory for reference
  const promptPath = join(config.TEMP_DIR, `${promptRef.id}.txt`);
  writeFile(promptPath, JSON.stringify(promptRef, null, 2));

  success(`Prompt intake complete: ${canonicalPrompt.slice(0, 100)}...`);

  return promptRef;
}

