# Layer 4 Scope: Replace dojo/when and dojo/Deferred with native Promise

## Change type
Refactoring

## Change request (original)
Replace dojo/when and dojo/Deferred with native Promise in Todo.js and Todos.js only. No behaviour change. Cypress score must remain 26/29.

## Scope analysis

### Affected files
| File | Reason |
|---|---|
| `source-dojo/js/todo/widgets/Todo.js` | Imports and uses `dojo/when` and `dojo/Deferred`; both must be removed from the `define([...])` dependency array and parameter list, and their usages replaced with native `Promise` equivalents. |
| `source-dojo/js/todo/widgets/Todos.js` | Imports and uses `dojo/when`; must be removed from the `define([...])` dependency array and parameter list, and its usages replaced with native `Promise` equivalents. |

### Unaffected files
| File | Reason |
|---|---|
| `source-dojo/index.html` | Declarative markup and data bindings only; no direct use of `dojo/when` or `dojo/Deferred`. |
| `source-dojo/js/main.js` | Entry-point loader configuration only; does not use `dojo/when` or `dojo/Deferred`. |
| `source-dojo/js/todo/computed.js` | Uses `dojo/Stateful.watch()` internally; has no dependency on `dojo/when` or `dojo/Deferred`. |
| `source-dojo/js/todo/empty.js` | No-op stub module; unrelated to async primitives. |
| `source-dojo/js/todo/store/TodoLocalStorage.js` | Synchronous localStorage implementation; does not import or use `dojo/when` or `dojo/Deferred`. |
| `source-dojo/js/todo/widgets/CSSToggleWidget.js` | CSS class toggling utility only; no async usage. |
| `source-dojo/js/todo/widgets/TodoEnter.js` | Keyboard event handler only; no async usage. |
| `source-dojo/js/todo/widgets/TodoEscape.js` | Keyboard event handler only; no async usage. |
| `source-dojo/js/todo/widgets/TodoFocus.js` | Focus management only; no async usage. |

## Layer 1 delta (behaviour changes)
No behaviour change — native `Promise` is API-compatible with the subset of `dojo/when` and `dojo/Deferred` used in these two files for synchronous-value wrapping and simple async chaining.

## Layer 2 delta (architecture changes)
No architectural decisions change — the persistence layer remains synchronous, and the refactoring affects only the async wrapper mechanism within two widget files without altering data flow, state ownership, or component boundaries.