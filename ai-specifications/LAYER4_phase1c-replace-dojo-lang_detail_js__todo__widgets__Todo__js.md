# Layer 4 Detail: js/todo/widgets/Todo.js

## Component specification

This is not a Svelte component — `Todo.js` in the Dojo source is a controller/widget class, but in the Svelte 5 migration it maps to a **Svelte component file** (`TodoItem.svelte`) per ADR-5 and ADR-6. However, the scope analysis specifies the output target as `js/todo/widgets/Todo.js`. Since the Layer 3 decisions establish this as a Dojo AMD module (not yet migrated to Svelte), the task here is to **refactor the existing Dojo module** by removing `dojo/_base/lang` dependencies.

---

## Changes required

### Change 1 — Remove `dojo/_base/lang` from the `define()` dependency array

**Currently exists:**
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

**Must become:**
```js
define([
	'dojo/_base/declare',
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
	Stateful,
	registry,
	_WidgetBase,
	_TemplatedMixin,
	_WidgetsInTemplateMixin,
	_InlineTemplateMixin,
	at,
	computed) {
```

**Why equivalent:** `dojo/_base/lang` provided `lang.hitch`, `lang.trim`, and similar utilities. All uses in this file are replaced with native equivalents in subsequent changes, making the import unnecessary. Removing it from both the dependency array and the factory parameter list keeps the positional argument binding correct.

---

### Change 2 — Replace `lang.hitch` in `invokeSaveEdits` with arrow functions

**Currently exists:**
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

**Must become:**
```js
		invokeSaveEdits: function () {
			// For handling input's blur event, make sure change event has been fired
			var self = this;
			return new Promise(function (resolve, reject) {
				setTimeout(function () {
					Promise.resolve(self.saveEdits()).then(resolve, reject);
				}, 0);
			});
		},
```

**Why equivalent:** `lang.hitch(scope, fn)` returns a new function that calls `fn` with `this` bound to `scope`. The replacement uses a `var self = this` closure capture, which is semantically identical: `self` holds the same reference that `lang.hitch` would have bound as `this`. A `var self` pattern is used rather than arrow functions because the outer function is a Dojo widget method defined with `function` keyword in a `declare` prototype object — keeping consistent style avoids any subtle `this`-binding surprises in the Dojo class system. The behaviour is identical: both inner callbacks reference the widget instance.

---

### Change 3 — Replace `lang.trim` in `saveEdits` with `String.prototype.trim()`

**Currently exists:**
```js
			var newTitle = lang.trim(this.target.get('title'));
```

**Must become:**
```js
			var newTitle = this.target.get('title').trim();
```

**Why equivalent:** `dojo/_base/lang.trim(str)` is documented as equivalent to `String.prototype.trim()` for all modern browsers. It existed as a compatibility shim for IE 8 and earlier. Since the native method is universally available in any environment running this codebase today, `str.trim()` is a direct drop-in replacement with identical semantics.

---

### Change 4 — Replace `lang.hitch` in `saveEdits` (two occurrences in the Promise chain)

**Currently exists:**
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

**Must become:**
```js
			if (blur || goAhead) {
				var self = this;
				progress = Promise.resolve(progress).then(function () {
					self.todosWidget.set('editedTodo', null);
				}, function (e) {
					self.todosWidget.set('editedTodo', null);
					throw e;
				});
			}
```

**Why equivalent:** Both `lang.hitch` calls bound `this` so the inner functions could reference `this.todosWidget`. The `var self = this` pattern captures the same reference. The two callback functions passed to `.then()` (fulfillment and rejection handlers) now close over `self` instead of relying on `lang.hitch`'s bound `this`. The Promise chain behaviour — clearing `editedTodo` on success and re-throwing on failure — is unchanged.

---

### Change 5 — Replace `lang.hitch` in `removeTodo`

**Currently exists:**
```js
		removeTodo: function () {
			return Promise.resolve(this.todosWidget.removeTodo(this.target)).then(lang.hitch(this, this.destroyRecursive));
		}
```

**Must become:**
```js
		removeTodo: function () {
			var self = this;
			return Promise.resolve(this.todosWidget.removeTodo(this.target)).then(function () {
				self.destroyRecursive();
			});
		}
```

**Why equivalent:** `lang.hitch(this, this.destroyRecursive)` produces a zero-argument function that calls `this.destroyRecursive()` with `this` bound to the widget. The replacement wraps the same call in an explicit anonymous function closed over `self`. Passing `this.destroyRecursive` directly (without hitch) would not work because `.then()` invokes the callback without a `this` context. The behaviour — `destroyRecursive()` called on the widget after the remove promise resolves — is identical.

---

## Complete refactored file

