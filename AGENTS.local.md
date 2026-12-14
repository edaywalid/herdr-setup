# Herdr Setup, Agent & Maintainer Notes

This directory (`~/.config/herdr-app`) is the live Herdr Desktop configuration and a Git repository.
Herdr's shipped built-ins (`frame/`, `icons/`, default `mods/*`, default `layouts/*`), runtime state (`shared.json`, `view.json`, `telemetry/`, `data/`), secrets (`tools/remote-token.txt`, `mods/ccswap-watch/ntfy-topic.txt`), and personal presets (`space-logos.json`, `mods/templates/templates.json`, `mods/today/today.json`) are intentionally gitignored.

**Per-mod notes:** `docs/agents/<mod>.md` (index: `docs/agents/README.md`). Read a mod's page before changing it and
add to its "Behavior to preserve" when the user asks for something that must keep working. Facts below the marker are
generated: run `python3 tools/mod-notes.py` after changing a mod (CI checks it).

## Smoothness

Every redraw of any mod redraws the whole window. Measured 2026-12-14 with `sample`: drawing was ~18% of the main thread
while an agent worked, mod scripts ~5%. So in our mods:

- No `.loop()` and no `.spin()` on anything shown for long (working agents, music, running programs). Step with
  `.frames([...], 250)` (see `working.js`). `npm run check` fails on `.loop(` in our mods.
- `cx.notify()` from a timer only when the shown text changes (`today` redraws once a minute) and only while the
  panel is shown and the window visible.
- Profile: `sample <Herdr pid> 10 -file out.txt`, then bucket the main thread (display_link_frame = drawing,
  scheduler = mod timers, call_render = mod render).

## Core Invariants

- **Active layout**: `layouts/herdr-setup.json` (with `obsidian` dark glass + time-of-day tint from `mods/ccswap-watch/wallpaper.js`; pause tint with `touch tools/wallpaper.off`). Alternative layouts: `herdr-glass`, `herdr-logos`. Alternative themes: `aura` (`#15141b`, `#a277ff`), `ayu-glass`, `paper` (light).
- **Terminal & Arabic/RTL**:
  - Font: `JetBrainsMono Nerd Font Mono`, weights 500/800.
  - `keys.json` `terminal.shift-enter` sends `ESC CR` for newlines in coding agents.
  - `settings.json` `terminal_rtl: true` orders Arabic text right-to-left (cells cannot ligate in Ghostty/Herdr terminals).
  - **Write box (`mods/compose`, `⌘I`)**: native GPUI textarea (joins Arabic + RTL) that sends to the focused terminal via `hc send`. **Never** send on `submit` or `Escape`: only on `⌘Enter` or the Send button.
- **Sidebar (`mods/logo-side`)**:
  - Groups spaces by `CODE_ROOTS = ["work", "study"]` in `spaces.js` (also scanned by `tools/worktrees.py`).
  - `detect.js` includes `agy` / `antigravity` in `AGENTS` so the Servers list ignores agent ports. Run `node mods/logo-side/detect.test.mjs` after editing `detect.js`.
