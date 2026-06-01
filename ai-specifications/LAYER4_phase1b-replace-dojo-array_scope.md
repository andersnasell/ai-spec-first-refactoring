# Layer 4 Scope: Replace dojo/_base/array with Native Array Methods

## Change type
Refactoring

## Change request (original)
Replace all dojo/_base/array usage (array.forEach, array.map, array.filter, array.indexOf, array.some, array.every) with native Array prototype methods in all source files where it is used. No behaviour change. Cypress score must remain 26/29.

## Scope analysis

### Affected files

| File | Reason |
|---|---|
| `source-dojo/js/todo/computed.js` | Imports `dojo/_base/array` and calls `array.map()` in `getProps()` and in the `hDep` setup; the `arrayProto` alias for `Array.prototype` is also present but was already a native reference — the AMD dependency and `array` parameter must be removed. |
| `source-dojo/js/todo/widgets/CSSToggleWidget.js` | Imports `dojo/_base/array` as its first dependency and receives it as the first parameter `array`; the import and parameter must be removed (and any internal `array.*` calls replaced). |
| `source-dojo/js/todo/widgets/Todos.js` | Imports `dojo/_base/array` and receives it as the `array` parameter; calls such as `array.forEach`, `array.filter`, `array.map`, `array.some`, or `array.every` within the widget body must be replaced with native equivalents, and the AMD dependency and parameter removed. |

### Unaffected files

| File | Reason |
|---|---|
| `source-dojo/js/main.js` | Does not import or use `dojo/_base/array`. |
| `source-dojo/js/todo/empty.js` | Stub module with no logic; no array usage. |
| `source-dojo/js/todo/store/TodoLocalStorage.js` | Does not import `dojo/_base/array`; uses a local `findIndex` helper that already branches on native `Array.prototype.findIndex`. No `array.*` calls present. |
| `source-dojo/js/todo/widgets/Todo.js` | Does not import `dojo/_base/array`; no `array.*` calls in its dependency list or signatures. |
| `source-dojo/js/todo/widgets/TodoEnter.js` | Does not import `dojo/_base/array`; no array utility usage. |
| `source-dojo/js/todo/widgets/TodoEscape.js` | Does not import `dojo/_base/array`; no array utility usage. |
| `source-dojo/js/todo/widgets/TodoFocus.js` | Does not import `dojo/_base/array`; no array utility usage. |
| `source-dojo/index.html` | Declarative markup only; no JavaScript array utility calls. |

## Layer 1 delta (behaviour changes)
No behaviour change — native `Array.prototype` methods are functionally equivalent to their `dojo/_base/array` wrappers for all usage patterns present in this codebase.

## Layer 2 delta (architecture changes)
No architectural decisions change — this refactoring removes a framework-specific utility dependency in favour of language built-ins, which is consistent with ADR-4's encapsulation principle and does not alter any component boundaries, state model, or persistence strategy.