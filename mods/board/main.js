import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { agents, exec, run, props, closeOverlay, theme, checking, readTextFile, appHome, home } from "herdr";
import { Entrance, fadeIn } from "./motion.js";
import { summarize } from "./summary.js";

// Agent board: every agent in every space, most urgent first, with the last lines of its screen.
// Pick one to see more, answer it (Approve = Enter, Deny = Esc, or type a reply), or open it.
// Keys: up/down pick, enter open, cmd-enter approve, esc close (or leave the reply box).

const HC = `${home()}/.local/bin/hc`;
const RANK = { blocked: 0, done: 1, working: 2, idle: 3 };
const LABEL = { blocked: "Needs you", done: "Done", working: "Working", idle: "Idle" };

const ago = (ms) => {
  if (!ms) return "";
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return `${Math.floor(s)}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 86400)}d`;
};

// The agent's own words: what sits above its input box, without box lines, spinners and hints.
function tail(screen, n) {
  const lines = screen.replace(/\r/g, "").split("\n");
  let end = lines.length;
  // Claude, Codex and Antigravity draw their input box between two rules: cut from the first of them.
  for (let i = lines.length - 1; i >= Math.max(0, lines.length - 14); i--) {
    if (/^[─━╭╰-]{12,}/.test(lines[i].trim())) end = i;
  }
  return lines.slice(0, end)
    .map((l) => l.replace(/\s+$/, ""))
    .filter((l) => l.trim() && !/^\s*[─━│╭╮╰╯]+\s*$/.test(l) && !/uncached ·|\/restart to apply|↓ \d+ lines/.test(l))
    .slice(-n);
}

export default class Board extends View {
  init(_props, cx) {
    this.fade = new Entrance(cx);
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.at = 0;
    this.screens = {}; // address -> last screen text
    this.awake = null;
    this.flash = null;
    this.reply = InputState.new({ placeholder: "Reply to this agent…" });
    this.reply.on("submit", () => this.send(cx));
    this.reply.on("focus", (_e, cx) => { this.typing = true; cx.notify(); });
    this.reply.on("blur", (_e, cx) => { this.typing = false; cx.notify(); });
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(2000, (cx) => this.refresh(cx));
    cx.timer.every(1000, (cx) => cx.notify()); // the clocks
  }

