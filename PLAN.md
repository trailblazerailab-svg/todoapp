# To-Do App: Plan and Build Spec

## Status: implemented

Features 1 to 5 are implemented in `index.html`, `sw.js`, `manifest.json`, `icon.svg`, `icon-maskable.svg` and `serve.ps1`. User documentation is in `README.md`, working notes for contributors in `CLAUDE.md`. The test checklists below are kept and remain the manual test plan; no automated tests exist.

Where the built code deliberately differs from, or goes beyond, the spec below (found by reading the code):

- **Migration helper.** `normalizeItem(raw, index)` validates one item. The cross-item rules (duplicate `id` gets a new id, duplicate `order` renumbers every item by position) live in a wrapper, `normalizeItems(list)`, which `load()`, CSV import, linked-file load and restore call. `addItem` calls `normalizeItem` directly.
- **Backup folder writes.** The spec says one write on the first save of each day. The code writes (overwrites) `todo-backup-YYYY-MM-DD.csv` after every save, debounced by 1.5 s, so the day's file always matches the latest state. No second file is created.
- **Auto snapshots** are not taken while there are no tasks, and are skipped when the data equals the newest snapshot. "before ..." snapshots are always taken.
- **Service worker navigations** are cache-first and also refresh the cached copy in the background (as other assets do), so a shell update appears on the second reload. The worker's `checkDue` does nothing while any window of the app is visible (the page fires its own reminder). Periodic sync is requested only if the `periodic-background-sync` permission is already granted, with a one-hour minimum interval.
- **Views and sort.** Board keeps the Sort box (sorting applies inside each column); Today hides it and always orders by deadline (then `order`). The status filter buttons exist only in List view.
- **Today empty states** read "Nothing due today." or "Nothing due today matches your filters."; the groups show "Nothing overdue." / "Nothing else due today." when one is empty.
- **Move up / Move down buttons** (triangles) are always shown on List rows in Manual sort, not only on touch devices. Alt+Up / Alt+Down works on the focused handle only. Board cards have no keyboard reorder; the card's status select is the keyboard path.
- **Search** also matches a `#tag` word against tag text. Row tag chips and project pills set the filter (they do not toggle); the find-bar chips toggle.
- **Linked CSV file** is loaded when the page starts if permission persists (and after Reconnect), and replaces the in-browser tasks without taking a snapshot first. Only the explicit "Reload from file" button snapshots.
- **Stale statements removed.** The old "no due dates / no categories" rules no longer apply; see Scope.

## Scope

Each item has: the **task** (text), its **status**, its **priority**, plus an optional **deadline** (date + time), **reminder** alarm, **note**, **repeat rule**, **project**, **tags**, **subtasks** and a manual **order**.

- Status: **To do**, **In progress**, **Done**
- Priority: **High**, **Medium**, **Low** (new tasks default to Medium)
- Organisation: one optional **project** and any number of **tags** per task. This replaces the old "no categories" rule: projects and tags are in scope; nested projects, colours per tag, and shared/team lists are not.

**Out of scope (deliberate):** cross-device sync, accounts, any server or backend, frameworks, build tools. Sync would need a server, authentication and conflict resolution, which contradicts the "single file, no backend" design. The closest supported workaround is the linked CSV (or backup folder) placed inside a folder the user already syncs (OneDrive, Dropbox); that is last-writer-wins and not a supported sync feature.

## Technology

`index.html` holds all HTML, CSS and vanilla JS. Data is saved in `localStorage` (key `todo-items-v1`). Feature 5 adds companion files next to it: `manifest.json`, `sw.js`, `icon.svg`, `icon-maskable.svg` (and optional dev helper `serve.ps1`). The app MUST keep working when `index.html` is opened from `file://` (no service worker there; everything else works).

- No framework, no backend, no build step, no npm/Python.
- Trade-off: data lives in one browser on one device; clearing browser data erases it (mitigated by backups, feature 5).

## Existing features (still true, do not regress)

