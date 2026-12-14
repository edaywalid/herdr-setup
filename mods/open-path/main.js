import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, theme, exec, run, home, appHome, focused, panes, terminals, checking } from "herdr";
import { findPaths, resolveAll } from "./paths.js";

// Files on screen: the file paths a terminal shows (an agent's answer, a build log), the newest first,
// ready to open. Enter or a click opens one in a Herdr viewer tab (at its :line), ⌘Enter in the
// default macOS app, ⌘R shows it in Finder; folders open in Finder. Opened from the terminal
// right-click menu ("Files on screen") or ⌘⌥O for the focused terminal. Props: { terminal, cwd, overlay }.
// Cmd-click on a path in a terminal still works too (files-grip's link handler); this also catches
// paths a TUI wrapped over two lines, and ~ or relative paths an agent printed from another folder.

const MAX = 40;
const base = p => p.slice(p.lastIndexOf("/", p.length - 2) + 1);
const dirOf = p => p.slice(0, p.lastIndexOf("/", p.length - 2) + 1);

export default class OpenPath extends View {
  init(_props, cx) {
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.at = 0;
    this.items = null;
    if (checking()) { this.items = []; return; }
    const p = props() ?? {}, f = focused();
    this.terminal = p.terminal ?? f?.terminal ?? null;
    this.cwd = p.cwd ?? panes().find(x => x.terminal === this.terminal)?.cwd
      ?? terminals().find(x => x.address === this.terminal)?.cwd ?? f?.cwd ?? home();
    cx.spawn(async cx => { await this.scan(); cx.notify(); });
  }

