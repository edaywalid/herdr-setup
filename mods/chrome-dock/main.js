import { View, div, svg } from "gpui-kit";
import { v_flex } from "gpui-base";
import { exec, theme, checking, layout, window, appHome, shared } from "herdr";

// Chrome panel: an empty dock where your real Chrome (one app window, your normal profile) is placed
// on top, exactly over this panel. Showing the panel shows Chrome there; hiding it hides Chrome.
// If Herdr moves or resizes, Chrome follows. tools/chrome-dock.sh does the Chrome side.

const DOCK = "tools/chrome-dock.sh";
const FRAME = "tools/bin/herdr-frame";
const find = (node, id) => node?.id === id ? node : (node?.children ?? []).reduce((f, c) => f ?? find(c, id), null);

export default class ChromeDock extends View {
  init(_props, cx) {
    this.shown = false;
    this.bounds = null; // this panel's rect in window points, learnt from pointer moves
    this.size = null;
    this.placed = null; // the screen rect Chrome was last put at
    if (checking()) return;
    cx.timer.every(2000, (cx) => { if (this.shown && window()?.active) this.place(cx, false); });
  }

  rect(frame) {
    const [fx, fy, fw, fh] = frame;
    if (this.bounds) return [fx + this.bounds.x, fy + this.bounds.y, this.bounds.width, this.bounds.height];
    // Not measured yet: the right column below the top bar.
    const w = this.size?.width ?? 480, h = this.size?.height ?? fh - 66;
    return [fx + fw - 12 - w, fy + 54, w, h];
  }

  place(cx, force) {
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        const f = await exec(`${appHome()}/${FRAME}`, [], { timeout: 4000 });
        const frame = f.stdout.trim().split(/\s+/).map(Number);
        if (frame.length === 4 && frame.every(Number.isFinite)) {
          const r = this.rect(frame).map((v) => Math.round(v));
          const key = r.join(",");
          if (force || key !== this.placed) {
            this.placed = key;
            await exec(`${appHome()}/${DOCK}`, ["show", ...r.map(String)], { timeout: 20000 });
          }
        }
      } catch {}
      this.busy = false;
      cx.notify();
    });
  }

  hide(cx) {
    this.placed = null;
    cx.spawn(async () => { try { await exec(`${appHome()}/${DOCK}`, ["hide"], { timeout: 8000 }); } catch {} });
  }

  render(cx) {
    const t = theme();
    const block = find(layout(), "p-chrome");
    const shown = Boolean(block) && !block.hidden && !(shared("panels.collapsed") ?? []).includes("chrome") && window()?.visible !== false;
    if (!checking() && shown !== this.shown) {
      this.shown = shown;
      if (shown) this.place(cx, true); else this.hide(cx);
    }
    return v_flex().id("chrome-dock").size_full().justify_center().items_center().gap(8).cursor_pointer()
      .on_size_change((size, cx) => { this.size = size; })
      .on_window_mouse_move((e, cx) => {
        if (e.bounds && (!this.bounds || e.bounds.x !== this.bounds.x || e.bounds.y !== this.bounds.y
          || e.bounds.width !== this.bounds.width || e.bounds.height !== this.bounds.height)) {
          this.bounds = { x: e.bounds.x, y: e.bounds.y, width: e.bounds.width, height: e.bounds.height };
        }
      })
      .on_click((_e, cx) => this.place(cx, true))
      .child(svg("mods/chrome-dock/globe.svg").size(22).text_color(t.dim))
      .child(div().text_size(12).text_color(t.dim).child("Click to bring Chrome back"));
  }
}
