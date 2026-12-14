#!/bin/zsh
# Herdr Setup Doctor, checks prerequisites, optional integrations, built helpers,
# LaunchAgents, shell wiring, and (with --mods) runs `herdr-app check` on all active mods.
set -uo pipefail

APP="${HERDR_APP_DIR:-$HOME/.config/herdr-app}"
CHECK_MODS=0
for arg in "$@"; do
  case "$arg" in
    --mods|--all) CHECK_MODS=1 ;;
    -h|--help)
      echo "Usage: tools/doctor.sh [--mods]"
      echo "  --mods   Also run 'herdr-app check' across every tracked mod (takes ~10s)"
      exit 0
      ;;
  esac
done

# Colors (disabled when piped)
if [[ -t 1 ]]; then
  GREEN=$'\033[32m'; YELLOW=$'\033[33m'; RED=$'\033[31m'; DIM=$'\033[2m'; BOLD=$'\033[1m'; RESET=$'\033[0m'
else
  GREEN=""; YELLOW=""; RED=""; DIM=""; BOLD=""; RESET=""
fi

PASS=0; WARN=0; FAIL=0

ok()   { ((PASS++)); printf "  ${GREEN}✓${RESET} %-28s %s\n" "$1" "${DIM}$2${RESET}"; }
warn() { ((WARN++)); printf "  ${YELLOW}!${RESET} %-28s %s\n" "$1" "$2"; }
fail() { ((FAIL++)); printf "  ${RED}✗${RESET} %-28s %s\n" "$1" "$2"; }
head() { printf "\n${BOLD}%s${RESET}\n" "$1"; }

find_bin() {
  local name=$1
  shift
  local p
  p=$(command -v "$name" 2>/dev/null || true)
  [[ -n "$p" && -x "$p" ]] && { echo "$p"; return 0; }
  for cand in "$@"; do
    [[ -x "$cand" ]] && { echo "$cand"; return 0; }
  done
  return 1
}

printf "${BOLD}herdr-setup doctor${RESET}  ${DIM}(%s)${RESET}\n" "$APP"

# 1. Core runtime
head "Core requirements"
if [[ "$(uname -s)" == "Darwin" ]]; then
  ok "macOS" "$(sw_vers -productVersion 2>/dev/null || echo Darwin) ($(uname -m))"
else
  warn "Operating system" "$(uname -s), macOS-only helpers (Swift, LaunchAgents, Spotify) will be skipped"
fi

if [[ -d "/Applications/Herdr.app" ]]; then
  ok "Herdr.app" "/Applications/Herdr.app"
elif [[ -d "$HOME/Applications/Herdr.app" ]]; then
  ok "Herdr.app" "$HOME/Applications/Herdr.app"
else
  fail "Herdr.app" "Not found in /Applications or ~/Applications, install from https://herdr.dev"
fi

if p=$(find_bin herdr-app "$HOME/.local/bin/herdr-app"); then
  ok "herdr-app CLI" "$p"
else
  fail "herdr-app CLI" "Missing, enable CLI in Herdr.app settings"
fi

if p=$(find_bin hc "$HOME/.local/bin/hc"); then
  ok "hc (Herdr Core)" "$p"
else
  fail "hc (Herdr Core)" "Missing, required for remote, keep-awake, Discord panel & Write box"
fi

if p=$(find_bin git); then ok "git" "$(git --version | awk '{print $3}')"; else fail "git" "Install Xcode Command Line Tools"; fi
if p=$(find_bin python3); then ok "python3" "$(python3 --version 2>&1 | awk '{print $2}')"; else fail "python3" "Required for remote & worktrees"; fi
if p=$(find_bin node /opt/homebrew/bin/node /usr/local/bin/node); then
  ok "node" "$($p --version)"
else
  warn "node" "Recommended (v22+) for terminal 'open' viewer shim and mod tests (brew install node)"
fi
if p=$(find_bin swiftc); then
  ok "swiftc (Xcode CLT)" "available (needed to compile hotkeys & calendar helpers)"
else
  warn "swiftc" "Install with: xcode-select --install"
fi

