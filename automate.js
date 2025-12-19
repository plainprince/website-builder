#!/usr/bin/env node

/**
 * Automation Script for AI Website Builder
 * Handles clarification questions automatically using AI
 */

import { buildWebsite } from './src/index.js';

/**
 * Kill any process on port 3000
 */
async function killPort3000() {
  const { exec } = await import('child_process');
  const { promisify } = await import('util');
  const execAsync = promisify(exec);
  
  try {
    await execAsync('lsof -ti:3000 | xargs kill -9 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 500));
  } catch (error) {
    // Ignore errors
  }
}

/**
 * Main automation function
 * @param {string} prompt - User prompt
 * @param {Object} options - Build options
 */
async function automatedBuild(prompt, options = {}) {
  const {
    includeScreenshot = false,
    maxTestRetries = 2
  } = options;

  console.log('\n🚀 Starting automated build...\n');
  
  // Kill any existing process on port 3000
  await killPort3000();
  
  console.log(`📝 Prompt: ${prompt}\n`);

  // Run the build with autoMode enabled
  const result = await buildWebsite(prompt, {
    includeScreenshot,
    maxTestRetries,
    autoMode: true  // Enable AI clarification handling
  });

  console.log('\n✅ Build complete!\n');
  console.log(`📁 Project: ${result.projectDir}`);
  console.log(`🧪 Tests: ${result.testResults.passed}/${result.testResults.total} passed`);
  
  if (result.testResults.failed > 0) {
    console.log(`⚠️  Failed: ${result.testResults.failed}`);
  }

  return result;
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const prompt = process.argv[2];
  
  if (!prompt) {
    console.error('Usage: bun automate.js "your website description"');
    console.error('\nExample:');
    console.error('  bun automate.js "Build a todo app with categories"');
    process.exit(1);
  }

  try {
    await automatedBuild(prompt, {
      includeScreenshot: false,
      maxTestRetries: 2
    });
  } catch (error) {
    console.error('\n❌ Build failed:', error.message);
    if (error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

export { automatedBuild };

