#!/usr/bin/env node
/**
 * apply-layer4.js — Step 2: Apply a Layer 4 change specification
 *
 * Reads the Layer 4 scope + per-file detail specs (produced by generate-layer4.js
 * and reviewed by a human) and applies the specified changes to the source.
 *
 * Works in two modes:
 *
 * Mode A — with scope + detail files (two-pass pipeline, recommended):
 *   Reads LAYER4_<name>_scope.md to find affected files.
 *   Reads LAYER4_<name>_detail_<file>.md for each file's exact changes.
 *   One API call per file using the detail spec as instruction.
 *
 * Mode B — with single monolithic spec (legacy, Phase 1a/1b):
 *   Reads a single LAYER4_<name>.md spec file.
 *   Parses affected files from the spec's "### Affected files" section.
 *   One API call per file using the full spec as instruction.
 *
 * Usage:
 *   # Mode A (two-pass, recommended)
 *   node --env-file=.env apply-layer4.js phase1c-replace-dojo-lang extracted-docs/LAYER4_phase1c-replace-dojo-lang_scope.md
 *
 *   # Mode B (single spec, legacy)
 *   node --env-file=.env apply-layer4.js phase1a-replace-dojo-when extracted-docs/LAYER4_phase1a-replace-dojo-when.md
 *
 * Token strategy:
 *   Each API call: detail spec (or full spec) + Layer 2/3 + ONE file.
 *   A 30k codebase with 15 affected files = 15 small API calls.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.resolve(__dirname, '..');

const API_KEY   = process.env.ANTHROPIC_API_KEY;
const MODEL     = 'claude-sonnet-4-6';

// Source files — the working codebase
const SOURCE_ROOT = path.join(ROOT, 'source-dojo');

// ---------------------------------------------------------------------------
// Parse affected files from Layer 4 spec
//
// Only scans the "### Affected files" section — stops at the next ###
// heading. This prevents picking up file paths from code blocks in the
// Layer 3 delta section or elsewhere in the spec.
// ---------------------------------------------------------------------------

function parseAffectedFiles(spec) {
  const files = new Set();

  // Extract only the "### Affected files" section
  const sectionMatch = spec.match(
    /###\s+Affected files\s*\n([\s\S]*?)(?=\n###|\n##\s|$)/i
  );

  if (!sectionMatch) {
    console.warn('  ⚠ Could not find "### Affected files" section in spec.');
    console.warn('    Falling back to full-spec scan (may include false positives).');
  }

  const searchText = sectionMatch ? sectionMatch[1] : spec;

  // Match table rows: | `path/to/file.js` | reason |
  const tableRe = /\|\s*`([^`]+\.(js|html))`\s*\|/g;
  let m;
  while ((m = tableRe.exec(searchText)) !== null) {
    files.add(normaliseFilePath(m[1]));
  }

  // Match bold paths: **`path/to/file.js`**
  const boldRe = /\*\*`([^`]+\.(js|html))`\*\*/g;
  while ((m = boldRe.exec(searchText)) !== null) {
    files.add(normaliseFilePath(m[1]));
  }

  // Match plain backtick paths on their own line or after a bullet
  const backtickRe = /(?:^|\*\s+)`((?:source-dojo\/)?(?:js\/[^\s`]+\.js|index\.html))`/gm;
  while ((m = backtickRe.exec(searchText)) !== null) {
    files.add(normaliseFilePath(m[1]));
  }

  return [...files].filter(f => f.length > 0);
}

function normaliseFilePath(p) {
  return p.replace(/^source-dojo\//, '').trim();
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
    console.warn(`  ⚠ Response hit max_tokens limit — output may be truncated.`);
  }

  return data.content[0].text;
}

function extractSingleFile(text) {
  const lines      = text.split('\n');
  const fenceRe    = /^```(\w*)$/;
  const jsFileRe   = /^\/\/\s*filename:\s*(.+)$/;
  const htmlFileRe = /^<!--\s*filename:\s*(.+?)\s*-->$/;

  let inBlock   = false;
  let filename  = null;
  let codeLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line       = lines[i];
    const fenceMatch = fenceRe.exec(line);

    if (!inBlock) {
      if (fenceMatch) {
        let j = i + 1;
        while (j < lines.length && /^```(\w*)$/.test(lines[j])) { j++; }
        if (j < lines.length) {
          const nextLine  = lines[j];
          const jsMatch   = jsFileRe.exec(nextLine);
          const htmlMatch = htmlFileRe.exec(nextLine);
          if (jsMatch || htmlMatch) {
            filename  = (jsMatch || htmlMatch)[1].trim();
            codeLines = [];
            inBlock   = true;
            i = j;
          }
        }
      }
    } else {
      if (fenceMatch !== null && fenceMatch[1] === '') {
        return { filename, code: codeLines.join('\n') };
      } else {
        codeLines.push(line);
      }
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a senior JavaScript developer applying a pre-approved Layer 4
change specification to a single file in a codebase.

You will be given:
1. A Layer 4 change specification (already reviewed and approved by a human)
2. Documentation layers for context (Layer 2 and Layer 3)
3. ONE source file to modify

Your task: Apply ONLY the changes from the Layer 4 specification that relate
to this specific file. Nothing more, nothing less.

OUTPUT FORMAT:
Output the complete modified file in a single code block with a filename
comment as the very first line:

\`\`\`js
// filename: js/todo/widgets/Todo.js
...complete modified file contents...
\`\`\`

Output the COMPLETE file — not just the changed sections.
Do NOT add comments explaining what changed.
Do NOT output anything outside the code block.`;

// ---------------------------------------------------------------------------
// Build per-file prompt
// ---------------------------------------------------------------------------

function buildFilePrompt(layer4Spec, layer2Doc, layer3Doc, filePath, fileContent) {
  const ext             = path.extname(filePath).slice(1) || 'js';
  const filenameComment = ext === 'html'
    ? `<!-- filename: ${filePath} -->`
    : `// filename: ${filePath}`;

  return [
    '# Layer 4 Change Specification (approved)\n\n',
    layer4Spec,
    '\n\n---\n\n',
    '# Layer 2: Framework-Agnostic Architecture (context)\n\n',
    layer2Doc,
    '\n\n---\n\n',
    '# Layer 3: Framework-Specific Implementation (context)\n\n',
    layer3Doc,
    '\n\n---\n\n',
    `# File to modify: ${filePath}\n\n`,
    `Apply the Layer 4 changes that relate to this file.\n\n`,
    `\`\`\`${ext}\n`,
    `${filenameComment}\n`,
    fileContent,
    '\n```\n',
  ].join('');
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const branchName = process.argv[2];
  const specArg    = process.argv[3];

  if (!branchName || !specArg) {
    console.error('Usage: node --env-file=.env apply-layer4.js <branch-name> <spec-file>');
    console.error('');
    console.error('Examples:');
    console.error('  # Two-pass (recommended):');
    console.error('  node --env-file=.env apply-layer4.js phase1c extracted-docs/LAYER4_phase1c_scope.md');
    console.error('  # Single spec (legacy):');
    console.error('  node --env-file=.env apply-layer4.js phase1a extracted-docs/LAYER4_phase1a.md');
    process.exit(1);
  }

  const specPath = path.resolve(specArg);

  if (!fs.existsSync(specPath)) {
    console.error(`Error: spec file not found: ${specPath}`);
    console.error('Run generate-layer4.js first.');
    process.exit(1);
  }

  // Detect mode: two-pass (scope file) or legacy (single spec)
  const specBasename  = path.basename(specPath);
  const isTwoPass     = specBasename.includes('_scope.');
  const specDir       = path.dirname(specPath);
  const specStem      = specBasename.replace('_scope.md', '').replace('.md', '');

  console.log(`\n=== Apply Layer 4 Change Specification ===`);
  console.log(`Branch: ${branchName}`);
  console.log(`Spec:   ${path.relative(ROOT, specPath)}`);
  console.log(`Mode:   ${isTwoPass ? 'two-pass (scope + detail files)' : 'single spec (legacy)'}\n`);

  if (!API_KEY) {
    console.error('Error: ANTHROPIC_API_KEY not set.');
    process.exit(1);
  }

  const layer4Spec = fs.readFileSync(specPath, 'utf-8');

  // For two-pass mode, build a map of relFilePath → detail spec content
  const detailSpecMap = {};
  if (isTwoPass) {
    const detailPattern = new RegExp(`^LAYER4_${specStem}_detail_(.+)\.md$`);
    const extractedDir  = path.join(ROOT, 'extracted-docs');
    const files         = fs.readdirSync(extractedDir);
    for (const f of files) {
      const m = detailPattern.exec(f);
      if (m) {
        // Convert safe filename back to relative path
        // e.g. js-todo-widgets-Todo-js → js/todo/widgets/Todo.js
        const safeFile = m[1];
        const relPath  = safeFile
          .replace(/-js$/, '.js')
          .replace(/-html$/, '.html')
          .replace(/-/g, '/');
        detailSpecMap[relPath] = fs.readFileSync(path.join(extractedDir, f), 'utf-8');
        console.log(`  Loaded detail spec: ${f} → ${relPath}`);
      }
    }
    if (Object.keys(detailSpecMap).length === 0) {
      console.warn('  ⚠ No detail spec files found. Falling back to scope spec for all files.');
    }
    console.log('');
  }

  // Load documentation layers
  const layer2Doc = fs.existsSync(path.join(ROOT, 'extracted-docs', 'LAYER2_ARCHITECTURE.md'))
    ? fs.readFileSync(path.join(ROOT, 'extracted-docs', 'LAYER2_ARCHITECTURE.md'), 'utf-8')
    : '';
  const layer3Doc = fs.existsSync(path.join(ROOT, 'extracted-docs', 'LAYER3_IMPLEMENTATION.md'))
    ? fs.readFileSync(path.join(ROOT, 'extracted-docs', 'LAYER3_IMPLEMENTATION.md'), 'utf-8')
    : '';

  // Parse affected files
  const affectedFiles = parseAffectedFiles(layer4Spec);

  if (affectedFiles.length === 0) {
    console.error('⚠ Could not parse affected files from spec.');
    console.error('  Ensure the spec has an "Affected files" section with file paths.');
    process.exit(1);
  }

  console.log(`Affected files parsed from spec (${affectedFiles.length}):`);
  affectedFiles.forEach(f => console.log(`  - ${f}`));
  console.log('');

  // Raw responses directory for this run
  const rawDir = path.join(ROOT, 'pipeline', 'raw-responses', branchName);
  ensureDir(rawDir);

  let successCount = 0;
  let failCount    = 0;

  for (const relFilePath of affectedFiles) {
    const absFilePath = path.join(SOURCE_ROOT, relFilePath);

    if (!fs.existsSync(absFilePath)) {
      console.warn(`  ⚠ File not found: source-dojo/${relFilePath} — skipping`);
      failCount++;
      continue;
    }

    console.log(`Processing: ${relFilePath}`);

    const fileContent  = fs.readFileSync(absFilePath, 'utf-8');
    // Use per-file detail spec if available (two-pass mode), else full spec
    const specForFile  = detailSpecMap[relFilePath] || layer4Spec;
    const prompt       = buildFilePrompt(
      specForFile, layer2Doc, layer3Doc, relFilePath, fileContent
    );

    console.log(`  Prompt size: ${(prompt.length / 1024).toFixed(1)} KB`);

    const raw = await callClaude(SYSTEM_PROMPT, prompt);

    // Save raw response
    const safeFilename = relFilePath.replace(/\//g, '__');
    fs.writeFileSync(path.join(rawDir, `${safeFilename}.md`), raw, 'utf-8');

    // Extract and write modified file
    const result = extractSingleFile(raw);

    if (!result) {
      console.warn(`  ⚠ Could not extract code block — check raw-responses/${branchName}/${safeFilename}.md`);
      failCount++;
      continue;
    }

    writeFile(absFilePath, result.code);
    successCount++;
  }

  console.log(`\n=== Implementation complete ===`);
  console.log(`  ✓ ${successCount} file(s) modified`);
  if (failCount > 0) {
    console.warn(`  ⚠ ${failCount} file(s) failed — check pipeline/raw-responses/${branchName}/`);
  }

  console.log('\nNext steps:');
  console.log('  1. Review changes:  git diff source-dojo/');
  console.log('  2. Build:           cd source-dojo && ./node_modules/util/buildscripts/build.sh --profile ./profiles/todomvc.profile.js --release');
  console.log('  3. Serve:           npx serve . --listen 3000');
  console.log('  4. Test:            cd ../tests && npm test');
  console.log('  5. If passing:      git add -A && git commit');
  console.log(`  6. Merge:           git checkout main && git merge --no-ff ${branchName}\n`);
}

main().catch(err => {
  console.error('\nFatal error:', err.message);
  process.exit(1);
});
