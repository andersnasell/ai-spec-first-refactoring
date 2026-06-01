# Layer 4 Scope: Replace dojo/_base/lang with Native JavaScript Equivalents

## Change type
Refactoring

## Change request (original)
Replace dojo/_base/lang utility function usage with native JavaScript equivalents in all source files where they are used. Specifically: lang.hitch(scope, fn) → arrow functions or var self = this closures, lang.mixin(target, source) → Object.assign(target, source), lang.trim(str) → str.trim(), lang.isArray(arr) → Array.isArray(arr). Remove dojo/_base/lang from the define() dependency array of any file where it is no longer needed after these replacements. No behaviour change. Cypress score must remain 26/29.

## Scope analysis

### Affected files
| File | Reason |
|---|---|
| `source-dojo/js/todo/store/TodoLocalStorage.js` | Imports `dojo/_base/lang` (`lang`) in its `define()` array; `lang` usages must be replaced and the import removed. |
| `source-dojo/js/todo/widgets/CSSToggleWidget.js` | Imports `dojo/_base/lang` (`lang`) in its `define()` array; `lang` usages must be replaced and the import removed. |
| `source-dojo/js/todo/widgets/TodoEnter.js` | Imports `dojo/_base/lang` (`lang`) in its `define()` array; `lang` usages must be replaced and the import removed. |
| `source-dojo/js/todo/widgets/TodoEscape.js` | Imports `dojo/_base/lang` (`lang`) in its `define()` array; `lang` usages must be replaced and the import removed. |
| `source-dojo/js/todo/widgets/Todo.js` | Imports `dojo/_base/lang` (`lang`) in its `define()` array; `lang` usages must be replaced and the import removed. |
| `source-dojo/js/todo/widgets/Todos.js` | Imports `dojo/_base/lang` (`lang`) in its `define()` array; `lang` usages must be replaced and the import removed. |

### Unaffected files
| File | Reason |
|---|---|
| `source-dojo/js/main.js` | Does not import or use `dojo/_base/lang`; only configures the AMD loader. |
| `source-dojo/js/todo/computed.js` | Does not import `dojo/_base/lang`; its single dependency is `dojo/has`. |
| `source-dojo/js/todo/empty.js` | Stub module with no dependencies; no `lang` usage. |
| `source-dojo/js/todo/widgets/TodoFocus.js` | Does not import `dojo/_base/lang`; its dependencies are `dojo/_base/declare`, `dijit/_WidgetBase`, and `dijit/_FocusMixin` only. |
| `source-dojo/index.html` | Pure HTML/declarative markup; contains no `lang` calls and no `define()` block. |

## Layer 1 delta (behaviour changes)
No behaviour change — `lang.hitch`, `lang.mixin`, `lang.trim`, and `lang.isArray` are being replaced with semantically identical native equivalents (`arrow functions`/`var self`, `Object.assign`, `String.prototype.trim`, `Array.isArray`).

## Layer 2 delta (architecture changes)
No architectural decisions change — the persistence layer, reactive model, component boundaries, and inter-component communication patterns are all unaffected; only the internal implementation mechanism for utility operations within existing files is updated.