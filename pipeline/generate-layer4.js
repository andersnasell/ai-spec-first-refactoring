#!/usr/bin/env node
/**
 * generate-layer4.js — Generate a Layer 4 change specification
 *
 * Two-pass design for large codebase support:
 *
 * Pass 1 — Scope analysis (--scope-only)
 *   Input:  change request + Layer 2/3 docs + module inventory
 *   Output: LAYER4_<name>_scope.md — which files are affected and why
 *   Human reviews scope before Pass 2.
 *
 * Pass 2 — Per-file detail (--detail-only)
 *   Input:  scope doc + Layer 2/3 docs + ONE source file per call
 *   Output: LAYER4_<name>_detail_<file>.md per affected file
 *   Human reviews each detail spec before applying.
 *
 * Usage:
 *   # Run Pass 1 (scope)
 *   node --env-file=.env generate-layer4.js ../change-requests/phase1a.md --scope-only
 *
 *   # Review scope, then run Pass 2 (detail)
 *   node --env-file=.env generate-layer4.js ../change-requests/phase1a.md --detail-only
 *
 *   # Run both passes (no intermediate review)
 *   node --env-file=.env generate-layer4.js ../change-requests/phase1a.md
 *
 * Change request file format:
 *   # Change Request: <title>
 *
 *   ## Request
 *   Plain English description (single paragraph — this section is sent to API).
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
// Source file registry — all source files in the codebase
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
    throw new Error(`Could not find "## Request" section in ${filePath}.`);
  }
  const request = requestMatch[1].trim();
  if (!request) throw new Error(`"## Request" section in ${filePath} is empty.`);
  return { fullContent: content, request };
}

// ---------------------------------------------------------------------------
// Output path helpers
// Input:  ../change-requests/phase1a-replace-dojo-when.md
// Scope:  ai-specifications/LAYER4_phase1a-replace-dojo-when_scope.md
// Detail: ai-specifications/LAYER4_phase1a-replace-dojo-when_detail_js__todo__widgets__Todo__js.md
// ---------------------------------------------------------------------------

function baseName(inputPath) {
  return path.basename(inputPath, '.md');
}

function scopePath(inputPath) {
  return path.join(ROOT, 'ai-specifications', `LAYER4_${baseName(inputPath)}_scope.md`);
}

function detailPath(inputPath, filePath) {
  // Use __ as separator to avoid conflicts with hyphens in directory names
  const safeFile = filePath.replace(/\//g, '__').replace(/\./g, '__');
  return path.join(ROOT, 'ai-specifications', `LAYER4_${baseName(inputPath)}_detail_${safeFile}.md`);
}

// ---------------------------------------------------------------------------
// Module inventory — signatures and imports only, no function bodies
// Keeps Pass 1 prompt small regardless of codebase size
// ---------------------------------------------------------------------------

function buildInventory() {
  const parts = ['# Module Inventory\n\n'];
  parts.push('Function signatures, imports, and exports only — no implementation bodies.\n\n');

  for (const relPath of SOURCE_FILES) {
    const absPath = path.join(ROOT, relPath);
    if (!fs.existsSync(absPath)) continue;

    const content = fs.readFileSync(absPath, 'utf-8');
    const ext     = path.extname(relPath).slice(1);
    const stripped = stripBodies(content, ext);

    parts.push(`## ${relPath}\n\n\`\`\`${ext}\n${stripped}\n\`\`\`\n\n`);
  }

  return parts.join('');
}

function stripBodies(content, ext) {
  if (ext === 'html') {
    return content.split('\n')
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

  const lines  = content.split('\n');
  const result = [];
  let inDefineArray = false;
  let bracketDepth  = 0;
  let braceDepth    = 0;

  for (let i = 0; i < lines.length; i++) {
    const line    = lines[i];
    const trimmed = line.trim();

    // Always keep comments and directives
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

    // Track define([...]) array — preserve verbatim (most important for scope)
    if (!inDefineArray && trimmed.startsWith('define([')) {
      inDefineArray = true;
      bracketDepth  = (line.match(/\[/g) || []).length - (line.match(/\]/g) || []).length;
      result.push(line);
      continue;
    }

    if (inDefineArray) {
      bracketDepth += (line.match(/\[/g) || []).length - (line.match(/\]/g) || []).length;
      result.push(line);
      if (bracketDepth <= 0) inDefineArray = false;
      continue;
    }

    // Outside define array: keep signatures, skip bodies
    const isFuncSig =
      !!line.match(/^\s*[\w$]+\s*:\s*function\s*\(/) ||
      !!line.match(/^\s*function\s+[\w$]+\s*\(/) ||
      !!line.match(/^\s*return\s+declare\s*\(/) ||
      !!line.match(/^\s*\}\s*\)\s*;?\s*$/) ||
      !!line.match(/^\s*\)\s*;\s*$/) ||
      !!line.match(/^\s*\}\s*$/) ||
      trimmed === '})' || trimmed === '});' || trimmed === ');';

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

    if (braceDepth <= 1) result.push(line);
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

  const tableRe = /\|\s*`([^`]+\.(js|html))`\s*\|/g;
  let m;
  while ((m = tableRe.exec(searchText)) !== null) {
    files.add(m[1].replace(/^source-dojo\//, '').trim());
  }

  const boldRe = /\*\*`([^`]+\.(js|html))`\*\*/g;
  while ((m = boldRe.exec(searchText)) !== null) {
    files.add(m[1].replace(/^source-dojo\//, '').trim());
  }

  const bulletRe = /(?:^\d+\.\s+|^[-*]\s+)\**`?((?:source-dojo\/)?(?:js\/[^\s`*]+\.js|index\.html))`?\**/gm;
  while ((m = bulletRe.exec(searchText)) !== null) {
    files.add(m[1].replace(/^source-dojo\//, '').trim());
  }

  return [...files].filter(f => f.length > 0);
}

// ---------------------------------------------------------------------------
// Pass 1 — Scope analysis
// ---------------------------------------------------------------------------

const SCOPE_SYSTEM_PROMPT = `You are a senior software architect producing the scope analysis section
of a Layer 4 change specification for a Dojo 1.x JavaScript codebase.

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
| \`source-dojo/path/to/file.js\` | Why this file needs to change |

### Unaffected files
For each unaffected file:
| File | Reason |
|---|---|
| \`source-dojo/path/to/file.js\` | Confirmed not affected |

## Layer 1 delta (behaviour changes)
One sentence: "No behaviour change." or brief description.

## Layer 2 delta (architecture changes)
One sentence: "No architectural decisions change." or brief description.

Be precise. The affected files list drives per-file detail generation.
Include only files that genuinely need to change.`;

