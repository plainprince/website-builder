import { runTextRequest } from '../ai/requests.js';
import { config } from '../utils/config.js';
import { info, success } from '../utils/logger.js';
import { z } from 'zod';

const missingFeaturesResponseSchema = z.object({
  missingFeatures: z.array(z.object({
    id: z.string(),
    description: z.string(),
    needsClarification: z.boolean(),
    question: z.string().optional(),
    reconstructedIntent: z.string()
  }))
});

/**
 * Analyze specification for missing or implied features
 * @param {Object} spec - Initial specification
 * @returns {Promise<Array>} List of missing features
 */
async function analyzeMissingFeatures(spec) {
  const systemPrompt = `You are a requirements analyst. Analyze the specification and identify:
1. Missing features that should be included
2. Implied functionality not explicitly stated
3. Common website features that might be missing

For each missing feature, determine if user clarification is needed or if it can be assumed.

Return JSON:
{
  "missingFeatures": [
    {
      "id": "missing-1",
      "description": "Feature description",
      "needsClarification": true/false,
      "question": "Question for user (if clarification needed)",
      "reconstructedIntent": "What you think the user meant"
    }
  ]
}`;

  const prompt = `Analyze this specification for missing features:\n\n${JSON.stringify(spec, null, 2)}`;

  const response = await runTextRequest({
    prompt,
    systemPrompt,
    schema: missingFeaturesResponseSchema,
    model: config.SPEC_MODEL
  });

  return response.missingFeatures;
}

/**
 * Phase 3: Missing Feature Detection
 * Identifies gaps in the specification
 * 
 * @param {Object} spec - Initial specification
 * @returns {Promise<Object>} Missing features analysis
 */
export async function phaseMissingFeatures(spec) {
  info('Starting Phase 3: Missing Feature Detection');

  const missingFeatures = await analyzeMissingFeatures(spec);

  const needingClarification = missingFeatures.filter(f => f.needsClarification);
  const assumptions = missingFeatures.filter(f => !f.needsClarification);

  success(`Found ${missingFeatures.length} potential missing features`);
  info(`Need clarification: ${needingClarification.length}`);
  info(`Can be assumed: ${assumptions.length}`);

  return {
    all: missingFeatures,
    needingClarification,
    assumptions
  };
}

