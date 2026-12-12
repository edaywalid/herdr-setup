import { layout, run, home, exec } from "herdr";

// Living background: the frosted glass's tint follows the time of day (indigo night, rose dawn,
// plain day, violet dusk), moving a little every 10 minutes. Only the layout's own glass colors
// change. Turn it off: touch ~/.config/herdr-app/tools/wallpaper.off (and restart Herdr).
// Lives here because this panel is always loaded; it has nothing to do with accounts.

// [hour, background, chrome, surface], alpha kept from the day colors.
const KEYS = [
  [0, "#10111f", "#0b0b17", "#13142a"],
  [5.5, "#10111f", "#0b0b17", "#13142a"],
  [7, "#1d1520", "#140e16", "#201722"],
  [9, "#15141b", "#0e0c15", "#17161e"],
  [16.5, "#15141b", "#0e0c15", "#17161e"],
  [18.5, "#1b1422", "#120d17", "#1e1625"],
  [21, "#10111f", "#0b0b17", "#13142a"],
  [24, "#10111f", "#0b0b17", "#13142a"],
];
const DAY = { background: "#15141b", chrome: "#0e0c15", surface: "#17161e" };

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
