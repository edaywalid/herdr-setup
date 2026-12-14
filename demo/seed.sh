#!/bin/sh
# Copies demo/projects into the demo home (work/ and study/, as on the real Mac) as git repos with a
# little history, GitHub remotes, a feature branch, a worktree and some uncommitted changes.
# Does nothing once they exist. Adapted from hexxt-git/herdr-config's demo.
set -e
here=$(cd "$(dirname "$0")" && pwd)
home="$1"
[ -d "$home/work" ] && exit 0
cp -R "$here/projects/" "$home/"

g() { dir=$1; shift; git -C "$dir" -c user.name=Walid -c user.email=walid@example.com -c init.defaultBranch=main -c commit.gpgsign=false "$@"; }
repo() { # folder, GitHub owner/name
  g "$home/$1" init -q
  g "$home/$1" add -A
  g "$home/$1" commit -q -m "Initial commit"
  g "$home/$1" remote add origin "git@github.com:$2.git"
}
repo work/bortocall Borto-Call/identity-service
repo work/microclub MicroClub-USTHB/HR-Events
repo work/vinted kahf-technology/dellala
repo study/power-age edaywalid/power-age
repo study/noussour-s9 edaywalid/noussour-s9

b="$home/work/bortocall"
c() { g "$b" commit -q --allow-empty -m "$1"; }
c "Org admins can invite members"; c "Audit log for role changes"; c "Rate limit sign-in per network"
g "$b" checkout -q -b feat/seat-limits
printf '\n// Max members per plan: in progress.\nfunc (l Limit) Full(members int) bool { return members >= l.Max }\n' >> "$b/internal/seats/seats.go"
# A worktree for an audit fix, nested under bortocall in the sidebar like the real ones.
g "$b" worktree add -q -b fix/audit-redaction "$home/work/bortocall-audit"

v="$home/work/vinted"
# Two more worktrees for the Worktrees window: one merged on GitHub, one still open.
g "$v" worktree add -q -b fix/wilaya-list "$home/work/vinted-wilayas"
g "$b" worktree add -q -b feat/seat-limits-sso "$home/work/bortocall-seats-sso"
g "$v" checkout -q -b feat/checkout-summary
printf '<p class="savings">You save 1 200 DA</p>\n' >> "$v/apps/web/src/components/CheckoutSummary.astro"
