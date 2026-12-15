#!/bin/zsh
# Runs the interactive account flows the Accounts panel can't do inline (they open a browser
# login or ask y/N), in a terminal tab the panel opens.
# Usage: account.sh add <claude|codex|agy>
#        account.sh remove <claude|codex|agy> <number>
#        account.sh fix agy
action=$1 provider=$2 num=$3
CC="$HOME/.local/bin/ccswap"
AGY_FILE="$HOME/.gemini/antigravity-cli/antigravity-oauth-token"

# Antigravity's login also writes a copy of its Keychain login to a file. ccswap then refuses to
# pick one: "backend is ambiguous" when the copies match, "Keychain and fallback file conflict"
# when the tokens differ (same login, written seconds apart). The Keychain copy is the one
# Antigravity uses, so the file is moved aside, under a dated name so older backups stay.
fix_agy() {
  if [ -f "$AGY_FILE" ] && "$CC" agy status 2>&1 | grep -qE 'backend is ambiguous|fallback file conflict'; then
    local bak="$AGY_FILE.ccswap-bak-$(date +%Y%m%d-%H%M%S)"
    mv "$AGY_FILE" "$bak"
    echo "Moved Antigravity's extra token file aside (kept as $bak)."
  fi
}

case "$action:$provider" in
  add:claude)
    echo "Sign in with the Claude account to add. Your current one stays saved in ccswap."
    claude auth login && "$CC" add ;;
  add:codex)
    echo "Sign in with the ChatGPT account to add."
    codex login && "$CC" codex add ;;
  add:agy)
    echo "Sign in with the Google account to add to Antigravity."
    agy login; fix_agy; "$CC" agy add ;;
  remove:claude) "$CC" remove "$num" ;;
  remove:codex)  "$CC" codex remove "$num" ;;
  remove:agy)    "$CC" agy remove "$num" ;;
  fix:agy)       fix_agy; "$CC" agy status ;;
  *) echo "usage: account.sh add|remove|fix <claude|codex|agy> [number]"; exit 2 ;;
esac
# zsh reserves $status, so the exit code goes in rc.
rc=$?
echo
[ $rc -eq 0 ] && echo "Done. The Accounts panel updates within a few seconds; you can close this tab." \
                  || echo "That didn't finish (exit $rc). Nothing else was changed."
exit $rc
