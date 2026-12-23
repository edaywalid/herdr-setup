# today: Today

Today: the next prayer with a countdown and the day's five times (computed here, no network), today's and tomorrow's calendar events (with a heads-up before each), and the semester's courses as buttons. Settings: mods/today/today.json (city, angles, offsets, study folder).

## Behavior to preserve

- Prayer times: monthly Aladhan calendar (method 19, only city + country sent) cached in `data/prayer/`, local astronomical fallback; the current prayer stays shown until the next.
- Calendar from macOS Calendar via `tools/bin/cal-today.sh` (EventKit helper).
- Rejected, don't rebuild: a Deadlines section.
- Prayer and calendar reminders are off for the user since 2026-12-23 (Show & hide: `prayer-reminders`, `calendar-reminders`), as is the panel; nothing was removed.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `fit.js`, `grip.js`, `main.js`, `mod.json`, `motion.js`, `today.example.json`
- **Docks:** `none`
- **Runs:** `curl`, `find`, `mkdir`, `sh`
- **Network:** `https://api.aladhan.com/v1/calendarByCity`
- **Reads shared:** `panel.drag`, `panels.collapsed`, `panels.heights`, `panels.wants`, `setup.hidden`
- **Writes shared:** `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`
