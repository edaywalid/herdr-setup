import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, theme, spaces, shared, run, panes, agents, checking } from "herdr";

// Move an agent to another space or sub-space (right-click an agent in the sidebar). Its terminal keeps
// running: it leaves its tab (terminal.park) and gets a new tab in the chosen space (terminal.keep),
// which takes the old tab's name. Props: { terminal, overlay }.

export default class MoveAgent extends View {
  init(_props, cx) {
    this.focus = cx.focus_handle();
    this.focus.focus();
  }

  // The menu stays open until the move is done: closing it first would stop the steps below.
  move(cx, target) {
    const { terminal, overlay } = props();
    if (checking() || !terminal || this.moving) return;
    const agent = agents().find((a) => a.address === terminal);
    const name = agent?.tab_name && !/^\d+$/.test(agent.tab_name) ? agent.tab_name : null;
    this.moving = target.name === "~" ? "home" : target.name;
    cx.notify();
    run("space.select", { id: target.id });
    run("terminal.park", { terminal });
    cx.timer.after(1200, (cx) => {
      run("terminal.keep", { terminal });
      cx.timer.after(1200, () => {
        const tab = panes().find((p) => p.terminal === terminal)?.tab;
        if (tab && name) run("tab.rename", { id: tab, name });
        closeOverlay(overlay);
      });
    });
  }

  // The space's logo, as the sidebar shows it (shared "space.logos" from logo-side), else a letter tile.
  mark(t, s, dim) {
    const logo = (shared("space.logos") ?? {})[s.id];
    if (logo) return image(logo).size(18).flex_none().rounded(4).opacity(dim ? 0.5 : 1);
    const name = s.name === "~" ? "home" : s.name;
    return div().size(18).flex_none().rounded(5).bg(t.raised).flex().items_center().justify_center()
      .text_size(10).font_semibold().text_color(t.muted).child(name.slice(0, 1).toUpperCase());
  }

  render(_cx) {
    const t = theme();
    const here = agents().find((a) => a.address === props()?.terminal)?.space;
    const parents = shared("space.parents") ?? {};
    const all = spaces().filter((s) => !s.machine);
    // Top-level spaces, each followed by its sub-spaces.
    const tops = all.filter((s) => !(parents[s.id] && all.some((p) => p.id === parents[s.id])));
    const rows = tops.flatMap((s) => [{ s, sub: false }, ...all.filter((c) => parents[c.id] === s.id).map((c) => ({ s: c, sub: true }))]);
    return v_flex().id("move-agent").track_focus(this.focus).size_full().p(6).gap(1).overflow_y_scrollbar()
      .on_key_down((e, cx) => { if (e.keystroke === "escape") { closeOverlay(props().overlay); cx.stop_propagation(); } })
      .child(div().px(8).py(4).text_size(11).text_color(this.moving ? t.accent : t.dim).child(this.moving ? `Moving to ${this.moving}…` : "Move to"))
      .children(rows.map(({ s, sub }) => {
        const on = s.id === here;
        return h_flex().id(`mv-${s.id}`).h(30).pl(sub ? 24 : 8).pr(8).gap(8).items_center().rounded(6)
          .when(!on, (el) => el.cursor_pointer().hover((st) => st.bg(t.hover)).on_click((_e, cx) => this.move(cx, s)))
          .child(this.mark(t, s, on))
          .child(div().flex_1().truncate().text_size(12.5).text_color(on ? t.dim : t.foreground).child(s.name === "~" ? "home" : s.name))
          .when(on, (el) => el.child(div().text_size(10.5).text_color(t.dim).child("here")));
      }));
  }
}
