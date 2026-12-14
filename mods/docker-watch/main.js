import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, window, checking, run, layout } from "herdr";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";

// Whether the layout block `id` is hidden: undefined when the layout has no such block.
const hidden = (node, id) => node?.id === id ? Boolean(node.hidden)
  : (node?.children ?? []).reduce((found, c) => found ?? hidden(c, id), undefined);

import { fit } from "./fit.js";
import { Scope, inside } from "./scope.js";

// Docker panel: containers grouped by compose project, one line each. Hover a line for
// start/stop, restart and logs; hover a project for start/stop of the whole project.

const DOCKER = "docker"; // from PATH (OrbStack here; a stand-in in demo/)
const REFRESH_MS = 8000;
const FORMAT = [".ID", ".Names", ".State", ".Status", ".Ports", '.Label "com.docker.compose.project"',
  '.Label "com.docker.compose.service"', '.Label "com.docker.compose.project.working_dir"'].map((f) => `{{${f}}}`).join("\t");

// "0.0.0.0:15432->5432/tcp, [::]:15432->5432/tcp" -> ["15432"]
const hostPorts = (ports) => [...new Set([...(ports ?? "").matchAll(/:(\d+)->/g)].map((m) => m[1]))];
// "Up 3 hours (healthy)" -> "3 hours"; "Exited (0) 2 days ago" -> "2 days ago"
const shortStatus = (s) => (s ?? "").replace(/^Up /, "").replace(/^Exited \(\d+\) /, "").replace(/ \((healthy|unhealthy|health: starting)\)$/, "")
  .replace(/About an? /, "1 ").replace(/ hours?/, "h").replace(/ minutes?/, "m").replace(/ seconds?/, "s").replace(/ days?/, "d").replace(/ weeks?/, "w").replace(/ months?/, "mo")
  .replace(/ ago$/, ""); // "4d": running ones show uptime, stopped ones how long since (the dot says which)

export default class DockerWatch extends View {
  init(_props, cx) {
    this.items = [];
    this.error = null;
    this.loading = false;
    this.hot = null;
    this.busy = {};
    this.folded = {};
    this.scope = new Scope();
    try { this.folded = JSON.parse(localStorage.getItem("folded") ?? "{}"); } catch {}
    if (checking()) return;
    // Polls only while the panel shows (every program run forks Herdr's large process), and at once when it shows again.
    cx.timer.every(1000, (cx) => {
      if (window()?.visible === false) return;
      if (hidden(layout(), "p-docker") === true || isCollapsed("docker")) { this.away = true; return; }
      if (this.away || Date.now() - (this.polled ?? 0) >= REFRESH_MS) { this.away = false; this.polled = Date.now(); this.refresh(cx); }
    });
    this.polled = Date.now();
    this.refresh(cx);
  }

