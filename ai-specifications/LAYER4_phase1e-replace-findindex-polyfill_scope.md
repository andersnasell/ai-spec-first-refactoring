# Layer 4 Scope: Remove dojo/has feature detection and findIndex polyfill from TodoLocalStorage

## Change type
Refactoring

## Change request (original)
In source-dojo/js/todo/store/TodoLocalStorage.js only: remove the dojo/has feature detection and the custom findIndex polyfill function, replacing all findIndex(arr, fn, scope) calls with arr.findIndex(fn, scope). Remove dojo/has from the define() dependency array since it is only used for the findIndex feature detection. No behaviour change. Cypress score must remain 26/29.

## Scope analysis

### Affected files
| File | Reason |
|---|---|
| `source-dojo/js/todo/store/TodoLocalStorage.js` | This is the only file named in the change request. Requires: removal of `'dojo/has'` from the `define()` dependency array and corresponding `has` parameter, removal of the `has.add('array-findindex-api', ...)` feature-detection call, removal of the `findIndex(a, callback, thisObject)` polyfill function, and replacement of any `findIndex(arr, fn, scope)` call sites within the file with `arr.findIndex(fn, scope)`. |

### Unaffected files
| File | Reason |
|---|---|
| `source-dojo/js/main.js` | Entry point and loader configuration; no reference to the polyfill or `dojo/has` usage being removed. |
| `source-dojo/index.html` | Markup/template declarations only; no JavaScript logic related to `findIndex` or `dojo/has`. |
| `source-dojo/js/todo/computed.js` | Uses `dojo/has` independently for its own `object-is-api` feature detection; that usage is unrelated and untouched. |
| `source-dojo/js/todo/empty.js` | No-op stub module; unrelated to this change. |
| `source-dojo/js/todo/widgets/Todos.js` | Consumes `TodoLocalStorage` as a store but does not reference `findIndex` or the polyfill; its `define()` array is unchanged. |
| `source-dojo/js/todo/widgets/Todo.js` | Individual todo item widget; does not import or use `TodoLocalStorage` directly. |
| `source-dojo/js/todo/widgets/CSSToggleWidget.js` | CSS class toggle helper; entirely unrelated to storage or polyfills. |
| `source-dojo/js/todo/widgets/TodoEnter.js` | Keyboard event mixin; unrelated to storage. |
| `source-dojo/js/todo/widgets/TodoEscape.js` | Keyboard event mixin; unrelated to storage. |
| `source-dojo/js/todo/widgets/TodoFocus.js` | Focus behaviour mixin; unrelated to storage. |

## Layer 1 delta (behaviour changes)
No behaviour change — `Array.prototype.findIndex` is natively available in all environments targeted by this codebase, so removing the polyfill wrapper produces identical runtime results.

## Layer 2 delta (architecture changes)
No architectural decisions change — the storage module's CRUD interface and its role in ADR-4 are unchanged; only an internal implementation detail (a polyfill guard) is removed.