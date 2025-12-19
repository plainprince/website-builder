# Quick Start Guide

Get up and running with the AI Website Builder in 5 minutes.

## Table of Contents

1. [Installation](#installation)
2. [Interactive Mode](#interactive-mode)
3. [Automation Mode](#automation-mode)
4. [Configuration](#configuration)
5. [Examples](#examples)

## Prerequisites

You need:
- [Bun](https://bun.sh) installed
- An OpenAI API key (or Anthropic/Local LLM)

## Installation

```bash
# 1. Navigate to the project directory
cd website-builder

# 2. Install dependencies
bun install

# 3. Set up environment
cp env.example .env
```

## Configuration

Edit `.env` and add your API key:

```bash
# For OpenAI (recommended for first run)
OPENAI_API_KEY=sk-your-key-here

# OR for Anthropic
ANTHROPIC_API_KEY=sk-ant-your-key-here
DEFAULT_PROVIDER=anthropic
```

That's it! You're ready to build.

## Your First Website

```bash
# Start the interactive builder
bun start

# Or use automation mode (AI handles clarifications)
bun automate.js "Build a landing page for a coffee shop"
```

**Note**: The system automatically:
- Kills any process on port 3000 before starting
- Installs dependencies from `package.json` if `node_modules` doesn't exist
- No manual cleanup or installation needed!

When prompted, describe your website. Try this example:

```
Build a landing page for a coffee shop called "Bean There" with a hero 
section showing the shop name and tagline, a menu section with 6 coffee 
drinks, an about section, and a contact section with opening hours and 
location. Use warm brown and cream colors.
```

### What Happens Next

1. **Specification Generation** (~30 seconds)
   - AI generates a detailed spec
   - Creates a logo SVG
   - Lists all requirements

2. **Clarification** (~1 minute)
   - System asks about missing features
   - You confirm or adjust
   - Example: "Should the menu be filterable?"

3. **Implementation** (~2-3 minutes)
   - Breaks down into features
   - Generates HTML, CSS, JavaScript
   - Creates file structure

4. **Testing** (~1-2 minutes)
   - Starts local server
   - Runs browser tests
   - Verifies functionality

5. **Summary** (~30 seconds)
   - Captures screenshot
   - Generates documentation
   - Creates final report

### Output

Your website will be in:

```
projects/bean-there/
├── index.html          # Main page
├── styles.css          # Styles
├── script.js           # Interactions
├── logo.svg            # Generated logo
├── README.md           # Documentation
└── specification.json  # Full spec
```

## View Your Website

```bash
# Navigate to project
cd projects/bean-there/

# Serve with any web server
python3 -m http.server 8080

# Open browser
open http://localhost:8080
```

## Next Steps

### Try Different Prompts

```bash
bun start
```

Examples:
- "Portfolio website for a photographer"
- "Product page for selling headphones"
- "Blog layout with sidebar"
- "Dashboard with stats and charts"

See `EXAMPLES.md` for detailed examples.

### Customize Configuration

Edit `.env` to:

```bash
# Use different models
SPEC_MODEL=gpt-4o          # More powerful
IMPLEMENTATION_MODEL=gpt-4o-mini  # Faster

# Adjust behavior
MAX_RETRIES=5              # More refinement
LOG_LEVEL=debug            # Detailed logs
```

### Use Programmatically

```javascript
import { buildWebsite } from './src/index.js';

const result = await buildWebsite(
  'Simple landing page with hero and features'
);

console.log('Created:', result.projectDir);
```

## Troubleshooting

### "API key not found"

Make sure you:
1. Created `.env` file (copy from `env.example`)
2. Added your API key
3. No extra spaces in the key

### "Command not found: bun"

Install Bun:

```bash
curl -fsSL https://bun.sh/install | bash
```

### "Port already in use"

Kill the process using port 8080:

```bash
# macOS/Linux
lsof -ti:8080 | xargs kill -9

# Or use a different port
python3 -m http.server 8888
```

### "Tests failing"

This is normal on first run. The system will:
1. Identify failures
2. Generate fix-features
3. Re-implement
4. Test again

You can increase retries:

```bash
# In .env
MAX_RETRIES=5
```

### "Out of tokens / Rate limit"

You're using API quota. Options:

1. **Wait**: Rate limits reset after time
2. **Switch model**: Use smaller model in `.env`
3. **Switch provider**: Try Anthropic or local

```bash
# Smaller, faster model
IMPLEMENTATION_MODEL=gpt-4o-mini

# OR switch to Anthropic
DEFAULT_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

## Tips for Success

### 1. Be Specific

Good prompt:
```
Build a portfolio with 6 project cards, skills section with progress bars,
and contact form. Use dark theme with purple accents.
```

Poor prompt:
```
Make a website
```

### 2. Specify Interactions

Include:
- "Form should validate email"
- "Gallery should be filterable"
- "Navigation should be sticky"

### 3. Mention Style

Include:
- Color scheme
- Layout style (modern, minimal, etc.)
- Any animations

### 4. Set Expectations

Clarify:
- "No backend needed, just static HTML"
- "Use localStorage for cart"
- "Include placeholder images"

## Common Workflows

### Rapid Prototyping

```bash
# Quick iterations, no screenshots
bun start
# Describe site
# Answer: No to screenshot
```

### Production Ready

```bash
# Full testing with screenshots
bun start
# Describe site in detail
# Answer all clarifications
# Yes to screenshot
```

### Batch Generation

```javascript
const prompts = [
  'About page',
  'Contact page',
  'Services page'
];

for (const prompt of prompts) {
  await buildWebsite(prompt, { 
    includeScreenshot: false 
  });
}
```

## What's Generated

Every build creates:

```
projects/your-project/
├── index.html              # Main HTML
├── styles.css              # Styles
├── script.js               # JavaScript
├── logo.svg                # Logo
├── README.md               # Project docs
├── specification.json      # Full spec
├── features.json           # Feature list
├── implementation-report.json  # Build details
├── test-results.json       # Test outcomes
└── PROJECT-SUMMARY.json    # Final summary
```

## Getting Help

- **Examples**: See `EXAMPLES.md`
- **Architecture**: See `ARCHITECTURE.md`
- **Contributing**: See `CONTRIBUTING.md`
- **Issues**: Check logs with `LOG_LEVEL=debug`

## What's Next?

1. **Try complex sites**: Multi-page layouts, interactive features
2. **Customize phases**: Extend the pipeline (see `CONTRIBUTING.md`)
3. **Add providers**: Integrate your preferred AI service
4. **Share results**: Show what you've built!

## Quick Reference

```bash
# Start building
bun start

# Development mode (hot reload)
bun dev

# View output
cd projects/project-name/
python3 -m http.server 8080

# Enable debug logs
LOG_LEVEL=debug bun start

# Use different provider
DEFAULT_PROVIDER=anthropic bun start
```

Happy building! 🚀

---

## Automation Mode

For building websites without manual interaction, use the automation script:

### Basic Usage

```bash
bun automate.js "your website description"
```

### How Automation Works

1. **Auto-Mode Enabled**: AI answers all clarification questions automatically
2. **AI Decision Making**: Based on best practices and common patterns
3. **No User Interaction**: Complete build runs unattended
4. **Full Logging**: Shows all AI decisions in console

### Automation Example

```bash
bun automate.js "Build a todo app with categories and progress tracking"
```

Output:
```
🚀 Starting automated build...
📝 Prompt: Build a todo app...

Phase 4: Interactive Clarification
  Using AI to answer 3 clarification(s)...
  ✓ ✅ Include: Add local storage for persistence
  ✓ ✅ Include: Category color coding
  ✓ ❌ Skip: Backend API integration

✅ Build complete!
📁 Project: ./projects/todo-app
🧪 Tests: 5/5 passed
```

### AI Decision Rules

The automation AI follows these rules:

- **Simplicity**: Chooses simpler options when in doubt
- **Static First**: Assumes static websites unless explicitly stated
- **Client-Side**: Defaults to no backend for simple features
- **Local Storage**: Uses localStorage for persistence (todo apps, etc.)
- **Mobile-First**: Prioritizes mobile-responsive design

### When to Use Automation

**Use Automation For**:
- ✅ Rapid prototyping
- ✅ Batch generation of multiple sites
- ✅ Simple, straightforward requirements
- ✅ When you trust AI decision-making

**Use Interactive For**:
- ✅ Complex requirements
- ✅ When you need control over features
- ✅ Production-critical projects
- ✅ Learning how the system works

### Programmatic API

```javascript
import { automatedBuild } from './automate.js';

const result = await automatedBuild(
  'Build a landing page for a coffee shop',
  {
    includeScreenshot: false,
    maxTestRetries: 2
  }
);

console.log('Project:', result.projectDir);
```

---

## Advanced Configuration

### Cascading Backup Models

The system automatically falls back through multiple models on rate limits or timeouts:

```bash
# .env
LOCAL_LLM_MODEL=glm-4.6:cloud              # Primary (fast cloud model)
LOCAL_LLM_BACKUP_MODELS=llama3.2:1b;smollm:135m  # Backups (semicolon-separated)
```

When primary model hits rate limits:
```
⚠️ Issue with glm-4.6:cloud (Too Many Requests), switching to backup 1/2: llama3.2:1b
```

If backup 1 fails:
```
⚠️ Issue with llama3.2:1b (timeout), switching to backup 2/2: smollm:135m
```

**Features**:
- Automatic failover on rate limits or timeouts
- Multiple backup models tried in sequence
- Fast models preferred (avoid reasoning models like `deepseek-r1:*`)
- Build continues without interruption!

**Recommended Backup Chain**:
```bash
# Fast, small models work best as backups
LOCAL_LLM_BACKUP_MODELS=llama3.2:1b;smollm:135m;llama3.2:latest
```

### Project Structure

Generated projects follow this structure:

**With Backend** (Node.js + Express):
```
project-name/
├── package.json          # Created first
├── index.js              # Express server
├── src/                  # Backend modules
└── public/               # Frontend files
    ├── index.html
    ├── css/
    ├── js/
    └── assets/
```

**Frontend Only**:
```
project-name/
├── package.json          # Simple package.json
└── public/
    ├── index.html
    ├── css/
    ├── js/
    └── assets/
```

Backend is auto-detected from keywords: `socket`, `api`, `database`, `auth`, `realtime`

Happy building! 🚀

