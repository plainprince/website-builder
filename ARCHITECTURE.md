# Architecture Documentation

## Table of Contents

1. [System Design Philosophy](#system-design-philosophy)
2. [Core Systems](#core-systems)
3. [Pipeline Phases](#pipeline-phases)
4. [Browser Testing](#browser-testing)
5. [Backup Models](#backup-models)
6. [Node.js Structure](#nodejs-structure)
7. [Server Health Monitoring](#server-health-monitoring)

---

## System Design Philosophy

The AI Website Builder is designed around five core principles:

1. **Structured Outputs with Validation**: Every AI interaction produces schema-validated output
2. **Centralized Context System**: Single entry point for all context generation
3. **Text vs Vision Separation**: Clear boundaries between text and vision models
4. **Provider Agnostic**: Any AI provider can be swapped without changing core logic
5. **Explicit Control Flow**: No agents, no hidden state, fully deterministic

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        User Input                            │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                   Phase Pipeline (1-9)                       │
├─────────────────────────────────────────────────────────────┤
│  Each phase uses:                                            │
│  • Context Builder (centralized)                             │
│  • AI Requests (with validation)                             │
│  • File Operations (explicit)                                │
│  • Browser Testing (optional)                                │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                   Generated Website                          │
└─────────────────────────────────────────────────────────────┘
```

## Core Systems

### 1. Context Builder

**Location**: `src/core/context/builder.js`

**Purpose**: Single source of truth for context generation across all phases.

**Flow**:
```
Input Sources
├─ Text (user prompts, notes)
├─ Directories (with tree generation)
└─ Files (with optional summarization)
     │
     ▼
  Context Bundle
     │
     ├─ Plain text sections
     ├─ File summaries (for large files)
     └─ Directory trees
```

**Key Functions**:

```javascript
// Main entry point
buildContext({ text, directories, files, mode })
  ├─ Reads all inputs
  ├─ Generates directory trees
  ├─ Summarizes large content (AI-powered)
  ├─ Validates output schema
  └─ Returns ContextBundle

// Specialized builders
buildFeatureContext(featureDescription, relatedFiles)
buildGlobalContext(projectDir)
```

**Summarization Strategy**:
1. Check if content exceeds threshold (CONTEXT_MAX_SIZE / 10)
2. If yes, chunk content (10KB chunks)
3. Summarize each chunk via AI
4. Cache by content hash
5. Return summary instead of full content

### 2. AI Provider Framework

**Location**: `src/ai/providers/`

**Architecture**:
```
Provider Interface
├─ textRequest(prompt, schema) → validated JSON
├─ visionRequest(prompt, image, schema) → validated JSON
└─ supportsVision() → boolean

Implementations
├─ OpenAI (supports vision)
├─ Anthropic (supports vision)
└─ Local/Ollama (text only)
```

**Request Flow**:
```
User Code
  ↓
runTextRequest/runVisionRequest (src/ai/requests.js)
  ↓
Provider Selection (based on config)
  ↓
AI Provider (OpenAI/Anthropic/Local)
  ↓
Response Parsing
  ↓
Schema Validation (Zod)
  ├─ Success → Return data
  └─ Failure → Regenerate (with error feedback)
```

**Validation Loop**:
```javascript
for (attempt = 1; attempt <= MAX_RETRIES; attempt++) {
  response = await provider.request(prompt + previousErrors)
  validation = schema.parse(response)
  
  if (validation.success) {
    return validation.data
  }
  
  previousErrors = validation.errors
}

throw ValidationError(lastErrors)
```

### 3. Validation System

**Location**: `src/core/validation/`

**Schema Categories**:

1. **Project Metadata**: name, URL, logo (SVG)
2. **Requirements**: functional, non-functional, UI/UX, technical
3. **Features**: decomposed implementation units
4. **Todos**: atomic file operations
5. **Tests**: browser test cases
6. **Results**: test outcomes, bug reports

**Validation Functions**:

```javascript
// Basic validation
validate(data, schema) → { success, data?, errors? }

// Validation with throw
validateOrThrow(data, schema) → data | throw Error

// Regeneration loop
regenerateUntilValid(generator, schema, maxRetries)
  └─ Calls generator repeatedly until valid

// Safe parsing with fallback
parseWithDefault(data, schema, defaultValue)

// Function wrapper
withOutputValidation(fn, schema) → wrapped function
```

### 4. Phase Pipeline

**Sequential Execution**:

```
Phase 1: Intake
  Input: Raw prompt
  Output: PromptRef (immutable)
  
Phase 2: Spec Generation
  Input: PromptRef
  AI: Generate specification
  Validation: initialSpecSchema
  Output: InitialSpec (with logo, requirements)
  
Phase 3: Missing Features
  Input: InitialSpec
  AI: Analyze for gaps
  Output: MissingFeatures[]
  
Phase 4: Clarification
  Input: MissingFeatures
  User: Interactive Q&A (@enquirer)
  Output: ClarificationResponses
  
Phase 5: Spec Lock-In
  Input: InitialSpec + Clarifications
  Process: Merge and finalize
  Validation: finalSpecSchema
  Output: LockedSpec (immutable) + ProjectDir
  
Phase 6: Decomposition
  Input: LockedSpec
  AI: Break into features
  Validation: featureListSchema
  Process: Sort by dependencies
  Output: OrderedFeatures[]
  
Phase 7: Implementation
  For each feature:
    ├─ Build context (feature-specific)
    ├─ AI: Generate micro-todos
    ├─ Execute file operations
    ├─ AI: Generate test cases
    ├─ Run browser tests (Stagehand)
    └─ If failed: Create fix-feature
  Output: ImplementationResults
  
Phase 8: Global Testing
  Input: ProjectDir + LockedSpec
  Process: Build global context
  AI: Generate test plan
  Browser: Execute all tests
  Retry: Up to MAX_RETRIES with fix-features
  Output: GlobalTestResults
  
Phase 9: Summary
  Input: All previous outputs
  Process: Build global context
  Optional: Capture screenshot + vision analysis
  AI: Generate summary
  Output: FinalSummary (JSON + Markdown)
```

### 5. Browser Testing System

**Location**: `src/phases/07-implementation/browser-test.js`

**Architecture**:

```
Test Execution
├─ Initialize Stagehand (LOCAL mode)
├─ Start test server (Python http.server)
├─ For each test case:
│  ├─ Navigate to URL
│  ├─ Execute steps (AI-powered)
│  │  └─ stagehand.act({ action: step })
│  ├─ Capture screenshot
│  └─ Return result
└─ Cleanup (close browser, stop server)
```

**Test Case Structure**:

```javascript
{
  id: "test-1",
  name: "Test feature X",
  description: "Verifies X works correctly",
  steps: [
    "Click on the login button",
    "Enter username 'test' and password 'pass'",
    "Click submit",
    "Verify dashboard appears"
  ],
  expectedOutcome: "User is logged in and sees dashboard"
}
```

**Stagehand Integration**:
- Uses AI to interpret natural language steps
- Automatically finds elements
- Handles waits and timing
- Captures screenshots on failure

## Data Flow

### Context Flow

```
Raw Inputs (text, dirs, files)
  ↓
buildContext()
  ↓
├─ Read files → Content
├─ Generate trees → Tree strings
├─ Check sizes → Summarization decisions
├─ Summarize large files → Summaries (cached)
└─ Bundle → ContextBundle
     ↓
  Validation (contextBundleSchema)
     ↓
  Valid ContextBundle
     ↓
  bundleToText() → Plain text
     ↓
  AI Prompt (as context)
```

### AI Request Flow

```
User Code
  ↓
runTextRequest({ prompt, schema, model })
  ↓
getProvider(config.DEFAULT_PROVIDER)
  ↓
Provider.textRequest({ prompt, jsonSchema })
  ↓
API Call (OpenAI/Anthropic/Local)
  ↓
Parse Response
  ↓
Validate (schema.parse)
  ├─ Valid → Return
  └─ Invalid → Retry with errors
```

### Feature Implementation Flow

```
Feature
  ↓
buildFeatureContext(feature, existingFiles)
  ↓
AI: Generate micro-todos
  ├─ Context: Feature + existing code
  └─ Schema: microTodosSchema
  ↓
Execute file operations
  ├─ Create files
  ├─ Update files
  └─ Delete files
  ↓
AI: Generate test cases
  └─ Schema: testCasesSchema
  ↓
Run browser tests (if requiresBrowserTest)
  ├─ Start server
  ├─ Execute steps (Stagehand)
  └─ Capture results
  ↓
If failed: Create fix-feature → Recurse
If passed: Mark complete
```

## File Organization

### Module Boundaries

```
src/
├── ai/                    # AI provider abstraction
│   ├── providers/         # Provider implementations
│   │   ├── index.js       # Registry and factory
│   │   ├── openai.js      # OpenAI specific
│   │   ├── anthropic.js   # Anthropic specific
│   │   └── local.js       # Local LLM specific
│   └── requests.js        # Unified request interface
│
├── core/                  # Core systems
│   ├── context/           # Context management
│   │   ├── builder.js     # Main builder
│   │   └── summarizer.js  # AI summarization
│   └── validation/        # Schema validation
│       ├── schemas.js     # All Zod schemas
│       └── validator.js   # Validation utilities
│
├── phases/                # Pipeline phases
│   ├── 01-intake.js
│   ├── 02-spec-generation.js
│   ├── 03-missing-features.js
│   ├── 04-clarification.js
│   ├── 05-spec-lock.js
│   ├── 06-decomposition.js
│   ├── 07-implementation.js
│   ├── 07-implementation/
│   │   ├── tools.js       # File operations
│   │   └── browser-test.js # Stagehand wrapper
│   ├── 08-global-testing.js
│   └── 09-summary.js
│
├── utils/                 # Utilities
│   ├── config.js          # Configuration management
│   ├── logger.js          # Structured logging
│   └── file-ops.js        # File system operations
│
├── index.js               # Main orchestrator
└── cli.js                 # CLI interface
```

### Dependencies

```
Phases → AI Requests → Providers
Phases → Context Builder → Summarizer → AI Requests
Phases → Validation → Schemas
Phases → Utils (config, logger, file-ops)
```

## State Management

### Immutable Data

1. **PromptRef**: Created once in Phase 1, never modified
2. **LockedSpec**: Finalized in Phase 5, never modified
3. **FeatureList**: Sorted in Phase 6, never modified

### Intermediate State

- Stored in `TEMP_DIR` (`.tmp/`)
- JSON files for structured data
- Cached summaries in `.tmp/summaries/`

### Output State

- Stored in `OUTPUT_DIR` (`./projects/`)
- Each project in separate directory
- Includes:
  - `specification.json`
  - `features.json`
  - `implementation-report.json`
  - `test-results.json`
  - `PROJECT-SUMMARY.json`
  - `README.md`
  - Generated website files

## Error Handling

### Validation Errors

```javascript
try {
  const data = await runTextRequest({ prompt, schema });
} catch (error) {
  // Auto-retry up to MAX_RETRIES
  // Error includes validation details
  console.error(error.message);
}
```

### Phase Errors

```javascript
try {
  await phaseImplementation(features, projectDir, spec);
} catch (error) {
  logPhase('Implementation', 'failed');
  // Error bubbles up to main orchestrator
  throw error;
}
```

### Browser Test Errors

```javascript
const result = await runBrowserTest(testCase, url);
if (!result.passed) {
  // Convert to fix-feature
  const fixFeature = createFixFeature(result);
  // Re-implement
}
```

## Performance Considerations

### Context Size Management

- Large files (>10KB) are summarized
- Summaries cached by content hash
- Only relevant files included per phase

### Parallel Execution

Currently sequential for determinism. Could parallelize:
- Independent feature implementations
- Multiple test executions
- Summary generation steps

### Caching

1. **Summary Cache**: Content hash → summary text
2. **Provider Cache**: Could cache similar prompts
3. **File Cache**: OS-level file system cache

## Security Considerations

### API Keys

- Never logged or exposed
- Loaded from `.env` only
- Validated at startup

### Generated Code

- No arbitrary code execution
- All file operations validated
- Sandboxed browser testing

### User Input

- Prompts sanitized (whitespace normalized)
- File paths validated (no parent directory traversal)
- Test server isolated (localhost only)

## Testing Strategy

### Unit Testing

Each module independently testable:

```javascript
// Context builder test
const context = await buildContext({ text: ['test'] });
assert(context.text.length === 1);

// Validation test
const result = validate({ name: 'test' }, nameSchema);
assert(result.success);
```

### Integration Testing

Phase-to-phase testing:

```javascript
const promptRef = await phaseIntake('Build a website');
const spec = await phaseSpecGeneration(promptRef);
assert(spec.project.name);
```

### End-to-End Testing

Full pipeline with mock AI:

```javascript
const result = await buildWebsite('Simple landing page', {
  provider: 'mock',
  includeScreenshot: false
});
assert(result.success);
```

## Extensibility Points

### Adding New Phases

1. Create `src/phases/XX-new-phase.js`
2. Implement phase function: `async phaseNewPhase(input)`
3. Add to orchestrator in `src/index.js`
4. Update phase flow diagram

### Adding New Providers

1. Create `src/ai/providers/newprovider.js`
2. Implement interface: `textRequest`, `visionRequest`, `supportsVision`
3. Register in `src/ai/providers/index.js`
4. Add config in `.env.example`

### Adding New Schemas

1. Define in `src/core/validation/schemas.js`
2. Export named schema
3. Use in relevant phase with `runTextRequest({ schema })`

### Adding New Tools

1. Create in phase subdirectory (e.g., `07-implementation/`)
2. Validate inputs with schema
3. Return explicit results
4. Use in phase implementation

---

## Browser Testing

### Custom Browser Testing Library

The system uses a **custom browser testing library** instead of Stagehand to work around Bun/Playwright compatibility issues.

#### Architecture

```
Bun Process (Main App)
    ↓
  Spawns
    ↓
Node.js Subprocess (Browser Test)
    ↓
  Playwright + Chromium
    ↓
  Returns JSON Result
```

#### Why Custom Library?

**Problem**: Playwright doesn't support Bun runtime
**Solution**: Run Playwright in Node.js subprocess

- Main app runs in Bun (fast, modern)
- Browser tests run in Node.js (compatible)
- Communication via JSON files

#### Features

**Automatic Action Detection**:
- "Click the button" → `page.click()`
- "Enter text" → `page.fill()`
- "Verify message" → `page.waitForSelector()`

**Mobile-First**: Default 375x667 viewport (iPhone)

**Comprehensive Logging**:
- Console logs (all `console.*` calls)
- Page errors (JavaScript errors)
- Network failures (failed requests)
- Server logs (stdout/stderr)
- Screenshots (full page captures)

#### Test Execution

```javascript
// Generate standalone Node.js test script
const testScript = `
  const { chromium } = require('playwright');
  // ... test code ...
  fs.writeFileSync('result.json', JSON.stringify(result));
`;

// Write and execute
writeFileSync('test.js', testScript);
const nodeProcess = spawn('node', ['test.js']);

// Read result
const result = JSON.parse(readFileSync('result.json'));
```

#### Advantages

- ✅ Works with Bun runtime
- ✅ Fast (3-8s vs 15-30s with Stagehand)
- ✅ Simple and direct
- ✅ Full Playwright control
- ✅ Easy debugging

---

## Cascading Backup Models

### Automatic Failover System

The system automatically cascades through multiple backup models when rate limits or timeouts occur.

#### Detection & Failover

```
Primary Model (glm-4.6:cloud)
    ↓
  Rate Limit (429) or Timeout
    ↓
  Auto-Switch to Backup 1
    ↓
Backup Model 1 (llama3.2:1b)
    ↓
  Rate Limit or Timeout
    ↓
  Auto-Switch to Backup 2
    ↓
Backup Model 2 (smollm:135m)
    ↓
  Rate Limit or Timeout
    ↓
  Fail (exhausted all models)
```

#### Error Detection

Triggers backup on:
- HTTP 429 status (rate limit)
- "Too Many Requests"
- "rate limit" in error message
- "hourly usage limit"
- "timed out" / "timeout"

#### Configuration

```bash
# .env
LOCAL_LLM_MODEL=glm-4.6:cloud                      # Primary
LOCAL_LLM_BACKUP_MODELS=llama3.2:1b;smollm:135m    # Backups (semicolon-separated)
```

#### Timeouts

- Regular models: 30 seconds
- Reasoning models (`deepseek-r1:*`, `qwen-r:*`): 120 seconds

**Note**: Avoid reasoning models as backups - they're too slow!

#### Implementation

```javascript
async textRequest({ prompt, model }) {
  try {
    return await this._executeRequest(model, prompt);
  } catch (error) {
    if (this.isRateLimitError(error) && this.backupModel) {
      console.warn(`⚠️ Switching to backup: ${this.backupModel}`);
      this.usingBackup = true;
      return await this._executeRequest(this.backupModel, prompt);
    }
    throw error;
  }
}
```

#### Benefits

- ✅ Automatic failover
- ✅ No build interruption
- ✅ Local backup (unlimited)
- ✅ Logged transitions
- ✅ Configurable models

---

## Node.js Structure

### Automatic Backend Detection

The system auto-detects if a backend is needed based on keywords:

**Backend Triggers**: `socket`, `websocket`, `realtime`, `api`, `database`, `auth`, `server`, `upload`

### Generated Structure

#### With Backend

```
project/
├── package.json       ← Created FIRST
├── index.js           ← Express server
├── src/               ← Backend modules
│   ├── routes/
│   ├── controllers/
│   └── models/
└── public/            ← ALL frontend files
    ├── index.html
    ├── css/
    ├── js/
    └── assets/
```

#### Express Server Template

```javascript
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Socket.IO (if needed)
io.on('connection', (socket) => {
  console.log('Client connected');
});

httpServer.listen(3000);
```

#### File Placement Rules

| Type | Location | Example |
|------|----------|---------|
| Server | `index.js` | Express app |
| Backend routes | `src/routes/` | API endpoints |
| Backend logic | `src/controllers/` | Business logic |
| HTML | `public/` | index.html |
| CSS | `public/css/` | styles.css |
| JS | `public/js/` | app.js |
| Assets | `public/assets/` | images |

#### Package.json (First Step)

```json
{
  "name": "project-name",
  "type": "module",
  "scripts": {
    "start": "node index.js",
    "dev": "node --watch index.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "socket.io": "^4.6.1",
    "cors": "^2.8.5"
  }
}
```

---

## Server Health Monitoring

### Multi-Layer Health Checks

```
Server Start (port 3000)
    ↓
Wait 1 second
    ↓
Exit Check → [FAILED] → Bug Report
    ↓ [OK]
Health Check (10 attempts × 500ms)
    ↓
HTTP Check → [FAILED] → Bug Report
    ↓ [OK]
Continuous Monitoring During Tests
    ↓
Crash Detection → [CRASHED] → Bug Report + Fix Feature
```

### Captured Information

**Server Logs**: stdout + stderr with timestamps
**Browser Logs**: Console logs, page errors
**Network**: Failed requests with details
**Stagehand**: Every AI action logged

### Bug Report Generation

On failure, system generates:
```json
{
  "title": "Server crashes on startup",
  "severity": "critical",
  "category": "server",
  "rootCause": "AI-analyzed cause",
  "suggestedFix": "Specific fix",
  "affectedFiles": ["list", "of", "files"],
  "rawLogs": { "server": [...], "browser": [...] }
}
```

Automatically creates fix-features and re-implements until passing.

---

## Summary

The architecture provides:

✅ **9-phase deterministic pipeline**
✅ **Schema-validated AI outputs**
✅ **Centralized context system**
✅ **Custom browser testing** (Bun compatible)
✅ **Automatic backup models** (rate limit protection)
✅ **Node.js/Express structure** (auto-detected)
✅ **Comprehensive health monitoring**
✅ **Automatic bug detection & fixes**

Everything is designed for reliability, auditability, and production readiness.

