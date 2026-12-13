#!/bin/zsh
# Runs HerdrCalendar.app through LaunchServices so macOS asks for calendar access for it
# (a bare tool run by Herdr would be refused without a prompt). Prints its JSON lines.
# One at a time: while macOS still waits for an answer, later runs just say so.
pgrep -f "HerdrCalendar.app/Contents/MacOS/cal-today" >/dev/null && { echo '{"error":"asking"}'; exit 0; }
out=$(mktemp -t herdr-cal)
/usr/bin/open -g -W -n --stdout "$out" "$HOME/.config/herdr-app/tools/bin/HerdrCalendar.app"
cat "$out"; rm -f "$out"
