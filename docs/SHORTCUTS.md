# Keyboard Shortcuts

All bindings are configured in [`keys.json`](../keys.json) and [`tools/src/hotkeys.swift`](../tools/src/hotkeys.swift).

---

## Global macOS Hotkeys (Work From Any App)

Powered by `com.herdr.hotkeys` (Carbon · no Accessibility permission required):

| Shortcut | Action |
| :--- | :--- |
| `⌃⌥Space` | Bring Herdr forward & open **New agent** (`mods/ask`) |
| `⌃⌥A` | Bring Herdr forward & open **Agent board** (`mods/board`) |

---

## Custom Overlays & Workflows

| Shortcut | Action | Mod |
| :--- | :--- | :--- |
| `⌘⇧A` | **Agent board**: every agent's last message; answer its choices, stop it, or write to it | `board` |
| `⌘⇧N` | **New agent** · launch Claude/Codex/Antigravity, optionally in a fresh worktree (`⌘W` inside modal) | `ask` |
| `⌘I` | **Write box** · RTL / Arabic-joined & multi-line composer (`⌘↩` sends, `Esc` cancels) | `compose` |
| `⌥⌘N` | **Open project** · jump to or create a project from `templates.json` | `templates` |
| `⌥⌘D` | **Database peek** · read-only Postgres schema & query explorer | `db` |
| `⌥⌘W` | **Worktrees** · inspect & safely clean up merged git worktrees | `worktrees` |
| `⌘⇧P` | **Command palette** (also opens Morning Recap, Discord, etc.) | `my-palette` |
| `⌘P` | **Quick Open** file fuzzy finder | `files-grip` |
| `⌘K` | **Go to** space or tab | `my-picker` |
| `⌃⌥F` | **Code search** across project (ripgrep fuzzy) | `files-grip` |
| `⌘,` | **Settings** | `my-settings` |

---

## Side Panels

Click a panel icon in the top-right tab bar to **solo** that panel (click again to close). **Shift-click** an icon to stack it below currently open panels. Drag a panel's top grip to reorder.

| Shortcut | Panel |
| :--- | :--- |
| `⌘⇧E` | **Files** explorer |
| `⌘⇧G` / `⌃⇧G` | **Changes** (Source Control) |
| `⌘⇧F` | **Search** mode in Files panel |
| `⌘⇧O` | **Docker** containers |
| `⌘⇧U` | **Accounts** usage (`ccswap`) |
| `⌘⇧M` | **Music** (Spotify) |
| `⌘B` | Fold / unfold left **Sidebar** |

---

## Music Controls (When Music Panel Is Open)

| Shortcut | Action |
| :--- | :--- |
| `⌥⌘Space` | Play / Pause Spotify |
| `⌥⌘.` | Next track |
| `⌥⌘,` | Previous track |

---

## Spaces, Tabs & Panes

| Shortcut | Action |
| :--- | :--- |
| `⌘N` | New space |
| `⌘T` / `⌘W` | New tab / Close tab |
| `⌘1` – `⌘9` | Jump to tab 1–9 |
| `⌃1` – `⌃9` | Jump to space 1–9 |
| `⌘⇧]` / `⌘⇧[` | Next / previous tab (or `⌃Tab` / `⌃⇧Tab`) |
| `⌥⌘]` / `⌥⌘[` | Next / previous space |
| `⌘]` / `⌘[` | Next / previous active agent |
| `⌘D` / `⌘⇧D` | Split pane right / down |
| `⌥⌘← ↑ → ↓` | Move focus between panes |
| `⌥⇧⌘← ↑ → ↓` | Swap panes |
| `⌘⇧↩` | Zoom / unzoom active pane |
| `F2` / `⇧F2` | Rename tab / rename space |
| `⌘⇧L` | Switch layout (`herdr-setup`, `herdr-glass`, `herdr-logos`) |

---

## Terminal & Viewer

| Shortcut | Action |
| :--- | :--- |
| `⇧↩` | Insert newline inside coding agents (`ESC CR`) |
| `⌘F` | Search terminal scrollback |
| `⌘`-click a path | Open the file in a viewer tab (at its `:line`) |
| `⌥⌘O` | **Files on screen**: the files the focused terminal shows (an agent's answer), `↵` opens in Herdr, `⌘↵` in the default app, `⌘R` in Finder. Also on the terminal's right-click menu |
| `⌃V` | Paste image into terminal |
| `⌘S` | Save file (in code / Markdown viewer) |
| `⌘B` / `⌘K` | Bold / insert link (in Markdown viewer) |
| `⌃G` | Go to line (in code viewer) |
