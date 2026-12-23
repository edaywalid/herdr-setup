import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import net from "net";
import { panes, props, run, shared, terminals, theme, home } from "herdr";

// A device's live screen moved into a split (mods/devices, screen-view.js): its name, and buttons sent to its viewer.
const DEVICE_TOOLS = [["home", "house", "Home"], ["lock", "lock", "Lock"], ["rotate", "rotate-ccw", "Rotate"]];
const deviceOf = (p) => {
  const labels = p.terminal && terminals().find((x) => x.address === p.terminal)?.labels;
  return labels?.["devices.port"] ? { name: labels["devices.name"], port: Number(labels["devices.port"]) } : null;
};
async function press(port, tool) {
  try {
    const socket = await net.connect("127.0.0.1", port);
    try { await socket.write(`${tool}\n`); } finally { socket.close(); }
  } catch {}
}

// The same title rules as the tab bar and the agents list: no status glyph, and only a title that says something.
const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").trim();
export function taskTitle(p) {
  if (!p.program?.agent) return null;
  const live = clean(p.title);
  const path = /^[~/]|^[A-Za-z]:\\/.test((p.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  return live && !path && live !== p.terminal && !/^t[0-9a-z]{1,4}$/.test(live) && live !== p.program.name
    && !live.includes("@") && live.toLowerCase() !== p.program.key ? live : null;
}

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

function programInk(theme, background) {
  const rgb = [1, 3, 5].map(i => parseInt(background.slice(i, i + 2), 16));
  const linear = channel => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const light = 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
  const black = (light + 0.05) / 0.05;
  const white = 1.05 / (light + 0.05);
  const ink = black >= white ? 0 : 255;
  const mix = weight => "#" + rgb.map(channel =>
    Math.round(channel + (ink - channel) * weight).toString(16).padStart(2, "0")
  ).join("");
  const foreground = mix(1);
  return {
    ...theme, foreground, muted: foreground, dim: mix(0.78), hover: mix(0.12),
    accent: foreground, working: foreground, blocked: foreground, done: foreground,
  };
}

export default class Pane extends View {
  init() { this.hovered = false; }

  button(t, id, icon, command, args) {
    return div()
      .id(id)
      .p(3)
      .rounded(4)
      .text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run(command, args);
      })
      .child(svg(`mods/pane/${icon}.svg`).size(14));
  }

  render() {
    const pane = props()?.pane;
    const all = panes();
    const p = all.find(p => p.pane === pane);
    if (!p) return div();
    const base = theme();
    const background = p.program_background;
    const t = background ? programInk(base, background) : base;
    // A program that sets no title leaves the terminal's address ("t16"): that isn't a name.
    const title = p.title && p.title !== p.terminal && !/^t\d+$/.test(p.title) ? p.title : null;
    const device = deviceOf(p);
    const name = p.name || device?.name || taskTitle(p) || ((p.program?.agent || p.program?.shell) && p.program.name) || title || p.program?.name || "terminal";
    const pic = device ? svg("mods/devices/icons/smartphone.svg").size(14).flex_none().text_color(p.focused ? t.foreground : t.dim) : icon(p.program, 14, p.focused ? t.foreground : t.dim);
    const st = p.status;
    const subs = (shared("setup.hidden") ?? []).includes("subagents") ? []
      : (shared("agents.subs")?.[p.terminal] ?? []).filter(s => s.running);
    const pill = (id, color, text) => h_flex().id(`${id}-${pane}`).flex_none().h(18).px(6).items_center().rounded(5)
      .bg(background ? t.hover : color + "26").text_size(10.5).font_semibold().text_color(color).child(text);
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(14)
      .gap(8)
      .items_center()
      .when(!background, el => el.bg(t.background))
      .text_size(12.5)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .when(Boolean(pic), (el) => el.child(div().flex_none().opacity(p.focused || background ? 1 : 0.6).child(pic)))
      .child(div().flex_initial().min_w(0).truncate().max_w(460).font_medium().text_color(p.focused ? t.foreground : t.muted).child(name))
      .when(p.zoomed, el => el.child(h_flex().id(`ph-zoomed-${pane}`).flex_none().h(20).px(7).gap(5).items_center().rounded(6)
        .bg(t.accent + "24").text_size(11).font_medium().text_color(t.accent).cursor_pointer()
        .hover(s => s.bg(t.accent + "38")).tooltip("Show all panes")
        .on_click((_e, cx) => { cx.stop_propagation(); run("pane.zoom", { pane }); })
        .child(svg("mods/pane/unzoom.svg").size(12))
        .child(`Zoomed · ${all.filter(o => o.tab === p.tab).length} panes`)))
      .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(device ? "" : p.branch ? `${folder(p.cwd)} · ${p.branch}` : folder(p.cwd)))
      .when(Boolean(device), el => el.children(DEVICE_TOOLS.map(([id, glyph, tip]) => div().id(`ph-dev-${id}-${pane}`).p(3).rounded(4)
        .flex_none().text_color(t.dim).tooltip(tip).hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); cx.spawn(() => press(device.port, id)); })
        .child(svg(`mods/devices/icons/${glyph}.svg`).size(14)))))
      .when(subs.length > 0, el => el.child(pill("ph-subs", t.muted, `${subs.length} sub-agent${subs.length === 1 ? "" : "s"}`)
        .tooltip(subs.map(s => s.name).join(" · "))))
      .when(st === "working", el => el.child(pill("ph-working", t.working, "Working")))
      .when(st === "blocked", el => el.child(pill("ph-blocked", t.blocked, "Needs you")))
      .when(st === "done", el => el.child(pill("ph-done", t.done, "Done")))
      .when(this.hovered, el => el
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
}
