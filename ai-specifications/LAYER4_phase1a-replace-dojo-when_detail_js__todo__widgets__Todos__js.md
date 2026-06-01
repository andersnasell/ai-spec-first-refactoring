# Layer 4 Detail: js/todo/widgets/Todos.js

## Changes required

### Change 1 — Remove `dojo/when` from dependency array and parameter list

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/array',
	'dojo/_base/lang',
	'dojo/router',
	'dojo/when',
	'dojo/Stateful',
	'dijit/_WidgetBase',
	'dijit/_TemplatedMixin',
	'dijit/_WidgetsInTemplateMixin',
	'dojox/mvc/_InlineTemplateMixin',
	'dojox/mvc/at',
	'dojox/mvc/getStateful',
	'dojox/mvc/StatefulArray',
	'dojox/mvc/StoreRefController',
	'../computed',
	'../store/TodoLocalStorage',
	'dojox/mvc/Element',
	'dojox/mvc/WidgetList',
	'./CSSToggleWidget',
	'./TodoEnter'
], function (declare,
	array,
	lang,
	router,
	when,
	Stateful,
	_WidgetBase,
	_TemplatedMixin,
	_WidgetsInTemplateMixin,
	_InlineTemplateMixin,
	at,
	getStateful,
	StatefulArray,
	StoreRefController,
	computed,
	TodoLocalStorage) {
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/array',
	'dojo/_base/lang',
	'dojo/router',
	'dojo/Stateful',
	'dijit/_WidgetBase',
	'dijit/_TemplatedMixin',
	'dijit/_WidgetsInTemplateMixin',
	'dojox/mvc/_InlineTemplateMixin',
	'dojox/mvc/at',
	'dojox/mvc/getStateful',
	'dojox/mvc/StatefulArray',
	'dojox/mvc/StoreRefController',
	'../computed',
	'../store/TodoLocalStorage',
	'dojox/mvc/Element',
	'dojox/mvc/WidgetList',
	'./CSSToggleWidget',
	'./TodoEnter'
], function (declare,
	array,
	lang,
	router,
	Stateful,
	_WidgetBase,
	_TemplatedMixin,
	_WidgetsInTemplateMixin,
	_InlineTemplateMixin,
	at,
	getStateful,
	StatefulArray,
	StoreRefController,
	computed,
	TodoLocalStorage) {
```

**Why equivalent:** `dojo/when` is removed from both the AMD dependency array (string at index 4) and the factory parameter list (parameter `when` at position 4). All remaining dependencies shift down by one position in the parameter list; their relative order is unchanged so all bindings remain correct. The `Stateful` parameter now occupies position 4, which matches `'dojo/Stateful'` at index 4 in the updated dependency array.

---

### Change 2 — Replace `when(this.addStore(data), ...)` with native `Promise.resolve(...).then(...).catch(...)`

**Currently exists:**
```js
		addTodo: function (event) {
			var ret;
			var title = lang.trim(this.get('newTodo'));
			if (title.length > 0) {
				this.set('saving', true);
				var data = {
					title: title,
					completed: false
				};
				ret = when(this.addStore(data), lang.hitch(this, function () {
					this.get('todos').push(new Stateful(data));
					this.set('newTodo', '');
					this.set('saving', false);
				}), lang.hitch(this, function (e) {
					this.set('saving', false);
					throw e;
				}));
			}
			event.preventDefault();
			return ret;
		},
```

**Must become:**
```js
		addTodo: function (event) {
			var ret;
			var title = lang.trim(this.get('newTodo'));
			if (title.length > 0) {
				this.set('saving', true);
				var data = {
					title: title,
					completed: false
				};
				ret = Promise.resolve(this.addStore(data)).then(lang.hitch(this, function () {
					this.get('todos').push(new Stateful(data));
					this.set('newTodo', '');
					this.set('saving', false);
				})).catch(lang.hitch(this, function (e) {
					this.set('saving', false);
					throw e;
				}));
			}
			event.preventDefault();
			return ret;
		},
```

**Why equivalent:** `dojo/when(value, onFulfilled, onRejected)` behaves identically to `Promise.resolve(value).then(onFulfilled).catch(onRejected)` when `value` is a synchronous result (as `addStore` returns from the synchronous `TodoLocalStorage` implementation). `Promise.resolve` lifts a plain value into a resolved promise, and the `.then`/`.catch` chain invokes the same callbacks in the same order with the same semantics. `lang.hitch` preserves the `this` binding exactly as before.

---

### Change 3 — Replace `when(this.putStore(data), ...)` with native `Promise.resolve(...).then(...).catch(...)`

**Currently exists:**
```js
		saveTodo: function (todo, originalTitle, originalCompleted) {
			this.set('saving', true);
			var data = lang.mixin({}, todo);
			delete data.isEditing;
			return when(this.putStore(data), lang.hitch(this, function () {
				this.set('saving', false);
			}), lang.hitch(this, function (e) {
				this.set('saving', false);
				todo.set('title', originalTitle);
				todo.set('completed', originalCompleted);
				throw e;
			}));
		},
```

**Must become:**
```js
		saveTodo: function (todo, originalTitle, originalCompleted) {
			this.set('saving', true);
			var data = lang.mixin({}, todo);
			delete data.isEditing;
			return Promise.resolve(this.putStore(data)).then(lang.hitch(this, function () {
				this.set('saving', false);
			})).catch(lang.hitch(this, function (e) {
				this.set('saving', false);
				todo.set('title', originalTitle);
				todo.set('completed', originalCompleted);
				throw e;
			}));
		},
```

**Why equivalent:** Same reasoning as Change 2. `putStore` is synchronous in `TodoLocalStorage`; `Promise.resolve` wraps the synchronous return value, and `.then`/`.catch` provide identical fulfillment and rejection handling as `dojo/when`'s second and third arguments. The rollback logic (`todo.set('title', originalTitle)` etc.) executes in the `.catch` handler exactly as it did in the `when` rejection callback.

---

### Change 4 — Replace `when(this.removeStore(...), ...)` with native `Promise.resolve(...).then(...).catch(...)`

**Currently exists:**
```js
		removeTodo: function (todo) {
			this.set('saving', true);
			return when(this.removeStore(this.store.getIdentity(todo)), lang.hitch(this, function () {
				this.set('saving', false);
				this.get('todos').splice(array.indexOf(this.get('todos'), todo), 1);
			}), lang.hitch(this, function (e) {
				this.set('saving', false);
				throw e;
			}));
		},
```

**Must become:**
```js
		removeTodo: function (todo) {
			this.set('saving', true);
			return Promise.resolve(this.removeStore(this.store.getIdentity(todo))).then(lang.hitch(this, function () {
				this.set('saving', false);
				this.get('todos').splice(array.indexOf(this.get('todos'), todo), 1);
			})).catch(lang.hitch(this, function (e) {
				this.set('saving', false);
				throw e;
			}));
		},
```

**Why equivalent:** Same reasoning as Changes 2 and 3. `removeStore` is synchronous; `Promise.resolve` wraps the result, and `.then`/`.catch` replicate the fulfillment/rejection semantics of `dojo/when` exactly. The `array.indexOf` splice in the success path runs in `.then` with the same timing guarantee.

---

## Constraints for this file

- The `when` identifier must not appear anywhere in the file after this change — not in the dependency array, parameter list, or function body.
- The `'dojo/when'` string must not appear anywhere in the dependency array.
- All other dependencies (`dojo/_base/declare`, `dojo/_base/array`, `dojo/_base/lang`, `dojo/router`, `dojo/Stateful`, all dijit and dojox imports, `../computed`, `../store/TodoLocalStorage`) must remain present and in their original relative order.
- The factory function parameter list must remain positionally aligned with the dependency array after the removal of index 4 (`'dojo/when'` / `when`).
- `lang.hitch` calls must not be altered — they are unrelated to the async primitive swap and must remain to preserve `this` binding in callbacks.
- No logic changes: the success and error paths in `addTodo`, `saveTodo`, and `removeTodo` must execute identically to before. The only change is the async wrapper mechanism.
- `Promise` is used as a global; no import or `require` call for it is needed (it is natively available in any browser environment targeted by this codebase, which already uses ES5+ syntax throughout).

---

## Verification

1. **Dependency array count:** Count the strings in the `define([...])` array — must be 19 (was 20; `'dojo/when'` removed).
2. **Factory parameter count:** Count the parameters in the `function(...)` — must be 15 (was 16; `when` removed). The 15 named parameters map to the first 15 of the 19 AMD strings; the last four (`'dojox/mvc/Element'`, `'dojox/mvc/WidgetList'`, `'./CSSToggleWidget'`, `'./TodoEnter'`) are side-effect-only imports with no corresponding parameter, which matches the original pattern.
3. **`when` identifier absent:** A text search for `when` in the file body (excluding comments) must return zero matches.
4. **`Promise.resolve` present:** A text search for `Promise.resolve` must return exactly three matches — one in `addTodo`, one in `saveTodo`, one in `removeTodo`.
5. **Positional alignment check:** `Stateful` (parameter 4, 0-indexed) must align with `'dojo/Stateful'` (dependency index 4, 0-indexed). `_WidgetBase` (parameter 5) must align with `'dijit/_WidgetBase'` (dependency index 5). And so on through `TodoLocalStorage` (parameter 15) aligning with `'../store/TodoLocalStorage'` (dependency index 15).
6. **Behavioural equivalence:** Running the Cypress test suite must continue to report 26/29 passing — no regressions in add, save, remove, markAll, or clearCompleted flows.