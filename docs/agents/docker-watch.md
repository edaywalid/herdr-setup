# docker-watch: docker-watch

Docker panel: containers grouped by compose project, one line each. Hover a line for start/stop, restart and logs; hover a project for start/stop of the whole project.

## Behavior to preserve

- Follows the focused terminal's project (`scope.js` `currentProject()`), never `space.folder` alone.
- Short age on one line (4d), full status on hover.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `fit.js`, `grip.js`, `main.js`, `mod.json`, `motion.js`, `scope.js`
- **Docks:** `none`
- **Reads shared:** `panel.drag`, `panels.collapsed`, `panels.heights`, `panels.wants`
- **Writes shared:** `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`
