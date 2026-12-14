#!/bin/sh
# Fills the demo window (started by demo/start.sh) with this setup's projects: agents in four states,
# two dev servers and three worktrees.
set -e
here=$(cd "$(dirname "$0")" && pwd)
demo="${HERDR_DEMO_HOME:-$HOME/.herdr-demo}"
agent="$here/fake/bin/demo-agent"
export HERDR_APP_HOME="$demo/.config/herdr-app"

for _ in $(seq 1 60); do herdr-app status > /dev/null 2>&1 && break; sleep 0.5; done

do_() { herdr-app do "$1" "$2"; }
id() { sed -n 's/.*"'"$1"'": *"\([^"]*\)".*/\1/p'; }
new() { do_ space.new "{\"name\":\"$1\",\"folder\":\"$demo/$2\",\"tab\":\"$3\",\"argv\":[\"$agent\",\"$4\",\"$5\"]}" | id space; }

do_ space.new "{\"folder\":\"$demo\"}" > /dev/null
power=$(new power-age study/power-age "art/hand-drawn" tiles done)
do_ space.new "{\"name\":\"noussour-s9\",\"folder\":\"$demo/study/noussour-s9\"}" > /dev/null
micro=$(new microclub work/microclub "sign-up form" events idle)
vinted=$(new vinted work/vinted "checkout summary" checkout blocked)
do_ tab.new "{\"space\":\"$vinted\",\"name\":\"dev\",\"argv\":[\"python3\",\"-m\",\"http.server\",\"4321\"],\"focus\":false}" > /dev/null
do_ space.new "{\"name\":\"bortocall audit\",\"folder\":\"$demo/work/bortocall-audit\"}" > /dev/null
borto=$(new bortocall work/bortocall "seat limits" seats working)
do_ tab.new "{\"space\":\"$borto\",\"name\":\"api\",\"argv\":[\"python3\",\"-m\",\"http.server\",\"8080\"],\"focus\":false}" > /dev/null
# Worktrees of vinted and bortocall, each with its own agent: they nest under their repo in the sidebar.
new "vinted wilayas" work/vinted-wilayas "wilaya list" wilayas done > /dev/null
new "bortocall sso" work/bortocall-seats-sso "sso sign-in" sso working > /dev/null
do_ space.select "{\"id\":\"$borto\"}" > /dev/null
echo "Staged: $borto"
