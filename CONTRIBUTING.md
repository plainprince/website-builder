# Contributing Guide

Thank you for considering contributing to the AI Website Builder!

## Code Principles

When contributing, please follow these core principles:

### 1. File Size Limit: < 200 Lines

Every file must be under 200 lines. If a file grows larger:

```javascript
// Bad: Large monolithic file
// src/phases/implementation.js (500 lines)

// Good: Split into focused modules
// src/phases/07-implementation.js (150 lines)
// src/phases/07-implementation/tools.js (120 lines)
// src/phases/07-implementation/browser-test.js (180 lines)
```

### 2. Explicit Data Flow

No hidden state or global variables:

```javascript
// Bad: Hidden state
let currentFeature = null;
function implement() {
  processFeature(currentFeature);
}

// Good: Explicit parameters
function implement(feature) {
  processFeature(feature);
}
```

### 3. Schema Validation

Every AI output must be validated:

```javascript
// Bad: Unvalidated AI output
const result = await aiRequest(prompt);

// Good: Schema-validated
const result = await runTextRequest({
  prompt,
  schema: mySchema
});
```

### 4. Single Responsibility

Each module does one thing:

```javascript
// Bad: Mixed concerns
// file-and-ai-ops.js

// Good: Separated concerns
// utils/file-ops.js
// ai/requests.js
```

### 5. Pure JavaScript

No TypeScript. Use JSDoc for types:

```javascript
/**
 * Build context from sources
 * @param {Object} params
 * @param {string[]} params.text
 * @param {string[]} params.files
 * @returns {Promise<Object>}
 */
export async function buildContext(params) {
  // implementation
}
```

## Project Structure

When adding new functionality:

### Adding a New Phase

1. Create file: `src/phases/XX-phase-name.js`
2. Export main function: `export async function phaseName(input)`
3. Use existing utilities (context, validation, logging)
4. Add to orchestrator: `src/index.js`
5. Document in `ARCHITECTURE.md`

Example:

```javascript
// src/phases/10-deployment.js
import { info, success } from '../utils/logger.js';

export async function phaseDeployment(projectDir, spec) {
  info('Starting Phase 10: Deployment');
  
  // Implementation
  
  success('Deployment complete');
  return result;
}
```

### Adding a New Provider

1. Create file: `src/ai/providers/newprovider.js`
2. Implement interface:

```javascript
export class NewProvider {
  constructor(apiKey) {
    this.client = initClient(apiKey);
    this.name = 'newprovider';
  }

  async textRequest({ prompt, systemPrompt, model, jsonSchema }) {
    // Implementation
    return response;
  }

  async visionRequest({ prompt, imageUrl, model, jsonSchema }) {
    // Implementation (optional)
    throw new Error('Vision not supported');
  }

  supportsVision() {
    return false;
  }
}
```

3. Register in `src/ai/providers/index.js`:

```javascript
import { NewProvider } from './newprovider.js';

// In initProvider function
case 'newprovider':
  provider = new NewProvider(config.NEW_PROVIDER_API_KEY);
  break;
```

4. Add config in `env.example`:

```bash
NEW_PROVIDER_API_KEY=your-key-here
```

### Adding a New Schema

1. Add to `src/core/validation/schemas.js`:

```javascript
export const myNewSchema = z.object({
  field1: z.string(),
  field2: z.number(),
  nested: z.object({
    subfield: z.boolean()
  })
});
```

2. Use in phases:

```javascript
import { myNewSchema } from '../core/validation/schemas.js';

const result = await runTextRequest({
  prompt: 'Generate data',
  schema: myNewSchema
});
```

### Adding a New Utility

1. Create file in `src/utils/`:

```javascript
// src/utils/my-util.js

/**
 * Utility function description
 * @param {string} input
 * @returns {string}
 */
export function myUtility(input) {
  // Implementation
  return output;
}
```

2. Keep focused (single responsibility)
3. Export named functions (no default exports for utils)
4. Add JSDoc comments

## Code Style

### Naming Conventions

```javascript
// Functions: camelCase
function buildContext() {}

// Classes: PascalCase
class OpenAIProvider {}

// Constants: UPPER_SNAKE_CASE
const MAX_RETRIES = 3;

// Files: kebab-case
// 01-intake.js
// file-ops.js
```

### Imports

```javascript
// Node built-ins first
import { readFileSync } from 'fs';
import { join } from 'path';

// Third-party packages
import { z } from 'zod';
import enquirer from 'enquirer';

// Local modules (relative paths)
import { config } from '../utils/config.js';
import { runTextRequest } from '../ai/requests.js';
```

### Error Handling

```javascript
// Throw descriptive errors
if (!apiKey) {
  throw new Error('API key is required for OpenAI provider');
}

// Use try-catch for recoverable errors
try {
  const result = await operation();
} catch (error) {
  logError('Operation failed', error);
  // Handle or re-throw
}
```

### Async/Await

