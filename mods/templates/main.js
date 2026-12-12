import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { appHome, home, props, readTextFile, run, closeOverlay, spaces, theme, checking } from "herdr";
import { Entrance, fadeIn } from "./motion.js";

// "Open project": the projects in templates.json. Picking one goes to its space when one is open
// in that folder, else makes the space with the project's tabs (the first tab becomes the space's).

const expand = (p) => (p?.startsWith("~") ? home() + p.slice(1) : p);

export default class Templates extends View {
  init(_props, cx) {
    this.list = [];
    this.error = null;
    this.at = 0;
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.fade = new Entrance(cx);
    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        this.list = JSON.parse(await readTextFile(`${appHome()}/mods/templates/templates.json`)).projects ?? [];
      } catch (e) {
        this.error = `templates.json: ${String(e?.message ?? e).split("\n")[0]}`;
      }
      cx.notify();
    });
  }

  openSpace(p) {
    const folder = expand(p.folder);
    // Same folder, a folder inside it, or the project's parent (a space opened one level up).
    return spaces().find((s) => !s.machine && s.folder && s.folder !== home()
      && (s.folder === folder || s.folder.startsWith(`${folder}/`) || folder.startsWith(`${s.folder}/`)));
  }

  launch(p) {
    closeOverlay(props().overlay);
    const open = this.openSpace(p);
    if (open) { run("space.select", { id: open.id }); return; }
    const [first, ...rest] = p.tabs?.length ? p.tabs : [{}];
    run("space.new", {
      name: p.name, folder: expand(first.folder ?? p.folder), tab: first.name,
      ...(first.argv ? { argv: first.argv } : {}),
    });
    for (const tab of rest) {
      run("tab.new", { name: tab.name, folder: expand(tab.folder ?? p.folder), focus: false, ...(tab.argv ? { argv: tab.argv } : {}) });
    }
  }

  edit() {
    closeOverlay(props().overlay);
    run("tab.new", { name: "templates.json", mod: "viewer", props: { path: `${appHome()}/mods/templates/templates.json` } });
  }

  render(_cx) {
    const t = theme();
    const n = this.list.length;
    const row = (p, i) => {
      const open = this.openSpace(p);
      const on = i === this.at;
      return h_flex().id(`tpl-${i}`).h(40).px(10).gap(10).items_center().rounded(7).cursor_pointer()
        .bg(on ? t.hover : "#00000000")
        .on_hover((h, cx) => { if (h && this.at !== i) { this.at = i; cx.notify(); } })
        .on_click(() => this.launch(p))
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().text_size(12.5).text_color(t.foreground).child(p.name))
          .child(div().truncate().text_size(11).text_color(t.dim)
            .child((p.tabs ?? []).map((x) => x.name).filter(Boolean).join(" · ") || p.folder)))
        .child(div().flex_none().text_size(11).text_color(open ? t.accent : t.dim).child(open ? "open" : ""));
    };
    return fadeIn(v_flex().id("templates").track_focus(this.focus).size_full().p(6).gap(2)
      .on_key_down((e, cx) => {
        const k = e.keystroke;
        if (k === "down" && n) { this.at = (this.at + 1) % n; cx.notify(); }
        else if (k === "up" && n) { this.at = (this.at - 1 + n) % n; cx.notify(); }
        else if (k === "enter" && n) this.launch(this.list[this.at]);
        else if (k === "escape") closeOverlay(props().overlay);
        else if (/^[1-9]$/.test(k ?? "") && Number(k) <= n) this.launch(this.list[Number(k) - 1]);
      })
      .child(div().px(10).pt(4).pb(6).text_size(11.5).text_color(t.dim).child("Open project"))
      .when(Boolean(this.error), (el) => el.child(div().px(10).text_size(12).text_color(t.blocked).child(this.error)))
      .children(this.list.map(row))
      .child(div().flex_1())
      .child(h_flex().id("tpl-edit").h(28).px(10).items_center().rounded(7).cursor_pointer()
        .hover((s) => s.bg(t.hover)).on_click(() => this.edit())
        .child(div().text_size(11.5).text_color(t.dim).child("Edit templates.json"))), this.fade);
  }
}
