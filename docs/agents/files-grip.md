# files-grip: files-grip

The Files panel: an explorer with Git colours, Source Control (Changes) and project Search, switched from its header. The same mod also draws its overlays, chosen by props().kind: Quick Open (⌘P, "quick"), code search (⌃⌥F, "code"), the right-click menu ("menu") and the branch picker ("branches"). Mods can't import each other's files, so they live here together.

## Behavior to preserve

- Cmd-click on a path in a terminal opens it in a viewer tab (`link.js`); web pages, folders and remote files pass through.
- A relative path missing under the terminal's folder is looked for in the other open panes' folders, this config, then their git roots (an agent may print paths relative to another repo).
- The terminal `open` shim (`bin/open`) is on PATH only inside Herdr terminals (`$HC_TERMINAL_SOCKET`). Never change macOS default file associations.
- No PRs tab here: PRs live in the GitHub panel.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `LICENSE-material-icon-theme.txt`, `bin/open`, `branches.js`, `code.js`, `fuzzy.js`, `fuzzy.test.mjs`, `git.js`, `git.test.mjs`, `graph.js`, `grip.js`, `icons.js`, `link.js`, `main.js`, `menu.js`, `menu.test.mjs`, `mod.json`, `motion.js`, `prs.js`, `queue.test.mjs`, `quick.js`, `repo.js`, `scm.js`, `scm.test.mjs`, `search.js`, `sys.js`, `ui.js`
- **Copy of Herdr's** `files` (version 0.1.21); see `.claude/skills/herdr-update`.
- **Docks:** `none`
- **Runs:** `cp`, `env`, `gh`, `git`, `herdr-app`, `rg`, `rm`, `sh`, `sleep`, `test`
- **Reads shared:** `files.gitDirty`, `files.recent`, `files.request`, `files.show`, `panel.drag`, `panels.collapsed`, `panels.heights`, `viewer.dirty`, `viewer.tabs`
- **Writes shared:** `files.recent`, `files.request`, `files.show`, `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `viewer.goto`, `viewer.mode`, `viewer.rename`, `viewer.tabs`
- **Answers commands:** `branches`, `code`, `confirm`, `mode-search`
- **Keys:** `cmd-p` mod.open:files-grip, `ctrl-alt-f` files-grip.code
- **Tests:** `fuzzy.test.mjs`, `git.test.mjs`, `menu.test.mjs`, `queue.test.mjs`, `scm.test.mjs` (`npm test`)