1. Add a task with a priority; it starts as "To do".
2. Change priority or status via dropdowns on each row.
3. Two sections: **Active** (To do + In progress) and **Completed** (Done).
4. Within each section, sorted High, Medium, Low (stable).
5. Delete a task.
6. Status filter: All / To do / In progress / Done (`done` shows only Completed; `todo`/`progress` only Active).
7. Counter of open (not Done) items.
8. Sort select (`todo-sort-v1`): Priority (default) or Deadline (earliest first, none last, ties by priority).
9. Optional deadline with live countdown (amber under 1 hour, red when overdue).
10. Reminder alarm (at deadline, or 5 min to 1 day before): beep, banner, browser notification if permitted. Fires once per deadline; missed reminders fire on next load.
11. Optional note per task.
12. CSV: Export / Import (replace after confirmation) and Chrome/Edge **Link CSV file** auto-save (handle in IndexedDB, Reconnect after restart, file content loaded on connect). UTF-8 BOM. Formula guard: cells starting with `= + - @ \t \r` get a leading `'` on export and it is stripped on import.
13. Automatic `localStorage` saving; older items get defaults.
14. Light/dark theme switch (`todo-theme-v1`).

## Final data model

```
{ id, text, status, priority, deadline, note, remind, reminded,   // existing
  repeat,    // null | { unit: "day"|"week"|"month"|"year", interval: int >= 1 (max 365), days: [0-6] }
  project,   // string, trimmed, "" for none, max 40 chars
  tags,      // string[]: trimmed, no "," or "|", 1-30 chars, case-insensitive unique, max 20
  subtasks,  // [{ id, text, done }]  text trimmed, 1-200 chars, max 100 per task
  order }    // finite number; manual position (lower first), unique across all items
```

- `repeat.days` is only meaningful for `unit: "week"` (0 = Sunday ... 6 = Saturday); empty or missing means "the weekday of the deadline". Other units store `days: []`.
- `repeat` requires a `deadline`. Clearing the deadline sets `repeat` to `null` (same way `remind` is cleared).
- `order` is a float so a drop can be placed between two neighbours (midpoint); renormalise to 1..n (preserving sequence) when a gap drops below `1e-6`.
- New task: `order = max(order) + 1`.

### Migration (extend `load()`, keep key `todo-items-v1`)

Factor the per-item normalisation out of `load()` into `normalizeItem(raw, index)`; `load()`, CSV import, backup restore and linked-file reload all call it. It must be total: never throws, never returns an invalid value for any field, ignores unknown fields only by not copying them. Rules: existing defaults unchanged (priority `medium`, deadline/note `""`, remind string, reminded boolean); invalid `status` becomes `todo`; `repeat` validated (unit allowed, interval clamped to a positive integer, days filtered to 0-6 integers, forced `null` without deadline); `project` coerced to trimmed string; `tags` normalised as above (non-array becomes `[]`); `subtasks` filtered to well-formed entries (missing `id` gets a generated one, `done` coerced to boolean); `order` missing or non-finite becomes `index + 1`. After mapping, if any two items share an `order`, renumber all by current array position. Never bump the storage key.

### CSV (backward compatible)

Columns: `id,text,status,priority,deadline,remind,reminded,note,repeat,project,tags,subtasks,order`. The first eight are unchanged and in the same order, so old files import and old exports still open in Excel. Import is header-based: missing columns get defaults, unknown columns are ignored, `;` delimiter still auto-detected.

- `repeat`: `unit:interval[:days]`, e.g. `day:1`, `week:2:135` (days as digits, Mon/Wed/Fri = `135`), `month:1`, `year:1`. Anything unparsable becomes empty (no repeat).
- `project`: plain text.
- `tags`: tags joined with `|`, e.g. `home|urgent`.
- `subtasks`: entries joined with `|`, each prefixed `[x] ` (done) or `[ ] ` (open). `|` inside subtask text is replaced with `/` on export; subtask ids are regenerated on import.
- `order`: number; blank means row position.
- Formula guard applies to every free-text cell: `text`, `note`, `project`, `tags`, `subtasks`. Import strips the guard (`unguard`) from the same cells. Because guarded cells are quoted per `csvCell`, `,` `;` `"` and newlines in values survive round trip.
- Import and linked-file load run each row through `normalizeItem`.

## Cross-cutting requirements (every stage)

