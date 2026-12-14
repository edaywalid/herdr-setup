// Cmd-click on a file path in a terminal: open it in a viewer tab, at its :line when it has one.
// Web pages, folders and remote files go on to the usual opener.
import { exec, panes, appHome } from "herdr";
import { openFile, PASS_THROUGH } from "./repo.js";

// A relative path that isn't under the terminal's folder (an agent that works in another repo than
// the folder its terminal reports, as Claude Code does after a cd) is looked for in the other open
// panes' folders, then in this config, then in each of those folders' git roots. The first file wins.
const FIND = 'rel=$1; shift; for d; do [ -f "$d/$rel" ] && { echo "$d/$rel"; exit 0; }; done; ' +
  'for d; do r=$(git -C "$d" rev-parse --show-toplevel 2>/dev/null) && [ -f "$r/$rel" ] && { echo "$r/$rel"; exit 0; }; done; exit 1';

async function elsewhere(raw, source) {
  const rel = raw.replace(/#L\d.*$/, "").replace(/(:\d+){1,2}$/, "").replace(/^\.\//, "");
  if (!rel || rel.startsWith("/") || rel.startsWith("~")) return null;
  const all = panes().filter(p => p.cwd);
  const dirs = [...new Set([source?.cwd, ...all.filter(p => p.space === source?.space).map(p => p.cwd),
    ...all.map(p => p.cwd), appHome()].filter(Boolean))];
  const r = await exec("/bin/sh", ["-c", FIND, "sh", rel, ...dirs]).catch(() => null);
  return r?.code === 0 ? r.stdout.trim() || null : null;
}

export async function handleLink({ link, source }) {
  if (source?.machine) return "pass";
  let path = link.path;
  if (!path || (await exec("test", ["-f", path])).code !== 0) path = await elsewhere(link.raw ?? "", source);
  if (!path || PASS_THROUGH.test(path)) return "pass";
  const goto = link.line ? { line: link.line, col: link.column ?? 1, len: 0 } : null;
  const ok = await openFile({ path, root: source?.cwd ?? null, keep: true, goto });
  return ok ? "handled" : "pass";
}
