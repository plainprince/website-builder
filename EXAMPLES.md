# Usage Examples

This document provides detailed examples of using the AI Website Builder.

## Example 1: Simple Landing Page

### Prompt

```
Build a modern landing page for "TechFlow", a project management SaaS.
Include a hero section with a call-to-action button, a features section
with 4 feature cards, a pricing section with 3 tiers, and a footer with
social links. Use a professional blue and white color scheme.
```

### Expected Output

```
projects/techflow/
├── index.html
├── styles.css
├── script.js
├── logo.svg
├── specification.json
├── features.json
├── test-results.json
└── README.md
```

### Execution Time

~3-5 minutes (depending on AI provider)

### Key Features Generated

- Responsive hero section with gradient background
- Animated feature cards with hover effects
- Pricing table with comparison features
- Mobile-responsive navigation
- Smooth scroll animations

---

## Example 2: Portfolio Website

### Prompt

```
Create a portfolio website for a full-stack developer named Sarah Chen.
Include: an about section with profile photo placeholder, a skills section
with animated progress bars for JavaScript, React, Node.js, Python, and
SQL, a projects gallery with 6 project cards (filterable by technology),
a testimonials carousel, and a contact form with validation. Add a dark
mode toggle. Use a minimalist design with purple accents.
```

### Clarification Questions

The system might ask:

1. **Should the contact form actually send emails?**
   - Options: Yes (needs backend), No (just validation)

2. **Should projects link to live demos or GitHub?**
   - Options: Both, Live demos only, GitHub only

3. **Should the skills progress bars be animated on scroll?**
   - Options: Yes, No

### Expected Output

```
projects/sarah-chen-portfolio/
├── index.html
├── styles.css
├── script.js
├── dark-mode.js
├── logo.svg
├── specification.json
├── features.json
├── implementation-report.json
├── test-results.json
└── README.md
```

### Execution Time

~5-8 minutes (more complex with interactions)

### Key Features Generated

- Profile section with placeholder image
- Skills with animated progress bars
- Filterable project gallery (JavaScript)
- Carousel for testimonials
- Form validation (HTML5 + JS)
- Dark mode toggle with localStorage persistence
- Smooth section transitions

---

## Example 3: Restaurant Menu

### Prompt

```
Build a restaurant menu website for "Bella Italia", an Italian restaurant.
Include a hero with the restaurant name and tagline, a full menu organized
by categories (Appetizers, Pasta, Pizza, Desserts, Drinks), each item with
name, description, and price, an online reservation form, restaurant location
with embedded map placeholder, opening hours, and a photo gallery section.
Use warm Italian colors (red, green, cream).
```

### Expected Output

```
projects/bella-italia/
├── index.html
├── styles.css
├── script.js
├── menu-data.js
├── logo.svg
├── specification.json
├── features.json
├── test-results.json
└── README.md
```

### Execution Time

~4-6 minutes

### Key Features Generated

- Elegant hero with restaurant branding
- Tabbed menu interface
- Interactive menu categories
- Reservation form with date picker
- Map placeholder section
- Responsive gallery grid
- Mobile-friendly menu

---

## Example 4: Blog Layout

### Prompt

```
Create a blog layout for a personal tech blog called "DevInsights".
Include a header with navigation, a hero section with featured post,
a grid of recent blog posts (6 posts with thumbnail, title, excerpt,
date, and read time), a sidebar with author bio and categories,
a newsletter signup form, and a footer. Include pagination controls.
Use a clean, readable design with good typography.
```

### Expected Output

```
projects/devinsights/
├── index.html
├── blog.css
├── blog.js
├── posts-data.js
├── logo.svg
├── specification.json
├── features.json
├── test-results.json
└── README.md
```

### Execution Time

~4-6 minutes

### Key Features Generated

- Sticky navigation header
- Featured post with large image
- Blog post grid with hover effects
- Sidebar with author info
- Category filtering
- Newsletter signup
- Pagination controls
- Responsive layout

---

## Example 5: E-commerce Product Page

### Prompt

```
Design a product page for selling a high-end mechanical keyboard.
Include product image gallery with zoom, product title and price,
variant selector (color and switch type), quantity picker, add to
cart button, product description tabs (Details, Specifications,
Reviews), related products section, and breadcrumb navigation.
Use a modern e-commerce design.
```

### Clarification Questions

The system might ask:

1. **Should the cart be functional with localStorage?**
   - Options: Yes, No (just UI)

2. **Should reviews be sortable and filterable?**
   - Options: Yes, No (static display)

3. **Should there be a product zoom modal?**
   - Options: Yes, No (inline zoom only)

### Expected Output

```
projects/mechanical-keyboard-shop/
├── index.html
├── product.css
├── product.js
├── cart.js
├── logo.svg
├── specification.json
├── features.json
├── test-results.json
└── README.md
```

### Execution Time

~6-10 minutes (complex interactions)

### Key Features Generated

- Image gallery with thumbnail navigation
- Zoom on hover functionality
- Variant selector with visual feedback
- Quantity controls
- Cart functionality (localStorage)
- Tabbed product information
- Reviews section with ratings
- Related products carousel
- Mobile-responsive design

---

## Example 6: Dashboard Layout

### Prompt

```
Create a dashboard layout for a analytics platform called "DataViz Pro".
Include a sidebar navigation with icons, a top header with user profile
and notifications, a main content area with stats cards (4 metrics with
icons and trend indicators), a large chart placeholder, a data table
with sorting and pagination, and a recent activity feed. Use a
professional dark theme with accent colors.
```

