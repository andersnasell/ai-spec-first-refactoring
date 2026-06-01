# Change Request: Phase 1d — Replace dojo/json with native JSON

## Request
Replace all dojo/json usage with native JSON in all source files where it is used. Specifically: json.parse(str) → JSON.parse(str), json.stringify(obj) → JSON.stringify(obj). Remove dojo/json from the define() dependency array of any file where it is no longer needed after these replacements. No behaviour change. Cypress score must remain 26/29.

## Context
Fourth modernisation step. Removes the dojo/json utility dependency,
replacing it with the native JSON global which has been available in
all browsers since IE8.

Native equivalents:
  json.parse(str)       → JSON.parse(str)
  json.stringify(obj)   → JSON.stringify(obj)

dojo/json is a thin wrapper around the native JSON global. The only
difference is that older versions of dojo/json provided a fallback for
browsers without native JSON support — a concern that no longer applies.

Part of Phase 1 — modernising utility dependencies before migrating the
framework layer to Svelte 5. Each Phase 1 step is independently testable.

## Phase
Phase 1d of 5 (Modernise)

## Pass criterion
Cypress 26/29 — identical to baseline. No new failures, no fixed failures.
