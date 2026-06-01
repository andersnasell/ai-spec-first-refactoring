#!/usr/bin/env node
/**
 * generate-layer4.js — Generate a Layer 4 change specification
 *
 * Two-pass design for large codebase support:
 *
 * Pass 1 — Scope analysis
 *   Input:  change request + Layer 2/3 docs + module inventory (not full source)
 *   Output: LAYER4_<name>_scope.md — which files are affected and why
 *   Tokens: small — inventory is function signatures only, not full source
 *
 * Pass 2 — Per-file detail (one API call per affected file)
 *   Input:  scope doc + Layer 2/3 docs + ONE source file
 *   Output: LAYER4_<name>_detail_<filename>.md per affected file
 *   Tokens: small per call — one file at a time
 *
 * Human review gates:
 *   - After Pass 1: review scope before detail specs are generated
 *   - After Pass 2: review each detail spec before applying
 *
 * Usage:
 *   # Run both passes (default)
 *   node --env-file=.env generate-layer4.js change-requests/phase1c-replace-dojo-lang.md
 *
 *   # Run Pass 1 only (scope)
 *   node --env-file=.env generate-layer4.js change-requests/phase1c-replace-dojo-lang.md --scope-only
 *
 *   # Run Pass 2 only (detail) — after reviewing scope
 *   node --env-file=.env generate-layer4.js change-requests/phase1c-replace-dojo-lang.md --detail-only
 *
 * Change request file format:
 *   # Change Request: <title>
 *
 *   ## Request
 *   Plain English description (required — this section is sent to the API).
 *
 *   ## Context
 *   Optional background. Not sent to API.
 *
 *   ## Pass criterion
 *   Optional verification steps. Not sent to API.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.resolve(__dirname, '..');

const API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL   = 'claude-sonnet-4-6';

// ---------------------------------------------------------------------------
// Source file registry
// All source files in the codebase. Add entries here when new files are added.
// ---------------------------------------------------------------------------

const SOURCE_FILES = [
  'source-dojo/index.html',
  'source-dojo/js/main.js',
  'source-dojo/js/todo/computed.js',
  'source-dojo/js/todo/empty.js',
  'source-dojo/js/todo/store/TodoLocalStorage.js',
  'source-dojo/js/todo/widgets/CSSToggleWidget.js',
  'source-dojo/js/todo/widgets/TodoEnter.js',
  'source-dojo/js/todo/widgets/TodoEscape.js',
  'source-dojo/js/todo/widgets/TodoFocus.js',
  'source-dojo/js/todo/widgets/Todo.js',
  'source-dojo/js/todo/widgets/Todos.js',
];

// ---------------------------------------------------------------------------
// Parse change request file
// ---------------------------------------------------------------------------

function parseChangeRequest(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const requestMatch = content.match(/^##\s+Request\s*\n([\s\S]*?)(?=^##\s|\s*$)/m);
  if (!requestMatch) {
    throw new Error(
      `Could not find "## Request" section in ${filePath}.\n` +
      `The file must contain:\n\n## Request\nYour plain English change description here.`
    );
  }
  const request = requestMatch[1].trim();
  if (!request) throw new Error(`"## Request" section in ${filePath} is empty.`);
  return { fullContent: content, request };
}

// ---------------------------------------------------------------------------
// Output path helpers
// Input:  change-requests/phase1c-replace-dojo-lang.md
// Scope:  ai-specifications/LAYER4_phase1c-replace-dojo-lang_scope.md
// Detail: ai-specifications/LAYER4_phase1c-replace-dojo-lang_detail_Todo-js.md
// ---------------------------------------------------------------------------

function baseName(inputPath) {
  return path.basename(inputPath, '.md');
}

function scopePath(inputPath) {
  return path.join(ROOT, 'ai-specifications', `LAYER4_${baseName(inputPath)}_scope.md`);
}

function detailPath(inputPath, filePath) {
  // Use __ as separator so directory names containing hyphens (e.g. svelte-app)
  // are preserved correctly and can be reversed unambiguously.
  const safeFile = filePath.replace(/\//g, '__').replace(/\./g, '__');
  return path.join(ROOT, 'ai-specifications', `LAYER4_${baseName(inputPath)}_detail_${safeFile}.md`);
}

// ---------------------------------------------------------------------------
// Module inventory — function signatures and imports, no bodies
// Keeps Pass 1 token cost small regardless of codebase size
// ---------------------------------------------------------------------------

function buildInventory() {
  const parts = ['# Module Inventory\n\n'];
  parts.push('Function signatures, imports, and exports only — no implementation bodies.\n\n');

  for (const relPath of SOURCE_FILES) {
    const absPath = path.join(ROOT, relPath);
    if (!fs.existsSync(absPath)) continue;

    const content  = fs.readFileSync(absPath, 'utf-8');
    const ext      = path.extname(relPath).slice(1);
    const stripped = stripBodies(content, ext);

    parts.push(`## ${relPath}\n\n\`\`\`${ext}\n${stripped}\n\`\`\`\n\n`);
  }

  return parts.join('');
}

function stripBodies(content, ext) {
  if (ext === 'html') {
    // For HTML keep only data-dojo-type, data-dojo-props, script tags
    return content
      .split('\n')
      .filter(line =>
        line.includes('data-dojo-type') ||
        line.includes('data-dojo-props') ||
        line.includes('define(') ||
        line.includes('require(') ||
        line.includes('<script') ||
        line.includes('</script')
      )
      .join('\n');
  }

  // For JS: use a state machine to preserve define([...]) arrays verbatim.
  //
  // Strategy:
  // 1. Always preserve the entire define([...]) dependency array — this is
  //    the most important section for scope analysis (all imports visible)
  // 2. Preserve function signatures (name + parameters) but omit bodies
  // 3. Preserve top-level property declarations
  // 4. Omit function body lines

  const lines  = content.split('\n');
  const result = [];

  let inDefineArray = false;  // inside define([ ... ]) block
  let bracketDepth  = 0;      // track [ ] depth for define array end
  let braceDepth    = 0;      // track { } depth for function body skipping

  for (let i = 0; i < lines.length; i++) {
    const line    = lines[i];
    const trimmed = line.trim();

    // Always keep comments and strict/jshint directives
    if (
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('//') ||
      trimmed === "'use strict';" ||
      trimmed === '"use strict";' ||
      trimmed.startsWith('/*jshint')
    ) {
      result.push(line);
      continue;
    }

    // Track define([...]) array — preserve every line verbatim
    if (!inDefineArray && trimmed.startsWith('define([')) {
      inDefineArray = true;
      bracketDepth  = (line.match(/\[/g) || []).length - (line.match(/\]/g) || []).length;
      result.push(line);
      continue;
    }

    if (inDefineArray) {
      bracketDepth += (line.match(/\[/g) || []).length - (line.match(/\]/g) || []).length;
      result.push(line);  // keep ALL lines in the define array
      if (bracketDepth <= 0) {
        inDefineArray = false;
      }
      continue;
    }

    // Outside define array: preserve signatures, omit bodies
    const isFuncSig =
      !!line.match(/^\s*[\w$]+\s*:\s*function\s*\(/) ||   // method: function(
      !!line.match(/^\s*function\s+[\w$]+\s*\(/) ||        // function name(
      !!line.match(/^\s*return\s+declare\s*\(/) ||          // return declare(
      !!line.match(/^\s*\}\s*\)\s*;?\s*$/) ||              // }); or })
      !!line.match(/^\s*\)\s*;\s*$/) ||                    // );
      !!line.match(/^\s*\}\s*$/) ||                        // closing }
      trimmed === '})'  ||
      trimmed === '});' ||
      trimmed === ');';

    const isPropDecl =
      !!line.match(/^\s*[\w$]+\s*:\s*(?:null|true|false|'\S*'|"\S*"|\d)/) ||
      !!line.match(/^\s*[\w$]+\s*:\s*\{\s*\}/);

    const opens  = (line.match(/\{/g) || []).length;
    const closes = (line.match(/\}/g) || []).length;

    if (isFuncSig || isPropDecl) {
      result.push(line);
      braceDepth += opens - closes;
      if (braceDepth < 0) braceDepth = 0;
      continue;
    }

    // Keep lines at module level (depth 0-1), skip method body lines (depth 2+)
    if (braceDepth <= 1) {
      result.push(line);
    }

    braceDepth += opens - closes;
    if (braceDepth < 0) braceDepth = 0;
  }

  return result.join('\n');
}


// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeFile(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf-8');
  console.log(`  ✓ Written: ${path.relative(ROOT, filePath)}`);
}

async function callClaude(systemPrompt, userContent, maxTokens = 8192) {
  if (!API_KEY) throw new Error('ANTHROPIC_API_KEY not set.');

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'prompt-caching-2024-07-31',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userContent }],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Claude API error ${response.status}: ${error}`);
  }

  const data = await response.json();

  if (data.stop_reason === 'max_tokens') {
    console.warn('  ⚠ Response hit max_tokens limit — output may be truncated.');
  }

  // Log cache usage if available
  if (data.usage) {
    const u = data.usage;
    const cacheInfo = [];
    if (u.cache_creation_input_tokens) cacheInfo.push(`cache write: ${u.cache_creation_input_tokens}`);
    if (u.cache_read_input_tokens)     cacheInfo.push(`cache hit: ${u.cache_read_input_tokens}`);
    if (cacheInfo.length) console.log(`    ⚡ ${cacheInfo.join(', ')} tokens`);
  }

  return data.content[0].text;
}

// ---------------------------------------------------------------------------
// Parse affected files from scope document
// Only scans the "### Affected files" section
// ---------------------------------------------------------------------------

function parseAffectedFilesFromScope(scopeDoc) {
  const files = new Set();

  const sectionMatch = scopeDoc.match(
    /###\s+Affected files\s*\n([\s\S]*?)(?=\n###|\n##\s|$)/i
  );

  if (!sectionMatch) {
    console.warn('  ⚠ Could not find "### Affected files" section in scope doc.');
    return [];
  }

  const searchText = sectionMatch[1];

  // Match table rows: | `path/to/file.js` | reason |
  // Extended to match .js, .html, .svelte files in any directory
  const tableRe = /\|\s*`([^`]+\.(js|html|svelte))`\s*\|/g;
  let m;
  while ((m = tableRe.exec(searchText)) !== null) {
    files.add(m[1].replace(/^source-dojo\//, '').trim());
  }

  // Match bold paths: **`path/to/file.js`**
  const boldRe = /\*\*`([^`]+\.(js|html|svelte))`\*\*/g;
  while ((m = boldRe.exec(searchText)) !== null) {
    files.add(m[1].replace(/^source-dojo\//, '').trim());
  }

  // Match numbered/bulleted paths
  const bulletRe = /(?:^\d+\.\s+|^[-*]\s+)\**`?((?:source-dojo\/|svelte-app\/)?(?:[^\s`*]+\.(js|html|svelte)))`?\**/gm;
  while ((m = bulletRe.exec(searchText)) !== null) {
    files.add(m[1].replace(/^source-dojo\//, '').trim());
  }

  return [...files].filter(f => f.length > 0);
}

// ---------------------------------------------------------------------------
// Pass 1 — Scope analysis
// ---------------------------------------------------------------------------

const SCOPE_SYSTEM_PROMPT = `You are a senior software architect producing the scope analysis section
of a Layer 4 change specification for a JavaScript codebase.

