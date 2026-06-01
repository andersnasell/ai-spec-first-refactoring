# Layer 4 Detail: js/todo/widgets/TodoEscape.js

## Changes required

### Change 1 — Remove `dojo/_base/lang` import and replace `lang.hitch` with an arrow function

**Currently exists:**
```js
define([
	'dojo/_base/declare',
	'dojo/_base/lang',
	'dijit/_WidgetBase'
], function (declare, lang, _WidgetBase) {
	// To use Dojo's super call method, inherited()
	/*jshint strict:false*/

	var ESCAPE_KEY = 27;

	/**
	 * Widget that emits `escape` custom event when the element it is applied to gets an keydown event of escape key.
	 * @class TodoEscape
	 */
	return declare(_WidgetBase, {
		postCreate: function () {
			this.inherited(arguments);
			this.on('keydown', lang.hitch(this, function (event) {
				if (event.keyCode === ESCAPE_KEY) {
					this.emit('escape');
				}
			}));
		}
	});
});
```

**Must become:**
```js
define([
	'dojo/_base/declare',
	'dijit/_WidgetBase'
], function (declare, _WidgetBase) {
	// To use Dojo's super call method, inherited()
	/*jshint strict:false*/

	var ESCAPE_KEY = 27;

	/**
	 * Widget that emits `escape` custom event when the element it is applied to gets an keydown event of escape key.
	 * @class TodoEscape
	 */
	return declare(_WidgetBase, {
		postCreate: function () {
			this.inherited(arguments);
			this.on('keydown', (event) => {
				if (event.keyCode === ESCAPE_KEY) {
					this.emit('escape');
				}
			});
		}
	});
});
```

**Why equivalent:** `lang.hitch(this, function(event) { ... })` produces a function bound to `this`. An arrow function lexically captures `this` from the enclosing `postCreate` method call context, which is identical — `this` refers to the widget instance in both cases. The event handler behaviour (checking `event.keyCode === ESCAPE_KEY` and calling `this.emit('escape')`) is unchanged. Removing `'dojo/_base/lang'` from the `define()` dependency array and `lang` from the factory parameter list is safe because `lang` is no longer referenced anywhere in the module body.

---

## Constraints for this file

- The `define()` dependency array position of `'dijit/_WidgetBase'` shifts from index 2 to index 1; its corresponding factory parameter `_WidgetBase` shifts from the third argument to the second. These positions must remain in sync.
- No other `lang` methods (`lang.mixin`, `lang.trim`, `lang.isArray`) are used in this file, so no further replacements are needed.
- The `/*jshint strict:false*/` comment and the `ESCAPE_KEY` constant must be preserved exactly — they are not part of the `lang` removal.
- `this.inherited(arguments)` is a Dojo pattern for calling the superclass `postCreate`; it must not be altered.
- The Cypress test score must remain 26/29 — this change is purely structural and introduces no behaviour change.

---

## Verification

1. **Dependency array length:** `define([...])` now contains exactly two entries: `'dojo/_base/declare'` and `'dijit/_WidgetBase'`. The string `'dojo/_base/lang'` must not appear anywhere in the file.
2. **Factory parameter count:** The factory function signature is `function (declare, _WidgetBase)` — exactly two parameters, no `lang` parameter.
3. **No `lang.` references:** A search for `lang.` in the file returns zero results.
4. **Arrow function captures `this` correctly:** Because `postCreate` is called as a method on the widget instance, `this` inside `postCreate` is the widget instance. An arrow function defined within `postCreate` closes over that same `this`, so `this.emit('escape')` inside the arrow function correctly calls the widget's `emit` method — identical to the `lang.hitch` version.
5. **Functional equivalence:** Loading the application and pressing Escape while editing a to-do item should cancel the edit, confirming the keydown handler fires correctly. The Cypress suite's escape-key-related test cases must continue to pass.