- **Security:** all user-supplied text (task, note, project, tag, subtask, search query, backup labels, file names) is set with `textContent`, `.value` or `setAttribute` on safe attributes. Never `innerHTML`/`insertAdjacentHTML`/`outerHTML`/`document.write` with user text. `innerHTML = ""` only to clear containers (existing convention). `<datalist>` options use `.value`, not HTML strings. No `eval`, no inline event-handler attributes built from data. The service worker must not execute or inject stored text, only pass it to `showNotification`.
- **Mutate, save, render:** every state change goes through `addItem` / `update` / `removeItem` (or a new function with the same mutate -> `save()` -> `render()` shape). Never mutate and skip `save()`.
- **Dark mode:** every new element gets a matching `html[data-theme="dark"]` rule in the same CSS block as its light style. No hard-coded light-only colours; keep text contrast at least 4.5:1 in both themes (reuse the existing palette: dark bg `#0f172a`/`#1e293b`, border `#334155`/`#475569`, text `#e5e7eb`/`#94a3b8`). Set `color-scheme: dark` on new inputs in dark mode. Check board columns, cards, chips, progress bar, drag indicators and the backups list in both themes.
- **Accessibility:** every control has a visible label or `aria-label`; icon-only buttons have `aria-label` and `title`; interactive targets at least 24x24 px; visible `:focus-visible` outline; drag-and-drop always has a keyboard/touch alternative; state changes the user cannot see are announced through one shared polite live region `<div id="live" class="sr-only" aria-live="polite">`; `render()` rebuilds the DOM, so after a keyboard-triggered action restore focus (record a selector such as `[data-id="..."] .x` before render and `.focus()` after); wrap animations in `@media (prefers-reduced-motion: no-preference)`. Add one `.sr-only` utility class (Dev1).
- **CSS/JS organisation:** each stage appends its code inside clearly marked blocks (`/* ==== F1-2: Recurring + Organise ==== */`, `// ==== F3-4 ... ====`) to keep stage diffs separable. Light and dark rules live in the same block.
- **Persisted UI prefs:** `todo-sort-v1` (priority | deadline | manual), `todo-view-v1` (list | board | today). Search text, project filter, tag filter and status filter are NOT persisted.
- Keep this file and the CLAUDE.md architecture section in sync with behaviour (Dev3 does the final pass).

## Feature 1: Recurring tasks (Dev1)

**Controls.** Add form (`.add-extra`): a "Repeat" select (No repeat / Daily / Weekly / Monthly / Yearly); when not "No repeat" show "Every [N] day(s)/week(s)/month(s)/year(s)" (number input, min 1, max 365); for Weekly show seven weekday toggle checkboxes (Mon..Sun, week starts Monday in the UI). Disabled while the deadline is empty (title explains why). Per row: a button in the meta line showing the summary (`Repeats every 2 weeks (Mon, Wed)` or `Repeat...`) that toggles an inline editor (`openRepeat` set, like `openNotes`) using the same shared builder `makeRepeatEditor(repeat, onChange)`.

**Algorithm.** `nextDeadline(deadlineStr, repeat, now)` returns a local `YYYY-MM-DDTHH:mm` string. Start from the old deadline, advance one occurrence at a time, and keep advancing until the result is strictly after `now` (so completing a task 10 days late does not create an already-overdue task, and a long-forgotten daily task does not create a backlog). Time of day is preserved. Local-time arithmetic (not UTC) so DST changes keep the wall-clock time.
- day: +N days. year: +N years (Feb 29 clamps to Feb 28 in non-leap years).
- month: +N months from the old deadline, day clamped to the month length (Jan 31 -> Feb 28/29). Each step is computed as old + k*N months (not iteratively), so one completion never drifts; day-of-month can still drift across successive completions (Jan 31 -> Feb 28 -> Mar 28). Known limitation, document in the UI title.
- week with `days`: next selected weekday strictly after the old deadline's date in the current Monday-based week; if none remain, jump `N` weeks to the first selected weekday. Empty `days` is treated as the old deadline's weekday.

**Completion hook.** Single function `spawnNextOccurrence(item)` called from inside `update()` when `changes.status === "done"` and the previous status was not done and `item.repeat` and `item.deadline` are set. All Done paths (row select, Kanban drop, any future path) go through `update()`, so the hook covers them. Effects:
1. The completed item stays in Completed and its `repeat` is set to `null` (so toggling Done -> To do -> Done does not spawn again).
2. A new item is created: new `id`, same `text`, `priority`, `note`, `project`, `tags`, `remind`, `repeat`; `status: "todo"`; `deadline: nextDeadline(...)`; `reminded: false`; `subtasks` copied with fresh ids and `done: false`; `order = max + 1`.
3. Announce via `#live` ("Next occurrence created for ...") and show a small dismissible info banner reusing `.alert` markup.
Never spawn during CSV import, linked-file load, backup restore or migration.