- **Side panels & layout sizing (`mods/logo-tabs`)**:
  - Click icon = solo panel (again closes); Shift-click = stack below; drag grip = move/splice (not swap).
  - Panels wrap content in `fit.js` → `shared("panels.wants")`; `logo-tabs.applyFit` sizes open panels smallest-first (`px: 34` when folded, never trust a folded panel's stale height) and sends `layout.resize` (`resizeAll`) so saved drag sizes update.
  - Docker, Ports, GitHub, and Notes share `scope.js` (`currentProject()` resolves focused terminal `cwd`, never trusts `space.folder` alone).
  - Files panel has no PRs tab, PRs live in `mods/github` with isolated worktree checkout (`tools/pr-worktree.sh`).
- **Mods**: all maintained here, no upstream (independent since 2026-12-14; provenance in NOTICE.md). Our own:
  - `ask`, `board`, `ccswap-watch`, `clickup-tasks`, `compose`, `db`, `docker-watch`, `github`, `notes`, `now-playing`, `open-path`, `ports`, `recap`, `templates`, `today`, `worktrees` (16). The rest (logo-side, logo-tabs, files-grip, viewer, my-*, changes-grip, open-prs, video-bar) began as copies of other code (NOTICE.md) and are now ours to change freely.
  - `ccswap-watch` stays minimal: one line per limit, thin bar, hover actions only, Dock badge = blocked agent count, optional `ntfy.sh` idle alerts (`phone-alerts.js` sends only program + space name, never terminal text or tokens).
  - `now-playing` checks `pgrep -x Spotify` before `osascript` so it never launches Spotify. It shows synced lyrics from
    lrclib.net beside the cover (only the song's name, artist, album and length are sent; click a line to seek), and has no
    volume row. Discord and Music are independent panels (Discord no longer pulls Music in; the user asked, 2026-12-14).
  - `clickup-tasks`: its own panel. Needs a personal API token in `mods/clickup-tasks/token.txt` (gitignored).
    Polls every 30 s while open and the window is active, and at once on open/return (no webhooks: they need a
    public URL). Skips refreshes while a status move is in flight so an older answer can't undo it.
  - `open-path` ("Files on screen", `⌥⌘O`, terminal right-click menu): reads the terminal via `hc read`, finds paths
    (joins lines a TUI wrapped, resolves ~ and relative to cwd or git root), keeps those on disk. ↵ Herdr viewer,
    ⌘↵ default app, ⌘R Finder. Run `node mods/open-path/paths.test.mjs` after editing `paths.js`.
  - `viewer`: PDFs, images, CSV, office docs etc. poll their file every 1 s and reload once
    a change settles (two equal looks), keeping zoom/page/scroll. Text/Markdown already followed the disk.
  - Run button (`logo-side/runner.js`, `tools/space-run.py`): Run/Stop on each space row. The first press has your agent write
    `run/<project>/run.sh` (kept in the app folder, gitignored, never in the project), later presses run it in a "Run" tab;
    right-click has Run staging / Run prod. Stopping cleans up the run's whole process tree and the containers it started.
  - `tools/restore-spaces.py`: recreates saved spaces and their logos from `data/spaces-backup/` (`--check`, `--save`).
  - `today` fetches monthly Aladhan API calendar cached in `data/prayer/` with local astronomical fallback; reads macOS Calendar via `tools/bin/cal-today.sh` → `HerdrCalendar.app` (EventKit).
  - `my-toast` renders a frameless top-edge spring deck enriched by `summary.js` (Python twin `gist()` in `tools/herdr-remote.py`).
  - **Discord**: `p-discord` block runs `tools/discord-run.sh` in a background `hc` terminal (width 480). User authenticates Discordo manually, never automate user tokens.
  - **No embedded browser**: Herdr cannot embed web views; do not add terminal browsers or docked Chrome overlays.
- **Worktrees (`mods/ask`, `mods/github`, `mods/worktrees`)**:
  - `tools/new-worktree.sh` and `tools/pr-worktree.sh` create isolated checkouts without touching main clones.
  - `tools/worktrees.py remove` refuses uncommitted changes and active processes (`lsof`); deletes branches only if merged (`git -d` or GitHub PR merged). Never force-remove.
- **LaunchAgents (`services/*.plist.tmpl` → `~/Library/LaunchAgents/`)**:
  - `com.herdr.keepawake` (`tools/keep-awake.sh`), `com.herdr.remote` (`tools/herdr-remote.py`, `:7429`, `127.0.0.1` + `100.64.0.0/10` only, 6-digit pairing), `com.herdr.hotkeys` (`tools/bin/herdr-hotkeys`, Carbon).
- **Terminal `open` shim**: `~/.zshrc` prepends `mods/files-grip/bin` only when `$HC_TERMINAL_SOCKET` is set. Never change macOS system default file associations.
- **Repo tooling (2026-12-14)**:
  - `npm test` runs every `mods/*/*.test.mjs` through `tools/test/register.mjs` (our own stand-ins for `herdr`,
    `gpui-kit`, `gpui-base`, `herdr-test`, plus an in-memory localStorage). New tests go next to their mod.
  - `npm run check` (tools/test/check.mjs): JSON parses, mods complete, nothing private tracked, no em dash in .md.
  - CI: `.github/workflows/checks.yml` runs both plus shell/Python syntax on every push and PR.
  - `.claude/skills/herdr-update`: after a Herdr update, diff Herdr's shipped mods against our copies; log in
    `docs/herdr-updates.md` (baseline app 0.1.21, core 0.1.23).
  - `tools/import-old.py` (`./setup.sh --import`): brings a new user's own keys/mods/layouts/themes back from
    `~/.config/herdr-app.before` without replacing ours.
  - License: our own code MIT (`LICENSE`); what came from elsewhere keeps its terms (`NOTICE.md`, `LICENSES/`).
  - Gallery: root `RECIPE.md` + `preview.png` describe the herdr-setup layout (herdr.dev/layouts needs the repo
    topic `herdr-layout`; ask before setting it).
- **Validation**:
  - Run `./tools/doctor.sh --mods` after mod edits (`mods/viewer` can occasionally time out under load due to `prism.js`: rerun once).
  - No upstream sync any more (the sync script and tools/sync-base were removed 2026-12-14). Don't reintroduce one.
  - Never push to git remotes without asking the user first.

## Details worth keeping (from the earlier, longer notes)

- Accounts panel: Antigravity usage comes from `agy -p /usage --output-format json` every 5 min, because
  ccswap 1.1.1 rejects agy's whole answer when a bucket has `reset_time: null` (bug report drafted in
  tools/ccswap-agy-issue.md, not posted). Codex plan comes from the claims of ~/.codex/auth.json's
  id_token; never show the token. A duplicate Antigravity login in
  ~/.gemini/antigravity-cli/antigravity-oauth-token makes ccswap refuse ("backend is ambiguous"): it was
  moved to ...oauth-token.ccswap-bak; `account.sh fix agy` repeats that safely. Pace forecast "~18h"
  (yellow) = the window fills before it resets.
- Hand-made logos: my-icons/power-age.png, noussour-s9.svg, smart-water-iot.svg, discord.svg.
- Phone alerts (ntfy.sh) carry only program + space name and an Open/Answer link to the remote page,
  never a login secret or terminal text (ntfy.sh is a public server). The remote page shows summaries.
- Remote page pairing: GET /api/pair-code only from 127.0.0.1; phone types the 6-digit code at /pair
  (10 min, one use, 5 tries). Cookie SameSite=Lax so notification taps keep the login.
- Keep-awake: caffeinate -i -s -m while any hc terminal is working, +10 min; lid close still sleeps
  (pmset disablesleep was offered, not applied).
- Repo: github.com/edaywalid/herdr-setup (public). Credits and licenses live only in NOTICE.md.
- Prayer times: official monthly calendar from api.aladhan.com (method 19 Algeria, only city+country
  sent), cached in data/prayer/; the current prayer stays shown until the next one (Fajr until sunrise).
- Panels the user rejected (don't rebuild): Deadlines in Today, Chawan terminal browser, docked Chrome.
- README images: assets/banner.png and assets/panels.png are drawn from assets/src/*.html (real theme colors
  and panel icons, made-up project names) and rebuilt with `python3 assets/src/build.py` (headless Chrome, 2x).
  The user rejected Antigravity's earlier banner (it showed someone else's workspace). Docs: README, docs/SETUP.md,
  docs/PHONE.md, docs/HOW-IT-WORKS.md, docs/SHORTCUTS.md. No em dashes in any of them.
- README images are real screenshots from demo/: a throwaway Herdr window
  (~/.herdr-demo, HC_SESSION=herdr-demo) with the user's own project names (bortocall, microclub, vinted,
  power-age, noussour-s9, s9 courses), made-up work, Algiers prayer times, fake ccswap/gh/agy/calendar in
  demo/fake. Never use other people's project names or another city. start.sh, stage.sh, shoot-all.sh
  (needs Screen Recording), stop.sh. Banner = assets/src/banner.html around assets/overview.png, wordmark
  "❯ herdr-setup" + pink cursor, no invented logo. mods/github and mods/recap call `gh` from PATH.
- PR #1 (wailbentafat) merged with fixes: ClickUp block in herdr-setup/glass, ClickUp is its own panel (top-bar icon), not tied to GitHub; it needs
  mods/clickup-tasks/token.txt. Token sent to curl via a 600 header file (.auth-header, ignored).
  ClickUp panel: list picker (saved), tasks grouped by the list's statuses (done/closed folded), Mine toggle,
  status dot = move to another status (PUT /task/{id}). GitHub "Review with an agent" opens a picker of installed agents (knownAgents), last used first.
- Moving a tab's agent to another space: space.select target, terminal.park <t>, terminal.keep <t> (new tab there), tab.rename. Nest by script: herdr-app do logo-side.nest-<child>-under-<parent>. bortocall has sub-spaces security, features, product (2026-12-14).
- Agents list headings show "parent › sub-space"; right-click an agent: mods/move-agent popup moves it to any space/sub-space (park + keep + rename).
- Ports panel is now "Running" (pulse icon): non-agent, non-shell programs in Herdr tabs by space (parent › sub), port shown when found, Stop = hc interrupt; then servers/containers outside Herdr. Sidebar Servers list removed.
- Running panel hides servers started by agents (process tree under claude/codex/agy…, scratchpads) and herdr-remote; LAN label = listens on all addresses; Stop (with a Stop? confirm) works for containers (docker stop) and outside servers (kill -TERM).
