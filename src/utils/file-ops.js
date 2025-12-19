import { 
  readFileSync, 
  writeFileSync, 
  existsSync, 
  mkdirSync, 
  unlinkSync,
  readdirSync,
  statSync 
} from 'fs';
import { join, dirname, relative } from 'path';
import { createHash } from 'crypto';

/**
 * Read a file's contents
 * @param {string} path - File path
 * @returns {string} File contents
 */
export function readFile(path) {
  if (!existsSync(path)) {
    throw new Error(`File not found: ${path}`);
  }
  return readFileSync(path, 'utf-8');
}

/**
 * Write contents to a file
 * @param {string} path - File path
 * @param {string} content - File content
 */
export function writeFile(path, content) {
  const dir = dirname(path);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(path, content, 'utf-8');
}

/**
 * Delete a file
 * @param {string} path - File path
 */
export function deleteFile(path) {
  if (existsSync(path)) {
    unlinkSync(path);
  }
}

/**
 * Check if a file exists
 * @param {string} path - File path
 * @returns {boolean}
 */
export function fileExists(path) {
  return existsSync(path);
}

/**
 * Generate SHA-256 hash of content
 * @param {string} content - Content to hash
 * @returns {string} Hex hash
 */
export function hashContent(content) {
  return createHash('sha256').update(content).digest('hex');
}

/**
 * Generate a directory tree structure
 * @param {string} dirPath - Directory path
 * @param {number} maxDepth - Maximum depth (default 3)
 * @param {number} currentDepth - Current depth (internal)
 * @returns {string} Tree representation
 */
export function generateTree(dirPath, maxDepth = 3, currentDepth = 0) {
  if (!existsSync(dirPath) || currentDepth >= maxDepth) {
    return '';
  }

  const items = readdirSync(dirPath);
  const lines = [];

  for (const item of items) {
    // Skip common ignore patterns
    if (item.startsWith('.') || item === 'node_modules') {
      continue;
    }

    const fullPath = join(dirPath, item);
    const stats = statSync(fullPath);
    const indent = '  '.repeat(currentDepth);

    if (stats.isDirectory()) {
      lines.push(`${indent}${item}/`);
      lines.push(generateTree(fullPath, maxDepth, currentDepth + 1));
    } else {
      lines.push(`${indent}${item}`);
    }
  }

  return lines.filter(Boolean).join('\n');
}

/**
 * Get all files in a directory recursively
 * @param {string} dirPath - Directory path
 * @param {string[]} extensions - File extensions to include (optional)
 * @returns {string[]} Array of file paths
 */
export function getAllFiles(dirPath, extensions = null) {
  if (!existsSync(dirPath)) {
    return [];
  }

  const files = [];
  const items = readdirSync(dirPath);

  for (const item of items) {
    if (item.startsWith('.') || item === 'node_modules') {
      continue;
    }

    const fullPath = join(dirPath, item);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      files.push(...getAllFiles(fullPath, extensions));
    } else {
      if (!extensions || extensions.some(ext => item.endsWith(ext))) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

/**
 * Get file size in bytes
 * @param {string} path - File path
 * @returns {number} Size in bytes
 */
export function getFileSize(path) {
  if (!existsSync(path)) {
    return 0;
  }
  return statSync(path).size;
}

/**
 * Ensure a directory exists
 * @param {string} path - Directory path
 */
export function ensureDir(path) {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true });
  }
}

