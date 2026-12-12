import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, focused, home } from "herdr";

// Panel scope: "here" shows only what belongs to the project of the space you're in (its folder),
// "all" shows everything. Hidden groups are the panel's own list. Both are kept per panel.
// The space is the one the focused terminal of this window belongs to (not another screen's).

export function currentProject() {
  const f = focused();
  const s = spaces().find((x) => x.id === f?.space) ?? spaces().find((x) => x.active);
  if (!s || s.machine) return null;
  // Where the focused terminal is now; the space's start folder can be stale (a space opened from
  // one project whose terminal moved home is still "from" that project).
  const here = f?.cwd || s.folder;
  if (!here || here === home()) return null;
  // A named project space containing it (bortocall for ~/work/bortocall/core), else a guess from the path.
  const owner = spaces()
    .filter((x) => !x.machine && x.folder && x.folder !== home() && inside(here, x.folder))
    .sort((a, b) => b.folder.length - a.folder.length)[0];
  if (owner) return { name: owner.name, folder: owner.folder };
  const rel = here.slice(home().length + 1).split("/");
  const depth = rel[0] === "work" ? 2 : rel[0] === "study" ? Math.min(rel.length, 3) : rel.length;
  const folder = `${home()}/${rel.slice(0, depth).join("/")}`;
  return { name: folder.split("/").pop(), folder };
}

export const inside = (dir, folder) => Boolean(dir && folder && (dir === folder || dir.startsWith(`${folder}/`)));

export class Scope {
  constructor() {
    this.mode = "here";
    this.hidden = [];
    try {
      this.mode = localStorage.getItem("scope") ?? "here";
      this.hidden = JSON.parse(localStorage.getItem("hidden") ?? "[]");
    } catch {}
  }

  // The project to filter by, or null for everything.
  project() {
    return this.mode === "here" ? currentProject() : null;
  }

  toggle() {
    this.mode = this.mode === "here" ? "all" : "here";
    try { localStorage.setItem("scope", this.mode); } catch {}
  }

  isHidden(key) { return this.hidden.includes(key); }

  hide(key) {
    if (!this.hidden.includes(key)) this.hidden = [...this.hidden, key];
    try { localStorage.setItem("hidden", JSON.stringify(this.hidden)); } catch {}
  }

  showAll() {
    this.hidden = [];
    try { localStorage.setItem("hidden", "[]"); } catch {}
  }

  // Header chip: "bortocall" (this project only) or "All"; a click switches.
  chip(t, id) {
    const p = currentProject();
    const here = this.mode === "here";
    const label = here && p ? p.name : "All";
    return h_flex().id(`scope-${id}`).h(20).px(7).gap(4).items_center().rounded(10).cursor_pointer().flex_none()
      .bg(here && p ? t.selected : t.raised).hover((s) => s.bg(t.hover))
      .tooltip(here ? (p ? "Only this project. Click for all projects." : "This space has no project, so everything shows.")
        : "All projects. Click for only the project you're in.")
      .on_click((_e, cx) => { cx.stop_propagation(); this.toggle(); cx.notify(); })
      .child(div().max_w(110).truncate().text_size(11).text_color(here && p ? t.foreground : t.muted).child(label));
  }

  // Footer line while something is hidden.
  footer(t, id) {
    if (!this.hidden.length) return null;
    return h_flex().id(`unhide-${id}`).h(22).px(6).items_center().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { this.showAll(); cx.notify(); })
      .child(div().text_size(11).text_color(t.dim).child(`${this.hidden.length} hidden · show`));
  }
}
