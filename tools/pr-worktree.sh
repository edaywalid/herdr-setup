#!/bin/zsh
# pr-worktree.sh <repo folder> <pr number> <worktrees root>
# Checks out a pull request in its own worktree (<root>/<repo>/pr-<n>) and prints that path, so the
# repo's own checkout (and any agent working in it) is never switched. Reuses the folder if it exists.
set -euo pipefail
repo=$1 n=$2 root=${3/#\~/$HOME}
name=$(basename "$(git -C "$repo" rev-parse --show-toplevel)")
dest="$root/$name/pr-$n"
if [[ ! -e $dest ]]; then
  mkdir -p "$root/$name"
  git -C "$repo" fetch --quiet origin 2>/dev/null || true
  base=$(git -C "$repo" symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || echo HEAD)
  git -C "$repo" worktree add --quiet --detach "$dest" "$base" >&2
fi
cd "$dest"
/opt/homebrew/bin/gh pr checkout "$n" --branch "pr-$n" >&2
print -r -- "$dest"
