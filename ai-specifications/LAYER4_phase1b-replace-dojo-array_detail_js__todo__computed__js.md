# Layer 4 Detail: js/todo/computed.js

## Changes required

### Change 1 — Remove `dojo/_base/array` AMD dependency and replace `array.map()` calls with native `.map()`

**Currently exists:**
```js
define([
	'dojo/_base/array',
	'dojo/has'
], function (array, has) {
```

**Must become:**
```js
define([
	'dojo/has'
], function (has) {
```

**Why equivalent:** `dojo/_base/array` is no longer needed. All calls to `array.*` methods in this file will be replaced with native `Array.prototype` equivalents. Removing it from the AMD dependency array and function parameter list is the corresponding cleanup.

---

### Change 2 — Remove `arrayProto` alias (already native, kept for clarity) — no change needed for `arrayProto` itself, but remove the now-redundant comment context

The `arrayProto` alias (`var arrayProto = Array.prototype;`) was already a native reference and does not need to change. It remains in place and continues to be used for `slice`, `push`, and `splice` calls.

*(No code diff required for this item — `arrayProto` is already correct.)*

---

### Change 3 — Replace `array.map()` in `getProps()`

**Currently exists:**
```js
	function getProps(list) {
		return array.map(list, function (p) {
			return p.each ?
				array.map(p.target, function (entry) {
					return entry.get ? entry.get(p.targetProp) : entry[p.targetProp];
				}) :
				p.target.get ? p.target.get(p.targetProp) :
					p.target[p.targetProp];
		});
	}
```

**Must become:**
```js
	function getProps(list) {
		return list.map(function (p) {
			return p.each ?
				p.target.map(function (entry) {
					return entry.get ? entry.get(p.targetProp) : entry[p.targetProp];
				}) :
				p.target.get ? p.target.get(p.targetProp) :
					p.target[p.targetProp];
		});
	}
```

**Why equivalent:** `array.map(arr, fn)` is a direct alias for `arr.map(fn)`. `dojo/_base/array.map` accepts an iterable as the first argument and a callback as the second; native `Array.prototype.map` is called on the array directly with the callback as the only argument. The callback signature `function(item, index, array)` is identical in both. `dep.target` is a `StatefulArray` which is array-like and supports `.map()`.

---

### Change 4 — Replace `array.map()` in the `hDep` setup (two occurrences)

**Currently exists:**
```js
		var hDep = array.map(deps, function (dep, index) {
			function observeEntry(entry) {
				return watch(entry, dep.targetProp, function () {
					applyComputed(getProps(deps));
				});
			}

			if (dep.targetProp === '*') {
				throw new Error('Wildcard property cannot be used for computed properties.');
			} else if (dep.each) {
				var hArray;
				var hEntry = array.map(dep.target, observeEntry);

				if (dep.target && typeof dep.target.watchElements === 'function') {
					hArray = dep.target.watchElements(function (idx, removals, adds) {
						removeHandles(arrayProto.splice.apply(hEntry, [idx, removals.length].concat(array.map(adds, observeEntry))));
						applyComputed(getProps(deps));
					});
				} else {
					console.log('Attempt to observe non-stateful-array ' + dep.target + '. Observation not happening.');
				}

				return {
					remove: function () {
						if (hArray) {
							hArray.remove();
						}
						removeHandles(hEntry);
					}
				};
			} else {
				return watch(dep.target, dep.targetProp, function (current) {
					var list = [];
					arrayProto.push.apply(list, getProps(deps.slice(0, index)));
					list.push(current);
					arrayProto.push.apply(list, getProps(deps.slice(index + 1)));
					applyComputed(list);
				});
			}
		});
```

