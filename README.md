# Sideline — Kids Sports Schedule Tracker

A small, dependency-free web app for keeping track of your kids' games,
practices and tournaments.

## Running it

There is no build step. Either open `index.html` directly in a browser, or
serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## What it does

- **Kids** — add each kid; every kid gets a color used across the schedule.
- **Events** — game / practice / tournament / other, with sport, opponent,
  location, start time, duration and notes.
- **Two views**, switched with the List / Week toggle above the schedule:
  - **List** — events grouped by day, with "Today" / "in 3 days" labels and
    past events dimmed.
  - **Week** — a Sunday-to-Saturday grid for one week at a time, with
    back/forward arrows and a "This week" button. Today's column is
    highlighted. On narrow screens the seven columns stack into day rows.
  The chosen view is remembered between visits; week view always opens on
  the current week.
- **Filters** — by kid, by event type, by time range (upcoming, next 7 days,
  past, everything) and free-text search across team, field and notes. Kid,
  type and search apply to both views; the time range applies to list view
  only, since week view's range is the week you're looking at.
- **Summary tiles** — count for the next 7 days, upcoming total, number of
  kids, and when the next event starts.
- **Import / export** — the whole schedule is one JSON file you can back up
  or move between devices.

## How data is stored

Everything lives in `localStorage` under the key `sideline.v1`, as a single
object:

```json
{
  "kids":   [{ "id": "…", "name": "Avery", "color": "#2563eb" }],
  "events": [{
    "id": "…",
    "kidId": "…",
    "sport": "Soccer",
    "type": "game",
    "opponent": "vs. Riverside Rockets",
    "location": "Field 3, Memorial Park",
    "start": "2026-08-15T09:30",
    "duration": 90,
    "notes": "Arrive 30 min early."
  }]
}
```

`start` is a local (not UTC) datetime string, so times display exactly as
they were entered regardless of timezone. Nothing is sent anywhere — the data
never leaves the browser.

On first load the app seeds a couple of sample kids and events so the UI is
not empty; clear them from **Manage kids** once you add your own.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Markup, filter panel, view toggle, and the two `<dialog>` forms |
| `styles.css` | Design tokens (light + dark), layout, components |
| `app.js` | State, persistence, filtering, list/week rendering, event wiring |

The view preference is kept separately under `sideline.view` so it stays out
of the exported schedule.

## Possible next steps

- Recurring events (weekly practice at the same time)
- `.ics` export so events land in a phone calendar
- Season / team grouping and win-loss records
- A sync backend if the schedule needs to be shared between parents
