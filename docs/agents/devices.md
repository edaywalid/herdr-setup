# devices: Devices

iOS simulators, Android emulators and connected phones in a side panel, with a live screen. From
[ernestjsf/herdr-devices](https://github.com/ernestjsf/herdr-devices) at `de2d32b` (MIT), added 2026-12-23.

## Behavior to preserve

- Changes to its code, marked `herdr-setup` (reapply them after an update):
  - `panelHidden()` in `main.js` stops polling while the panel is closed.
  - Boot opens no Simulator or emulator window (`devices.js`), then the screen opens in the panel once the device is ready (`devices.autoscreen`, asked 2026-12-23).
  - `herdr-app do devices.open-<device>` (name, UDID, serial or AVD) starts a device if needed and shows its screen. The device list must be showing.
  - Clicking a running row shows its screen (upstream only selects it); the user could not find the monitor icon.
  - Split (the bar's first icon, or `devices.split`) moves the viewer into a pane of the shown tab with `terminal.keep` and frees the panel, so several devices show side by side. Labels `devices.name` and `devices.port` let `logo-pane` name the pane and draw Home, Lock and Rotate. `devices.back` is Back.
  - `reload`: a read of the list older than 60 s no longer blocks the next ones, and opening a started device's screen is not awaited inside it. On 2026-12-23, at a load near 100, the list stood still for ten minutes ("booting…" on a booted simulator, a deleted one still listed).
  - `runApart` in `screen-term.mjs`: stream helpers start in their own session. Their interactive shell took over the viewer's terminal, which closed the screen on every cold start.
- Known: a device that shuts down while its screen is open can leave the last picture until Back.
- The upstream test "commands are argument lists" fails by design (it expects the boot windows).
- Show screen turns the `p-devices` block into a column (a bar over a terminal) and Back restores it. logo-tabs finds it by id, so keep the id. `tools/layout-clean.py` commits it as the plain block.
- iOS screens run `npx serve-sim` (npm, pinned in `screen.js`). The agent claim hook is not installed.
- Upstream tests are not copied here: run `node --test tests/` in a clone.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `LICENSE`, `actions.js`, `android-stream.mjs`, `devices.js`, `frame-scale.swift`, `icons/LICENSE-lucide.txt`, `main.js`, `mod.json`, `screen-term.mjs`, `screen-view.js`, `screen.js`, `tag.js`
- **Docks:** `none`
- **Runs:** `env`, `mkdir`, `open`, `pgrep`, `pkill`, `ps`, `sh`, `xcrun`
- **Network:** `http://127.0.0.1:`, `http://127.0.0.1:3100/helper/<udid>/stream.mjpeg`, `https://developer.android.com/tools/variables`, `https://developer.apple.com/xcode`, `https://github.com/ernestjsf/herdr-devices`, `https://github.com/wobsoriano/herdr-sim.`, `https://…`
- **Reads shared:** `devices.autoscreen`, `devices.changed`, `devices.maestroLast`, `devices.maestroVars`, `devices.pending`, `devices.request`, `devices.used`, `layout`
- **Writes shared:** `devices.autoscreen`, `devices.changed`, `devices.pending`, `devices.request`, `devices.used`
- **Answers commands:** `adb`, `back`, `chevron-left`, `split`, `xcrun`
