#!/bin/sh
# Opens a second, throwaway Herdr window for README screenshots: its own home (~/.herdr-demo, or
# $HERDR_DEMO_HOME) and its own herdr-core session, made-up projects, agents, accounts, PRs and events.
# Your real window, spaces, terminals, accounts and files are never touched. Stop it with demo/stop.sh.
# Adapted from hexxt-git/herdr-config's demo; the projects, agents and PRs are this setup's own (made-up work). Keep the path short: Herdr's sockets live inside it.
set -e

here=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$here")
demo="${HERDR_DEMO_HOME:-$HOME/.herdr-demo}"
app="$demo/.config/herdr-app"

mkdir -p "$app/data/logo-tabs" "$app/tools/bin" "$demo/.local/bin" "$demo/.local/share"

# This setup, installed as a person would, minus everything personal or secret.
rsync -a --delete \
  --exclude 'ntfy-topic.txt' --exclude 'now-playing/art/' --exclude '.sky/' --exclude '.cache/' \
  --exclude 'templates/templates.json' --exclude 'today/today.json' \
  "$repo/mods/" "$app/mods/"
rsync -a "$repo/layouts/" "$app/layouts/" --exclude '.state/'
rsync -a "$repo/themes/" "$app/themes/"
rsync -a "$repo/sounds/" "$app/sounds/"
rsync -a "$repo/my-icons/" "$app/my-icons/"
cp "$repo/keys.json" "$repo/programs.json" "$app/"
for f in new-worktree.sh pr-worktree.sh worktrees.py; do cp "$repo/tools/$f" "$app/tools/"; done
cp "$here/fake/templates.json" "$app/mods/templates/templates.json"
cp "$here/fake/today.json" "$app/mods/today/today.json"
cp "$here/fake/cal-today.sh" "$app/tools/bin/cal-today.sh"
cp "$here/fake/space-logos.json" "$app/space-logos.json"
mkdir -p "$app/demo-logos" && cp "$here/fake/logos/"* "$app/demo-logos/"
cp "$here/fake/settings.json" "$app/settings.json"
cp "$here/fake/window.json" "$app/window.json"
[ -f "$app/shared.json" ] || cp "$here/fake/shared.json" "$app/shared.json"
# Skips the "Updated to …" note: this version's notes count as seen.
version=$(/Applications/Herdr.app/Contents/MacOS/Herdr --version 2>/dev/null | awk '{print $NF}')
[ -n "$version" ] || version=$("$HOME/Applications/Herdr.app/Contents/MacOS/Herdr" --version | awk '{print $NF}')
printf '{"last_run":"%s","presented":[]}\n' "$version" > "$app/update-notes.json"
[ -f "$app/data/logo-tabs/store.json" ] || cp "$here/fake/logo-tabs-store.json" "$app/data/logo-tabs/store.json"
# New agent opens on bortocall with "Separate worktree" on (from fake/shared.json), as in the screenshot.
# The Music panel's cover for the made-up track (it skips downloading a cover it already has).
mkdir -p "$app/mods/now-playing/art" && cp "$here/fake/cover.jpg" "$app/mods/now-playing/art/herdrdemocover.jpg"
# The recap opens once a day by itself: not in screenshots unless asked.
date +%Y-%-m-%-d > "$app/tools/recap-last.txt"

# Stand-ins for the tools the panels read: accounts, GitHub, Antigravity usage.
cp "$here/fake/ccswap" "$demo/.local/bin/ccswap"
chmod +x "$demo/.local/bin/ccswap" "$here/fake/bin/"*

# The same herdr-core as the real home, in its own session.
ln -sfn "$HOME/.local/share/herdr-core" "$demo/.local/share/herdr-core"
ln -sfn "$(command -v hc)" "$demo/.local/bin/hc"
cp "$here/fake/zshrc" "$demo/.zshrc"
# Herdr reads PATH from a login shell (/etc/zprofile runs path_helper), so put fake/bin first in .zprofile too.
printf 'export PATH="%s:%s:$PATH"\n' "$here/fake/bin" "$demo/.local/bin" > "$demo/.zprofile"
touch "$demo/.hushlogin"

sh "$here/seed.sh" "$demo"

herdr=/Applications/Herdr.app/Contents/MacOS/Herdr
[ -x "$herdr" ] || herdr="$HOME/Applications/Herdr.app/Contents/MacOS/Herdr"
HOME="$demo" HC_SESSION=herdr-demo HERDR_APP_NO_UPDATE=1 HERDR_TELEMETRY=0 HERDR_APP_NO_SOUND=1 \
  PATH="$here/fake/bin:$demo/.local/bin:$PATH" \
  nohup "$herdr" > "$demo/herdr.log" 2>&1 &
echo $! > "$demo/herdr.pid"

echo "Demo window starting. Then: sh $here/stage.sh"
