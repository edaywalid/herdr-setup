#!/bin/zsh
# Herdr Setup Bootstrapper
# Idempotent setup for ~/.config/herdr-app:
#   - Compiles macOS Swift helpers (global hotkeys + EventKit calendar)
#   - Seeds personal config files from *.example.json (never overwrites existing)
#   - Installs & loads macOS LaunchAgents from services/*.plist.tmpl
#   - Wires the Herdr terminal `open` viewer shim into ~/.zshrc
#   - Runs tools/doctor.sh to verify the environment
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP="$HOME/.config/herdr-app"

DO_BUILD=0
DO_CONFIGS=0
DO_SERVICES=0
DO_SHELL=0
DO_SWITCH=0
DO_CHECK=0
DO_IMPORT=0
DRY_RUN=0
EXPLICIT=0

usage() {
  cat <<'EOF'
Usage: ./setup.sh [options]

Without options, runs: --configs --import --build --services --shell --switch --check

Options:
  --all        Run every setup step (default when no flags given)
  --configs    Copy *.example.json templates if personal configs don't exist yet
  --import     Bring back your own keys, mods, layouts and themes from ~/.config/herdr-app.before
               (the folder the install moved aside), never replacing this setup's
  --build      Compile Swift helpers (herdr-hotkeys, HerdrCalendar.app) & copy cal-today.sh
  --services   Render services/*.plist.tmpl into ~/Library/LaunchAgents and load them
  --shell      Add Herdr terminal `open` viewer shim to ~/.zshrc (idempotent)
  --switch     Start Herdr if needed and switch it to the `herdr-setup` layout
  --check      Run tools/doctor.sh --mods
  --dry-run    Print what would happen without making changes
  -h, --help   Show this help
EOF
}

for arg in "$@"; do
  case "$arg" in
    --all)      DO_BUILD=1; DO_CONFIGS=1; DO_IMPORT=1; DO_SERVICES=1; DO_SHELL=1; DO_SWITCH=1; DO_CHECK=1; EXPLICIT=1 ;;
    --configs)  DO_CONFIGS=1; EXPLICIT=1 ;;
    --import)   DO_IMPORT=1; EXPLICIT=1 ;;
    --build)    DO_BUILD=1; EXPLICIT=1 ;;
    --services) DO_SERVICES=1; EXPLICIT=1 ;;
    --shell)    DO_SHELL=1; EXPLICIT=1 ;;
    --switch)   DO_SWITCH=1; EXPLICIT=1 ;;
    --check)    DO_CHECK=1; EXPLICIT=1 ;;
    --dry-run)  DRY_RUN=1 ;;
    -h|--help)  usage; exit 0 ;;
    *)          echo "Unknown option: $arg" >&2; usage >&2; exit 1 ;;
  esac
done

if (( EXPLICIT == 0 )); then
  DO_CONFIGS=1; DO_IMPORT=1; DO_BUILD=1; DO_SERVICES=1; DO_SHELL=1; DO_SWITCH=1; DO_CHECK=1
fi

if [[ -t 1 ]]; then
  CYAN=$'\033[36m'; GREEN=$'\033[32m'; YELLOW=$'\033[33m'; DIM=$'\033[2m'; BOLD=$'\033[1m'; RESET=$'\033[0m'
else
  CYAN=""; GREEN=""; YELLOW=""; DIM=""; BOLD=""; RESET=""
fi

step() { printf "\n${BOLD}${CYAN}==>${RESET} ${BOLD}%s${RESET}\n" "$1"; }
note() { printf "    %s\n" "$1"; }
run_cmd() {
  if (( DRY_RUN )); then
    printf "    ${DIM}[dry-run] %s${RESET}\n" "$*"
  else
    "$@"
  fi
}

if [[ "$SCRIPT_DIR" != "$APP" ]]; then
  printf "${YELLOW}Note:${RESET} This script is running from %s, expected %s.\n" "$SCRIPT_DIR" "$APP"
  printf "      Clone directly into ~/.config/herdr-app for live syncing.\n"
  APP="$SCRIPT_DIR"
fi

# -----------------------------------------------------------------------------
# 1. Seed personal configs from *.example.json (never overwrites existing)
# -----------------------------------------------------------------------------
if (( DO_CONFIGS )); then
  step "Seeding personal config templates"
  pairs=(
    "space-logos.example.json:space-logos.json"
    "mods/templates/templates.example.json:mods/templates/templates.json"
    "mods/today/today.example.json:mods/today/today.json"
  )
  for pair in "${pairs[@]}"; do
    src="$APP/${pair%%:*}"
    dst="$APP/${pair##*:}"
    if [[ -f "$dst" ]]; then
      note "${GREEN}keep${RESET}   ${pair##*:} ${DIM}(already exists)${RESET}"
    elif [[ -f "$src" ]]; then
      note "${CYAN}seed${RESET}   ${pair##*:} <- ${pair%%:*}"
      run_cmd cp "$src" "$dst"
    fi
  done
  run_cmd mkdir -p "$APP/data/notes"
  # Layouts are committed without this machine's state (open panels, drag sizes, terminal addresses).
  if git -C "$APP" rev-parse --git-dir >/dev/null 2>&1; then
    note "${CYAN}git${RESET}    layout filter (tools/layout-clean.py)"
    run_cmd git -C "$APP" config filter.herdr-layout.clean "python3 tools/layout-clean.py %f"
  fi
fi

# -----------------------------------------------------------------------------
# 1b. Bring back what was yours from the folder the install moved aside
# -----------------------------------------------------------------------------
if (( DO_IMPORT )); then
  step "Importing your own keys, mods, layouts and themes"
  if [[ -d "$HOME/.config/herdr-app.before" ]]; then
    if (( DRY_RUN )); then python3 "$APP/tools/import-old.py" --dry-run; else python3 "$APP/tools/import-old.py"; fi
  else
    note "${DIM}nothing to import (no ~/.config/herdr-app.before)${RESET}"
  fi
fi

# -----------------------------------------------------------------------------
# 2. Build macOS Swift helpers
# -----------------------------------------------------------------------------
if (( DO_BUILD )); then
  step "Building helper binaries"
  run_cmd mkdir -p "$APP/tools/bin"
  run_cmd chmod +x "$APP/tools/discord-run.sh" "$APP/tools/keep-awake.sh" \
    "$APP/tools/new-worktree.sh" "$APP/tools/pr-worktree.sh" \
    "$APP/tools/herdr-remote.py" "$APP/tools/worktrees.py" \
    "$APP/tools/doctor.sh"

  if [[ -f "$APP/tools/src/cal-today.sh" ]]; then
    note "install tools/bin/cal-today.sh"
    run_cmd cp "$APP/tools/src/cal-today.sh" "$APP/tools/bin/cal-today.sh"
    run_cmd chmod +x "$APP/tools/bin/cal-today.sh"
  fi

  if [[ "$(uname -s)" == "Darwin" ]] && command -v swiftc >/dev/null 2>&1; then
    note "compile tools/bin/herdr-hotkeys (Carbon global hotkeys)"
    run_cmd swiftc -O "$APP/tools/src/hotkeys.swift" -o "$APP/tools/bin/herdr-hotkeys"

    note "compile tools/bin/HerdrCalendar.app (EventKit calendar reader)"
    cal_app="$APP/tools/bin/HerdrCalendar.app"
    run_cmd mkdir -p "$cal_app/Contents/MacOS"
    run_cmd cp "$APP/tools/src/Info.plist" "$cal_app/Contents/Info.plist"
    run_cmd swiftc -O "$APP/tools/src/cal-today.swift" -o "$cal_app/Contents/MacOS/cal-today"
    if command -v codesign >/dev/null 2>&1; then
      run_cmd codesign --force --sign - "$cal_app" >/dev/null 2>&1 || true
    fi
  else
    note "${YELLOW}skip${RESET}   Swift compilation requires macOS + Xcode Command Line Tools (xcode-select --install)"
  fi
fi

# -----------------------------------------------------------------------------
# 3. Install & load LaunchAgents
# -----------------------------------------------------------------------------
if (( DO_SERVICES )); then
  step "Installing macOS LaunchAgents"
  if [[ "$(uname -s)" != "Darwin" ]]; then
    note "${YELLOW}skip${RESET}   LaunchAgents are macOS-only"
  else
    la_dir="$HOME/Library/LaunchAgents"
    run_cmd mkdir -p "$la_dir" "$HOME/Library/Logs"
    uid=$(id -u)
    for tmpl in "$APP"/services/*.plist.tmpl; do
      [[ -f "$tmpl" ]] || continue
      base="$(basename "$tmpl" .tmpl)"
      label="${base%.plist}"
      dst="$la_dir/$base"
      note "install $label -> $dst"
      if (( DRY_RUN )); then
        printf "    ${DIM}[dry-run] render %s -> %s && launchctl bootstrap gui/%s %s${RESET}\n" "$tmpl" "$dst" "$uid" "$dst"
      else
        sed "s|__HOME__|$HOME|g" "$tmpl" > "$dst"
        if launchctl print "gui/$uid/$label" >/dev/null 2>&1; then
          note "${DIM}        already loaded (restarting cleanly)${RESET}"
          launchctl bootout "gui/$uid/$label" 2>/dev/null || true
        fi
        launchctl bootstrap "gui/$uid" "$dst" 2>/dev/null || launchctl load -w "$dst" 2>/dev/null || true
      fi
    done
  fi
fi

# -----------------------------------------------------------------------------
# 4. Wire Herdr terminal `open` viewer shim into ~/.zshrc
# -----------------------------------------------------------------------------
if (( DO_SHELL )); then
  step "Configuring shell integration (~/.zshrc)"
  zshrc="$HOME/.zshrc"
  shim='[ -n "$HC_TERMINAL_SOCKET" ] && export PATH="$HOME/.config/herdr-app/mods/files-grip/bin:$PATH"'
  if [[ -f "$zshrc" ]] && grep -q "files-grip/bin" "$zshrc" 2>/dev/null; then
    note "${GREEN}keep${RESET}   Herdr terminal 'open' shim already present in ~/.zshrc"
  else
    note "${CYAN}append${RESET} Herdr terminal 'open' shim to ~/.zshrc"
    if (( ! DRY_RUN )); then
      printf '\n# Open files in Herdr viewer tabs when inside a Herdr terminal\n%s\n' "$shim" >> "$zshrc"
    fi
  fi
fi

# -----------------------------------------------------------------------------
# 5. Optional layout switch
# -----------------------------------------------------------------------------
if (( DO_SWITCH )); then
  step "Switching Herdr to the herdr-setup layout"
  ha=$(command -v herdr-app 2>/dev/null || echo "$HOME/.local/bin/herdr-app")
  if [[ ! -x "$ha" ]]; then
    note "${YELLOW}skip${RESET}   herdr-app not found: open Herdr once (it installs ~/.local/bin/herdr-app), then ./setup.sh --switch"
  elif (( DRY_RUN )); then
    printf "    ${DIM}[dry-run] open -a Herdr && herdr-app do layout.switch herdr-setup${RESET}\n"
  else
    if ! "$ha" status >/dev/null 2>&1; then
      note "starting Herdr"
      open -a Herdr 2>/dev/null || true
      for _ in {1..40}; do "$ha" status >/dev/null 2>&1 && break; sleep 0.5; done
    fi
    if "$ha" do layout.switch '{"name":"herdr-setup"}' >/dev/null 2>&1; then
      note "${GREEN}done${RESET}   Herdr now shows herdr-setup (switch back any time: ⌘⇧L)"
    else
      note "${YELLOW}skip${RESET}   Herdr isn't answering yet: start it, then ./setup.sh --switch"
    fi
  fi
fi

# -----------------------------------------------------------------------------
# 6. Verification
# -----------------------------------------------------------------------------
if (( DO_CHECK )); then
  step "Running health check"
  if (( DRY_RUN )); then
    "$APP/tools/doctor.sh" || true
  else
    "$APP/tools/doctor.sh" --mods
  fi
fi

printf "\n${GREEN}${BOLD}Done.${RESET} Next: customize ${BOLD}space-logos.json${RESET}, ${BOLD}mods/templates/templates.json${RESET}, and ${BOLD}mods/today/today.json${RESET}.\n"
