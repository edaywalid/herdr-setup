#!/bin/zsh
# chrome-dock.sh: the real Chrome docked over Herdr's right panel (the "Chrome" panel's globe).
#   chrome-dock.sh show <x> <y> <w> <h> [url]   show it at that screen rect (opens it the first time)
#   chrome-dock.sh hide                         hide it (keeps its page for next time)
#   chrome-dock.sh go <url>                     open a page in it (shows it if hidden)
# It is one Chrome "app" window (no tabs bar) in your normal profile, so logins and extensions work.
# Its window id is kept in tools/chrome-dock.state.
set -u
STATE=${0:A:h}/chrome-dock.state
HOME_URL="https://www.google.com"
cmd=${1:-}
id=$(cat "$STATE" 2>/dev/null)

osa() { /usr/bin/osascript -e "$1" 2>/dev/null; }
alive() { [[ -n $id ]] && [[ $(osa "tell application \"Google Chrome\" to exists window id $id") == "true" ]]; }

place() { # x y w h
  osa "tell application \"Google Chrome\"
    set w to window id $id
    set minimized of w to false
    set visible of w to true
    set bounds of w to {$1, $2, $(($1 + $3)), $(($2 + $4))}
    set index of w to 1
    activate
  end tell" >/dev/null
}

case $cmd in
  show)
    x=$2 y=$3 w=$4 h=$5 url=${6:-$HOME_URL}
    if ! alive; then
      /usr/bin/open -na "Google Chrome" --args --app="$url" --window-position="$x,$y" --window-size="$w,$h"
      for i in {1..30}; do
        sleep 0.2
        # The newest app-style window: Chrome lists the front window first.
        id=$(osa 'tell application "Google Chrome" to get id of window 1')
        [[ -n $id ]] && [[ $(osa "tell application \"Google Chrome\" to get URL of active tab of window id $id") == ${url%%\?*}* ]] && break
      done
      print -r -- "$id" > "$STATE"
    fi
    place $x $y $w $h
    ;;
  hide)
    alive && osa "tell application \"Google Chrome\" to set visible of window id $id to false" >/dev/null
    ;;
  go)
    url=${2:-$HOME_URL}
    if alive; then
      osa "tell application \"Google Chrome\"
        set URL of active tab of window id $id to \"$url\"
        set visible of window id $id to true
        set index of window id $id to 1
        activate
      end tell" >/dev/null
    else
      exit 3  # not open: the panel opens it at the right place first
    fi
    ;;
  *) print -u2 "usage: chrome-dock.sh show x y w h [url] | hide | go url"; exit 2 ;;
esac
