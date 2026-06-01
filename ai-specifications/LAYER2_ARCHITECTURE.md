# Layer 2: Framework-Agnostic Architecture

## ADR-1: State Management

**Decision:** The application uses a layered reactive state model with three distinct tiers:

1. **Individual item state** — each to-do item is a plain observable object with at minimum `id`, `title`, and `completed` properties.
2. **Collection state** — the list of to-do items is held in a reactive, observable array that notifies consumers when items are added, removed, or reordered.
3. **Derived/computed state** — values such as the count of remaining items, the plural title, and the current filter selection are derived from the above and never stored redundantly.

A single controller object (the root component or a dedicated store) owns the collection and exposes mutating operations (`add`, `update`, `remove`, `toggleAll`, `clearCompleted`) as named methods. UI components read state through reactive bindings and call these methods; they do not mutate state directly.

**Rationale:** Centralising mutation in one owner prevents inconsistent intermediate states and makes persistence straightforward (one place to write to storage). Derived values being computed rather than stored eliminates synchronisation bugs. The three-tier model reflects the natural domain: a list of items, the list itself, and aggregate summaries.

**Constraints:**
- Any implementation must expose at minimum: the reactive item array, a reactive filter/status value (`all` | `active` | `completed`), the count of active items, and a boolean indicating whether all items are complete.
- Mutation must only occur through the controller's named methods, not by direct property assignment from child components.
- Computed values must update automatically whenever their dependencies change, without manual cache invalidation.
- The filter/status value must be writable by the routing layer (see ADR-2).

**Confidence:** HIGH

---

## ADR-2: Routing

**Decision:** Client-side hash-based routing maps three URL fragments (`/`, `/active`, `/completed`) to a single reactive `status` property on the application state. The router's only job is to write this value when the URL changes; the rest of the application is route-agnostic.

There are no separate route-specific pages or components. The entire application renders from one root component tree; only the filtered view of the to-do list changes based on `status`.

**Rationale:** The TodoMVC specification requires hash-based URL filtering. Keeping the router's responsibility minimal (URL → one state property) decouples the routing mechanism from every other part of the application. A catch-all route handler ensures that any unrecognised path falls back gracefully.

**Constraints:**
- The router must respond to three routes: an empty/root route, `/active`, and `/completed`. A catch-all must also be registered.
- Each route handler must set `status` to the corresponding string value and trigger a filtered view re-render.
- Route handlers must be cleaned up when the owning component is destroyed to prevent memory leaks or stale callbacks.
- No component other than the routing initialisation logic should inspect the URL directly.

**Confidence:** HIGH

---

## ADR-3: Inter-Component Communication

**Decision:** Communication flows in one direction by default: the root controller passes reactive state and callbacks downward to child components as explicit props or bindings. Child components communicate upward exclusively by invoking callbacks or methods supplied by the parent — they never reach upward into the parent's state directly.

Two-way binding (a child reading *and* writing a parent-owned value) is used only for form input fields, where it represents a standard input control pattern rather than cross-component state sharing.

Value transformation between raw state and display format (e.g., converting a boolean to a CSS class name, converting a count to a pluralised title) is handled by small, pure converter/formatter functions rather than by embedding logic in templates.

**Rationale:** Unidirectional data flow makes it easy to trace where a change originated. Converter functions keep templates declarative and make transformation logic independently testable. Restricting two-way binding to input controls is a well-understood convention that prevents hidden state coupling.

**Constraints:**
- Parent-to-child communication must use props or reactive bindings, not global variables or direct child object access.
- Child-to-parent communication must use callbacks or events, not parent-state mutation.
- Converter/formatter functions must be pure (no side effects, deterministic output for a given input).
- Converters for at minimum the following transformations must exist: count → plural title string, boolean completed-all → checked state, filter status → CSS active-class indicator.

**Confidence:** HIGH

---

## ADR-4: Persistence Layer

**Decision:** All persistence is handled by an isolated storage module that implements a simple CRUD interface (`getAll`, `save`/`put`, `remove`, `query`) backed by `localStorage`. The module serialises items to JSON on write and deserialises on read. The rest of the application depends on this interface, not on the storage mechanism.

