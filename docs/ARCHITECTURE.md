# Architecture & Repo Layout

`herdr-setup` lives directly inside `~/.config/herdr-app` as a clean Git repository. Herdr's own shipped built-ins (`frame/`, `icons/`, default `mods/*`, default layouts) and runtime state (`shared.json`, `view.json`, `telemetry/`, `data/`) stay on disk for Herdr.app while being cleanly excluded by `.gitignore`.

---

## System Flow

```mermaid
flowchart LR
    subgraph UI["Herdr.app (GPUI Desktop)"]
        SIDE["Sidebar\nlogo-side\nSpaces · Agents · Servers"]
        TABS["Tab Bar & Panel Engine\nlogo-tabs\nContent-sized panels · Drag move"]
        PANELS["Side Panels\nFiles · Docker · Ports · GitHub\nNotes · Today · Music · Discord · Accounts"]
        OVERLAYS["Overlays & Toasts\nBoard · Ask · Compose (RTL) · DB\nWorktrees · Recap · Templates · my-toast"]
    end

    subgraph CORE["Herdr Core & Local Tools"]
        HC["hc CLI\nTerminal RPC · Status · Send"]
        TOOLS["tools/\nherdr-code-sync.py · worktrees.py\nnew-worktree.sh · pr-worktree.sh\ndiscord-run.sh · doctor.sh"]
        SWIFT["Swift Helpers (tools/bin)\nherdr-hotkeys (Carbon)\nHerdrCalendar.app (EventKit)"]
    end

    subgraph DAEMONS["macOS LaunchAgents (services/)"]
        KA["com.herdr.keepawake\ncaffeinate while agents work"]
        REM["com.herdr.remote\nHTTP :7429 (Tailnet + localhost)"]
        HK["com.herdr.hotkeys\n⌃⌥Space / ⌃⌥A from any app"]
    end

    subgraph EXTERNAL["External Integrations"]
        PHONE["Phone Browser\nTailscale Mesh + 6-digit Pair"]
        NTFY["ntfy.sh\nPrivate Push Alerts"]
        UPSTREAM["hexxt-git/herdr-config\nUpstream herdr-code"]
    end

    UI <--> HC
    PANELS --> TOOLS
    OVERLAYS --> TOOLS
    PANELS --> SWIFT
    HK --> SWIFT
    SWIFT -->|herdr-app do| UI
    KA --> HC
    REM <--> HC
    PHONE <-->|100.64.0.0/10| REM
    PANELS -->|idle > 2m| NTFY
    NTFY --> PHONE
    UPSTREAM -->|3-way merge + patches| TOOLS
```

---

## Directory Structure

