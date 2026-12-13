# Requirements & Dependencies

Everything here runs on **macOS** (Apple Silicon & Intel) on top of [Herdr](https://herdr.dev). Optional integrations degrade gracefully — panels show clear setup prompts when a tool is missing.

Run the built-in health check at any time to see what is installed and what is optional:

```sh
./tools/doctor.sh          # fast environment + services check
./tools/doctor.sh --mods   # also runs `herdr-app check` on every active mod
```

---

## 1. Core Requirements

| Requirement | Version / Source | Purpose | Install |
| :--- | :--- | :--- | :--- |
| **macOS** | 14+ (Sonoma or newer) | Native Swift helpers (`EventKit`, `Carbon`), `launchd` services, frosted window blur | Built-in |
| **Herdr.app** | Latest (`0.1.21+`) | Desktop GPUI workspace & mod runtime | [herdr.dev](https://herdr.dev) |
| **`herdr-app` & `hc` CLIs** | Bundled with Herdr | Mod checks, layout control, terminal RPC, remote UI, Write box, keep-awake | Enable CLI inside Herdr.app settings (`~/.local/bin/`) |
| **Git** | 2.30+ | Repo management, 3-way upstream sync (`git merge-file`), worktrees | `xcode-select --install` |
| **Python 3** | 3.9+ | `herdr-remote.py`, `worktrees.py`, `herdr-code-sync.py` | macOS system `/usr/bin/python3` |
| **Xcode Command Line Tools** | `swiftc` | Compiles `herdr-hotkeys` and `HerdrCalendar.app` | `xcode-select --install` |
| **Node.js** | 20+ (22+ recommended) | Terminal `open` viewer shim (`files-grip/bin/open`) and mod unit tests | `brew install node` |
| **JetBrainsMono Nerd Font** | Mono | Configured terminal font in `settings.json` (weights 500/800) | `brew install --cask font-jetbrains-mono-nerd-font` |

---

## 2. Optional Integrations

Install only the tools for the panels and workflows you want:

| Tool | Unlocks | Install | Behavior When Missing |
| :--- | :--- | :--- | :--- |
| **ripgrep (`rg`)** | Instant fuzzy Code Search (`⌃⌥F`) in Files panel | `brew install ripgrep` | Code search disabled |
| **GitHub CLI (`gh`)** | GitHub panel, PR worktree checkout, merged-branch detection, Morning Recap | `brew install gh && gh auth login` | GitHub panel shows sign-in prompt |
| **ccswap** | Accounts panel (Claude / Codex / Antigravity usage & auto-switch) | Install to `~/.local/bin/ccswap` | Accounts panel shows "Not set up" |
| **OrbStack / Docker** | Docker panel, container ports in Ports panel, Postgres container discovery in DB peek | `brew install --cask orbstack` | Docker panel stays empty |
| **psql (`libpq`)** | Direct Postgres queries outside Docker in Database peek (`⌥⌘D`) | `brew install libpq` | Still works via `docker exec` for containerized Postgres |
| **Tailscale** | Secure mobile Remote UI (`:7429`) from your phone on any network | `brew install --cask tailscale` | Remote server binds localhost only (`127.0.0.1`) |
| **Discordo** | Discord side panel & palette tab | `brew install discordo` or `go install github.com/ayn2op/discordo@latest` | Launcher prints install hint |
| **Spotify** | Music side panel (`⌘⇧M`) & playback shortcuts (`⌥⌘Space`, `⌥⌘.`, `⌥⌘,`) | Spotify.app | Never auto-launches Spotify (`pgrep` guard) |
| **Coding Agent CLIs** | Agent tabs, sidebar status tracking, Agent Board, New Agent launcher | `claude`, `codex`, `agy`, `omp`, `opencode` | Only installed agents show as ready |

### One-shot Homebrew Bundle (Recommended)

```sh
brew install node ripgrep gh libpq
brew install --cask font-jetbrains-mono-nerd-font orbstack tailscale
```

---

## 3. macOS Permissions

- **Calendars** (for the **Today** panel): The first time the Today panel runs `tools/bin/cal-today.sh`, macOS prompts to grant Calendar access to **Herdr calendar** (`HerdrCalendar.app`). Approve it once in **System Settings → Privacy & Security → Calendars**.
- **Global Hotkeys (`⌃⌥Space`, `⌃⌥A`)**: Built with macOS Carbon `RegisterEventHotKey` — **requires zero Accessibility permissions**.
- **Notifications**: Enable banners for Herdr in **System Settings → Notifications** if you also want native macOS alerts alongside the in-app `my-toast` deck.
- **No default file-handler takeover**: The terminal `open` shim (`~/.zshrc`) only activates when `$HC_TERMINAL_SOCKET` is set, so macOS Finder and external terminals remain completely unchanged.
