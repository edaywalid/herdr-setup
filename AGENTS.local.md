# This machine's Herdr setup

- Theme: `themes/aura.json`, matching the person's Ghostty Aura palette (#15141b, accent #a277ff),
  used for dark mode via `settings.json` `"theme": { "light": "paper", "dark": "aura" }`.
  Terminal font matches Ghostty: JetBrainsMono Nerd Font Mono, weights 500/800.
  `hexxt-theme` and `graphite-deep` are kept as alternatives.
- Sidebar groups follow `CODE_ROOTS = ["work", "study"]` in `mods/logo-side/spaces.js`.
- Layout `herdr-logos` (clone of `main`) uses the mod `logo-side` (clone of `sheet-side`)
  so each space shows its project logo. Logos are set in `space-logos.json`; the
  `/herdr-maintain` Claude skill (`~/.claude/skills/herdr-maintain/SKILL.md`) explains
  how it works and how to maintain it. Don't edit the shipped `sheet-side` for this.
- The same sidebar has a **Servers** section under Agents (`mods/logo-side/servers.js`):
  TCP listeners whose process tree leads to a Herdr terminal, never ones under an agent
  (Claude Code, omp, Codex, ...), plus Docker containers a terminal started. Naming and
  filtering rules are pure functions in `detect.js`; run
  `node ~/.config/herdr-app/mods/logo-side/detect.test.mjs` after changing them.
- Notifications use `mods/my-toast` (layout root `"toast": "my-toast"` in `herdr-logos`): a dark banner
  fused to the top edge that springs down. Herdr's toast frame can't move, so the mod reopens each
  notification as a frameless window (see the comment at the top of its `main.js`).
- `keys.json` `terminal.shift-enter` sends `ESC CR` (same as the person's Ghostty config) so
  Shift+Enter is a newline in Claude Code. Editing keys.json made it the person's own file:
  new default shortcuts from Herdr updates must be added by hand.
- `programs.json` adds `agy --dangerously-skip-permissions` to the + agent menu (Antigravity)
  and an icon for `ccswap`. `agy`/`antigravity` are also in `AGENTS` in `mods/logo-side/detect.js`
  so the Servers list skips Antigravity's own ports.
- Hand-made logos for projects without one: `my-icons/power-age.png` (cut from the game's
  `game/assets/ui/icons.png`), `my-icons/noussour-s9.svg`, `my-icons/smart-water-iot.svg`.
- The `aura` theme sets agent status colors (working purple, blocked red, done green) and a
  lifted bright ANSI row. Pane gaps: 8 (`settings.json` `layouts.herdr-logos.pane_gaps`).
- Herdr.app is a macOS login item. No VS Code is installed, so the repo's VS Code theme and
  files-grip's "open in VS Code" click do nothing here.
- `mods/ccswap-watch` (Accounts panel) was rewritten: cards per account with plan state,
  "Week 79% used ... resets in 3d" over a thin bar, a pace warning only when the week
  won't last, no pace tick (the person found it unclear), refresh on changes to ccswap's
  sequence.json/accounts.json (watchFolder), hover actions (Switch, Pause/Enable, remove with
  inline confirm) and "+ Add" per provider. Add/remove/fix run `account.sh` in a terminal tab
  (they log in through a browser or ask y/N).
- Antigravity usage comes from `agy -p /usage --output-format json` directly, every 5 min:
  ccswap 1.1.1 rejects agy's whole answer when an unused bucket has `reset_time: null`, then
  shows days-old numbers. Drop this once ccswap parses null resets.
- Codex plan comes from the claims in `~/.codex/auth.json`'s id_token (plan type and
  `chatgpt_subscription_active_until`); ccswap's Codex plan label is stale. Never show the token.