async function runPass1(changeRequest, inputPath) {
  console.log('\n--- Pass 1: Scope Analysis ---');

  const inventory = buildInventory();
  const layer2    = readLayer('LAYER2_ARCHITECTURE.md');
  const layer3    = readLayer('LAYER3_IMPLEMENTATION.md');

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

  console.log(`  Sending to Claude API...`);
  const scope = await callClaude(SCOPE_SYSTEM_PROMPT, prompt, 4096);
  const outPath = scopePath(inputPath);
  writeFile(outPath, scope);

  return { scope, outPath };
}

// ---------------------------------------------------------------------------
// Pass 2 — Per-file detail
// ---------------------------------------------------------------------------

const DETAIL_SYSTEM_PROMPT = `You are a senior software architect producing the implementation detail
for a single file in a Layer 4 change specification for a Dojo 1.x codebase.

You will be given:
1. The scope analysis (which files are affected and why)
2. Documentation layers (Layer 2 and Layer 3)
3. ONE source file — the Dojo file to be modified

Your task: Produce a precise, complete change specification for this ONE file only.
This is a Dojo 1.x refactoring — modify the existing file, do not rewrite it
in a different framework or language.

Output this exact structure:

# Layer 4 Detail: [filename]

## Changes required

For each change in this file:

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
What must not change in this file.

## Verification
How to confirm this file was changed correctly.

Be precise and complete. Show the COMPLETE before/after for each change.
This document is the sole input to the automated implementation step.`;

