// Agent status marks, shared by the sidebar, the tab bar and Go to. Same file in logo-side, logo-tabs and my-picker
// (mods cannot import across folders): change all three.
import { div } from "gpui-kit";
import { agents, shared } from "herdr";

// The "agent is working" mark. `.spin()` turns an icon at about 30 fps, and every frame redraws the whole window:
// with one agent working, Herdr sat at ~18% CPU. This steps a ring glyph natively 4 times a second instead
// (`.frames`), so the window redraws 4 times a second while something works and not at all otherwise.
const RING = ["◐", "◓", "◑", "◒"];

export function workingMark(t, size = 12) {
  return div().size(size).flex_none().flex().items_center().justify_center()
    .text_size(size).line_height(size).text_color(t.working).frames(RING, 250).child(RING[0]);
}

// Mark unread / Settle (pane menu): the person's own say over an agent's dot, in shared "agents.marks" as
// { [terminal]: { mark: "unread" | "settled", since } }. Unread shows a seen agent as done until it is looked at;
// settled shows a finished agent as seen until its state changes. logo-side drops marks that no longer apply.
export function markedStatus(a, marks = shared("agents.marks")) {
  const m = marks?.[a.address];
  if (m?.mark === "unread" && a.status === "idle") return "done";
  if (m?.mark === "settled" && a.status === "done" && a.since === m.since) return "idle";
  return a.status;
}

const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };

// A space's or tab's status with the marks of its agents applied; Herdr's own when none of them is marked.
export function groupStatus(status, inGroup) {
  const marks = shared("agents.marks");
  if (!marks || !Object.keys(marks).length) return status;
  const members = agents().filter(inGroup);
  if (!members.some((a) => marks[a.address])) return status;
  return members.map((a) => markedStatus(a, marks)).reduce((top, s) => (RANK[s] ?? 0) > (RANK[top] ?? 0) ? s : top, null);
}
