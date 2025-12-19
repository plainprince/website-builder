import { 
  readFile, 
  generateTree, 
  getAllFiles, 
  getFileSize 
} from '../../utils/file-ops.js';
import { 
  summarizeContent, 
  summarizeLargeContent, 
  needsSummarization 
} from './summarizer.js';
import { config } from '../../utils/config.js';
import { validateOrThrow } from '../validation/validator.js';
import { contextBundleSchema } from '../validation/schemas.js';

/**
 * Build a context bundle from various sources
 * @param {Object} params
 * @param {string|string[]} params.text - Arbitrary text content
 * @param {string[]} params.directories - Directory paths to include
 * @param {string[]} params.files - File paths to include
 * @param {Object[]} params.images - Image references (optional)
 * @param {string} params.mode - Context mode (codebase, global, feature, test)
 * @returns {Promise<Object>} Context bundle
 */
export async function buildContext({
  text = [],
  directories = [],
  files = [],
  images = [],
  mode = 'codebase'
}) {
  const bundle = {
    text: Array.isArray(text) ? text : [text],
    files: [],
    directories: [],
    mode,
    totalSize: 0
  };

  // Process directories
  for (const dirPath of directories) {
    const tree = generateTree(dirPath);
    const dirFiles = getAllFiles(dirPath, ['.js', '.html', '.css', '.json']);
    
    let dirContent = `Directory: ${dirPath}\n${tree}`;
    
    // Add file samples if mode is detailed
    if (mode === 'codebase' || mode === 'feature') {
      const samples = dirFiles.slice(0, 5).map(f => {
        try {
          const content = readFile(f);
          return `\n--- ${f} ---\n${content.slice(0, 500)}...`;
        } catch {
          return '';
        }
      }).join('\n');
      
      dirContent += samples;
    }

    const summary = needsSummarization(dirContent)
      ? await summarizeLargeContent(dirContent, 'directory')
      : undefined;

    bundle.directories.push({
      path: dirPath,
      tree,
      summary
    });

    bundle.totalSize += dirContent.length;
  }

  // Process files
  for (const filePath of files) {
    try {
      const content = readFile(filePath);
      const size = getFileSize(filePath);

      const summary = needsSummarization(content)
        ? await summarizeLargeContent(content, 'file')
        : undefined;

      bundle.files.push({
        path: filePath,
        content: summary || content,
        summary
      });

      bundle.totalSize += size;
    } catch (error) {
      console.warn(`Failed to read file ${filePath}:`, error.message);
    }
  }

  // Add text content
  const textSize = bundle.text.reduce((sum, t) => sum + t.length, 0);
  bundle.totalSize += textSize;

  // Validate bundle
  return validateOrThrow(bundle, contextBundleSchema);
}

/**
 * Convert context bundle to plain text format
 * @param {Object} bundle - Context bundle
 * @returns {string} Plain text representation
 */
export function bundleToText(bundle) {
  const sections = [];

  // Add text content
  if (bundle.text.length > 0) {
    sections.push('=== CONTEXT ===\n' + bundle.text.join('\n\n'));
  }

  // Add directory information
  for (const dir of bundle.directories) {
    sections.push(`=== DIRECTORY: ${dir.path} ===`);
    if (dir.summary) {
      sections.push(`Summary: ${dir.summary}`);
    }
    sections.push(dir.tree);
  }

  // Add file content
  for (const file of bundle.files) {
    sections.push(`=== FILE: ${file.path} ===`);
    if (file.summary) {
      sections.push(`Summary: ${file.summary}\n`);
    }
    sections.push(file.content);
  }

  return sections.join('\n\n');
}

/**
 * Build minimal context for a specific feature
 * @param {string} featureDescription - Feature description
 * @param {string[]} relatedFiles - Related file paths
 * @returns {Promise<Object>} Context bundle
 */
export async function buildFeatureContext(featureDescription, relatedFiles = []) {
  return await buildContext({
    text: [`Feature: ${featureDescription}`],
    files: relatedFiles,
    mode: 'feature'
  });
}

/**
 * Build global codebase context
 * @param {string} projectDir - Project directory
 * @returns {Promise<Object>} Context bundle
 */
export async function buildGlobalContext(projectDir) {
  return await buildContext({
    directories: [projectDir],
    mode: 'global'
  });
}

