<p align="center">
  <img src="assets/banner.png" alt="herdr-setup: several coding agents, their questions and your projects in one Herdr window" width="100%">
</p>

<p align="center">
  <a href="https://github.com/edaywalid/herdr-setup/actions/workflows/checks.yml"><img src="https://github.com/edaywalid/herdr-setup/actions/workflows/checks.yml/badge.svg" alt="Checks"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3d7bff?style=flat" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/macOS-Apple%20Silicon-1f2937?style=flat&logo=apple&logoColor=white" alt="macOS on Apple Silicon">
  <a href="https://herdr.dev"><img src="https://img.shields.io/badge/built%20for-Herdr-e05693?style=flat" alt="Built for Herdr"></a>
</p>

<p align="center">
  <b>A Herdr setup for running several coding agents at once on macOS.</b><br>
  <sub>Claude Code · Codex · Antigravity, with live side panels, a phone remote and a worktree per task.</sub>
</p>

<p align="center">
  <a href="#what-you-get">What you get</a> ·
  <a href="#install">Install</a> ·
  <a href="#keys-worth-learning">Keys</a> ·
  <a href="docs/SETUP.md">Setup guide</a> ·
  <a href="docs/PHONE.md">Phone</a> ·
  <a href="docs/HOW-IT-WORKS.md">How it works</a>
</p>

<br>

[Herdr](https://herdr.dev) is a desktop app that keeps terminals and coding agents running in **spaces** (one per
project) and **tabs** (one per task). This repo is a complete Herdr configuration: the panels, windows and background
services that make running three or four agents in parallel feel calm instead of chaotic.

> **The idea:** give agents tasks, let them work, answer them when they ask, review what they did.
> Herdr tells you who needs you; you don't watch them type.

## What you get

### 🚀 Run agents in parallel

- **New agent** (`⌘⇧N`, or `⌃⌥Space` from any app): type the task, pick the project and the agent, Enter.
- **A worktree per task**: switch on *Separate worktree* and the agent gets its own branch and checkout, made from
  the latest `main`, so parallel agents never touch each other's files or yours.
- **Sub-agents**: the ones Claude Code starts by itself show under their agent, with what each is doing.
- **Worktrees** (`⌥⌘W`): see them all, remove merged ones safely.

### 🔔 Stay in the loop

- **Who needs you** (`⌘J`, or `⌃⌥A` from any app): jumps to the agent waiting on you, then to the newest finished
  one. Right-click an agent to **Mark unread** or **Settle** it.
- **Desktop alerts**: while Herdr is in the back, a macOS notification says which agent needs you or finished; click
  it to land on that agent.
