<p align="center">
  <img src="assets/banner.png" alt="herdr-setup — Herdr Desktop macOS Workspace" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS-14%2B-0a0a0a?style=flat-square&logo=apple&logoColor=fafafa" alt="macOS 14+" />
  <img src="https://img.shields.io/badge/Herdr_Desktop-0.1.21%2B-a277ff?style=flat-square" alt="Herdr Desktop" />
  <img src="https://img.shields.io/badge/Custom_Mods-14-61ffca?style=flat-square" alt="14 Custom Mods" />
  <img src="https://img.shields.io/badge/Services-3_LaunchAgents-407ed6?style=flat-square" alt="3 LaunchAgents" />
</p>

<p align="center">
  <a href="#workflow">Workflow</a> ·
  <a href="#features">Features</a> ·
  <a href="#requirements">Requirements</a> ·
  <a href="#setup">Setup</a> ·
  <a href="#shortcuts">Shortcuts</a> ·
  <a href="#repository-structure">Structure</a> ·
  <a href="#maintenance--upstream-sync">Upstream Sync</a>
</p>

---

**`herdr-setup`** is a complete, modular macOS configuration for [Herdr Desktop](https://herdr.dev) built on top of [`herdr-code`](https://github.com/hexxt-git/herdr-config). It turns Herdr into a unified frosted-glass command center for running multiple coding agents (**Claude Code**, **Codex**, **Antigravity**, **oh-my-pi**), editing code & diffs, managing Docker/Postgres/GitHub/worktrees, composing RTL Arabic prompts, and approving or replying to agents from your phone over Tailscale.

---

## Workflow

How every piece connects during a day of multi-agent development:

```mermaid
flowchart LR
    A["⌃⌥Space / ⌘⇧N\nLaunch Agent\n(Optional Worktree)"] --> B["Herdr Workspace\nSpaces · Agents · Servers\n+ File & Diff Tabs"]
    B --> C["Content-Sized Panels\nFiles · Docker · Ports\nGitHub · Notes · Today\nMusic · Discord · Accounts"]
    B --> D["⌘I Write Box\nArabic / RTL & Long Prompts"]
    B --> E["com.herdr.keepawake\nCaffeinate while working\n+ 10m grace"]
    B -->|Blocked / Done| F["my-toast Deck\n+ Dock Badge\n+ ntfy Idle Alert"]
    F --> G["⌘⇧A Agent Board\nor Tailscale Phone Remote\nApprove · Deny · Stop · Reply"]
    B -->|PR Ready| H["GitHub Panel\nPR Worktree Checkout\n& ⌥⌘W Safe Cleanup"]
```

---

## Features

### Content-Sized Side Panels
Click any icon in the top-right tab bar to **solo** that panel (click again to close); **Shift-click** to stack multiple panels; drag a panel's top grip to reorder. Every panel sizes itself dynamically to its content (`fit.js`) and remembers its column width.

| Panel | Shortcut | What It Does |
| :--- | :---: | :--- |
| **Files & SCM** | `⌘⇧E` / `⌘⇧G` | VS Code-style explorer, side-by-side diffs with hunk staging, branch graph, fuzzy ripgrep search (`⌃⌥F`), Notion-style Markdown & media viewers |
| **Accounts** | `⌘⇧U` | Minimal usage bars across Claude, Codex & Antigravity (`ccswap`), pace warnings, hover switch/pause/add, Dock badge count, and Auto-switch toggle |
| **Docker** | `⌘⇧O` | OrbStack/Docker containers grouped by compose project with hover start/stop/restart/logs and project scoping |
| **Ports** | — | Live local TCP listeners + container ports + one-click quick-run chips from `package.json` and `templates.json` |
| **GitHub** | — | Live PRs for the active repo with status pills and 1-click isolated worktree checkout (`pr-worktree.sh`) |
| **Notes** | — | Per-project Markdown scratchpad stored in `data/notes/<project>.md` following your focused terminal |
| **Today** | — | Official prayer times (Aladhan API with monthly cache + offline fallback, Jumua, Hijri date, optional Spotify pause) + macOS Calendar (`EventKit`) |
| **Music** | `⌘⇧M` | Spotify mini-player with cached album art and media shortcuts (never auto-launches Spotify) |
| **Discord** | — | Embedded background `discordo` terminal panel (480px) resolved portably via `tools/discord-run.sh` |

### Overlays & Productivity Tools

| Overlay | Shortcut | What It Does |
| :--- | :---: | :--- |
| **Agent Board** | `⌘⇧A` / `⌃⌥A` | Mission control for all running agents — shows each agent's last message/question with context-aware actions (choices, approve/deny, stop, reply) |
| **New Agent** | `⌘⇧N` / `⌃⌥Space` | Launch any coding agent in a project, or toggle **Separate worktree (`⌘W`)** to isolate the task on a fresh branch |
| **Write Box (RTL)** | `⌘I` | Native GPUI textarea with proper Arabic letter joining & RTL layout; sends cleanly to the focused terminal via `hc send` (`⌘↩` sends, `Esc` cancels) |
| **Worktrees** | `⌥⌘W` | Lists linked git worktrees with uncommitted-change and active-process (`lsof`) safety checks + one-click cleanup of merged branches |
| **Database Peek** | `⌥⌘D` | Read-only Postgres table & query inspector across local and Docker/OrbStack databases |
| **Open Project** | `⌥⌘N` | Jump to or bootstrap multi-tab workspaces defined in `mods/templates/templates.json` |
| **Morning Recap** | Palette | Daily auto-recap of overnight agent activity and GitHub status |

### Background macOS Services (`services/`)
- **`com.herdr.hotkeys`** — Native Carbon global hotkeys (`⌃⌥Space` → New agent, `⌃⌥A` → Agent board) from any app, **no Accessibility permission needed**.
- **`com.herdr.keepawake`** — Runs `caffeinate -i -s` while any Herdr agent is working plus a 10-minute grace period (pause anytime with `touch tools/keep-awake.off`).
- **`com.herdr.remote`** — Lightweight phone dashboard on `:7429` restricted strictly to `127.0.0.1` and Tailscale (`100.64.0.0/10`), paired via a single-use 6-digit code. See [`docs/REMOTE.md`](docs/REMOTE.md).

---

## Requirements

| Category | Essentials |
| :--- | :--- |
| **Core (Required)** | macOS 14+, [Herdr.app](https://herdr.dev) (with `herdr-app` & `hc` CLIs enabled), Git, Python 3, Xcode CLT (`swiftc`), Node 20+, JetBrainsMono Nerd Font |
| **Optional Panels** | `ripgrep` (Code search), `gh` (GitHub & PR worktrees), `ccswap` (Accounts), OrbStack/Docker (Docker & DB), `libpq`/`psql` (DB peek), Tailscale (Phone remote), `discordo` (Discord), Spotify (Music) |

Quick Homebrew install for the recommended toolkit:

```sh
brew install node ripgrep gh libpq
brew install --cask font-jetbrains-mono-nerd-font orbstack tailscale
```

Full dependency breakdown and macOS permissions guide: **[`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md)**.

---

## Setup

### 1. Clone into `~/.config/herdr-app`

> **Existing Herdr users:** Back up your current config before cloning:
> ```sh
> mv ~/.config/herdr-app ~/.config/herdr-app.backup
> ```

```sh
git clone git@github.com:edaywalid/herdr-setup.git ~/.config/herdr-app
cd ~/.config/herdr-app
```

### 2. Run the bootstrapper

```sh
./setup.sh
```

What `./setup.sh` does (idempotently — safe to re-run anytime):
1. **Seeds personal configs** from `*.example.json` (`space-logos.json`, `mods/templates/templates.json`, `mods/today/today.json`) without ever overwriting existing files.
2. **Compiles native Swift helpers** (`tools/bin/herdr-hotkeys` and ad-hoc signed `tools/bin/HerdrCalendar.app`) and installs `cal-today.sh`.
3. **Installs & loads LaunchAgents** from `services/*.plist.tmpl` into `~/Library/LaunchAgents/`.
4. **Wires shell integration** (`open <file>` inside Herdr terminals opens files directly in Herdr viewer tabs without changing macOS defaults).
5. **Runs `tools/doctor.sh --mods`** to verify dependencies, services, and `herdr-app check` on every active mod.

<details>
<summary>Selective <code>setup.sh</code> flags</summary>

```sh
./setup.sh --dry-run    # preview every step without making changes
./setup.sh --configs    # only seed missing personal *.json files
./setup.sh --build      # only recompile Swift helpers
./setup.sh --services   # only reinstall & reload LaunchAgents
./setup.sh --shell      # only wire ~/.zshrc open shim
./setup.sh --switch     # switch active Herdr layout to herdr-code
./setup.sh --check      # run tools/doctor.sh --mods
```

</details>

### 3. Switch layout & personalize

```sh
./setup.sh --switch
```

Then edit your gitignored personal configs (see **[`docs/CUSTOMIZATION.md`](docs/CUSTOMIZATION.md)**):
- `space-logos.json` — map your project folders to custom SVG/PNG logos
- `mods/templates/templates.json` — define your favorite multi-tab project templates
- `mods/today/today.json` — set your city, prayer calculation method & calendar lead time

### 4. Optional: Pair your phone over Tailscale

```sh
curl -s http://127.0.0.1:7429/api/pair-code && echo
```

Open `http://<your-mac-tailscale-name>:7429/pair` on your phone and enter the 6-digit code. Full guide in **[`docs/REMOTE.md`](docs/REMOTE.md)**.

---

## Shortcuts

| Shortcut | Action | Shortcut | Action |
| :--- | :--- | :--- | :--- |
| `⌃⌥Space` | Global: **New agent** | `⌘⇧E` / `⌘⇧G` | **Files** / **Changes** panel |
| `⌃⌥A` | Global: **Agent board** | `⌘⇧O` / `⌘⇧U` | **Docker** / **Accounts** panel |
| `⌘⇧A` | **Agent board** overlay | `⌘⇧M` | **Music** panel |
| `⌘⇧N` | **New agent** (`⌘W` worktree) | `⌥⌘Space` / `.` / `,` | Spotify Play · Next · Prev |
| `⌘I` | **Write box** (Arabic / RTL) | `⌘P` / `⌘K` / `⌘⇧P` | Quick Open · Go to · Palette |
| `⌥⌘N` | **Open project** template | `⌃⌥F` | Fuzzy **Code search** |
| `⌥⌘W` | **Worktrees** manager | `⌘B` | Fold / unfold sidebar |
| `⌥⌘D` | **Database** peek | `⇧↩` | Newline inside coding agents |

Complete keybinding reference: **[`docs/SHORTCUTS.md`](docs/SHORTCUTS.md)**.

---

## Repository Structure

Herdr's shipped built-ins (`frame/`, `icons/`, default `mods/*`), runtime state, and personal secrets/presets are cleanly gitignored so the repo tracks only customizations and tooling:

```text
~/.config/herdr-app/
├── setup.sh                  # One-command idempotent Mac setup
├── assets/                   # Hero banner & workspace preview
├── docs/                     # Requirements, Architecture, Shortcuts, Remote, Customization
├── services/                 # macOS LaunchAgent .plist.tmpl templates
├── layouts/                  # herdr-code, herdr-glass, herdr-logos
├── themes/                   # hexxt-theme, aura, hexxt-ayu
├── sounds/                   # done.mp3 & blocked.mp3 notification cues
├── my-icons/                 # Reusable custom icons
├── mods/                     # 14 custom mods + customized herdr-code mods
├── tools/                    # doctor.sh, sync, remote, keep-awake, worktrees & Swift sources
├── settings.json             # Appearance, font, sounds & terminal RTL config
├── keys.json                 # Global, terminal, layout & viewer shortcuts
├── programs.json             # Custom program entries & icons
└── *.example.json            # Portable templates for personal configs
```

Deep dive into how everything fits together: **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)**.

---

## Maintenance & Upstream Sync

Check environment health and validate every mod at any time:

```sh
./tools/doctor.sh --mods
```

Pull upstream [`hexxt-git/herdr-config`](https://github.com/hexxt-git/herdr-config) (`herdr-code`) improvements safely without losing custom mods or patches (stages in a temp directory, runs 3-way Git merges against `tools/sync-base/`, creates a backup tarball, and runs `herdr-app check`):

```sh
python3 tools/herdr-code-sync.py --dry-run    # preview changes
python3 tools/herdr-code-sync.py --no-push    # apply locally without pushing
```

---

## Documentation

- **[`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md)** — Core & optional dependencies, Homebrew bundle, macOS permissions
- **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** — System flow, directory map, panel sizing, project scoping & 3-way merge sync
- **[`docs/SHORTCUTS.md`](docs/SHORTCUTS.md)** — Full keyboard shortcut reference
- **[`docs/REMOTE.md`](docs/REMOTE.md)** — Tailscale phone remote pairing, `ntfy.sh` idle alerts & keep-awake daemon
- **[`docs/CUSTOMIZATION.md`](docs/CUSTOMIZATION.md)** — Personal configs, themes, workspace roots & upstream updates

---

## Credits

- Built for [Herdr Desktop](https://herdr.dev)
- Base layout, file explorer, diffs & viewers adapted from [hexxt-git/herdr-code](https://github.com/hexxt-git/herdr-config)
- File icons from [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) (MIT)
- `aura.json` theme inspired by [Aura Theme](https://github.com/daltonmenezes/aura-theme)
