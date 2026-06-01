# Change Request: Phase 1b — Replace dojo/_base/array with native array methods

## Request
Replace all dojo/_base/array usage (array.forEach, array.map, array.filter, array.indexOf, array.some, array.every) with native Array prototype methods in all source files where it is used. No behaviour change. Cypress score must remain 26/29.

## Context
Second modernisation step. Removes the dojo/_base/array utility dependency,
replacing each method with its native ES5 equivalent which has been available
in all browsers since IE9.

Native equivalents:
- array.forEach(arr, fn)  → arr.forEach(fn)
- array.map(arr, fn)      → arr.map(fn)
- array.filter(arr, fn)   → arr.filter(fn)
- array.indexOf(arr, val) → arr.indexOf(val)
- array.some(arr, fn)     → arr.some(fn)
- array.every(arr, fn)    → arr.every(fn)

Part of Phase 1 — modernising utility dependencies before migrating the
framework layer to Svelte 5. Each Phase 1 step is independently testable.

## Phase
Phase 1b of 5 (Modernise)

## Pass criterion
Cypress 26/29 — identical to baseline. No new failures, no fixed failures.
