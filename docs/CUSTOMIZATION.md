# Customization & Maintenance

Personal preferences are isolated into gitignored files seeded from `*.example.json` templates so you can tailor everything without dirtying the repo.

---

## 1. Personal Configuration Files

Run `./setup.sh --configs` to generate these from their templates (existing files are never overwritten):

### Space Logos — `space-logos.json`
Maps workspace folders to custom SVG/PNG logos in the sidebar. Unlisted repos automatically check `.herdr/logo.svg|png`, then the repo's favicon/logo, then fall back to a clean letter tile.

```json
{
  "~": "~/.config/herdr-app/my-icons/home.svg",
  "~/work/my-app": "apps/web/public/favicon.svg",
  "~/study/my-project": "assets/logo.svg"
}
```

### Project Templates — `mods/templates/templates.json`
Powers **Open project** (`⌥⌘N`) and populates project quick-run chips in the **Ports** panel:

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

### Today Panel (Prayer Times & Calendar) — `mods/today/today.json`
Configure your city, country, and calculation method (defaults to [Aladhan API](https://aladhan.com) cached monthly in `data/prayer/`, with an automatic offline astronomical fallback):

- Set `"source": "local"` to stay 100% offline.
- `"now_minutes"`: how long a prayer displays the `now` badge before switching to `time` (stays active until the next prayer starts).
- `"remind_minutes_before"`: pre-prayer reminder banner (`0` disables).
- `"pause_music": true`: pauses Spotify automatically at prayer time.

---

## 2. Workspace Root Grouping

By default, spaces in the sidebar (`mods/logo-side/spaces.js`) and git worktree discovery (`tools/worktrees.py`) scan `~/work` and `~/study`.

To use your own folders (e.g. `~/code`, `~/projects`):
1. Edit `CODE_ROOTS` in `mods/logo-side/spaces.js` (and keep `patch_spaces` in `tools/herdr-code-sync.py` in sync).
2. Edit `ROOTS` in `tools/worktrees.py`.

---

## 3. Themes, Glass & Living Background

Switch themes in [`settings.json`](../settings.json) or layouts via `⌘⇧L`:

| Theme | Palette |
| :--- | :--- |
| `hexxt-theme` | Neutral obsidian dark (`#0f0f0f` / `#0a0a0a`, `#407ed6` accent) |
| `aura` | Aura Dark (`#15141b`, `#a277ff` purple accent, lifted bright ANSI row) |
| `hexxt-ayu` | Ayu Dark warm palette |
| `paper` | Clean light mode theme |

**Living time-of-day background tint**: `mods/ccswap-watch/wallpaper.js` subtly tints glass surfaces throughout the day. To turn it off:

```sh
touch ~/.config/herdr-app/tools/wallpaper.off    # disable
rm ~/.config/herdr-app/tools/wallpaper.off       # re-enable
```

---

## 4. Syncing Upstream `herdr-code` Updates

This setup tracks upstream improvements from [`hexxt-git/herdr-config`](https://github.com/hexxt-git/herdr-config) (`herdr-code`) using a safe, staging-first updater:

```sh
# 1. Preview what would update without touching anything
python3 ~/.config/herdr-app/tools/herdr-code-sync.py --dry-run

# 2. Apply updates (creates a tarball backup + git snapshot, runs 3-way merges & mod checks)
python3 ~/.config/herdr-app/tools/herdr-code-sync.py --no-push
```

If any upstream change conflicts with our patches or 3-way merges (`tools/sync-base/`), the script aborts immediately without modifying your live setup.
