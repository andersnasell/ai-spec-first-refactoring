# ai-spec-first-refactoring

> AI can generate specifications, not just code. This changes what is
> possible for legacy software.

---

## The Problem

Most software has no specification. The code exists. The tests may exist.
But the document that answers "what does this software actually do, and
why is it built this way?" — that document does not exist.

This is not laziness. Writing specifications is expensive. A thorough
behavioural spec, an architecture document, and a set of framework
decision records for a working codebase takes weeks to produce manually.
So it doesn't get done. The knowledge stays implicit, locked in the code
and in the heads of the people who wrote it.

The consequences are familiar:
- Refactoring is risky because the intended behaviour is undocumented
- Onboarding is slow because the architecture is unexplained
- AI coding tools produce plausible-but-wrong output because they lack context

---

## The Insight

AI tools are typically used to generate code. But they can equally well
generate specifications — and this turns out to be more valuable.

**A specification generated from source code is new knowledge.** It is
not present in the code directly. The AI reads the implementation and
produces a document that describes what the code does, how it is
structured, and why it was built that way. Behaviour that was implicit
becomes explicit. Architecture that was undocumented becomes documented.

This is reverse engineering at a level that was previously too expensive
to do systematically. For the first time, professional-grade documentation
of a legacy codebase is within reach — not weeks of manual work, but hours.

---

## The Solution: Spec-First Refactoring

Once you have specifications, you can use them to control how AI applies
changes to the codebase. This is the spec-first refactoring methodology:

```
Source code
     ↓
AI reverse-engineers Layer 1–3 specifications
     ↓
Human reviews and approves specifications
     ↓
Plain English change request
     ↓
AI generates Layer 4 change specification
     ↓
Human reviews and approves specification
     ↓
AI applies changes, file by file
     ↓
Tests verify no regressions
```

Every code change is preceded by a reviewed specification. The AI does
not touch the code until a human has approved exactly what will change
and why. This is not vibe coding — it is engineering with AI tools.

---

## What This Repository Contains

A proof of concept applied to a real legacy codebase: a Dojo 1.x
implementation of TodoMVC — a well-known JavaScript application written
in a framework that is a decade old.

```
ai-spec-first-refactoring/
│
├── skills/                  Paste into your AI chat or upload as project context
│   ├── METHODOLOGY.md       The spec-first refactoring methodology
│   ├── LAYER_CONVENTIONS.md What Layer 1–4 mean and how to review them
│   ├── CHANGE_REQUEST.md    How to write a change request
│   └── REVIEW_CHECKLIST.md  What to check at each human gate
│
├── source-dojo/             The legacy codebase — Dojo 1.x TodoMVC
│
├── ai-specifications/       AI-generated specifications (reverse-engineered)
│   ├── LAYER1_SPEC.md       Behavioural specification
│   ├── LAYER2_ARCHITECTURE.md  Framework-agnostic architecture
│   └── LAYER3_IMPLEMENTATION.md  Dojo-specific decisions
│
├── pipeline/                The automation scripts
│   ├── generate-layer4.js   Generates a change spec from a request
│   └── apply-layer4.js      Applies an approved spec to the codebase
│
├── change-requests/         One file per refactoring step
│
└── tests/                   Cypress suite — the acceptance criterion
```

---

## The Example Refactoring

Five refactoring steps are included as a worked example. Each step
removes a Dojo utility dependency and replaces it with a native
JavaScript equivalent. All five steps maintain 26/29 Cypress tests
throughout — zero regressions.

| Step | Change | Cypress |
|---|---|---|
| Phase 1a | `dojo/when` → native `Promise` | 26/29 ✅ |
| Phase 1b | `dojo/_base/array` → native array methods | 26/29 ✅ |
| Phase 1c | `dojo/_base/lang` → native JS | 26/29 ✅ |
| Phase 1d | `dojo/json` → native `JSON` | 26/29 ✅ |
| Phase 1e | `findIndex` polyfill → `Array.prototype.findIndex` | 26/29 ✅ |

The git history preserves the complete reasoning trail for each step:
change request → scope analysis → detail specs → code change → test score.

