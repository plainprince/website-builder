# AI Website Builder

An autonomous, non-agentic pipeline that designs, implements, tests, and validates websites from a single user prompt using small AI models and explicit control flow.

## Overview

This system transforms natural language descriptions into fully-functional websites through a deterministic 9-phase pipeline. It uses schema validation, centralized context management, and AI-powered browser testing to ensure quality and correctness.

## Features

- **Autonomous Pipeline**: 9-phase deterministic workflow from prompt to deployment
- **Schema Validation**: All AI outputs validated with Zod, auto-retry on failure
- **Multi-Provider Support**: OpenAI, Anthropic, and local LLM support
- **Centralized Context**: Single context builder with intelligent summarization
- **Comprehensive Testing**: Server health checks + browser automation with Stagehand
- **Server Monitoring**: Detects crashes, startup failures, runtime errors (port 3000)
- **Automatic Bug Reports**: AI-generated reports with logs, root cause, and fixes
- **Interactive Clarification**: Real-time user interaction for missing features
- **Explicit Control Flow**: No hidden state, fully auditable execution
- **Small Files**: Every file under 200 lines for maintainability

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) v1.0 or higher
- Node.js v18+ (for Playwright)
- Python 3 (for local test server)
- API keys for your chosen AI provider(s)

### Installation

```bash
# Clone or download the repository
cd website-builder

# Install dependencies
bun install

# Copy environment template
cp env.example .env

# Edit .env with your API keys
nano .env
```

### Configuration

Edit `.env` file with your settings:

```bash
# Required: Add your API key for chosen provider
OPENAI_API_KEY=sk-...
# or
ANTHROPIC_API_KEY=sk-ant-...

# Optional: Configure models
SPEC_MODEL=gpt-4o-mini
IMPLEMENTATION_MODEL=gpt-4o-mini
VISION_MODEL=gpt-4o

# Optional: Adjust system parameters
MAX_RETRIES=3
CONTEXT_MAX_SIZE=100000
LOG_LEVEL=info
```

### Usage

#### Interactive CLI

```bash
# Start the interactive CLI
bun start
```

Follow the prompts:
1. Describe your website in detail
2. Answer clarification questions
3. Wait for the system to build your website
4. Find your completed project in `./projects/your-project-name/`

#### Programmatic API

```javascript
import { buildWebsite } from './src/index.js';

const result = await buildWebsite(
  'Build a portfolio website with a hero section, projects gallery, and contact form',
  {
    includeScreenshot: true,
    maxTestRetries: 2
  }
);

console.log('Project:', result.projectDir);
console.log('Tests:', result.testResults);
```

## Architecture

### Pipeline Overview

The system executes 9 sequential phases:

```
User Prompt
    ↓
Phase 1: Prompt Intake
    ↓
Phase 2: Spec Generation (with logo, requirements)
    ↓
Phase 3: Missing Feature Detection
    ↓
Phase 4: Interactive Clarification
    ↓
Phase 5: Spec Lock-In (immutable)
    ↓
Phase 6: Feature Decomposition
    ↓
Phase 7: Feature Implementation (with browser tests)
    ↓
Phase 8: Global Testing (end-to-end)
    ↓
Phase 9: Final Summary & Documentation
    ↓
Complete Website
```

### Core Systems

#### 1. Context Builder (`src/core/context/builder.js`)

Single entry point for all context generation:

```javascript
const context = await buildContext({
  text: ['User requirements', 'Additional notes'],
  directories: ['./existing-code'],
  files: ['package.json', 'src/main.js'],
  mode: 'feature' // or 'codebase', 'global', 'test'
});
```

Features:
- Automatic summarization for large files
- Content-hash based caching
- Minimal required context extraction
- Deterministic output

#### 2. AI Provider Framework (`src/ai/providers/`)

Provider-agnostic interface supporting:
- **OpenAI**: GPT-4, GPT-4o, GPT-4o-mini
- **Anthropic**: Claude 3.5 Sonnet/Haiku
- **Local**: Ollama, LM Studio

```javascript
import { runTextRequest, runVisionRequest } from './src/ai/requests.js';

// Text request with schema validation
const result = await runTextRequest({
  prompt: 'Generate a component',
  schema: componentSchema,
  model: 'gpt-4o-mini'
});

// Vision request (OpenAI/Anthropic only)
const analysis = await runVisionRequest({
  prompt: 'Describe this UI',
  imageUrl: 'data:image/png;base64,...',
  schema: uiAnalysisSchema
});
```

#### 3. Validation System (`src/core/validation/`)

Zod-based schema validation with auto-retry:

