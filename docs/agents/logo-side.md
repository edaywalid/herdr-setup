# logo-side: logo-side

TODO: what it is, in one paragraph.

## Behavior to preserve

- Attention (`attention.js`): ⌘J / ⌃⌥A go to the blocked agent waiting longest, else the newest done one, never the one in front. Mark unread / Settle live in shared `agents.marks` and only change what is drawn (`working.js` `markedStatus`, `groupStatus`); Herdr's own state is untouched. Clean up ends only agents seen and quiet 30 min, not pinned, not unread, and only those the confirm listed.
- Spaces are grouped by `CODE_ROOTS = ["work", "study"]` in `spaces.js` (also `ROOTS` in `tools/worktrees.py`).
- `detect.js` lists `agy`/`antigravity` in `AGENTS`; run `node mods/logo-side/detect.test.mjs` after editing it.
- Sub-spaces nest under a parent (`shared("space.parents")`); agents headings show `parent › sub`.
- Run button: first press has an agent write `run/<project>/run.sh` (gitignored, never inside the project); Stop ends the whole process tree and its containers.
- Claude Code's own sub-agents show under their agent (`subagents.js`, `tools/claude-subagents.py`; asked 2026-12-23). Every 4 s, only while a Claude agent works or one is listed; finished ones stay 2 min. Published in shared `agents.subs`, which `logo-pane` reads too.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `.sky-v1.js`, `agents.js`, `attention.js`, `detect.js`, `detect.test.mjs`, `logos.js`, `main.js`, `menus.js`, `mod.json`, `motion.js`, `png.js`, `runner.js`, `servers.js`, `sidebar.js`, `sky-layer.js`, `sky.js`, `sky.test.mjs`, `skyview.js`, `spaces.js`, `subagents.js`, `subagents.test.mjs`, `sys.js`, `working.js`
- **Copy of Herdr's** `sheet-side` (version 0.1.21); see `.claude/skills/herdr-update`.
- **Docks:** `none`
- **Runs:** `bash`, `docker`, `find`, `git`, `lsof`, `ps`, `python3`, `sh`
- **Network:** `http://localhost:`, `https://wttr.in/?format=j1`
- **Reads shared:** `agents.marks`, `agents.sort`, `agents.subs`, `layout`, `setup.hidden`, `sidebar.width`, `space.colors`, `space.logo-request`, `space.logos`, `space.parents`, `space.run-request`, `space.sub-request`
- **Writes shared:** `agents.sort`, `agents.subs`, `space.colors`, `space.logo-request`, `space.logos`, `space.parents`, `space.run-request`, `space.sub-request`
- **Answers commands:** `clean-up`, `clean-up-now`, `clear`, `fog`, `needs-you`, `partly`, `rain`, `sky-stop`, `sky-tour`, `snow`, `space.rename`, `storm`
- **Keys:** `cmd-j` logo-side.needs-you
- **Tests:** `detect.test.mjs`, `sky.test.mjs`, `subagents.test.mjs` (`npm test`)
