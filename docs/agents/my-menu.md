# my-menu: my-menu

Context menus (Herdr's items). Opened as a popup with props { tab: "pane" | "tab" | "space" | "global", target }. ↑/↓ move, Enter runs, Esc closes. An item is [label, command, args]; a command "worktree" opens the worktree dialog instead.

## Behavior to preserve

- None recorded yet. Add here what the person asks to keep working.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `motion.js`, `sys.js`
- **Copy of Herdr's** `menu` (version 0.1.21); see `.claude/skills/herdr-update`.
- **Docks:** `none`
- **Runs:** `git`, `sh`
- **Reads shared:** `agents.marks`, `viewer.tabs`
- **Writes shared:** `tab.close-request`, `tab.rename-request`
