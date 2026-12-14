#!/bin/sh
# Closes the demo window and its herdr-core session. The demo home stays.
here=$(cd "$(dirname "$0")" && pwd)
demo="${HERDR_DEMO_HOME:-$HOME/.herdr-demo}"
[ -f "$demo/herdr.pid" ] && kill "$(cat "$demo/herdr.pid")" 2>/dev/null
HOME="$demo" HC_SESSION=herdr-demo hc server stop
exit 0
