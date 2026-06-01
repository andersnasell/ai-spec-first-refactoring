# Layer 3: Framework-Specific Implementation

## Framework Decision Log

---

### Decision 1: AMD Module System via Dojo Loader
- **Decision:** Use Dojo's AMD loader as the entire module system, configured via a pre-loader global `require` config object in `main.js`.
- **Dojo mechanism:** Global `require` config with `packages`, `map`, `async: true`, `baseUrl`, `parseOnLoad: false`, and a `callback` function; Dojo loader script loaded via separate `<script>` tag.
- **Reasoning:** This was the standard Dojo 1.x module system circa 2012–2015. AMD was the leading modular JavaScript pattern before ES modules existed. The `async: true` flag opts into the "modern" loader mode. `parseOnLoad: false` + manual `parser.parse()` in the callback gives deterministic startup ordering.
- **Generic equivalent:** Application entry-point bootstrapping — equivalent to `import` chains + a framework `bootstrap()` or `createApp().mount()` call. The `packages` array is equivalent to `resolve.alias` in webpack/Vite.
- **Migration note:** The entire loader config dissolves into the bundler config (Vite/webpack/Rollup). Package path mappings become `resolve.alias` entries. The `callback` becomes the top-level `main.ts/js` module body. `parser.parse()` is replaced by the framework's own DOM-mount call (e.g., `createApp(App).mount('#app')`).

---

### Decision 2: Declarative Widget Instantiation via `dojo/parser`
- **Decision:** Widgets are declared in HTML markup using `data-dojo-type` attributes and instantiated by `dojo/parser.parse()` at startup.
- **Dojo mechanism:** `dojo/parser` scans the DOM for `data-dojo-type`, reads `data-dojo-props`, and constructs widget instances. Triggered manually in the loader callback.
- **Reasoning:** Dojo's "declarative" pattern allows widget trees to be authored in HTML rather than JavaScript, reducing imperative setup code. This aligns with the era's preference for server-rendered or static HTML shells enhanced by JS.
- **Generic equivalent:** Framework component instantiation from a DOM root — equivalent to Vue's `createApp(App).mount('#app')`, Angular's `bootstrapApplication`, or React's `ReactDOM.render`.
- **Migration note:** Every `data-dojo-type` declaration in HTML must become a component tag in the new framework's template syntax. `data-dojo-props` attribute values become component props/bindings. The HTML file transforms from a widget declaration document into a component tree template.

---

### Decision 3: `dojo/cache` Suppression via `todo/empty` Stub and Loader `map`
- **Decision:** Replace `dojo/cache` with a no-op empty module inside `dijit/_TemplatedMixin` so that templates are not fetched from the filesystem.
- **Dojo mechanism:** Loader `map` config: `{ "dijit/_TemplatedMixin": { "dojo/cache": "todo/empty" } }`. `todo/empty.js` returns `undefined`.
- **Reasoning:** `dijit/_TemplatedMixin` normally uses `dojo/cache` to load `templateString` from an external `.html` file. This application uses `dojox/mvc/_InlineTemplateMixin` instead — templates are embedded inline in the HTML page. Suppressing `dojo/cache` prevents 404 errors and unnecessary XHR requests for non-existent template files.
- **Generic equivalent:** Module aliasing / dependency injection at build time — equivalent to Webpack's `resolve.alias` pointing a module to a `false` or empty stub, or a Vite `resolve.alias` override.
- **Migration note:** This constraint is entirely Dojo-specific and does **not** carry forward. In any modern framework, templates are co-located with component code (SFCs, JSX, etc.) and there is no equivalent file-fetch mechanism to suppress.

---

