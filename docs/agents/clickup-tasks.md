# clickup-tasks: ClickUp

ClickUp: the tasks of the list you pick (e.g. Backend new), grouped by status in that list's own order and colors (backlog, in progress, in review, ...), or "My tasks" across the workspace. "Mine" shows only tasks assigned to you. Click a task's status dot to move it to another status; click its name to open it. Needs a personal API token (ClickUp > Settings > Apps > API Token) in mods/clickup-tasks/token.txt.

## Behavior to preserve

- Token only from `mods/clickup-tasks/token.txt` (gitignored), passed to curl through the 600 `.auth-header` file, never on a command line.
- Polls every 30 s while open and the window is active, at once on open or return; skips refreshes while a status move is in flight.
- Its own panel (top-bar icon), not tied to GitHub.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `fit.js`, `grip.js`, `main.js`, `mod.json`, `motion.js`
- **Docks:** `none`
- **Runs:** `chmod`, `curl`, `open`
- **Network:** `https://api.clickup.com/api/v2`
- **Reads shared:** `panel.drag`, `panels.collapsed`, `panels.heights`, `panels.wants`
- **Writes shared:** `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`
