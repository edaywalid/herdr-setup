# Herdr Setup

A dark, frosted-glass Herdr window for running three or four coding agents at once. On the left, a sidebar of
spaces grouped by folder with each project's logo, and the agents under it sorted by who needs you. In the middle,
the active tab's panes with a slim header each. On the right, a column of side panels you open from icons in the
top-right corner: Files, Notes, Docker, Running, GitHub, ClickUp, Today (prayer times, calendar, courses), Music,
Discord and Accounts (Claude, Codex and Antigravity limits).

![Herdr Setup](preview.png)

## What you see

- **Window:** no title bar, traffic lights at 12,16, `window_blur` on. Canvas transparent; `chrome` `#08090db8`,
  `background` `#0c0d12e0`, `surface` `#0f1016e6`, `border` `#ffffff18`. Theme `obsidian` in the dark (background
  `#0f0f0f`, foreground `#fafafa`, accent pink cursor `#d3578e`), `paper` in the light. The chrome's tint shifts a
  little with the time of day.
- **Sidebar, left, 287 px** (folds to a 44 px rail): a 46 px top row (search or run, sidebar button), the spaces list
  (weight 1.25) over the agents list (weight 0.75) with a 1 px `border` divider, and a 35 px footer (machine picker,
  settings). Spaces under `~/work` and `~/study` are grouped under those headings; sub-spaces nest under a parent;
  a space shows its logo (an image per space), its branch on the right and a Run/Stop button on hover.
- **Tab bar, top, 46 px:** the tabs of the shown space, then on the right one 28x30 px icon per side panel, lit
  (`selected`) when open.
- **Panes:** the active tab, 11 px rounded corners on `chrome`, 8 px gaps, a 32 px header per pane (program icon,
  name, folder, branch), focus ring 1 px `accent`, others veiled 15%.
- **Side panel column, right, 338 px** (280 to 900), 8 px gaps, each panel a block with 11 px corners on
  `background`. Panels size to their content: small ones take what they need, Files, Notes and GitHub stretch.

## How it behaves

- **Agents:** working shows a spinner on its space and in the agents list; blocked moves it to "Needs you" with a
  red mark; done shows a blue dot until you look; idle agents fold into an Idle group.
- **Side panels:** click an icon to show only that panel, click again to close it, Shift-click to add it below the
  ones open. Drag a panel's grip to move it. Each panel opens on its own (none pulls another in).
- **Files on screen:** right-click a terminal, or `⌥⌘O`: the files the terminal shows, newest first; Enter opens one
  in a viewer tab, `⌘Enter` in the default app. `⌘`-click on a path opens it too.
- **Viewer tabs:** code and Markdown edit in place; PDFs, images, CSV and documents reload when the file changes.
- **ClickUp:** refreshes every 30 s while open, at once when opened.
- **Keys:** see `docs/SHORTCUTS.md` (`⌘P` quick open, `⌘K` go to, `⌘⇧P` palette, `⌘I` write box with Arabic).

## Built from

- `layouts/herdr-setup.json`: root `row` = `sidebar` column (`logo-side` blocks with `part` top, spaces, agents,
  foot) + `work` column (`logo-tabs` block, then `sheet` row = `main` block showing the active tab with a `logo-pane`
  header and a floating `video-bar`, and the `panel` column of `p-*` blocks, each `hidden` until opened, with
  `props.bare`). Root also sets `terminal_menu: my-menu`, `link_handlers: [files-grip]`, `toast: my-toast`.
- Panels: `files-grip`, `notes`, `docker-watch`, `ports` (Running), `github`, `clickup-tasks`, `today`,
  `now-playing`, `ccswap-watch` (Accounts), and a terminal block running Discordo for Discord.
- Panels publish the height they want in shared `panels.wants` (`fit.js`); `logo-tabs` sizes the column from it and
  writes `layout.resize`.
- Programs run: `git`, `gh`, `docker`, `hc`, `pdftoppm`/`pdfinfo` (viewer), `osascript` (Spotify), `curl`
  (ClickUp, prayer times from api.aladhan.com, lyrics from lrclib.net), `ccswap`, `discordo`.
- Art: project logos in `my-icons/` and `space-logos/`; panel icons are Lucide-style 15 px strokes.

## Watch out

- Herdr overwrites its shipped mods on start: everything here has its own name (`logo-*`, `my-*`, `files-grip`).
- A terminal panel (Discord) reports no height; keep it last in the column or give it a weight.
- Panels that read a project (Docker, Running, GitHub, Notes) follow the focused terminal's folder, not the
  space's saved folder.
- Secrets never live in tracked files: the ClickUp token, phone-alert topic and remote token are gitignored.

## Done when

- `./tools/doctor.sh --mods` passes every mod, and `npm test` passes.
- `herdr-app do layout.switch '{"name":"herdr-setup"}'` shows the sidebar, tab bar and an empty panel column with
  `herdr-app status` reporting no errors.
- Clicking each panel icon shows that panel alone; Shift-click stacks a second under it.
- Rewriting an open PDF updates its viewer tab within 2 s.