**Edge cases.** Repeat set but deadline cleared: repeat cleared. Task with repeat but done before any deadline change: spawns normally. Interval invalid/blank: treat as 1 and fix the input. Weekly with no day checked: uses the deadline's weekday. Deleting a recurring task deletes only that instance. Rapid double-click on Done: the second `update` sees status already done and does nothing. Counter and Today view count only the open instance.

**Tests.**
1. Add "Water plants", deadline tomorrow 09:00, Repeat Daily every 1. Mark Done. Expected: "Water plants" appears in Completed (no repeat shown) and a new To do copy with deadline the day after tomorrow 09:00, reminder status reset.
2. Add weekly Mon+Wed, deadline a Monday 08:00. Mark Done. Expected: next deadline is that Wednesday 08:00. Mark that Done. Expected: next Monday 08:00. Change to "every 2 weeks" and repeat from a Wednesday: expected next is Monday two weeks out.
3. Monthly, deadline Jan 31 (set via the date input): Done -> next is Feb 28 (or 29). Yearly Feb 29 -> Feb 28 next non-leap year.
4. Set deadline 3 days in the past, Daily. Mark Done. Expected: the new deadline is in the future (tomorrow-ish at the same time), exactly one new task.
5. Done -> To do -> Done on the same completed task: no second copy.
6. Clear the deadline of a repeating task: Repeat reverts to "No repeat".
7. Export CSV, open it: `repeat` column shows e.g. `week:2:13`. Import it: rules restored. Import a CSV from before this feature (8 columns): imports fine, no repeat.
8. Reload page: repeat settings persist. Dark mode: editor controls legible.

## Feature 2: Search, projects and tags (Dev1)

**Controls.** Add form: a Project text input (with `<datalist id="projects">` of existing projects) and a Tags text input (comma-separated, with `<datalist id="tag-options">`). New static container `#findbar` placed between the sort bar and the data bar, never rebuilt by `render()`; `renderFindbar()` refreshes only the options and chip states in place:
- Search box `<input type="search" id="search" aria-label="Search tasks" placeholder="Search tasks, notes, tags...">` plus Clear button; debounced 100 ms.
- Project select: "All projects", each existing project, "No project".
- Tag chips row (`role="group" aria-label="Filter by tag"`): one toggle button (`aria-pressed`) per existing tag; at most one tag filter active at a time; "Clear filters" button when any of search/project/tag is active.
Per row: the meta line shows the project as a small pill and tags as chips (`#tag`), both `textContent`; they are editable in place (project input with datalist, tags input comma-separated, commit on `change`). Clicking a chip/pill sets that filter.

**Semantics.** State: `query`, `projectFilter` (`""` all, `"__none__"`, or a name), `tagFilter` (`""` or a tag). Matching is case-insensitive, trims the query, and the query matches if it is a substring of text, note, project or any tag; whitespace-separated words must all match (AND). Project and tag comparison is case-insensitive; project names that differ only by case are treated as one (first spelling wins in the datalist). A tag typed with leading `#` has it stripped. All views call one function `visibleItems()` that applies status filter + search + project + tag + `matchesView(item)` (returns `true` now; Dev2 fills it for Today). Counter "N items left" shows total open items; when any find-filter is active append " (M shown)" for open items matching.
Empty results show "No tasks match your filters." plus a Clear filters button. Active/Completed headings show counts of visible items.

**Edge cases.** Tags: empty segments dropped, duplicates collapsed, long values truncated (30), more than 20 ignored. Removing the last task of a project/tag removes its option; if the active filter vanishes, reset it to All. Renaming a project via one row affects only that row. Text containing `<script>` or quotes displays as literal text.