---

## Navigating the Repository

The git history is the refactoring story. Each step is a branch merged
to `main` with `--no-ff`, preserving the full reasoning trail.

### Start at the baseline

```bash
git checkout baseline
```

This is the original `source-dojo/` — unmodified Dojo 1.x TodoMVC.
Run the tests here to confirm your baseline score before exploring
the refactoring steps.

### Follow the refactoring

```bash
git log --oneline --first-parent main
```

Each merge commit is one refactoring step, with the Cypress score
in the message:

```
Merge branch 'phase1e-...'   Cypress 26/29
Merge branch 'phase1d-...'   Cypress 26/29
Merge branch 'phase1c-...'   Cypress 26/29
Merge branch 'phase1b-...'   Cypress 26/29
Merge branch 'phase1a-...'   Cypress 26/29
feat: initial repo — source, specs, pipeline, skills, and tests
```

### Inspect any step

```bash
# Check out a specific step
git checkout phase1a-replace-dojo-when

# See what changed
git diff baseline -- source-dojo/

# See the full reasoning trail for this step
ls ai-specifications/LAYER4_phase1a*
```

### See the complete transformation

```bash
git diff baseline main -- source-dojo/
```

---



### Prerequisites
- Node.js 20+
- An Anthropic API key — get one at [console.anthropic.com](https://console.anthropic.com)

### 1. Confirm the baseline

Check out the baseline tag and verify your setup reproduces the 26/29
score before running the pipeline.

```bash
git checkout baseline
cd source-dojo
npm install
./node_modules/util/buildscripts/build.sh \
  --profile ./profiles/todomvc.profile.js --release
npx serve . --listen 3000
```

```bash
# In another terminal
cd tests && npm install && npm test
```

Expected: **26 passing, 6 failing** — the documented baseline.

### 2. Read the specifications

The AI-generated specifications are in `ai-specifications/`. Read them
before running any pipeline step. They are the foundation of everything
that follows.

### 3. Reproduce a refactoring step

```bash
cd pipeline
cp .env.example .env
# Add your ANTHROPIC_API_KEY to .env

# Generate the scope analysis for Phase 1a
node --env-file=.env generate-layer4.js \
  change-requests/phase1a-replace-dojo-when.md --scope-only

# Review ai-specifications/LAYER4_phase1a-replace-dojo-when_scope.md
# Then generate per-file detail specs
node --env-file=.env generate-layer4.js \
  change-requests/phase1a-replace-dojo-when.md --detail-only

# Review each detail spec, then apply
node --env-file=.env apply-layer4.js \
  phase1a-replace-dojo-when \
  ai-specifications/LAYER4_phase1a-replace-dojo-when_scope.md
```

Run the tests. The score should remain 26/29.

### 4. Use the skills in your own chat

The `skills/` directory contains documents designed to be pasted into
an AI chat session or uploaded as project context. They orient the chat
to the methodology and make review conversations immediately productive.

See `skills/METHODOLOGY.md` for the full workflow.

---

## The Three Layers of AI Involvement

This repository was built using the same methodology it demonstrates.
AI was involved in three distinct ways:

**Conversational planning** — strategy, review, and judgment in a chat
session. Every architectural decision was made through conversation
before any code was written or any API call was made.

**AI reviewing AI output** — after the pipeline generated a scope
analysis, it was reviewed in a chat session before detail generation
proceeded. In one case this review caught a missing file that the scope
analysis had incorrectly excluded.

**Systematic pipeline execution** — `generate-layer4.js` and
`apply-layer4.js` making structured, repeatable API calls. Every input
and output is committed to the repository.

The human's role was to decide what to change, review every specification,
and verify every test result. The human did not write application code
or specification documents directly.

---

## License

MIT — see [LICENSE](LICENSE).

`source-dojo/` contains code from
[tastejs/todomvc](https://github.com/tastejs/todomvc), MIT licensed.

`tests/` contains a Cypress test suite implementing the official
[tastejs/todomvc](https://github.com/tastejs/todomvc) test specification,
also MIT licensed.
