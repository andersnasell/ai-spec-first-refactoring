# Spec-First Refactoring with AI

This document describes the spec-first refactoring methodology. Paste it into
your AI chat at the start of a session to orient the conversation.

---

## The Core Idea

Most AI coding workflows ask the model to write code directly from a
description. Spec-first refactoring inserts a mandatory review step between
the description and the code.

In practice the full loop looks like this:

```
Chat discussion
        ↓
Chat-generated change request (plain English, structured format)
        ↓
Script-generated scope analysis (which files are affected)
        ↓
Chat and human review of scope
        ↓
Script-generated per-file specifications (exact before/after for each file)
        ↓
Chat and human review of each specification
        ↓
Script applies code changes file by file
        ↓
Chat and human review of the diff
        ↓
Test suite verifies no regressions
```

The specification steps are where the methodology differs from other AI
coding approaches. Every code change is preceded by a reviewed specification.
A human approves the specification before any code is touched.

This is the refactoring equivalent of test-driven development: write the
spec first, then write the code to satisfy it.

---

## Why It Works

**Specs surface assumptions before they become bugs.**

When you ask an AI to write code, implicit assumptions get baked in silently.
When you ask it to write a spec first, those assumptions become explicit and
visible. A reviewer can catch a wrong assumption in a spec in 30 seconds.
Catching it after the code is written takes much longer.

Example from practice: a change request asked to replace a Dojo promise
utility with `async/await`. The generated scope analysis noted that
`async/await` is incompatible with the AMD module format in use. The request
was revised before a single line of code was written. Without the spec step,
this would have been a runtime error to debug.

**Processing one file at a time produces more reliable output.**

The pipeline generates a separate specification for each affected file.
This gives the model full attention on one file's exact code and catches
file-specific constraints — method signatures, strict mode compatibility,
argument ordering — that a combined spec would miss.

**The test suite makes correctness measurable.**

Every change is verified by the same test suite. "No regressions" is not a
claim — it is a test score. This makes the boundary between a correct change
and an incorrect one unambiguous.

---

## The Three Modes of AI Involvement

Spec-first refactoring uses AI in three distinct ways:

### Mode 1 — Conversational planning and review
Strategy, review, and judgment happen in a chat session. This includes:
- Discussing what to change and why
- Drafting and refining change requests
- Reviewing generated specifications before applying them
- Catching errors in AI output before they affect the codebase
- Deciding how to split a large change into smaller steps

This is pair programming with an AI. The human drives; the AI advises,
drafts, and reviews.

The `skills/` directory in this repository contains documents designed
to be pasted into a chat session or uploaded as project context to
orient the AI to the methodology and to the specific codebase. These
documents make Mode 1 conversations immediately productive without
prior knowledge of the methodology.

### Mode 2 — AI reviewing AI output
After the pipeline generates a scope analysis, it is reviewed in the
conversational session. The chat model reads the pipeline output and
flags issues — files incorrectly listed as unaffected, assumptions that
need verification, risks the human should confirm.

The human then makes the final call. Neither the generation nor the
review is purely human or purely automated — it is a feedback loop
between two AI interactions with human judgment in the middle.

The `skills/` documents support this mode too: `REVIEW_CHECKLIST.md`
gives the chat model and the human a shared framework for what to look
for in each review step.

### Mode 3 — Systematic pipeline execution
Two scripts make structured API calls:
- `generate-layer4.js` — generates a specification from a change request
- `apply-layer4.js` — applies an approved specification to the codebase

These calls are deterministic, repeatable, and documented. Every input
and output is committed to the repository.

---

## The Four Knowledge Layers

The methodology organises codebase knowledge into four layers:

**Layer 1 — Behavioural specification**
What the software does for the user. Framework-independent. Valid for
any implementation of the same application.

**Layer 2 — Framework-agnostic architecture**
How the software is structured. Component boundaries, data flow,
persistence pattern. Does not mention any specific framework.

**Layer 3 — Framework-specific implementation**
Why specific framework decisions were made. Framework patterns, module
system, lifecycle hooks. Includes notes on what would change in a
different framework.