**Tests.**
1. Add "Buy milk", project "Home", tags "shop, urgent". Add "Write report", project "Work", tags "urgent". Expected: project select lists Home and Work; tag chips show shop and urgent.
2. Select project Work. Expected: only "Write report". Choose "No project": only untagged-project tasks. Click chip `urgent` with project All: both tasks. Combine Home + urgent: only "Buy milk".
3. Type "MILK" in search: "Buy milk" only. Type a word that is only in a note: that task shows. Type "shop": matches via tag. Type "milk work": nothing (AND). Clear: all return.
4. Search stays focused and keeps its text while typing and toggling filters; filter state resets on reload, project/tags themselves persist.
5. Add a task named `<img src=x onerror=alert(1)>` with project `<b>x</b>`: shown literally, no alert.
6. Edit a row's tags to "a,A, ,b": becomes a, b. Delete the only task with tag `urgent` while that chip is active: filter resets, no empty-state dead end.
7. Export CSV: `project`/`tags` columns present; project `=SUM(1)` exports as `'=SUM(1)` and imports back as `=SUM(1)`. Tags `x|y` round-trip. Dark mode: chips, pills, find bar legible.

## Feature 3: Subtasks (Dev2)

**Controls.** In the row meta line a progress button `3/5` with a mini bar (hidden when there are no subtasks; for zero subtasks a small "Subtasks" button appears instead). Click toggles an expanded panel (`openSubtasks` set, like `openNotes`) under the meta line with: a `<ul>` of subtasks (checkbox + text span + delete `×` button each; checkbox label is the subtask text), and an add input ("Add subtask", Enter adds, also an Add button). Subtask text is trimmed, empty ignored, max 200, max 100 per task. Done subtasks are struck through and dimmed. Badge has `aria-label="3 of 5 subtasks done"`; when all are done show a check mark and green style. Task rows in Board cards show the badge (read-only).

**Behaviour.** Progress is computed, never stored. Checking subtasks never changes the parent's status and completing the parent does not alter subtasks (recurrence resets copies, see Feature 1). Subtask mutations: `addSubtask(id, text)`, `toggleSubtask(id, sid)`, `removeSubtask(id, sid)`, each mutate -> save -> render and preserve `openSubtasks` and focus (after add, focus returns to the add input). Deleting the task removes its subtasks and clears `openSubtasks`. Subtasks are included in CSV (Dev1 columns) and in search? No: search covers task text, note, project, tags only.

**Tests.**
1. Add task "Trip". Open Subtasks, add "Passport", "Tickets", "Hotel" (Enter after each). Expected badge `0/3`.
2. Tick Passport. Expected `1/3`, struck-through text. Tick all: `3/3`, check mark; status stays To do.
3. Delete "Hotel": `2/2`. Add an empty subtask: nothing happens. Add 201 characters: truncated to 200.
4. Reload: subtasks and checks persist. Panel state is not persisted (closed).
5. Keyboard only: Tab to checkbox, Space toggles, focus stays on the same checkbox afterwards.
6. Subtask text `<b>x</b>` renders literally. Export CSV: cell like `[x] Passport|[ ] Tickets`; import restores. Dark mode OK.
7. Mark a recurring task with subtasks Done: new occurrence has all subtasks unticked.

## Feature 4: Manual order, Kanban board and Today view (Dev2)

**Sort option.** `#sort-by` gains `Manual` (value `manual`, saved to `todo-sort-v1`; unknown stored values fall back to `priority`). Every sort (priority, deadline, manual) uses `order` as final tie-breaker; manual sorts by `order` only. In Manual mode a drag handle appears on each list row. Dragging works only when sort is Manual, view is List, and only inside the same section (Active vs Completed); a drop elsewhere is ignored.

**Drag in list (HTML5 DnD).** Each row `draggable` only via its handle (`.handle`, `⋮⋮`, `aria-label="Drag to reorder"`); `dragstart` stores the item id in `dataTransfer` (plain text id) and adds `.dragging`; `dragover` on rows computes before/after by pointer Y and shows `.drop-before`/`.drop-after` indicator; `drop` computes the new `order` as the midpoint of the neighbours in the currently *visible* sequence (first: `firstOrder - 1`, last: `lastOrder + 1`), then `save()` + `render()`; renormalise when the gap is under `1e-6`. Filtered views reorder relative to visible neighbours, which is fine because `order` is global. **Keyboard/touch alternative:** the handle is a focusable button; Alt+ArrowUp/Alt+ArrowDown (and visible "Move up"/"Move down" buttons shown in Manual mode for touch) move the task one visible position and announce "Moved to position 2 of 6" through `#live`, restoring focus to the moved handle.

