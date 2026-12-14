// Finds file paths in a terminal's text, newest (lowest on screen) first. Pure: no herdr imports, so
// `node mods/open-path/paths.test.mjs` checks it. Which ones exist is decided later, on disk.

// A path: optional ~ or ./ or ../ start, then name characters and slashes, then an optional :line[:col].
const TOKEN = /(?:~|\.{1,2})?\/?(?:[\p{L}\p{N}_@%+=,.\-~]+\/)*[\p{L}\p{N}_@%+=,.\-~]+\/?(?::\d+(?::\d+)?)?/gu;
const URL = /\b[a-z][a-z0-9+.-]*:\/\/\S+/gi;
const EXT = /\.[A-Za-z0-9]{1,8}$/;

// "src/a.ts:12:3" -> { path: "src/a.ts", line: 12, col: 3 }; trailing sentence punctuation dropped.
export function split(raw) {
  let s = raw.replace(/[.,]+$/, "");
  const m = /^(.*?):(\d+)(?::(\d+))?$/.exec(s);
  const out = m ? { path: m[1], line: Number(m[2]), col: m[3] ? Number(m[3]) : undefined } : { path: s };
  out.path = out.path.replace(/[.,]+$/, "");
  return out;
}

// Looks like a path worth a disk check: has a slash, or a name with an extension ("README.md").
export function plausible(p) {
  if (p.length < 3 || /^\d[\d.]*$/.test(p) || /^v?\d+(\.\d+)+$/.test(p)) return false;
  const bare = p.replace(/\/+$/, "");
  if (bare !== p) return bare.replace(/^[~.]+/, "").length > 1; // "docs/": a folder
  return bare.includes("/") ? bare.replace(/^[~.]+/, "").length > 1 : EXT.test(bare) && /[A-Za-z]/.test(bare.slice(0, -1));
}

const tokens = line => [...line.replace(URL, " ").matchAll(TOKEN)].map(m => m[0]);

// Candidate paths in `text`, newest first, each once. Lines a TUI wrapped (Claude Code continues a
// long path on the next line, indented) are also tried joined: the last token of a line that ends
// in path characters plus the first token of the next.
export function findPaths(text) {
  const lines = String(text ?? "").split("\n").map(l => l.replace(/\s+$/, ""));
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    for (const t of tokens(lines[i])) found.push({ raw: t, at: i });
    const next = lines[i + 1];
    if (next === undefined || !/[\p{L}\p{N}_\-/.~]$/u.test(lines[i])) continue;
    const tail = /[^\s`'"(<\[]+$/.exec(lines[i])?.[0], head = /^\s*([^\s`'")>\]]+)/.exec(next)?.[1];
    if (tail && head && (tail.includes("/") || head.includes("/"))) for (const t of tokens(tail + head)) found.push({ raw: t, at: i + 0.5 });
  }
  const seen = new Set(), out = [];
  for (const f of found.sort((a, b) => b.at - a.at)) {
    const c = split(f.raw);
    if (!plausible(c.path) || seen.has(c.path)) continue;
    seen.add(c.path);
    out.push(c);
  }
  return out;
}

// Where `p` is on disk: ~ from home, a relative path from each of `bases` in order.
export function resolveAll(p, home, bases) {
  if (p.startsWith("~/")) return [home + p.slice(1)];
  if (p.startsWith("/")) return [p];
  const rel = p.replace(/^\.\//, "");
  return [...new Set(bases.filter(Boolean).map(b => `${b.replace(/\/+$/, "")}/${rel}`))];
}
