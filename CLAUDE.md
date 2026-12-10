# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A to-do app with no framework, build step, package manager, test suite or linter. All HTML, CSS and vanilla JS live in `index.html`. Companion files sit beside it:

- `manifest.json`, `icon.svg`, `icon-maskable.svg`: PWA install metadata.
- `sw.js`: service worker (offline app shell cache plus best-effort reminder notifications).
- `serve.ps1`: dev server on `http://localhost:8080` (service workers need http, not `file://`).
- `README.md`: user docs. `PLAN.md`: scope, spec and test checklists. `todo-tasks.csv`: sample data.

`index.html` must keep working from `file://` (no service worker there; everything else works). `PLAN.md` is the spec: keep it, `README.md` and this file in sync with behaviour changes. Due dates, reminders, recurrence, projects/tags, subtasks, views and backups are all in scope. Out of scope: sync, accounts, backends, frameworks, build tools.

## Architecture (all in the `<script>` of `index.html`)

- **Item shape**: `{ id, text, status, priority, deadline, note, remind, reminded, repeat, project, tags, subtasks, order }`. `status` is `todo|progress|done`, `priority` is `high|medium|low`. `deadline` is local `YYYY-MM-DDTHH:mm` or `""`. `remind` is minutes before as a string or `""`. `repeat` is `null` or `{unit, interval, days}`. `subtasks` is `[{id, text, done}]`. `order` is a float for manual sorting. `STATUSES`, `PRIORITIES`, `REMINDERS`, `REPEAT_UNITS` define allowed values and labels. Other state: `filter`, `sortBy`, `view`, `query`, `projectFilter`, `tagFilter`, and the `openNotes/openRepeat/openLabels/openSubtasks` id sets.
- **Mutate, save, render**: every change goes through `addItem`, `update(id, changes)`, `removeItem`, the subtask mutators or a function of the same shape (mutate, then `save()`, then `render()`). Never mutate without `save()`.
  - `update()` has a side effect: when `changes.status` becomes `done` (from not done) and the item has `repeat` and `deadline`, it calls `spawnNextOccurrence`, which adds the next item and sets the finished item's `repeat` to `null`. It also forces `repeat = null` when there is no deadline. All Done paths (row select, Board drop or select) must use `update()` so this fires. Never call it from import, restore or load.
  - `save()` writes `localStorage`, then `writeFile()` (linked CSV), then `afterSave()`, which runs `syncReminders()` (mirror reminders to IndexedDB and ping the worker), `scheduleSnapshot()` and `scheduleFolderWrite()`.
  - `render()` rebuilds the DOM from scratch (filter buttons, then `renderList`, `renderBoard` or `renderToday`), so to keep keyboard focus call `focusAfterRender(selector)` before it. `visibleItems()` is the single place that applies status filter, search, project, tag and `matchesView`. Countdown text and due reminders are handled by the 1 s `tick()` without re-rendering.
- **Migration**: `normalizeItem(raw, index)` is the single per-item validator and migration point. It is total (never throws), fills defaults and repairs invalid values. `normalizeItems(list)` wraps it and also dedupes ids and renumbers `order` when duplicated. `load()`, CSV import, linked-file load and snapshot restore must call `normalizeItems`; `addItem` calls `normalizeItem`. When the shape changes, extend `normalizeItem` (plus `CSV_COLS` and the encode/parse helpers); never bump the storage key.
- **Sorting and sections**: List splits Active (not done) and Completed (done). Sort modes are `priority`, `deadline`, `manual`, each stable with `order` as the final tie-break. Board has three status columns; Today shows open tasks due by end of today (Overdue and Due today groups).
- **CSV**: `CSV_COLS` = `id,text,status,priority,deadline,remind,reminded,note,repeat,project,tags,subtasks,order`. Free-text cells (`text, note, project, tags, subtasks`) get a leading `'` if they start with `= + - @ TAB CR` (`csvCell`), removed by `unguard` on import. Import is header-based and tolerant. Format details are in `README.md`.

## Storage

- `localStorage`: `todo-items-v1` (items), `todo-sort-v1`, `todo-view-v1`, `todo-theme-v1`. Search text and filters are not persisted.
- IndexedDB database `todo-app` (version 1), object store `kv`, keys: `fileHandle` (linked CSV), `backupDir` (backup folder handle), `snapshots` (max `BACKUP_KEEP` = 10, newest first), `reminders` (`[{id, text, at, notified}]`, shared with `sw.js`). Do not add stores or bump the DB version without updating both `index.html` and `sw.js`.
- Service worker cache name `todo-shell-v3` in `sw.js`: bump it whenever a shell file (`index.html`, manifest, icons) changes, or users keep the old copy. Shell requests are cache-first with a background refresh.

## Safety rules

- All user-supplied text (task, note, project, tag, subtask, search query, snapshot labels, file names) must only be set with `textContent`, `.value` or `setAttribute` on safe attributes. Never `innerHTML`, `insertAdjacentHTML`, `outerHTML` or `document.write` with user text (`innerHTML = ""` only to clear containers). No `eval` or inline handlers built from data. `sw.js` passes stored text only to `showNotification`.
- Every new element needs a matching `html[data-theme="dark"]` rule in the same CSS block, a label or `aria-label`, and a keyboard alternative for any drag action. Announce invisible changes through `announce()` (the `#live` region).
- Code sections are marked `==== F1-2 ... ====`, `F3-4`, `F5` (CSS and JS). Add new code inside the matching block.

## Testing manually

No automated tests. Follow the per-feature test lists and the final regression checklist in `PLAN.md`.

1. From `file://`: open `index.html`. Expect no console errors and a status line saying install/offline need http.
2. From localhost: `powershell -ExecutionPolicy Bypass -File serve.ps1`, open `http://localhost:8080`. In DevTools Application, check the manifest, the service worker, the `todo-shell-v3` cache, offline reload, and the `todo-app` IndexedDB.
3. Check light and dark themes, List/Board/Today, all three sort modes, CSV export/import round trip, and the Backups panel. Storage differs between `file://` and each localhost port.
