# Layer 4 Detail: js/todo/widgets/CSSToggleWidget.js

## Changes required

### Change 1 — Remove `dojo/_base/array` AMD dependency and replace `array.forEach` with native `.forEach`

**Currently exists:**
```js
define([
	"dojo/_base/array",
	"dojo/_base/declare",
	"dojo/_base/lang",
	"dojo/dom-class",
	"dijit/_WidgetBase"
], function(array, declare, lang, domClass, _WidgetBase){
	return declare(_WidgetBase, {
		// ...

		_attrToDom: function(/*String*/ attr, /*String*/ value, /*Object?*/ commands){
			// summary:
			//		Handle widget attribute with classExists type.
			//		See dijit/_WidgetBase._attrToDom() for more details.

			var callee = arguments.callee;
			array.forEach((function(){ return lang.isArray(commands) ? commands.slice(0) : [commands]; })(arguments.length >= 3 ? commands : this.attributeMap[attr]), function(command){
				command.type != "classExists" ?
				 this.inherited("_attrToDom", lang.mixin([attr, value, command], {callee: callee})) :
				 domClass.toggle(this[command.node || "domNode"], command.className || attr, value);
			}, this);
		}
	});
});
```

**Must become:**
```js
define([
	"dojo/_base/declare",
	"dojo/_base/lang",
	"dojo/dom-class",
	"dijit/_WidgetBase"
], function(declare, lang, domClass, _WidgetBase){
	return declare(_WidgetBase, {
		// summary:
		//		Widget supporting widget attributes with classExists type.
		//		classExists type allows boolean value of an attribute to reflect existence of a CSS class in a DOM node in the widget.
		// example:
		//		In this example, the text will be bold when the check box is checked.
		// |		<html>
		// |			<head>
		// |				<script src="/path/to/dojo-toolkit/dojo/dojo.js" type="text/javascript"
		// |				 data-dojo-config="parseOnLoad: 1,
		// |				                   packages: [{name: 'todo', location: '/path/to/todo-package'}],
		// |				                   deps: ['dojo/parser', 'dojo/domReady!']"></script>
		// |				<style type="text/css">
		// |					.boldText {
		// |						font-weight: bold;
		// |					}
		// |				</style>
		// |			</head>
		// |			<body>
		// |				<script type="dojo/require">at: "dojox/mvc/at"</script>
		// |				<input id="checkbox" data-dojo-type="dijit/form/CheckBox">
		// |				<div data-dojo-type="todo/CssToggleWidget"
		// |				 data-dojo-props="_setBoldAttr: {type: 'classExists', className: 'boldText'},
		// |				                  bold: at('widget:checkbox', 'checked')">This text will be bold when above check box is checked.</div>
		// |			</body>
		// |		</html>

		_attrToDom: function(/*String*/ attr, /*String*/ value, /*Object?*/ commands){
			// summary:
			//		Handle widget attribute with classExists type.
			//		See dijit/_WidgetBase._attrToDom() for more details.

			var callee = arguments.callee;
			((function(){ return lang.isArray(commands) ? commands.slice(0) : [commands]; })(arguments.length >= 3 ? commands : this.attributeMap[attr])).forEach(function(command){
				command.type != "classExists" ?
				 this.inherited("_attrToDom", lang.mixin([attr, value, command], {callee: callee})) :
				 domClass.toggle(this[command.node || "domNode"], command.className || attr, value);
			}, this);
		}
	});
});
```

**Why equivalent:** `Array.prototype.forEach(callback, thisArg)` is a direct native equivalent of `dojo/_base/array.forEach(array, callback, thisArg)` for all standard array inputs. The IIFE produces a real `Array` instance in both the `lang.isArray` branch (`.slice(0)` returns a native array) and the single-element wrap branch (`[commands]` is a native array literal), so `.forEach` is always available on the result. The `thisArg` second parameter to `.forEach` preserves the same `this` context that was previously passed as the third argument to `array.forEach`. Removing `"dojo/_base/array"` from the dependency list and `array` from the factory parameter list keeps the remaining positional parameters (`declare`, `lang`, `domClass`, `_WidgetBase`) correctly aligned with their dependency strings.

---

## Constraints for this file

- Only the AMD dependency list, the factory function parameter list, and the single `array.forEach(...)` call are changed. All other code — the `declare` call, the `_attrToDom` body, the `lang.isArray` branch, the `domClass.toggle` call, the `this.inherited` call, and all inline comments — must remain byte-for-byte identical to the original.
- The factory parameter order must remain consistent with the dependency string order after removal: `declare` ← `"dojo/_base/declare"`, `lang` ← `"dojo/_base/lang"`, `domClass` ← `"dojo/dom-class"`, `_WidgetBase` ← `"dijit/_WidgetBase"`.
- No ES6+ syntax (arrow functions, `const`/`let`, template literals) may be introduced; the file must remain ES5-compatible to match the surrounding Dojo 1.x codebase.
- The `thisArg` second argument to the native `.forEach` call must be preserved so that `this` inside the callback correctly refers to the widget instance.

---

## Verification

1. **Dependency count check:** The AMD dependency array must contain exactly 4 strings; the factory function must accept exactly 4 parameters.
2. **No `array` identifier:** A text search for the word `array` in the output file should find zero occurrences (the parameter is gone, the call is gone).
3. **`.forEach` present:** The string `.forEach(` must appear exactly once in the file, on the line that was previously `array.forEach(`.
4. **Behavioural equivalence:** Load the application and verify the Cypress test suite still reports 26/29 passing — CSS class toggling (e.g., `completed` class on done items, `editing` class during inline edit) must function identically to before.
5. **No other diffs:** A `diff` of the old and new file should show changes only to the `define([...])` dependency array (removal of `"dojo/_base/array",`), the factory signature (removal of `array,`), and the `array.forEach(` call site (replacement with `(...).forEach(`). All other lines must be unchanged.