The storage module is responsible for assigning unique identifiers to new items and for filtering/querying items by their properties (specifically the `completed` flag).

On application startup, the controller reads the full item list from storage and populates the reactive collection. After any mutation, the affected item(s) are written back to storage.

**Rationale:** Encapsulating storage behind a CRUD interface means the backing store (localStorage, IndexedDB, a REST API) can be swapped without touching application logic. The TodoMVC spec requires persistence across page reloads; localStorage is the simplest in-browser mechanism.

**Constraints:**
- The storage interface must expose at minimum: a method to retrieve all items, a method to save or update a single item (upsert), a method to remove an item by ID, and a method to query items by filter criteria.
- Unique ID generation must occur inside the storage layer, not in UI components.
- The application must not call storage methods from inside template/render logic — only from controller methods.
- JSON serialisation/deserialisation must handle the case where localStorage is empty (return an empty array, not an error).

**Confidence:** HIGH

---

## ADR-5: Component Boundaries

**Decision:** The application is decomposed into the following components, each with a single responsibility:

| Component | Responsibility |
|---|---|
| **App / Root** | Owns all state, initialises routing, initialises persistence, renders header and main body |
| **Header / New Todo Input** | Captures new to-do text on Enter keypress and delegates creation to the root |
| **Todo List** | Renders a filtered list of `TodoItem` components driven by a reactive array |
| **TodoItem** | Renders one to-do row: checkbox, title, delete button; handles inline edit mode |
| **Footer** | Displays active item count, filter navigation links, and clear-completed button |
| **Filter Links** | Three navigation elements that set the URL hash and reflect the active filter |

CSS class toggling driven by reactive boolean properties (e.g., a `completed` class on a list item, an `editing` class during inline edit) is handled by a reusable pattern — a helper, composable, or base behaviour — rather than duplicated conditional logic in each component.

**Rationale:** These boundaries follow the TodoMVC reference design and separate input capture, list rendering, item interaction, and summary display into independently replaceable units. The CSS-toggle helper prevents repetitive conditional class logic and is the one cross-cutting behaviour shared across components.

**Constraints:**
- `TodoItem` must manage its own `editing` boolean locally (this is transient UI state, not domain state that needs to persist).
- `TodoItem` must emit a save event on blur or Enter from the edit input and a cancel event on Escape, rather than writing to the store directly.
- The `Todo List` component must accept a reactive filtered array (already filtered by status), not the full array plus a filter predicate — filtering is the controller's responsibility.
- Footer counts must be derived from reactive computed values, not recalculated in the template.

**Confidence:** HIGH

---

## ADR-6: File and Folder Structure

**Decision:** Source files are organised by role within a named application module namespace. The following top-level groupings are used:

```
<app-namespace>/
  main.js              # Entry point: bootstraps the framework, mounts root component
  Todos.js             # Root controller component (state owner)
  TodoLocalStorage.js  # Persistence layer (storage module)
  computed.js          # Derived-value utility (if the framework lacks a built-in)
  converters.js        # Pure value-transformation functions (plural, status, etc.)
  CSSToggleWidget.js   # Reusable CSS-class-toggle behaviour/mixin
  TodoItem.js          # Individual to-do row component
  index.html           # Application shell; mounts root component
  todo.css             # TodoMVC base styles
```

Separate template files are not used at this architectural level. Each component file contains or directly references its template.

**Rationale:** Flat, role-named files are easy to navigate in a small application. Grouping by application namespace (rather than by type across the whole project) keeps all to-do domain code co-located. Separating converters and computed utilities into their own files makes them independently testable.

**Constraints:**
- The storage module must be a standalone file with no dependency on any UI component.
- Converter functions must be in a file that has no dependency on the framework's component system (pure functions only).
- The entry point file must be the single location that wires together routing initialisation, storage initialisation, and root component mounting.
- Template markup must not be spread across multiple unrelated files; each component's template must be locatable from the component file.

**Confidence:** MEDIUM — the file count is small enough that structure is mainly convention; a target framework's file-per-component convention (e.g., `.vue` SFCs, `.tsx` files) may naturally alter this layout without violating the intent.

