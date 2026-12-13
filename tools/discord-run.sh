#!/bin/zsh
# Launches Discordo from wherever it is installed on this Mac (PATH, Homebrew, or ~/go/bin).
for candidate in \
  "$(command -v discordo 2>/dev/null || true)" \
  "/opt/homebrew/bin/discordo" \
  "/usr/local/bin/discordo" \
  "$HOME/go/bin/discordo"; do
  if [[ -n "$candidate" && -x "$candidate" ]]; then
    exec "$candidate" "$@"
  fi
done
echo "discordo not found." >&2
echo "Install it via Homebrew:  brew install discordo" >&2
echo "Or with Go:               go install github.com/ayn2op/discordo@latest" >&2
read -r "?Press Enter to close..."
exit 1
