# Layer 4 Detail: js/todo/widgets/Todos.js

## Changes required

### Change 1 — Remove `dojo/_base/lang` import from `define()` dependency array

**Currently exists:**
```js
define([
	'dojo/_base/declare',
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

**Must become:**
```js
define([
	'dojo/_base/declare',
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

**Why equivalent:** `dojo/_base/lang` is no longer used after replacing all four of its call sites in this file. Removing it from the `define()` array and the factory function parameter list has no runtime effect — the AMD loader simply does not fetch or inject that module. All other dependencies and their positional parameter bindings remain correct because `lang` was the second entry; shifting all subsequent parameters left by one preserves their mapping.

---

### Change 2 — Replace `lang.hitch(this, fn)` in router registration with an arrow function

**Currently exists:**
```js
		this.own(router.register(/.*/, lang.hitch(this, function (event) {
			var table = {
				'/active': 'active',
				'/completed': 'completed'
			};
			this.set('status', table[event.newPath] || '');
		})));
```

**Must become:**
```js
		this.own(router.register(/.*/, (event) => {
			var table = {
				'/active': 'active',
				'/completed': 'completed'
			};
			this.set('status', table[event.newPath] || '');
		}));
```

**Why equivalent:** `lang.hitch(scope, fn)` returns a new function that calls `fn` with `this` permanently bound to `scope`. An arrow function closes over the lexical `this` of the enclosing `postMixInProperties` call, which is the same widget instance. The behaviour is identical: `this.set('status', ...)` operates on the correct object regardless of how `dojo/router` invokes the callback.

---

### Change 3 — Replace `lang.mixin(at(...), {each: true})` with `Object.assign(at(...), {each: true})` for `filteredTodos` computed dependency

**Currently exists:**
```js
			this.own(computed(this, 'filteredTodos', lang.hitch(this, function (completed, status) {
				var todos = this.get('todos');
				if (!status) {
					return todos;
				} else {
					var filteredTodos = [];
					for (var i = 0; i < completed.length; i++) {
						if (completed[i] === statusTable[status]) {
							filteredTodos.push(todos[i]);
						}
					}
					return filteredTodos;
				}
			}), lang.mixin(at(this.get('todos'), 'completed'), {each: true}), at(this, 'status')));
```

**Must become:**
```js
			this.own(computed(this, 'filteredTodos', (completed, status) => {
				var todos = this.get('todos');
				if (!status) {
					return todos;
				} else {
					var filteredTodos = [];
					for (var i = 0; i < completed.length; i++) {
						if (completed[i] === statusTable[status]) {
							filteredTodos.push(todos[i]);
						}
					}
					return filteredTodos;
				}
			}, Object.assign(at(this.get('todos'), 'completed'), {each: true}), at(this, 'status')));
```

**Why equivalent:** `lang.mixin(target, source)` copies own enumerable properties from `source` onto `target` and returns `target` — exactly what `Object.assign(target, source)` does. Both mutate and return the first argument. The `lang.hitch` is also replaced here with an arrow function for the same reason as Change 2.

---

### Change 4 — Replace `lang.mixin(at(...), {each: true})` with `Object.assign(at(...), {each: true})` for `remainingCount` computed dependency

**Currently exists:**
```js
			this.own(computed(this, 'remainingCount', function (completed) {
				var count = 0;
				for (var i = 0; i < completed.length; i++) {
					count += +!completed[i];
				}
				return count;
			}, lang.mixin(at(this.get('todos'), 'completed'), {each: true})));
```

**Must become:**
```js
			this.own(computed(this, 'remainingCount', function (completed) {
				var count = 0;
				for (var i = 0; i < completed.length; i++) {
					count += +!completed[i];
				}
				return count;
			}, Object.assign(at(this.get('todos'), 'completed'), {each: true})));
```

**Why equivalent:** Same as Change 3 — `lang.mixin` is a direct alias for `Object.assign`'s behaviour when called with two arguments. The compute function itself does not reference `this` so no `lang.hitch` replacement is needed here.

---

### Change 5 — Replace `lang.mixin(at(...), {each: true})` with `Object.assign(at(...), {each: true})` for `completedCount` computed dependency

**Currently exists:**
```js
			this.own(computed(this, 'completedCount', function (completed) {
				var count = 0;
				for (var i = 0; i < completed.length; i++) {
					count += +completed[i];
				}
				return count;
			}, lang.mixin(at(this.get('todos'), 'completed'), {each: true})));
```

**Must become:**
```js
			this.own(computed(this, 'completedCount', function (completed) {
				var count = 0;
				for (var i = 0; i < completed.length; i++) {
					count += +completed[i];
				}
				return count;
			}, Object.assign(at(this.get('todos'), 'completed'), {each: true})));
```

**Why equivalent:** Same as Changes 3 and 4. `lang.mixin` → `Object.assign`, two-argument form, same semantics.

---

### Change 6 — Replace `lang.trim(...)` in `addTodo` with `String.prototype.trim()`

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
				var self = this;
				ret = Promise.resolve(this.addStore(data)).then(function () {
					self.get('todos').push(new Stateful(data));
					self.set('newTodo', '');
					self.set('saving', false);
				}, function (e) {
					self.set('saving', false);
					throw e;
				});
			}
			event.preventDefault();
			return ret;
		},