**Views.** New segmented control `#view-switch` (`role="tablist"`-style buttons with `aria-pressed`): **List** | **Board** | **Today**, saved to `todo-view-v1`, placed directly under the add form above the sort bar. `render()` dispatches to `renderList`, `renderBoard`, `renderToday`; shared pieces (`visibleItems`, filters, counter) stay common.
- **Board:** three columns To do / In progress / Done (headings with counts, `role="region"` + `aria-label`), each a drop zone. Cards (draggable, whole card) show text, priority pill, countdown, `3/5` badge, project, tags, and a small status `<select>` as the keyboard/touch way to move it. Dropping on a column calls `update(id, { status })` (so recurrence and reminders behave exactly as with the dropdown); within Manual sort, dropping between cards also sets `order`. The status filter row is hidden in Board view (columns replace it); search/project/tag filters still apply. The app container widens (`.app.wide`, max 1100 px) in Board view; columns stack below 700 px. Editing beyond status/priority is done in List view (card text click switches nothing; keep cards simple). Empty column shows "Drop tasks here".
- **Today:** a list of open tasks (status not done) with a deadline at or before 23:59:59 local today. Two headings: **Overdue (n)** (deadline before now, most overdue first) and **Due today (n)** (earliest first). Empty: "Nothing due today." Done tasks never appear. Status filter hidden; search/project/tag apply. Implemented by filling `matchesView(item)` from Dev1 plus a Today-specific section builder. Rows reuse `makeRow`. Today view should refresh across midnight (the 1 s `tick` re-evaluates the date key and re-renders when the day changes).

**Edge cases.** Dragging a task between sections or into a column that is its current status: no-op. Dragging while a filter hides some tasks: allowed. Two tasks equal `order` (corrupt data): migration renumbers. Drop outside any zone: no change. Moving to Done on Board spawns the next occurrence like any Done.

**Tests.**
1. Add A, B, C (all Medium). Switch Sort to Manual. Drag C above A. Expected order C, A, B. Reload: persists. Switch to Priority: High/Medium/Low ordering returns; back to Manual: C, A, B again.
2. Keyboard: focus the handle of B, Alt+ArrowUp: B moves above A; announcement heard/visible in live region; focus stays on B.
3. Try dragging an Active row into Completed: nothing changes.
4. Board: tasks appear in correct columns. Drag a card from To do to In progress: status changes, counter unchanged. Drag to Done: card moves, counter drops by 1. Use the card's status select with keyboard to move back. Search "milk" in Board: only matching cards.
5. Board on a 500 px wide window: columns stack, no horizontal scroll.
6. Today: create a task due 2 hours ago, one due later today, one tomorrow, one done due today. Expected: Overdue (1) shows the first, Due today (1) the second, others absent. Mark first Done: it leaves the view. Set a task's deadline to tomorrow from inside Today: it leaves.
7. View choice persists across reload; Active/Completed still correct in List view.
8. Dark mode: columns, cards, drop indicators, handles legible; drop indicator visible in both themes.

## Feature 5: PWA, background reminders and backups (Dev3)

### 5a. Installable, offline
Files in the app folder: `manifest.json` (`name`, `short_name`, `start_url: "./index.html"`, `scope: "./"`, `display: "standalone"`, `background_color`, `theme_color`, `icons` pointing at `icon.svg` (`sizes: "any"`, `type: "image/svg+xml"`, `purpose: "any"`) and `icon-maskable.svg` (`purpose: "maskable"`)), `sw.js`, `icon.svg`, `icon-maskable.svg`. `index.html` gets `<link rel="manifest" href="manifest.json">`, `<link rel="icon" href="icon.svg" type="image/svg+xml">`, `<meta name="theme-color">` (updated by `applyTheme`). Honest limits: Chrome/Edge install from SVG icons; Safari/iOS need a PNG touch icon, which we cannot generate here (no tooling), so iOS home-screen icon is out of scope.

