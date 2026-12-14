import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, window, checking, layout, appHome, readTextFile , writeTextFile } from "herdr";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";
import { fit } from "./fit.js";

// ClickUp: open tasks assigned to you, across your first workspace, newest first.
// Shown right under the GitHub panel (logo-tabs adds it whenever GitHub is open).
// Needs a personal API token (ClickUp > Settings > Apps > API Token) in mods/clickup-tasks/token.txt.
// Click a task to open it in the browser.

const API = "https://api.clickup.com/api/v2";
const ROWS = 8; // the panel asks for this many rows of height; the rest scroll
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
    if (checking()) return;
    this.load(cx);
    cx.timer.every(120000, (cx) => {
      if (window()?.visible === false || hidden(layout(), "p-clickup") !== false) return;
      this.load(cx);
    });
  }

  async get(token, path) {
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
    const r = await exec("/usr/bin/curl", ["-sf", "--max-time", "20", "-H", `@${header}`, `${API}${path}`], { timeout: 25000 });
    if (r.code !== 0) throw new Error(r.code === 22 ? "ClickUp refused the token" : "Couldn't reach ClickUp");
    return JSON.parse(r.stdout);
  }

  load(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        let token = "";
        try { token = (await readTextFile(`${appHome()}/mods/clickup-tasks/token.txt`)).trim(); } catch {}
        if (!token) { this.err = "token"; this.tasks = null; return; }
        if (!this.user) this.user = (await this.get(token, "/user")).user.id;
        if (!this.team) this.team = (await this.get(token, "/team")).teams?.[0]?.id;
        if (!this.team) throw new Error("No ClickUp workspace found");
        const r = await this.get(token, `/team/${this.team}/task?assignees[]=${this.user}&subtasks=true&include_closed=false&order_by=created`);
        const tasks = (r.tasks ?? []).map((k) => ({
          id: k.id, name: k.name, url: k.url, status: k.status?.status ?? "", color: k.status?.color ?? "#888888",
          due: k.due_date ? Number(k.due_date) : null, list: k.list?.name ?? "", created: Number(k.date_created ?? 0),
        }));
        tasks.sort((a, b) => b.created - a.created); // newest first
        this.tasks = tasks;
        this.err = null;
      } catch (e) {
        this.err = String(e?.message ?? e);
      } finally {
        this.loading = false;
        cx.notify();
      }
    });
  }

  row(t, k) {
    const d = due(k.due);
    return h_flex().id(`cu-${k.id}`).h(26).px(6).gap(8).items_center().rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover)).tooltip(`${k.list} · ${k.status}`)
      .on_click(() => exec("/usr/bin/open", [k.url]))
      .child(div().size(7).rounded(4).flex_none().bg(k.color))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(k.name))
      .when(Boolean(d), (el) => el.child(div().flex_none().text_size(10.5).text_color(d.late ? t.blocked ?? "#ff6767" : t.dim).child(d.text)));
  }

  body() {
    const t = theme();
    if (isCollapsed("clickup")) return collapsedPanel(this, "clickup", "ClickUp", t);
    const header = h_flex().h(32).flex_none().px(2).gap(6).items_center()
      .child(panelTitle("clickup", "ClickUp", t))
      .when(Boolean(this.tasks?.length), (el) => el.child(div().text_size(11).text_color(t.dim).child(String(this.tasks.length))))
      .child(div().flex_1())
      .child(h_flex().id("cu-refresh").size(22).items_center().justify_center().rounded(6).cursor_pointer()
        .hover((s) => s.bg(t.hover)).tooltip("Refresh")
        .on_click((_e, cx) => this.load(cx))
        .child(svg(this.loading ? "mods/github/spinner.svg" : "mods/github/refresh.svg").size(12).text_color(t.dim)
          .when(this.loading, (el) => el.spin(900))));

    let content;
    const note = (text) => div().px(6).text_size(11.5).text_color(t.dim).child(text);
    if (this.err === "token") content = note("Add your ClickUp API token to mods/clickup-tasks/token.txt (ClickUp › Settings › Apps).");
    else if (this.err) content = note(this.err);
    else if (!this.tasks) content = note("Loading…");
    else if (!this.tasks.length) content = note("Nothing assigned to you.");
    else content = v_flex().gap(1)
      .children(this.tasks.map((k) => this.row(t, k)));

    return v_flex().relative().size_full().px(12).pb(10)
      .child(header)
      .child(v_flex().id("cu-scroll").flex_1().min_h(0).pt(2).overflow_y_scrollbar().child(fit("clickup", 46, content, 46 + ROWS * 27)))
      .child(panelGrip(this, "clickup", t));
  }

  render(cx) {
    return panelFade(this, "clickup", this.body(), cx);
  }
}
