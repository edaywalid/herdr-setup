# now-playing: Music

Music: what Spotify is playing (songs from any playlist or album, podcasts, ads), with its cover, a seek bar and volume you can click or drag, and shuffle / previous / play / next / repeat. Talks to the Spotify app through AppleScript (no account or API key) and never starts it by itself. Keys: "now-playing.toggle", "now-playing.next", "now-playing.prev" in keys.json.

## Behavior to preserve

- Checks `pgrep -x Spotify` before any `osascript`: it never launches Spotify.
- Lyrics from lrclib.net send only song name, artist, album and length; click a line to seek. No volume row.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `fit.js`, `grip.js`, `main.js`, `mod.json`, `motion.js`
- **Docks:** `none`
- **Runs:** `curl`, `mkdir`, `open`, `pgrep`, `sh`, `test`
- **Network:** `https://lrclib.net/api`
- **Reads shared:** `panel.drag`, `panels.collapsed`, `panels.heights`, `panels.wants`
- **Writes shared:** `panel.drag`, `panel.swap`, `panels.collapsed`, `panels.heights`, `panels.wants`
- **Answers commands:** `next`, `prev`, `toggle`
- **Keys:** `cmd-alt-,` now-playing.prev, `cmd-alt-.` now-playing.next, `cmd-alt-space` now-playing.toggle
