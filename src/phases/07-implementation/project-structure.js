/**
 * Project Structure Generator
 * Creates proper Node.js project structure with backend and frontend separation
 */

import { writeFile } from '../../utils/file-ops.js';
import { join } from 'path';
import { info } from '../../utils/logger.js';

/**
 * Determine if project needs backend based on features
 * @param {Array} features - Feature list
 * @param {Object} spec - Specification
 * @returns {boolean}
 */
export function needsBackend(features, spec) {
  const backendKeywords = [
    'socket', 'websocket', 'realtime', 'real-time',
    'api', 'database', 'auth', 'authentication',
    'server', 'backend', 'upload', 'file upload'
  ];

  const specText = JSON.stringify(spec).toLowerCase();
  const featuresText = JSON.stringify(features).toLowerCase();
  
  return backendKeywords.some(keyword => 
    specText.includes(keyword) || featuresText.includes(keyword)
  );
}

/**
 * Generate package.json for the project
 * @param {Object} spec - Project specification
 * @param {boolean} hasBackend - Whether project has backend
 * @returns {Object} package.json content
 */
export function generatePackageJson(spec, hasBackend = false) {
  const projectName = spec.project.name
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

  const packageJson = {
    name: projectName,
    version: '1.0.0',
    description: spec.project.name,
    main: hasBackend ? 'index.js' : undefined,
    type: 'module',
    scripts: {
      start: hasBackend 
        ? 'node index.js'
        : 'python3 -m http.server 3000 || npx serve -p 3000',
      dev: hasBackend
        ? 'node --watch index.js'
        : 'python3 -m http.server 3000 || npx serve -p 3000'
    },
    keywords: [],
    author: '',
    license: 'MIT'
  };

  if (hasBackend) {
    packageJson.dependencies = {
      express: '^4.18.2',
      'socket.io': '^4.6.1',
      cors: '^2.8.5'
    };
  }

  return packageJson;
}

/**
 * Generate Express server template
 * @param {Object} spec - Project specification
 * @param {boolean} needsSocketIO - Whether to include Socket.IO
 * @returns {string} Server code
 */
export function generateServerCode(spec, needsSocketIO = false) {
  const serverCode = `import express from 'express';
${needsSocketIO ? "import { createServer } from 'http';\nimport { Server } from 'socket.io';" : ''}
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, 'public')));

${needsSocketIO ? `// Create HTTP server and Socket.IO instance
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });

  // Add your socket event handlers here
});
` : ''}
// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Serve frontend
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

// Start server
${needsSocketIO ? 'httpServer' : 'app'}.listen(PORT, () => {
  console.log(\`Server running on http://localhost:\${PORT}\`);
});
`;

  return serverCode;
}

/**
 * Generate frontend HTML template
 * @param {Object} spec - Project specification
 * @param {boolean} hasBackend - Whether project has backend
 * @param {boolean} needsSocketIO - Whether to include Socket.IO client
 * @returns {string} HTML code
 */
export function generateHtmlTemplate(spec, hasBackend = false, needsSocketIO = false) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="${spec.project.name}">
    <title>${spec.project.name}</title>
    <link rel="stylesheet" href="/css/styles.css">
    ${needsSocketIO ? '<script src="/socket.io/socket.io.js"></script>' : ''}
</head>
<body>
    <div id="app">
        <h1>${spec.project.name}</h1>
        <p>Loading...</p>
    </div>

    <script src="/js/app.js" type="module"></script>
</body>
</html>
`;
}

/**
 * Generate basic CSS template
 * @returns {string} CSS code
 */
export function generateCssTemplate() {
  return `/* Reset and Base Styles */
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

:root {
    --primary-color: #667eea;
    --secondary-color: #764ba2;
    --background: #f8f9fa;
    --text: #2d3748;
    --border: #e2e8f0;
    --success: #48bb78;
    --error: #f56565;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    background: var(--background);
    color: var(--text);
    line-height: 1.6;
    min-height: 100vh;
}

#app {
    max-width: 1200px;
    margin: 0 auto;
    padding: 2rem 1rem;
}

