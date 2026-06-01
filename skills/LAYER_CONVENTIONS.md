# Layer Conventions

This document describes the four knowledge layers used in spec-first
refactoring. Paste it into your AI chat alongside the layer documents
for your project to orient the conversation.

---

## What the Layers Are

The methodology organises codebase knowledge into four layers. Each layer
answers a different question about the software.

### Layer 1 — Behavioural Specification

**Question:** What does the software do for the user?

Layer 1 describes observable behaviour only — what a user can do, what
the system responds with, and what persists across sessions. It contains
no implementation details. It is valid for any correct implementation of
the same application, regardless of framework or language.

**Good Layer 1 content:**
- User actions ("double-click a todo label to enter edit mode")
- System responses ("the list shows only incomplete items")
- Persistence rules ("completed state survives a page reload")
- Business rules ("an empty title on save removes the item")
- Edge cases ("the singular/plural rule applies even at count zero")

**Bad Layer 1 content:**
- Framework names ("Dojo widget", "React component")
- Implementation details ("calls `saveTodo()` on the parent widget")
- File names or module paths
- Anything a user cannot observe directly

**How to review Layer 1:**
Read it as a QA specification. Could a tester write test cases from this
document without looking at any source code? If yes, it is good Layer 1.
If it mentions how something is implemented, that belongs in Layer 2 or 3.

---

### Layer 2 — Framework-Agnostic Architecture

**Question:** How is the software structured?

Layer 2 describes component boundaries, data flow, state ownership, and
persistence patterns — without mentioning any specific framework. It is
the blueprint that could guide an implementation in any modern framework.

**Good Layer 2 content:**
- Component boundaries ("a root component owns all state; item components
  are stateless except for local editing state")
- Data flow direction ("mutations flow upward via callbacks; data flows
  downward via props")
- State ownership ("the active filter is application-level state, not
  component-local state")
- Persistence pattern ("a synchronous key-value store backs all mutations")
- Architectural decisions with rationale (ADRs)

**Bad Layer 2 content:**
- Framework-specific syntax ("uses `useState` hook", "Dojo `Stateful`")
- File names or module paths
- Implementation details that are framework choices, not architecture

**How to review Layer 2:**
Read it as an architecture document you would hand to a developer joining
the project who knows no specific framework. Is every architectural
decision documented with its rationale? Are the component boundaries clear?
Could a developer implement this in Vue, Svelte, or React from this
document alone?

**Portability notes:**
Layer 2 should include a "Portability Notes" section that lists open
questions a developer must answer when implementing in a specific framework.
These become the starting point for Layer 3.

---

### Layer 3 — Framework-Specific Implementation

**Question:** Why were specific framework decisions made?

Layer 3 documents the decisions that are specific to the framework in use.
It answers the portability notes from Layer 2. It includes migration notes
— what a developer targeting a different framework would need to know.

**Good Layer 3 content:**
- Framework-specific patterns with rationale ("uses `dojo/Stateful` for
  reactive objects because Dojo's binding system requires `.watch()`;
  in a modern framework, replace with the framework's reactive primitive")
- Why a specific approach was chosen over alternatives
- Migration notes for each decision
- Known constraints and gotchas ("arrow functions break `this.inherited()`
  in Dojo widget methods; use `var self = this` instead")

**Bad Layer 3 content:**
- Restating what Layer 1 or Layer 2 already says
- Implementation details that are not decision points
- Code that belongs in Layer 4 (change specifications)

**How to review Layer 3:**
For each decision, ask: is the rationale clear? Is the migration note
actionable? Would a developer reading this understand not just what was
done but why — and what to do instead in a different framework?

---

### Layer 4 — Change Specification

**Question:** What exactly changes in this refactoring step?

Layer 4 is generated fresh for each change. It is not a permanent
document — it records the intent and implementation plan for one specific
refactoring step. It is committed to the repository as part of the step's
git branch.

Layer 4 has two parts:

**Part A — Scope analysis**
Generated first, from a module inventory and the change request.
- Which files are affected and why
- Which files are explicitly not affected
- What Layer 1 and Layer 2 changes result (usually "none" for refactoring)

**Part B — Per-file detail specs**
Generated second, one per affected file, after the scope is reviewed.
- Exact before/after code for each change in the file
- Explanation of why the replacement is equivalent
- Constraints (what must not change)
- Verification steps

**How to review Layer 4 scope (Gate 1):**
- Is every affected file listed? Check by searching the codebase for the
  pattern being changed.
- Are unaffected files correctly excluded? Spot-check two or three.
- Does the Layer 1 delta correctly say "no behaviour change" for
  refactoring steps?

**How to review Layer 4 detail specs (Gate 2):**
- Is the "currently exists" code exactly what is in the file? (Copy-paste
  errors are common — verify against the actual source.)
- Is the "must become" code a correct and complete replacement?
- Are the constraints complete? What could go wrong if applied carelessly?
- Is the verification checklist actionable?

---

## How the Layers Work Together

The layers form a dependency chain. Each layer depends on the one below:

```
Layer 3  ←  reverse-engineered from source code
Layer 2  ←  distilled from Layer 3 (remove framework specifics)
Layer 1  ←  distilled from Layer 2 (remove architecture specifics)
Layer 4  ←  generated from change request + Layers 1, 2, 3
```

This is why layers are reverse-engineered bottom-up (Layer 3 first, then
Layer 2, then Layer 1). Top-down risks inventing behaviour that is not in
the code. Bottom-up is grounded in the actual implementation.

Layer 4 generation uses all three layers as context. The more accurate
Layers 1-3 are, the more accurate the Layer 4 output will be.

---

## Keeping Layers Current

Layers 1-3 are living documents. They should be updated when:

- A refactoring step changes the architecture (update Layer 2 and Layer 3)
- A feature is added or removed (update Layer 1 and potentially Layer 2)
- A migration step changes framework decisions (update Layer 3)

Layer 4 documents are not updated — they are a historical record of what
was specified and why. Commit them alongside the code change they describe.

---

## Common Mistakes

**Putting implementation details in Layer 1**
If Layer 1 mentions a framework, a file name, or a method call, it is too
specific. A user should be able to read Layer 1 without knowing anything
about the implementation.

**Putting behaviour in Layer 3**
Layer 3 explains decisions, not behaviour. If a Layer 3 section reads like
a user story, it belongs in Layer 1.

**Skipping the scope review**
The scope review catches missing files before the more expensive per-file
generation step. One missed file in the scope means one file that does not
get a detail spec — and gets silently skipped during apply.

**Accepting a detail spec without verifying the "currently exists" code**
The model occasionally misquotes the current code in a detail spec. This
is the most dangerous kind of error — the apply step will fail to match
the pattern and either skip the change or corrupt the file. Always verify
"currently exists" against the actual source before approving.

---

## How to Use This Document

Paste this document into your AI chat alongside `METHODOLOGY.md` and the
layer documents for your project. The chat is then equipped to discuss
layer quality, review layer output, and reason about what belongs in each
layer.

For writing change requests, see `CHANGE_REQUEST.md`.
For reviewing generated scope and detail specs, see `REVIEW_CHECKLIST.md`.
