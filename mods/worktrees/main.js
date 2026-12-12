import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, run, props, closeOverlay, theme, checking, appHome, home, spaces, terminals, panes } from "herdr";
import { Entrance, fadeIn } from "./motion.js";

// Worktrees: every extra checkout of your repos (yours and the agents'), with what state it's in:
// merged (its PR merged, or main already has it), open PR, no PR, uncommitted changes, or missing.
// Open one as a space; remove it (only when it has no uncommitted changes, and its branch only when merged);
// or clear every merged, clean one at once. Uses tools/worktrees.py; nothing is ever forced.

const TOOL = "tools/worktrees.py";
const FILTERS = [["all", "All"], ["merged", "Merged"], ["open", "Open PR"], ["none", "No PR"], ["changes", "Changes"], ["inuse", "In use"]];
const ago = (s) => {
  if (!s) return "";
  const d = (Date.now() / 1000 - s) / 86400;
  return d < 1 ? "today" : d < 2 ? "yesterday" : d < 30 ? `${Math.floor(d)}d` : `${Math.floor(d / 30)}mo`;
};

export default class Worktrees extends View {
  init(_props, cx) {
    this.fade = new Entrance(cx);
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.items = null;
    this.filter = "all";
    this.confirm = null;
    this.busy = {};
    this.note = null;
    if (checking()) return;
    this.load(cx);
  }

