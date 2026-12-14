// Review notes: comment on lines of a diff, then send them all to the agent working in that project.
// Ideas from herdr-reviewr and herdr-annotate. Click a line number in a Git diff (files-grip › Changes) to write
// a note (my-prompt); notes show under their line; "Send notes" pastes them to the agent as one message
// ("path:line: note", with the line's code) and brings it forward. Notes live in shared "review.notes" by repo
// root, so every viewer tab of that repo shows the same ones, and they survive closing the diff.
import { agents, exec, home, notify, openOverlay, panes, run, setShared, shared, spaces } from "herdr";

const NOTES = "review.notes";
const PENDING = "review.pending"; // the line a note is being written for; taken by the first viewer copy
const TEXT = "review.text";       // my-prompt writes the note here before it runs viewer.note

const all = () => shared(NOTES) ?? {};
export const notesOf = (root) => all()[root] ?? [];
export const noteAt = (root, file, side, line) => notesOf(root).find((n) => n.file === file && n.side === side && n.line === line) ?? null;

function save(root, list) {
  const next = { ...all() };
  if (list.length) next[root] = list; else delete next[root];
  setShared(NOTES, next);
}

// Opens the prompt for a line; `code` is the line's text, sent along so the agent sees what was meant.
export function askNote(root, file, side, line, code) {
  const old = noteAt(root, file, side, line);
  setShared(PENDING, { root, file, side, line, code: (code ?? "").trim().slice(0, 160) });
  openOverlay({ mod: "my-prompt", kind: "dialog", frame: "none", width: 460, height: 150, props: {
    title: `Note on ${file.split("/").pop()}:${line}`, value: old?.text ?? "", hint: "What should the agent change here?",
    label: "Save", result: TEXT, command: { name: "viewer.note" } } });
}

// viewer.note: every viewer copy hears it; the first takes the pending line, the rest find nothing.
export function takeNote() {
  const p = shared(PENDING), text = (shared(TEXT) ?? "").trim();
  if (!p) return;
  setShared(PENDING, null);
  setShared(TEXT, null);
  const rest = notesOf(p.root).filter((n) => !(n.file === p.file && n.side === p.side && n.line === p.line));
  save(p.root, text ? [...rest, { file: p.file, side: p.side, line: p.line, code: p.code, text }] : rest);
}

export function removeNote(root, note) {
  save(root, notesOf(root).filter((n) => n !== note && !(n.file === note.file && n.side === note.side && n.line === note.line)));
}

// The agent to send to: one whose folder is inside the repo, else one in the space in front; the most recent first.
function agentFor(root) {
  const where = new Map(panes().map((p) => [p.terminal, p.cwd ?? ""]));
  const recent = (list) => list.sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0))[0] ?? null;
  const inRepo = agents().filter((a) => { const cwd = where.get(a.address) ?? ""; return cwd === root || cwd.startsWith(`${root}/`); });
  const space = spaces().find((s) => s.active)?.id;
  return recent(inRepo) ?? recent(agents().filter((a) => a.space === space));
}

export async function sendNotes(root) {
  const notes = notesOf(root);
  if (!notes.length) return;
  const agent = agentFor(root);
  if (!agent) { notify({ title: "No agent to send to", body: "Start an agent in this project, then send the notes again.", level: "warning", timeout: 4000 }); return; }
  const lines = [...notes].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line).map((n) =>
    `- ${n.file}:${n.line}${n.side === "old" ? " (removed line)" : ""}${n.code ? ` \`${n.code}\`` : ""}: ${n.text}`);
  const text = `Review notes on your changes, please address each:\n${lines.join("\n")}`;
  const r = await exec(`${home()}/.local/bin/hc`, ["send", agent.address, text], { timeout: 10000 }).catch((e) => ({ code: 1, stderr: String(e) }));
  if (r.code !== 0) { notify({ title: "Notes not sent", body: (r.stderr || "hc send failed").trim().slice(0, 200), level: "error", timeout: 6000 }); return; }
  save(root, []);
  run("agent.focus", { terminal: agent.address });
}
