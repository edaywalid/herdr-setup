# Herdr Setup — Agent & Maintainer Notes

This directory (`~/.config/herdr-app`) is the live Herdr Desktop configuration and a Git repository.
Herdr's shipped built-ins (`frame/`, `icons/`, default `mods/*`, default `layouts/*`), runtime state (`shared.json`, `view.json`, `telemetry/`, `data/`), secrets (`tools/remote-token.txt`, `mods/ccswap-watch/ntfy-topic.txt`), and personal presets (`space-logos.json`, `mods/templates/templates.json`, `mods/today/today.json`) are intentionally gitignored.

## Core Invariants

- **Active layout**: `layouts/herdr-code.json` (with `hexxt-theme` dark glass + time-of-day tint from `mods/ccswap-watch/wallpaper.js`; pause tint with `touch tools/wallpaper.off`). Alternative layouts: `herdr-glass`, `herdr-logos`. Alternative themes: `aura` (`#15141b`, `#a277ff`), `hexxt-ayu`, `paper` (light).
- **Terminal & Arabic/RTL**:
  - Font: `JetBrainsMono Nerd Font Mono`, weights 500/800.
  - `keys.json` `terminal.shift-enter` sends `ESC CR` for newlines in coding agents.
  - `settings.json` `terminal_rtl: true` orders Arabic text right-to-left (cells cannot ligate in Ghostty/Herdr terminals).
  - **Write box (`mods/compose`, `⌘I`)**: native GPUI textarea (joins Arabic + RTL) that sends to the focused terminal via `hc send`. **Never** send on `submit` or `Escape` — only on `⌘Enter` or the Send button.
- **Sidebar (`mods/logo-side`)**:
  - Groups spaces by `CODE_ROOTS = ["work", "study"]` in `spaces.js` (also scanned by `tools/worktrees.py`).
  - `detect.js` includes `agy` / `antigravity` in `AGENTS` so the Servers list ignores agent ports. Run `node mods/logo-side/detect.test.mjs` after editing `detect.js`.
- **Side panels & layout sizing (`mods/logo-tabs`)**:
  - Click icon = solo panel (again closes); Shift-click = stack below; drag grip = move/splice (not swap).
  - Panels wrap content in `fit.js` → `shared("panels.wants")`; `logo-tabs.applyFit` sizes open panels smallest-first (`px: 34` when folded — never trust a folded panel's stale height) and sends `layout.resize` (`resizeAll`) so saved drag sizes update.
  - Docker, Ports, GitHub, and Notes share `scope.js` (`currentProject()` resolves focused terminal `cwd`, never trusts `space.folder` alone).
  - Files panel has no PRs tab — PRs live in `mods/github` with isolated worktree checkout (`tools/pr-worktree.sh`).
- **Custom mods (`OURS` in `tools/herdr-code-sync.py`)**:
  - `ask`, `board`, `ccswap-watch`, `changes-grip`, `compose`, `db`, `docker-watch`, `github`, `notes`, `now-playing`, `open-prs`, `ports`, `recap`, `templates`, `today`, `worktrees`.
  - `ccswap-watch` stays minimal: one line per limit, thin bar, hover actions only, Dock badge = blocked agent count, optional `ntfy.sh` idle alerts (`phone-alerts.js` sends only program + space name, never terminal text or tokens).
  - `now-playing` checks `pgrep -x Spotify` before `osascript` so it never launches Spotify.
  - `today` fetches monthly Aladhan API calendar cached in `data/prayer/` with local astronomical fallback; reads macOS Calendar via `tools/bin/cal-today.sh` → `HerdrCalendar.app` (EventKit).
  - `my-toast` renders a frameless top-edge spring deck enriched by `summary.js` (Python twin `gist()` in `tools/herdr-remote.py`).
  - **Discord**: `p-discord` block runs `tools/discord-run.sh` in a background `hc` terminal (width 480). User authenticates Discordo manually — never automate user tokens.
  - **No embedded browser**: Herdr cannot embed web views; do not add terminal browsers or docked Chrome overlays.
- **Worktrees (`mods/ask`, `mods/github`, `mods/worktrees`)**:
  - `tools/new-worktree.sh` and `tools/pr-worktree.sh` create isolated checkouts without touching main clones.
  - `tools/worktrees.py remove` refuses uncommitted changes and active processes (`lsof`); deletes branches only if merged (`git -d` or GitHub PR merged). Never force-remove.
- **LaunchAgents (`services/*.plist.tmpl` → `~/Library/LaunchAgents/`)**:
  - `com.herdr.keepawake` (`tools/keep-awake.sh`), `com.herdr.remote` (`tools/herdr-remote.py`, `:7429`, `127.0.0.1` + `100.64.0.0/10` only, 6-digit pairing), `com.herdr.hotkeys` (`tools/bin/herdr-hotkeys`, Carbon).
- **Terminal `open` shim**: `~/.zshrc` prepends `mods/files-grip/bin` only when `$HC_TERMINAL_SOCKET` is set. Never change macOS system default file associations.
- **Upstream sync & validation**:
  - Run `./tools/doctor.sh --mods` after mod edits (`mods/viewer` can occasionally time out under load due to `prism.js` — rerun once).
  - Run `python3 tools/herdr-code-sync.py --dry-run` before syncing upstream `hexxt-git/herdr-config`. Keep `PATCHES`, `MERGED`, and `tools/sync-base/` aligned when editing upstream mods.
  - Never push to git remotes without asking the user first.
