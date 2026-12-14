# my-palette: Command palette

The frame's command palette: everything you can do, by name, with its key. Places (spaces, tabs) stay in the picker. Fuzzy: your letters in order, word starts and runs rank higher. Empty: recent first, then every group. Choices are entries of their own ("Layout: Zen"); commands that need a name ask for it. Mods add entries of their own with `palette` in their mod.json. Enter runs, ↑/↓ move, Esc closes. A copy of the frame's palette (frame/palette/main.js, Herdr 0.1.21) drawn as the near-black card of Quick Open, the picker and Settings. Diff it against the frame's after a Herdr update. ⌘⇧P opens it.

## Behavior to preserve

- None recorded yet. Add here what the person asks to keep working.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `fuzzy.js`, `main.js`, `main.test.mjs`, `mod.json`, `motion.js`
- **Docks:** `none`
- **Reads shared:** `layout`
- **Keys:** `cmd-shift-p` mod.open:my-palette
- **Tests:** `main.test.mjs` (`npm test`)
