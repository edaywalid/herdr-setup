# open-path: Files on screen

Files on screen: the file paths a terminal shows (an agent's answer, a build log), the newest first, ready to open. Enter or a click opens one in a Herdr viewer tab (at its :line), ⌘Enter in the default macOS app, ⌘R shows it in Finder; folders open in Finder. Opened from the terminal right-click menu ("Files on screen") or ⌘⌥O for the focused terminal. Props: { terminal, cwd, overlay }. Cmd-click on a path in a terminal still works too (files-grip's link handler); this also catches paths a TUI wrapped over two lines, and ~ or relative paths an agent printed from another folder.

## Behavior to preserve

- Enter opens in Herdr, ⌘Enter in the default app, ⌘R in Finder; folders go to Finder.
- Runs `hc` by absolute path first (`~/.local/bin/hc`): the app may start without it on PATH.
- Run `npm test` after editing `paths.js`.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `paths.js`, `paths.test.mjs`
- **Docks:** `none`, overlay {'width': 520, 'height': 380}
- **Runs:** `git`, `hc`, `herdr-app`, `open`, `sh`
- **Keys:** `cmd-alt-o` mod.open:open-path
- **Tests:** `paths.test.mjs` (`npm test`)