  load(cx) {
    this.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await exec("/usr/bin/python3", [`${appHome()}/${TOOL}`, "list"], { timeout: 120000 });
        this.items = JSON.parse(r.stdout).worktrees;
      } catch (e) { this.note = String(e?.message ?? e).split("\n")[0]; this.items ??= []; }
      this.loading = false;
      cx.notify();
    });
  }

  // A terminal (an agent, a shell, a dev server) working inside it: never offered for removal.
  inUse(w) {
    const inside = (d) => d && (d === w.path || d.startsWith(`${w.path}/`));
    return Boolean(w.in_use) || terminals().some((x) => x.state === "live" && inside(x.cwd)) || panes().some((p) => inside(p.cwd));
  }

  kind(w) {
    if (w.missing) return "missing";
    if (this.inUse(w)) return "inuse";
    if (w.dirty > 0) return "changes";
    if (w.merged) return "merged";
    if (w.pr?.state === "open") return "open";
    return "none";
  }

  shown() {
    const all = this.items ?? [];
    if (this.filter === "all") return all;
    return all.filter((w) => this.kind(w) === this.filter);
  }

  ask(cx, key) {
    if (this.confirm === key) return true;
    this.confirm = key;
    cx.notify();
    cx.timer.after(3000, (cx) => { if (this.confirm === key) { this.confirm = null; cx.notify(); } });
    return false;
  }

  remove(cx, list) {
    for (const w of list) this.busy[w.path] = true;
    this.confirm = null;
    cx.notify();
    cx.spawn(async (cx) => {
      let done = 0, kept = 0;
      for (const w of list) {
        const args = w.missing ? null : [`${appHome()}/${TOOL}`, "remove", w.path, ...(w.merged ? ["--branch"] : [])];
        const r = w.missing
          ? await exec("/usr/bin/git", ["-C", w.repo, "worktree", "prune"], { timeout: 20000 })
          : await exec("/usr/bin/python3", args, { timeout: 60000 });
        if (r.code === 0) { done++; this.items = this.items.filter((x) => x.path !== w.path); }
        else { kept++; this.note = (r.stderr || r.stdout || "").trim().split("\n").pop(); }
        delete this.busy[w.path];
        cx.notify();
      }
      this.note = kept ? `Removed ${done}, kept ${kept}: ${this.note}` : `Removed ${done}`;
      cx.notify();
    });
  }

  openSpace(w) {
    closeOverlay(props().overlay);
    const s = spaces().find((x) => x.folder === w.path);
    if (s) run("space.select", { id: s.id });
    else run("space.new", { folder: w.path, name: `${w.repo_name} ${w.path.split("/").pop()}` });
  }

  badge(t, w) {
    const k = this.kind(w);
    const [text, color] = {
      inuse: ["in use", t.working], merged: ["merged", t.ansi5], changes: [`${w.dirty} change${w.dirty === 1 ? "" : "s"}`, t.ansi3],
      open: [`PR #${w.pr?.number}`, t.accent], none: ["no PR", t.dim], missing: ["missing", t.blocked],
    }[k];
    return div().flex_none().px(7).py(1).rounded(8).bg(t.raised).text_size(10.5).text_color(color).child(text);
  }

  button(t, id, text, action, opts = {}) {
    return h_flex().id(id).h(24).px(9).items_center().rounded(7).cursor_pointer().flex_none()
      .bg(opts.danger ? t.blocked : opts.primary ? t.solid : t.raised).hover((s) => s.opacity(0.85))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(div().text_size(11.5).font_medium().text_color(opts.danger ? t.background : opts.primary ? t.solid_foreground : t.foreground).child(text));
  }

  row(t, w, i) {
    const key = `rm-${w.path}`;
    const busy = this.busy[w.path];
    const canRemove = !["changes", "inuse"].includes(this.kind(w));
    return h_flex().id(`wt-${i}`).h(40).px(8).gap(10).items_center().rounded(8).hover((s) => s.bg(t.hover))
      .on_hover((h, cx) => { this.hot = h ? w.path : this.hot === w.path ? null : this.hot; cx.notify(); })
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().text_size(12.5).text_color(t.foreground).child(w.path.split("/").pop()))
        .child(div().truncate().text_size(11).text_color(t.dim).child(w.branch ?? (w.detached ? "detached" : ""))))
      .child(this.badge(t, w))
      .child(div().w(62).flex_none().text_right().text_size(11).text_color(t.dim).child(ago(w.age)))
      .child(h_flex().w(150).flex_none().gap(6).justify_end()
        .when(busy, (el) => el.child(div().text_size(11).text_color(t.dim).child("removing…")))
        .when(!busy && this.hot === w.path, (el) => el
          .when(!w.missing, (r) => r.child(this.button(t, `op-${i}`, "Open", () => this.openSpace(w))))
          .when(canRemove, (r) => r.child(this.confirm === key
            ? this.button(t, `ok-${i}`, w.merged ? "Remove + branch?" : "Remove?", (cx) => this.remove(cx, [w]), { danger: true })
            : this.button(t, `rm-${i}`, w.missing ? "Prune" : "Remove", (cx) => this.ask(cx, key) && this.remove(cx, [w]))))));
  }

  render(_cx) {
    const t = theme();
    const all = this.items ?? [];
    const list = this.shown();
    const cleanMerged = all.filter((w) => this.kind(w) === "merged" || this.kind(w) === "missing");
    const groups = {};
    for (const w of list) (groups[w.repo_name] ??= []).push(w);
    let i = 0;
    return fadeIn(v_flex().id("worktrees").track_focus(this.focus).size_full().p(16).gap(12)
      .on_key_down((e, cx) => { if (e.keystroke === "escape") { closeOverlay(props().overlay); cx.stop_propagation(); } })
      .child(h_flex().gap(10).items_center()
        .child(div().text_size(15).font_semibold().text_color(t.foreground).child("Worktrees"))
        .child(div().text_size(12).text_color(t.dim).child(this.items ? `${all.length} · ${all.filter((w) => w.merged).length} merged` : "Looking…"))
        .child(div().flex_1())
        .when(cleanMerged.length > 0, (el) => el.child(this.confirm === "all"
          ? this.button(t, "all-ok", `Remove ${cleanMerged.length} merged?`, (cx) => this.remove(cx, cleanMerged), { danger: true })
          : this.button(t, "all", `Clean up ${cleanMerged.length} merged`, (cx) => this.ask(cx, "all"), { primary: true })))
        .child(this.button(t, "reload", this.loading ? "…" : "Refresh", (cx) => this.load(cx))))
      .child(h_flex().gap(6)
        .children(FILTERS.map(([id, label]) => {
          const n = id === "all" ? all.length : all.filter((w) => this.kind(w) === id).length;
          const on = this.filter === id;
          return h_flex().id(`f-${id}`).h(24).px(10).gap(5).items_center().rounded(12).cursor_pointer()
            .bg(on ? t.selected : t.raised).hover((s) => s.bg(t.hover))
            .on_click((_e, cx) => { this.filter = id; cx.notify(); })
            .child(div().text_size(11.5).text_color(on ? t.foreground : t.muted).child(label))
            .child(div().text_size(11).text_color(t.dim).child(String(n)));
        })))
      .child(v_flex().id("wt-list").flex_1().min_h(0).gap(10).overflow_y_scrollbar()
        .when(this.items !== null && !list.length, (el) => el.child(div().px(8).text_size(12.5).text_color(t.dim).child("Nothing here")))
        .when(this.items === null, (el) => el.child(div().px(8).text_size(12.5).text_color(t.dim).child("Checking every repo and its pull requests (about 20 seconds)…")))
        .children(Object.keys(groups).sort().map((name) => v_flex().gap(1)
          .child(div().px(8).h(20).text_size(11.5).text_color(t.dim).child(`${name} · ${groups[name].length}`))
          .children(groups[name].map((w) => this.row(t, w, i++))))))
      .child(div().text_size(11).text_color(t.dim).child(this.note ?? "Remove only works on worktrees without uncommitted changes; a branch is deleted only when merged.")), this.fade);
  }
}
