# my-scrim: my-scrim

Extra dimming behind a dialog. Overlay windows sit above the layout and below dialogs, so a translucent window over the whole app deepens Herdr's own dialog backdrop. A dialog opens it as a frameless window larger than the app (Herdr clips it) with props { token }, after setting shared "scrim.token" to the same value, and clears that on close. A scrim whose token is no longer current closes itself: a dialog reloaded by a save never gets close(), and its reopened copy sets a new token.

## Behavior to preserve

- None recorded yet. Add here what the person asks to keep working.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`
- **Docks:** `none`
- **Reads shared:** `scrim.token`
