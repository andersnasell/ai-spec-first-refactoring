# Layer 4 Detail: source-dojo/js/todo/store/TodoLocalStorage.js

## Changes required

### Change 1 — Remove `dojo/has` from the `define()` dependency array and parameter list

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/has',
	'dojo/store/util/QueryResults',
	'dojo/store/util/SimpleQueryEngine'
], function (declare, has, QueryResults, SimpleQueryEngine) {
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dojo/store/util/QueryResults',
	'dojo/store/util/SimpleQueryEngine'
], function (declare, QueryResults, SimpleQueryEngine) {
```

**Why equivalent:** `dojo/has` was only used to implement the `findIndex` polyfill guard. Removing it from the dependency array and the corresponding `has` parameter from the factory function leaves the remaining dependencies (`declare`, `QueryResults`, `SimpleQueryEngine`) correctly aligned by position. No other code in this file references `has`.

---

### Change 2 — Remove the `has.add` feature-detection call and the `findIndex` polyfill function

**Currently exists:**
```js
	has.add('array-findindex-api', typeof Array.prototype.findIndex === 'function');

	function findIndex(a, callback, thisObject) {
		if (has('array-findindex-api')) {
			return a.findIndex(callback, thisObject);
		} else {
			for (var i = 0; i < a.length; i++) {
				if (callback.call(thisObject, a[i])) {
					return i;
				}
			}
			return -1;
		}
	}
```

**Must become:**
*(nothing — these lines are deleted entirely)*

**Why equivalent:** `Array.prototype.findIndex` is natively available in all targeted environments. The polyfill's fast path (`has('array-findindex-api')`) was simply calling `a.findIndex(callback, thisObject)` — identical to what the native call sites will do after this change. The fallback loop is therefore dead code. Removing both the feature-detection registration and the wrapper function produces identical runtime behaviour.

---

### Change 3 — Replace `findIndex(data, fn, this)` call in `get` with `data.findIndex(fn, this)`

**Currently exists:**
```js
		get: function (id) {
			var data = this._loadStorage();
			var index = findIndex(data, function (item) {
				return this.getIdentity(item) === id;
			}, this);
			if (index >= 0) {
				return data[index];
			}
		},
```

**Must become:**
```js
		get: function (id) {
			var data = this._loadStorage();
			var index = data.findIndex(function (item) {
				return this.getIdentity(item) === id;
			}, this);
			if (index >= 0) {
				return data[index];
			}
		},
```

**Why equivalent:** `data.findIndex(fn, thisArg)` is the native equivalent of the removed polyfill wrapper's fast path `a.findIndex(callback, thisObject)`. Semantics are identical.

---

### Change 4 — Replace `findIndex(data, fn, this)` call in `put` with `data.findIndex(fn, this)`

**Currently exists:**
```js
		put: function (object, options) {
			var id = options && options.id || this.getIdentity(object) || Math.random();
			var data = this._loadStorage();
			var index = findIndex(data, function (item) {
				return this.getIdentity(item) === id;
			}, this);
			data[index >= 0 ? index : data.length] = object;
			object[this.idProperty] = id;
			this._saveStorage(data);
			return id;
		},
```

**Must become:**
```js
		put: function (object, options) {
			var id = options && options.id || this.getIdentity(object) || Math.random();
			var data = this._loadStorage();
			var index = data.findIndex(function (item) {
				return this.getIdentity(item) === id;
			}, this);
			data[index >= 0 ? index : data.length] = object;
			object[this.idProperty] = id;
			this._saveStorage(data);
			return id;
		},
```

**Why equivalent:** Direct substitution of the polyfill wrapper with the native method; behaviour is identical.

---

### Change 5 — Replace `findIndex(data, fn, this)` call in `remove` with `data.findIndex(fn, this)`

**Currently exists:**
```js
		remove: function (id) {
			var data = this._loadStorage();
			var index = findIndex(data, function (item) {
				return this.getIdentity(item) === id;
			}, this);
			if (index < 0) {
				throw new Error('Object not found.');
			}
			data.splice(index, 1);
			this._saveStorage(data);
		},
```

**Must become:**
```js
		remove: function (id) {
			var data = this._loadStorage();
			var index = data.findIndex(function (item) {
				return this.getIdentity(item) === id;
			}, this);
			if (index < 0) {
				throw new Error('Object not found.');
			}
			data.splice(index, 1);
			this._saveStorage(data);
		},
```

**Why equivalent:** Direct substitution of the polyfill wrapper with the native method; behaviour is identical.

---

## Constraints for this file

- The leading comment `// TODO: Remove this file once Dojo provides this feature out-of-the-box.` must not be changed.
- The `'use strict';` directive must not be removed.
- All JSDoc comments must remain untouched.
- The `/*jshint newcap:false*/` inline directive in `query` must remain.
- The entire `declare(null, { … })` body — including `storageId`, `idProperty`, `queryEngine`, `_loadStorage`, `_saveStorage`, `postscript`, `get`, `getIdentity`, `put`, `add`, `remove`, and `query` — must remain structurally and behaviourally identical to the original, except for the three `findIndex(…)` → `.findIndex(…)` call-site changes.
- No new dependencies may be introduced into the `define()` array.
- The remaining three `define()` dependencies (`'dojo/_base/declare'`, `'dojo/store/util/QueryResults'`, `'dojo/store/util/SimpleQueryEngine'`) and their corresponding factory parameters (`declare`, `QueryResults`, `SimpleQueryEngine`) must remain in the same order.

---

## Verification

1. **Dependency array length:** The `define([…])` array must contain exactly 3 strings: `'dojo/_base/declare'`, `'dojo/store/util/QueryResults'`, `'dojo/store/util/SimpleQueryEngine'`.
2. **Factory parameter count:** The factory function signature must have exactly 3 parameters: `declare`, `QueryResults`, `SimpleQueryEngine`.
3. **No `has` references:** A text search for `has` (the identifier) in the file must return zero matches.
4. **No `findIndex` bare function:** A text search for `function findIndex` must return zero matches.
5. **Native `findIndex` call sites:** Exactly three occurrences of `.findIndex(` must appear in the file — one each in `get`, `put`, and `remove`.
6. **Cypress score:** Running the Cypress test suite must still report 26/29 passing tests (no regression).