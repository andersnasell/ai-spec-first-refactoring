# Layer 4 Scope: Replace dojo/json with native JSON

## Change type
Refactoring

## Change request (original)
Replace all dojo/json usage with native JSON in all source files where it is used. Specifically: json.parse(str) → JSON.parse(str), json.stringify(obj) → JSON.stringify(obj). Remove dojo/json from the define() dependency array of any file where it is no longer needed after these replacements. No behaviour change. Cypress score must remain 26/29.

## Scope analysis

### Affected files
| File | Reason |
|---|---|
| `source-dojo/js/todo/store/TodoLocalStorage.js` | This is the only file in the module inventory that lists `'dojo/json'` as a dependency in its `define()` array (imported as `json`). The `json.parse()` and `json.stringify()` calls within `_loadStorage` and `_saveStorage` must be replaced with `JSON.parse()` and `JSON.stringify()`, and `'dojo/json'` plus its corresponding `json` parameter must be removed from the `define()` dependency array and function signature. |

### Unaffected files
| File | Reason |
|---|---|
| `source-dojo/index.html` | Contains no `dojo/json` import or usage; declarative widget markup only. |
| `source-dojo/js/main.js` | Loader configuration only; no `dojo/json` dependency declared or used. |
| `source-dojo/js/todo/computed.js` | Imports only `dojo/has`; no `dojo/json` dependency or JSON operations. |
| `source-dojo/js/todo/empty.js` | Stub module with no dependencies; no JSON usage. |
| `source-dojo/js/todo/widgets/CSSToggleWidget.js` | Imports `dojo/_base/declare`, `dojo/dom-class`, `dijit/_WidgetBase` only; no JSON usage. |
| `source-dojo/js/todo/widgets/TodoEnter.js` | Imports `dojo/_base/declare`, `dijit/_WidgetBase` only; no JSON usage. |
| `source-dojo/js/todo/widgets/TodoEscape.js` | Imports `dojo/_base/declare`, `dijit/_WidgetBase` only; no JSON usage. |
| `source-dojo/js/todo/widgets/TodoFocus.js` | Imports `dojo/_base/declare`, `dijit/_WidgetBase`, `dijit/_FocusMixin` only; no JSON usage. |
| `source-dojo/js/todo/widgets/Todo.js` | Imports Dojo widget and MVC modules only; no `dojo/json` dependency or JSON operations. |
| `source-dojo/js/todo/widgets/Todos.js` | Imports Dojo widget, router, MVC, and store modules only; no `dojo/json` dependency. JSON serialisation is delegated entirely to `TodoLocalStorage`. |

## Layer 1 delta (behaviour changes)
No behaviour change — `dojo/json` is a thin wrapper around native `JSON`; replacing it with direct `JSON` calls produces identical parse and serialisation results in all environments targeted by this codebase.

## Layer 2 delta (architecture changes)
No architectural decisions change — the persistence layer's CRUD interface (ADR-4) and its `localStorage` backing remain unchanged; only the internal serialisation mechanism is simplified.