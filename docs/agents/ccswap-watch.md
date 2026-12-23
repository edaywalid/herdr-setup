# ccswap-watch: ccswap-watch

Accounts panel: every ccswap account (Claude Code, Codex, Antigravity) as a card with its usage windows, pace, plan state and actions. Switch / disable / enable run here; add and remove open a terminal tab (account.sh) because they log in through a browser or ask y/N.

## Behavior to preserve

- Minimal: one line per limit, thin bar, hover actions only.
- Dock badge = blocked agent count.
- Phone alerts (ntfy.sh, public) carry only program + space name, never terminal text or tokens.
- Antigravity usage comes from `agy -p /usage` every 5 min (ccswap rejects agy's answer when a bucket has `reset_time: null`). Never show the Codex token.
- Desktop alerts (`desktop-alerts.js`): only while Herdr is not the front app, one per agent state change, nothing leaves the Mac; click opens the agent when terminal-notifier is installed. `touch tools/desktop-alerts.off` turns them off.
- Also hosts the time-of-day glass tint (`wallpaper.js`); `touch tools/wallpaper.off` pauses it.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `account.sh`, `desktop-alerts.js`, `fit.js`, `grip.js`, `main.js`, `mod.json`, `motion.js`, `phone-alerts.js`, `scope.js`, `wallpaper.js`
- **Docks:** `none`
- **Runs:** `agy`, `ioreg`, `osascript`, `test`
- **Network:** `http:`, `https://api.openai.com/auth`, `https://ntfy.sh`
- **Reads shared:** `panel.drag`, `panels.collapsed`, `panels.heights`, `panels.wants`, `setup.hidden`
- **Writes shared:** `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`
