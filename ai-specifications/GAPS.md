# GAPS.md — Gap Report for TodoMVC Dojo → Modern Framework Migration

---

## Critical Gaps

Gaps that **must be resolved** before reconstruction can proceed without risking incorrect behaviour.

---

### CG-1: Exact `localStorage` Key and Serialisation Format

**What is unknown:** The specific key name used to store todos in `localStorage` (e.g., `"todos-dojo"`, `"todos"`, `"todo-app"`) and the exact JSON structure persisted per item (field names, whether any Dojo-internal metadata is serialised alongside `id`/`label`/`completed`).

**Why it matters:** If the new implementation uses a different key or a different field name (e.g., `title` vs `label`), existing users' persisted data will be silently lost on first load. The storage module is described as using `idProperty` and `SimpleQueryEngine` — if the stored field name differs from `title` (now confirmed by source inspection), the reactive bindings throughout the app will be named incorrectly.

**Information source:** Inspect `TodoLocalStorage.js` source, particularly: `idProperty` value, the property names read/written in `put`/`add`/`get`, and any `localStorage.setItem` key string literal.

---

### CG-2: Unique ID Generation Strategy

**What is unknown:** How new IDs are assigned — timestamp (`Date.now()`), an auto-incrementing counter stored in `localStorage`, a UUID library, or something else. Also unknown: whether the counter/seed is persisted separately or derived from the existing items on load.

**Why it matters:** ADR-4 says "Unique ID generation must occur inside the storage layer." If the reconstruction uses a different strategy (e.g., `Date.now()` when the original used a counter), items added to a pre-existing persisted list could receive colliding or out-of-sequence IDs. IDs are also the list-rendering key (Portability Note 4), so instability here corrupts re-render keying.

**Information source:** Inspect `TodoLocalStorage.js` `add()` method and any counter/seed state variable.

---

### CG-3: Exact Route Pattern Strings Registered with `dojo/router`

**What is unknown:** The precise pattern strings registered — whether they are `"/"`, `""`, `"/active"`, `"/completed"`, or without leading slash (`"active"`, `"completed"`), and what the catch-all pattern looks like (e.g., `"/*"`, `"/.*"`, an empty string, or a separate `else` handler).

**Why it matters:** Hash-router implementations differ in whether leading slashes are required. A mismatch between the registered pattern and the `<a href="#/active">` links in the HTML would cause the filter never to activate. The catch-all pattern determines what `status` value is set for unrecognised hashes (Business Rule 13).

**Information source:** Inspect `Todos.js` `postMixInProperties` (or wherever the router is initialised) for `router.register(pattern, handler)` calls.

---

### CG-4: `data-dojo-attach-point` Names and Template Structure

**What is unknown:** The actual DOM structure inside each widget's inline template, including: which nodes have `data-dojo-attach-point` names, which have `data-dojo-attach-event` bindings, and what CSS classes or element types are used. The HTML file is the only source of this information and is not directly represented in any extracted layer.

**Why it matters:** Every `data-dojo-attach-point` becomes a `ref` in the new framework. Every `data-dojo-attach-event` becomes an event binding. Without knowing these names and the DOM structure, the component templates cannot be reconstructed. This affects `TodoItem`, `Todos`, `CSSToggleWidget`, and the header/footer sections.

**Information source:** Inspect `index.html` for all `<script type="dojo/html">` or inline template blocks and all `data-dojo-attach-*` attributes.

---

### CG-5: `at()` Binding Targets and Property Names in `data-dojo-props`

**What is unknown:** The exact `at(target, 'propertyName')` expressions in `data-dojo-props` for each widget — specifically which model object and property each widget property is bound to, and whether bindings are one-way or two-way.

**Why it matters:** These are the reactive wiring of the entire application. Without knowing what is bound to what, it is impossible to reconstruct the component props/v-model bindings, computed dependencies, or event handlers. This is identified in Layer 3 Decision 4 as "the highest-impact migration surface."

**Information source:** Inspect `index.html` for all `data-dojo-props` attribute values containing `at(...)` calls.

---

### CG-6: `converters.js` — Exact Converter Function Signatures and Logic

**What is unknown:** The exact implementation of `emptyConverter`, `pluralizeConverter`, and `statusConverter` — specifically what inputs they accept, what they return, and whether they are stateless pure functions or objects with `format`/`parse` methods (the dojox/mvc converter interface requires `format(value)` and optionally `parse(value)`).

**Why it matters:** `pluralizeConverter` must produce "1 item left" vs "N items left" (Business Rule 8). `statusConverter` controls which filter link is highlighted (CSS active class). `emptyConverter` controls visibility of sections. If the signatures differ from what the new implementation assumes, the UI will silently display wrong values.

**Information source:** Inspect `todo/converters.js` directly.

---

### CG-7: `CSSToggleWidget` — Which Properties Are Mapped to Which CSS Classes on Which Nodes

