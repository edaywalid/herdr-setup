// The gist of what an agent last said, from its screen (`hc read`): its last message (Claude marks them
// with ⏺/●, Codex and others with •), not a tool call ("⏺ Bash(…)") or a status line, cut to its first
// sentence. Null when nothing readable is there.
const BULLET = /^\s{0,2}[⏺●•✦]\s+/;
const TOOL = /^[A-Z][\w-]*\(|^(Read|Write|Edit|Update|Bash|Search|Grep|Glob|Task|Fetch|Called|Ran|List)\b/;
const NOISE = /^(✻|✶|✳|·|\*)\s|tokens\)|esc to interrupt|shift\+tab|\/restart to apply|uncached ·|^─{3,}|^[>❯]\s*$/;

// No message start in view (a long answer scrolled past it): its last paragraph above the status line.
function lastParagraph(lines) {
  const out = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim();
    if (!l || NOISE.test(l) || /^[─━╭╰│]/.test(l) || /new task\?|auto mode|⏵/.test(l)) { if (out.length) break; continue; }
    out.unshift(l);
  }
  const text = out.join(" ").replace(/\s+/g, " ").replace(/\*\*|`/g, "").trim();
  if (text.length < 8) return null;
  return text.length > 140 ? `${text.slice(0, 137).trimEnd()}…` : text;
}

export function summarize(screen) {
  const lines = (screen ?? "").replace(/\r/g, "").split("\n");
  let start = -1;
  // A step (Claude: "● Run tests · 4s" with "⎿ …" under it) isn't a message.
  const step = (i) => / · \d+(\.\d+)?[smh]\b/.test(lines[i]) || /^\s*⎿/.test(lines[i + 1] ?? "");
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    if (BULLET.test(l) && !TOOL.test(l.replace(BULLET, "")) && !step(i)) { start = i; break; }
  }
  if (start < 0) return lastParagraph(lines);
  // The whole message, as paragraphs: until the next bullet, a status line or the input box.
  const paras = [[lines[start].replace(BULLET, "").trim()]];
  for (let i = start + 1; i < lines.length && paras.flat().join(" ").length < 1500; i++) {
    const l = lines[i];
    if (BULLET.test(l) || NOISE.test(l.trim()) || /^\s*⎿/.test(l)) break;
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

// The choices an agent is offering right now (Claude's "❯ 1. Yes / 2. Yes, and don't ask again / 3. No",
// Codex's "› 1. Yes, proceed", ...), from the bottom of its screen: [{ key: "1", label: "Yes" }, ...].
// Empty when it isn't asking. Pressing the number picks one.
export function choices(screen) {
  const lines = (screen ?? "").replace(/\r/g, "").split("\n").slice(-25);
  let found = [], cursor = false;
  for (const l of lines) {
    const m = l.match(/^\s*[│|]?\s*([❯›>]\s*)?(\d)[.)]\s+(.+?)\s*[│|]?\s*$/);
    if (m) {
      if (found.length && Number(m[2]) !== Number(found[found.length - 1].key) + 1) { found = []; cursor = false; }
      found.push({ key: m[2], label: m[3].replace(/\s*\(esc\)\s*$/, "").trim() });
      if (m[1]) cursor = true;
    } else if (found.length && l.trim() && !/^\s*[│|]?\s*$/.test(l)) {
      if (found.length >= 2 && cursor) break;
      found = []; cursor = false;
    }
  }
  // A real prompt has its selection cursor (❯ / ›) on one option; a numbered list in a message doesn't.
  return found.length >= 2 && found[0].key === "1" && cursor ? found : [];
}