  // Reads the terminal (screen and recent history), keeps the paths that exist on disk.
  async scan() {
    try {
      if (!this.terminal) { this.items = []; return; }
      // The app may start without ~/.local/bin on its PATH: try hc there first.
      let r = await exec(`${home()}/.local/bin/hc`, ["read", this.terminal, "--lines", "400"], { timeout: 10000 }).catch(() => null);
      if (r?.code !== 0) r = await exec("hc", ["read", this.terminal, "--lines", "400"], { timeout: 10000 });
      if (r.code !== 0) throw new Error((r.stderr || "hc read failed").trim().split("\n").pop());
      const found = findPaths(r.stdout).slice(0, 300);
      const git = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: this.cwd }).catch(() => null);
      // Then the other open panes' folders and this config: an agent may print paths relative to a
      // repo other than the folder its terminal reports.
      const bases = [this.cwd, git?.code === 0 ? git.stdout.trim() : null, ...panes().map(x => x.cwd), appHome()];
      const tries = found.map(c => ({ c, abs: resolveAll(c.path, home(), bases) }));
      const all = [...new Set(tries.flatMap(t => t.abs))];
      // One shell for every check: "f <path>" or "d <path>" for each that exists.
      const st = await exec("/bin/sh", ["-c", 'for p; do if [ -d "$p" ]; then echo "d $p"; elif [ -f "$p" ]; then echo "f $p"; fi; done', "sh", ...all]);
      const kind = new Map(st.stdout.split("\n").filter(Boolean).map(l => [l.slice(2), l[0]]));
      const seen = new Set();
      this.items = [];
      for (const { c, abs } of tries) {
        const hit = abs.find(a => kind.has(a));
        if (!hit || seen.has(hit) || hit === home() || hit === this.cwd) continue;
        seen.add(hit);
        this.items.push({ ...c, abs: hit, dir: kind.get(hit) === "d" });
        if (this.items.length >= MAX) break;
      }
    } catch (e) {
      this.error = String(e?.message ?? e);
      this.items = [];
    }
  }

  close() { closeOverlay(props()?.overlay); }

  // In Herdr: a viewer tab through the Files panel (as `open` and Cmd-click do); folders go to Finder.
  async openHere(it) {
    if (it.dir) return this.openNative(it);
    const req = { path: it.abs, root: this.cwd, ...(it.line ? { line: it.line, col: it.col ?? 1 } : {}) };
    const r = await exec("herdr-app", ["do", `files-grip.open:${JSON.stringify(req)}`]).catch(() => null);
    // Files panel hidden (its command is unknown then): a viewer tab directly, still at the line.
    if (r?.code !== 0) run("tab.new", { mod: "viewer", name: base(it.abs),
      props: { path: it.abs, root: this.cwd, ...(it.line ? { goto: { line: it.line, col: it.col ?? 1, len: 0 } } : {}) } });
    this.close();
  }

  async openNative(it, reveal = false) {
    await exec("/usr/bin/open", reveal ? ["-R", it.abs] : [it.abs]).catch(() => {});
    this.close();
  }

  icon(t, path, tip, id, fn) {
    return h_flex().id(id).size(22).flex_none().items_center().justify_center().rounded(5).cursor_pointer()
      .hover(s => s.bg(t.selected)).tooltip(tip)
      .on_click((_e, cx) => { cx.stop_propagation(); fn(); })
      .child(svg(path).size(13).text_color(t.dim));
  }

  render(_cx) {
    const t = theme(), items = this.items ?? [];
    const at = Math.min(this.at, Math.max(0, items.length - 1));
    const rel = p => (p.startsWith(this.cwd + "/") ? p.slice(this.cwd.length + 1) : p.startsWith(home() + "/") ? "~" + p.slice(home().length) : p);
    const body = this.items === null
      ? div().px(10).py(8).text_size(12).text_color(t.dim).child("Reading the terminal…")
      : items.length === 0
        ? v_flex().px(10).py(8).gap(4).text_size(12).text_color(t.dim)
          .child(this.error ? `Couldn't read it: ${this.error}` : "No file paths on this terminal's screen.")
          .child("Tip: ⌘-click a path in the terminal opens it too.")
        : v_flex().gap(1).children(items.map((it, i) => h_flex().id(`op-${i}`).h(32).px(8).gap(8).items_center().rounded(6)
          .cursor_pointer().when(i === at, el => el.bg(t.selected)).hover(s => s.bg(t.hover))
          .on_click((e, cx) => { if (e.modifiers?.platform) this.openNative(it); else this.openHere(it); cx.notify(); })
          .child(svg(`mods/files-grip/i/${it.dir ? "folder-open" : "file"}.svg`).size(14).flex_none().text_color(t.muted))
          .child(h_flex().flex_1().min_w(0).gap(6).items_baseline()
            .child(div().flex_none().text_size(12.5).text_color(t.foreground).child(base(it.abs) + (it.line ? `:${it.line}` : "")))
            .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child(dirOf(rel(it.abs)))))
          .child(this.icon(t, "mods/files-grip/i/external-link.svg", "Open in default app (⌘↵)", `op-ext-${i}`, () => this.openNative(it)))
          .child(this.icon(t, "mods/files-grip/i/locate.svg", "Show in Finder (⌘R)", `op-rev-${i}`, () => this.openNative(it, true)))));
    return v_flex().id("open-path").track_focus(this.focus).size_full().p(6).gap(4)
      .on_key_down((e, cx) => {
        const it = items[at], cmd = e.modifiers?.platform;
        if (e.key === "escape") this.close();
        else if (e.key === "down" && items.length) this.at = (at + 1) % items.length;
        else if (e.key === "up" && items.length) this.at = (at + items.length - 1) % items.length;
        else if (e.key === "enter" && it) cmd ? this.openNative(it) : this.openHere(it);
        else if (e.key === "r" && cmd && it) this.openNative(it, true);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(h_flex().px(8).pt(2).gap(6).items_baseline()
        .child(div().text_size(11.5).font_semibold().text_color(t.muted).child("Files on screen"))
        .child(div().flex_1().min_w(0).truncate().text_size(10.5).text_color(t.dim).child(this.cwd ? rel(this.cwd) || this.cwd : "")))
      .child(div().id("op-list").flex_1().min_h(0).overflow_y_scrollbar().child(body))
      .when(items.length > 0, el => el.child(div().px(8).pb(2).text_size(10.5).text_color(t.dim)
        .child("↵ open in Herdr · ⌘↵ default app · ⌘R show in Finder · esc close")));
  }
}