/* Mobile-first responsive styles */
@media (max-width: 768px) {
    #app {
        padding: 1rem 0.5rem;
    }
}
`;
}

/**
 * Generate basic JavaScript template
 * @param {boolean} needsSocketIO - Whether to include Socket.IO client code
 * @returns {string} JavaScript code
 */
export function generateJsTemplate(needsSocketIO = false) {
  return `// Main application entry point
${needsSocketIO ? `
// Initialize Socket.IO connection
const socket = io();

socket.on('connect', () => {
    console.log('Connected to server');
});

socket.on('disconnect', () => {
    console.log('Disconnected from server');
});
` : ''}
// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    console.log('App initialized');
    initializeApp();
});

function initializeApp() {
    const app = document.getElementById('app');
    if (!app) return;

    // Your app initialization code here
    render();
}

function render() {
    const app = document.getElementById('app');
    // Your rendering logic here
}

// Export for use in other modules
export { render, initializeApp };
`;
}

/**
 * Create initial project structure
 * @param {string} projectDir - Project directory
 * @param {Object} spec - Project specification
 * @param {Array} features - Feature list
 * @returns {Promise<Object>} Structure info
 */
export async function createProjectStructure(projectDir, spec, features) {
  info('Creating project structure...');

  const hasBackend = needsBackend(features, spec);
  const needsSocketIO = JSON.stringify(spec).toLowerCase().includes('socket') ||
                        JSON.stringify(spec).toLowerCase().includes('realtime');

  // 1. Generate package.json (FIRST STEP)
  const packageJson = generatePackageJson(spec, hasBackend);
  writeFile(join(projectDir, 'package.json'), JSON.stringify(packageJson, null, 2));
  info('  ✓ package.json created');

  if (hasBackend) {
    // 2. Generate backend files
    const serverCode = generateServerCode(spec, needsSocketIO);
    writeFile(join(projectDir, 'index.js'), serverCode);
    info('  ✓ index.js (Express server) created');

    // 3. Create src directory for backend modules
    writeFile(join(projectDir, 'src', '.gitkeep'), '');
    info('  ✓ src/ directory created');
  }

  // 4. Create public directory structure for frontend
  const htmlContent = generateHtmlTemplate(spec, hasBackend, needsSocketIO);
  const cssContent = generateCssTemplate();
  const jsContent = generateJsTemplate(needsSocketIO);

  writeFile(join(projectDir, 'public', 'index.html'), htmlContent);
  writeFile(join(projectDir, 'public', 'css', 'styles.css'), cssContent);
  writeFile(join(projectDir, 'public', 'js', 'app.js'), jsContent);
  writeFile(join(projectDir, 'public', 'assets', '.gitkeep'), '');

  info('  ✓ public/ directory structure created');
  info('    - public/index.html');
  info('    - public/css/styles.css');
  info('    - public/js/app.js');
  info('    - public/assets/');

  // 5. Create README
  const readme = `# ${spec.project.name}

${spec.uiuxExpectations || 'A modern web application'}

## Structure

${hasBackend ? `### Backend
- \`index.js\` - Express server entry point
- \`src/\` - Backend modules and logic
${needsSocketIO ? '- Socket.IO enabled for real-time features\n' : ''}
### Frontend
` : ''}
- \`public/\` - All frontend files
  - \`index.html\` - Main HTML file
  - \`css/\` - Stylesheets
  - \`js/\` - JavaScript files
  - \`assets/\` - Images, fonts, etc.

## Installation

\`\`\`bash
${hasBackend ? 'npm install' : '# No dependencies needed'}
\`\`\`

## Running

\`\`\`bash
npm start
\`\`\`

${hasBackend ? `Server will start on http://localhost:3000` : `Will serve on http://localhost:3000`}

## Development

\`\`\`bash
npm run dev
\`\`\`
`;

  writeFile(join(projectDir, 'README.md'), readme);
  info('  ✓ README.md created');

  return {
    hasBackend,
    needsSocketIO,
    structure: {
      backend: hasBackend ? ['index.js', 'src/'] : [],
      frontend: ['public/index.html', 'public/css/', 'public/js/', 'public/assets/']
    }
  };
}