You will be given:
1. A plain English change request
2. Documentation layers (Layer 2: architecture, Layer 3: Dojo-specific)
3. A module inventory — function signatures and imports only, no bodies

Your task: Produce ONLY the scope analysis — which files are affected and which
are not. Do not produce implementation details or before/after code.

Output this exact structure:

# Layer 4 Scope: [Short descriptive title]

## Change type
One of: Feature addition | Feature removal | Refactoring | Bug fix

## Change request (original)
Quote the original plain English request verbatim.

## Scope analysis

### Affected files
For each affected file:
| File | Reason |
|---|---|
| \`path/to/file.js\` | Why this file needs to change |

### Unaffected files
For each unaffected file:
| File | Reason |
|---|---|
| \`path/to/file.js\` | Confirmed not affected |

## Layer 1 delta (behaviour changes)
One sentence: "No behaviour change." or brief description.

## Layer 2 delta (architecture changes)
One sentence: "No architectural decisions change." or brief description.

Be precise. The affected files list will be used to drive per-file detail
generation. Include only files that genuinely need to change.`;

async function runPass1(changeRequest, inputPath) {
  console.log('\n--- Pass 1: Scope Analysis ---');

  const inventory = buildInventory();
  const layer2    = readLayer('LAYER2_ARCHITECTURE.md');
  const layer3    = readLayer('LAYER3_IMPLEMENTATION.md');

  // Use content blocks — cache Layer 2 + 3 (stable), don't cache inventory/request
  const prompt = [
    {
      type: 'text',
      text: [
        `# Layer 2: Framework-Agnostic Architecture\n\n${layer2}\n\n---\n\n`,
        `# Layer 3: Framework-Specific Implementation\n\n${layer3}`,
      ].join(''),
      cache_control: { type: 'ephemeral' },
    },
    {
      type: 'text',
      text: [
        `\n\n---\n\n# Change Request\n\n${changeRequest}\n\n---\n\n`,
        `# Module Inventory\n\n${inventory}\n\n`,
        `Produce the scope analysis now.\n`,
      ].join(''),
    },
  ];

  console.log(`  Prompt size: ${(prompt.length / 1024).toFixed(1)} KB`);
  console.log('  Sending to Claude API...');

  const scope = await callClaude(SCOPE_SYSTEM_PROMPT, prompt, 4096);
  const outPath = scopePath(inputPath);
  writeFile(outPath, scope);

  return { scope, outPath };
}

