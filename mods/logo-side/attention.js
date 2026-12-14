// Attention: the commands that answer "who needs me" and tidy what is finished. Answered by the spaces copy of
// logo-side (main.js): logo-side.needs-you (⌘J, and ⌃⌥A from any app), logo-side.mark-unread-<t> and
// logo-side.settle-<t>, logo-side.unmark-<t> (pane menu), logo-side.clean-up (palette, sidebar menu), which confirms before
// logo-side.clean-up-now ends anything. Ideas from kanso (Cmd+J), Herdr T3 and powertools (Mark unread, Settle,
// Clean up).
import { agents, notify, openOverlay, run, setShared, shared } from "herdr";
import { markedStatus } from "./working.js";

const MARKS = "agents.marks";
const CLEAN = "agents.clean-up"; // the terminals the open confirm lists, so it ends only what it showed
const SETTLED_FOR = 30 * 60e3;   // an agent seen and quiet this long counts as finished

// Blocked first (the one waiting longest), then finished ones (the newest), never the agent already in front.
export function needsYou() {
  const marks = shared(MARKS);
  const list = agents().filter((a) => !a.focused).map((a) => ({ ...a, status: markedStatus(a, marks) }));
  const pick = list.filter((a) => a.status === "blocked").sort((a, b) => (a.since ?? 0) - (b.since ?? 0))[0]
    ?? list.filter((a) => a.status === "done").sort((a, b) => (b.since ?? 0) - (a.since ?? 0))[0];
  if (pick) run("agent.focus", { terminal: pick.address });
  else notify({ title: "Nobody needs you", body: "No agent is waiting or newly finished.", level: "info", timeout: 2500 });
}

function setMark(terminal, value) {
  const marks = { ...(shared(MARKS) ?? {}) };
  if (value) marks[terminal] = value; else delete marks[terminal];
  setShared(MARKS, marks);
}

export function markUnread(terminal) {
  setMark(terminal, { mark: "unread" });
}

export function unmark(terminal) {
  setMark(terminal, null);
}

export function settle(terminal) {
  const a = agents().find((x) => x.address === terminal);
  if (a) setMark(terminal, { mark: "settled", since: a.since });
}

// Drops marks that no longer apply: unread once the agent is looked at, settled once its state moves on, and any
// whose agent is gone. Cheap: returns at once when nothing is marked.
export function pruneMarks() {
  const marks = shared(MARKS);
  if (!marks || !Object.keys(marks).length) return;
  const now = new Map(agents().map((a) => [a.address, a]));
  const kept = Object.fromEntries(Object.entries(marks).filter(([t, m]) => {
    const a = now.get(t);
    if (!a) return false;
    return m.mark === "unread" ? !a.focused : a.status === "done" && a.since === m.since;
  }));
  if (Object.keys(kept).length !== Object.keys(marks).length) setShared(MARKS, kept);
}

// Finished agents: seen, quiet for half an hour, not pinned, not in front, not marked unread.
function finished() {
  const marks = shared(MARKS) ?? {};
  const now = Date.now();
  return agents().filter((a) => a.status === "idle" && !a.pinned && !a.focused && marks[a.address]?.mark !== "unread"
    && a.since && now - a.since > SETTLED_FOR);
}

export function cleanUp() {
  const list = finished();
  if (!list.length) { notify({ title: "Nothing to clean up", body: "No agent has been finished and quiet for 30 minutes.", level: "info", timeout: 3000 }); return; }
  setShared(CLEAN, list.map((a) => a.address));
  // Titles can be a whole prompt: a short name each, at most three, so the dialog keeps its buttons in view.
  const short = (s) => (s.length > 32 ? `${s.slice(0, 31).trimEnd()}…` : s);
  const names = list.map((a) => short(`${a.space_name} › ${a.pane_name || a.title || a.address}`));
  const shown = names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : "");
  openOverlay({ mod: "my-confirm", kind: "dialog", frame: "none", width: 460, height: 220, props: {
    title: `End ${list.length} finished agent${list.length === 1 ? "" : "s"}?`,
    detail: `${shown}. Their terminals close; pinned agents and anything working, waiting or unread stay.`,
    confirm: "Clean up", command: { name: "logo-side.clean-up-now" } } });
}

export function cleanUpNow() {
  const listed = new Set(shared(CLEAN) ?? []);
  setShared(CLEAN, null);
  // Only what the dialog showed, and only if it is still finished.
  for (const a of finished()) if (listed.has(a.address)) run("terminal.kill", { terminal: a.address });
}
