# Layer 4 Detail: js/todo/widgets/TodoEnter.js

## Changes required

### Change 1 — Remove `dojo/_base/lang` from the `define()` dependency array

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/lang',
	'dijit/_WidgetBase'
], function (declare, lang, _WidgetBase) {
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dijit/_WidgetBase'
], function (declare, _WidgetBase) {
```

**Why equivalent:** `lang` is no longer referenced anywhere in the module after Change 2. Removing it from both the dependency array and the factory-function parameter list leaves the AMD loader call correct and avoids loading an unused module. The remaining two dependencies (`dojo/_base/declare` and `dijit/_WidgetBase`) are still required and are unchanged.

---

### Change 2 — Replace `lang.hitch(this, function (event) { … })` with an arrow function

**Currently exists:**
```js
		postCreate: function () {
			this.inherited(arguments);
			this.on('keydown', lang.hitch(this, function (event) {
				if (event.keyCode === ENTER_KEY) {
					this.emit('change');
				}
			}));
		}
```

**Must become:**
```js
		postCreate: function () {
			this.inherited(arguments);
			this.on('keydown', (event) => {
				if (event.keyCode === ENTER_KEY) {
					this.emit('change');
				}
			});
		}
```

**Why equivalent:** `lang.hitch(scope, fn)` returns a new function that calls `fn` with `this` permanently bound to `scope`. An ES6 arrow function closes over the lexical `this` of its enclosing `postCreate` method, which is the widget instance — exactly the same binding that `lang.hitch(this, …)` was providing. There is no observable behaviour difference: `this.emit('change')` inside the arrow function refers to the same object as `this` in the `postCreate` body.

---

## Constraints for this file

- The `ENTER_KEY` constant, the `declare(_WidgetBase, {…})` class structure, the `postCreate` lifecycle hook, `this.inherited(arguments)`, and `this.on`/`this.emit` calls are all unchanged — this is a pure refactoring of the utility-function usage only.
- No ES module syntax (`import`/`export`) is introduced; the file remains an AMD `define()` module consistent with the rest of the Dojo application.
- The `/*jshint strict:false*/` comment is preserved as-is; it suppresses a linting warning related to `this.inherited(arguments)` and is unrelated to the `lang` removal.
- After this change, `dojo/_base/lang` must not appear anywhere in this file.

---

## Verification

1. **Dependency count:** The `define([…])` array must contain exactly two strings: `'dojo/_base/declare'` and `'dijit/_WidgetBase'`. The factory function must accept exactly two parameters: `declare` and `_WidgetBase`.
2. **No `lang` references:** A text search for `lang` in the file must return zero results.
3. **Arrow function present:** The `keydown` handler passed to `this.on` must be an arrow function `(event) => { … }`, not a `function` expression.
4. **Behavioural equivalence:** Running the existing Cypress suite must still score 26/29 — the Enter-key `change` event emission behaviour is identical before and after this change.
5. **Complete file** (for reference):

```js
define([
	'dojo/_base/declare',
	'dijit/_WidgetBase'
], function (declare, _WidgetBase) {
	// To use Dojo's super call method, inherited()
	/*jshint strict:false*/

	var ENTER_KEY = 13;

	/**
	 * Widget that emits `change` event when the element it is applied to gets an keydown event of enter key.
	 * Primary for IE which does not fire `change` event on `<input>` upon parent form's submission.
	 * @class TodoEnter
	 */
	return declare(_WidgetBase, {
		postCreate: function () {
			this.inherited(arguments);
			this.on('keydown', (event) => {
				if (event.keyCode === ENTER_KEY) {
					this.emit('change');
				}
			});
		}
	});
});
```