// ---------------------------------------------------------------------------
// Pass 2 — Per-file detail
// ---------------------------------------------------------------------------

const DETAIL_SYSTEM_PROMPT = `You are a senior software architect producing the implementation detail
for a single file in a Layer 4 change specification.

You will be given:
1. The scope analysis (which files are affected and why)
2. Documentation layers (Layer 2, Layer 3, and optionally Layer 3b for Svelte decisions)
3. Either: a reference implementation to translate, or a new-file instruction

For EXISTING files being modified, output this structure:

# Layer 4 Detail: [filename]

## Changes required

### Change N — [short description]

**Currently exists:**
\`\`\`js
// exact current code
\`\`\`

**Must become:**
\`\`\`js
// exact replacement code
\`\`\`

**Why equivalent:** [explanation]

---

## Constraints for this file
## Verification

For NEW files being generated (Svelte components), output this structure:

# Layer 4 Detail: [filename]

## Component specification

### Props
List all $props() with types and descriptions.

### State
List all $state() declarations with initial values.

### Derived values
List all $derived() expressions.

### Events dispatched
List all events dispatched to parent with payload shape.

### Actions used
List Svelte actions from src/actions/ and how they are applied.

### Template structure
Describe the HTML structure with key bindings and event handlers.

### Complete implementation

\`\`\`svelte
<!-- filename: ComponentName.svelte -->
<script>
  // complete script section
</script>

<!-- complete template -->

<style>
  /* scoped styles if needed */
</style>
\`\`\`

## Verification
How to confirm this component is correct.

Be precise and complete. The implementation in the code block must be
complete and directly usable — not pseudocode or abbreviated.`;