**Must become:**
```js
		var hDep = deps.map(function (dep, index) {
			function observeEntry(entry) {
				return watch(entry, dep.targetProp, function () {
					applyComputed(getProps(deps));
				});
			}

			if (dep.targetProp === '*') {
				throw new Error('Wildcard property cannot be used for computed properties.');
			} else if (dep.each) {
				var hArray;
				var hEntry = dep.target.map(observeEntry);

				if (dep.target && typeof dep.target.watchElements === 'function') {
					hArray = dep.target.watchElements(function (idx, removals, adds) {
						removeHandles(arrayProto.splice.apply(hEntry, [idx, removals.length].concat(adds.map(observeEntry))));
						applyComputed(getProps(deps));
					});
				} else {
					console.log('Attempt to observe non-stateful-array ' + dep.target + '. Observation not happening.');
				}

				return {
					remove: function () {
						if (hArray) {
							hArray.remove();
						}
						removeHandles(hEntry);
					}
				};
			} else {
				return watch(dep.target, dep.targetProp, function (current) {
					var list = [];
					arrayProto.push.apply(list, getProps(deps.slice(0, index)));
					list.push(current);
					arrayProto.push.apply(list, getProps(deps.slice(index + 1)));
					applyComputed(list);
				});
			}
		});
```

**Why equivalent:** Three `array.map()` calls are replaced:
1. `array.map(deps, fn)` → `deps.map(fn)`: `deps` is the plain JavaScript array produced by `arrayProto.slice.call(arguments, 3)`, so native `.map()` works directly.
2. `array.map(dep.target, observeEntry)` → `dep.target.map(observeEntry)`: `dep.target` is a `StatefulArray` which inherits from `Array` and supports `.map()`.
3. `array.map(adds, observeEntry)` → `adds.map(observeEntry)`: `adds` is passed by `watchElements` as an array-like of newly added items; `dojox/mvc/StatefulArray`'s `watchElements` callback provides a real array for the `adds` argument, so `.map()` is directly available.

In all three cases the callback signature is identical (`function(item, index, array)`) and the return value is a new array — precisely what `array.map` would have returned.

---

## Complete resulting file

```js
// TODO: Remove this file once Dojo provides this feature out-of-the-box.
define([
	'dojo/has'
], function (has) {
	'use strict';

	var arrayProto = Array.prototype;

	has.add('object-is-api', typeof Object.is === 'function');

	var areSameValues = has('object-is-api') ? Object.is : function (lhs, rhs) {
		return lhs === rhs && (lhs !== 0 || 1 / lhs === 1 / rhs) || lhs !== lhs && rhs !== rhs;
	};

	function watch(o, prop, callback) {
		var hWatch;

		if (o && typeof o.watch === 'function') {
			hWatch = o.watch(prop, function (name, old, current) {
				if (!areSameValues(old, current)) {
					callback(current, old);
				}
			});
		} else {
			console.log('Attempt to observe non-stateful ' + o + ' with ' + prop + '. Observation not happening.');
		}

		return {
			remove: function () {
				if (hWatch) {
					hWatch.remove();
				}
			}
		};
	}

	function getProps(list) {
		return list.map(function (p) {
			return p.each ?
				p.target.map(function (entry) {
					return entry.get ? entry.get(p.targetProp) : entry[p.targetProp];
				}) :
				p.target.get ? p.target.get(p.targetProp) :
					p.target[p.targetProp];
		});
	}

	function removeHandles(handles) {
		var h = null;
		while ((h = handles.shift())) {
			h.remove();
		}
	}

	/**
	 * Returns a pointer to a dojo/Stateful property that are computed with other dojo/Stateful properties.
	 * @function computed
	 * @param {dojo/Stateful} target dojo/Stateful where the property is in.
	 * @param {string} targetProp The property name.
	 * @param {Function} compute
	 *     The function, which takes dependent dojo/Stateful property values as the arguments,
	 *     and returns the computed value.
	 * @param {...dojox/mvc/at} var_args The dojo/Stateful properties this computed property depends on.
	 * @returns {Object} The handle to clean up the computed property created. To clean it up, call its `remove()` method.
	 * @example
	 * <caption>
	 *     If stateful.first is "John" and stateful.last is "Doe", stateful.name becomes "John Doe".
	 * </caption>
	 * computed(stateful, 'name', function(first, last){
	 *     return first + ' ' + last;
	 * }, at(stateful, 'first'), at(stateful, 'last'));
	 * @example
	 * <caption>
	 *     If names is an array of objects with name property,
	 *     stateful.totalNameLength becomes the sum of length of name property of each array item.
	 * </caption>
	 * computed(stateful, 'totalNameLength', function(names){
	 *     var total = 0;
	 *     names.forEach(function(name){
	 *         total += name.length;
	 *     });
	 *     return total;
	 * }, lang.mixin(at(names, 'name'), {each: true}));
	 */
	return function (target, targetProp, compute) {
		function applyComputed(data) {
			var result;
			var hasResult;

			try {
				result = compute.apply(target, data);
				hasResult = true;
			} catch (e) {
				console.error('Error during computed property callback: ' + (e && e.stack || e));
			}

			if (hasResult) {
				if (typeof target.set === 'function') {
					target.set(targetProp, result);
				} else {
					target[targetProp] = result;
				}
			}
		}

		if (target === null || target === undefined) {
			throw new Error('Computed property cannot be applied to null.');
		}
		if (targetProp === '*') {
			throw new Error('Wildcard property cannot be used for computed properties.');
		}

		var deps = arrayProto.slice.call(arguments, 3);
		var hDep = deps.map(function (dep, index) {
			function observeEntry(entry) {
				return watch(entry, dep.targetProp, function () {
					applyComputed(getProps(deps));
				});
			}

			if (dep.targetProp === '*') {
				throw new Error('Wildcard property cannot be used for computed properties.');
			} else if (dep.each) {
				var hArray;
				var hEntry = dep.target.map(observeEntry);

				if (dep.target && typeof dep.target.watchElements === 'function') {
					hArray = dep.target.watchElements(function (idx, removals, adds) {
						removeHandles(arrayProto.splice.apply(hEntry, [idx, removals.length].concat(adds.map(observeEntry))));
						applyComputed(getProps(deps));
					});
				} else {
					console.log('Attempt to observe non-stateful-array ' + dep.target + '. Observation not happening.');
				}

				return {
					remove: function () {
						if (hArray) {
							hArray.remove();
						}
						removeHandles(hEntry);
					}
				};
			} else {
				return watch(dep.target, dep.targetProp, function (current) {
					var list = [];
					arrayProto.push.apply(list, getProps(deps.slice(0, index)));
					list.push(current);
					arrayProto.push.apply(list, getProps(deps.slice(index + 1)));
					applyComputed(list);
				});
			}
		});

		applyComputed(getProps(deps));
		return {
			remove: function () {
				removeHandles(hDep);
			}
		};
	};
});
```

