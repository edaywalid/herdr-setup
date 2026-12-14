---
name: herdr-update
description: After Herdr updates itself, check what the new version means for this setup. Compares Herdr's shipped mods, AGENTS.md and type files between the last checked version and the installed one, maps each change to our copies (logo-side, logo-tabs, files-grip, my-* and the rest) and reports what breaks, what fixes to port and what's new. Use when Herdr was updated, when asked what a new Herdr version changes, or before porting Herdr fixes into our copies.
---

# Check a Herdr update

Many mods here began as copies of Herdr's shipped mods. Herdr keeps fixing its own; our copies don't get those
fixes by themselves. This skill finds what changed in Herdr since the last check and ends in one **report**.
It changes no mod: porting is a separate step, done only when the person asks.

## 1. The range

- **Last checked:** the `to` version of the newest entry in `docs/herdr-updates.md`.
- **Installed:** `herdr-app --version`. Core: `hc --version`.
- Same version: say so, list any items still open in the log, and stop.

## 2. What moved

Fetch into the scratchpad (never into this repo):

```sh
gh api "repos/herdrdev/herdr-app/compare/v<from>...v<to>" --jq '.files[] | "\(.status) \(.filename)"' > files.txt
gh api "repos/herdrdev/herdr-app/contents/CHANGELOG.md?ref=v<to>" -H "Accept: application/vnd.github.raw" > CHANGELOG.md
```

A compare lists at most 300 files. If it lists 300, clone with `git clone --filter=blob:none` and use
`git diff --name-status v<from> v<to> -- defaults/`.

## 3. Map changes to our mods

Shipped mods live in `defaults/mods/<name>/` upstream. Our copies:

| Ours | Herdr's |
|---|---|
| `logo-side` | `sheet-side` |
| `logo-tabs` | `sheet-tabs` |
| `logo-pane` | `sheet-pane` |
| `files-grip` | `files` |
| `changes-grip` | `changes` |
| `my-menu`, `my-new-menu` | `menu`, `new-menu` |
| `my-confirm`, `my-prompt`, `my-picker` | `confirm`, `prompt`, `picker` |
| `my-toast`, `my-worktree`, `my-machine-add` | `toast`, `worktree`, `machine-add` |

For each changed shipped file with a copy here, read the upstream diff
(`gh api "repos/herdrdev/herdr-app/compare/v<from>...v<to>" --jq '.files[] | select(.filename=="<path>") | .patch'`)
and decide: **port** (a bug fix or behavior our copy also has), **skip** (a part we replaced or removed), or
**look** (unclear: say why).

Also read the diff of `defaults/AGENTS.md`, `defaults/herdr.d.ts` and `defaults/keys*.json`: a removed or renamed
function, command or `mod.json` field can break any mod here, including our own. Grep `mods/` for each one.

## 4. Check the live setup

- `./tools/doctor.sh --mods` (a `viewer` timeout in `prism.js` is known: rerun once).
- `npm test` and `npm run check`.
- `herdr-app status`: `errors` must be empty.

## 5. Report and log

Report, in this order: **Breaks** (fails now, with the error), **Port** (fix, file, upstream diff in a line),
**New** (features worth using, one line each), **Skipped** (one line each), **Health** (the checks above).

Then add an entry at the top of `docs/herdr-updates.md`: date, `from` and `to` (app and core), what was ported,
and an **Open** list of what is left. That entry is the only file this skill writes.