- Antigravity kept an identical copy of its Keychain login in
  `~/.gemini/antigravity-cli/antigravity-oauth-token`, which makes ccswap refuse ("backend is
  ambiguous"). It was moved to `...oauth-token.ccswap-bak`; `account.sh fix agy` repeats that
  safely if it comes back.
- Accounts panel style the person wants: minimal. One line per limit (label, thin bar, %, time
  to reset), one bar color (accent for the active account, muted otherwise, red only at 90%+),
  no avatars, status dots, pills, pace lines or per-card notes. Actions only on hover.
- Accounts header has an "Auto" switch: it runs `ccswap auto --install-service` /
  `--uninstall-service` (launchd; switches Claude accounts at 90% by default). The person
  turns it on; an agent's own attempt to install it was blocked by Claude Code's classifier.
- ccswap-watch also sets the Dock badge to the number of agents waiting on the person.
- Phone access: Tailscale (Mac `users-macbook-pro`, Pixel 8 Pro), Remote Login on, mosh at
  /opt/homebrew/bin/mosh-server, CLI wrapper ~/.local/bin/tailscale. macOS firewall was off
  and OrbStack publishes Postgres/Redis/LDAP/mailpit on 0.0.0.0.
- `mods/docker-watch`: Docker panel (tab-bar button "Docker", block `p-docker` in herdr-glass and
  herdr-logos; logo-tabs PANELS includes "docker"). Containers by compose project, hover for
  logs (new tab), restart, start/stop. Uses OrbStack's docker at
  /Applications/OrbStack.app/Contents/MacOS/xbin/docker.
- Phone alerts: `mods/ccswap-watch/phone-alerts.js` posts to ntfy.sh topic in
  `mods/ccswap-watch/ntfy-topic.txt` when an agent turns blocked/done and the Mac has had no input
  for 2 min. Sends only program + space name. Delete the topic file to stop.
- OrbStack `docker.expose_ports_to_lan` and `machines.expose_ports_to_lan` set false
  (2026-12-11); applies after the person restarts OrbStack.
- 2026-12-12: merged upstream hexxt-git/herdr-config (now "Herdr Code", commit 0eaaae5) by hand,
  not with tools/install.mjs (it overwrites same-named mods). Active layout: `herdr-code`, with
  Aura, window_blur/colors/terminal_padding from herdr-glass, p-meals removed, p-docker added.
  Kept my ccswap-watch. Re-applied on the new logo-side (agy in AGENTS, CODE_ROOTS work/study
  in spaces.js groupOf) and logo-tabs (PANELS files/docker/ccswap, Docker button, no Nutrition).
  Keys merged without replacing mine; `layout:herdr-code` uses my-palette (cmd-shift-p) and
  my-settings (cmd-,). Backup before the merge: ~/.config/herdr-app.bak-2026-12-12.tgz.
  On the next upstream update: diff these mods again and re-apply the same patches.
- Accounts and Docker panels use Herdr Code's panel frame (grip.js + motion.js copied from upstream
  ccswap-watch: panelTitle fold chevron, panelFade, collapsedPanel), flat rows, 12pt text, thin
  dividers, no cards. Row tooltips say "X% used, resets in Y".
- Updating Herdr Code: `python3 ~/.config/herdr-app/tools/herdr-code-sync.py` (`--dry-run` first).
  It re-applies this machine's patches (PATCHES in the script); if one no longer applies it stops
  without changing anything. Keep PATCHES in step when changing logo-side/logo-tabs by hand.
- `mods/templates`: "Open project" picker (cmd-alt-n, or "Open project" in the palette). Projects
  and their tabs are in mods/templates/templates.json; picking one goes to its open space or makes it.
- 2026-12-12: old Herdr TUI server stopped (`herdr server stop`); OrbStack restarted so local-only
  ports apply. Containers have no restart policy: after an OrbStack restart, start them by hand.
- `mods/now-playing`: Music panel (Spotify via osascript; checks `pgrep -x Spotify` first so it
  never launches Spotify). Block `p-music` in all three layouts, PANELS has "music", sync script
  patches it. Keys: cmd-shift-m panel, cmd-alt-space play/pause, cmd-alt-. next, cmd-alt-, previous
  (mod commands: only while the panel is shown). Covers cached in mods/now-playing/art (last 8).
