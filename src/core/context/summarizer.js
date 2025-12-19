import { runTextRequest } from '../../ai/requests.js';
import { hashContent } from '../../utils/file-ops.js';
import { config } from '../../utils/config.js';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

// Simple in-memory cache
const summaryCache = new Map();

/**
 * Get cache directory path
 * @returns {string}
 */
function getCacheDir() {
  const cacheDir = join(config.TEMP_DIR, 'summaries');
  if (!existsSync(cacheDir)) {
    mkdirSync(cacheDir, { recursive: true });
  }
  return cacheDir;
}

/**
 * Get cached summary by content hash
 * @param {string} hash - Content hash
 * @returns {string|null}
 */
function getCachedSummary(hash) {
  // Check memory cache first
  if (summaryCache.has(hash)) {
    return summaryCache.get(hash);
  }

  // Check disk cache if enabled
  if (config.ENABLE_CACHE) {
    const cachePath = join(getCacheDir(), `${hash}.txt`);
    if (existsSync(cachePath)) {
      const summary = readFileSync(cachePath, 'utf-8');
      summaryCache.set(hash, summary);
      return summary;
    }
  }

  return null;
}

/**
 * Cache a summary by content hash
 * @param {string} hash - Content hash
 * @param {string} summary - Summary text
 */
function cacheSummary(hash, summary) {
  summaryCache.set(hash, summary);

  if (config.ENABLE_CACHE) {
    const cachePath = join(getCacheDir(), `${hash}.txt`);
    writeFileSync(cachePath, summary, 'utf-8');
  }
}

/**
 * Summarize content using AI
 * @param {string} content - Content to summarize
 * @param {string} type - Content type (file, directory, code)
 * @returns {Promise<string>} Summary
 */
export async function summarizeContent(content, type = 'file') {
  // Check cache first
  const hash = hashContent(content);
  const cached = getCachedSummary(hash);
  if (cached) {
    return cached;
  }

  // Generate summary using AI
  const prompts = {
    file: `Summarize this file content, focusing on key functionality, exports, and dependencies:\n\n${content}`,
    directory: `Summarize this directory structure and its purpose:\n\n${content}`,
    code: `Provide a concise technical summary of this code:\n\n${content}`
  };

  const prompt = prompts[type] || prompts.file;
  
  const summary = await runTextRequest({
    prompt,
    systemPrompt: 'You are a code summarization assistant. Provide concise, technical summaries.',
    model: config.SUMMARIZATION_MODEL
  });

  // Cache the summary
  cacheSummary(hash, summary);

  return summary;
}

/**
 * Check if content needs summarization based on size
 * @param {string} content - Content to check
 * @returns {boolean}
 */
export function needsSummarization(content) {
  const maxSize = config.CONTEXT_MAX_SIZE / 10; // 10% of max context
  return content.length > maxSize;
}

/**
 * Chunk large content into smaller pieces
 * @param {string} content - Content to chunk
 * @param {number} chunkSize - Size of each chunk
 * @returns {string[]} Array of chunks
 */
export function chunkContent(content, chunkSize = 10000) {
  const chunks = [];
  for (let i = 0; i < content.length; i += chunkSize) {
    chunks.push(content.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Summarize large content in chunks
 * @param {string} content - Content to summarize
 * @param {string} type - Content type
 * @returns {Promise<string>} Aggregated summary
 */
export async function summarizeLargeContent(content, type = 'file') {
  const chunks = chunkContent(content);
  
  if (chunks.length === 1) {
    return await summarizeContent(content, type);
  }

  // Summarize each chunk
  const chunkSummaries = await Promise.all(
    chunks.map((chunk, i) => 
      summarizeContent(`[Part ${i + 1}/${chunks.length}]\n${chunk}`, type)
    )
  );

  // Combine summaries
  const combinedSummary = chunkSummaries.join('\n\n');

  // If combined summary is still too large, summarize it again
  if (needsSummarization(combinedSummary)) {
    return await summarizeContent(combinedSummary, type);
  }

  return combinedSummary;
}