**What is unknown:** The `attributeMap` entries that use `type: 'classExists'` — specifically which reactive boolean properties on which widgets map to which CSS class names on which DOM nodes (e.g., does `completed: true` toggle `class="completed"` on the `<li>` element of `TodoItem`?).

**Why it matters:** Without knowing the full `attributeMap`, CSS class toggling cannot be reproduced. The wrong class on the wrong element or a missing class toggle will cause incorrect visual states (e.g., strikethrough not appearing, editing highlight not activating).

**Information source:** Inspect `CSSToggleWidget.js` and any subclass that defines `attributeMap` with `classExists` entries (likely `TodoItem.js` and `Todos.js`).

---

### CG-8: Edit Exclusivity Implementation Mechanism

**What is unknown:** How Business Rule 10 ("only one item in editing mode at a time") is enforced. It is unclear whether: (a) the `editing` state is held globally on the `Todos` controller and only one item ID is stored, (b) each `TodoItem` holds its own `editing` boolean and a sibling-cancellation mechanism exists, or (c) the rule is implicitly enforced by UI structure (blur on one input triggers save before another opens).

**Why it matters:** Layer 1 states this rule but Layer 2 ADR-5 says `TodoItem` manages its own `editing` boolean locally. If the original enforces it via a central state (e.g., `editingId` on `Todos`), reconstructing it as purely local state in `TodoItem` will break this rule.

**Information source:** Inspect `TodoItem.js` and `Todos.js` for any shared `editing` state or cross-item communication on double-click.

---

## Non-Critical Gaps

Gaps where a reasonable default exists and can be assumed for reconstruction.

---

### NCG-1: `localStorage` Key Name

**What is unknown:** The exact string key.
**Assumed default:** `"todos-dojo"` — following the TodoMVC convention of `todos-{framework}`. If interoperability with existing persisted data is not required, `"todos"` is also acceptable. **Reconstruction will use `"todos-dojo"` unless overridden.**

---

### NCG-2: Item Field Name — `label` vs `title`

**What is unknown:** Whether the stored text property is called `label` (as used throughout Layers 2 and 3) or `title` (the TodoMVC JS convention).
**Assumed default:** `"title"` — all extracted layers use this term consistently. If inspection reveals `"title"`, all bindings must be renamed.

---

### NCG-3: New-Item Input — Exact Keypress Event Handling

**What is unknown:** Whether the Enter-key handler is on `keydown`, `keypress`, or `keyup`, and whether the key is checked by `event.key === 'Enter'`, `event.keyCode === 13`, or both.
**Assumed default:** `keydown` with `event.key === 'Enter'` — modern standard. The Dojo original likely used `keypress` + `keyCode`, but the behaviour (Layer 1, Action 1) is unambiguous. Any of these produces correct behaviour.

---

### NCG-4: Edit Input Blur-vs-Enter Save Ordering

**What is unknown:** When both blur and Enter fire in sequence (user presses Enter in the edit field), does the handler guard against double-saves?
**Assumed default:** A saved flag or by-convention approach (Enter sets value then blurs, blur handler no-ops on empty edit state). Standard TodoMVC pattern; safe to implement with a simple `editing` boolean guard.

---

### NCG-5: `computed.js` — Whether Array-Change Granularity Matters

**What is unknown:** Whether the `dep.each` / `watchElements` mechanism in `todo/computed.js` tracks individual array element changes or fires on any array mutation.
**Assumed default:** Modern framework built-ins (Vue `computed`, MobX `computed`) handle array reactivity correctly at the collection level. The `computed.js` module is replaced entirely; granularity is the framework's concern.

---

### NCG-6: `StoreRefController` Initialisation Order

**What is unknown:** Whether `addStore` is called in `postMixInProperties` or `postCreate`, and whether the store is populated before or after the `WidgetList` binding is established.
**Assumed default:** Storage is read synchronously in the controller constructor/setup before the reactive array is exposed to child components (consistent with ADR-7: "root component must have a valid item array before its first render"). Reconstruction follows this constraint regardless of original ordering.

---

### NCG-7: Footer "Clear Completed" Button Conditional Rendering vs. CSS Hide

**What is unknown:** Whether the "Clear completed" button is conditionally rendered (added/removed from the DOM) or always present but shown/hidden via CSS (`display: none` / `visibility`).
**Assumed default:** Conditional rendering — this is the idiomatic approach in all modern frameworks and aligns with Business Rule 7. The Dojo original likely used a `classExists` toggle for `hidden`; reconstruction uses conditional rendering.

---

### NCG-8: Plural Rule — Count Zero

**What is unknown:** Layer 1 Business Rule 8 and Edge Case 11 specify "0 items left" uses plural. Whether the original `pluralizeConverter` hard-codes this or uses a general `count !== 1 ? 'items' : 'item'` rule.
**Assumed default:** `count !== 1 ? 'items' : 'item'` — the standard English pluralisation rule, which correctly handles 0 as plural.

