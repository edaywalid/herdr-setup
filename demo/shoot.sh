#!/bin/sh
# Saves the demo window as assets/<name>.png after an optional wait in seconds (default 0).
# macOS captures the window itself (traffic lights, rounded corners); frame.swift adds the light border.
# Needs Screen Recording permission for the app running this script. Adapted from hexxt-git/herdr-config.
here=$(cd "$(dirname "$0")" && pwd)
demo="${HERDR_DEMO_HOME:-$HOME/.herdr-demo}"
pid=$(cat "$demo/herdr.pid")
front() { osascript -e "tell application \"System Events\" to set frontmost of (first process whose unix id is $pid) to true" > /dev/null 2>&1; }
front
sleep "${2:-0}"
out="$(dirname "$here")/assets/$1.png"
for _ in 1 2 3 4 5 6 7 8 9 10; do
  front
  sleep 1
  screencapture -x -o -l "$(swift "$here/window-id.swift" "$pid")" "$out"
  swift "$here/lights.swift" "$out" && break
done
swift "$here/frame.swift" "$out"
echo "$out"
