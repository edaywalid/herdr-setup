# Setup guide

Everything you need to get this setup running on a Mac, make it yours, and fix what doesn't work.

- [What you need](#what-you-need)
- [Install](#install)
- [Make it yours](#make-it-yours)
- [Permissions](#permissions)
- [When something doesn't work](#when-something-doesnt-work)

---

## What you need

### Required

| What | Why | Get it |
|---|---|---|
| A Mac with **Apple Silicon**, macOS 14+ | Herdr's Mac builds are Apple Silicon only | |
| **[Herdr](https://herdr.dev)** | The app this whole repo configures. It also installs the `herdr-app` and `hc` commands in `~/.local/bin` | herdr.dev |
| **Xcode Command Line Tools** | `git`, and `swiftc` to build the hotkeys and calendar helpers | `xcode-select --install` |
| **Python 3** | The phone page and worktree tool | comes with the tools above |
| **Node.js 20+** | The `open` command inside Herdr terminals | `brew install node` |
| **JetBrainsMono Nerd Font** | The terminal font | `brew install --cask font-jetbrains-mono-nerd-font` |

### Optional (each one turns on a feature)

| Tool | Turns on | Get it |
|---|---|---|
| Coding agents: `claude`, `codex`, `agy`, `opencode`… | The agents themselves; New agent offers the ones installed | each agent's installer |
| **GitHub CLI** (`gh`) | GitHub panel, PR checkout, *Review with an agent*, the morning recap's PRs | `brew install gh && gh auth login` |
| **ripgrep** (`rg`) | Code search in the Files panel (`⌃⌥F`) | `brew install ripgrep` |
| **OrbStack** or Docker | Docker panel, containers in Ports, Database peek (it runs `psql` inside the container) | `brew install --cask orbstack` |
| **[ccswap](https://github.com/errhythm/ccswap)** | Accounts panel (usage of Claude, Codex and Antigravity) and switching Claude accounts before a limit. Add your accounts with `ccswap add` | `uv tool install ccswap` (or `pipx install ccswap`) |
| **Tailscale** | Reaching the phone page from anywhere | `brew install --cask tailscale` |
| **Discordo** | Discord panel and tab | `go install github.com/ayn2op/discordo@latest` (not in Homebrew) |
| **Spotify** | Music panel (it never starts Spotify by itself) | Spotify app |
| **poppler** | PDFs in the viewer (`pdfinfo`, `pdftoppm`) | `brew install poppler` |
| **terminal-notifier** | Click a desktop alert to open that agent | `brew install terminal-notifier` |
| **ClickUp API token** | ClickUp panel (your tasks, live every 30 s while it is open) | see [ClickUp](#clickup-modsclickup-taskstokentxt) below |

The quick way to get the common ones:

```sh
brew install node ripgrep gh poppler terminal-notifier
brew install --cask font-jetbrains-mono-nerd-font orbstack tailscale
uv tool install ccswap        # Accounts panel; needs uv: brew install uv
```

---

## Install

Install Herdr from herdr.dev, open it once so it installs `herdr-app` and `hc` in `~/.local/bin`, and quit it
(⌘Q) before swapping its folder. Then:

```sh
mv ~/.config/herdr-app ~/.config/herdr-app.before 2>/dev/null     # keep any existing config
git clone https://github.com/edaywalid/herdr-setup.git ~/.config/herdr-app
cd ~/.config/herdr-app && ./setup.sh
```

`./setup.sh` does seven things and is safe to run again:

1. **Personal files**: creates `templates.json`, `today.json` and `space-logos.json` from their `*.example.json`
   versions, never overwriting ones you already have.
2. **Your old setup**: from `~/.config/herdr-app.before` it brings back your key bindings (only those whose keys
   this setup leaves free; clashes are listed), and your own mods, layouts and themes whose names are free here.
   Herdr's shipped ones are skipped: Herdr writes them itself. Alone: `./setup.sh --import`.
3. **Helpers**: builds the global hotkeys (`⌃⌥Space`, `⌃⌥A`) and the calendar reader into `tools/bin/`.
4. **Background services**: installs three LaunchAgents (keep the Mac awake while agents work, the phone page,
   the hotkeys) into `~/Library/LaunchAgents/` and starts them.
5. **Shell**: adds one line to `~/.zshrc` so `open file.pdf` *inside Herdr terminals* opens Herdr's viewer.
   Everywhere else `open` is untouched.
6. **Layout**: starts Herdr if needed and switches it to the `herdr-setup` layout.
7. **Check**: runs `tools/doctor.sh`, which lists what's installed, what's optional and what's missing.

One step only: `./setup.sh --configs`, `--import`, `--build`, `--services`, `--shell`, `--switch` (make `herdr-setup` the active
layout) or `--check`. Add `--dry-run` to see what it would do.

---

## Make it yours

### Your projects: `mods/templates/templates.json`

Used by **Open project** (`⌥⌘N`), **New agent** and the ▶ buttons in **Ports**.

```json
{
  "projects": [
    {
      "name": "my-app",
      "folder": "~/work/my-app",
      "tabs": [
        { "name": "Claude", "argv": ["claude"] },
        { "name": "dev", "argv": ["pnpm", "dev"] }
      ]
    }
  ]
}
```

### Prayer times and calendar: `mods/today/today.json`

- `city`, `country`: your location. Times come from the Aladhan API with your country's official method
  (`method`, 19 = Algeria), cached once a month in `data/prayer/`. Only the city and country are sent.
- `"source": "local"` computes the times on your Mac instead, with no network.
- `now_minutes`: how long the current prayer shows a bright **now** badge (it stays shown until the next prayer).
- `remind_minutes_before`: the early reminder; `0` turns it off. `pause_music` pauses Spotify at prayer time.
- `study.folder`: the folder whose subfolders show as course buttons.

### ClickUp: `mods/clickup-tasks/token.txt`

Create a personal token in ClickUp (Settings > Apps > API Token) and save it, alone on one line, in
`mods/clickup-tasks/token.txt`. The file is gitignored and the token reaches `curl` only through a
private header file, never on a command line. The panel refreshes every 30 s while it is open and the
window shows, and at once when you open it or come back to the window.

### Logos: `space-logos.json`

A logo per project folder in the sidebar. Projects without an entry use the repo's own logo or favicon if it has one,
else a letter tile.

```json
{ "~/work/my-app": "apps/web/public/favicon.svg" }
```

### Where your projects live

The sidebar groups spaces under `~/work` and `~/study`, and the Worktrees window looks there. To use other folders,
change `CODE_ROOTS` in `mods/logo-side/spaces.js` and `ROOTS` in `tools/worktrees.py`.

### Look

The `herdr-setup` layout uses **obsidian** in dark mode and **paper** in light mode, on frosted glass. `aura` and
`ayu-glass` are there too (`⌘,` → Look). The glass tint shifts slightly with the time of day; to stop it:
`touch tools/wallpaper.off`.

---

## Permissions

- **Calendars**: the first time the Today panel reads your calendar, macOS asks to allow **Herdr calendar**.
  Allow it once (System Settings → Privacy & Security → Calendars).
- **Automation**: the Music panel asks once to control Spotify.
- **Hotkeys** need no Accessibility permission.
- Nothing here changes which app opens your files outside Herdr.

---

## When something doesn't work

| Symptom | Try |
|---|---|
| A panel is empty or missing | `./tools/doctor.sh --mods` checks every panel; `herdr-app status` shows errors |
| `⌃⌥Space` does nothing | `launchctl list \| grep herdr` should list `com.herdr.hotkeys`; rerun `./setup.sh --services` |
| The phone page doesn't load | Tailscale must be on, on the Mac and the phone; see [PHONE.md](PHONE.md) |
| The Mac still sleeps | It stays awake only while an agent works (+10 min), and closing the lid always sleeps |
| Arabic letters look separated in terminals | Terminals can't join Arabic letters; type with the Write box (`⌘I`), read replies on the Agent board |
| `viewer` fails `doctor --mods` once | It's a big panel; run the check again |
