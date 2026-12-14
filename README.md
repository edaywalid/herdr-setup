<p align="center">
  <img src="assets/banner.png" alt="herdr-setup: several coding agents, their questions and your projects in one Herdr window" width="100%">
</p>

<p align="center">
  <b>A Herdr setup for running several coding agents at once on macOS</b><br>
  <sub>Claude Code · Codex · Antigravity, with live side panels, a phone remote and a worktree per task</sub>
</p>

<p align="center">
  <a href="#what-you-get">What you get</a> ·
  <a href="#install">Install</a> ·
  <a href="#keys-worth-learning">Keys</a> ·
  <a href="docs/SETUP.md">Setup guide</a> ·
  <a href="docs/PHONE.md">Phone</a> ·
  <a href="docs/HOW-IT-WORKS.md">How it works</a>
</p>

---

[Herdr](https://herdr.dev) is a desktop app that keeps terminals and coding agents running in **spaces** (one per
project) and **tabs** (one per task). This repo is a complete Herdr configuration built on
[herdr-code](https://github.com/hexxt-git/herdr-config): it adds the panels, windows and background services that make
running three or four agents in parallel feel calm instead of chaotic.

The idea: give agents tasks, let them work, answer them when they ask, review what they did. Herdr tells you who needs
you; you don't watch them type.

## What you get

### Run agents in parallel
- **New agent** (`⌘⇧N`, or `⌃⌥Space` from any app): type the task, pick the project and the agent, Enter.
- **A worktree per task**: switch on *Separate worktree* and the agent gets its own branch and checkout, made from the
  latest `main`, so parallel agents never touch each other's files or yours.
- **Project templates** (`⌥⌘N`): open a project with its usual tabs (an agent, the dev server) in one go.
![New agent: type the task, pick the project and the agent, with Separate worktree on](assets/new-agent.png)

- **Write box** (`⌘I`): a real text box for long prompts and Arabic (joined letters, right to left) that types into
  the agent you're on.

### Stay in the loop
- **Agent board** (`⌘⇧A`): every agent, what it last said, and only the buttons that make sense: its own choices
  when it asks something, *Stop* while it works, a message box otherwise.
![The Agent board: vinted's agent asks whether to update the snapshots, with its three choices as buttons](assets/board.png)

- **Smart notifications**: the pop-up shows the agent's actual question or result, with distinct sounds for
  "done" and "needs you".
- **Your phone**: when you're away, a notification goes to your phone; tap *Answer* to see the agent and reply,
  over [Tailscale](https://tailscale.com) only.
- **Morning recap**: what finished overnight, who waits for you, PRs to review, failing checks.

![The morning recap: one agent waiting, one finished, a review request, a failing check and a merged PR](assets/recap.png)

- **Keeps the Mac awake** while agents work, and **switches Claude accounts** before you hit a limit.


### Your projects
- **Ports**: the dev servers and containers running for the project you're in, with ▶ buttons for its scripts
  (`dev`, `test`, `build`…).
![Ports in vinted: the dev server on :4321 and buttons for dev, build, typecheck and storybook](assets/ports.png)

- **GitHub**: PRs waiting for your review and your own, with checks; *Check out* puts a PR in its own worktree,
  *Review with an agent* hands it to a fresh agent.
- **Viewer** for code, Markdown, PDFs, images, CSV and more. PDFs and images reload by themselves when the file
  changes (a `typst watch`, a render, an agent's output). **Files on screen** (`⌥⌘O`, or right-click a terminal)
  lists the files an agent just mentioned, to open in Herdr or the default app.
- **Docker**, **Files & Changes**, **Notes** per project, **Database peek** (`⌥⌘D`, read-only) and **Worktrees**
  (`⌥⌘W`: see them all, remove merged ones safely).

![GitHub panel in bortocall: a review request and your PRs with their checks](assets/github.png)

![Worktrees: bortocall's two, one in use, and vinted's merged one ready to clean up](assets/worktrees.png)

### Your day
- **Today**: official prayer times with the current prayer highlighted and a gentle reminder, your calendar and
  your courses.
![Docker and Music beside an agent: bortocall's containers and the track playing](assets/docker-music.png)

- **Music** (Spotify), **Discord** (through [Discordo](https://github.com/ayn2op/discordo)), and a frosted dark
  theme whose tint follows the time of day.

## Install

You need a Mac with Apple Silicon and [Homebrew](https://brew.sh). The full list of tools, what each one turns on and
the permissions macOS asks for are in the **[setup guide](docs/SETUP.md)**.

```sh
# 1. Herdr itself: install it from https://herdr.dev, open it once (it installs its
#    herdr-app and hc commands in ~/.local/bin), then quit it (⌘Q).

# 2. The tools the panels use (each one is optional, see the setup guide)
brew install git node ripgrep gh uv
brew install --cask font-jetbrains-mono-nerd-font orbstack tailscale
uv tool install ccswap          # Accounts panel; then: ccswap add (once per account)
gh auth login                   # GitHub panel

# 3. This setup, in the folder Herdr reads (your old config is kept aside)
mv ~/.config/herdr-app ~/.config/herdr-app.before 2>/dev/null
git clone https://github.com/edaywalid/herdr-setup.git ~/.config/herdr-app

# 4. Build the helpers, start the background services, open Herdr on this layout, check everything
cd ~/.config/herdr-app && ./setup.sh

# 5. Make it yours: your projects, your city for prayer times, your logos
open mods/templates/templates.json mods/today/today.json space-logos.json
```

Herdr shows its own welcome the first time; click through it and the panels appear on the right.
`./setup.sh` is safe to run again; `./tools/doctor.sh` lists what's installed and what's missing.

## Keys worth learning

| Key | Does |
|---|---|
| `⌘⇧N` · `⌃⌥Space` | New agent with a task (the second works from any app) |
| `⌘⇧A` · `⌃⌥A` | Agent board |
| `⌘]` / `⌘[` | Next / previous agent |
| `⌘I` | Write box (Arabic, long prompts) |
| `⌥⌘N` | Open a project from its template |
| `⌘T` · `⌘N` | New tab · new space |
| `⌃1`…`⌃9` | Jump to a space |
| `⌘P` · `⌘⇧F` | Go to a file · search in files |
| `⌘⇧P` | Command palette: everything is in there |
| `⌥⌘W` · `⌥⌘D` | Worktrees · Database peek |

Side panels live as icons in the top-right corner: **click** shows one, click again closes it, **⇧-click** adds it
below another. Every key is in **[docs/SHORTCUTS.md](docs/SHORTCUTS.md)**.

## How it's organized

```text
~/.config/herdr-app/          this repo is Herdr's own config folder
├── layouts/  themes/         the window (herdr-code layout) and its look (hexxt-theme)
├── mods/                     panels and windows: ours (board, ask, ports, today, …) and herdr-code's
├── tools/                    helper scripts: setup checks, worktrees, phone page, upstream sync
├── services/                 the three background services (keep awake, phone page, hotkeys)
├── docs/                     setup guide, phone, how it works, shortcuts
├── assets/                   README images, taken from a demo window (demo/), never from your real one
├── demo/                     a throwaway Herdr window with made-up work, for screenshots
└── keys.json · settings.json · programs.json
```

Your personal files (`templates.json`, `today.json`, `space-logos.json`) and anything Herdr writes by itself stay out
of git. Details for maintainers: **[How it works](docs/HOW-IT-WORKS.md)**.

## Screenshots

The images come from a second, throwaway Herdr window with its own home folder and made-up work in this
setup's projects, so nothing private shows. `sh demo/start.sh && sh demo/stage.sh`, then `sh demo/shoot-all.sh`;
`sh demo/stop.sh` closes it. The banner is `assets/src/banner.html` around the overview shot
(`python3 assets/src/build.py`). Adapted from herdr-code's demo.

## Keeping it up to date

```sh
./tools/doctor.sh --mods                        # check tools, services and every panel
python3 tools/herdr-code-sync.py --dry-run      # see what's new in herdr-code
python3 tools/herdr-code-sync.py                # bring it in (backs up, merges, checks, commits)
```

## Credits

Built on [Herdr](https://herdr.dev) and [herdr-code](https://github.com/hexxt-git/herdr-config) by hexxt-git.
Uses [ccswap](https://github.com/errhythm/ccswap) for accounts, [Discordo](https://github.com/ayn2op/discordo) for
Discord, [ntfy](https://ntfy.sh) for phone pushes and the [Aladhan API](https://aladhan.com) for prayer times.
