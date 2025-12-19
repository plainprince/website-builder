import { z } from 'zod';

// SVG Logo Schema
export const svgLogoSchema = z.object({
  content: z.string().refine(
    (val) => val.startsWith('<svg') && val.endsWith('</svg>'),
    { message: 'Must be valid SVG markup' }
  ),
  description: z.string().min(10).max(200)
});

// Project Metadata Schema
export const projectMetadataSchema = z.object({
  name: z.string().min(3).max(100),
  shortName: z.string().min(2).max(30),
  url: z.string().url(),
  logo: svgLogoSchema
});

// Requirement Schema
export const requirementSchema = z.object({
  id: z.string(),
  type: z.enum(['functional', 'non-functional', 'ui-ux', 'technical']),
  description: z.string().min(10),
  priority: z.enum(['critical', 'high', 'medium', 'low'])
});

// Initial Specification Schema
export const initialSpecSchema = z.object({
  project: projectMetadataSchema,
  requirements: z.array(requirementSchema).min(1),
  assumptions: z.array(z.string()).default([]),
  constraints: z.array(z.string()).default([]),
  uiuxExpectations: z.string().optional()
});

// Missing Feature Schema
export const missingFeatureSchema = z.object({
  id: z.string(),
  description: z.string(),
  needsClarification: z.boolean(),
  question: z.string().optional(),
  reconstructedIntent: z.string()
});

// Clarification Response Schema
export const clarificationResponseSchema = z.object({
  featureId: z.string(),
  answer: z.string(),
  shouldInclude: z.boolean()
});

// Final Specification Schema
export const finalSpecSchema = z.object({
  project: projectMetadataSchema,
  requirements: z.array(requirementSchema),
  assumptions: z.array(z.string()),
  constraints: z.array(z.string()),
  uiuxExpectations: z.string(),
  clarifications: z.array(clarificationResponseSchema).default([]),
  timestamp: z.string(),
  locked: z.boolean().default(true)
});

// Feature Schema
export const featureSchema = z.object({
  id: z.string(),
  name: z.string().min(3).max(100),
  description: z.string().min(10),
  dependencies: z.array(z.string()).default([]),
  acceptanceCriteria: z.array(z.string()).min(1),
  requiresBrowserTest: z.boolean().default(false),
  priority: z.number().min(0)
});

// Feature List Schema
export const featureListSchema = z.object({
  features: z.array(featureSchema).min(1),
  totalCount: z.number()
});

// Micro Todo Schema
export const microTodoSchema = z.object({
  id: z.string(),
  action: z.enum(['create', 'update', 'delete', 'command']),
  target: z.string(),
  description: z.string(),
  content: z.string().optional(),
  completed: z.boolean().default(false)
});

// File Operation Schema
export const fileOperationSchema = z.object({
  type: z.enum(['create', 'update', 'delete']),
  path: z.string(),
  content: z.string().optional(),
  reason: z.string()
});

// Test Case Schema
export const testCaseSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  steps: z.array(z.string()).min(1),
  expectedOutcome: z.string(),
  featureIds: z.array(z.string()).default([])
});

// Test Plan Schema
export const testPlanSchema = z.object({
  tests: z.array(testCaseSchema).min(1),
  executionOrder: z.array(z.string())
});

// Test Result Schema
export const testResultSchema = z.object({
  testId: z.string(),
  passed: z.boolean(),
  error: z.string().optional(),
  screenshot: z.string().optional(),
  duration: z.number().optional()
});

// Bug Report Schema
export const bugReportSchema = z.object({
  id: z.string(),
  testId: z.string(),
  description: z.string(),
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  relatedFeatures: z.array(z.string()),
  suggestedFix: z.string().optional()
});

// Final Summary Schema
export const finalSummarySchema = z.object({
  project: projectMetadataSchema,
  summary: z.string().min(100),
  architecture: z.string().min(50),
  features: z.array(z.string()).min(1),
  limitations: z.array(z.string()).default([]),
  deploymentNotes: z.string(),
  testResults: z.object({
    total: z.number(),
    passed: z.number(),
    failed: z.number()
  }),
  timestamp: z.string()
});

// Context Bundle Schema
export const contextBundleSchema = z.object({
  text: z.array(z.string()).default([]),
  files: z.array(z.object({
    path: z.string(),
    content: z.string(),
    summary: z.string().optional()
  })).default([]),
  directories: z.array(z.object({
    path: z.string(),
    tree: z.string(),
    summary: z.string().optional()
  })).default([]),
  mode: z.enum(['codebase', 'global', 'feature', 'test']),
  totalSize: z.number()
});

