# my-confirm: my-confirm

Asks before something destructive, in the same dark card as my-toast. Opened as a frameless dialog with props { title, detail, program?, confirm? (the button's label), command: { name, args } }. Enter confirms, Esc cancels.

## Behavior to preserve

- None recorded yet. Add here what the person asks to keep working.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `motion.js`
- **Docks:** `none`
- **Reads shared:** `confirm.open`
- **Writes shared:** `confirm.open`, `scrim.token`
