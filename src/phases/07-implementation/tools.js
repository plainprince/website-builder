import { writeFile, readFile, deleteFile, fileExists } from '../../utils/file-ops.js';
import { validateOrThrow } from '../../core/validation/validator.js';
import { fileOperationSchema } from '../../core/validation/schemas.js';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Execute a file operation
 * @param {Object} operation - File operation
 * @param {string} baseDir - Base directory
 * @returns {Promise<Object>} Result
 */
export async function executeFileOperation(operation, baseDir) {
  const validated = validateOrThrow(operation, fileOperationSchema);
  const { type, path, content, reason } = validated;
  
  const fullPath = path.startsWith('/') ? path : `${baseDir}/${path}`;

  switch (type) {
    case 'create':
      if (fileExists(fullPath)) {
        throw new Error(`File already exists: ${fullPath}`);
      }
      writeFile(fullPath, content || '');
      return { success: true, path: fullPath, action: 'created' };

    case 'update':
      if (!fileExists(fullPath)) {
        throw new Error(`File does not exist: ${fullPath}`);
      }
      writeFile(fullPath, content || '');
      return { success: true, path: fullPath, action: 'updated' };

    case 'delete':
      if (!fileExists(fullPath)) {
        return { success: true, path: fullPath, action: 'already-deleted' };
      }
      deleteFile(fullPath);
      return { success: true, path: fullPath, action: 'deleted' };

    default:
      throw new Error(`Unknown operation type: ${type}`);
  }
}

/**
 * Execute a command in a directory
 * @param {string} command - Command to execute
 * @param {string} cwd - Working directory
 * @returns {Promise<Object>} Result with stdout and stderr
 */
export async function executeCommand(command, cwd) {
  try {
    const { stdout, stderr } = await execAsync(command, { cwd });
    return {
      success: true,
      stdout: stdout.trim(),
      stderr: stderr.trim()
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      stdout: error.stdout?.trim() || '',
      stderr: error.stderr?.trim() || ''
    };
  }
}

/**
 * Batch execute multiple file operations
 * @param {Array} operations - Array of operations
 * @param {string} baseDir - Base directory
 * @returns {Promise<Array>} Results
 */
export async function batchExecuteOperations(operations, baseDir) {
  const results = [];

  for (const operation of operations) {
    try {
      const result = await executeFileOperation(operation, baseDir);
      results.push({ ...result, operation });
    } catch (error) {
      results.push({
        success: false,
        error: error.message,
        operation
      });
    }
  }

  return results;
}

/**
 * Create a basic HTML file
 * @param {string} path - File path
 * @param {string} title - Page title
 * @param {string} content - Body content
 * @returns {Object} File operation
 */
export function createHtmlFile(path, title, content) {
  return {
    type: 'create',
    path,
    content: `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    ${content}
    <script src="script.js"></script>
</body>
</html>`,
    reason: `Create HTML page: ${title}`
  };
}

/**
 * Create a basic CSS file
 * @param {string} path - File path
 * @param {string} content - CSS content
 * @returns {Object} File operation
 */
export function createCssFile(path, content) {
  return {
    type: 'create',
    path,
    content,
    reason: 'Create stylesheet'
  };
}

/**
 * Create a basic JavaScript file
 * @param {string} path - File path
 * @param {string} content - JS content
 * @returns {Object} File operation
 */
export function createJsFile(path, content) {
  return {
    type: 'create',
    path,
    content,
    reason: 'Create JavaScript file'
  };
}

