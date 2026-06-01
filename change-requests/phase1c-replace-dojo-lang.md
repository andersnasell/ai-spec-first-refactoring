# Change Request: Phase 1c — Replace dojo/_base/lang utilities with native JS

## Request
Replace dojo/_base/lang utility function usage with native JavaScript equivalents in all source files where they are used. Specifically: lang.hitch(scope, fn) → arrow functions or var self = this closures, lang.mixin(target, source) → Object.assign(target, source), lang.trim(str) → str.trim(), lang.isArray(arr) → Array.isArray(arr). Remove dojo/_base/lang from the define() dependency array of any file where it is no longer needed after these replacements. No behaviour change. Cypress score must remain 26/29.

## Context
Third modernisation step. Removes dojo/_base/lang utility dependencies,
replacing each with its native ES5/ES6 equivalent.

Native equivalents:
- lang.hitch(scope, fn)   → fn.bind(scope) or var self = scope; ... self.method()
- lang.mixin(target, src) → Object.assign(target, src)
- lang.trim(str)          → str.trim()
- lang.isArray(arr)       → Array.isArray(arr)

Note: lang.hitch is used extensively alongside dojox/mvc and dijit lifecycle
methods where this-context matters. The replacement must preserve this-context
exactly. In files where lang is still needed for other uses not covered above,
the import must be retained.

Part of Phase 1 — modernising utility dependencies before migrating the
framework layer to Svelte 5. Each Phase 1 step is independently testable.

## Phase
Phase 1c of 5 (Modernise)

## Pass criterion
Cypress 26/29 — identical to baseline. No new failures, no fixed failures.