```text
~/.config/herdr-app/
├── README.md                     # Overview, workflow, quickstart & feature showcase
├── setup.sh                      # One-command idempotent Mac bootstrapper
├── AGENTS.local.md               # Agent-oriented architecture & invariant notes
├── settings.json                 # Theme, font, sounds, RTL terminal & zoom settings
├── keys.json                     # Global, terminal, layout & viewer keybindings
├── programs.json                 # Custom program entries (Antigravity, ccswap, Discord, Video)
├── space-logos.example.json      # Template -> copied to gitignored space-logos.json
│
├── assets/                       # README banner & visual previews
├── docs/                         # Deep-dive documentation (Requirements, Architecture, Shortcuts, Remote, Customization)
├── services/                     # macOS LaunchAgent .plist.tmpl templates (__HOME__ placeholder)
│
├── layouts/
│   ├── herdr-code.json           # Primary layout: dark glass + all custom side panels
│   ├── herdr-glass.json          # Frosted glass alternative layout
│   └── herdr-logos.json          # Classic logo-sidebar alternative layout
│
├── themes/
│   ├── hexxt-theme.json          # Neutral dark obsidian glass theme
│   ├── aura.json                 # Aura Dark (#15141b + #a277ff purple accent)
│   └── hexxt-ayu.json            # Ayu Dark palette alternative
│
├── sounds/                       # Custom done.mp3 & blocked.mp3 notification cues
├── my-icons/                     # Generic reusable icons (home.svg, discord.svg)
│
├── mods/
│   ├── ask/                      # New agent launcher + isolated git worktree creation (⌘⇧N)
│   ├── board/                    # Agent Board mission-control overlay (⌘⇧A)
│   ├── ccswap-watch/             # Minimal Accounts panel + Dock badge + ntfy alerts + living wallpaper
│   ├── compose/                  # GPUI RTL Write box for Arabic & long prompts (⌘I)
│   ├── db/                       # Read-only Postgres database peek (⌥⌘D)
│   ├── docker-watch/             # OrbStack/Docker containers grouped by compose project
│   ├── github/                   # Live GitHub PRs panel with 1-click worktree checkout
│   ├── notes/                    # Per-project scratchpad Markdown notes (data/notes/)
│   ├── now-playing/              # Spotify mini-player with artwork cache & media keys
│   ├── ports/                    # Active local ports & per-project quick-run script chips
│   ├── recap/                    # Daily morning recap overlay
│   ├── templates/                # Project workspace templates picker (⌥⌘N)
│   ├── today/                    # Prayer times (Aladhan API + local fallback) & macOS Calendar
│   ├── worktrees/                # Safe git worktree manager & merged cleanup (⌥⌘W)
│   ├── logo-side/                # Upstream sidebar + ~/work & ~/study grouping + agy detection
│   ├── logo-tabs/                # Upstream tab bar + content-sized panel engine + Discord panel
│   ├── files-grip/               # Upstream file explorer, SCM, search & terminal `open` shim
│   ├── my-toast/                 # Top-edge spring notification deck + last-message summarizer
│   └── viewer/, my-*, video-bar/ # Upstream Herdr Code viewers & unified near-black dialogs
│
└── tools/
    ├── doctor.sh                 # Environment, services & mod validation checker
    ├── herdr-code-sync.py        # Safe upstream sync (staging, patches, 3-way merges, backup)
    ├── herdr-remote.py           # Tailscale-only phone control web app (:7429)
    ├── keep-awake.sh             # Dynamic caffeinate daemon while agents work (+10m grace)
    ├── worktrees.py              # Safe git worktree inspector & merged-only remover
    ├── new-worktree.sh           # Creates clean isolated task worktrees
    ├── pr-worktree.sh            # Checks out PRs into isolated worktrees via `gh`
    ├── discord-run.sh            # Portable Discordo binary resolver & launcher
    ├── src/                      # Swift & shell sources (hotkeys.swift, cal-today.swift, cal-today.sh, Info.plist)
    └── sync-base/                # Upstream 3-way merge base files for git merge-file
```

---

## Key Architectural Patterns

### 1. Content-Sized Panels (`fit.js` + `logo-tabs.applyFit`)
Every custom side panel measures its content height via `fit.js` and publishes to `shared("panels.wants")`. `logo-tabs` distributes column height smallest-first so widgets like **Music**, **Today**, or **Accounts** take only the space they need, while stretch panels (**Files**, **Notes**) fill remaining height. Dragging a panel's grip splices it cleanly into the new position (preserving per-panel widths in `localStorage`).

### 2. Project-Scoped Panels (`scope.js`)
**Docker**, **Ports**, **GitHub**, and **Notes** share a lightweight `scope.js` helper that resolves the currently focused terminal's `cwd` to its deepest matching project space — letting you toggle between `"This project"` and `"All"` with one click, and hide noisy groups persistently.

### 3. Safe Upstream Sync (`tools/herdr-code-sync.py`)
Rather than forking `hexxt-git/herdr-config` blindly and drifting forever:
- Pure custom mods in `OURS` are never overwritten (only shared panel helpers `grip.js`/`motion.js` refresh).
- Small upstream tweaks (`logo-side/detect.js`, `logo-side/spaces.js`) are re-applied via idempotent regex patches.
- Heavy customizations (`logo-tabs/main.js`, `files-grip/main.js`, `files-grip/mod.json`, `my-toast/main.js`) use real **3-way Git merges** against `tools/sync-base/`.
- Everything runs in a temp staging directory first — if any patch or merge conflicts, nothing in `~/.config/herdr-app` is touched.

### 4. Zero-Leak Config Separation
Secrets (`tools/remote-token.txt`, `mods/ccswap-watch/ntfy-topic.txt`) and personal presets (`space-logos.json`, `mods/templates/templates.json`, `mods/today/today.json`) are strictly gitignored. Clean `*.example.json` templates are tracked and seeded automatically by `./setup.sh --configs` without ever overwriting existing files.