`sw.js`: cache name `todo-shell-v2` (bump on every shell change); precache `./`, `index.html`, `manifest.json`, both icons; `install` -> `skipWaiting`; `activate` -> delete other caches + `clients.claim`; `fetch`: same-origin GET only; navigations cache-first falling back to network, then to cached `index.html`; other assets stale-while-revalidate. Never cache non-GET or cross-origin. Registration in `index.html`: only if `"serviceWorker" in navigator && /^https?:$/.test(location.protocol)`, wrapped in try/catch, `register("sw.js")`. On `file://` skip silently and show in the status area: "Install and offline mode need http(s)/localhost; everything else works from file://." Service workers also work on `http://localhost` and `127.0.0.1`. Show an "Install app" button when `beforeinstallprompt` fires (hidden otherwise). Optional dev helper `serve.ps1` (PowerShell `System.Net.HttpListener` on `http://localhost:8080/`, correct MIME types for `.json .svg .js .html`; bound to localhost only) for testing since no Python/Node is available.

### 5b. Background / scheduled reminders (honest scope)
Browsers cannot wake a closed app without a push server, and there is no backend, so **reminders fire only while the page or the service worker is alive, and any missed reminder fires on next open** (existing behaviour, keep). What Dev3 adds on top:
- After every `save()` the page mirrors upcoming reminders to IndexedDB (same DB `todo-app` v1, store `kv`, key `reminders`: `[{ id, text, at, notified }]`, `at` = reminder epoch ms for open tasks with `remind` set and not `reminded`), then posts `{type:"schedule"}` to the active worker. No new object store, no DB version bump.
- `sw.js` keeps a `setTimeout` for the next due reminder while it is alive (best effort; browsers terminate idle workers after ~30 s), and registers a `periodicsync` handler (tag `todo-reminders`, requested at install time if `periodicSync` is available, permitted and the PWA is installed; Chromium only, interval is browser-controlled and coarse). Both read `reminders` from IndexedDB, show `registration.showNotification("To-Do reminder", { body, tag: "todo-" + id })` for any due and not-yet-notified entry, and set `notified: true`. Notification Triggers (`showTrigger`) are NOT used (removed from browsers).
- `notificationclick` focuses an existing client or opens `./index.html`.
- Page side: `fireReminder` prefers `registration.showNotification` when a worker is registered (required on Android) and falls back to `new Notification`. On load, entries with `notified: true` mark the item `reminded = true` and show the banner ("Reminded while the app was closed") without beep or a second notification.
- Notification permission is still requested only after a user picks a reminder (existing `askNotifyPermission`). If permission is denied, banner and beep still work.

### 5c. Backups
- **Download backup** button in the data bar: same CSV as export, filename `todo-backup-YYYY-MM-DD-HHmm.csv` (local time). `downloadCsv(filename)` gains an optional filename parameter; Export keeps `todo-tasks.csv`.
- **Backup folder (Chrome/Edge, optional):** "Choose backup folder..." uses `showDirectoryPicker({mode:"readwrite"})`; the handle is stored in IDB key `backupDir`; with permission granted (Reconnect button after browser restart, same pattern as the linked CSV), the first save of each local calendar day writes/overwrites `todo-backup-YYYY-MM-DD.csv` there. The app never deletes files in that folder. Not supported browsers: control hidden, text explains.
- **Rolling snapshots:** IDB key `snapshots`: array, newest first, max `BACKUP_KEEP = 10` entries `{ t: ISO string, label: "auto"|"before import"|"before restore"|"before reload", count, data: JSON string of items }`. A snapshot is taken (a) on page load if the newest is older than 1 hour, (b) after changes at most once per 10 minutes via a 30 s debounce on `save()`, skipping when `data` equals the newest snapshot, and (c) always before destructive operations: CSV import replace, linked-file "Reload from file", and Restore. Trim the oldest beyond N.
- **Restore UI:** a `<details id="backups"><summary>Backups (n)</summary>` in the data bar listing each snapshot (local date/time, label, task count) with a Restore button. Restore confirms ("Replace your current N tasks with M from <time>?"), takes a "before restore" snapshot, then `items = parsed.map(normalizeItem)`; `save(); render()`. List text via `textContent`. Failure to open IndexedDB shows "Backups unavailable in this browser mode (private window?)" and never blocks normal saving.