---

## Layer-Specific Gaps

### Gaps Affecting Layer 1 (Behavioural Specification) Only

- **CG-8** (edit exclusivity implementation) — the *behaviour* is specified (one editor at a time) but the mechanism is unknown. Layer 1 is complete on the *what*; the gap is entirely in how to implement it.

### Gaps Affecting Layer 2 (Framework-Agnostic Architecture) Only

- **NCG-5** (`computed.js` array granularity) — Layer 2 Portability Note 2 explicitly defers this to the target framework. No gap in Layer 2 itself; only relevant when filling in Layer 3.
- **NCG-6** (store initialisation order) — Layer 2 ADR-7 specifies the constraint (valid array before first render) but does not prescribe the ordering mechanism. Gap is in implementation sequencing, not architecture.

### Gaps Affecting Layer 3 (Framework-Specific Implementation) Only

- **CG-3** (exact route pattern strings) — purely a Dojo `router.register()` detail.
- **CG-7** (`attributeMap` / `classExists` entries) — entirely a `CSSToggleWidget` / Dijit mechanism with no Layer 1 or Layer 2 representation.
- **NCG-3** (keypress event type) — implementation detail only.
- **NCG-4** (blur/Enter guard) — implementation detail only.
- **NCG-7** (conditional render vs CSS hide) — implementation detail only.

### Gaps Affecting Both Layer 1 and Layer 3

- **CG-1** (`localStorage` key/format) — Layer 1 specifies persistence survives reload; Layer 3 must implement the exact mechanism. A wrong key breaks Layer 1's persistence requirement.
- **CG-2** (ID generation) — Layer 1 requires stable, unique IDs (list ordering, re-render keying); Layer 3 must generate them correctly.
- **CG-4** (template structure / attach-points) — Layer 1 specifies every user interaction; Layer 3 must wire the DOM events. Without knowing the DOM structure, neither the interactions nor the bindings can be correctly reconstructed.
- **CG-5** (`at()` binding targets) — Layer 1 specifies all reactive display rules; Layer 3 implements them as bindings. A wrong binding breaks a display rule.
- **CG-6** (converter signatures) — Layer 1 specifies display formats (plural labels, filter highlights, visibility); Layer 3 implements them as converters.

---

## Unrecoverable

The following information is permanently lost and cannot be recovered from source code inspection, documentation, or any other artifact. They are acknowledged here and will not block reconstruction.

1. **Original developer intent for `dojox/mvc` over alternatives.** Why `dojox/mvc` was chosen over Backbone, early Angular, or plain Dojo `dojo/Stateful` without the MVC layer. The architectural decision is captured; the human rationale is not.

2. **Historical revision sequence.** The order in which features were added, what the application looked like at earlier stages, which bugs were fixed, and what refactors occurred. Git history (if it exists) is the only possible source; it is not available here.

3. **Rationale for inline templates over external `.html` files.** Layer 3 Decision 10 explains the mechanism but acknowledges the reasoning as "appropriate for a TodoMVC demo." Whether this was a deliberate architectural choice, a tooling limitation, or simply convention is unknown.

4. **Why `todo/computed.js` was written rather than using a third-party library.** Knockout.js (which had `ko.computed`) was contemporary. Whether this was a dependency-minimisation decision, a learning exercise, or a technical constraint is unknown.

5. **Performance characteristics and measured behaviour.** Any intentional performance trade-offs (e.g., why `watchElements` rather than a full array-replace trigger) are not recoverable without profiling data or comments.

6. **Original test suite (if any).** Whether unit or integration tests existed, what they covered, and what edge cases they exercised is unknown. No test files appear in the extracted layers.

7. **Target browser support matrix.** Which browsers and versions the original was intended to support. This affected the choice of Dojo 1.x, but the specific constraints (IE8? IE9? Mobile Safari?) are not recoverable.

---

## Reconstruction Assumptions

These assumptions become **ground truth** for all pipeline implementations. They supersede unknown originals where the gap is non-critical.

| # | Assumption | Scope |
|---|---|---|
| RA-1 | `localStorage` key is `"todos-dojo"` | Storage module |
| RA-2 | Item text property is named `title` | All layers |
| RA-3 | Item identity property is named `id` | Storage, reactive array, list keying |
| RA-4 | IDs are generated as `Math.random()` at `add()` time when no ID is provided in options
| RA-5 | Route patterns are registered as `"/"` (or empty string), `"/active"`, `"/completed"`, and `"/*"` (catch-all) | Router initialisation |
| RA-6 | Catch-all route sets `status` to `"all"` | Router handler |
| RA-7 | `pluralizeConverter` uses `count !== 1 ? 'items' : 'item'` (0 is plural) | Converters |
| RA-8 | `statusConverter` returns a CSS class
