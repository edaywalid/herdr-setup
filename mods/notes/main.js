import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextareaState, Textarea } from "gpui-base";
import { theme, checking, spaces, focused, home, appHome, readTextFile, writeTextFile, run } from "herdr";
import { currentProject } from "./scope.js";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";

// Notes: a scratch pad for the space you're in (TODOs, commands to keep, links). Each project has
// its own, saved as Markdown in data/notes/<project>.md a moment after you stop typing.
// The panel stretches like Files: it takes the room the other panels leave.

const DIR = "data/notes";
const slug = (s) => (s || "home").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "home";

export default class Notes extends View {
  init(_props, cx) {
    this.pad = TextareaState.new({ placeholder: "Notes for this project…" });
    this.pad.set_soft_wrap(true);
    this.file = null;
    this.saved = null; // text on disk
    this.status = "";
    this.pad.on("change", (_e, cx) => this.schedule(cx));
    this.pad.on("blur", (_e, cx) => this.save(cx));
    if (checking()) return;
    cx.timer.every(1000, (cx) => this.follow(cx));
  }

  // The note of the space on screen: by its folder's last part (or its name), shared by its spaces.
  current() {
    const p = currentProject();
    const name = p?.name ?? "home";
    return { name, file: `${appHome()}/${DIR}/${slug(name)}.md` };
  }

  follow(cx) {
    const c = this.current();
    if (!c || c.file === this.file || this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      if (this.file) await this.flush();
      let text = null;
      try { text = await readTextFile(c.file); } catch {}
      this.file = c.file;
      this.name = c.name;
      this.saved = text;
      this.pad.set_value(text ?? "");
      this.status = "";
      this.loading = false;
      cx.notify();
    });
  }

  schedule(cx) {
    this.status = "…";
    this.dirtyAt = Date.now();
    cx.notify();
    cx.timer.after(800, (cx) => { if (Date.now() - this.dirtyAt >= 750) this.save(cx); });
  }

  async flush() {
    const text = this.pad.value();
    if (!this.file || text === (this.saved ?? "")) return false;
    try {
      await writeTextFile(this.file, text, this.saved);
    } catch {
      // Changed on disk meanwhile (edited elsewhere): write over that copy, ours is what's on screen.
      try { await writeTextFile(this.file, text, await readTextFile(this.file)); } catch { this.status = "Not saved"; return false; }
    }
    this.saved = text;
    return true;
  }

  save(cx) {
    cx.spawn(async (cx) => {
      if (await this.flush()) { this.status = "Saved"; cx.notify(); }
      else if (this.status === "…") { this.status = ""; cx.notify(); }
    });
  }

  body() {
    const t = theme();
    if (isCollapsed("notes")) return collapsedPanel(this, "notes", "Notes", t);
    return v_flex().relative().size_full().px(12).pb(12)
      .child(h_flex().h(32).flex_none().px(2).gap(6).items_center()
        .child(panelTitle("notes", "Notes", t))
        .child(div().truncate().text_size(12).text_color(t.dim).child(this.name ?? ""))
        .child(div().flex_1())
        .child(div().text_size(11).text_color(t.dim).child(this.status))
        .child(h_flex().id("notes-open").h(22).px(6).rounded(6).items_center().cursor_pointer()
          .hover((s) => s.bg(t.hover)).tooltip("Open the file in the viewer")
          .on_click(() => this.file && run("tab.new", { name: `${this.name}.md`, mod: "viewer", props: { path: this.file } }))
          .child(div().text_size(11).text_color(t.dim).child(".md"))))
      .child(div().h(1).mx(2).mb(8).bg(t.border))
      .child(div().id("notes-box").flex_1().min_h(0).px(2)
        .child(Textarea.new(this.pad).size_full().text_size(13).text_color(t.foreground)))
      .child(panelGrip(this, "notes", t));
  }

  render(cx) {
    return panelFade(this, "notes", this.body(), cx);
  }
}