### Decision 4: `dojox/mvc` as the Reactive Data-Binding Layer
- **Decision:** Use `dojox/mvc` (MVC extension) to provide two-way data binding between model objects and widget properties, including `at()` binding descriptors, `StatefulArray`, `StoreRefController`, `WidgetList`, `Element`, and value converters.
- **Dojo mechanism:** `dojox/mvc/at(target, prop)` returns a binding descriptor consumed by `data-dojo-props` in markup. `dojo/Stateful` objects provide observable `.get()`/`.set()`/`.watch()`. `dojox/mvc/StatefulArray` is an observable array. `dojox/mvc/WidgetList` renders a list of widgets from an array binding. `StoreRefController` wraps a Dojo store and exposes `addStore`/`putStore`/`removeStore`.
- **Reasoning:** `dojox/mvc` was Dojo's answer to the reactive/MVC pattern emerging in frameworks like Backbone and early Angular. It layers observable state on top of Dojo's existing widget system without requiring a full rewrite. The `at()` binding syntax in `data-dojo-props` mirrors what Angular's `ng-model` or Vue's `v-model` would later standardise.
- **Generic equivalent:** A reactive state management + two-way data binding system — the entire layer maps to Vue 3's `reactive()`/`computed()`/`v-model`, MobX's `observable`/`computed`/`reaction`, or React's `useState`/`useEffect` + controlled component pattern.
- **Migration note:** This is the highest-impact migration surface. Every `at()` binding in `data-dojo-props` must become an explicit framework binding (`:prop`/`v-model` in Vue, `value={x} onChange={setX}` in React). `StatefulArray` becomes a reactive array signal. `WidgetList` becomes `v-for`/`*ngFor`/`.map()`. `StoreRefController` methods (`addStore`, `putStore`, `removeStore`) become store actions. Value converters (`emptyConverter`, `pluralizeConverter`, `statusConverter`) become computed properties or filter functions.

---

### Decision 5: `todo/computed` Custom Computed-Property Utility
- **Decision:** Implement a custom `computed()` utility (in `todo/computed.js`) to derive reactive properties from `dojo/Stateful` dependencies, rather than using a built-in reactive primitive.
- **Dojo mechanism:** Uses `dojo/Stateful.watch()` to observe individual property changes. Supports `dep.each` (via `watchElements`) for array-typed dependencies. Returns a `{remove()}` handle. Integrates with `dojox/mvc/at`-style dependency descriptors.
- **Reasoning:** `dojox/mvc` did not provide a general-purpose computed-property primitive equivalent to Knockout's `ko.computed` or Vue's `computed()`. This utility fills that gap by composing `watch()` subscriptions and writing results back via `.set()`.
- **Generic equivalent:** A computed/derived reactive value — equivalent to `Vue.computed()`, `MobX computed()`, `Recoil selector`, or a `createSelector` (Reselect) function.
- **Migration note:** The entire `todo/computed.js` module is replaced by the target framework's built-in derived-state primitive. The `at()` dependency descriptors become the dependency array of `useEffect`/`watchEffect`/`computed`. The `.remove()` cleanup handle becomes a `useEffect` cleanup function or `onUnmounted` hook.

---

### Decision 6: `dojo/_base/declare` for Class Definition and Multiple Inheritance (Mixins)
- **Decision:** All classes (widgets, store, utilities) are defined using `dojo/_base/declare`, which supports multiple-inheritance mixin chains.
- **Dojo mechanism:** `declare(superclasses[], prototype)` creates a constructor function with prototype-chain linearisation, `this.inherited(arguments)` super-call, and `postscript`/lifecycle hooks.
- **Reasoning:** Pre-ES6 JavaScript had no `class` syntax. `declare` was Dojo's class system, providing mixins (e.g., `[_WidgetBase, _TemplatedMixin, _WidgetsInTemplateMixin, _InlineTemplateMixin, StoreRefController]`) that would be cumbersome with manual prototype chaining.
- **Generic equivalent:** ES6 `class` with `extends`. Multiple mixin behaviours map to interface/trait composition patterns — either class mixins (applying functions to a base class), React hooks (composing behaviour), or Vue composables.
- **Migration note:** Each `declare([A, B, C], {...})` call becomes `class Foo extends compose(A, B, C) {}` or equivalent mixin pattern. `this.inherited(arguments)` becomes `super.method()`. `postscript` becomes the `constructor`. Lifecycle hooks (`postCreate`, `startup`, `postMixInProperties`) map to framework lifecycle hooks (see Decision 9).