async function runPass2(scope, inputPath, affectedFiles) {
  console.log('\n--- Pass 2: Per-File Detail ---');
  console.log(`  Generating detail specs for ${affectedFiles.length} file(s)...`);

  const layer2 = readLayer('LAYER2_ARCHITECTURE.md');
  const layer3 = readLayer('LAYER3_IMPLEMENTATION.md');
  const layer3b = readLayer('LAYER3B_SVELTE.md');
  const detailPaths = [];

  for (const relFilePath of affectedFiles) {
    // Determine where to read the reference file from.
    // For svelte-app/ paths: look for the matching Dojo source file.
    // For source-dojo/ paths: read directly.
    let absFilePath;
    let referenceNote = '';
    let isNewFile     = false;

    if (relFilePath.startsWith('svelte-app/') || relFilePath.endsWith('.svelte')) {
      // New Svelte file — find Dojo reference by basename
      const baseName  = path.basename(relFilePath, path.extname(relFilePath));
      const dojoWidget = path.join(ROOT, 'source-dojo', 'js', 'todo', 'widgets', `${baseName}.js`);
      const dojoStore  = path.join(ROOT, 'source-dojo', 'js', 'todo', 'store', `${baseName}.js`);

      if (fs.existsSync(dojoWidget)) {
        absFilePath   = dojoWidget;
        referenceNote = `Reference Dojo implementation: source-dojo/js/todo/widgets/${baseName}.js`;
      } else if (fs.existsSync(dojoStore)) {
        absFilePath   = dojoStore;
        referenceNote = `Reference Dojo implementation: source-dojo/js/todo/store/${baseName}.js`;
      } else {
        absFilePath   = null;
        isNewFile     = true;
        referenceNote = 'No matching Dojo source — generate from spec alone';
      }
    } else {
      absFilePath = path.join(ROOT, 'source-dojo', relFilePath);
      if (!fs.existsSync(absFilePath)) {
        console.warn(`  ⚠ File not found: source-dojo/${relFilePath} — skipping`);
        continue;
      }
    }

    console.log(`\n  Processing: ${relFilePath}`);
    if (referenceNote) console.log(`  ${referenceNote}`);

    const fileContent = absFilePath ? fs.readFileSync(absFilePath, 'utf-8') : '';
    const ext         = path.extname(relFilePath).slice(1) || 'js';

    // File section — reference implementation or new file instruction
    const fileSection = isNewFile
      ? `\n\n---\n\n# File to generate: ${relFilePath}\n\nThis is a NEW file. Generate a complete implementation spec.\n`
      : [
          `\n\n---\n\n# Reference implementation: ${absFilePath ? path.relative(ROOT, absFilePath) : relFilePath}\n\n`,
          `Target output: ${relFilePath}\n\n`,
          `\`\`\`${ext}\n${fileContent}\n\`\`\`\n\n`,
          `Produce the complete Svelte 5 implementation spec for the target file.\n`,
        ].join('');

    // Cache Layer 2 + 3 + 3b + scope — stable across all file calls in Pass 2
    const layer3bSection = layer3b ? `\n\n---\n\n# Layer 3b: Svelte 5 Design Decisions\n\n${layer3b}` : '';
    const prompt = [
      {
        type: 'text',
        text: [
          `# Layer 2: Framework-Agnostic Architecture\n\n${layer2}\n\n---\n\n`,
          `# Layer 3: Framework-Specific Implementation\n\n${layer3}`,
          layer3bSection,
          `\n\n---\n\n# Scope Analysis (approved)\n\n${scope}`,
        ].join(''),
        cache_control: { type: 'ephemeral' },
      },
      {
        type: 'text',
        text: fileSection,
      },
    ];

    console.log(`    Prompt size: ${(prompt.length / 1024).toFixed(1)} KB`);

    const detail  = await callClaude(DETAIL_SYSTEM_PROMPT, prompt, 8192);
    const outPath = detailPath(inputPath, relFilePath);
    writeFile(outPath, detail);
    detailPaths.push(outPath);
  }

  return detailPaths;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function readLayer(filename) {
  const p = path.join(ROOT, 'ai-specifications', filename);
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : '';
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const inputArg   = process.argv[2];
  const modeArg    = process.argv[3] || '';
  const scopeOnly  = modeArg === '--scope-only';
  const detailOnly = modeArg === '--detail-only';

  if (!inputArg) {
    console.error('Usage: node --env-file=.env generate-layer4.js <change-request-file> [--scope-only|--detail-only]');
    console.error('');
    console.error('Examples:');
    console.error('  node --env-file=.env generate-layer4.js change-requests/phase1c-replace-dojo-lang.md');
    console.error('  node --env-file=.env generate-layer4.js change-requests/phase1c-replace-dojo-lang.md --scope-only');
    console.error('  node --env-file=.env generate-layer4.js change-requests/phase1c-replace-dojo-lang.md --detail-only');
    process.exit(1);
  }

  const inputPath = path.resolve(inputArg);

  if (!fs.existsSync(inputPath)) {
    console.error(`Error: file not found: ${inputPath}`);
    process.exit(1);
  }

  console.log('\n=== Generate Layer 4 Change Specification ===');
  console.log(`Input:  ${path.relative(ROOT, inputPath)}`);
  console.log(`Mode:   ${scopeOnly ? 'scope only' : detailOnly ? 'detail only' : 'full (scope + detail)'}\n`);

  if (!API_KEY) {
    console.error('Error: ANTHROPIC_API_KEY not set.');
    process.exit(1);
  }

  let { request } = parseChangeRequest(inputPath);
  console.log(`Request: "${request.slice(0, 80)}${request.length > 80 ? '...' : ''}"\n`);

  // ---------------------------------------------------------------------------
  // Pass 1 — Scope
  // ---------------------------------------------------------------------------
  let scope, outScopePath;

  if (!detailOnly) {
    ({ scope, outPath: outScopePath } = await runPass1(request, inputPath));

    console.log('\n=== Pass 1 complete ===');
    console.log(`\nScope: ${path.relative(ROOT, outScopePath)}`);

    if (scopeOnly) {
      console.log('\n⚠  REVIEW REQUIRED before running Pass 2.');
      console.log('  Check the affected files list is correct.');
      console.log('\nWhen satisfied, run Pass 2:');
      console.log(`  node --env-file=.env generate-layer4.js ../${path.relative(ROOT, inputPath)} --detail-only\n`);
      return;
    }

    console.log('\nProceeding to Pass 2 automatically...');
    console.log('(Run with --scope-only first if you want to review scope before detail)\n');
  } else {
    // Load existing scope for detail-only mode
    outScopePath = scopePath(inputPath);
    if (!fs.existsSync(outScopePath)) {
      console.error(`Error: scope file not found: ${outScopePath}`);
      console.error('Run Pass 1 first:');
      console.error(`  node --env-file=.env generate-layer4.js ${path.relative(ROOT, inputPath)} --scope-only`);
      process.exit(1);
    }
    scope = fs.readFileSync(outScopePath, 'utf-8');
    console.log(`  Loaded scope from: ${path.relative(ROOT, outScopePath)}`);
  }

  // ---------------------------------------------------------------------------
  // Pass 2 — Detail
  // ---------------------------------------------------------------------------
  const affectedFiles = parseAffectedFilesFromScope(scope);

  if (affectedFiles.length === 0) {
    console.error('⚠ Could not parse affected files from scope document.');
    console.error(`  Check: ${path.relative(ROOT, outScopePath)}`);
    process.exit(1);
  }

  console.log(`Affected files: ${affectedFiles.join(', ')}\n`);

  const detailFiles = await runPass2(scope, inputPath, affectedFiles);

  // ---------------------------------------------------------------------------
  // Summary
  // ---------------------------------------------------------------------------
  console.log('\n=== Generation complete ===');
  console.log('\nGenerated files:');
  console.log(`  Scope:  ${path.relative(ROOT, outScopePath)}`);
  detailFiles.forEach(f => console.log(`  Detail: ${path.relative(ROOT, f)}`));

  console.log('\n⚠  HUMAN REVIEW REQUIRED before applying.');
  console.log('\nReview each detail spec:');
  detailFiles.forEach(f => console.log(`  ${path.relative(ROOT, f)}`));
  console.log('  Check: are the code replacements accurate?');
  console.log('  Check: are the constraints complete?');
  console.log('  Check: is the pass criterion correct?');
  console.log('\nWhen satisfied, apply with:');
  const base = baseName(inputPath);
  console.log(`  node --env-file=.env apply-layer4.js <branch-name> ../ai-specifications/LAYER4_${base}_scope.md\n`);
}

main().catch(err => {
  console.error('\nFatal error:', err.message);
  process.exit(1);
});
