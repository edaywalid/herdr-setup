# Notice

This repository is a personal configuration for the [Herdr](https://herdr.dev) desktop app. It is maintained on its
own: nothing is pulled or merged in from another configuration. Some of it began as other people's work, listed here.

| What | Where it came from | License |
|---|---|---|
| Mods that are copies of Herdr's shipped ones: `logo-side` (from `sheet-side`), `logo-tabs` (`sheet-tabs`), `files-grip` (`files`), `my-menu` (`menu`), `my-new-menu` (`new-menu`), and the dialogs in `my-*`. Each `mod.json` with `cloned_from` is Herdr's own record of the copy. All were changed since. | [herdrdev/herdr-app](https://github.com/herdrdev/herdr-app) | Apache-2.0 ([text](LICENSES/Apache-2.0-Herdr.txt)) |
| The starting point of the `herdr-setup` layout and of `logo-side`, `logo-tabs`, `logo-pane`, `files-grip`, `viewer`, `video-bar`, the `my-*` dialogs, the `obsidian` and `ayu-glass` themes and the `demo/` scripts. All were changed since, and are maintained here. | [hexxt-git/herdr-config](https://github.com/hexxt-git/herdr-config) (herdr-code) | None stated by its author |
| File icons in `mods/files-grip/icons/` and `icons.js` | [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) 5.40.0, via [cybertron288/herdr-mods](https://github.com/cybertron288/herdr-mods) | MIT ([text](mods/files-grip/LICENSE-material-icon-theme.txt)) |
| `mods/devices` (Devices panel), at `de2d32b`; changed here (see docs/agents/devices.md) | [ernestjsf/herdr-devices](https://github.com/ernestjsf/herdr-devices) | MIT ([text](mods/devices/LICENSE)) |
| Syntax highlighting, `mods/viewer/prism.js` | [Prism](https://prismjs.com) | MIT (in the file's header) |

Everything else is under the [MIT license](LICENSE): the `ask`, `ccswap-watch`, `clickup-tasks`, `docker-watch`, `github`,
`move-agent`, `notes`, `now-playing`, `open-path`, `ports`, `recap`, `today` and `worktrees` mods, the
`tools/`, `services/`, `setup.sh`, the docs and the images, all written for this repository. The MIT license covers
only those parts: the rows above keep their own terms.

Contributors: [wailbentafat](https://github.com/wailbentafat) (the ClickUp panel, PR #1).

The Herdr app itself is not part of this repository.