```javascript
import { regenerateUntilValid } from './src/core/validation/validator.js';
import { featureSchema } from './src/core/validation/schemas.js';

const feature = await regenerateUntilValid(
  async (previousErrors) => {
    // Generator receives previous errors for self-correction
    return await generateFeature(prompt, previousErrors);
  },
  featureSchema,
  maxRetries: 3
);
```

## Project Structure

```
website-builder/
├── src/
│   ├── ai/
│   │   ├── providers/
│   │   │   ├── index.js          # Provider registry
│   │   │   ├── openai.js         # OpenAI implementation
│   │   │   ├── anthropic.js      # Anthropic implementation
│   │   │   └── local.js          # Local LLM implementation
│   │   └── requests.js           # Request handlers with validation
│   ├── core/
│   │   ├── context/
│   │   │   ├── builder.js        # Centralized context builder
│   │   │   └── summarizer.js     # AI-powered summarization
│   │   └── validation/
│   │       ├── schemas.js        # All Zod schemas
│   │       └── validator.js      # Validation utilities
│   ├── phases/
│   │   ├── 01-intake.js          # Prompt canonicalization
│   │   ├── 02-spec-generation.js # Initial specification
│   │   ├── 03-missing-features.js # Gap analysis
│   │   ├── 04-clarification.js   # User interaction
│   │   ├── 05-spec-lock.js       # Finalization
│   │   ├── 06-decomposition.js   # Feature breakdown
│   │   ├── 07-implementation.js  # Code generation
│   │   ├── 07-implementation/
│   │   │   ├── tools.js          # File operations
│   │   │   └── browser-test.js   # Stagehand testing
│   │   ├── 08-global-testing.js  # End-to-end tests
│   │   └── 09-summary.js         # Documentation generation
│   ├── utils/
│   │   ├── config.js             # Configuration loader
│   │   ├── logger.js             # Structured logging
│   │   └── file-ops.js           # File system utilities
│   ├── index.js                  # Main orchestrator
│   └── cli.js                    # CLI interface
├── projects/                     # Generated websites
├── .tmp/                         # Temporary files
├── package.json
├── env.example
└── README.md
```

## Configuration Reference

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENAI_API_KEY` | - | OpenAI API key (required for OpenAI) |
| `ANTHROPIC_API_KEY` | - | Anthropic API key (required for Anthropic) |
| `LOCAL_LLM_URL` | `http://localhost:11434` | Local LLM endpoint |
| `LOCAL_LLM_MODEL` | `llama2` | Local model name |
| `DEFAULT_PROVIDER` | `openai` | AI provider (openai/anthropic/local) |
| `SPEC_MODEL` | `gpt-4o-mini` | Model for specification generation |
| `IMPLEMENTATION_MODEL` | `gpt-4o-mini` | Model for code generation |
| `VISION_MODEL` | `gpt-4o` | Model for visual analysis |
| `SUMMARIZATION_MODEL` | `gpt-4o-mini` | Model for context summarization |
| `MAX_RETRIES` | `3` | Maximum validation retry attempts |
| `CONTEXT_MAX_SIZE` | `100000` | Maximum context size in characters |
| `ENABLE_CACHE` | `true` | Enable summary caching |
| `LOG_LEVEL` | `info` | Logging level (debug/info/warn/error) |
| `OUTPUT_DIR` | `./projects` | Output directory for projects |
| `TEMP_DIR` | `./.tmp` | Temporary files directory |

## Core Principles

### 1. No Hidden State
- All data flow is explicit and traceable
- No global variables or hidden context
- Each phase receives and returns explicit data structures

### 2. Schema-First Development
- Every AI output is validated against a Zod schema
- Automatic regeneration on validation failures
- Type safety without TypeScript

### 3. Deterministic Execution
- Same input produces same output (with same model)
- Explicit retry limits and error handling
- Fully reproducible builds

### 4. Auditable Pipeline
- Complete logs for every phase
- Intermediate artifacts saved to disk
- JSON-based communication between phases

### 5. Small Files
- Maximum 200 lines per file
- Focused, single-responsibility modules
- Easy to understand and debug

## Advanced Usage

### Custom Providers

Add a new AI provider by implementing the provider interface:

```javascript
// src/ai/providers/custom.js
export class CustomProvider {
  constructor(apiKey) {
    this.client = initClient(apiKey);
    this.name = 'custom';
  }

  async textRequest({ prompt, systemPrompt, model, jsonSchema }) {
    // Implement text generation
    return response;
  }

  async visionRequest({ prompt, imageUrl, model, jsonSchema }) {
    // Implement vision analysis (optional)
    return response;
  }

  supportsVision() {
    return false;
  }
}
```

