#!/bin/zsh
# new-worktree.sh <repo folder> <branch> <worktrees root>
# Makes a new branch from the remote's default branch (fetched first) in its own checkout at
# <root>/<repo name>/<branch with / as ->, and prints that path. Never touches the repo's own checkout.
set -euo pipefail
repo=$1 branch=$2 root=${3/#\~/$HOME}
git -C "$repo" rev-parse --git-dir >/dev/null
name=$(basename "$(git -C "$repo" rev-parse --show-toplevel)")
dest="$root/$name/${branch//\//-}"
[[ -e $dest ]] && { echo "already exists: $dest" >&2; exit 3; }
git -C "$repo" show-ref --verify --quiet "refs/heads/$branch" && { echo "branch $branch already exists" >&2; exit 4; }
base=$(git -C "$repo" symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || true)
if [[ -n $base ]]; then
  git -C "$repo" fetch --quiet origin "${base#origin/}" 2>/dev/null || true
else
  base=HEAD
fi
mkdir -p "$root/$name"
git -C "$repo" worktree add --quiet -b "$branch" "$dest" "$base" >&2
print -r -- "$dest"