- `~/.local/bin/adb-phone`: adb to the Pixel over Tailscale (`adb-phone pair <port> <code>`, then
  `adb-phone <port>`). Draft ccswap bug report: tools/ccswap-agy-issue.md (not posted yet).

## Added 2026-12-12 (evening)
- Services (launchd, ~/Library/LaunchAgents): `com.herdr.keepawake` (tools/keep-awake.sh: caffeinate -i -s
  while any hc terminal is working + 10 min; state in tools/keep-awake.state; pause: touch tools/keep-awake.off),
  `com.herdr.remote` (tools/herdr-remote.py on :7429, answers only 127.0.0.1 and 100.64.0.0/10 with the token in
  tools/remote-token.txt (cookie after first visit); phone page to approve/deny/stop/reply), `com.herdr.hotkeys`
  (tools/bin/herdr-hotkeys from tools/src/hotkeys.swift: ctrl-alt-space = ask, ctrl-alt-a = board, from any app).
- Phone alerts (ccswap-watch/phone-alerts.js) carry only an "Open/Answer" link to the remote page, never the token.
- New mods: board (Agent board overlay, cmd-shift-a), ask (New agent, cmd-shift-n), db (Postgres peek, read-only,
  cmd-alt-d), recap (morning recap; auto once a day from ccswap-watch.recapOnce, date in tools/recap-last.txt),
  panels ports, github, today, notes (data/notes/<project>.md).
- Today panel: prayer times computed locally (mods/today/today.json: city, angles, offsets), calendar through
  tools/bin/HerdrCalendar.app (EventKit; run via cal-today.sh so macOS can ask). No deadlines section (removed at the user's request).
- Content-sized panels: each of our panels wraps its list in fit.js -> shared "panels.wants"; logo-tabs.applyFit
  gives exact heights smallest-first, Files/Notes (no want) stretch, leftovers share and scroll. Folds now just
  set px 34 (no weight gifts: they produced NaN sizes). layout.set alone loses to saved drag "clicks", so every
  size change is also sent with layout.resize (resizeAll).
- logo-tabs is synced by 3-way merge (tools/sync-base/logo-tabs/main.js is the upstream base), not regex patches.
- Living background: ccswap-watch/wallpaper.js tints layout colors by time of day (off: tools/wallpaper.off). Theme is hexxt-theme (dark) from hexxt-git/herdr-code since 2026-12-12; glass colors are its neutral blacks.
- Sounds: sounds/done.mp3, sounds/blocked.mp3 (generated with ffmpeg), set in settings.json.
- Accounts: pace forecast ("~18h" in yellow = at this pace the window is full before it resets).
- `herdr-app check mods/viewer` can print "interrupted" under load (prism.js is big): rerun, not a bug.
- Panels Docker/Ports/GitHub have a scope chip ("This project" = project of the focused terminal's cwd, matched to
  the deepest named space folder containing it; "All") and per-group Hide (footer "N hidden · show"); both in each
  mod's localStorage via scope.js (copied into each of our mods). Notes uses the same currentProject().
  Space.folder can be stale (the "~" space has power-age as its start folder), so never trust it alone.
- applyFit column height = open panels' heights + 34 per folded one (a folded panel's reported height is stale;
  trusting it caused a once-a-second flip between exact and shared sizes). Leftover is shared max-min fair
  (px each, the neediest stretches), with 8 px slack.
