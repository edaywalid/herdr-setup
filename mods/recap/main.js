import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, exec, run, props, closeOverlay, theme, checking, readTextFile, appHome } from "herdr";
import { Entrance, fadeIn } from "./motion.js";

// Morning recap: what happened while you were away. Agents that finished or wait for you, pull
// requests to review, your failing checks and what got merged since yesterday. Opens by itself the
// first time Herdr is used each day (see showRecapOnce in ccswap-watch), or from the palette.

const GH = "gh"; // from PATH: the real one here, a stand-in in demo/
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ago = (ms) => {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

export default class Recap extends View {
  init(_props, cx) {
    this.fade = new Entrance(cx);
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.gh = null;
    this.awake = null;
    if (checking()) return;
    cx.spawn(async (cx) => {
      const y = new Date(Date.now() - 86400000);
      const since = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
      const q = `{
        review: search(query: "is:pr is:open review-requested:@me archived:false", type: ISSUE, first: 10) { issueCount nodes { ... on PullRequest { number title url repository { name } } } }
        merged: search(query: "is:pr author:@me merged:>=${since}", type: ISSUE, first: 10) { issueCount nodes { ... on PullRequest { number title url repository { name } } } }
        viewer { pullRequests(states: OPEN, first: 40) { nodes { number title url repository { name } commits(last: 1) { nodes { commit { statusCheckRollup { state } } } } } } }
      }`;
      try {
        const r = await exec(GH, ["api", "graphql", "-f", `query=${q}`], { timeout: 30000 });
        const d = JSON.parse(r.stdout).data;
        this.gh = {
          review: d.review.nodes.filter((p) => p?.number),
          merged: d.merged.nodes.filter((p) => p?.number),
          failing: d.viewer.pullRequests.nodes.filter((p) => ["FAILURE", "ERROR"].includes(p.commits.nodes[0]?.commit?.statusCheckRollup?.state)),
        };
      } catch { this.gh = { error: true }; }
      try { this.awake = JSON.parse(await readTextFile(`${appHome()}/tools/keep-awake.state`) ?? "null"); } catch {}
      cx.notify();
    });
  }

  section(t, title, items, empty) {
    return v_flex().gap(2)
      .child(div().px(4).pb(2).text_size(11.5).text_color(t.dim).child(title))
      .when(!items.length, (el) => el.child(div().px(8).text_size(12).text_color(t.dim).child(empty)))
      .children(items);
  }

  line(t, id, dot, text, sub, right, click) {
    return h_flex().id(id).h(30).px(8).gap(8).items_center().rounded(7).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click(() => click())
      .child(div().size(7).flex_none().rounded(4).bg(dot))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(t.foreground).child(text))
      .when(Boolean(sub), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(sub)))
      .when(Boolean(right), (el) => el.child(div().w(64).flex_none().text_right().text_size(11).text_color(t.dim).child(right)));
  }

  render(_cx) {
    const t = theme();
    const now = new Date();
    const hour = now.getHours();
    const hello = hour < 5 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    const all = agents();
    const focusOn = (a) => () => { closeOverlay(props().overlay); run("agent.focus", { terminal: a.address }); };
    const open = (url) => () => exec("/usr/bin/open", [url]);
    const waiting = all.filter((a) => a.status === "blocked")
      .map((a) => this.line(t, `w-${a.address}`, t.blocked, a.tab_name || a.title, a.space_name, ago(a.since ?? Date.now()), focusOn(a)));
    const finished = all.filter((a) => a.status === "done").sort((a, b) => (b.since ?? 0) - (a.since ?? 0))
      .map((a) => this.line(t, `d-${a.address}`, t.done, a.tab_name || a.title, a.space_name, ago(a.since ?? Date.now()), focusOn(a)));
    const working = all.filter((a) => a.status === "working").length;
    const gh = this.gh;
    const prs = !gh ? [div().px(8).text_size(12).text_color(t.dim).child("Loading…")] : gh.error ? [] : [
      ...gh.review.map((p) => this.line(t, `r-${p.url}`, t.accent, p.title, `${p.repository.name} #${p.number}`, "review", open(p.url))),
      ...gh.failing.map((p) => this.line(t, `f-${p.url}`, t.blocked, p.title, `${p.repository.name} #${p.number}`, "failing", open(p.url))),
      ...gh.merged.map((p) => this.line(t, `m-${p.url}`, t.done, p.title, `${p.repository.name} #${p.number}`, "merged", open(p.url))),
    ];
    return fadeIn(v_flex().id("recap").track_focus(this.focus).size_full().p(18).gap(16)
      .on_key_down((e, cx) => {
        if (e.keystroke === "escape" || e.keystroke === "enter") { closeOverlay(props().overlay); cx.stop_propagation(); }
      })
      .child(v_flex().gap(2)
        .child(div().text_size(20).font_semibold().text_color(t.foreground).child(hello))
        .child(div().text_size(12.5).text_color(t.muted).child(
          `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]} · ${all.length} agents`
          + (working ? `, ${working} working` : "")
          + (this.awake?.awake ? " · Mac kept awake for them" : ""))))
      .child(v_flex().id("recap-scroll").flex_1().min_h(0).gap(16).overflow_y_scrollbar()
        .when(waiting.length > 0, (el) => el.child(this.section(t, "Waiting for you", waiting, "")))
        .child(this.section(t, "Finished while you were away", finished.slice(0, 8), "Nothing new"))
        .child(this.section(t, "GitHub", prs, gh?.error ? "GitHub unreachable" : "Nothing to review, nothing failing")))
      .child(h_flex().gap(8)
        .child(div().flex_1().text_size(11).text_color(t.dim).child("Click a line to jump to it · esc to close"))
        .child(h_flex().id("recap-board").h(30).px(12).items_center().rounded(8).bg(t.raised).cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click(() => { closeOverlay(props().overlay); run("mod.open", { name: "board" }); })
          .child(div().text_size(12).text_color(t.foreground).child("Agent board")))
        .child(h_flex().id("recap-ok").h(30).px(14).items_center().rounded(8).bg(t.solid).cursor_pointer()
          .hover((s) => s.opacity(0.85))
          .on_click(() => closeOverlay(props().overlay))
          .child(div().text_size(12).font_medium().text_color(t.solid_foreground).child("Let's go")))), this.fade);
  }
}