```js
define([
	'dojo/_base/declare',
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
	Stateful,
	registry,
	_WidgetBase,
	_TemplatedMixin,
	_WidgetsInTemplateMixin,
	_InlineTemplateMixin,
	at,
	computed) {
	// To use Dojo's super call method, inherited()
	/*jshint strict:false*/

	/**
	 * Todo item, which does the following:
	 * - instantiate the template
	 * - expose the model for use in the template
	 * - provide event handlers
	 * @class Todo
	 */
	return declare([_WidgetBase, _TemplatedMixin, _WidgetsInTemplateMixin, _InlineTemplateMixin], {
		startup: function () {
			this.inherited(arguments);
			if (!this.todosWidget) {
				throw new Error('this.todosWidget property should be there before this widgets starts up: ' + this);
			}
			this.own(computed(this, 'isEditing', function (editedTodo) {
				return editedTodo === this.target;
			}, at(this.todosWidget, 'editedTodo')));
		},

		editTodo: function () {
			this.set('originalTitle', this.target.get('title'));
			this.todosWidget.set('editedTodo', this.target);
		},

		invokeSaveEdits: function () {
			// For handling input's blur event, make sure change event has been fired
			var self = this;
			return new Promise(function (resolve, reject) {
				setTimeout(function () {
					Promise.resolve(self.saveEdits()).then(resolve, reject);
				}, 0);
			});
		},

		saveEdits: function (event) {
			var progress;
			var originalTitle = this.get('originalTitle');
			var newTitle = this.target.get('title').trim();
			var goAhead = this.get('isEditing') && newTitle !== originalTitle;
			var blur = !event;
			if (blur || goAhead) {
				this.target.set('title', newTitle);
			}
			if (goAhead) {
				if (newTitle) {
					progress = this.todosWidget.saveTodo(this.target, originalTitle, this.target.get('completed'));
				} else {
					progress = this.removeTodo();
				}
			}
			if (blur || goAhead) {
				var self = this;
				progress = Promise.resolve(progress).then(function () {
					self.todosWidget.set('editedTodo', null);
				}, function (e) {
					self.todosWidget.set('editedTodo', null);
					throw e;
				});
			}
			if (event && event.type === 'submit') {
				event.preventDefault();
			}
			return progress;
		},

		revertEdits: function () {
			if (this.get('isEditing')) {
				this.todosWidget.set('editedTodo', null);
				this.todosWidget.replaceTodo(this.target, new Stateful({
					id: this.target.get('id'),
					title: this.get('originalTitle'),
					completed: this.target.get('completed')
				}));
				this.destroyRecursive();
			}
		},

		toggleCompleted: function () {
			this.todosWidget.saveTodo(this.target, this.target.get('title'), !this.target.get('completed'));
		},

		removeTodo: function () {
			var self = this;
			return Promise.resolve(this.todosWidget.removeTodo(this.target)).then(function () {
				self.destroyRecursive();
			});
		}
	});
});
```

---

## Constraints for this file

- **No behaviour change:** The Cypress test score must remain 26/29. Every method must produce identical observable results to the original.
- **`var self` scoping:** `var self = this` is declared at the top of each method body that needs it, not at module scope, to avoid any cross-method state pollution. Each method is independent.
- **`var self` placement in `saveEdits`:** The `var self = this` declaration is placed just before the `if (blur || goAhead)` block that uses it rather than at the top of `saveEdits`. This is valid because `var` is function-scoped in JavaScript — hoisting means it is available throughout the function regardless of physical placement. Placing it near first use is a style choice that keeps the declaration close to its consumers. Either placement is correct.
- **`registry` parameter retained:** Although `registry` appears in the factory arguments without a corresponding usage in the visible code (it may be used by `_WidgetsInTemplateMixin` or other mixins implicitly), it is retained unchanged. This change touches only `lang` removal.
- **`/*jshint strict:false*/` retained:** This comment suppresses JSHint's strict-mode warning due to `this.inherited(arguments)` usage; it must not be removed.
- **No ES6 arrow functions in prototype methods:** The existing code style uses `function` declarations throughout the `declare` prototype object. Arrow functions are not used as method values to avoid breaking `this.inherited(arguments)` which relies on the Dojo class system's prototype chain walking. Arrow functions inside method bodies (as callbacks) would be acceptable but `var self` is used for consistency with the existing non-arrow style.

---

## Verification

1. **Static check:** Confirm `lang` does not appear anywhere in the output file (no `lang.hitch`, `lang.trim`, `lang.isArray`, `lang.mixin`).
2. **Static check:** Confirm `'dojo/_base/lang'` is absent from the `define([...])` array.
3. **Static check:** Confirm the factory function parameter list has no `lang` parameter and that positional alignment of remaining parameters (`declare`, `Stateful`, `registry`, …) is correct.
4. **Functional check:** Run the Cypress test suite; the score must be 26/29 (unchanged from before the refactor).
5. **Spot-test `invokeSaveEdits`:** Creating a todo, double-clicking to edit, then blurring the input should save the edit — this exercises the `setTimeout`/Promise path in `invokeSaveEdits`.
6. **Spot-test `saveEdits` trim:** Creating a todo with trailing spaces in the edit field should save with whitespace stripped — this exercises the `.trim()` replacement.
7. **Spot-test `removeTodo`:** Clicking the × button on a todo should remove it and call `destroyRecursive` — this exercises the Promise `.then` replacement in `removeTodo`.
8. **Spot-test `revertEdits`:** Pressing Escape while editing should restore the original title — this exercises `revertEdits` (which was not changed but confirms no regression).