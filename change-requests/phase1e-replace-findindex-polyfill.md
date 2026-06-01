# Change Request: Phase 1e — Replace findIndex polyfill with native Array.prototype.findIndex

## Request
In source-dojo/js/todo/store/TodoLocalStorage.js only: remove the dojo/has feature detection and the custom findIndex polyfill function, replacing all findIndex(arr, fn, scope) calls with arr.findIndex(fn, scope). Remove dojo/has from the define() dependency array since it is only used for the findIndex feature detection. No behaviour change. Cypress score must remain 26/29.

## Context
Fifth and final modernisation step. Removes the last Dojo utility dependency
from TodoLocalStorage.js — dojo/has is used only for feature-detecting
Array.prototype.findIndex, which has been natively available in all modern
browsers since 2015 (Chrome 45, Firefox 25, Safari 9, Edge 12).

After this change TodoLocalStorage.js will have no Dojo utility dependencies
— only dojo/_base/declare (the class system) and dojo/store utilities
(QueryResults, SimpleQueryEngine) which are part of the store interface
rather than general utilities.

Native equivalent:
  findIndex(arr, callback, thisObject) → arr.findIndex(callback, thisObject)

Array.prototype.findIndex accepts a thisArg as second argument, matching
the existing call sites exactly.

Part of Phase 1 — modernising utility dependencies before migrating the
framework layer to Svelte 5.

## Phase
Phase 1e of 5 (Modernise — final step)

## Pass criterion
Cypress 26/29 — identical to baseline. No new failures, no fixed failures.
