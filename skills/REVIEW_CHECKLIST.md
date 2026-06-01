# Review Checklist

This document describes what to check at each human gate in the
spec-first refactoring workflow. Paste it into your AI chat when
reviewing generated output, or use it as a standalone reference.

The two mandatory gates are:
- **Gate 1** — Scope review (after `generate-layer4.js --scope-only`)
- **Gate 2** — Detail spec review (after `generate-layer4.js --detail-only`)

There is also an optional but recommended Gate 3 — diff review after apply.

---

## Gate 1 — Scope Review

The scope analysis answers: which files are affected and which are not.

Run this gate before generating detail specs. Catching a scope error here
saves the cost of regenerating detail specs.

### Checklist

**Affected files**

- [ ] Search the codebase for the pattern being changed. Does every file
      containing the pattern appear in the affected files list?

  ```bash
  # Example: checking for dojo/_base/array
  grep -rl "dojo/_base/array" source/
  ```

  Every file in the grep output should be in the affected list.

- [ ] Are there files in the affected list that should not be there?
      Check one or two by opening them and searching for the pattern.

- [ ] For each affected file, does the stated reason make sense?
      The reason should name the specific pattern found in that file.

**Unaffected files**

- [ ] Pick two or three files from the unaffected list and verify they
      genuinely do not contain the pattern. The model occasionally
      misses files — manual spot-checking catches this.

- [ ] Is `source/index.html` correctly handled? HTML files often appear
      in unaffected lists but may contain inline scripts.

**Layer 1 and Layer 2 deltas**

- [ ] For a pure refactoring step (pattern replacement, dependency removal),
      the Layer 1 delta should say "No behaviour change." If it says
      anything else, investigate why before proceeding.

- [ ] The Layer 2 delta should say "No architectural decisions change"
      for utility replacements. If it proposes architecture changes,
      confirm this is intentional.

### Common scope errors

**Missing file:** A file contains the pattern but is not in the affected
list. Usually caused by the module inventory not showing the import clearly.
Fix: manually add the file to the scope document and note it was added
in review.

**Wrong reason:** The reason says the file uses `array.map` but the file
actually uses `array.forEach`. Not a blocker — the detail spec will
discover the real usage. But worth correcting for accuracy.

**Overly broad scope:** The model lists files that reference the module
indirectly (e.g. a file that imports a module that uses the pattern).
Check the listed file directly — if it does not contain the pattern
itself, remove it.

---

## Gate 2 — Detail Spec Review

The detail specs answer: exactly what changes in each file.

Run this gate before applying any changes. This is the most important
gate — errors here become bugs in the codebase.

### Checklist (per file)

**"Currently exists" verification — most important check**

- [ ] Open the actual source file. Find the code shown in "Currently exists."
      Verify it matches exactly — character for character, including
      indentation and whitespace.

  This is the single most important check. If "currently exists" does not
  match the actual file, the apply step will silently skip the change or
  produce incorrect output.

- [ ] If "currently exists" is a partial excerpt, verify that the surrounding
      context matches. The model sometimes quotes the right code in the
      wrong location.

**"Must become" verification**

- [ ] Is the replacement syntactically correct? Read it as code.

- [ ] Is the replacement semantically equivalent? For each change, ask:
      does this produce the same observable result in all cases?

- [ ] For `this` context changes (e.g. replacing `lang.hitch(this, fn)`
      with `var self = this` closures): is `self` declared in the right
      scope? Is every reference to `this` inside the callback replaced
      with `self`?

- [ ] For dependency array changes (AMD `define([...])`): does the
      parameter list still align with the dependency array? Count both
      — they must match.

- [ ] For `Promise` replacements: does the replacement correctly handle
      both the resolved and rejected cases? Is error propagation preserved?

**Constraints section**

- [ ] Is there anything in the file that must not change but is not listed
      in the constraints? Add it if so.

- [ ] Does the constraints section explicitly name files that must not be
      touched?

**Verification section**

- [ ] Is the verification checklist actionable? Could you follow it step
      by step to confirm the change was applied correctly?

- [ ] Does it include a test suite check with the expected score?

### Common detail spec errors

**Misquoted "currently exists":** The model quotes code that is close to
but not exactly what is in the file. Usually a missing line, wrong
indentation, or slightly different variable name. Always verify against
the actual source.

**Missing `var self = this` declaration:** When replacing `lang.hitch`,
the model sometimes adds `self.method()` calls inside a callback but
forgets to declare `var self = this` before the callback. Check that
every closure using `self` has a corresponding declaration in its
enclosing function scope.

**Incomplete dependency array update:** When removing a module from
`define([...])`, the model must also remove the corresponding parameter
from the factory function. Count the entries in both lists — they must
be equal. Misalignment silently assigns the wrong module to each variable.

**Arrow functions in Dojo widget methods:** Arrow functions cannot be
used in methods that call `this.inherited(arguments)`. If the model
proposes arrow functions in such methods, change them to regular
functions with `var self = this`.

---

## Gate 3 — Diff Review (Recommended)

After `apply-layer4.js` runs, review the diff before committing.

```bash
git diff source/
```

### Checklist

- [ ] Does the number of changed files match the number of affected files
      in the scope?

  If fewer files were changed, check the apply output for skipped files.
  If more files were changed, something unexpected was modified.

- [ ] For each changed file, does the diff show only the changes specified
      in the detail spec? Nothing more, nothing less.

- [ ] Are there any unexpected changes to whitespace, comments, or
      unrelated lines? The apply step should be surgical.

- [ ] Check for any files that should NOT have changed:

  ```bash
  git diff source/index.html   # should be empty for most refactoring steps
  ```

### What to do if the diff is wrong

**A file was not changed:** The apply step may have failed to match the
"currently exists" pattern. Check `pipeline/raw-responses/<branch>/`
for the raw API response. If the model output is correct but was not
extracted, the filename comment convention may be missing.

**A file changed unexpectedly:** The affected files parser may have
picked up the file from a code block in the spec rather than from the
"Affected files" section. Check the scope document — if the file is not
in the affected list, this is a parser error. Restore the file with
`git checkout source/<path>`.

**Too many changes in a file:** The model may have made changes beyond
the spec. Compare the diff against the detail spec line by line. Revert
the extra changes manually.

---

## Using AI for Review

For Gates 1 and 2, paste the generated document into your chat session
(or include it alongside your project context) together with
`LAYER_CONVENTIONS.md` and ask the model to apply the checklist.

Useful prompts:

**For scope review:**
> Here is the generated scope analysis. Using the Gate 1 checklist from
> REVIEW_CHECKLIST.md, review it for correctness. Flag any files that
> may be missing from the affected list and any unaffected files that
> should be checked.

**For detail spec review:**
> Here is the detail spec for [filename]. Using the Gate 2 checklist
> from REVIEW_CHECKLIST.md, review it for correctness. Pay particular
> attention to whether "currently exists" matches the actual code and
> whether the dependency array alignment is correct.

The model will flag likely errors. You make the final call.
