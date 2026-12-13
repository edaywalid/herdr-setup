import { div } from "gpui-kit";
import { shared, setShared, settings } from "herdr";

// Content-sized panels: wraps what a panel lists and reports, in shared "panels.wants", how tall
// the whole panel needs to be (`chrome`: its title line and padding around the list). logo-tabs
// then gives each open panel that height, and what's left to panels that can use any (Files).
// `max`: the most height to ask for; taller content scrolls inside the panel.
export function fit(id, chrome, el, max = Infinity) {
  return div().id(`fit-${id}`).w_full().flex_none()
    .on_size_change((size, cx) => {
      const px = Math.min(max, Math.round(size.height / (settings().zoom || 1)) + chrome);
      const wants = shared("panels.wants") ?? {};
      if (Math.abs((wants[id] ?? 0) - px) > 2) setShared("panels.wants", { ...wants, [id]: px });
    })
    .child(el);
}