- **Smart pop-ups** show the agent's actual question or result, with distinct sounds for "done" and "needs you".
- **Your phone**: when you're away, a push goes to your phone; tap *Answer* to see the agent and reply, over
  [Tailscale](https://tailscale.com) only.
- **Morning recap**: what finished overnight, who waits for you, PRs to review, failing checks.
- **Clean up finished agents** (palette): ends the ones that have been done and quiet for half an hour, after
  showing you the list.

### 🔍 Review what they did

- **Review notes**: in a diff (Files › Changes, click a file), click a line number to leave a note on that line.
  **Send N notes to agent** pastes them all as one message (`file:line: note`, with the line's code) to the agent
  working in that project.
- **GitHub**: PRs waiting for your review and your own, with checks. *Check out* puts a PR in its own worktree,
  *Review with an agent* hands it to a fresh agent.
- **Viewer** for code, Markdown, PDFs, images and CSV. PDFs and images reload by themselves when the file changes.
  **Files on screen** (`⌥⌘O`) lists the files an agent just mentioned, to open in Herdr or the default app.

### 🧰 Your projects and your day

- **Ports**: the dev servers and containers running for the project you're in, with ▶ buttons for its scripts.
- **Docker**, **Files & Changes** and **Notes** per project.
- **Devices**: iOS simulators, Android emulators and connected phones. Start one and its live screen opens in the side
  panel; the split icon puts several side by side. From [herdr-devices](https://github.com/ernestjsf/herdr-devices);
  needs Xcode or the Android SDK, and downloads `serve-sim` from npm for iOS screens.
- **Show & hide** (Settings, or right-click a panel icon): a checklist of panels, sidebar parts and reminders.
- **Accounts**: Claude and Codex usage limits, and an automatic switch to another Claude account before you hit one.
- **Today**: prayer times with the next one highlighted, your calendar and your courses.
- **Music** (Spotify), **Discord** (through [Discordo](https://github.com/ayn2op/discordo)), and a frosted dark theme
  whose tint follows the time of day. The Mac stays awake while agents work.

### In pictures

<table>
  <tr>
    <td width="50%"><img src="assets/new-agent.png" alt="New agent: type the task, pick the project and the agent, with Separate worktree on"></td>
    <td width="50%"><img src="assets/recap.png" alt="The morning recap: one agent waiting, one finished, a review request, a failing check and a merged PR"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>New agent</b>: a task, a project, an agent, its own worktree</sub></td>
    <td align="center"><sub><b>Morning recap</b>: who waits for you, what finished, what to review</sub></td>
  </tr>
  <tr>
    <td><img src="assets/github.png" alt="GitHub panel in bortocall: a review request and your PRs with their checks"></td>
    <td><img src="assets/ports.png" alt="Ports in vinted: the dev server on :4321 and buttons for dev, build, typecheck and storybook"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>GitHub</b>: reviews and your PRs, with checks</sub></td>
    <td align="center"><sub><b>Ports</b>: what runs for this project, and its scripts</sub></td>
  </tr>
  <tr>
    <td><img src="assets/worktrees.png" alt="Worktrees: bortocall's two, one in use, and vinted's merged one ready to clean up"></td>
    <td><img src="assets/docker-music.png" alt="Docker and Music beside an agent: bortocall's containers and the track playing"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Worktrees</b>: every checkout, merged ones ready to remove</sub></td>
    <td align="center"><sub><b>Docker</b> and <b>Music</b> beside an agent</sub></td>
  </tr>
</table>

## Install

You need a Mac with Apple Silicon and [Homebrew](https://brew.sh). The full list of tools, what each one turns on and
the permissions macOS asks for are in the **[setup guide](docs/SETUP.md)**.

```sh
# 1. Herdr itself: install it from https://herdr.dev, open it once (it installs its
#    herdr-app and hc commands in ~/.local/bin), then quit it (⌘Q).

# 2. The tools the panels use (each one is optional, see the setup guide)
brew install git node ripgrep gh uv terminal-notifier
brew install --cask font-jetbrains-mono-nerd-font orbstack tailscale
uv tool install ccswap          # Accounts panel; then: ccswap add (once per account)
gh auth login                   # GitHub panel

# 3. This setup, in the folder Herdr reads (your old config is kept aside)
mv ~/.config/herdr-app ~/.config/herdr-app.before 2>/dev/null
git clone https://github.com/edaywalid/herdr-setup.git ~/.config/herdr-app

# 4. Bring back your own keys and mods, build the helpers, start the services, open Herdr on this layout, check
cd ~/.config/herdr-app && ./setup.sh

# 5. Make it yours: your projects, your city for prayer times, your logos
open projects.json mods/today/today.json space-logos.json
```

Herdr shows its own welcome the first time; click through it and the panels appear on the right.
`./setup.sh` is safe to run again; `./tools/doctor.sh` lists what's installed and what's missing.

## Keys worth learning

| Key | Does |
|---|---|
| `⌘⇧N` · `⌃⌥Space` | New agent with a task (the second works from any app) |
| `⌘J` · `⌃⌥A` | Go to the agent that needs you (the second works from any app) |
| `⌘]` / `⌘[` | Next / previous agent |
| `⌘T` · `⌘N` | New tab · new space |
| `⌃1`…`⌃9` | Jump to a space |
| `⌘P` · `⌘⇧F` | Go to a file · search in files |
| `⌘⇧P` | Command palette: everything is in there |
| `⌥⌘W` | Worktrees |

Side panels live as icons in the top-right corner: **click** shows one, click again closes it, **⇧-click** adds it
below another. Every key is in **[docs/SHORTCUTS.md](docs/SHORTCUTS.md)**.

## How it's organized

```text
~/.config/herdr-app/          this repo is Herdr's own config folder
├── layouts/  themes/         the window (herdr-setup layout) and its look (obsidian theme)
├── mods/                     panels and windows (ask, files, viewer, ports, today, …)
├── tools/                    helper scripts: setup checks, worktrees, phone page
├── services/                 the three background services (keep awake, phone page, hotkeys)
├── docs/                     setup guide, phone, how it works, shortcuts, notes per mod
├── assets/                   README images, taken from a demo window (demo/), never from your real one
├── demo/                     a throwaway Herdr window with made-up work, for screenshots
├── NOTICE.md · LICENSES/      where code came from, and its licenses
└── keys.json · settings.json · programs.json
```

Your personal files (`projects.json`, `today.json`, `space-logos.json`) and anything Herdr writes by itself stay out
of git. Details for maintainers: **[How it works](docs/HOW-IT-WORKS.md)**, and a page per mod in
**[docs/agents](docs/agents/README.md)**.

<details>
<summary><b>Screenshots, banner and link preview</b></summary>
<br>

The images come from a second, throwaway Herdr window with its own home folder and made-up work in this setup's
projects, so nothing private shows: `sh demo/start.sh && sh demo/stage.sh`, then `sh demo/shoot-all.sh`;
`sh demo/stop.sh` closes it.

The banner and the link preview are HTML designs around the hero shot (`assets/src/banner.html`,
`assets/src/social.html`); `python3 assets/src/build.py` renders them to `assets/banner.png` and `assets/social.png`.
The link preview is set by hand in the repo's **Settings › General › Social preview**.

</details>

## Keeping it up to date

```sh
./tools/doctor.sh --mods      # check tools, services and every panel
```

Every mod here is maintained in this repo; nothing is pulled from another config. After Herdr updates itself, run the
doctor: a mod that breaks shows up there.

## Credits

Built on [Herdr](https://herdr.dev). This repo's own code is [MIT](LICENSE); where the rest came from, and its
licenses: [NOTICE.md](NOTICE.md).
Uses [ccswap](https://github.com/errhythm/ccswap) for accounts, [Discordo](https://github.com/ayn2op/discordo) for
Discord, [ntfy](https://ntfy.sh) for phone pushes and the [Aladhan API](https://aladhan.com) for prayer times.