- Panel drag now MOVES (splice into the target's place, others shift), not swaps; sizes travel with the panel.
  A lone open panel also gets its content height (no stretched empty block).
- Side panels, UI audit 2026-12-12: click = solo (only that panel; again closes), ⇧-click / "panel-add-<id>" adds below.
  Top bar is icons only (30px, highlighted when open, name in tooltip). Column width per top panel
  (PANEL_WIDTHS, a drag of the edge is remembered per panel in logo-tabs localStorage "panels.widths").
- ~/.config/herdr-app is a local git repo (.gitignore keeps out tools/remote-token.txt, ntfy-topic.txt, runtime
  state, caches, tools/bin). herdr-code-sync.py commits before and after each sync. Never push without asking.
- New agent (mods/ask): "Separate worktree" (⌘W) runs tools/new-worktree.sh <repo> agent/<task-slug> <worktrees dir>
  (fetches origin's default branch, refuses an existing branch/dir), then space.new in that checkout with the task.
  Multi-repo projects (bortocall) show a repo picker: main clones only (.git is a dir), worktrees excluded.
- Ports panel quick commands: chips from the project's templates.json non-agent tabs + package.json scripts
  (dev/start/test/build/lint/typecheck/storybook, pm from lockfile) of the focused terminal's git root; click =
  tab.new focus:false. A dev/start chip whose folder already serves a port shows ":port" and opens it instead.
- Viewer: Herdr terminals put mods/files-grip/bin/open first in PATH (~/.zshrc line), so `open <file>` there
  shows PDFs/images/CSV/video in a viewer tab; outside Herdr it is the system open. Never make Herdr a system
  default app for file types (user wants macOS behaviour unchanged outside Herdr).
- Files panel has no PRs tab (MODES edited; "Pull requests" palette + logo-tabs.prs open the GitHub panel).
  files-grip/main.js and mod.json are 3-way merged on sync (bases in tools/sync-base/files-grip).
- GitHub panel "Check out" = tools/pr-worktree.sh: PR in <worktrees>/<repo>/pr-<n> on local branch pr-<n>,
  opened as a space; the repo's own checkout is never switched.
- Ports quick commands also read package.json of the template's folders (microclub -> HR-Events).
- Today/prayers: official times from api.aladhan.com calendarByCity (city/country/method 19 = Algeria's
  Ministry; only city+country sent), cached per month in data/prayer/<city>-<y>-<m>.json; local calc is the
  fallback (source: "local" forces it). The current prayer stays shown until the next one starts (Fajr until
  sunrise, Isha until Fajr), badge "now" for now_minutes (30) then "time". Friday Dhuhr = Jumuʿa; reminder
  remind_minutes_before (10, 0 = off). Header shows the Hijri date from the API.
- Backup remote: github.com/edaywalid/herdr-setup (PRIVATE). Push after commits.
- Agent summaries: mods/my-toast/summary.js (copied to board; Python twin gist() in herdr-remote.py): last
  agent message, its question when it asks one. my-toast enriches level success/warning toasts that carry
  action.args.terminal; phone ntfy text stays generic (privacy), the remote page shows the summary.
- Worktrees window (mods/worktrees, ⌥⌘W, palette "Worktrees") over tools/worktrees.py: list/remove; removal
  refuses uncommitted changes and any process whose cwd is inside (lsof); branch deleted only if merged
  (git -d, or GitHub says merged for squash merges). "Clean up N merged" removes merged + prunes missing.
- herdr-code-sync keeps files we add inside upstream mods; MERGED includes my-toast/main.js.
- Discord: user runs Discordo (~/go/bin/discordo, go install; not in PATH) by hand in a tab: palette "Discord"
  (templates/mod.json), programs.json "discordo" shows as Discord (my-icons/discord.svg). User logs in
  themselves; never automate it or wire agents/notifications to it (user-token automation = ToS + account risk).
- Discord panel: layout block p-discord = { terminal: <addr> } showing a background hc terminal named "discord"
  (Discordo, label herdr.panel=discord, no tab). logo-tabs.ensureDiscord restarts it when the panel opens and
  points the block at its address. Width 480.
- Browser: Chawan (brew `cha`, config ~/.config/chawan/config.toml: kitty images, session cookies, JS only on
  localhost). Panel p-browser (520px) + Discord p-discord are TERM_PANELS in logo-tabs: background hc terminals
  named "browser"/"discord" (no tab); ensureTerminal restarts the program when its panel opens and re-adds the
  block (Herdr drops a block whose terminal ended). Palette "Browser" opens a tab; Ports rows have "Preview in
  Herdr" (cha <url> in a tab). programs.json: cha = Browser, discordo = Discord. Carbonyl rejected (2023 Chromium).
