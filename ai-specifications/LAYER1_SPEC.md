# Layer 1: Behavioural Specification

## Purpose

This application is a to-do list manager that lets a user create, complete, edit, and delete personal tasks. Items persist across page reloads. The user can view all items, only incomplete items, or only completed items by navigating between filter views. Summary information — how many items remain — is always visible, and bulk operations let the user mark everything done at once or remove all completed items in a single action.

## Data Model

**To-do item:**
- **Identity** — a unique identifier assigned when the item is created; the user never sees this directly.
- **Title** — the text description of the task, a non-empty string.
- **Completed** — a boolean indicating whether the task has been marked done.

**Application-level data:**
- **Item list** — an ordered collection of to-do items.
- **Active filter** — which subset of items is currently displayed: all items, only active (incomplete) items, or only completed items. Defaults to showing all items.
- **Active item count** — the number of items where completed is false. Derived from the item list; never stored separately.
- **All-complete flag** — true when every item in the list is completed and the list is non-empty. Derived from the item list; never stored separately.

## User Actions

1. **Add a to-do** — Type text into the new-item input at the top of the page and press Enter. A new incomplete item is created with that text and added to the end of the list. The input clears after submission.
2. **Complete a to-do** — Click the checkbox on any item row. The item's completed state toggles. A completed item displays with a visual strikethrough.
3. **Edit a to-do** — Double-click the title of any item. The item enters an editing state: the title becomes an editable text field pre-filled with the current text.
4. **Save an edit** — While editing an item, press Enter or move focus away from the field. The item's title updates to the trimmed field content.
5. **Cancel an edit** — While editing an item, press Escape. The item reverts to its previous title with no changes saved; editing mode ends.
6. **Delete a to-do** — Click the remove button (×) that appears on an item row. The item is permanently removed from the list.
7. **Delete via empty edit** — While editing an item, save with an empty or whitespace-only value. The item is permanently removed from the list.
8. **Toggle all complete** — Click the toggle-all control (a checkbox or arrow at the top of the list). If any items are currently incomplete, all items are marked completed. If all items are already completed, all items are marked incomplete (toggled back to active).
9. **Clear completed** — Click the "Clear completed" button in the footer. All items where completed is true are permanently removed from the list.
10. **Filter to all items** — Click the "All" filter link. The list shows every item. The URL updates to the root path.
11. **Filter to active items** — Click the "Active" filter link. The list shows only incomplete items. The URL updates to `/active`.
12. **Filter to completed items** — Click the "Completed" filter link. The list shows only completed items. The URL updates to `/completed`.
13. **Navigate directly by URL** — Load or navigate to a filter URL (`/active` or `/completed`). The correct filtered view is shown immediately.

## Business Rules

1. **Whitespace trimming** — Item titles are always stored and displayed trimmed of leading and trailing whitespace. An item with only whitespace in its title is treated as having an empty title.
2. **Empty submission prevention** — Submitting the new-item input with empty or whitespace-only content does nothing; no item is created.
3. **Toggle-all direction** — The toggle-all control marks all items completed if any item is currently active. It marks all items active only when every single item is already completed.
4. **Toggle-all checked state** — The toggle-all checkbox appears checked if and only if every item is completed and the list is non-empty.
5. **Footer visibility** — The footer (with the item count, filter links, and clear-completed button) is only visible when at least one to-do item exists.
6. **Main section visibility** — The area containing the item list and toggle-all control is only visible when at least one to-do item exists.
7. **Clear completed visibility** — The "Clear completed" button is only visible when at least one item is completed.
8. **Active item count title** — The count of active items is displayed with correct singular/plural: "1 item left", "0 items left", "2 items left", etc.
9. **Filter persistence** — Navigating away and returning to the same URL hash restores the same filter view.
10. **Edit exclusivity** — Only one item can be in editing mode at a time. (Clicking another item's title while one is being edited causes the first edit to be committed or cancelled per the standard save/cancel rules, depending on implementation, but no two items simultaneously show an edit field.)
11. **Stable item order** — Items appear in the order they were created. Adding, completing, or editing an item does not change its position in the list.
12. **Filter does not delete** — Switching to a filter that hides some items does not remove those items. Items hidden by a filter reappear when the filter is changed.
13. **Unknown URL fallback** — Any unrecognised URL hash is treated as the "all" filter (same as the root path).

## Persistence

**Survives a page reload:**
- The complete list of to-do items, including each item's title and completed state.
- The current filter view (because it is encoded in the URL hash).

**Does not survive a page reload:**
- The text currently typed in the new-item input but not yet submitted.
- Any in-progress edit to an existing item.

## Routing

| URL | What the user sees |
|---|---|
| `#/` or no hash | All to-do items, regardless of completed state. The "All" filter link is highlighted. |
| `#/active` | Only items where completed is false. The "Active" filter link is highlighted. |
| `#/completed` | Only items where completed is true. The "Completed" filter link is highlighted. |
| Any other hash | Falls back to the same view as `#/` — all items shown, "All" filter highlighted. |

The rest of the application's chrome (header with new-item input, toggle-all control, footer with counts and controls) is the same on all routes.

## Edge Cases

1. **Empty list state** — When there are no items at all, the toggle-all control and the entire footer are hidden. The new-item input remains visible and usable.
2. **All items filtered out** — If the active filter is "Completed" but no items are completed (or vice versa), an empty list area is shown; the footer and its controls remain visible because items do exist.
3. **Adding an item while filtered** — An item added while the "Active" or "Completed" filter is selected is always created as incomplete. It will appear in the list only if the current filter shows active items (or all items); it will not appear in the "Completed" filter view until it is marked complete.
4. **Completing an item while filtered** — When viewing "Active" items, marking an item complete causes it to disappear from the current view immediately (it no longer matches the filter). The item still exists and reappears under "Completed" or "All".
5. **Edit input pre-fill** — When double-clicking to edit, the edit field is pre-filled with the item's current (trimmed) title and focus is placed in the field.
6. **Rapid toggle-all** — After toggle-all marks all items completed, clicking it again marks all items active. The checked state of the toggle-all checkbox reflects the actual state after each click.
7. **Clearing the only completed item** — If "Clear completed" removes the last item in the list, the list area and footer both hide.
8. **Storage absent or corrupted** — If no previously saved data exists or the saved data cannot be read, the application starts with an empty list and no error is shown to the user.
9. **Count accuracy under filtering** — The active item count in the footer always reflects the total number of incomplete items across the entire list, not just the incomplete items visible in the current filter view.
10. **Editing a completed item** — A completed item can be double-clicked and edited. Its completed state is not affected by editing; only the title changes.
11. **Toggle-all with one item** — The singular/plural count rule applies even at count zero: "0 items left" uses the plural form; "1 item left" uses the singular.