  refresh(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      try {
        const r = await exec(DOCKER, ["ps", "-a", "--format", FORMAT], { timeout: 15000 });
        if (r.code !== 0) throw new Error((r.stderr || "docker failed").trim().split("\n")[0]);
        this.items = r.stdout.trim().split("\n").filter(Boolean).map((line) => {
          const [id, name, state, status, ports, project, service, dir] = line.split("\t");
          return { id, name, state, status, ports: hostPorts(ports), project: project || "", service: service || name, dir };
        });
        this.error = null;
      } catch (e) {
        const msg = String(e?.message ?? e);
        this.error = /Cannot connect|daemon/i.test(msg) ? "Docker isn't running"
          : /cannot run|No such file|not found/i.test(msg) ? "Docker isn't installed: brew install --cask orbstack" : msg.split("\n")[0];
      }
      this.loading = false;
      cx.notify();
    });
  }

  act(cx, key, args) {
    this.busy[key] = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try { await exec(DOCKER, args, { timeout: 120000 }); } catch {}
      delete this.busy[key];
      this.loading = false;
      this.refresh(cx);
    });
  }

  icon(t, id, file, tip, action, color) {
    return h_flex().id(id).size(22).flex_none().rounded(6).justify_center().items_center().cursor_pointer()
      .tooltip(tip).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(svg(`mods/docker-watch/${file}`).size(11).text_color(color ?? t.muted));
  }

  row(t, c) {
    const key = `c-${c.id}`;
    const up = c.state === "running";
    const busy = this.busy[key];
    const hot = this.hot === key;
    return h_flex().id(key).gap(8).items_center().h(26).px(6).rounded(6)
      .hover((s) => s.bg(t.hover))
      .on_hover((h, cx) => { if (h) this.hot = key; else if (this.hot === key) this.hot = null; cx.notify(); })
      .child(busy
        ? svg("mods/docker-watch/spinner.svg").size(10).text_color(t.dim).spin(900)
        : div().size(6).flex_none().rounded(3).bg(up ? t.ansi2 : `${t.foreground}26`))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(up ? t.foreground : t.muted).child(c.service))
      .when(!hot, (el) => el
        .when(c.ports.length > 0 && up, (r) => r.child(div().flex_none().text_size(12).text_color(t.dim).child(c.ports.slice(0, 2).join(" "))))
        .child(div().w(40).flex_none().text_right().whitespace_nowrap().text_size(12).text_color(t.dim)
          .tooltip(c.status).child(shortStatus(c.status))))
      .when(hot && !busy, (el) => el
        .child(this.icon(t, `lg-${key}`, "logs.svg", "Logs", () =>
          run("tab.new", { name: `${c.service} logs`, argv: [DOCKER, "logs", "-f", "--tail", "300", c.name] })))
        .when(up, (r) => r.child(this.icon(t, `rs-${key}`, "restart.svg", "Restart", (cx) => this.act(cx, key, ["restart", c.name]))))
        .child(up
          ? this.icon(t, `st-${key}`, "stop.svg", "Stop", (cx) => this.act(cx, key, ["stop", c.name]))
          : this.icon(t, `go-${key}`, "play.svg", "Start", (cx) => this.act(cx, key, ["start", c.name]), t.ansi2)));
  }

  group(t, name, items) {
    const key = `g-${name || "_"}`;
    const running = items.filter((c) => c.state === "running").length;
    const folded = this.folded[name] ?? running === 0;
    const hot = this.hot === key;
    const busy = this.busy[key];
    const ids = items.map((c) => c.name);
    return v_flex().gap(2)
      .child(h_flex().id(key).gap(6).items_center().h(24).px(6).rounded(6).cursor_pointer().hover((s) => s.bg(t.hover))
        .on_hover((h, cx) => { if (h) this.hot = key; else if (this.hot === key) this.hot = null; cx.notify(); })
        .on_click((_e, cx) => {
          this.folded[name] = !folded;
          try { localStorage.setItem("folded", JSON.stringify(this.folded)); } catch {}
          cx.notify();
        })
        .child(svg(`mods/files-grip/chevron-${folded ? "right" : "down"}.svg`).size(10).text_color(t.dim))
        .child(div().text_size(11.5).text_color(t.dim).child(name || "other"))
        .child(div().text_size(11.5).text_color(t.dim).opacity(0.7).child(`${running}/${items.length}`))
        .child(div().flex_1())
        .when(Boolean(busy), (el) => el.child(svg("mods/docker-watch/spinner.svg").size(11).text_color(t.dim).spin(900)))
        .when(hot && !busy, (el) => el.child(this.icon(t, `gh-${key}`, "eye-off.svg", "Hide this project", (cx) => { this.scope.hide(name || "other"); cx.notify(); })))
        .when(hot && !busy, (el) => el.child(running
          ? this.icon(t, `gst-${key}`, "stop.svg", "Stop all", (cx) => this.act(cx, key, ["stop", ...ids.filter((n, i) => items[i].state === "running")]))
          : this.icon(t, `ggo-${key}`, "play.svg", "Start all", (cx) => this.act(cx, key, ["start", ...ids]), t.ansi2))))
      .when(!folded, (el) => el.children(items.map((c) => this.row(t, c))));
  }

  render(cx) {
    return panelFade(this, "docker", this.body(), cx);
  }

  body() {
    const t = theme();
    if (isCollapsed("docker")) return collapsedPanel(this, "docker", "Docker", t);
    const p = this.scope.project();
    const items = this.items.filter((c) => (!p || inside(c.dir, p.folder)) && !this.scope.isHidden(c.project || "other"));
    const groups = {};
    for (const c of items) (groups[c.project] ??= []).push(c);
    const names = Object.keys(groups).sort((a, b) => {
      const ra = groups[a].some((c) => c.state === "running"), rb = groups[b].some((c) => c.state === "running");
      return ra !== rb ? (ra ? -1 : 1) : (a || "~").localeCompare(b || "~");
    });
    const running = items.filter((c) => c.state === "running").length;
    return v_flex().relative().size_full().px(12).pb(12)
      .child(h_flex().h(32).flex_none().px(2).gap(6).items_center()
        .child(panelTitle("docker", "Docker", t))
        .child(this.scope.chip(t, "docker"))
        .child(div().text_size(12).text_color(t.dim).child(items.length ? `${running} running` : ""))
        .child(div().flex_1())
        .child(h_flex().id("docker-refresh").size(24).rounded(6).justify_center().items_center().cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.refresh(cx))
          .child(this.loading
            ? svg("mods/docker-watch/spinner.svg").size(12).text_color(t.dim).spin(900)
            : svg("mods/docker-watch/refresh.svg").size(12).text_color(t.dim))))
      .when(Boolean(this.error), (el) => el.child(div().px(2).text_size(11.5).text_color(t.dim).child(this.error)))
      .child(v_flex().id("docker-list").flex_1().overflow_y_scrollbar()
        .child(fit("docker", 48 + (this.error ? 18 : 0), v_flex().gap(10)
          .when(!items.length && !this.error, (el) => el.child(div().px(6).text_size(12).text_color(t.dim)
            .child(this.loading && !this.items.length ? "Loading…" : p ? `No containers in ${p.name}` : "No containers")))
          .children(names.map((n) => this.group(t, n, groups[n])))
          .child(this.scope.footer(t, "docker") ?? div()))))
      .child(panelGrip(this, "docker", t));
  }
}