font_hits=( "$HOME/Library/Fonts"/*[Jj]et[Bb]rains*(N) /Library/Fonts/*[Jj]et[Bb]rains*(N) )
if (( ${#font_hits[@]} > 0 )); then
  ok "JetBrainsMono Nerd Font" "installed"
else
  warn "JetBrainsMono Nerd Font" "Not found, install with: brew install --cask font-jetbrains-mono-nerd-font"
fi

# 2. Optional integrations
head "Optional integrations"
if p=$(find_bin rg /opt/homebrew/bin/rg /usr/local/bin/rg); then ok "ripgrep (rg)" "Code Search (⌃⌥F)"; else warn "ripgrep (rg)" "brew install ripgrep, enables fast Code Search"; fi
if p=$(find_bin gh /opt/homebrew/bin/gh /usr/local/bin/gh); then
  if "$p" auth status >/dev/null 2>&1; then
    ok "GitHub CLI (gh)" "authenticated, GitHub panel, PR worktrees & Recap"
  else
    warn "GitHub CLI (gh)" "installed, not logged in, run: gh auth login"
  fi
else
  warn "GitHub CLI (gh)" "brew install gh, enables GitHub panel & PR checkout"
fi
if p=$(find_bin ccswap "$HOME/.local/bin/ccswap"); then ok "ccswap" "Accounts panel usage & auto-switch"; else warn "ccswap" "Optional: uv tool install ccswap (Accounts panel & auto-switch)"; fi
if p=$(find_bin docker /Applications/OrbStack.app/Contents/MacOS/xbin/docker /opt/homebrew/bin/docker); then
  ok "Docker / OrbStack" "$p"
else
  warn "Docker / OrbStack" "Optional, powers Docker panel, DB peek & Ports containers"
fi
if p=$(find_bin tailscale "$HOME/.local/bin/tailscale" /Applications/Tailscale.app/Contents/MacOS/Tailscale); then
  ok "Tailscale" "Phone Remote web UI (:7429)"
else
  warn "Tailscale" "Optional, enables secure phone Remote UI over tailnet"
fi
if p=$(find_bin discordo /opt/homebrew/bin/discordo /usr/local/bin/discordo "$HOME/go/bin/discordo"); then
  ok "discordo" "Discord side panel & tab ($p)"
else
  warn "discordo" "Optional, go install github.com/ayn2op/discordo@latest (Discord panel)"
fi
if p=$(find_bin pdftoppm /opt/homebrew/bin/pdftoppm /usr/local/bin/pdftoppm); then
  ok "poppler" "PDF viewer ($p)"
else
  warn "poppler" "Optional, brew install poppler (PDFs in the viewer)"
fi
if p=$(find_bin terminal-notifier /opt/homebrew/bin/terminal-notifier /usr/local/bin/terminal-notifier); then
  ok "terminal-notifier" "Desktop alerts open the agent on click ($p)"
else
  warn "terminal-notifier" "Optional, brew install terminal-notifier (click a desktop alert to open the agent)"
fi
if [[ -s "$APP/mods/clickup-tasks/token.txt" ]]; then
  ok "ClickUp token" "ClickUp panel"
else
  warn "ClickUp token" "Optional, put a ClickUp API token in mods/clickup-tasks/token.txt (ClickUp panel)"
fi

# AI agents found
found_agents=()
for ag in claude codex agy omp opencode; do
  find_bin "$ag" "$HOME/.local/bin/$ag" /opt/homebrew/bin/"$ag" >/dev/null && found_agents+=("$ag")
done
if (( ${#found_agents[@]} > 0 )); then
  ok "Coding agents" "${(j:, :)found_agents}"
else
  warn "Coding agents" "None detected on PATH (claude, codex, agy, omp, opencode)"
fi

# 3. Built helpers & personal configs
head "Setup artifacts & configs"
[[ -x "$APP/tools/bin/herdr-hotkeys" ]] && ok "tools/bin/herdr-hotkeys" "compiled" || warn "tools/bin/herdr-hotkeys" "Not built, run ./setup.sh --build"
[[ -x "$APP/tools/bin/HerdrCalendar.app/Contents/MacOS/cal-today" ]] && ok "HerdrCalendar.app" "compiled" || warn "HerdrCalendar.app" "Not built, run ./setup.sh --build"
[[ -x "$APP/tools/bin/cal-today.sh" ]] && ok "tools/bin/cal-today.sh" "present" || warn "tools/bin/cal-today.sh" "Missing, run ./setup.sh --build"
[[ -x "$APP/tools/discord-run.sh" ]] && ok "tools/discord-run.sh" "executable" || warn "tools/discord-run.sh" "Missing or not executable"

for cfg in "space-logos.json" "mods/templates/templates.json" "mods/today/today.json"; do
  if [[ -f "$APP/$cfg" ]]; then
    ok "$cfg" "configured"
  else
    warn "$cfg" "Missing, run ./setup.sh --configs to seed from example"
  fi
done

if [[ -f "$HOME/.zshrc" ]] && grep -q "files-grip/bin" "$HOME/.zshrc" 2>/dev/null; then
  ok "~/.zshrc open shim" "installed"
else
  warn "~/.zshrc open shim" "Not wired, run ./setup.sh --shell"
fi

# 4. LaunchAgents
head "Background services (launchd)"
uid=$(id -u)
for svc in com.herdr.keepawake com.herdr.remote com.herdr.hotkeys; do
  plist="$HOME/Library/LaunchAgents/$svc.plist"
  if [[ ! -f "$plist" ]]; then
    warn "$svc" "Not installed, run ./setup.sh --services"
  elif launchctl print "gui/$uid/$svc" >/dev/null 2>&1; then
    ok "$svc" "loaded"
  else
    warn "$svc" "Installed but not loaded, launchctl bootstrap gui/$uid $plist"
  fi
done

# 5. Optional mod validation
if (( CHECK_MODS == 1 )); then
  head "Mod validation (herdr-app check)"
  if ha=$(find_bin herdr-app "$HOME/.local/bin/herdr-app"); then
    checked=0; bad=()
    for m in "$APP"/mods/*; do
      [[ -d "$m" ]] || continue
      name=$(basename "$m")
      # Skip shipped built-ins ignored by git
      git -C "$APP" check-ignore -q "mods/$name/" 2>/dev/null && continue
      if [[ -f "$m/main.js" || -f "$m/link.js" ]]; then
        ((checked++))
        if ! "$ha" check "$m" >/dev/null 2>&1; then
          # Retry once (viewer's large prism.js occasionally times out under load)
          "$ha" check "$m" >/dev/null 2>&1 || bad+=("$name")
        fi
      fi
    done
    if (( ${#bad[@]} == 0 )); then
      ok "Active mods" "all $checked mods passed herdr-app check"
    else
      fail "Active mods" "failed: ${(j:, :)bad}"
    fi
  else
    fail "herdr-app check" "herdr-app CLI unavailable"
  fi
fi

printf "\n${BOLD}Summary:${RESET} ${GREEN}%d passed${RESET}, ${YELLOW}%d warnings${RESET}, ${RED}%d failed${RESET}\n" "$PASS" "$WARN" "$FAIL"
(( FAIL == 0 ))