  list() {
    return agents()
      .slice()
      .sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || (b.since ?? 0) - (a.since ?? 0));
  }

  refresh(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      const all = this.list();
      await Promise.all(all.map(async (a) => {
        try {
          const r = await exec(HC, ["read", a.address], { timeout: 4000 });
          if (r.code === 0) this.screens[a.address] = r.stdout;
        } catch {}
      }));
      try { this.awake = JSON.parse(await readTextFile(`${appHome()}/tools/keep-awake.state`) ?? "null"); } catch {}
      this.loading = false;
      cx.notify();
    });
  }

  current() {
    const all = this.list();
    this.at = Math.min(this.at, Math.max(0, all.length - 1));
    return all[this.at];
  }

  say(cx, text) {
    this.flash = { text, at: Date.now() };
    cx.notify();
    cx.timer.after(2200, (cx) => { if (Date.now() - this.flash?.at >= 2000) { this.flash = null; cx.notify(); } });
  }

  keys(cx, a, key, words) {
    if (!a) return;
    cx.spawn(async (cx) => {
      const r = await exec(HC, key === "interrupt" ? ["interrupt", a.address] : ["keys", a.address, key], { timeout: 6000 });
      this.say(cx, r.code === 0 ? `${words}: ${a.space_name} / ${a.tab_name}` : `Couldn't reach ${a.address}`);
      cx.timer.after(700, (cx) => this.refresh(cx));
    });
  }

  send(cx) {
    const a = this.current();
    const text = this.reply.value().trim();
    if (!a || !text) return;
    this.reply.set_value("");
    cx.spawn(async (cx) => {
      const r = await exec(HC, ["send", a.address, text], { timeout: 6000 });
      this.say(cx, r.code === 0 ? `Sent to ${a.space_name} / ${a.tab_name}` : `Couldn't reach ${a.address}`);
      cx.timer.after(700, (cx) => this.refresh(cx));
    });
  }

  open(a) {
    if (!a) return;
    closeOverlay(props().overlay);
    run("agent.focus", { terminal: a.address });
  }

  button(t, id, text, action, opts = {}) {
    const { primary = false, color = null, hint = null } = opts;
    return h_flex().id(id).h(28).px(12).gap(6).items_center().rounded(8).cursor_pointer().flex_none()
      .bg(primary ? t.solid : t.raised)
      .hover((s) => s.opacity(0.85))
      .on_click((_e, cx) => action(cx))
      .child(div().text_size(12).font_medium().text_color(primary ? t.solid_foreground : color ?? t.foreground).child(text))
      .when(Boolean(hint), (el) => el.child(div().text_size(10.5).text_color(primary ? t.solid_foreground : t.dim).opacity(0.7).child(hint)));
  }

  row(t, a, i, on) {
    const color = t[a.status] ?? t.dim;
    const screen = this.screens[a.address] ?? "";
    const last = summarize(screen) ?? tail(screen, 1)[0]?.trim() ?? "";
    return h_flex().id(`ag-${a.address}`).h(46).px(10).gap(10).items_center().rounded(8).cursor_pointer()
      .bg(on ? t.selected : "#00000000")
      .hover((s) => s.bg(on ? t.selected : t.hover))
      .on_click((e, cx) => {
        if (e.click_count === 2) return this.open(a);
        this.at = i; this.focus.focus(); cx.notify();
      })
      .child(div().size(8).flex_none().rounded(4).bg(color)
        .when(a.status === "working", (el) => el.loop("opacity", { from: 0.35, to: 1, period: 1100 })))
      .child(v_flex().flex_1().min_w(0)
        .child(h_flex().gap(6).items_center()
          .child(div().truncate().text_size(12.5).font_medium().text_color(t.foreground).child(a.tab_name || a.title || a.address))
          .child(div().flex_none().text_size(11).text_color(t.dim).child(a.space_name)))
        .child(div().truncate().text_size(11).text_color(t.muted).child(last || a.program?.name || "")))
      .child(v_flex().flex_none().items_end()
        .child(div().text_size(10.5).text_color(color).child(LABEL[a.status] ?? a.status))
        .child(div().text_size(10.5).text_color(t.dim).child(ago(a.since))));
  }

  detail(t, a) {
    if (!a) {
      return v_flex().flex_1().justify_center().items_center().text_size(12.5).text_color(t.dim)
        .child("No agents running. Start one with ⌘T or Open project (⌥⌘N).");
    }
    const lines = tail(this.screens[a.address] ?? "", 16);
    const color = t[a.status] ?? t.dim;
    return v_flex().size_full().min_h(0).gap(10)
      .child(h_flex().gap(8).items_center()
        .child(div().size(8).rounded(4).bg(color))
        .child(div().truncate().text_size(14).font_semibold().text_color(t.foreground).child(a.tab_name || a.title))
        .child(div().text_size(12).text_color(t.dim).child(`${a.space_name} · ${a.program?.name ?? a.app ?? ""} · ${a.address}`))
        .child(div().flex_1())
        .child(div().text_size(11.5).text_color(color).child(`${LABEL[a.status] ?? a.status} ${ago(a.since)}`)))
      .child(v_flex().id("ag-screen").flex_1().min_h(0).overflow_hidden().p(12).rounded(10).bg(t.canvas ?? t.background)
        .border_1().border_color(t.border).overflow_y_scrollbar()
        .child(div().flex_1())
        .children(lines.map((l, i) => div().id(`ln-${i}`).font_family("monospace").text_size(11.5)
          .text_color(t.muted).whitespace_nowrap().overflow_hidden().child(l || " "))))
      .child(h_flex().h(36).px(10).gap(8).items_center().rounded(9).bg(this.typing ? t.selected : t.hover)
        .child(Input.new(this.reply).flex_1().h_full().text_size(12.5).text_color(t.foreground))
        .child(div().text_size(10.5).text_color(t.dim).child("↵ send")))
      .child(h_flex().gap(8).items_center()
        .child(this.button(t, "b-yes", "Approve", (cx) => this.keys(cx, a, "enter", "Approved"), { primary: true, hint: "⌘↵" }))
        .child(this.button(t, "b-no", "Deny", (cx) => this.keys(cx, a, "esc", "Denied")))
        .child(this.button(t, "b-stop", "Stop", (cx) => this.keys(cx, a, "interrupt", "Stopped"), { color: t.blocked }))
        .child(div().flex_1())
        .child(this.button(t, "b-open", "Open", () => this.open(a), { hint: "↵" })));
  }

  render(_cx) {
    const t = theme();
    const all = this.list();
    const a = this.current();
    const counts = all.reduce((m, x) => ({ ...m, [x.status]: (m[x.status] ?? 0) + 1 }), {});
    const aw = this.awake;
    const awakeText = !aw ? "" : aw.awake
      ? (aw.why === "working" ? "Mac kept awake: agents working" : "Mac kept awake a few more minutes")
      : aw.why === "paused" ? "Keep-awake paused" : "Mac may sleep: no agent working";
    return fadeIn(v_flex().id("board").track_focus(this.focus).size_full().p(14).gap(12)
      .on_key_down((e, cx) => {
        const k = e.keystroke;
        if (this.typing) {
          if (k === "escape") { this.focus.focus(); cx.stop_propagation(); }
          return;
        }
        const n = all.length;
        if (k === "down" && n) { this.at = (this.at + 1) % n; cx.notify(); }
        else if (k === "up" && n) { this.at = (this.at - 1 + n) % n; cx.notify(); }
        else if (k === "enter") this.open(a);
        else if (k === "cmd-enter") this.keys(cx, a, "enter", "Approved");
        else if (k === "escape") closeOverlay(props().overlay);
        else if (k === "r" || k === "/") { this.reply.focus(); cx.stop_propagation(); }
      })
      .child(h_flex().gap(10).items_center()
        .child(div().text_size(15).font_semibold().text_color(t.foreground).child("Agents"))
        .children(["blocked", "done", "working", "idle"].filter((s) => counts[s]).map((s) =>
          h_flex().gap(5).items_center()
            .child(div().size(6).rounded(3).bg(t[s]))
            .child(div().text_size(11.5).text_color(t.muted).child(`${counts[s]} ${LABEL[s].toLowerCase()}`))))
        .child(div().flex_1())
        .when(Boolean(this.flash), (el) => el.child(div().text_size(11.5).text_color(t.accent).child(this.flash.text)))
        .child(div().text_size(11).text_color(aw?.awake ? t.done : t.dim).child(awakeText)))
      .child(h_flex().flex_1().min_h(0).gap(14).items_start()
        .child(v_flex().w(320).h_full().flex_none().gap(8)
          .child(v_flex().id("ag-list").flex_1().min_h(0).gap(2).overflow_y_scrollbar()
            .children(all.map((x, i) => this.row(t, x, i, i === this.at))))
          .child(div().px(4).text_size(10.5).text_color(t.dim)
            .child("↑↓ pick · ↵ open · ⌘↵ approve · R reply · esc close")))
        .child(v_flex().h_full().flex_1().min_w(0).min_h(0).child(this.detail(t, a)))), this.fade);
  }
}
