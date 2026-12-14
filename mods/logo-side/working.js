// The "agent is working" mark. Same file in logo-side, logo-tabs and my-picker (mods cannot import across folders).
// `.spin()` turns an icon at about 30 fps, and every frame redraws the whole window: with one agent working,
// Herdr sat at ~18% CPU. This steps a ring glyph natively 4 times a second instead (`.frames`), so the window
// redraws 4 times a second while something works and not at all otherwise.
import { div } from "gpui-kit";

const RING = ["◐", "◓", "◑", "◒"];

export function workingMark(t, size = 12) {
  return div().size(size).flex_none().flex().items_center().justify_center()
    .text_size(size).line_height(size).text_color(t.working).frames(RING, 250).child(RING[0]);
}