**Tests (serve with `serve.ps1` or any localhost server; also test from file://).**
1. Open `http://localhost:8080/index.html`. DevTools Application: manifest parses with no errors, service worker "activated and running", cache `todo-shell-v2` filled. Address-bar install icon appears; Install works; app opens standalone.
2. With the page loaded once, DevTools Network "Offline", reload: app loads and tasks are intact. Add a task offline: it saves.
3. Change `CACHE` to `v2`, reload twice: old cache deleted, new one active.
4. Open `index.html` from `file://`: no console errors, status text explains install is unavailable, all features work.
5. Add a task with deadline 2 minutes ahead, reminder "At deadline", allow notifications, keep the tab open: banner + beep + notification once. Reload after: no repeat firing. Create another, close the tab, wait, reopen: banner appears on open ("missed"), once. In Application > Service Workers use "Periodic sync" with tag `todo-reminders` (where supported): a notification shows once for a due entry.
6. Download backup: file `todo-backup-<date>-<time>.csv` opens in Excel and re-imports.
7. Make 12 edits spaced by changing time (or temporarily lower the throttle constants), check Backups (n) never exceeds 10; restore an older one: confirm dialog, tasks replaced, and a "before restore" snapshot appears; restoring that returns to the prior state.
8. Import a CSV: a "before import" snapshot is created first. In a Chrome/Edge session, choose a backup folder, edit a task: `todo-backup-<today>.csv` appears; edit again, same file updated, no second file.
9. Private/incognito (IndexedDB limited): app still saves to localStorage and shows the unavailable message.
10. Dark mode: backups panel, install button and status text legible; theme-color changes with the theme.

## Stage ownership (to avoid conflicts)

Stages run in order: Dev1, Dev2, Dev3. Each stage must leave the previous stage's tests passing and must not rewrite functions it does not own except for the small named hook points below.

**Dev1: Features 1 + 2, data model, CSV.** Owns: `STORAGE_KEY`/`load()` and the new `normalizeItem`; `CSV_COLS`, `csvCell`, `itemsToCsv`, `csvToItems`, `unguard` and the new `repeat/tags/subtasks` encode/decode helpers (`encodeRepeat/parseRepeat`, etc., covering ALL final columns including `subtasks` and `order` even though their UI comes later); `addItem` (new fields, `order`), `update` (recurrence hook `spawnNextOccurrence`), `removeItem`; `nextDeadline`, `makeRepeatEditor`; `.add-extra` additions (Repeat, Project, Tags); `#findbar` + `renderFindbar`, `visibleItems`, `matchesView` (stub returning true), `renderList` extraction from `render()`; project/tag/repeat additions in `makeRow`'s meta line; `#live` region and `.sr-only`; the info banner helper; the add-form submit handler; migration of the import handler to `normalizeItem`. Leaves seams: `matchesView(item)`, `renderList(list)`, `focusAfterRender` helper, order tie-break comparator in `render()`.

**Dev2: Features 3 + 4.** Owns: subtask mutators and panel builder, `openSubtasks`, badge helper `subtaskBadge(item)` (also used by Board cards); `#sort-by` Manual option and the sort comparator in `render()`; handle/drag/keyboard-move code; `#view-switch`, `renderBoard`, `renderToday`, the `render()` dispatch, `.app.wide`, midnight rollover in `tick`; filling `matchesView`. Must not change CSV code, `normalizeItem`, `update()` internals or the recurrence logic (call `update()` for status changes). May append handle/badge elements in `makeRow`.

**Dev3: Feature 5.** Owns: `manifest.json`, `sw.js`, icons, `serve.ps1`, `<head>` links, SW registration and install button, IDB helpers extension (`idbGet/idbSet` reuse; new `reminders`, `snapshots`, `backupDir` keys), `syncReminders()` called from `save()`, changes to `fireReminder`/`checkReminders` for SW-notified entries, snapshot/restore/backup-folder/Download backup code and UI in `.databar`, `downloadCsv(filename)`, calls to `takeSnapshot("before ...")` inserted in import handler and "Reload from file", theme-color update in `applyTheme`. Final pass: update this PLAN.md status notes and the CLAUDE.md overview (no longer single-file: companion PWA files; architecture additions: `normalizeItem`, views, backups).

## Final regression checklist (after Dev3)

Add, edit priority/status, sort (all three), filters, Completed section, delete; CSV export/import/link; reminders; recurrence; search/project/tag; subtasks; drag order; board; Today; offline; backups; light and dark; open from `file://` and from `localhost`; no console errors in either.
