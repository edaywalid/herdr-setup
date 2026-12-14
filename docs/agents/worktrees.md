# worktrees: Worktrees

Worktrees: every extra checkout of your repos (yours and the agents'), with what state it's in: merged (its PR merged, or main already has it), open PR, no PR, uncommitted changes, or missing. Open one as a space; remove it (only when it has no uncommitted changes, and its branch only when merged); or clear every merged, clean one at once. Uses tools/worktrees.py; nothing is ever forced.

## Behavior to preserve

- `tools/worktrees.py remove` refuses uncommitted changes and active processes (`lsof`); deletes a branch only if merged. Never force-remove.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `motion.js`
- **Docks:** `none`, overlay {'width': 760, 'height': 560}
- **Runs:** `git`, `python3`
- **Keys:** `cmd-alt-w` mod.open:worktrees