---

## ADR-7: Error Handling and Loading States

**Decision:** Because all data access is synchronous (localStorage reads and writes complete immediately), the application does not implement loading states, async error boundaries, or retry logic. Error handling is limited to defensive initialisation: if stored data is absent or unparseable, the application initialises with an empty to-do list.

CSS class toggling on reactive boolean properties handles all visual state transitions (completed strikethrough, editing mode highlight, hidden/visible toggle-all checkbox). These are not error states but normal UI state changes, and they are handled by the CSS-toggle pattern described in ADR-5.

**Rationale:** Adding loading and error states for a synchronous localStorage-backed app would be unnecessary complexity. The only realistic failure mode is a corrupted or absent localStorage entry, and an empty-list fallback is the correct user-visible behaviour.

**Constraints:**
- The storage module's read path must catch JSON parse exceptions and return an empty array rather than propagating the error.
- No component may render in an indeterminate state due to storage access — the root component must have a valid (possibly empty) item array before its first render.
- If the application is extended to use asynchronous storage in the future, loading and error states must be added at the storage-module boundary and surfaced through the reactive state model (a `loading` boolean and an `error` value), not via try/catch inside template logic.

**Confidence:** HIGH

---

## Portability Notes

The following are open decisions that Layer 2 deliberately leaves unresolved. A developer implementing this architecture in a specific framework must resolve each one and document it as a Layer 3 decision.

1. **Reactive primitive choice** — Which reactive primitive does the target framework use for observable objects and arrays? (e.g., `reactive()`/`ref()`, signals, observable classes, atoms.) The `Stateful` object and `StatefulArray` patterns from the source implementation must be replaced with the framework's canonical equivalent.

2. **Derived-value mechanism** — Does the target framework have a built-in computed/derived value primitive? If so, the `computed.js` utility is deleted entirely and replaced. If not (e.g., a minimal library), a similar utility must be written and its dependency-tracking semantics verified to match those described in ADR-1.

3. **Two-way binding for inputs** — How does the target framework express two-way binding on a text input? This affects the new-todo input (header) and the inline-edit input (TodoItem). The implementation must ensure the underlying value is updated on every keystroke, not only on blur.

4. **List rendering keying strategy** — How does the target framework identify list items for efficient re-rendering? The `id` property of each to-do item must be used as the key/track-by value. Confirm that the storage module always assigns a stable, unique `id` before the item enters the reactive array.

5. **Component lifecycle hook mapping** — The source implementation uses a phased widget lifecycle with distinct hooks for pre-render property setup, post-render DOM wiring, and post-children initialisation. The developer must map each of these to the target framework's equivalent hooks, paying particular attention to the distinction between "component's own DOM is ready" and "all child components are fully initialised."

6. **CSS class toggle pattern** — The `CSSToggleWidget` pattern (reactive boolean → `classList.toggle`) must be re-expressed in the target framework's idiomatic way. In most modern frameworks this is a conditional class binding (`:class`, `[class.x]`, `classList`) directly in the template. The separate helper class may not be needed at all.

7. **Router library selection** — The target framework will have a canonical routing library (or a recommended minimal hash-router). The developer must confirm that it supports: (a) hash-based URLs, (b) a catch-all/wildcard route, and (c) cleanup on component unmount. The route-handler body is always just one line: set the `status` state value.

8. **Entry-point bootstrapping** — How does the target framework mount the root component onto a DOM element? This replaces the source implementation's parser-scan approach entirely. The entry point file must call the framework's mount API and pass the root component and the target DOM node.

9. **localStorage persistence middleware vs. manual** — The developer must decide whether to use a framework-ecosystem persistence plugin (which automatically mirrors reactive state to localStorage) or to retain the explicit `TodoLocalStorage` service class pattern. Either is valid; the choice affects whether the storage module in ADR-4 is an explicit service or a transparent middleware layer.

10. **Converter/filter expression syntax** — Pure converter functions (pluralise, status-to-CSS-class) must be wired into templates. The target framework may expose these as template filters, template helper functions, computed properties within the component, or imported utility functions called inline. The developer must choose one consistent pattern and apply it to all converters.