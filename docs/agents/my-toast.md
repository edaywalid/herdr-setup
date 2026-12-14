# my-toast: my-toast

Herdr opens this mod in its own fixed toast frame, which can't move. So the framed copy closes at once and shows the notification in one frameless window: first full-window and invisible, only to learn the window's size, then centred against the top edge. Several notifications stack as a deck: the newest in front, two narrower slivers peeking out below it.

## Behavior to preserve

- A frameless top-edge spring deck; summaries from `summary.js` (Python twin `gist()` in `tools/herdr-remote.py`).

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `summary.js`
- **Docks:** `none`
- **Reads shared:** `toast.queue`
- **Writes shared:** `toast.queue`