Register in `src/ai/providers/index.js`:

```javascript
import { CustomProvider } from './custom.js';

// Add to initProvider switch
case 'custom':
  provider = new CustomProvider(config.CUSTOM_API_KEY);
  break;
```

### Extending Phases

Add custom logic to any phase:

```javascript
// src/phases/07-implementation.js
import { myCustomTool } from '../tools/custom.js';

// Add to implementFeature function
const customResult = await myCustomTool(feature);
```

### Testing

The system includes comprehensive browser testing via Stagehand. Tests are generated automatically but can be customized:

```javascript
// Custom test case
const testCase = {
  id: 'custom-test-1',
  name: 'Test custom feature',
  description: 'Verifies custom functionality',
  steps: [
    'Navigate to homepage',
    'Click the custom button',
    'Verify modal appears'
  ],
  expectedOutcome: 'Modal shows expected content'
};
```

## Troubleshooting

### Common Issues

**Issue**: API key not found
```bash
Error: OPENAI_API_KEY is required for OpenAI provider
```
**Solution**: Copy `env.example` to `.env` and add your API key

**Issue**: Port 3000 already in use
```bash
Error: Server exited immediately - Address already in use
```
**Solution**: 
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9

# OR change port in .env
TEST_SERVER_PORT=3001
```

**Issue**: Server crashes immediately
```bash
Server exited with code 1
```
**Solution**: 
- Check generated bug report in `projects/[name]/bugs/`
- Review server logs in test results
- System auto-generates fix-feature and re-implements

**Issue**: Validation failures
```bash
Failed to generate valid data after 3 attempts
```
**Solution**: Increase `MAX_RETRIES` in `.env` or check prompt clarity

**Issue**: Browser tests failing
```bash
Browser test failed: Element not found
```
**Solution**: 
- Check `test-results.json` for console logs
- Review bug report with full context
- System auto-generates fix and retries

### Debug Mode

Enable detailed logging:

```bash
LOG_LEVEL=debug bun start
```

This will show:
- Full AI prompts and responses
- Context bundle contents
- Validation error details
- Browser test actions

## Performance Optimization

### Context Size Management

Large codebases are automatically summarized:

```javascript
// Automatic summarization for files > 10KB
const context = await buildContext({
  files: ['large-file.js'],
  mode: 'feature'
});
// File content is summarized, original preserved
```

### Caching

Summaries are cached by content hash:

```bash
# Cache location
.tmp/summaries/<content-hash>.txt
```

Clear cache if needed:

```bash
rm -rf .tmp/summaries/
```

### Parallel Execution

For independent operations, use Promise.all:

```javascript
const results = await Promise.all([
  implementFeature(feature1, projectDir, spec),
  implementFeature(feature2, projectDir, spec)
]);
```

## Examples

### Example 1: Simple Landing Page

```bash
bun start
```

Prompt:
```
Create a modern landing page for a SaaS product with a hero section,
features grid, pricing table, and newsletter signup form. Use a blue
and white color scheme with smooth animations.
```

### Example 2: Portfolio Website

Prompt:
```
Build a portfolio website for a web developer with sections for about me,
skills (with progress bars), project gallery (filterable), testimonials
carousel, and contact form. Include a dark mode toggle.
```

### Example 3: E-commerce Product Page

Prompt:
```
Design a product page for an online store with image gallery, product
details, size selector, quantity picker, add to cart button, reviews
section, and related products. Mobile-responsive.
```

## Contributing

This is a reference implementation. To extend:

1. Add new phases in `src/phases/`
2. Extend schemas in `src/core/validation/schemas.js`
3. Add providers in `src/ai/providers/`
4. Create custom tools in phase subdirectories

## License

MIT

## Documentation

- **[QUICKSTART.md](QUICKSTART.md)** - Get started in 5 minutes
- **[ARCHITECTURE.md](ARCHITECTURE.md)** - Deep technical documentation
- **[EXAMPLES.md](EXAMPLES.md)** - Detailed usage examples
- **[TEST-SERVER-GUIDE.md](TEST-SERVER-GUIDE.md)** - Server monitoring & debugging
- **[CONTRIBUTING.md](CONTRIBUTING.md)** - How to extend the system

## Acknowledgments

- Built with [Bun](https://bun.sh)
- Browser automation by [Stagehand](https://stagehand.dev)
- Schema validation by [Zod](https://zod.dev)
- Interactive prompts by [Enquirer](https://enquirer.io)

