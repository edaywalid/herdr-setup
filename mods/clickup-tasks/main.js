import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, window, checking, layout, appHome, readTextFile , writeTextFile } from "herdr";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";
import { fit } from "./fit.js";

// ClickUp: the tasks of the list you pick (e.g. Backend new), grouped by status in that list's own order and
// colors (backlog, in progress, in review, ...), or "My tasks" across the workspace. "Mine" shows only tasks
// assigned to you. Click a task's status dot to move it to another status; click its name to open it.
// Needs a personal API token (ClickUp > Settings > Apps > API Token) in mods/clickup-tasks/token.txt.

const API = "https://api.clickup.com/api/v2";
const ROWS = 40; // the panel asks for up to this many rows of height; the rest scroll
const hidden = (node, id) => node?.id === id ? Boolean(node.hidden)
  : (node?.children ?? []).reduce((found, c) => found ?? hidden(c, id), undefined);

const due = (ms) => {
  if (!ms) return null;
  const d = new Date(Number(ms));
  const days = Math.round((new Date(d.toDateString()) - new Date(new Date().toDateString())) / 86400000);
  if (days === 0) return { text: "today", late: false };
  if (days === 1) return { text: "tomorrow", late: false };
  if (days < 0) return { text: `${-days}d late`, late: true };
  if (days < 7) return { text: d.toLocaleDateString("en", { weekday: "short" }), late: false };
  return { text: d.toLocaleDateString("en", { month: "short", day: "numeric" }), late: false };
};

export default class ClickUpTasks extends View {
  init(_props, cx) {
    this.tasks = null;
    this.err = null;
    this.loading = false;
    this.hover = null;
    this.menu = null;
    this.folded = {};
    try {
      this.list = JSON.parse(localStorage.getItem("list") ?? "null");
      this.mine = localStorage.getItem("mine") === "1";
      this.folded = JSON.parse(localStorage.getItem("folded") ?? "{}");
    } catch {}
    if (checking()) return;
    this.load(cx);
    // ClickUp has no push to a desktop app without a public webhook URL, so the panel polls: every 30 s
    // while it is open and the window shows, and at once when the panel opens or the window comes back.
    // One refresh is 2 requests (the list, its tasks), far below ClickUp's 100 a minute.
    this.loadedAt = Date.now();
    let wasShown = true;
    cx.timer.every(5000, (cx) => {
      const shown = window()?.visible !== false && window()?.active !== false && hidden(layout(), "p-clickup") === false;
      const back = shown && !wasShown;
      wasShown = shown;
      if (!shown || this.moving > 0 || this.menu) return;
      if (back || Date.now() - this.loadedAt >= 30000) this.load(cx, true);
    });
  }

  async get(token, path, method = []) {
    // The token goes to curl through a file (-H @file), never on its command line, where any program
    // listing processes could read it.
    const header = `${appHome()}/mods/clickup-tasks/.auth-header`;
    const line = `Authorization: ${token}\n`;
    if (this.headerFor !== token) {
      let old = null;
      try { old = await readTextFile(header); } catch {}
      if (old !== line) await writeTextFile(header, line, old);
      await exec("/bin/chmod", ["600", header]);
      this.headerFor = token;
    }
    const r = await exec("/usr/bin/curl", ["-sf", "--max-time", "20", "-H", `@${header}`, ...method, `${API}${path}`], { timeout: 25000 });
    if (r.code !== 0) throw new Error(r.code === 22 ? "ClickUp refused the request" : "Couldn't reach ClickUp");
    return JSON.parse(r.stdout || "{}");
  }

  async put(token, path, body) {
    return this.get(token, path, ["-X", "PUT", "-H", "Content-Type: application/json", "-d", JSON.stringify(body)]);
  }

  async token() {
    try { return ((await readTextFile(`${appHome()}/mods/clickup-tasks/token.txt`)) ?? "").trim(); } catch { return ""; }
  }