```

**Must become:**
```js
		addTodo: function (event) {
			var ret;
			var title = this.get('newTodo').trim();
			if (title.length > 0) {
				this.set('saving', true);
				var data = {
					title: title,
					completed: false
				};
				var self = this;
				ret = Promise.resolve(this.addStore(data)).then(function () {
					self.get('todos').push(new Stateful(data));
					self.set('newTodo', '');
					self.set('saving', false);
				}, function (e) {
					self.set('saving', false);
					throw e;
				});
			}
			event.preventDefault();
			return ret;
		},
```

**Why equivalent:** `lang.trim(str)` was a cross-browser shim for `String.prototype.trim()`. All browsers that support the Dojo 1.x release range this codebase targets also support `String.prototype.trim()` natively. The result is identical whitespace removal from both ends of the string. The `var self = this` pattern and the `.then` callbacks are unchanged — they did not use `lang`.

---

### Change 7 — Replace `lang.mixin({}, todo)` in `saveTodo` with `Object.assign({}, todo)`

**Currently exists:**
```js
		saveTodo: function (todo, originalTitle, originalCompleted) {
			this.set('saving', true);
			var data = lang.mixin({}, todo);
			delete data.isEditing;
			var self = this;
			return Promise.resolve(this.putStore(data)).then(function () {
				self.set('saving', false);
			}, function (e) {
				self.set('saving', false);
				todo.set('title', originalTitle);
				todo.set('completed', originalCompleted);
				throw e;
			});
		},
```

**Must become:**
```js
		saveTodo: function (todo, originalTitle, originalCompleted) {
			this.set('saving', true);
			var data = Object.assign({}, todo);
			delete data.isEditing;
			var self = this;
			return Promise.resolve(this.putStore(data)).then(function () {
				self.set('saving', false);
			}, function (e) {
				self.set('saving', false);
				todo.set('title', originalTitle);
				todo.set('completed', originalCompleted);
				throw e;
			});
		},
```

**Why equivalent:** `lang.mixin({}, todo)` creates a shallow copy of `todo`'s own enumerable properties onto a new plain object and returns it. `Object.assign({}, todo)` is identical in semantics. The subsequent `delete data.isEditing` and `.putStore(data)` calls are unaffected.

---

## Constraints for this file

- The AMD `define()` module format must be preserved exactly — this is a Dojo 1.x source file and the loader infrastructure requires it.
- No other dependencies may be removed or reordered. Only `dojo/_base/lang` (second position in the array, `lang` second parameter) is removed.
- All `var self = this` patterns in `.then()` callbacks are intentional and must remain — those callbacks are regular `function` expressions where arrow-function conversion would be a separate, out-of-scope change.
- The `/*jshint strict:false*/` comment must remain in place.
- Behaviour must be identical: Cypress score must remain 26/29.

---

## Verification

1. **Static check:** `grep -n 'lang\.' js/todo/widgets/Todos.js` must return zero results after the change.
2. **Static check:** `grep -n 'dojo/_base/lang' js/todo/widgets/Todos.js` must return zero results.
3. **Parameter count check:** Count the strings in the `define([...])` array (17 entries after removal) and confirm the factory function has exactly 13 named parameters (`declare` through `TodoLocalStorage`) — the remaining four side-effect-only dependencies (`Element`, `WidgetList`, `CSSToggleWidget`, `TodoEnter`) are intentionally not named in the parameter list, consistent with the original.
4. **Runtime check:** Run the Cypress test suite; all 26 previously passing tests must continue to pass and no new failures must appear.
5. **Functional spot-check:** Load the app, add a todo with leading/trailing spaces (e.g., `"  buy milk  "`); confirm the saved title is `"buy milk"` (trim works). Add a todo, mark all complete, verify the toggle-all checkbox state updates (computed `areAllChecked` works). Filter by `/active` and `/completed` in the URL; verify correct items display (`lang.hitch` → arrow function works; `lang.mixin` → `Object.assign` works for `filteredTodos`).