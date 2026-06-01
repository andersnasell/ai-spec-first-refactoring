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
 *   # Mode A (two-pass, recommended) — modify existing source-dojo files
 *   node --env-file=.env apply-layer4.js phase1c ../ai-specifications/LAYER4_phase1c_scope.md
 *
 *   # Mode A with --target — generate new files in a different directory
 *   node --env-file=.env apply-layer4.js phase4b ../ai-specifications/LAYER4_phase4b_scope.md \
 *     --target svelte-app/src
 *
 *   # Mode B (single spec, legacy)
 *   node --env-file=.env apply-layer4.js phase1a ../ai-specifications/LAYER4_phase1a.md
 *
 * --target flag:
 *   When provided, output files are written to <target>/<filename> instead
 *   of modifying source-dojo/ in place. The reference file (for context) is
 *   still read from source-dojo/ if it exists there. If the file does not
 *   exist in source-dojo/ (i.e. it is a new Svelte component), the model
 *   generates it from scratch using the detail spec alone.
 *
 *   The affected file path in the spec may include a directory prefix
 *   (e.g. "svelte-app/src/Todo.svelte") — the script strips everything
 *   up to and including the target directory and writes just the filename
 *   relative to the target root.
 *
 * Token strategy:
 *   Each API call: detail spec (or full spec) + Layer 2/3 + ONE file.
 *   A 30k codebase with 15 affected files = 15 small API calls.
 *
 * Prompt caching:
 *   Layer 2 and Layer 3 docs are marked for caching — they are identical
 *   across all file calls in a single run. Cache hits cost ~10% of normal
 *   input token price. The 5-minute cache window covers back-to-back calls.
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
  const tableRe = /\|\s*`([^`]+\.(js|html|svelte))`\s*\|/g;
  let m;
  while ((m = tableRe.exec(searchText)) !== null) {
    files.add(normaliseFilePath(m[1]));
  }

  // Match bold paths: **`path/to/file.js`**
  const boldRe = /\*\*`([^`]+\.(js|html|svelte))`\*\*/g;
  while ((m = boldRe.exec(searchText)) !== null) {
    files.add(normaliseFilePath(m[1]));
  }

  // Match plain backtick paths on their own line or after a bullet
  const backtickRe = /(?:^|\*\s+)`((?:source-dojo\/|svelte-app\/)?(?:[^\s`]+\.(js|html|svelte)))`/gm;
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

  // userContent may be a string (legacy) or an array of content blocks
  // with cache_control (prompt caching). Both formats are supported.
  const messageContent = typeof userContent === 'string'
    ? userContent
    : userContent;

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
      messages: [{ role: 'user', content: messageContent }],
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

  // Log cache usage if available
  if (data.usage) {
    const u = data.usage;
    const cacheInfo = [];
    if (u.cache_creation_input_tokens) cacheInfo.push(`cache write: ${u.cache_creation_input_tokens}`);
    if (u.cache_read_input_tokens)     cacheInfo.push(`cache hit: ${u.cache_read_input_tokens}`);
    if (cacheInfo.length) console.log(`  ⚡ ${cacheInfo.join(', ')} tokens`);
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
        // Look ahead for filename comment on the next non-fence line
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
      // End block on closing fence (``` with no language)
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

const SYSTEM_PROMPT_MODIFY = `You are a senior JavaScript developer applying a pre-approved Layer 4
change specification to a single existing file in a codebase.

You will be given:
1. A Layer 4 change specification (already reviewed and approved by a human)
2. Documentation layers for context (Layer 2 and Layer 3)
3. The current source file to modify

Your task: Apply ONLY the changes from the Layer 4 specification that relate
to this specific file. Nothing more, nothing less. Do NOT rewrite the file
in a different framework or language. Do NOT generate new features.

OUTPUT FORMAT:
Output the complete modified file in a single code block with a filename
comment as the very first line:

\`\`\`js
// filename: Todo.js
...complete modified file contents...
\`\`\`

Output the COMPLETE file — not just the changed sections.
Do NOT add comments explaining what changed.
Do NOT output anything outside the code block.`;

const SYSTEM_PROMPT_GENERATE = `You are a senior JavaScript developer generating a new file based on
a pre-approved Layer 4 specification and a reference implementation
in another framework.

You will be given:
1. A Layer 4 change specification (already reviewed and approved by a human)
2. Documentation layers for context (Layer 2 and Layer 3)
3. A reference implementation to translate (in the source framework)

Your task: Generate the new file as specified in the Layer 4 spec,
translating the reference implementation into the target framework.

OUTPUT FORMAT:
Output the complete file in a single code block with a filename
comment as the very first line:

\`\`\`svelte
<!-- filename: Todo.svelte -->
...complete file contents...
\`\`\`

Output the COMPLETE file.
Do NOT add comments explaining what changed.
Do NOT output anything outside the code block.`;