  // Every list you can see, as "Space › Folder › List", for the picker.
  loadLists(cx) {
    if (this.lists || this.listsLoading) return;
    this.listsLoading = true;
    cx.spawn(async (cx) => {
      try {
        const token = await this.token();
        const lists = [];
        const spaces = (await this.get(token, `/team/${this.team}/space?archived=false`)).spaces ?? [];
        for (const sp of spaces) {
          for (const f of (await this.get(token, `/space/${sp.id}/folder?archived=false`)).folders ?? []) {
            for (const l of f.lists ?? []) lists.push({ id: l.id, name: l.name, path: `${sp.name} › ${f.name}`, count: l.task_count });
          }
          for (const l of (await this.get(token, `/space/${sp.id}/list?archived=false`)).lists ?? []) {
            lists.push({ id: l.id, name: l.name, path: sp.name, count: l.task_count });
          }
        }
        this.lists = lists;
      } catch (e) { this.err = String(e?.message ?? e); }
      this.listsLoading = false;
      cx.notify();
    });
  }

  // quiet: a background refresh, without the spinner.
  load(cx, quiet = false) {
    if (this.loading) return;
    this.loading = true;
    this.spinning = !quiet;
    this.loadedAt = Date.now();
    const moves = this.moves ?? 0;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const token = await this.token();
        if (!token) { this.err = "token"; this.tasks = null; return; }
        if (!this.user) this.user = (await this.get(token, "/user")).user.id;
        if (!this.team) this.team = (await this.get(token, "/team")).teams?.[0]?.id;
        if (!this.team) throw new Error("No ClickUp workspace found");
        const mine = this.mine || !this.list ? `&assignees[]=${this.user}` : "";
        let raw = [];
        if (this.list) {
          const info = await this.get(token, `/list/${this.list.id}`);
          this.statuses = (info.statuses ?? []).sort((a, b) => a.orderindex - b.orderindex)
            .map((st) => ({ name: st.status, color: st.color, type: st.type }));
          for (let page = 0; page < 5; page++) {
            const r = await this.get(token, `/list/${this.list.id}/task?archived=false&subtasks=true&include_closed=true&page=${page}${mine}`);
            raw.push(...(r.tasks ?? []));
            if (r.last_page !== false || (r.tasks ?? []).length < 100) break;
          }
        } else {
          raw = (await this.get(token, `/team/${this.team}/task?subtasks=true&include_closed=false&order_by=created${mine}`)).tasks ?? [];
          const seen = new Map();
          for (const k of raw) if (k.status && !seen.has(k.status.status)) seen.set(k.status.status, { name: k.status.status, color: k.status.color, type: k.status.type, order: k.status.orderindex });
          this.statuses = [...seen.values()].sort((a, b) => a.order - b.order);
        }
        // A status moved while this was on its way: its answer may predate the move, keep what we show.
        if ((this.moves ?? 0) !== moves || this.moving > 0) return;
        this.tasks = raw.map((k) => ({
          id: k.id, name: k.name, url: k.url, status: k.status?.status ?? "", color: k.status?.color ?? "#888888",
          due: k.due_date ? Number(k.due_date) : null, list: k.list?.name ?? "", created: Number(k.date_created ?? 0),
          who: (k.assignees ?? []).map((a) => a.initials || a.username).filter(Boolean).join(", "),
        })).sort((a, b) => b.created - a.created);
        this.err = null;
      } catch (e) {
        this.err = String(e?.message ?? e);
      } finally {
        this.loading = false;
        this.spinning = false;
        cx.notify();
      }
    });
  }

  // Moves a task to another status right away (the list redraws), then tells ClickUp; undone if ClickUp refuses.
  setStatus(cx, k, st) {
    const before = { status: k.status, color: k.color };
    k.status = st.name; k.color = st.color;
    this.menu = null;
    this.note = `Moving to ${st.name}…`;
    this.moving = (this.moving ?? 0) + 1;
    this.moves = (this.moves ?? 0) + 1; // a refresh now could bring the old status back
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        await this.put(await this.token(), `/task/${k.id}`, { status: st.name });
        this.note = `Moved to ${st.name}`;
      } catch (e) {
        Object.assign(k, before);
        this.note = `Couldn't move it: ${String(e?.message ?? e)}`;
      } finally {
        this.moving--;
      }
      cx.notify();
      cx.timer.after(2500, (cx) => { this.note = null; cx.notify(); });
    });
  }

  row(t, k) {
    const d = due(k.due);
    const open = this.menu === k.id;
    return v_flex()
      .child(h_flex().id(`cu-${k.id}`).h(26).px(6).gap(8).items_center().rounded(6).cursor_pointer()
        .hover((s) => s.bg(t.hover)).tooltip(`${k.list} · ${k.status}${k.who ? ` · ${k.who}` : ""}`)
        .on_click(() => exec("/usr/bin/open", [k.url]))
        .child(h_flex().id(`cu-st-${k.id}`).size(16).flex_none().items_center().justify_center().rounded(8)
          .hover((s) => s.bg(t.raised)).tooltip(`${k.status}: click to change`)
          .on_click((_e, cx) => { cx.stop_propagation(); this.menu = open ? null : k.id; cx.notify(); })
          .child(div().size(8).rounded(4).bg(k.color)))
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(k.name))
        .when(Boolean(k.who) && !this.mine && Boolean(this.list), (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(k.who)))
        .when(Boolean(d), (el) => el.child(div().flex_none().text_size(10.5).text_color(d.late ? t.blocked ?? "#ff6767" : t.dim).child(d.text))))
      .when(open, (el) => el.child(h_flex().id(`cu-menu-${k.id}`).flex_wrap().gap(4).pl(28).pr(6).pb(6)
        .children((this.statuses ?? []).map((st) => h_flex().id(`cu-to-${k.id}-${st.name}`).h(20).px(7).gap(5).items_center().rounded(10)
          .cursor_pointer().bg(st.name === k.status ? t.selected : t.raised).hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => { cx.stop_propagation(); if (st.name !== k.status) this.setStatus(cx, k, st); })
          .child(div().size(6).rounded(3).bg(st.color))
          .child(div().text_size(10.5).text_color(t.foreground).child(st.name))))));
  }

  // The list picker: My tasks, then every list by space and folder.
  picker(t) {
    const pick = (cx, l) => {
      this.list = l; this.picking = false; this.tasks = null; this.statuses = null;
      try { localStorage.setItem("list", JSON.stringify(l)); } catch {}
      this.load(cx);
    };
    const item = (id, label, sub, on, click) => h_flex().id(id).h(26).px(6).gap(8).items_center().rounded(6).cursor_pointer()
      .bg(on ? t.selected : "#00000000").hover((s) => s.bg(t.hover)).on_click((_e, cx) => click(cx))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(label))
      .when(Boolean(sub), (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(sub)));
    return v_flex().gap(1).pb(6)
      .child(item("cu-pick-mine", "My tasks", "all lists", !this.list, (cx) => pick(cx, null)))
      .when(!this.lists, (el) => el.child(div().px(6).text_size(11.5).text_color(t.dim).child("Loading lists…")))
      .children((this.lists ?? []).map((l) => item(`cu-pick-${l.id}`, l.name, `${l.path}${l.count != null ? ` · ${l.count}` : ""}`,
        this.list?.id === l.id, (cx) => pick(cx, { id: l.id, name: l.name }))));
  }

  body() {
    const t = theme();
    if (isCollapsed("clickup")) return collapsedPanel(this, "clickup", "ClickUp", t);
    const header = h_flex().h(32).flex_none().px(2).gap(6).items_center()
      .child(panelTitle("clickup", "ClickUp", t))
      .child(h_flex().id("cu-list").h(20).px(7).gap(4).items_center().rounded(10).cursor_pointer().min_w(0)
        .bg(this.picking ? t.selected : t.raised).hover((s) => s.bg(t.hover)).tooltip("Pick a ClickUp list")
        .on_click((_e, cx) => { this.picking = !this.picking; if (this.picking) this.loadLists(cx); cx.notify(); })
        .child(div().truncate().max_w(140).text_size(11).text_color(t.foreground).child(this.list?.name ?? "My tasks"))
        .child(div().text_size(9).text_color(t.dim).child("▾")))
      .when(Boolean(this.list), (el) => el.child(h_flex().id("cu-mine").h(20).px(7).items_center().rounded(10).cursor_pointer()
        .bg(this.mine ? t.selected : "#00000000").hover((s) => s.bg(t.hover)).tooltip(this.mine ? "Only yours. Click for everyone's." : "Everyone's. Click for only yours.")
        .on_click((_e, cx) => { this.mine = !this.mine; try { localStorage.setItem("mine", this.mine ? "1" : "0"); } catch {} this.load(cx); })
        .child(div().text_size(11).text_color(this.mine ? t.foreground : t.dim).child("Mine"))))
      .when(Boolean(this.tasks?.length), (el) => el.child(div().text_size(11).text_color(t.dim).child(String(this.tasks.length))))
      .child(div().flex_1())
      .child(h_flex().id("cu-refresh").size(22).items_center().justify_center().rounded(6).cursor_pointer()
        .hover((s) => s.bg(t.hover)).tooltip("Refresh")
        .on_click((_e, cx) => this.load(cx))
        .child(svg(this.spinning ? "mods/github/spinner.svg" : "mods/github/refresh.svg").size(12).text_color(t.dim)
          .when(this.spinning, (el) => el.spin(900))));

    let content;
    const note = (text) => div().px(6).text_size(11.5).text_color(t.dim).child(text);
    if (this.err === "token") content = note("Add your ClickUp API token to mods/clickup-tasks/token.txt (ClickUp › Settings › Apps).");
    else if (this.err) content = note(this.err);
    else if (!this.tasks) content = note("Loading…");
    else if (!this.tasks.length) content = note("Nothing assigned to you.");
    else {
      // Grouped by status, in the list's order; done and closed groups start folded.
      const groups = (this.statuses ?? []).map((st) => ({ ...st, tasks: this.tasks.filter((k) => k.status === st.name) }))
        .filter((g) => g.tasks.length);
      const other = this.tasks.filter((k) => !(this.statuses ?? []).some((st) => st.name === k.status));
      if (other.length) groups.push({ name: "other", color: "#888888", tasks: other });
      content = v_flex().gap(8).children(groups.map((g) => {
        const fold = this.folded[g.name] ?? (g.type === "closed" || g.type === "done");
        return v_flex().gap(1)
          .child(h_flex().id(`cu-g-${g.name}`).h(22).px(4).gap(6).items_center().rounded(6).cursor_pointer()
            .hover((s) => s.bg(t.hover))
            .on_click((_e, cx) => { this.folded[g.name] = !fold; try { localStorage.setItem("folded", JSON.stringify(this.folded)); } catch {} cx.notify(); })
            .child(div().text_size(9).text_color(t.dim).child(fold ? "▸" : "▾"))
            .child(div().px(6).py(1).rounded(4).bg(g.color).text_size(10).font_semibold().text_color("#ffffff").child(g.name.toUpperCase()))
            .child(div().text_size(11).text_color(t.dim).child(String(g.tasks.length))))
          .when(!fold, (el) => el.children(g.tasks.map((k) => this.row(t, k))));
      }));
    }
    if (this.picking) content = this.picker(t);

    return v_flex().relative().size_full().px(12).pb(10)
      .child(header)
      .when(Boolean(this.note), (el) => el.child(div().px(4).pb(4).text_size(11).text_color(t.accent).child(this.note)))
      .child(v_flex().id("cu-scroll").flex_1().min_h(0).pt(2).overflow_y_scrollbar().child(fit("clickup", 46, content, 46 + ROWS * 27)))
      .child(panelGrip(this, "clickup", t));
  }

  render(cx) {
    return panelFade(this, "clickup", this.body(), cx);
  }
}
