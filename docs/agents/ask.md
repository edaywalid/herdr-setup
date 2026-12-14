# ask: New agent

New agent: type a task, pick the project and the agent, Enter. The agent starts in a new tab of that project's space (made from templates.json when it isn't open) with the task as its first message. Tab / shift-tab: project; ⌘1-9: agent. Opened with ⌘⇧N, or ⌃⌥Space from any app. "Separate worktree" (⌘W) gives the agent its own branch (agent/<task words>) and checkout, made from the remote's latest default branch in Herdr's worktree folder (settings.json worktrees.directory), so parallel agents never touch each other's files. In a folder of several repos, pick the repo.

## Behavior to preserve

- None recorded yet. Add here what the person asks to keep working.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `motion.js`
- **Docks:** `none`, overlay {'width': 560, 'height': 420}
- **Runs:** `find`
- **Keys:** `cmd-shift-n` mod.open:ask
