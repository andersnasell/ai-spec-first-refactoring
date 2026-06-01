#!/usr/bin/env node
/**
 * apply-layer4.js — Apply a Layer 4 change specification to source-dojo/
 *
 * Reads the scope file and matching per-file detail specs, then applies
 * each change to the corresponding file in source-dojo/ — one API call
 * per file, with Layer 2/3 docs cached across calls.
 *
 * Usage:
 *   node --env-file=.env apply-layer4.js <branch-name> <scope-file>
 *
 * Example:
 *   node --env-file=.env apply-layer4.js phase1a-replace-dojo-when \
 *     ../ai-specifications/LAYER4_phase1a-replace-dojo-when_scope.md
 *
 * The scope file is used to find the matching detail files automatically.
 * Detail files must be in ai-specifications/ with the naming convention:
 *   LAYER4_<name>_detail_<safe-path>.md
 * where <safe-path> uses __ as separator (e.g. js__todo__widgets__Todo__js).
 *
 * Raw API responses are saved to pipeline/raw-responses/<branch>/ for debugging.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.resolve(__dirname, '..');

const API_KEY   = process.env.ANTHROPIC_API_KEY;
const MODEL     = 'claude-sonnet-4-6';
const SOURCE_ROOT = path.join(ROOT, 'source-dojo');

// ---------------------------------------------------------------------------
// Parse affected files from scope document
// Only scans the "### Affected files" section
// ---------------------------------------------------------------------------

function parseAffectedFiles(spec) {
  const files = new Set();

  const sectionMatch = spec.match(
    /###\s+Affected files\s*\n([\s\S]*?)(?=\n###|\n##\s|$)/i
  );

  if (!sectionMatch) {
    console.warn('  ⚠ Could not find "### Affected files" section in scope.');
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
    if (cacheInfo.length) console.log(`  ⚡ ${cacheInfo.join(', ')} tokens`);
  }

  return data.content[0].text;
}

// ---------------------------------------------------------------------------
// Extract file from model response
// Looks for a code block with a filename comment as the first line
// ---------------------------------------------------------------------------

function extractSingleFile(text) {
  const lines   = text.split('\n');
  const fenceRe = /^```(\w*)$/;
  const fileRe  = /^\/\/\s*filename:\s*(.+)$/;

  let inBlock   = false;
  let filename  = null;
  let codeLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line  = lines[i];
    const fence = fenceRe.exec(line);

    if (!inBlock) {
      if (fence) {
        let j = i + 1;
        while (j < lines.length && /^```(\w*)$/.test(lines[j])) j++;
        if (j < lines.length) {
          const match = fileRe.exec(lines[j]);
          if (match) {
            filename  = match[1].trim();
            codeLines = [];
            inBlock   = true;
            i = j;
          }
        }
      }
    } else {
      if (fence !== null && fence[1] === '') {
        return { filename, code: codeLines.join('\n') };
      } else {
        codeLines.push(line);
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// System prompt — modify existing Dojo files only
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a senior JavaScript developer applying a pre-approved Layer 4
change specification to a single existing file in a Dojo 1.x codebase.

You will be given:
1. A Layer 4 detail specification for this file (reviewed and approved)
2. Documentation layers (Layer 2 and Layer 3) for context
3. The current source file to modify

Your task: Apply ONLY the changes described in the Layer 4 specification.
Do not refactor beyond what is specified. Do not rewrite the file in a
different framework. Do not add new features or change the architecture.

OUTPUT FORMAT:
Output the complete modified file in a single code block with a filename
comment as the very first line inside the block:

\`\`\`js
// filename: Todo.js
...complete modified file contents...
\`\`\`

Output the COMPLETE file — not just the changed sections.
Do NOT add comments explaining what changed.
Do NOT output anything outside the code block.`;

// ---------------------------------------------------------------------------
// Build per-file prompt
// ---------------------------------------------------------------------------

function buildFilePrompt(detailSpec, layer2Doc, layer3Doc, filePath, fileContent) {
  const ext = path.extname(filePath).slice(1) || 'js';

  return [
    {
      type: 'text',
      text: [
        '# Layer 2: Framework-Agnostic Architecture\n\n',
        layer2Doc,
        '\n\n---\n\n',
        '# Layer 3: Framework-Specific Implementation\n\n',
        layer3Doc,
      ].join(''),
      cache_control: { type: 'ephemeral' },
    },
    {
      type: 'text',
      text: [
        '# Layer 4 Detail Specification (approved)\n\n',
        detailSpec,
        '\n\n---\n\n',
        `# File to modify: source-dojo/${filePath}\n\n`,
        `Apply ONLY the changes from the Layer 4 specification above.\n\n`,
        `\`\`\`${ext}\n`,
        `// filename: ${path.basename(filePath)}\n`,
        fileContent,
        '\n```\n',
      ].join(''),
    },
  ];
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const branchName = process.argv[2];
  const specArg    = process.argv[3];

  if (!branchName || !specArg) {
    console.error('Usage: node --env-file=.env apply-layer4.js <branch-name> <scope-file>');
    console.error('');
    console.error('Example:');
    console.error('  node --env-file=.env apply-layer4.js phase1a-replace-dojo-when \\');
    console.error('    ../ai-specifications/LAYER4_phase1a-replace-dojo-when_scope.md');
    process.exit(1);
  }

  const specPath = path.resolve(specArg);
  if (!fs.existsSync(specPath)) {
    console.error(`Error: scope file not found: ${specPath}`);
    process.exit(1);
  }

  console.log(`\n=== Apply Layer 4 Change Specification ===`);
  console.log(`Branch: ${branchName}`);
  console.log(`Scope:  ${path.relative(ROOT, specPath)}\n`);

  if (!API_KEY) { console.error('Error: ANTHROPIC_API_KEY not set.'); process.exit(1); }

  const scopeDoc  = fs.readFileSync(specPath, 'utf-8');
  const specStem  = path.basename(specPath).replace('_scope.md', '').replace(/^LAYER4_/, '');

  // Load Layer 2 and 3 docs
  const layer2Doc = readLayer('LAYER2_ARCHITECTURE.md');
  const layer3Doc = readLayer('LAYER3_IMPLEMENTATION.md');

  // Find matching detail spec files
  const specsDir      = path.join(ROOT, 'ai-specifications');
  const detailPattern = new RegExp(`^LAYER4_${specStem}_detail_(.+)\\.md$`);
  const detailSpecMap = {};

  for (const f of fs.readdirSync(specsDir)) {
    const m = detailPattern.exec(f);
    if (m) {
      const safeFile = m[1];
      const relPath  = safeFile
        .replace(/__js$/, '.js')
        .replace(/__html$/, '.html')
        .replace(/__/g, '/');
      detailSpecMap[relPath] = fs.readFileSync(path.join(specsDir, f), 'utf-8');
      console.log(`  Loaded detail spec: ${f} → ${relPath}`);
    }
  }

  if (Object.keys(detailSpecMap).length === 0) {
    console.error('⚠ No detail spec files found. Run generate-layer4.js --detail-only first.');
    process.exit(1);
  }

  // Parse affected files from scope
  const affectedFiles = parseAffectedFiles(scopeDoc);
  if (affectedFiles.length === 0) {
    console.error('⚠ Could not parse affected files from scope document.');
    process.exit(1);
  }

  console.log(`\nAffected files (${affectedFiles.length}): ${affectedFiles.join(', ')}\n`);

  // Raw responses directory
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

    const detailSpec = detailSpecMap[relFilePath];
    if (!detailSpec) {
      console.warn(`  ⚠ No detail spec for ${relFilePath} — skipping`);
      failCount++;
      continue;
    }

    console.log(`Processing: ${relFilePath}`);

    const fileContent = fs.readFileSync(absFilePath, 'utf-8');
    const prompt      = buildFilePrompt(detailSpec, layer2Doc, layer3Doc, relFilePath, fileContent);
    const raw         = await callClaude(SYSTEM_PROMPT, prompt);

    // Save raw response for debugging
    const safeFile = relFilePath.replace(/\//g, '__');
    fs.writeFileSync(path.join(rawDir, `${safeFile}.md`), raw, 'utf-8');

    const result = extractSingleFile(raw);
    if (!result) {
      console.warn(`  ⚠ Could not extract code — check raw-responses/${branchName}/${safeFile}.md`);
      failCount++;
      continue;
    }

    writeFile(absFilePath, result.code);
    successCount++;
  }

  console.log(`\n=== Apply complete ===`);
  console.log(`  ✓ ${successCount} file(s) modified`);
  if (failCount > 0) console.warn(`  ⚠ ${failCount} file(s) failed`);

  console.log('\nNext steps:');
  console.log('  1. Review:  git diff source-dojo/');
  console.log('  2. Test:    ./pipeline/test.sh');
  console.log(`  3. Commit:  git add source-dojo/ && git commit`);
  console.log(`  4. Merge:   git checkout main && git merge --no-ff ${branchName}\n`);
}

function readLayer(filename) {
  const p = path.join(ROOT, 'ai-specifications', filename);
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : '';
}

main().catch(err => {
  console.error('\nFatal error:', err.message);
  process.exit(1);
});
