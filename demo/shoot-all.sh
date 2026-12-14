#!/bin/sh
# Takes every README screenshot from a freshly staged demo (reset.sh, start.sh, stage.sh) into assets/.
# Adapted from hexxt-git/herdr-config's demo.
set -e
here=$(cd "$(dirname "$0")" && pwd)
demo="${HERDR_DEMO_HOME:-$HOME/.herdr-demo}"
export HERDR_APP_HOME="$demo/.config/herdr-app"
do_() { herdr-app do "$@" > /dev/null; }
space() { # select the space named $1
  id=$(herdr-app ls | python3 -c 'import json, sys
for s in json.load(sys.stdin)["spaces"]:
    if s["name"] == sys.argv[1]: print(s["id"])' "$1")
  do_ space.select "{\"id\":\"$id\"}"
}
panels() { do_ "logo-tabs.panel-$1"; [ -z "$2" ] || do_ "logo-tabs.panel-add-$2"; sleep 2; }
shoot() { sh "$here/shoot.sh" "$@"; }

# Overview: an agent at work in bortocall, prayer times and accounts beside it.
space bortocall; panels today ccswap
sleep 4
shoot overview 4

# Docker and Music side by side with the agent, in bortocall.
panels docker music
shoot docker-music 5

# The Agent board: vinted's agent asks a question with choices.
do_ mod.open --name board; shoot board 4; do_ overlay.close

# Ports with the project's script buttons, in vinted.
space vinted; panels ports github
sleep 3
shoot ports 4

# GitHub: reviews and PRs with checks, in bortocall.
space bortocall; panels github
sleep 3
shoot github 4

# New agent with its own worktree.
do_ mod.open --name ask; shoot new-agent 4; do_ overlay.close

# Worktrees: every checkout and its state.
do_ mod.open --name worktrees; shoot worktrees 8; do_ overlay.close

# Morning recap.
do_ mod.open --name recap; shoot recap 5; do_ overlay.close

# Back to the overview layout.
panels today ccswap