```javascript
// Use async/await (not callbacks or bare promises)
export async function myFunction() {
  const result = await asyncOperation();
  return result;
}

// Use Promise.all for parallel operations
const [result1, result2] = await Promise.all([
  operation1(),
  operation2()
]);
```

## Testing

### Manual Testing

Test your changes:

```bash
# Run the CLI
bun start

# Test with a simple prompt
# "Build a simple landing page with header and hero section"

# Check generated output
ls -la projects/*/
```

### Testing New Providers

```bash
# Set provider in .env
DEFAULT_PROVIDER=your-new-provider

# Run with test prompt
bun start
```

### Testing New Phases

Add debug logging:

```javascript
import { debug } from '../utils/logger.js';

export async function phaseNewFeature(input) {
  debug('Input received: ' + JSON.stringify(input));
  
  const result = await process(input);
  
  debug('Output generated: ' + JSON.stringify(result));
  
  return result;
}
```

Run with debug mode:

```bash
LOG_LEVEL=debug bun start
```

## Documentation

### Code Comments

```javascript
/**
 * Function description (what it does)
 * 
 * @param {Object} params - Parameter object
 * @param {string} params.field - Field description
 * @returns {Promise<Object>} Return value description
 */
export async function myFunction({ field }) {
  // Implementation comment (why/how)
  const result = processField(field);
  return result;
}
```

### README Updates

When adding features:

1. Update feature list in `README.md`
2. Add example in `EXAMPLES.md`
3. Document architecture in `ARCHITECTURE.md`

### Schema Documentation

Document complex schemas:

```javascript
// User registration data
export const registrationSchema = z.object({
  email: z.string().email(),           // User's email
  password: z.string().min(8),         // Min 8 characters
  agreedToTerms: z.boolean()           // Must be true
});
```

## Commit Guidelines

### Commit Messages

Format:

```
type(scope): brief description

Detailed explanation (if needed)

Fixes #issue-number
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `refactor`: Code refactoring
- `test`: Adding tests
- `chore`: Maintenance

Examples:

```
feat(providers): add Google AI provider

Implements Google AI provider with text and vision support.
Includes configuration and registration in provider registry.

Fixes #42
```

```
fix(context): handle empty directories gracefully

Empty directories were causing crashes in tree generation.
Now returns empty string for empty directories.

Fixes #55
```

### Commit Scope

Common scopes:
- `providers`: AI provider changes
- `phases`: Phase implementation changes
- `context`: Context builder changes
- `validation`: Schema/validation changes
- `cli`: CLI interface changes
- `docs`: Documentation changes
- `utils`: Utility changes

## Pull Request Process

1. **Fork and Branch**

```bash
git checkout -b feat/my-new-feature
```

2. **Make Changes**

- Follow code principles
- Keep files under 200 lines
- Add JSDoc comments
- Test manually

3. **Update Documentation**

- Update README if adding features
- Update ARCHITECTURE if changing structure
- Add examples if applicable

4. **Commit**

```bash
git add .
git commit -m "feat(scope): description"
```

5. **Push and Create PR**

```bash
git push origin feat/my-new-feature
```

Create PR with:
- Clear description
- Screenshots (if UI changes)
- Testing notes

## Development Setup

### Required Tools

```bash
# Install Bun
curl -fsSL https://bun.sh/install | bash

# Install dependencies
bun install

# Setup environment
cp env.example .env
# Edit .env with your API keys
```

### Development Workflow

```bash
# Run in watch mode
bun dev

# Check for issues
bun run lint  # (if linter added)

# Format code
bun run format  # (if formatter added)
```

### Environment

Recommended `.env` for development:

```bash
# Use faster/cheaper models for dev
SPEC_MODEL=gpt-4o-mini
IMPLEMENTATION_MODEL=gpt-4o-mini

# Enable debug logging
LOG_LEVEL=debug

# Reduce retries for faster iteration
MAX_RETRIES=2
```

## Common Tasks

### Adding a Validation Schema

```javascript
// 1. Define schema in schemas.js
export const mySchema = z.object({
  field: z.string()
});

// 2. Use in phase
import { mySchema } from '../core/validation/schemas.js';

const result = await runTextRequest({
  prompt: 'Generate',
  schema: mySchema
});
```

### Adding a Config Option

```javascript
// 1. Add to env.example
NEW_OPTION=default-value

// 2. Add to config.js
export function loadConfig() {
  return {
    // ...
    NEW_OPTION: process.env.NEW_OPTION || 'default-value'
  };
}

// 3. Use in code
import { config } from '../utils/config.js';
console.log(config.NEW_OPTION);
```

### Adding a Log Level

```javascript
// In utils/logger.js

export function newLevel(message) {
  if (getLogLevel() <= LOG_LEVELS.newlevel) {
    console.log(formatMessage('newlevel', message));
  }
}
```

## Questions?

- Check `ARCHITECTURE.md` for system design
- Check `EXAMPLES.md` for usage patterns
- Review existing phases for patterns
- Open an issue for clarification

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

