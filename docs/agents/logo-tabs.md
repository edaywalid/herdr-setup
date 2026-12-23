# logo-tabs: Sheet tabs

Same as the agents mod: drops a status glyph, keeps a leading bracket or quote.

## Behavior to preserve

- An unnamed shell tab shows its folder and non-default branch (`shellName`), from Herdr's live pane info; a name the person gave always wins.
- Click a panel icon = only that panel (again closes); Shift-click = stack below; drag grip = move/splice, not swap.
- Panels open independently: Discord does not pull Music in (asked 2026-12-14).
- `applyFit` sizes open panels smallest-first from `shared("panels.wants")`, folded panels count as 34 px, and sends `layout.resize`.
- Opening/closing panels rewrites the layout (`layout.set`); `layout-index.js` keeps git from listing that as a change.
- Right-click a panel icon opens Settings > Show & hide. `logo-tabs.hide-<id>` / `show-<id>` do the same from a script.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `layout-index.js`, `main.js`, `mod.json`, `motion.js`, `sidebar.js`, `sky-layer.js`, `working.js`
- **Copy of Herdr's** `sheet-tabs` (version 0.1.21); see `.claude/skills/herdr-update`.
- **Docks:** `none`
- **Runs:** `git`
- **Reads shared:** `agents.marks`, `layout`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`, `setup.hidden`, `sidebar.width`, `tab.close-request`, `tab.rename-request`, `viewer.dirty`, `viewer.tabs`, `workspace.panels`
- **Writes shared:** `files.show`, `panels.collapsed`, `setup.hidden`, `tab.close-request`, `tab.rename-request`, `viewer.tabs`
- **Answers commands:** `explorer`, `prs`, `rename`, `rename-space`, `scm`, `search`, `show-hide`, `sidebar`
- **Keys:** `cmd-b` logo-tabs.sidebar, `cmd-shift-e` logo-tabs.explorer, `cmd-shift-e` logo-tabs.panel-files, `cmd-shift-f` logo-tabs.search, `cmd-shift-g` logo-tabs.panel-changes, `cmd-shift-m` logo-tabs.panel-music, `cmd-shift-o` logo-tabs.panel-docker, `cmd-shift-u` logo-tabs.panel-ccswap, `cmd-w` logo-tabs.close, `ctrl-shift-g` logo-tabs.scm, `f2` logo-tabs.rename, `shift-f2` logo-tabs.rename-space
