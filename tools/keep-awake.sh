#!/bin/zsh
# Keeps the Mac from idle-sleeping while Herdr agents work (and for GRACE seconds after),
# so long agent runs and phone access over Tailscale don't stop when you walk away.
# The display may still turn off. Run by launchd: ~/Library/LaunchAgents/com.herdr.keepawake.plist
# State for the Herdr UI: ~/.config/herdr-app/tools/keep-awake.state (JSON, one line).
HC=$HOME/.local/bin/hc
STATE=$HOME/.config/herdr-app/tools/keep-awake.state
OFF=$HOME/.config/herdr-app/tools/keep-awake.off   # touch this file to pause the service
GRACE=600
last_busy=0
pid=""
while true; do
  now=$(date +%s)
  busy=$($HC ls --json 2>/dev/null | /usr/bin/python3 -c '
import json, sys
try: t = json.load(sys.stdin)["terminals"]
except Exception: t = []
print(sum(1 for x in t if x.get("state") == "live" and x.get("status") == "working"))' 2>/dev/null)
  busy=${busy:-0}
  (( busy > 0 )) && last_busy=$now
  if [[ -e $OFF ]]; then
    want=0; why="paused"
  elif (( busy > 0 )); then
    want=1; why="working"
  elif (( now - last_busy < GRACE )); then
    want=1; why="grace"
  else
    want=0; why="idle"
  fi
  if (( want )); then
    if [[ -z $pid ]] || ! kill -0 $pid 2>/dev/null; then
      /usr/bin/caffeinate -i -s -m -t 3600 &
      pid=$!
    fi
  elif [[ -n $pid ]]; then
    kill $pid 2>/dev/null; pid=""
  fi
  printf '{"awake":%s,"why":"%s","working":%s,"since":%s,"at":%s}\n' \
    $( (( want )) && echo true || echo false ) $why $busy $last_busy $now > $STATE.tmp && mv $STATE.tmp $STATE
  sleep 30
done
