# Caly

A Chrome new-tab dashboard for personal planning, DSA revision and upcoming programming
contests. It combines a three-month calendar, events, todos, a countdown and a problem
revision queue.

Built with React 19, TypeScript, Vite, Tailwind CSS v4 and Lucide icons as a Manifest V3
Chrome extension. Data is stored in `chrome.storage.local`; there is no Caly backend or
account. Planning and saved revisions work offline, but fetching Codeforces and CodeChef
contests requires an internet connection.

## Features

**Header** — the `Caly` wordmark, a live countdown and a settings button. The target
defaults to December 31 of the current year; December 31 targets roll forward after year
end. A custom date on any other day is a one-off target. On the target day, the dashboard
shows a confetti celebration (unless reduced motion is preferred).

**Calendar** — three months at a time in a 3-column grid. Correct month lengths, leap
years and weekday offsets. `‹ ›` slide the window one month at a time, and `Today` returns
to the current month. Clicking a date opens a popover with that date's events.

The window can straddle two years; the heading then shows both years and labels months
in the other year accordingly.

Each month shows only its own dates. The cells before the 1st and after the last day are
left empty rather than filled with the neighbouring month's days, so a date never appears
in two months.

| State | Appearance |
|---|---|
| Today | solid accent cell |
| Event date | restrained amber cell |
| Contest date | small accent dot |
| Past date | muted grey with strikethrough |
| After the deadline | muted grey, no strikethrough |
| Selected date | subtle outline |

Days between today and the countdown target use the normal text color; everything after
the target recedes to muted grey. Past dates that contain an event keep their amber marker
while staying struck through, and events after the deadline also keep their marker.

**Upcoming events** — the next five today-and-later personal events, plus imported
upcoming contests, sorted by date. Personal events can be created, edited and deleted
from the calendar popover; delete them from the list using its trash button and the
confirmation dialog. Past personal events stay reachable through the calendar. Select
a contest to view its details instead of editing it as a personal event.

Event types: Assignment, Examination, Presentation, Project, Personal, Other.

**Todo list** — add, edit, complete, undo and delete tasks, each with an optional priority
and due date. Two views:

- **Today** — overdue, due today and undated tasks (the default). Completed tasks move
  to the bottom, struck through, until the daily reset.
- **Pending** — every incomplete task.

Drag a task by its grip (or focus the grip and use Up/Down) to set its order. The order
persists across tabs and restarts, takes priority over due dates, and new tasks start at
the top of their view. Completed tasks always appear after unfinished tasks.

Unfinished tasks never disappear on their own: an overdue task stays pending until you
complete or delete it, and everything persists across browser restarts.

**Daily reset** — completed tasks are deleted at **03:00** local time, so the list starts
clean each morning. A task is cleared once it was completed before the most recent 03:00
boundary, so anything you finish between 03:00 and midnight survives until the following
morning. The reset runs when a tab is opened and again at the boundary for tabs left open
overnight. Because completed tasks are removed, there is no completed-history view.

**DSA revision** — save a problem manually from the dashboard or click **Save to Caly**
on a LeetCode problem page. The LeetCode button fills in the title and, where available,
the difficulty and topic tags; saving an already-saved problem opens its library entry.
Problems can have an optional LeetCode URL, difficulty, tags and custom increasing review
intervals (default: 2, 7 and 10 days). The dashboard shows due and overdue revisions;
mark one **Done** to schedule its next review, or undo the latest completion. The library
has Due, Upcoming, Library and Completed views, with search, filters, sorting, revision
history and edit/delete controls. Completed problems remain in the library.

**Programming contests** — choose Codeforces and/or CodeChef contest categories under
**Settings → Contest preferences** (or select all contests for a platform). Matching
upcoming contests appear on the calendar and in Upcoming, with local start time,
duration and a link to the contest. Refresh manually or enable automatic syncing every
24 hours. Contests with an unrecognized category are not imported; sync status is shown
in settings. Removing a contest hides it from the calendar until explicitly re-imported.
Network access is used for the two contest APIs, not for the planner or DSA data.

Upcoming events, todos and DSA revision appear below the calendar (three columns on
wide screens and stacked on smaller screens).

**Settings** — countdown label and target date, week start (Monday/Sunday), theme
(dark/light), contest preferences, JSON backup/restore and separate confirmed resets for
calendar & Todo, DSA revision, or all Caly data.

