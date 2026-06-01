# Layer 4 Detail: js/todo/widgets/Todos.js

## Changes required

### Change 1 — Remove `dojo/_base/array` AMD dependency and parameter

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/array',
	'dojo/_base/lang',
	// ...
], function (declare,
	array,
	lang,
	// ...
) {
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/lang',
	// ...
], function (declare,
	lang,
	// ...
) {
```

**Why equivalent:** `dojo/_base/array` is only used for `array.indexOf`, `array.forEach` in `removeTodo`, `markAll`, and `clearCompletedTodos`. All of these are replaced by native equivalents in subsequent changes. Removing the AMD dependency string and its corresponding positional parameter eliminates the external dependency without changing behaviour.

---

### Change 2 — Replace `array.indexOf` with native `.indexOf` in `removeTodo`

**Currently exists:**
```js
		removeTodo: function (todo) {
			this.set('saving', true);
			var self = this;
			return Promise.resolve(this.removeStore(this.store.getIdentity(todo))).then(function () {
				self.set('saving', false);
				self.get('todos').splice(array.indexOf(self.get('todos'), todo), 1);
			}, function (e) {
				self.set('saving', false);
				throw e;
			});
		},
```

**Must become:**
```js
		removeTodo: function (todo) {
			this.set('saving', true);
			var self = this;
			return Promise.resolve(this.removeStore(this.store.getIdentity(todo))).then(function () {
				self.set('saving', false);
				self.get('todos').splice(self.get('todos').indexOf(todo), 1);
			}, function (e) {
				self.set('saving', false);
				throw e;
			});
		},
```

**Why equivalent:** `dojo/_base/array.indexOf(arr, item)` delegates to `Array.prototype.indexOf` when the value is a native array (which `StatefulArray` is array-like). The native `arr.indexOf(item)` call is functionally identical for object-reference comparison in all cases present here. `StatefulArray` inherits from `Array`, so `.indexOf` is available directly on the instance.

---

### Change 3 — Replace `array.forEach` with native `.forEach` in `markAll`

**Currently exists:**
```js
		markAll: function () {
			var current = this.get('areAllChecked');
			array.forEach(this.get('todos'), function (todo) {
				var old = todo.get('completed');
				if (old !== current) {
					todo.set('completed', current);
					this.saveTodo(todo, todo.get('title'), old);
				}
			}, this);
		},
```

**Must become:**
```js
		markAll: function () {
			var current = this.get('areAllChecked');
			this.get('todos').forEach(function (todo) {
				var old = todo.get('completed');
				if (old !== current) {
					todo.set('completed', current);
					this.saveTodo(todo, todo.get('title'), old);
				}
			}, this);
		},
```

**Why equivalent:** `dojo/_base/array.forEach(arr, fn, scope)` is equivalent to `arr.forEach(fn, scope)` for native arrays. The third argument (`this` as context) is supported by the native `Array.prototype.forEach` specification identically. `StatefulArray` inherits from `Array`, making `.forEach` directly callable on the instance.

---

### Change 4 — Replace `array.forEach` with native `.forEach` in `clearCompletedTodos`

**Currently exists:**
```js
		clearCompletedTodos: function () {
			array.forEach(this.get('todos').slice(), function (todo) {
				if (todo.get('completed')) {
					this.removeTodo(todo);
				}
			}, this);
		}
```

**Must become:**
```js
		clearCompletedTodos: function () {
			this.get('todos').slice().forEach(function (todo) {
				if (todo.get('completed')) {
					this.removeTodo(todo);
				}
			}, this);
		}
```

**Why equivalent:** `dojo/_base/array.forEach(arr, fn, scope)` is equivalent to `arr.forEach(fn, scope)`. The `.slice()` call produces a plain native `Array` snapshot (preventing mutation-during-iteration issues), and native `Array.prototype.forEach` accepts a `thisArg` as the second argument, matching the Dojo wrapper's third-argument context passing behaviour exactly.

---

## Constraints for this file

- The positional parameter order in the AMD `define` callback must be updated consistently: removing `array` as the second parameter shifts `lang` to position 1, `router` to position 2, and so on. All remaining parameters must align with their corresponding dependency strings.
- No other logic in the file changes — `computed`, router setup, `addTodo`, `saveTodo`, `replaceTodo`, and all converter objects are untouched.
- The `arrayProto` alias is not present in `Todos.js` (it appears in `computed.js`); no action needed here for that alias.
- `StatefulArray` exposes native `Array.prototype` methods directly (it extends `Array`), so `.indexOf`, `.forEach`, and `.slice` are all available without any polyfill or wrapper.

---

## Verification

1. **Dependency list length check:** Count the strings in the `define([...])` array — should be 18 (was 19; `'dojo/_base/array'` removed). Count the callback parameters — should be 14 named parameters (was 15; `array` removed), with the remaining unlisted imports (`Element`, `WidgetList`, `CSSToggleWidget`, `TodoEnter`) still present in the dependency array but not as named parameters, matching the original pattern.

2. **No `array.` references remain:** A text search for `array\.` in `Todos.js` must return zero results.

3. **`dojo/_base/array` not in dependency list:** A text search for `dojo/_base/array` in `Todos.js` must return zero results.

4. **Cypress score unchanged:** Running the full Cypress test suite must continue to report 26/29 passing — no behavioural regression from the substitution of `array.indexOf`, `array.forEach` with their native equivalents.

5. **`markAll` context preserved:** The `this` context argument passed as the second argument to `.forEach` in `markAll` and `clearCompletedTodos` must remain, ensuring `this.saveTodo` and `this.removeTodo` resolve correctly inside the callback.