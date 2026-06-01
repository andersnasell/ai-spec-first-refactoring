# Layer 4 Detail: js/todo/store/TodoLocalStorage.js

## Changes required

### Change 1 — Remove `dojo/_base/lang` from `define()` dependency array

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/lang',
	'dojo/has',
	'dojo/json',
	'dojo/store/util/QueryResults',
	'dojo/store/util/SimpleQueryEngine'
], function (declare, lang, has, json, QueryResults, SimpleQueryEngine) {
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dojo/has',
	'dojo/json',
	'dojo/store/util/QueryResults',
	'dojo/store/util/SimpleQueryEngine'
], function (declare, has, json, QueryResults, SimpleQueryEngine) {
```

**Why equivalent:** `lang` is no longer used anywhere in this file after Change 2 below. Removing it from the dependency array and the callback parameter list has no effect on runtime behaviour — the AMD loader simply does not fetch or bind the module. All other dependencies and their positional bindings are unchanged.

---

### Change 2 — Replace `lang.mixin(this, props)` with `Object.assign(this, props)`

**Currently exists:**
```js
		postscript: function (props) {
			lang.mixin(this, props);
		},
```

**Must become:**
```js
		postscript: function (props) {
			Object.assign(this, props);
		},
```

**Why equivalent:** `dojo/_base/lang.mixin(target, source)` copies all own enumerable properties from `source` onto `target` and returns `target`. `Object.assign(target, source)` has identical semantics for plain objects: it copies own enumerable string-keyed properties from each source object to the target and returns the target. The `props` argument here is a plain object of widget constructor parameters, so no prototype-walking, symbol keys, or non-enumerable properties are involved. The return value of `postscript` is unused, so the difference in return value (`lang.mixin` returns the target; `Object.assign` also returns the target) is irrelevant.

---

## Constraints for this file

- The AMD `define()` module format must be preserved exactly — this file is loaded by Dojo's AMD loader and cannot be converted to ES modules.
- No behaviour change is permitted. The Cypress score must remain 26/29.
- `lang` must not appear anywhere in the file after this change (neither in the dependency array, the callback signature, nor any function body).
- All other dependencies (`dojo/_base/declare`, `dojo/has`, `dojo/json`, `dojo/store/util/QueryResults`, `dojo/store/util/SimpleQueryEngine`) and all logic unrelated to `lang` must remain byte-for-byte identical.
- The `findIndex` polyfill, all store methods (`get`, `getIdentity`, `put`, `add`, `remove`, `query`), `_loadStorage`, `_saveStorage`, `storageId`, `idProperty`, and `queryEngine` are untouched.

---

## Verification

1. **Syntax check:** The file must parse without errors in a JavaScript engine (no `lang` references remain).
2. **Dependency count:** The `define()` array must contain exactly 5 strings; the callback must accept exactly 5 parameters in the same positional order.
3. **Functional equivalence:** Running the existing Cypress suite must still report 26/29 passing tests — `Object.assign` must correctly copy constructor props onto the store instance during `postscript`.
4. **No `lang` symbol:** A text search for `lang` in the file must return zero results.
5. **No other diffs:** A diff of the before/after file must show changes only on the two lines containing `'dojo/_base/lang'` in the dependency array, the `lang` parameter in the callback signature, and the `lang.mixin` call in `postscript` — nothing else.