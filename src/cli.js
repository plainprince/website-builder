#!/usr/bin/env node

import enquirer from 'enquirer';
import { buildWebsite } from './index.js';
import pc from 'picocolors';
import ora from 'ora';
import { config } from './utils/config.js';

const { Input, Confirm } = enquirer;

/**
 * Display welcome banner
 */
function displayBanner() {
  console.log('\n' + pc.bold(pc.cyan('================================')));
  console.log(pc.bold(pc.cyan('   AI Website Builder v1.0')));
  console.log(pc.bold(pc.cyan('================================')) + '\n');
  console.log(pc.gray('An autonomous pipeline that builds websites from prompts.\n'));
}

/**
 * Validate configuration
 */
function validateConfiguration() {
  const provider = config.DEFAULT_PROVIDER;
  
  if (provider === 'openai' && !config.OPENAI_API_KEY) {
    console.error(pc.red('Error: OPENAI_API_KEY not set in .env file'));
    process.exit(1);
  }
  
  if (provider === 'anthropic' && !config.ANTHROPIC_API_KEY) {
    console.error(pc.red('Error: ANTHROPIC_API_KEY not set in .env file'));
    process.exit(1);
  }

  console.log(pc.green(`Using provider: ${provider}\n`));
}

/**
 * Get user prompt
 * @returns {Promise<string>}
 */
async function getUserPrompt() {
  const prompt = await new Input({
    name: 'prompt',
    message: 'Describe the website you want to build:',
    validate: (value) => {
      if (!value || value.trim().length < 10) {
        return 'Please provide a more detailed description (at least 10 characters)';
      }
      return true;
    }
  }).run();

  return prompt;
}

/**
 * Get build options
 * @returns {Promise<Object>}
 */
async function getBuildOptions() {
  const includeScreenshot = await new Confirm({
    name: 'screenshot',
    message: 'Capture screenshot for visual analysis?',
    initial: true
  }).run();

  return {
    includeScreenshot,
    maxTestRetries: 2
  };
}

/**
 * Display final results
 * @param {Object} result - Build result
 */
function displayResults(result) {
  console.log('\n' + pc.bold(pc.green('Build Complete!')));
  console.log(pc.cyan('='.repeat(60)) + '\n');
  
  console.log(pc.bold('Project:'), pc.white(result.projectName));
  console.log(pc.bold('Location:'), pc.white(result.projectDir));
  console.log(pc.bold('Tests:'), pc.white(`${result.testResults.passed}/${result.testResults.total} passed`));
  
  if (result.testResults.failed > 0) {
    console.log(pc.yellow(`  ${result.testResults.failed} tests failed`));
  }

  console.log(pc.bold('\nFeatures:'), pc.white(`${result.implementationResults.implemented.length} implemented`));
  
  if (result.implementationResults.failed.length > 0) {
    console.log(pc.red(`  ${result.implementationResults.failed.length} features failed`));
  }

  console.log('\n' + pc.bold('Next Steps:'));
  console.log(pc.white(`  1. cd ${result.projectDir}`));
  console.log(pc.white('  2. Serve the files with any web server'));
  console.log(pc.white('  3. Check README.md for details\n'));
}

/**
 * Main CLI entry point
 */
async function main() {
  try {
    displayBanner();
    validateConfiguration();

    // Get user input
    const prompt = await getUserPrompt();
    const options = await getBuildOptions();

    console.log('\n' + pc.cyan('Starting build process...\n'));

    // Run the build
    const result = await buildWebsite(prompt, options);

    // Display results
    displayResults(result);

  } catch (error) {
    console.error('\n' + pc.red(pc.bold('Build Failed!')));
    console.error(pc.red(error.message));
    
    if (process.env.LOG_LEVEL === 'debug') {
      console.error('\n' + pc.gray(error.stack));
    }
    
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { main };

