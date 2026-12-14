import { View, div } from "gpui-kit";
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

  move(cx, target) {
    const { terminal, overlay } = props();
    const agent = agents().find((a) => a.address === terminal);
    const name = agent?.tab_name && !/^\d+$/.test(agent.tab_name) ? agent.tab_name : null;
    closeOverlay(overlay);
    if (checking() || !terminal) return;
    run("space.select", { id: target.id });
    run("terminal.park", { terminal });
    // The park lands first; then give it a tab here and put its name back.
    cx.timer.after(1200, (cx) => {
      run("terminal.keep", { terminal });
      if (name) cx.timer.after(1200, () => {
        const tab = panes().find((p) => p.terminal === terminal)?.tab;
        if (tab) run("tab.rename", { id: tab, name });
      });
    });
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
      .child(div().px(8).py(4).text_size(11).text_color(t.dim).child("Move to"))
      .children(rows.map(({ s, sub }) => {
        const on = s.id === here;
        return h_flex().id(`mv-${s.id}`).h(26).pl(sub ? 22 : 8).pr(8).items_center().rounded(6)
          .when(!on, (el) => el.cursor_pointer().hover((st) => st.bg(t.hover)).on_click((_e, cx) => this.move(cx, s)))
          .child(div().flex_1().truncate().text_size(12.5).text_color(on ? t.dim : t.foreground).child(s.name === "~" ? "home" : s.name))
          .when(on, (el) => el.child(div().text_size(10.5).text_color(t.dim).child("here")));
      }));
  }
}