---

### Decision 7: `dojo/Stateful` as the Observable Model Object
- **Decision:** All model data objects (individual todos, widget state) are instances of `dojo/Stateful` or `dojox/mvc/StatefulArray`, providing observable `.get()`/`.set()`/`.watch()` semantics.
- **Dojo mechanism:** `dojo/Stateful` is a base class with `get(prop)`, `set(prop, value)`, and `watch(prop, callback)`. `dojox/mvc/StatefulArray` extends this for arrays, adding `watchElements()`. `getStateful()` converts plain objects/arrays into `Stateful` instances.
- **Reasoning:** Without native Proxy or reactive primitives (pre-ES2015), observable state required an explicit getter/setter wrapper. `Stateful` is the foundational reactive primitive for the entire `dojox/mvc` binding system.
- **Generic equivalent:** Reactive/observable object — equivalent to `reactive({})` in Vue 3, `makeObservable({})` in MobX, a Zustand store slice, or a signal in SolidJS/Angular.
- **Migration note:** All `obj.set(prop, value)` calls become `obj.prop = value` (or `setState`/`signal.set`). All `obj.watch(prop, cb)` subscriptions become `watch()`/`reaction()`/`useEffect` dependencies. `StatefulArray` mutations (push, splice) become reactive array operations.

---

### Decision 8: `dojo/store` (Object Store API) with `TodoLocalStorage`
- **Decision:** Persistence is implemented as a Dojo Object Store, using `localStorage` as the backend. `dojo/store/util/SimpleQueryEngine` and `QueryResults` are used for filtering.
- **Dojo mechanism:** `TodoLocalStorage` implements the Dojo Object Store interface (`get`, `put`, `add`, `remove`, `query`, `getIdentity`, `idProperty`, `queryEngine`). `StoreRefController` in `Todos.js` bridges the store to the MVC model layer via `addStore`/`putStore`/`removeStore`.
- **Reasoning:** The Dojo Object Store API provides a uniform CRUD interface that can back both local and remote data. Using `localStorage` makes the TodoMVC app self-contained. `SimpleQueryEngine` provides filtering without a server.
- **Generic equivalent:** A repository/data-access layer — equivalent to a Pinia store with `localStorage` persistence, a Redux slice with `localStorage` middleware, or a plain service class wrapping `localStorage`.
- **Migration note:** The `TodoLocalStorage` class can be migrated to a plain ES6 class with `localStorage` read/write methods. `SimpleQueryEngine`/`QueryResults` are replaced by `Array.filter`/`Array.sort`. `StoreRefController`'s bridge methods become direct store/service method calls. Consider using `localStorage` persistence middleware (e.g., `pinia-plugin-persistedstate`) rather than manual JSON serialisation.

---

### Decision 9: Dijit Widget Lifecycle Hooks
- **Decision:** Initialisation logic is distributed across Dijit lifecycle hooks: `postMixInProperties` (pre-render property setup), `postCreate` (post-DOM event wiring), and `startup` (post-subtree initialisation).
- **Dojo mechanism:** `dijit/_WidgetBase` defines a lifecycle: `constructor` → `postMixInProperties` → `buildRendering` → `postCreate` → `startup` → `destroy`. Each hook has a specific purpose in the widget's readiness sequence.
- **Reasoning:** The phased lifecycle is necessary because Dojo widgets can be created before their child widgets exist (`postCreate`) or before they are inserted into the document (`startup`). `postMixInProperties` is used in `Todos.js` because computed properties and router setup must happen before the template renders.
- **Generic equivalent:** Framework component lifecycle hooks — `postMixInProperties` → `beforeMount`/`setup()`; `postCreate` → `mounted`/`connectedCallback`/`useEffect(,[])` after first render; `startup` → `mounted` after children are ready; `destroy`/`destroyRecursive` → `unmounted`/`disconnectedCallback`.
- **Migration note:** Carefully map each hook to the appropriate framework equivalent based on *when* DOM and child components are available, not just by name. `startup` is particularly important for logic that requires child widgets to be initialised — this maps to `nextTick` + `mounted` in Vue, or `useEffect` with child refs in React.

