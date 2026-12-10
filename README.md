# My To-Do List

A small, private to-do app that runs entirely in your web browser. There is no account, no server and nothing to install to get started. Your tasks are stored in the browser on your own computer.

It supports priorities and statuses, deadlines with a live countdown, reminder alarms, notes, recurring tasks, subtasks, projects and tags, search, drag-and-drop ordering, List / Board / Today views, dark mode, CSV export and import, automatic backups, and installation as an app that also works offline.

## Contents

- [Running the app](#running-the-app)
- [Feature guide](#feature-guide)
- [CSV column reference](#csv-column-reference)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Browser support](#browser-support)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)

## Running the app

There are two ways to run it. Both use the same code and the same features, with two exceptions: install and offline mode need the second way.

### Option 1: open the file (file://)

Double-click `index.html`, or drag it into a browser window. Everything works except installing the app and offline mode (a browser only allows those from `http://` or `https://`). The app tells you this in the small status line at the bottom of the page.

### Option 2: run the tiny local server (needed for install and offline)

On Windows, open PowerShell in the app folder and run:

```
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Then open <http://localhost:8080> in Chrome or Edge. Stop the server with Ctrl+C. Use `-Port 9000` to pick another port. The server listens on your own computer only, and it needs no Node or Python.

Important: `file://` and `http://localhost:8080` are different places to your browser. Each has its own separate storage, so tasks you added on one are not visible on the other (use Export CSV and Import CSV to move them). Pick one address and keep using it. The installed app uses the `localhost` address it was installed from, so keep using the same port.

The app folder contains `index.html` (the whole app), plus `manifest.json`, `sw.js`, `icon.svg` and `icon-maskable.svg` for installing and offline use, and `serve.ps1` for the local server. Keep them together in one folder.

## Feature guide

### Adding a task

Type the task, pick a priority, press Add (or Enter). New tasks start as To do. Under the task box are optional fields: Deadline, Remind, Repeat, Project, Tags and a Note. Leave them empty if you do not need them.

### Priority and status

Every row has two dropdowns.

- Priority: High, Medium (the default) or Low.
- Status: To do, In progress or Done.

Tasks are split into two sections. Active holds To do and In progress tasks. Completed holds Done tasks. Within each section tasks are sorted High, then Medium, then Low (see Sort modes below). The status buttons (All, To do, In progress, Done) in List view filter the list. The Done button shows only the Completed section. To do and In progress show only Active. The line at the bottom shows how many items are left (not Done). The x button on a row deletes the task.

### Deadlines and countdown

Set a date and time in the Deadline box when adding, or later on the task row. Each task shows a live countdown that updates every second: for example `2d 3h left`. The countdown turns amber when less than an hour is left and red when overdue (`Overdue 5m 12s`). Done tasks show "Completed". Clearing a deadline also clears its reminder and repeat rule.

### Reminders and the alarm

Choose a reminder in the Remind box (needs a deadline): At deadline, 5, 15 or 30 minutes before, 1 hour before or 1 day before. When the time comes, while the page or installed app is open, you get a banner at the top, a short beep and a browser notification (if you allowed notifications). Each reminder fires once per deadline. Changing the deadline or the reminder re-arms it.

- The browser asks for notification permission the first time you choose a reminder. If you say no, the banner and beep still work.
- Browsers only play sound after you have clicked or pressed a key on the page at least once.
- If a reminder was due while the app was closed, it appears the next time you open the app (see Limitations).

### Notes

Press Add note on a row (or Edit note) to open a text box. The note is saved when you leave the box. Notes are shown under the task, and they are included in search.

### Sort modes

The Sort by box (List and Board views) has three modes, remembered between visits.

- Priority (default): High, Medium, Low. Ties keep the order the tasks were added or manually arranged.
- Deadline: earliest first, tasks without a deadline last, ties broken by priority.
- Manual: your own order. A drag handle and Move up / Move down buttons appear on each List row (see Drag-and-drop below).

Today view always orders by deadline and hides the sort box.

### Recurring tasks

A task with a deadline can repeat. Choose Repeat (Daily, Weekly, Monthly or Yearly) in the add form, or press the Repeat... button on a row. Set "Every N" (1 to 365). For Weekly you can tick weekdays (Mon to Sun); with none ticked it repeats on the weekday of the deadline. The row shows a summary such as `Repeats every 2 weeks (Mon, Wed)`.

When you mark a repeating task Done:

- The finished task stays in Completed and no longer repeats.
- A new To do copy is created with the next deadline, the same time of day, the same priority, note, project, tags and reminder, and subtasks reset to unticked. A blue banner confirms it.
- The next deadline is always in the future. If you finish a daily task three days late you get tomorrow's, not a pile of overdue copies.
- Marking Done, then To do, then Done again does not create a second copy.
- Import, restore and loading a file never create occurrences.

Month rule: the next date keeps your day of the month, but is clamped in short months (31 Jan becomes 28 or 29 Feb). Each completion starts from the previous deadline, so the day can drift over successive completions (31 Jan, 28 Feb, 28 Mar). See Limitations.

### Search, projects and tags

The search bar under the sort box finds tasks by text, note, project or tag, ignoring case. Several words must all match (`milk work` finds only tasks containing both). A leading `#` is fine (`#urgent`). Subtask text is not searched.

- Project: one optional name per task (up to 40 characters). Use the Project dropdown to show one project, All projects or No project. Press the project pill on a row to filter by it.
- Tags: any number per task (comma separated, up to 20, 30 characters each, duplicates ignored). Tag chips under the search box filter by one tag at a time. Press a chip again to switch it off. Chips on a row filter too.
- Press Project/tags (or Edit labels) on a row to change them there.
- Search, project and tag filters combine with each other and with the status buttons. They are not remembered after a reload. Press Clear filters to reset them. The counter shows `(N shown)` while filters are active.

### Subtasks

Press the Subtasks button on a row (or the `2/5` progress badge when it has some) to open the checklist. Type a subtask and press Enter or Add. Tick items off, press x to remove one. The badge shows how many are done, with a small bar; it turns green with a check mark when all are done. Subtasks are up to 200 characters, 100 per task. Ticking subtasks never changes the parent's status, and finishing the parent does not tick the subtasks. Board cards show the badge but cannot edit subtasks.

### Drag-and-drop and its keyboard alternative

- List view, Manual sort: drag the handle (the two vertical dots on the left of a row) to move a task above or below another in the same section (Active or Completed). Dropping into the other section is ignored. Use Status to move between sections. You can reorder while a filter is on.
- Keyboard: focus the handle and press Alt+Up or Alt+Down to move one place. The visible Move up and Move down buttons (up and down triangles) do the same, which also helps on touch screens. A screen reader announcement says for example "Moved to position 2 of 6", and focus stays on the moved task.
- Board view: drag a card onto another column to change its status (moving to Done behaves exactly like the Done dropdown, including recurrence). In Manual sort, dropping between cards also positions it. Without a mouse, use the Status dropdown on each card.

### List, Board and Today views

The List | Board | Today switch sits under the add form and is remembered.

- List: the Active and Completed sections.
- Board: three columns, To do, In progress and Done, with counts. The page widens; below 700 px wide the columns stack. Cards show priority, countdown, subtask badge, project and tags. Edit deadlines, notes and the rest in List view.
- Today: open tasks due today or earlier, in two groups: Overdue (most overdue first) and Due today (earliest first). Done tasks never appear. It updates itself at midnight and as tasks become overdue.

### Dark mode

Use the switch at the top right. With no saved choice, the app follows your system light or dark setting. The choice is remembered.

### CSV export, import and the linked file

The "Data" bar offers CSV, which opens in Excel and Google Sheets.

- Export CSV downloads `todo-tasks.csv` with every task and field.
- Import CSV replaces all current tasks with the file's tasks, after asking for confirmation. A snapshot of your current tasks is taken first, so you can undo it from Backups. Only a `text` column is required; missing columns get defaults, unknown columns are ignored, and the comma or semicolon delimiter is detected.
- Link CSV file (Chrome and Edge only): pick a CSV file and the app rewrites it after every change. Other buttons: Reload from file (re-reads it, with a snapshot first), Unlink, and Reconnect after a browser restart (the browser asks permission once per session). When you connect, the file's contents are loaded and replace what is in the browser, so link the file you trust. If the file is open in Excel it may be locked; close it, then change a task to retry.
- Safety: any text cell starting with `=`, `+`, `-` or `@` gets a leading apostrophe on export so spreadsheets never run it as a formula. The apostrophe is removed again on import.

See the [CSV column reference](#csv-column-reference) below.

### Backups and restore

- Download backup saves a dated copy, `todo-backup-YYYY-MM-DD-HHmm.csv`. It is the same format as Export, so it can be re-imported.
- Automatic snapshots: the app keeps the 10 most recent snapshots inside the browser (IndexedDB). One is taken when you open the app if the newest is over an hour old, and after changes (at most one every 10 minutes, about 30 seconds after you stop editing). A snapshot is always taken before Import, Reload from file and Restore. No snapshot is made while you have no tasks, or when nothing changed since the last one.
- Restore: open Backups (n), find the time, press Restore and confirm. Your current tasks are saved as a "before restore" snapshot first, so a restore can itself be undone.
- Backup folder (Chrome and Edge only): "Choose backup folder..." makes the app write the current tasks to `todo-backup-YYYY-MM-DD.csv` in a folder you pick, shortly after each change. That is one file per day, overwritten during the day. The app never deletes files. Press Reconnect after a browser restart.
- In a private or incognito window, snapshots may be unavailable. The app says so and still saves normally.

### Installing as an app and offline use

Run the app from `http://localhost:8080` (see Running the app). In Chrome or Edge an Install app button appears (and an install icon in the address bar). Once installed it opens in its own window, and it loads without internet after the first visit. Tasks keep saving offline. Installing is optional.

## CSV column reference

Columns, in this exact order (the header row is required, matching is by column name, case-insensitive):

| Column | Meaning | Values |
|---|---|---|
| `id` | Unique number | Any number; blank or duplicate gets a new one |
| `text` | The task (required) | Text |
| `status` | Status | `todo`, `progress`, `done` (anything else becomes `todo`) |
| `priority` | Priority | `high`, `medium`, `low` (anything else becomes `medium`) |
| `deadline` | Deadline, local time | `YYYY-MM-DDTHH:mm`, for example `2026-12-31T09:00` |
| `remind` | Minutes before the deadline | blank (none), `0`, `5`, `15`, `30`, `60`, `1440` |
| `reminded` | Reminder already fired | `true` or `false` |
| `note` | Note | Text |
| `repeat` | Repeat rule | `unit:interval[:days]`: `day:1`, `week:2:135`, `month:1`, `year:1`. Days are digits 0-6 with 0 = Sunday, so Mon/Wed/Fri = `135`. Blank = no repeat. Needs a deadline. |
| `project` | Project | Text (up to 40 characters) |
| `tags` | Tags joined with `\|` | `home\|urgent` |
| `subtasks` | Subtasks joined with `\|` | `[x] done item\|[ ] open item` |
| `order` | Manual position | Number; blank uses the row position |

Notes: the first eight columns match older exports, and older files with only those columns import fine. Values that are invalid are repaired rather than rejected. A `\|` inside a subtask is exported as `/`. Subtask ids are regenerated on import.

Example (header plus one row):

```
id,text,status,priority,deadline,remind,reminded,note,repeat,project,tags,subtasks,order
1733850000000.1234,Pay rent,todo,high,2026-12-31T09:00,60,false,"Transfer, then email the receipt",month:1,Home,finance|monthly,[x] Check balance|[ ] Send transfer,3
```

## Keyboard shortcuts

The app has no global shortcuts. These keys work inside its controls:

| Keys | Where | Action |
|---|---|---|
| Enter | Task box | Add the task |
| Enter | Subtask box | Add the subtask |
| Alt+Up / Alt+Down | Focused drag handle (List view, Manual sort) | Move the task one place up or down |
| Space | Subtask checkbox, weekday checkbox | Tick or untick |
| Tab / Shift+Tab | Anywhere | Move between controls (every control has a visible focus outline) |
| Enter, Up, Down | Repeat "Every N" box | Apply the number |
| Enter | Project or tags box on a row | Apply the change |

## Browser support

| Feature | Chrome / Edge | Firefox | Safari |
|---|---|---|---|
| Core app (tasks, views, search, subtasks, dark mode, CSV export and import, snapshots) | Yes | Yes | Yes (recent versions) |
| Reminder banner, beep, notification while open | Yes | Yes | Yes (notification permission rules vary) |
| Offline mode (needs `http://localhost` or https) | Yes | Yes | Yes |
| Install button | Yes | No | No (use Share > Add to Home Screen where offered; no custom icon) |
| Link CSV file (live auto-save to a file) | Yes | No | No |
| Backup folder | Yes | No | No |
| Reminders while the app is closed (periodic sync) | Installed app only, best effort | No | No |

In Firefox and Safari, use Export CSV or Download backup instead of the linked file and backup folder.

## Limitations

- A closed app cannot fire reminders on time. Browsers cannot wake a closed page without a push server, and this app has no server. Reminders ring while the page or installed app is open. Installed Chrome and Edge apps may also get a best-effort notification from the background, at a browser-controlled and coarse interval. Anything missed is shown when you next open the app.
- No sync between devices. Tasks live in one browser, on one computer. A different browser, profile or device starts empty. Moving between them means Export and Import. A linked CSV or backup folder placed in a folder that OneDrive or Dropbox syncs can carry a copy, but it is last writer wins and not a supported sync feature.
- Data lives in one browser. Clearing site data or cookies, or removing the site's storage, erases your tasks. The file:// and localhost addresses count as different sites. Keep a backup (Download backup or a backup folder), because the in-browser snapshots are erased together with the rest.
- Month recurrence can drift. After a short month clamps the day (31 Jan to 28 Feb), later occurrences stay on the 28th.
- Reminders and recurrence use your computer's clock and local time zone.
- Sound needs one click or key press on the page first.
- The Safari/iOS home screen icon is not provided (the app icons are SVG).
- Not supported on purpose: due-date-only (no time) tasks, nested projects, colours per tag, shared lists, accounts.

## Troubleshooting

- My tasks disappeared. Check you are on the same address as before (`file://` versus `http://localhost:8080`, or another port). If the site data was cleared, open Backups (n) at the bottom of the page, or import a downloaded backup.
- Tasks changed on startup after I linked a CSV file. When a linked file is connected, its content replaces the tasks in the browser. If it was older, press Unlink, then Import a newer file or restore from Backups.
- No sound or notification. Click once in the page, choose a reminder to trigger the permission prompt, and check the browser's site settings for notifications. The banner appears either way.
- No Install app button. Open the app from `http://localhost:8080` (not file://) in Chrome or Edge. If it is already installed, the button stays hidden.
- I updated the app files but see the old version. The offline cache serves the saved copy first and refreshes it in the background, so reload twice. For a forced refresh, change the `CACHE` name in `sw.js` or clear site data.
- serve.ps1 will not start. Run it with the full command including `-ExecutionPolicy Bypass`. If the port is busy, use `-Port 9000`.
- Excel shows odd characters or one column. The file is UTF-8 with a byte order mark; use Data > From Text/CSV and choose UTF-8, or the comma or semicolon delimiter.
- The linked file says it could not be written. It may be open in Excel. Close it, then change any task to retry.
- Import says there is no "text" column. Make sure the first row contains a `text` header.
- Backups are unavailable. This happens in private windows. Use Download backup instead.