## Keyboard

| Key | Action |
|---|---|
| Arrow keys | Move between calendar days (slides the window at the edges) |
| Enter / Space | Open the events popover for the focused day |
| Escape | Close the popover or dialog |
| Tab | Move between controls (dialogs trap focus) |

## Development

```bash
npm install
npm run dev        # browser preview; extension APIs are unavailable here
npm run typecheck  # tsc --noEmit
npm test           # run the Vitest suite
npm run test:watch # watch mode
npm run build      # typecheck + dashboard, service worker and content script into dist/
```

### Loading the extension

1. `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Choose **Load unpacked** and select the `dist/` folder
5. Open a new tab

For the full experience, use the unpacked extension: the plain Vite preview does not
provide Chrome storage, background alarms or the LeetCode content script.

## Project layout

```
src/
├─ components/
│  ├─ Calendar/       YearlyCalendar, MonthGrid, DateCell
│  ├─ Todo/           TodoList, TaskModal
│  ├─ UpcomingEvents/ UpcomingEvents
│  ├─ EventModal/     EventModal
│  ├─ DatePopover/    DatePopover
│  ├─ Settings/       SettingsModal
│  ├─ Celebration/    Countdown-day confetti
│  ├─ competitive/    Contest details and preferences
│  ├─ Header/         Header
│  └─ ui/             Shared modal, fields and dashboard sections
├─ background/        Service worker for DSA messages and contest sync
├─ content/           LeetCode save button
├─ features/
│  ├─ competitive/    Contest APIs, filtering, syncing and storage
│  └─ dsa/            Problem library, scheduling and storage
├─ hooks/             App data, DSA data, today and daily task reset
├─ pages/             NewTab
├─ services/          storage, migrate, countdown, calendar, tasks
├─ types/             Planner data types
└─ utils/             dates, id, transfer
public/manifest.json Manifest V3 configuration
scripts/              Extension build and verification helpers
```

## Data

Extension data lives in `chrome.storage.local` under separate keys:

| Key | Contents |
|---|---|
| `deadline:data` | Settings, personal events and todos (schema version 1) |
| `dsaProblems` | Saved problems, revision schedules and history (schema version 1) |
| `competitiveProfile` | Platform/category selections and automatic-sync preference |
| `competitiveContests` | Imported, excluded and removed contest records |
| `competitiveSyncMetadata` | Last sync and per-platform status |

The planner record has this shape (the example target date is illustrative; the default
is December 31 of the year the settings were created):

```json
{
  "version": 1,
  "settings": {
    "countdownTarget": "2026-12-31",
    "countdownLabel": "year end",
    "weekStartsOn": "monday",
    "theme": "dark"
  },
  "events": [],
  "tasks": []
}
```

Writes within each store are serialized. Malformed planner records are normalized on
load; invalid DSA data raises an error rather than silently discarding saved problems.

**Export JSON** backs up settings, personal events, todos, DSA data and contest data.
**Import JSON** replaces planner settings/events/todos and restores contest data if the
backup contains it. For DSA problems, choose merge (the default), replace, or full
replacement. Older backups without DSA data preserve the existing library unless full
replacement is selected. Without contest data, an import keeps the existing contest
data unless full replacement is selected. Keep a backup before importing or resetting.

**Reset calendar & Todo** deletes personal events and tasks and removes imported contests
from the calendar, while retaining DSA problems and contest preferences. **Reset DSA
Revision** clears the problem library and revision history. **Reset all Caly data** also
restores default settings and clears contest preferences and records.

### Date handling

Date-only values are always `YYYY-MM-DD` strings handled with local-calendar utilities in
`src/utils/dates.ts`. The app never calls `new Date('YYYY-MM-DD')` (which parses as UTC)
nor `toISOString()` to derive "today" (which shifts by timezone) — both of which caused
off-by-one-day bugs in the previous version of this extension.

## Verification scripts

```bash
node scripts/verify.mjs             # UI + interaction checks against a dev server
node scripts/verify-extension.mjs   # checks against the real extension (chrome.storage)
node scripts/verify-celebration.mjs # countdown-day celebration checks
node scripts/screenshot.mjs out.png # renders the dashboard to a PNG
```

These drive Chrome through the DevTools Protocol and are development aids, not part of
the extension bundle.
