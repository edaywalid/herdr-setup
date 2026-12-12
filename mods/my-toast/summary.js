// The gist of what an agent last said, from its screen (`hc read`): its last message (Claude marks them
// with ⏺/●, Codex and others with •), not a tool call ("⏺ Bash(…)") or a status line, cut to its first
// sentence. Null when nothing readable is there.
const BULLET = /^\s{0,2}[⏺●•✦]\s+/;
const TOOL = /^[A-Z][\w-]*\(|^(Read|Write|Edit|Update|Bash|Search|Grep|Glob|Task|Fetch|Called|Ran|List)\b/;
const NOISE = /^(✻|✶|✳|·|\*)\s|tokens\)|esc to interrupt|shift\+tab|\/restart to apply|uncached ·|^─{3,}|^[>❯]\s*$/;

export function summarize(screen) {
  const lines = (screen ?? "").replace(/\r/g, "").split("\n");
  let start = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    if (BULLET.test(l) && !TOOL.test(l.replace(BULLET, ""))) { start = i; break; }
  }
  if (start < 0) return null;
  // The whole message, as paragraphs: until the next bullet, a status line or the input box.
  const paras = [[lines[start].replace(BULLET, "").trim()]];
  for (let i = start + 1; i < lines.length && paras.flat().join(" ").length < 1500; i++) {
    const l = lines[i];
    if (BULLET.test(l) || NOISE.test(l.trim())) break;
    if (l.trim()) paras[paras.length - 1].push(l.trim());
    else if (paras[paras.length - 1].length) paras.push([]);
  }
  const clean = (x) => x.join(" ").replace(/\s+/g, " ").replace(/\*\*|`/g, "").trim();
  const texts = paras.map(clean).filter(Boolean);
  if (!texts.length) return null;
  // A question to you wins (the last paragraph asking one); else the first sentence.
  const asked = texts.filter((x) => /\?$/.test(x)).pop();
  let text = asked ?? texts[0];
  if (!asked) {
    const re = /[.!?:](\s|$)/g;
    let m;
    while ((m = re.exec(text))) { if (m.index >= 15) { text = text.slice(0, m.index + 1); break; } }
  }
  return text.length > 140 ? `${text.slice(0, 137).trimEnd()}…` : text;
}