---

## Constraints for this file

- The `arrayProto` alias (`var arrayProto = Array.prototype;`) is retained. It is used for `slice`, `push`, and `splice` — these are called via `.apply()` on non-array objects (`arguments`, plain `list` arrays, `hEntry`) where calling the prototype method directly via `.apply()` is the correct idiom. Replacing these with spread/rest syntax would change the semantics and is out of scope for this refactoring.
- The JSDoc example in the comment block had `array.forEach(names, fn)` — this has been updated to `names.forEach(fn)` for internal consistency, but this is a comment only and has no runtime effect.
- No other behaviour changes. All error messages, `console.log` calls, try/catch logic, and handle shapes remain identical.
- The `dojo/has` dependency is retained unchanged; it is not related to this refactoring.

---

## Verification

1. **Dependency array length**: The AMD `define([...])` array must contain exactly one entry: `'dojo/has'`. The `dojo/_base/array` string must not appear anywhere in the file.
2. **Parameter list**: The factory function signature must be `function (has)` — no `array` parameter.
3. **`array.*` search**: A full-text search for `array.map`, `array.forEach`, `array.filter`, `array.indexOf`, `array.some`, `array.every` must return zero results.
4. **`getProps` output**: `getProps([{target: someStatefulArray, each: true, targetProp: 'completed'}])` must return an array of the `completed` property values from each entry — same result as before.
5. **`hDep` is an array**: `deps.map(...)` returns a plain JS array, exactly as `array.map(deps, ...)` did. The subsequent `removeHandles(hDep)` call (which calls `hDep.shift()` in a loop) is compatible with a plain array — no change needed there.
6. **Cypress score**: Run the full Cypress suite; score must remain 26/29 with no regressions. The computed property machinery (remaining active item count, all-completed flag) must continue to update reactively.