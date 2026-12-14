# ports: Running

Does a server belong to the project in `folder`? Its own folder is inside, or it runs in a Claude scratchpad of a session started there (/private/tmp/claude-501/-Users-me-work-x/…).

## Behavior to preserve

- Panel title is "Running": programs in Herdr tabs by space (parent › sub), then servers and containers outside Herdr.
- Hides servers started by agents (process tree under claude/codex/agy, scratchpads) and herdr-remote.
- Stop asks first; containers via `docker stop`, outside servers via `kill -TERM`.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `fit.js`, `grip.js`, `main.js`, `mod.json`, `motion.js`, `scope.js`
- **Docks:** `none`
- **Runs:** `git`, `kill`, `lsof`, `open`, `ps`, `test`
- **Network:** `http://localhost:`
- **Reads shared:** `panel.drag`, `panels.collapsed`, `panels.heights`, `panels.wants`, `space.parents`
- **Writes shared:** `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`
