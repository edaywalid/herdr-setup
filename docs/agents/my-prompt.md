# my-prompt: Rename

A one-line text prompt (rename a tab or a space), in the near-black card of the confirm dialog. Opened as a frameless dialog with props { title, value?, hint?, label?, command: { name, args } }: Save runs the command with `name` set to the text. Enter saves, Esc cancels.

## Behavior to preserve

- `result: "<shared key>"` writes the text to that key before running the command: mod commands carry no arguments.
- None recorded yet. Add here what the person asks to keep working.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `motion.js`
- **Docks:** `none`
