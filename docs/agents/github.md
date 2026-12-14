# github: GitHub

GitHub: pull requests waiting for your review and your own open ones, across every repo, with checks (pass / fail / running) and review state. Click to open on GitHub; hover for copy link and "Review with an agent" (a Claude tab in that repo's local checkout, asked to review the PR).

## Behavior to preserve

- PR checkout goes into its own worktree (`tools/pr-worktree.sh`), never the main clone.
- "Review with an agent" picks from installed agents (`knownAgents()`), last used first.
- Calls `gh` from PATH.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `fit.js`, `grip.js`, `main.js`, `mod.json`, `motion.js`, `scope.js`
- **Docks:** `none`
- **Runs:** `open`, `zsh`
- **Reads shared:** `panel.drag`, `panels.collapsed`, `panels.heights`, `panels.wants`
- **Writes shared:** `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`
