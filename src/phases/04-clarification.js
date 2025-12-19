import enquirer from 'enquirer';
import { info, success } from '../utils/logger.js';
import { runTextRequest } from '../ai/requests.js';
import { config } from '../utils/config.js';
import pc from 'picocolors';
import { z } from 'zod';

const { Select, Confirm, Input } = enquirer;

const aiClarificationSchema = z.object({
  answers: z.array(z.object({
    shouldInclude: z.boolean(),
    answer: z.string(),
    reasoning: z.string()
  }))
});

/**
 * Ask user about a missing feature
 * @param {Object} feature - Missing feature object
 * @returns {Promise<Object>} User response
 */
async function askAboutFeature(feature) {
  console.log('\n' + pc.cyan('Missing Feature Detected:'));
  console.log(pc.white(feature.description));
  console.log(pc.gray(`Our assumption: ${feature.reconstructedIntent}\n`));

  const shouldInclude = await new Confirm({
    name: 'include',
    message: feature.question || `Should this feature be included?`
  }).run();

  let details = '';
  if (shouldInclude) {
    details = await new Input({
      name: 'details',
      message: 'Any additional details? (optional)',
      initial: ''
    }).run();
  }

  return {
    featureId: feature.id,
    question: feature.question,
    shouldInclude,
    answer: shouldInclude ? (details || feature.reconstructedIntent) : 'Not included',
    originalFeature: feature
  };
}

/**
 * AI-powered automatic clarification
 * @param {Array} features - Features needing clarification
 * @param {string} originalPrompt - Original user prompt
 * @returns {Promise<Array>} AI responses
 */
async function handleWithAI(features, originalPrompt) {
  info(`Using AI to answer ${features.length} clarification(s)...`);

  const systemPrompt = `You are a product manager helping to clarify website requirements.
Given the original prompt and clarification questions, provide sensible answers.

Rules:
- Be practical and realistic
- Choose the simpler option when in doubt
- Assume static website unless explicitly stated
- Default to client-side only (no backend) for simple features
- For todo/task apps: include local storage for persistence`;

  const prompt = `Original prompt: "${originalPrompt}"

Clarification questions:
${features.map((f, i) => `${i + 1}. ${f.question || f.description}`).join('\n')}

For each question, provide:
1. Whether to include the feature (true/false)
2. Your answer/decision
3. Brief reasoning (one sentence)

Respond with JSON only.`;

  const response = await runTextRequest({
    prompt,
    systemPrompt,
    schema: aiClarificationSchema,
    model: config.IMPLEMENTATION_MODEL
  });

  return response.answers.map((answer, index) => {
    info(`  ✓ ${answer.shouldInclude ? '✅ Include' : '❌ Skip'}: ${answer.answer}`);
    return {
      featureId: features[index].id,
      question: features[index].question,
      answer: answer.answer,
      shouldInclude: answer.shouldInclude,
      originalFeature: features[index]
    };
  });
}

/**
 * Phase 4: Interactive Clarification
 * Asks user about missing features that need clarification
 * 
 * @param {Object} missingFeatures - Missing features from phase 3
 * @param {Object} spec - Initial specification
 * @param {Object} options - Options (autoMode for automation)
 * @returns {Promise<Object>} Clarification responses
 */
export async function phaseClarification(missingFeatures, spec, options = {}) {
  info('Starting Phase 4: Interactive Clarification');

  const { needingClarification, assumptions } = missingFeatures;
  const { autoMode = false, originalPrompt = '' } = options;

  if (needingClarification.length === 0) {
    success('No clarification needed - all features are clear');
    return {
      responses: [],
      assumptions: assumptions.map(a => a.reconstructedIntent)
    };
  }

  let responses = [];

  if (autoMode && originalPrompt) {
    // Use AI to answer questions
    responses = await handleWithAI(needingClarification, originalPrompt);
  } else {
    // Interactive mode
    console.log('\n' + pc.bold(pc.yellow(`We found ${needingClarification.length} feature(s) that need your input:`)));

    for (const feature of needingClarification) {
      const response = await askAboutFeature(feature);
      responses.push(response);
    }
  }

  // Add assumptions as automatic inclusions
  const autoIncluded = assumptions.map(a => ({
    featureId: a.id,
    question: null,
    shouldInclude: true,
    answer: a.reconstructedIntent,
    originalFeature: a
  }));

  success(`Clarification complete: ${responses.filter(r => r.shouldInclude).length} features confirmed`);

  return {
    responses: [...responses, ...autoIncluded],
    userClarifications: responses.filter(r => r.shouldInclude),
    assumptions: assumptions.map(a => a.reconstructedIntent)
  };
}

