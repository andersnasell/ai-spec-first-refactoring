# Change Requests

This document describes how to write a change request for spec-first
refactoring. Paste it into your AI chat when drafting a change request,
or use it to review an AI-suggested change request before committing it.

---

## What a Change Request Is

A change request is a plain English description of one refactoring step.
It is the input to `generate-layer4.js`. It becomes the commit message
for the step. It is stored as a file in `change-requests/` and committed
before any spec is generated.

A good change request is:
- **Scoped to one change** — one pattern replaced, one dependency removed,
  one behaviour modified
- **Precise** — names the specific functions, modules, or patterns involved
- **Honest about intent** — states what must not change as well as what must
- **Usable as a commit message** — the `## Request` section should read
  naturally as a git commit message body

---

## The File Format

```markdown
# Change Request: [Phase] — [Short title]

## Request
[The plain English change description. This section is sent to the API.
It must be on a single paragraph — no line breaks within the request text.
It must be complete enough to stand alone without the Context section.]

## Context
[Optional. Why this change is being made. What problem it solves.
Where it fits in the overall refactoring plan.
Not sent to the API — for human readers only.]

## Phase
[e.g. Phase 1a of 5 (Modernise)]

## Pass criterion
[How to verify the change was applied correctly.
For refactoring: the test suite score that must be maintained.
e.g. Cypress 26/29 — identical to baseline. No new failures, no fixed failures.]
```

---

## The `## Request` Section Rules

This section is the most important. It is the only section sent to
`generate-layer4.js`. Everything the model needs to generate a correct
scope analysis must be in this section.

**Rules:**

1. **Single paragraph, no line breaks.** A line break in the middle of
   the request causes the extraction regex to truncate it. Write the
   entire request as one continuous paragraph.

2. **Name the specific patterns being replaced.** Not "replace the array
   utility" but "replace `array.forEach`, `array.map`, `array.filter`,
   `array.indexOf`, `array.some`, `array.every`". The model uses these
   names to scan the module inventory for affected files.

3. **Name the replacements.** "Replace X with Y" is better than "remove X"
   or "modernise X". The model needs to know what the target pattern is.

4. **State the scope constraint.** "In all source files where it is used"
   or "in `Todo.js` and `Todos.js` only". Scope constraints prevent the
   model from proposing changes to files that should not be touched.

5. **State the behaviour constraint.** "No behaviour change" for
   refactoring. "Cypress score must remain 26/29" for test-verified
   refactoring. This becomes the pass criterion in the generated spec.

---

## Examples

### Good change request — scoped and precise

```markdown
# Change Request: Phase 1b — Replace dojo/_base/array with native array methods

## Request
Replace all dojo/_base/array usage (array.forEach, array.map, array.filter, array.indexOf, array.some, array.every) with native Array prototype methods in all source files where it is used. No behaviour change. Cypress score must remain 26/29.

## Context
Second modernisation step. Removes the dojo/_base/array utility dependency,
replacing each method with its native ES5 equivalent which has been available
in all browsers since IE9.

## Phase
Phase 1b of 5 (Modernise)

## Pass criterion
Cypress 26/29 — identical to baseline. No new failures, no fixed failures.
```

Why this works:
- Lists every method name — the model can scan for all of them
- "In all source files where it is used" — correct scope
- Single paragraph in `## Request` — no truncation risk
- "No behaviour change" and Cypress score — clear pass criterion

---

### Bad change request — too vague

```markdown
## Request
Modernise the array handling in the codebase to use native JavaScript.
```

Why this fails:
- Does not name the specific functions being replaced
- Does not name what they are replaced with
- No scope constraint — the model cannot determine which files to check
- No pass criterion

---

### Bad change request — broken across lines

```markdown
## Request
Replace dojo/_base/array usage with native array methods
in all source files. No behaviour change.
```

Why this fails:
- The line break after "native array methods" causes extraction to stop
  there. The model receives only "Replace dojo/_base/array usage with
  native array methods" — missing the scope and pass criterion.

---

## How to Use AI to Draft a Change Request

In your chat session, describe what you want to change in plain language.
Ask the AI to draft a change request in the format above. Then review it
against the rules before committing.

Useful prompt:

> I want to [describe the change]. Using the change request format in
> CHANGE_REQUEST.md, draft a change request for this step. The pass
> criterion is Cypress 26/29.

Review the draft:
- Is the `## Request` section a single paragraph?
- Does it name all the specific patterns being replaced?
- Does it name the replacements?
- Is the scope constraint correct?
- Is the pass criterion stated?

---

## Splitting a Large Change Request

If a change request covers many files with many occurrences of the same
pattern, the generated detail specs may exceed token limits. Signs of
this:

- The scope analysis correctly identifies 6+ affected files
- Each file has many occurrences of the pattern being replaced
- `generate-layer4.js` hits the max_tokens limit warning

The fix is to split by file group:

```
phase1c-1-replace-lang-Todo.md       (Todo.js only)
phase1c-2-replace-lang-Todos.md      (Todos.js only)
phase1c-3-replace-lang-remaining.md  (all other files)
```

Each sub-request follows the same format. All sub-steps commit on the
same branch and merge together.

When to split:
- More than 4-5 affected files with multiple changes each
- Any file where the pattern appears more than ~10 times
- When you see the max_tokens warning during detail spec generation

---

## The Change Request as Git Commit Message

The `## Request` section is designed to work as a git commit message body.
The branch name and merge commit follow a consistent format:

**Branch name:**
```
phase1b-replace-dojo-array
```
Pattern: `phase<N><letter>-<short-description-with-hyphens>`

**Merge commit message:**
```
Merge branch 'phase1b-replace-dojo-array'

Phase 1b: Replace dojo/_base/array with native array methods
Cypress: 26/29 (unchanged from baseline)
Spec: ai-specifications/LAYER4_phase1b-replace-dojo-array_scope.md
```

**Code commit message:**
```
feat(phase1b): replace dojo/_base/array with native array methods — Cypress 26/29

Removed dojo/_base/array from computed.js, CSSToggleWidget.js, Todos.js.
Replaced array.map/forEach/indexOf with native Array prototype methods.

Zero regressions. All baseline failures unchanged.
```

The Cypress score in the commit message makes correctness visible in
`git log` without opening the commit. Use the format `Cypress X/Y` where
X is passing and Y is total tests.

---

## How to Use This Document

Paste this document into your AI chat when drafting a change request.
The chat can then suggest a correctly formatted change request from a
plain English description and verify it meets the rules above.

For understanding the methodology, see `METHODOLOGY.md`.
For understanding the layer documents, see `LAYER_CONVENTIONS.md`.
For reviewing generated specs, see `REVIEW_CHECKLIST.md`.