async function runPass2(scope, inputPath, affectedFiles) {
  console.log('\n--- Pass 2: Per-File Detail ---');
  console.log(`  Generating detail specs for ${affectedFiles.length} file(s)...`);

  const layer2 = readLayer('LAYER2_ARCHITECTURE.md');
  const layer3 = readLayer('LAYER3_IMPLEMENTATION.md');
  const detailPaths = [];

  for (const relFilePath of affectedFiles) {
    const absFilePath = path.join(ROOT, 'source-dojo', relFilePath);

    if (!fs.existsSync(absFilePath)) {
      console.warn(`  ⚠ File not found: source-dojo/${relFilePath} — skipping`);
      continue;
    }

    console.log(`\n  Processing: ${relFilePath}`);

    const fileContent = fs.readFileSync(absFilePath, 'utf-8');
    const ext         = path.extname(relFilePath).slice(1) || 'js';

    const prompt = [
      {
        type: 'text',
        text: [
          `# Layer 2: Framework-Agnostic Architecture\n\n${layer2}\n\n---\n\n`,
          `# Layer 3: Framework-Specific Implementation\n\n${layer3}\n\n---\n\n`,
          `# Scope Analysis (approved)\n\n${scope}`,
        ].join(''),
        cache_control: { type: 'ephemeral' },
      },
      {
        type: 'text',
        text: [
          `\n\n---\n\n# File to specify: source-dojo/${relFilePath}\n\n`,
          `\`\`\`${ext}\n${fileContent}\n\`\`\`\n\n`,
          `Produce the complete change detail for this file only.\n`,
        ].join(''),
      },
    ];

    console.log(`    Prompt size: ~${Math.round(JSON.stringify(prompt).length / 1024)}KB`);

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
    console.error('  node --env-file=.env generate-layer4.js ../change-requests/phase1a.md --scope-only');
    console.error('  node --env-file=.env generate-layer4.js ../change-requests/phase1a.md --detail-only');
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

  if (!API_KEY) { console.error('Error: ANTHROPIC_API_KEY not set.'); process.exit(1); }

  const { request } = parseChangeRequest(inputPath);
  console.log(`Request: "${request.slice(0, 80)}${request.length > 80 ? '...' : ''}"\n`);

  let scope, outScopePath;

  if (!detailOnly) {
    ({ scope, outPath: outScopePath } = await runPass1(request, inputPath));
    console.log('\n=== Pass 1 complete ===');
    console.log(`\nScope: ${path.relative(ROOT, outScopePath)}`);

    if (scopeOnly) {
      console.log('\n⚠  REVIEW REQUIRED before running Pass 2.');
      console.log('\nWhen satisfied, run Pass 2:');
      console.log(`  node --env-file=.env generate-layer4.js ../change-requests/${path.basename(inputPath)} --detail-only\n`);
      return;
    }
    console.log('\nProceeding to Pass 2...\n');
  } else {
    outScopePath = scopePath(inputPath);
    if (!fs.existsSync(outScopePath)) {
      console.error(`Error: scope file not found: ${outScopePath}`);
      console.error('Run Pass 1 first with --scope-only');
      process.exit(1);
    }
    scope = fs.readFileSync(outScopePath, 'utf-8');
    console.log(`  Loaded scope from: ${path.relative(ROOT, outScopePath)}`);
  }

  const affectedFiles = parseAffectedFilesFromScope(scope);
  if (affectedFiles.length === 0) {
    console.error('⚠ Could not parse affected files from scope document.');
    process.exit(1);
  }

  console.log(`Affected files: ${affectedFiles.join(', ')}\n`);
  const detailFiles = await runPass2(scope, inputPath, affectedFiles);

  console.log('\n=== Generation complete ===');
  console.log('\nGenerated files:');
  console.log(`  Scope:  ${path.relative(ROOT, outScopePath)}`);
  detailFiles.forEach(f => console.log(`  Detail: ${path.relative(ROOT, f)}`));
  console.log('\n⚠  HUMAN REVIEW REQUIRED before applying.');
  console.log('\nWhen satisfied, apply with:');
  console.log(`  node --env-file=.env apply-layer4.js <branch-name> ../ai-specifications/LAYER4_${baseName(inputPath)}_scope.md\n`);
}

main().catch(err => {
  console.error('\nFatal error:', err.message);
  process.exit(1);
});