---

### Decision 10: `dojox/mvc/_InlineTemplateMixin` for Embedded Templates
- **Decision:** Widget templates are defined inline in the HTML page (as `<script type="dojo/html">` or equivalent inline blocks) rather than as `templateString` properties or external `.html` files.
- **Dojo mechanism:** `_InlineTemplateMixin` reads the template from the DOM node that `data-dojo-type` is applied to, using it as the widget's `templateString`. This is why `dojo/cache` must be stubbed out (Decision 3).
- **Reasoning:** Keeps all application markup in a single HTML file (appropriate for a TodoMVC demo), avoids XHR template loading, and allows the template to be visible in the HTML source alongside the data bindings.
- **Generic equivalent:** Inline component template definition — equivalent to a Single File Component (`.vue` file), JSX in a `.tsx` file, or an Angular `template:` string in a decorator. The "template is in the HTML" pattern has no direct equivalent in modern frameworks; the closest is `<template>` elements in Web Components.
- **Migration note:** Extract all inline templates from the HTML and convert them to the target framework's component template format. Each `data-dojo-attach-point` becomes a `ref`. Each `data-dojo-attach-event` becomes an event handler binding. Each `data-dojo-props` with `at()` bindings becomes reactive prop bindings.

---

### Decision 11: `dojo/router` for URL Hash-Based Filtering
- **Decision:** Client-side routing (filtering todos by `/`, `/active`, `/completed`) is handled by `dojo/router`, which maps URL hash changes to the `status` property on the `Todos` widget.
- **Dojo mechanism:** `dojo/router` registers route handlers with pattern matching; a catch-all handler sets `this.set('status', ...)`. The router handle is registered with `this.own()` for automatic cleanup.
- **Reasoning:** `dojo/router` was the built-in hash-routing solution in Dojo 1.x. For a TodoMVC app, hash-based routing is the spec requirement, and using the framework's own router avoids external dependencies.
- **Generic equivalent:** A client-side router mapping URL paths to component state — equivalent to `vue-router` route params, React Router `useParams`, or Angular Router `ActivatedRoute`. The specific pattern here (route → widget property) maps to a route-driven store state update.
- **Migration note:** Replace `dojo/router` with the target framework's routing library. The route handler body (`this.set('status', value)`) becomes a route-matched component render or a router guard that updates a store/signal. The `this.own()` cleanup becomes the router's built-in unmount handling.

---

### Decision 12: `CSSToggleWidget` Custom `_attrToDom` Extension
- **Decision:** CSS class toggling driven by reactive boolean properties is implemented by overriding `_attrToDom` in a custom `CSSToggleWidget` base class, adding a `classExists` command type to the `attributeMap` system.
- **Dojo mechanism:** `dijit/_WidgetBase._attrToDom` is the method that applies `attributeMap` entries to DOM nodes. `CSSToggleWidget` overrides it to intercept `type: 'classExists'` commands and call `dojo/dom-class.toggle(node, className, value)`.
- **Reasoning:** The standard `attributeMap` system in `dijit/_WidgetBase` supports `type: 'attribute'` and `type: 'style'` mappings but has no built-in support for toggling CSS classes based on boolean values. Rather than duplicating `domClass.toggle()` calls in every widget that needs it, a shared base class extends the mapping system with a new `classExists` type. This keeps class-toggle logic declarative and co-located with the widget's property declarations.
- **Generic equivalent:** Conditional class binding — equivalent to Vue's `:class="{ completed: item.completed }"`, Angular's `[class.editing]="isEditing"`, or React's `className={item.completed ? 'completed' : ''}`.
- **Migration note:** `CSSToggleWidget` and its `_attrToDom` override are entirely Dojo-specific and do not carry forward. In any modern framework, reactive boolean → CSS class toggling is a first-class template feature. Replace every `_setXAttr: {type: 'classExists', className: 'x'}` declaration with the target framework's conditional class binding syntax directly in the component template.
