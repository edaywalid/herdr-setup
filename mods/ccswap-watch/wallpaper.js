import { layout, run, home, exec } from "herdr";

// Living background: the frosted glass's tint follows the time of day (cool night, warm dawn and
// dusk, plain day), moving a little every 10 minutes. Only the layout's own glass colors
// change. Turn it off: touch ~/.config/herdr-app/tools/wallpaper.off (and restart Herdr).
// Lives here because this panel is always loaded; it has nothing to do with accounts.

// [hour, background, chrome, surface], alpha kept from the day colors. Neutral blacks of the obsidian theme,
// with only a breath of color: cool at night, warm at dawn and dusk.
const KEYS = [
  [0, "#0c0d12", "#08090d", "#0f1016"],
  [5.5, "#0c0d12", "#08090d", "#0f1016"],
  [7, "#120f0f", "#0c0a0a", "#151212"],
  [9, "#0f0f0f", "#0a0a0a", "#121212"],
  [16.5, "#0f0f0f", "#0a0a0a", "#121212"],
  [18.5, "#110e11", "#0b090b", "#141114"],
  [21, "#0c0d12", "#08090d", "#0f1016"],
  [24, "#0c0d12", "#08090d", "#0f1016"],
];
const DAY = { background: "#0f0f0f", chrome: "#0a0a0a", surface: "#121212" };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a, b, f) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * f));

export function tintFor(date) {
  const h = date.getHours() + date.getMinutes() / 60;
  const i = KEYS.findIndex((k, j) => j < KEYS.length - 1 && h >= k[0] && h < KEYS[j + 1][0]);
  const [h0, ...a] = KEYS[i], [h1, ...b] = KEYS[i + 1];
  const f = (h - h0) / (h1 - h0);
  return { background: mix(a[0], b[0], f), chrome: mix(a[1], b[1], f), surface: mix(a[2], b[2], f) };
}

export class Wallpaper {
  async tick() {
    if ((await exec("/bin/test", ["-e", `${home()}/.config/herdr-app/tools/wallpaper.off`])).code === 0) return;
    const root = layout();
    const colors = root?.colors;
    if (!colors?.background || !root.window_blur) return;
    const tint = tintFor(new Date());
    const next = { ...colors };
    let changed = false;
    for (const k of Object.keys(DAY)) {
      const cur = colors[k];
      if (!cur || cur.length < 7) continue;
      const v = tint[k] + cur.slice(7); // keep the alpha the layout chose
      if (v !== cur) { next[k] = v; changed = true; }
    }
    if (changed) run("layout.set", { layout: { ...root, colors: next } });
  }
}
