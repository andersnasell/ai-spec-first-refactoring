# Lessons Learned

This document records what went wrong during the development of this
repository — and how each problem was caught and fixed. The git history
shows all of these events; this document explains them.

The imperfect history is intentional. A developer applying this
methodology to a real codebase will encounter the same problems. Seeing
how they were caught and fixed is more useful than a polished demonstration.

---

## Lesson 1: The pipeline must be debugged before the baseline tag is set

**What happened:** The initial repo commit copied the pipeline scripts from
a companion project (`todomvc-dojo-to-svelte`) that used `extracted-docs/`
as the output directory. This repo uses `ai-specifications/`. The mismatch
was not caught until Phase 1a was already underway.

**How it was caught:** The scope file was written to the wrong directory.
The generated path appeared in the console output, making it immediately
visible.

**Fix:** Updated both `generate-layer4.js` and `apply-layer4.js` to use
`ai-specifications/` throughout. Committed on the `phase1a` branch, then
cherry-picked to `main` before tagging `baseline`.

**Rule:** Always run a dry-run generation and check the output path before
committing a baseline tag. The baseline tag should only be applied after
the pipeline has been verified end-to-end.

---

## Lesson 2: Ambiguous system prompts cause hallucination

**What happened (Phase 1b):** `apply-layer4.js` completely rewrote
`Todos.js` as a Svelte component instead of applying the targeted
`dojo/_base/array` replacements. The raw response confirmed the model
generated a full Svelte migration rather than a surgical patch.

**Root cause:** The pipeline scripts were copied from `todomvc-dojo-to-svelte`,
which is a Dojo-to-Svelte migration project. That project's system prompt
described two modes: "modify an existing file" or "generate a new Svelte
component." The model chose the wrong mode.

**How it was caught:** The Cypress score dropped to 0/29 immediately after
apply. The diff showed `Todos.js` had been replaced with Svelte syntax.

**Fix:** Simplified the pipeline completely — removed all Svelte/migration
context. This repo is Dojo refactoring only. The system prompt now says
explicitly: "modify the existing Dojo file, do not rewrite it in a
different framework."

**Rule:** System prompts must match the task scope precisely. A prompt
that describes multiple possible tasks gives the model room to choose the
wrong one. For a refactoring-only pipeline, the prompt must say
"refactoring only."

---

## Lesson 3: Context from other projects leaks into prompts

**What happened (Phase 1c):** The `generate-layer4.js` Pass 2 included
`LAYER3B_SVELTE.md` (Svelte design decisions) in the cached prompt context.
This caused the model to generate wrong specs for `TodoLocalStorage.js`,
`TodoEnter.js`, and `TodoEscape.js` — replacing them with Svelte-flavoured
implementations instead of simple `lang` removals.

**Root cause:** The script was copied from `todomvc-dojo-to-svelte` where
Layer 3b is relevant context. In this repo it is not only irrelevant but
actively misleading.

**How it was caught:** The Cypress score dropped to 1/29. The diff showed
three files had been completely rewritten.

**Fix:** Removed Layer 3b from the apply prompt entirely. Simplified both
scripts to Dojo-only context: Layer 2, Layer 3, scope, source file.
Nothing else.

**Rule:** Every piece of context in a prompt must be relevant to the task.
Context from a related but different project is not neutral — it actively
misleads the model. When forking pipeline scripts, audit every piece of
context they include.

---

## Lesson 4: The detail spec filename encoding must be reversible

**What happened:** The detail spec filenames used `-` as a separator
(e.g. `LAYER4_phase1b_detail_js-todo-widgets-Todos-js.md`). When
`apply-layer4.js` tried to reconstruct the file path from the filename,
it converted all dashes back to slashes — producing `js/todo/widgets/Todos/js`
instead of `js/todo/widgets/Todos.js`.

**How it was caught:** The apply step reported "No detail spec files found"
even though the files existed in `ai-specifications/`.

**Fix:** Changed the encoding to use `__` (double underscore) as the
separator. Directory names containing hyphens (like `source-dojo`) are
preserved correctly, and the extension conversion (e.g. `__js` → `.js`)
is unambiguous.

**Rule:** When encoding file paths into filenames, use a separator that
cannot appear in the original paths. Double underscores are safe; hyphens
are not.

---

## Lesson 5: Generated specs can reference the wrong file version

**What happened (Phase 1c detail generation):** The model generated a
detail spec for `TodoLocalStorage.js` that showed `lang.mixin` as
"currently exists" — but `lang.mixin` had already been removed in Phase 1c.
The model appeared to be referencing an earlier version of the file.

**How it was caught:** The "currently exists" code in the spec did not
match the actual file. This is exactly what the Gate 2 review checklist
warns about.

**What this means:** The model generates detail specs based on the source
file content sent in the prompt. If the source file has already been
modified by a previous phase, the spec will correctly reflect the current
state. When the spec shows the wrong state, it means the wrong file version
was used as input.

**Rule:** Always run `git status` and verify the source files are at the
correct state before generating detail specs. The spec is only as accurate
as the file it was given.

---

## Lesson 6: Spec review catches errors before code is written

**What happened (Phase 1a):** The generated spec for `Todos.js` used
`.then(...).catch(...)` chaining in some methods but `.then(onFulfilled,
onRejected)` in others. Both are correct but inconsistent.

**How it was caught:** During Gate 2 review, the inconsistency was noticed
and a sed command was used to fix all three occurrences in the spec before
apply.

**Why this matters:** The `.catch()` form catches errors thrown inside the
`.then()` success handler, which could cause the error path to run when it
should not. The two-argument `.then()` form handles only rejections from
the wrapped promise itself — which is the correct behaviour here.

**Rule:** Gate 2 review is not ceremonial. Read the "must become" code as
if you are reviewing a pull request. The spec is the last checkpoint before
the model touches the codebase.

---

## Lesson 7: Pipeline fixes belong on main before any phase branch

**What happened:** Several pipeline fixes were made on phase branches
(e.g. the `ai-specifications/` directory fix was on the `phase1a` branch).
This created duplicate commits when the fix was later cherry-picked to main.

**How it was caught:** `git lol` showed the same change appearing on both
the phase branch and main with different hashes.

**Fix:** The duplicate commits are harmless but untidy. Going forward,
all pipeline fixes are committed to main first, then the phase branch is
rebased on the updated main.

**Rule:** Phase branches are for application code changes only. Pipeline
fixes, documentation updates, and infrastructure changes belong on main
before the phase branch starts.
