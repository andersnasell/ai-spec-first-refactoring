# Layer 4 Detail: js/todo/widgets/CSSToggleWidget.js

## Changes required

### Change 1 — Remove `dojo/_base/lang` import and replace `lang.mixin` with `Object.assign`

**Currently exists:**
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
			(function(){ return Array.isArray(commands) ? commands.slice(0) : [commands]; })(arguments.length >= 3 ? commands : this.attributeMap[attr]).forEach(function(command){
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
	"dojo/dom-class",
	"dijit/_WidgetBase"
], function(declare, domClass, _WidgetBase){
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
			(function(){ return Array.isArray(commands) ? commands.slice(0) : [commands]; })(arguments.length >= 3 ? commands : this.attributeMap[attr]).forEach(function(command){
				command.type != "classExists" ?
				 this.inherited("_attrToDom", Object.assign([attr, value, command], {callee: callee})) :
				 domClass.toggle(this[command.node || "domNode"], command.className || attr, value);
			}, this);
		}
	});
});
```

**Why equivalent:**

Two changes are made in lockstep:

1. `"dojo/_base/lang"` is removed from the `define()` dependency array, and the corresponding `lang` parameter is removed from the factory function signature. The positions of the remaining parameters (`declare`, `domClass`, `_WidgetBase`) shift left by one to stay aligned with their dependency strings — no other parameter is affected.

2. The single use of `lang` in the method body, `lang.mixin([attr, value, command], {callee: callee})`, is replaced with `Object.assign([attr, value, command], {callee: callee})`. Both calls copy own enumerable properties from the second argument onto the first argument and return that first argument. The first argument here is an array-like object (array literal used as an arguments-list placeholder), and the second argument adds the non-index `callee` property to it. `Object.assign` performs exactly this operation natively in ES2015+, producing an identical result. No behaviour change occurs.

---

## Constraints for this file

- The `define()` dependency array and the factory function parameter list must remain in the same order and have the same length; removing `"dojo/_base/lang"` / `lang` at position index 1 requires shifting `domClass` and `_WidgetBase` (and their string keys) one position left.
- No other logic in `_attrToDom` changes: the IIFE, the `Array.isArray` branch, the `forEach` with `this` context, the `this.inherited` call path, and the `domClass.toggle` call path are all preserved verbatim.
- `arguments.callee` is intentionally retained — it exists in the original and this refactoring does not change the function into strict-mode code, so it remains valid in the AMD module wrapper.
- The file path is `source-dojo/js/todo/widgets/CSSToggleWidget.js` (output target `js/todo/widgets/CSSToggleWidget.js`); no rename occurs.

---

## Verification

1. **Dependency array length matches parameter count:** The `define()` array now has 3 entries (`"dojo/_base/declare"`, `"dojo/dom-class"`, `"dijit/_WidgetBase"`) and the factory function has exactly 3 parameters (`declare`, `domClass`, `_WidgetBase`). ✓

2. **No remaining `lang` references:** Search the file for `lang`; zero occurrences should be found. ✓

3. **`Object.assign` call is syntactically identical in shape to the removed `lang.mixin` call:** Both take `([attr, value, command], {callee: callee})` as arguments. ✓

4. **Cypress score unchanged (26/29):** Because the runtime behaviour of `Object.assign` is identical to `lang.mixin` for this invocation pattern, all existing test assertions that exercise CSS class toggling through `CSSToggleWidget` continue to pass without modification.

5. **No other files require changes as a result of this file's modification:** `CSSToggleWidget` exports the same `declare`-produced constructor; its public API surface is unchanged.