**Layer 4 — Change specification (per step)**
What changes in this specific refactoring step. Generated by AI from a
plain English change request. Reviewed by a human. Applied by AI.

Layers 1-3 are reverse-engineered from the source code once and kept
current as the codebase evolves. The model generates new knowledge from
the source — behaviour that was implicit becomes explicit, architecture
that was undocumented becomes documented. Layer 4 is generated fresh
for each change.

---

## The Human Gates

The methodology has two mandatory human review gates per change:

**Gate 1 — Scope review**
After the scope analysis is generated: which files are affected and which
are not. The human confirms this is correct before per-file specifications
are generated. This gate catches missing files and incorrect assumptions
early — before the more expensive detail generation step.

**Gate 2 — Specification review**
After per-file specifications are generated: exact before/after code for
each affected file. The human confirms the changes are correct before any
code is touched.

These gates are where human judgment is concentrated. They are not
optional — skipping them removes the correctness guarantee.

---

## What This Methodology Is Not

**It is not vibe coding.** The model does not refactor code from a casual
description. Every code change is preceded by a reviewed specification.

**It is not just autocomplete.** The model is not completing sentences —
it is reasoning about the full codebase, the architecture, and the
consequences of each change.

**It is not for generating greenfield code.** The methodology works best
when there is an existing codebase to reason about. The layer extraction
step, the scope analysis, and the before/after specifications all depend
on existing code being present. Generating a new codebase from scratch
is a different problem that this methodology does not address.

**It is not a replacement for understanding your codebase.** The human
must be capable of reviewing the specifications and catching errors. The
methodology amplifies human judgment — it does not replace it.

## Syncing with Git

The methodology maps cleanly onto a git workflow. The change request
becomes the record of intent; the commit history becomes the record of
what was done and why.

### One branch per change request

Each refactoring step lives on its own branch and merges to `main`
with `--no-ff`. This preserves the full reasoning trail in the commit
history and makes each step independently reviewable.

```
git checkout -b phase1a-replace-dojo-when
# ... generate spec, apply, test ...
git checkout main
git merge --no-ff phase1a-replace-dojo-when
```

### The change request as commit message

The `## Request` section of the change request file is written to be
usable directly as a commit message. It is plain English, precise, and
scoped to one change. The merge commit message repeats it with the
verified test score:

```
Merge branch 'phase1a-replace-dojo-when'

Replace dojo/when and dojo/Deferred with native Promise in Todo.js
and Todos.js. No behaviour change.

Cypress: 26/29 (unchanged from baseline)
Spec: ai-specifications/LAYER4_phase1a-replace-dojo-when_scope.md
```

### Three commits per step

Each branch has a predictable commit structure:

```
chore(phase1a): add change request
chore(phase1a): add scope analysis and detail specs (reviewed)
feat(phase1a):  apply changes — Cypress 26/29
```

This makes the reasoning trail explicit: intent → specification →
result. Anyone reading the commit history can follow the full thought
process for every change.

### The main branch as a readable history

With `--no-ff` merges and consistent commit messages, `git log
--oneline --first-parent main` reads as the migration story:

```
Merge branch 'phase1e-...'   Cypress 26/29
Merge branch 'phase1d-...'   Cypress 26/29
Merge branch 'phase1c-...'   Cypress 26/29
Merge branch 'phase1b-...'   Cypress 26/29
Merge branch 'phase1a-...'   Cypress 26/29
```

Each entry is a verified, reviewed refactoring step. The test score in
the merge message makes correctness visible at a glance.

---

## How to Use This Document

Paste this document into your AI chat at the start of a session. Follow
it with the layer documents for your project (`LAYER1_SPEC.md`,
`LAYER2_ARCHITECTURE.md`, `LAYER3_IMPLEMENTATION.md`). The chat is then
oriented to the methodology and the specific codebase.

For understanding the layer documents, see `LAYER_CONVENTIONS.md`.
For writing change requests, see `CHANGE_REQUEST.md`.
For reviewing generated specs, see `REVIEW_CHECKLIST.md`.