### Expected Output

```
projects/dataviz-pro/
├── dashboard.html
├── dashboard.css
├── dashboard.js
├── chart-mock.js
├── table-data.js
├── logo.svg
├── specification.json
├── features.json
├── test-results.json
└── README.md
```

### Execution Time

~7-10 minutes (complex layout)

### Key Features Generated

- Collapsible sidebar navigation
- Top bar with profile dropdown
- Stat cards with trend arrows
- Chart container (placeholder)
- Sortable data table
- Pagination controls
- Activity timeline
- Responsive for mobile
- Dark theme throughout

---

## Programmatic Usage Examples

### Example 1: Simple API Usage

```javascript
import { buildWebsite } from './src/index.js';

const result = await buildWebsite(
  'Build a coming soon page with email signup',
  {
    includeScreenshot: false,
    maxTestRetries: 1
  }
);

console.log('Website created at:', result.projectDir);
```

### Example 2: With Error Handling

```javascript
import { buildWebsite } from './src/index.js';

try {
  const result = await buildWebsite(
    'Create a contact page with form validation'
  );
  
  if (result.success) {
    console.log('Success!');
    console.log('Tests passed:', result.testResults.passed);
    console.log('Tests failed:', result.testResults.failed);
  }
} catch (error) {
  console.error('Build failed:', error.message);
}
```

### Example 3: Batch Generation

```javascript
import { buildWebsite } from './src/index.js';

const prompts = [
  'Simple about page',
  'Contact form page',
  'FAQ page with accordion'
];

const results = [];

for (const prompt of prompts) {
  try {
    const result = await buildWebsite(prompt, {
      includeScreenshot: false
    });
    results.push(result);
  } catch (error) {
    console.error(`Failed for "${prompt}":`, error.message);
  }
}

console.log(`Generated ${results.length} websites`);
```

---

## Tips for Better Results

### 1. Be Specific

**Bad**: "Build a website"

**Good**: "Build a landing page for a SaaS product with hero section, features grid, and pricing table"

### 2. Specify Visual Details

Include:
- Color schemes
- Layout preferences
- Typography style
- Animation preferences

**Example**: "Use a modern gradient background from blue to purple, with clean sans-serif fonts and subtle hover animations"

### 3. Mention Interactions

Specify:
- Form validations
- Click behaviors
- Hover effects
- Mobile responsiveness

**Example**: "The navigation should collapse into a hamburger menu on mobile, and form should validate email format before submission"

### 4. Provide Content Structure

List:
- Sections needed
- Number of items
- Content hierarchy

**Example**: "Include 4 team member cards, each with photo placeholder, name, title, and bio"

### 5. Clarify Functionality

State:
- What should be functional vs. placeholder
- Any data persistence needs
- External integrations (if any)

**Example**: "Contact form should validate but not actually send emails. Shopping cart should save to localStorage."

---

## Common Patterns

### Landing Page Pattern

```
Prompt template:
"Build a landing page for [product/service name], [one-line description].
Include: hero section with [CTA], [feature section details], 
[social proof/testimonials], and [footer elements].
Use [color scheme] and [design style]."
```

### Portfolio Pattern

```
Prompt template:
"Create a portfolio for [name], a [profession].
Include: about section with [details], work/projects section showing 
[number] items, skills section with [technologies], and contact form.
Use [design style]."
```

### Dashboard Pattern

```
Prompt template:
"Design a dashboard for [application name], [purpose].
Include: sidebar with [navigation items], header with [elements],
main area with [widgets/cards], and [data displays].
Use [color scheme]."
```

### E-commerce Pattern

```
Prompt template:
"Build a product page for [product name], [category].
Include: image gallery, product details, [variant selectors],
reviews section, and related products.
Use [design style]."
```

---

## Troubleshooting Examples

### Issue: Generated site doesn't match expectations

**Solution**: Provide more specific details in prompt

```javascript
// Vague prompt
const result1 = await buildWebsite('Build a website');

// Better prompt
const result2 = await buildWebsite(
  'Build a single-page website with header, hero section, ' +
  'three feature cards, and footer. Use blue and white colors.'
);
```

### Issue: Tests failing

**Check the test results**:

```javascript
const result = await buildWebsite(prompt);

if (result.testResults.failed > 0) {
  console.log('Failed tests:', 
    result.testResults.results
      .filter(r => !r.passed)
      .map(r => r.testId)
  );
}
```

### Issue: Clarification phase unclear

**Provide more context in initial prompt**:

```javascript
// Will trigger many clarification questions
await buildWebsite('Build a blog');

// Clearer, fewer questions
await buildWebsite(
  'Build a blog with 6 post previews, sidebar, and pagination. ' +
  'Posts should be static HTML, no backend needed.'
);
```

---

## Advanced Examples

### Custom Provider

```javascript
import { config } from './src/utils/config.js';

// Override default provider
config.DEFAULT_PROVIDER = 'anthropic';

const result = await buildWebsite('Build a landing page');
```

### Skip Screenshot

```javascript
// Faster execution, no visual analysis
const result = await buildWebsite(prompt, {
  includeScreenshot: false
});
```

### More Test Retries

```javascript
// For complex sites that need more refinement
const result = await buildWebsite(prompt, {
  maxTestRetries: 5
});
```

