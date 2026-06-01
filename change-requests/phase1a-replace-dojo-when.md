# Change Request: Phase 1a — Replace dojo/when with native Promise

## Request
Replace dojo/when and dojo/Deferred with native Promise in Todo.js and Todos.js only. No behaviour change. Cypress score must remain 26/29.

## Context
First modernisation step. Removes the Dojo async primitive dependency,
replacing it with the ES2015 native equivalent available in all modern
browsers without a polyfill.

The store (TodoLocalStorage) is synchronous — all store operations return
plain values. dojo/when wraps synchronous values into resolved promise-likes.
Native Promise.resolve() is the direct equivalent.

Part of Phase 1 — modernising utility dependencies before migrating the
framework layer to Svelte 5. Each Phase 1 step is independently testable.

## Phase
Phase 1a of 5 (Modernise)

## Pass criterion
Cypress 26/29 — identical to baseline. No new failures, no fixed failures.
