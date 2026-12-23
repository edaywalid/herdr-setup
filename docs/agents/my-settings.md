# my-settings: Settings

App-owned settings mod. Writes changes immediately; no Save step.

## Behavior to preserve

- None recorded yet. Add here what the person asks to keep working.
- Show & hide: a checklist of panels, sidebar parts and reminders (asked 2026-12-23). Unchecked ids live in shared `setup.hidden`; each mod reads it. A new panel needs a line in `THINGS`.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `motion.js`, `release-notes.js`
- **Docks:** `none`
- **Runs:** `wsl.exe`
- **Reads shared:** `layout`, `setup.hidden`
- **Writes shared:** `scrim.token`, `setup.hidden`
- **Keys:** `cmd-,` mod.open:my-settings