// ---------------------------------------------------------------------------
// Build per-file prompt
// ---------------------------------------------------------------------------

function buildFilePrompt(layer4Spec, layer2Doc, layer3Doc, filePath, fileContent, isNewFile = false) {
  const ext             = path.extname(filePath).slice(1) || 'js';
  const filenameComment = ext === 'html' || ext === 'svelte'
    ? `<!-- filename: ${path.basename(filePath)} -->`
    : `// filename: ${path.basename(filePath)}`;

  const fileSection = isNewFile
    ? `# File to generate: ${filePath}\n\nThis is a NEW file. Generate it from scratch using the Layer 4 specification.\n`
    : [
        `# Reference implementation: ${filePath}\n\n`,
        `Use this as the reference for behaviour. Generate the Svelte equivalent.\n\n`,
        `\`\`\`${ext === 'svelte' ? 'js' : ext}\n`,
        `${filenameComment}\n`,
        fileContent,
        '\n```\n',
      ].join('');

  // Use content blocks with cache_control for prompt caching.
  // Layer 2 and Layer 3 are stable across all file calls in a run —
  // marking them for caching saves ~10x on repeated input token cost.
  // The file-specific content (spec + source file) is never cached.
  return [
    {
      type: 'text',
      text: [
        '# Layer 2: Framework-Agnostic Architecture (context)\n\n',
        layer2Doc,
        '\n\n---\n\n',
        '# Layer 3: Framework-Specific Implementation (context)\n\n',
        layer3Doc,
      ].join(''),
      cache_control: { type: 'ephemeral' },
    },
    {
      type: 'text',
      text: [
        '# Layer 4 Change Specification (approved)\n\n',
        layer4Spec,
        '\n\n---\n\n',
        fileSection,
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

  // Parse --target flag from remaining args
  const targetArgIdx = process.argv.indexOf('--target');
  const targetArg    = targetArgIdx !== -1 ? process.argv[targetArgIdx + 1] : null;
  const TARGET_ROOT  = targetArg ? path.resolve(ROOT, targetArg) : null;

  if (!branchName || !specArg) {
    console.error('Usage: node --env-file=.env apply-layer4.js <branch-name> <spec-file> [--target <dir>]');
    console.error('');
    console.error('Examples:');
    console.error('  # Modify source-dojo files in place (Phase 1-3):');
    console.error('  node --env-file=.env apply-layer4.js phase1c ../ai-specifications/LAYER4_phase1c_scope.md');
    console.error('  # Generate new files in svelte-app (Phase 4+):');
    console.error('  node --env-file=.env apply-layer4.js phase4b ../ai-specifications/LAYER4_phase4b_scope.md --target svelte-app/src');
    console.error('  # Single spec (legacy):');
    console.error('  node --env-file=.env apply-layer4.js phase1a ../ai-specifications/LAYER4_phase1a.md');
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
  console.log(`Mode:   ${isTwoPass ? 'two-pass (scope + detail files)' : 'single spec (legacy)'}`);
  if (TARGET_ROOT) {
    console.log(`Target: ${path.relative(ROOT, TARGET_ROOT)} (new files generated here)`);
  } else {
    console.log(`Target: source-dojo/ (modify in place)`);
  }
  console.log('');

  if (!API_KEY) {
    console.error('Error: ANTHROPIC_API_KEY not set.');
    process.exit(1);
  }

  const layer4Spec = fs.readFileSync(specPath, 'utf-8');

  // For two-pass mode, build a map of relFilePath → detail spec content
  const detailSpecMap = {};
  if (isTwoPass) {
    const detailPattern = new RegExp(`^LAYER4_${specStem}_detail_(.+)\.md$`);
    const extractedDir  = path.join(ROOT, 'ai-specifications');
    const files         = fs.readdirSync(extractedDir);
    for (const f of files) {
      const m = detailPattern.exec(f);
      if (m) {
        // Convert safe filename back to relative path.
        // Encoding: / → __, . → __ (e.g. svelte-app__src__Todo__svelte → svelte-app/src/Todo.svelte)
        const safeFile = m[1];
        const relPath  = safeFile
          .replace(/__svelte$/, '.svelte')
          .replace(/__js$/, '.js')
          .replace(/__html$/, '.html')
          .replace(/__/g, '/');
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
  const layer2Doc = fs.existsSync(path.join(ROOT, 'ai-specifications', 'LAYER2_ARCHITECTURE.md'))
    ? fs.readFileSync(path.join(ROOT, 'ai-specifications', 'LAYER2_ARCHITECTURE.md'), 'utf-8')
    : '';
  const layer3Doc = fs.existsSync(path.join(ROOT, 'ai-specifications', 'LAYER3_IMPLEMENTATION.md'))
    ? fs.readFileSync(path.join(ROOT, 'ai-specifications', 'LAYER3_IMPLEMENTATION.md'), 'utf-8')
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
    // ---------------------------------------------------------------------------
    // Resolve paths:
    //   sourceFilePath — where to read the reference implementation from
    //   outputFilePath — where to write the result
    //
    // With --target:
    //   Strip any leading directory prefix from the spec path to get the
    //   bare filename, then write to TARGET_ROOT/<bare-path>.
    //   Read reference from source-dojo/ if it exists (same-named Dojo file),
    //   otherwise the file is new and generated from spec alone.
    //
    // Without --target:
    //   Read and write source-dojo/ in place (Phase 1-3 behaviour).
    // ---------------------------------------------------------------------------

    let outputFilePath;
    let referenceFilePath;
    let isNewFile = false;

    if (TARGET_ROOT) {
      // Strip known directory prefixes from spec path to get bare path
      // e.g. "svelte-app/src/Todo.svelte" → "Todo.svelte"
      //      "svelte-app/src/store/TodoLocalStorage.js" → "store/TodoLocalStorage.js"
      const targetRelDir  = path.relative(ROOT, TARGET_ROOT);
      const barePath      = relFilePath
        .replace(new RegExp(`^${targetRelDir.replace(/\//g, '\\/')}\/?`), '')
        .replace(/^svelte-app\/src\//, '')
        .replace(/^src\//, '');

      outputFilePath    = path.join(TARGET_ROOT, barePath);

      // Look for a same-named reference file in source-dojo/
      // e.g. Todo.svelte → look for Todo.js, Todos.svelte → Todos.js
      const baseName    = path.basename(barePath, path.extname(barePath));
      const dojoGuess   = path.join(SOURCE_ROOT, 'js', 'todo', 'widgets', `${baseName}.js`);
      const dojoStore   = path.join(SOURCE_ROOT, 'js', 'todo', 'store', `${baseName}.js`);

      if (fs.existsSync(dojoGuess)) {
        referenceFilePath = dojoGuess;
      } else if (fs.existsSync(dojoStore)) {
        referenceFilePath = dojoStore;
      } else {
        referenceFilePath = null;
        isNewFile = true;
      }
    } else {
      outputFilePath    = path.join(SOURCE_ROOT, relFilePath);
      referenceFilePath = outputFilePath;

      if (!fs.existsSync(outputFilePath)) {
        console.warn(`  ⚠ File not found: source-dojo/${relFilePath} — skipping`);
        failCount++;
        continue;
      }
    }

    console.log(`Processing: ${relFilePath}`);
    if (TARGET_ROOT) {
      console.log(`  Reference: ${referenceFilePath ? path.relative(ROOT, referenceFilePath) : 'none (new file)'}`);
      console.log(`  Output:    ${path.relative(ROOT, outputFilePath)}`);
    }

    // Read reference file content (empty string if new file)
    const fileContent = referenceFilePath && fs.existsSync(referenceFilePath)
      ? fs.readFileSync(referenceFilePath, 'utf-8')
      : '';

    // Use per-file detail spec if available (two-pass mode), else full spec
    const specForFile = detailSpecMap[relFilePath] || layer4Spec;
    const prompt      = buildFilePrompt(
      specForFile, layer2Doc, layer3Doc, relFilePath, fileContent, isNewFile
    );

    console.log(`  Prompt size: ${(prompt.length / 1024).toFixed(1)} KB`);

    const raw = await callClaude(
      isNewFile ? SYSTEM_PROMPT_GENERATE : SYSTEM_PROMPT_MODIFY,
      prompt
    );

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

    writeFile(outputFilePath, result.code);
    successCount++;
  }

  console.log(`\n=== Implementation complete ===`);
  console.log(`  ✓ ${successCount} file(s) modified`);
  if (failCount > 0) {
    console.warn(`  ⚠ ${failCount} file(s) failed — check pipeline/raw-responses/${branchName}/`);
  }

  console.log('\nNext steps:');
  if (TARGET_ROOT) {
    console.log(`  1. Review new files: git diff ${path.relative(ROOT, TARGET_ROOT)}/`);
    console.log('  2. Build Svelte app: cd svelte-app && npm run build');
    console.log('  3. When app is runnable: npx serve dist --listen 3000');
    console.log('  4. Test:             cd ../tests && npm test');
  } else {
    console.log('  1. Review changes:  git diff source-dojo/');
    console.log('  2. Build:           cd source-dojo && ./node_modules/util/buildscripts/build.sh --profile ./profiles/todomvc.profile.js --release');
    console.log('  3. Serve:           npx serve . --listen 3000');
    console.log('  4. Test:            cd ../tests && npm test');
  }
  console.log('  5. If passing:      git add -A && git commit');
  console.log(`  6. Merge:           git checkout main && git merge --no-ff ${branchName}\n`);
}

main().catch(err => {
  console.error('\nFatal error:', err.message);
  process.exit(1);
});
