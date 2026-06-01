# Layer 4 Detail: js/todo/widgets/Todo.js

## Changes required

### Change 1 — Remove `dojo/when` from the dependency array and parameter list

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/lang',
	'dojo/when',
	'dojo/Deferred',
	'dojo/Stateful',
	'dijit/registry',
	'dijit/_WidgetBase',
	'dijit/_TemplatedMixin',
	'dijit/_WidgetsInTemplateMixin',
	'dojox/mvc/_InlineTemplateMixin',
	'dojox/mvc/at',
	'../computed',
	'dojox/mvc/Element',
	'./TodoEscape',
	'./TodoFocus'
], function (declare,
	lang,
	when,
	Deferred,
	Stateful,
	registry,
	_WidgetBase,
	_TemplatedMixin,
	_WidgetsInTemplateMixin,
	_InlineTemplateMixin,
	at,
	computed) {
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/lang',
	'dojo/Stateful',
	'dijit/registry',
	'dijit/_WidgetBase',
	'dijit/_TemplatedMixin',
	'dijit/_WidgetsInTemplateMixin',
	'dojox/mvc/_InlineTemplateMixin',
	'dojox/mvc/at',
	'../computed',
	'dojox/mvc/Element',
	'./TodoEscape',
	'./TodoFocus'
], function (declare,
	lang,
	Stateful,
	registry,
	_WidgetBase,
	_TemplatedMixin,
	_WidgetsInTemplateMixin,
	_InlineTemplateMixin,
	at,
	computed) {
```

**Why equivalent:** `dojo/when` and `dojo/Deferred` are removed from both the dependency string array and the factory function parameter list in lockstep. AMD requires these two lists to correspond positionally. Removing both entries from both lists (in the same positions — indices 2 and 3) preserves the correct positional mapping for all remaining parameters. `Stateful`, which was at index 4, now shifts to index 2, matching its new position in the dependency array.

---

### Change 2 — Replace `invokeSaveEdits` body: `Deferred` → native `Promise`

**Currently exists:**
```js
		invokeSaveEdits: function () {
			// For handling input's blur event, make sure change event has been fired
			var dfd = new Deferred();
			setTimeout(lang.hitch(this, function () {
				when(this.saveEdits(), function (data) {
					dfd.resolve(data);
				}, function (e) {
					dfd.reject(e);
				});
			}), 0);
			return dfd.promise;
		},
```

**Must become:**
```js
		invokeSaveEdits: function () {
			// For handling input's blur event, make sure change event has been fired
			return new Promise(lang.hitch(this, function (resolve, reject) {
				setTimeout(lang.hitch(this, function () {
					Promise.resolve(this.saveEdits()).then(resolve, reject);
				}), 0);
			}));
		},
```

**Why equivalent:** The original creates a `Deferred`, fires `saveEdits()` inside a `setTimeout` (to let the browser's change event flush first), then resolves or rejects the deferred based on the outcome of `saveEdits()`. `dojo/when` is used here only to normalise the return value of `saveEdits()` — which may be a plain value, a Dojo deferred, or `undefined` — into a thenable so that success/error callbacks can be attached uniformly.

`Promise.resolve(value)` performs exactly the same normalisation for native Promises: if `value` is already a Promise it is adopted as-is; if it is a plain value or `undefined` it becomes a resolved Promise. Wrapping the whole `setTimeout` body inside `new Promise(...)` gives an equivalent deferred handle. The `.then(resolve, reject)` pattern exactly mirrors the `when(promise, onFulfilled, onRejected)` two-callback form. `lang.hitch` is retained throughout to preserve the correct `this` context inside the arrow-function-less Dojo class body.

---

### Change 3 — Replace `when(progress, ...)` inside `saveEdits` → `Promise.resolve(...).then(...)`

**Currently exists:**
```js
			if (blur || goAhead) {
				progress = when(progress, lang.hitch(this, function () {
					this.todosWidget.set('editedTodo', null);
				}), lang.hitch(this, function (e) {
					this.todosWidget.set('editedTodo', null);
					throw e;
				}));
			}
```

**Must become:**
```js
			if (blur || goAhead) {
				progress = Promise.resolve(progress).then(lang.hitch(this, function () {
					this.todosWidget.set('editedTodo', null);
				}), lang.hitch(this, function (e) {
					this.todosWidget.set('editedTodo', null);
					throw e;
				}));
			}
```

**Why equivalent:** `dojo/when(value, onFulfilled, onRejected)` is semantically identical to `Promise.resolve(value).then(onFulfilled, onRejected)` when `value` is either a plain (possibly `undefined`) value or a thenable. In `saveEdits`, `progress` may be:

- `undefined` — when neither branch that assigns it is taken (e.g., not `goAhead` but it is `blur`)
- the return value of `this.todosWidget.saveTodo(...)` — a Dojo deferred/promise or a plain value
- the return value of `this.removeTodo()` — similarly a Dojo deferred/promise or plain value

`Promise.resolve(undefined)` produces a resolved Promise, so the `then` callbacks are invoked synchronously on the microtask queue — exactly as `dojo/when` behaves for non-deferred values. For deferred/promise values, both adopt the settlement of the wrapped value. The two `lang.hitch` callbacks are kept verbatim; the re-thrown error in the rejection handler preserves the rejection chain.

---

### Change 4 — Replace `when(this.todosWidget.removeTodo(...), ...)` in `removeTodo` → `Promise.resolve(...).then(...)`

**Currently exists:**
```js
		removeTodo: function () {
			return when(this.todosWidget.removeTodo(this.target), lang.hitch(this, this.destroyRecursive));
		}
```

**Must become:**
```js
		removeTodo: function () {
			return Promise.resolve(this.todosWidget.removeTodo(this.target)).then(lang.hitch(this, this.destroyRecursive));
		}
```

**Why equivalent:** This is the simplest usage of `dojo/when` in the file — a single success callback with no rejection handler. `Promise.resolve(value).then(onFulfilled)` is the exact native equivalent of `when(value, onFulfilled)`. `lang.hitch(this, this.destroyRecursive)` is retained to bind `this` correctly when `destroyRecursive` is invoked as a callback.

---

## Constraints for this file

- The AMD `define([...], function(...) {...})` wrapper must be preserved exactly — this is a Dojo 1.x AMD module and the loader requires the positional dependency/parameter correspondence.
- `dojo/when` and `dojo/Deferred` must not appear anywhere in the file after the change — not in the dependency array, not in the parameter list, not in any function body.
- No other imports, methods, or logic may be altered. The `startup`, `editTodo`, `saveEdits`, `revertEdits`, and `toggleCompleted` methods are unchanged (except for the `when(progress, ...)` substitution inside `saveEdits` described in Change 3).
- `lang.hitch` must be retained wherever it appears — removing it would break `this` context inside the factory function's non-arrow callbacks.
- The file must remain a valid AMD module loadable by Dojo's require system.
- Cypress score must remain 26/29 — no behavioural difference is permissible.

---

## Verification

1. **Syntax check:** Run `node --check js/todo/widgets/Todo.js` (or equivalent linter) — no parse errors.
2. **String search — removed identifiers:** `grep -n "dojo/when\|dojo/Deferred\|new Deferred\|= when(" js/todo/widgets/Todo.js` must return zero matches.
3. **String search — retained natives:** `grep -n "Promise.resolve\|new Promise" js/todo/widgets/Todo.js` must return exactly three matches (one per changed call site).
4. **Dependency array/parameter parity:** Count the strings in the `define([...])` array and the parameters in the `function(...)` signature — both counts must be equal (13 entries each after removal of the two Dojo async modules).
5. **Positional mapping spot-check:** Confirm `Stateful` is the third parameter and `'dojo/Stateful'` is the third dependency string.
6. **Functional test:** Run the Cypress suite against the application — all 26 currently passing tests must continue to pass; the 3 pre-existing failures must not change character.
7. **Blur-event sequencing:** Manually test editing a todo and clicking away (blur) — the edit must save correctly, confirming that the `setTimeout`-inside-`Promise` approach in `invokeSaveEdits` still defers execution past the change-event flush.