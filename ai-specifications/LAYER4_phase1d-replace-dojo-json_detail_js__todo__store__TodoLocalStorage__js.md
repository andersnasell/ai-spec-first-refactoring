# Layer 4 Detail: source-dojo/js/todo/store/TodoLocalStorage.js

## Changes required

### Change 1 — Remove `dojo/json` from the `define()` dependency array and function parameter list

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/has',
	'dojo/json',
	'dojo/store/util/QueryResults',
	'dojo/store/util/SimpleQueryEngine'
], function (declare, has, json, QueryResults, SimpleQueryEngine) {
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dojo/has',
	'dojo/store/util/QueryResults',
	'dojo/store/util/SimpleQueryEngine'
], function (declare, has, QueryResults, SimpleQueryEngine) {
```

**Why equivalent:** `dojo/json` is only used in `_loadStorage` and `_saveStorage` (see Change 2). Removing it from the dependency array and the corresponding `json` parameter from the factory function signature eliminates the import entirely. The remaining parameters (`QueryResults`, `SimpleQueryEngine`) shift left by one position to stay aligned with their array entries — no other parameter is affected.

---

### Change 2 — Replace `json.parse()` with `JSON.parse()` in `_loadStorage`

**Currently exists:**
```js
		_loadStorage: function () {
			return json.parse(localStorage.getItem(this.storageId) || '[]');
		},
```

**Must become:**
```js
		_loadStorage: function () {
			return JSON.parse(localStorage.getItem(this.storageId) || '[]');
		},
```

**Why equivalent:** `dojo/json.parse()` is a thin wrapper around native `JSON.parse()` that adds no additional behaviour for the plain JSON strings produced by this application. The fallback `'[]'` already guarantees a parseable string, so the error-handling path through `dojo/json` is never exercised. The return value is identical in all cases.

---

### Change 3 — Replace `json.stringify()` with `JSON.stringify()` in `_saveStorage`

**Currently exists:**
```js
		_saveStorage: function (data) {
			localStorage.setItem(this.storageId, json.stringify(data));
		},
```

**Must become:**
```js
		_saveStorage: function (data) {
			localStorage.setItem(this.storageId, JSON.stringify(data));
		},
```

**Why equivalent:** `dojo/json.stringify()` delegates directly to native `JSON.stringify()` without modification for the plain object arrays this store serialises. The bytes written to `localStorage` are identical, so persistence behaviour is unchanged across page reloads.

---

## Constraints for this file

- All logic outside the three changed locations must remain byte-for-byte identical: `findIndex`, `postscript`, `get`, `getIdentity`, `put`, `add`, `remove`, `query`, and all JSDoc comments must not be altered.
- The `'use strict'` directive must be preserved.
- The `has.add('array-findindex-api', ...)` call and the polyfill implementation must not be touched.
- The `storageId`, `idProperty`, and `queryEngine` property declarations must remain unchanged.
- No new dependencies may be introduced; no existing dependencies other than `'dojo/json'` and its `json` parameter may be removed or reordered.

## Verification

1. **Textual check:** The string `'dojo/json'` must not appear anywhere in the file after the change.
2. **Textual check:** The identifier `json` (as a standalone variable reference) must not appear anywhere in the file after the change — confirm `json.parse` and `json.stringify` are gone and `JSON.parse` / `JSON.stringify` (capital J) are present in their places.
3. **Signature alignment:** Count the entries in the `define([...])` array (should be 4: `declare`, `has`, `QueryResults`, `SimpleQueryEngine`) and confirm they match the 4 parameters of the factory function in the same order.
4. **Behavioural check:** Run the Cypress test suite and confirm the score remains 26/29 (no regressions). The persistence tests (add a todo, reload, todo survives) must pass, confirming `JSON.parse`/`JSON.stringify` round-trip correctly against the existing `localStorage` data format.