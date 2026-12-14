import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, window, checking, home, appHome, readTextFile, focused, run, panes, spaces, shared, layout } from "herdr";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";

// Whether the layout block `id` is hidden: undefined when the layout has no such block.
const hidden = (node, id) => node?.id === id ? Boolean(node.hidden)
  : (node?.children ?? []).reduce((found, c) => found ?? hidden(c, id), undefined);

import { fit } from "./fit.js";
import { Scope, inside, currentProject } from "./scope.js";

// Does a server belong to the project in `folder`? Its own folder is inside, or it runs in a Claude
// scratchpad of a session started there (/private/tmp/claude-501/-Users-me-work-x/…).
function belongs(it, folder) {
  if (inside(it.dir, folder)) return true;
  const enc = it.dir?.match(/\/claude-\d+\/([^/]+)/)?.[1];
  const want = folder.replace(/[/.]/g, "-");
  return Boolean(enc && (enc === want || enc.startsWith(`${want}-`)));
}

// Ports: the local servers you started (pnpm dev, vite, astro, python -m http.server, ...) and the
// ports Docker publishes, grouped by project. Click a line to open it in the browser; hover for
// copy URL and stop (stop asks for a second click). Apps' own ports (Spotify, Chrome...) are left out.

const REFRESH_MS = 6000;
const DOCKER = "docker"; // from PATH (OrbStack here; a stand-in in demo/)
// Programs that serve things you build; anything else counts only when it runs inside your projects.
const DEV = /^(node|bun|deno|python[\d.]*|Python|ruby|php|java|go|air|cargo|uvicorn|gunicorn|flask|rails|hugo|caddy|nginx|vite|esbuild|dotnet|beam\.smp|postgres|redis-server|mysqld|mongod)$/i;
const SKIP = /^(Spotify|Discord.*|Google Chrome.*|ControlCenter|rapportd|adb|agy|2\.\d+\.\d+|Claude.*|Herdr.*|herdr.*|hc|OrbStack.*|figma_agent|com\.docker.*)$/;

// What the command line says the server is: "astro dev", "vite", "http.server", "next dev"...
function what(cmd) {
  const c = cmd ?? "";
  const tool = c.match(/node_modules\/(?:\.pnpm\/)?(?:[^/]+\/node_modules\/)?(@?[\w.-]+)\/(?:bin|dist)/)?.[1];
  const sub = c.match(/\s(dev|start|preview|serve|watch)\b/)?.[1];
  if (tool) return [tool.replace(/@[\d.]+.*$/, ""), sub].filter(Boolean).join(" ");
  const mod = c.match(/-m\s+([\w.]+)/)?.[1];
  if (mod) return mod;
  const file = c.split(/\s+/).find((w, i) => i > 0 && !w.startsWith("-") && /\.(m?js|ts|py|rb)$/.test(w));
  return file ? file.split("/").pop() : c.split(/\s+/)[0].split("/").pop();
}

const pretty = (dir) => {
  if (!dir) return "";
  const h = home();
  if (dir.includes("/scratchpad")) return "claude scratchpad";
  return dir.startsWith(h) ? `~${dir.slice(h.length)}` : dir;
};
// ~/work/my-app/apps/web -> my-app; ~/study/semester/project/demo -> demo
function project(dir) {
  if (!dir) return "other";
  if (dir.includes("/scratchpad")) return "claude scratchpads";
  const rel = dir.startsWith(home()) ? dir.slice(home().length + 1).split("/") : [];
  if (rel[0] === "work" && rel[1]) return rel[1];
  if (rel[0] === "study") return rel[rel.length - 1] === "presentation" ? rel[rel.length - 2] : rel[Math.min(rel.length - 1, 3)] ?? "study";
  return rel[rel.length - 1] || "other";
}

// Quick commands for the project you're in: its template's non-agent tabs (projects.json) and the
// usual package.json scripts of the repo the focused terminal is in. A click runs one in a new tab.
const SCRIPTS = ["dev", "start", "test", "build", "lint", "typecheck", "storybook"];
const AGENTS = /^(claude|codex|agy|antigravity|opencode|omp|pi|cursor-agent|gemini)$/;
const expand = (p) => (p?.startsWith("~") ? home() + p.slice(1) : p);

// Running: what runs in your Herdr tabs that isn't an agent or an idle shell (dev servers, workers,
// watchers, test runs, compose…), by space, with the port it listens on when it has one. Then servers and
// containers outside Herdr (lsof, docker). Ports are a detail here, not the list.
function runningInHerdr(p) {
  const par = shared("space.parents") ?? {};
  const sp = spaces();
  const tabSpace = {};
  for (const s of sp) for (const tb of s.tabs ?? []) tabSpace[tb.id] = s;
  return panes().filter((x) => x.terminal && !x.status && !x.program?.agent && !x.program?.shell)
    .filter((x) => !p || inside(x.cwd, p.folder))
    .map((x) => {
      const s = tabSpace[x.tab];
      const parent = s && par[s.id] && sp.find((o) => o.id === par[s.id]);
      const tab = (s?.tabs ?? []).find((tb) => tb.id === x.tab);
      return { ...x, space: s, where: s ? (parent ? `${parent.name} › ${s.name}` : s.name === "~" ? "home" : s.name) : "", tabName: tab?.name };
    });
}

export default class Ports extends View {
  init(_props, cx) {
    this.items = [];
    this.loading = false;
    this.hot = null;
    this.confirm = null; // key waiting for a second click on Stop
    this.note = null;
    this.scope = new Scope();
    this.commands = [];
    this.commandsKey = null;
    if (checking()) return;
    // Polls only while the panel shows (every program run forks Herdr's large process), and at once when it shows again.
    cx.timer.every(1000, (cx) => {
      if (window()?.visible === false) return;
      if (hidden(layout(), "p-ports") === true || isCollapsed("ports")) { this.away = true; return; }
      if (this.away || Date.now() - (this.polled ?? 0) >= REFRESH_MS) { this.away = false; this.polled = Date.now(); this.refresh(cx); }
    });
    this.polled = Date.now();
    this.refresh(cx);
  }

  refresh(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      const items = [];
      try {
        const r = await exec("/usr/sbin/lsof", ["-iTCP", "-sTCP:LISTEN", "-nP", "-F", "pcn"], { timeout: 8000 });
        const byPid = {};
        let pid = null;
        for (const line of r.stdout.split("\n")) {
          const k = line[0], v = line.slice(1);
          if (k === "p") { pid = v; byPid[pid] ??= { pid, name: "", addrs: new Set() }; }
          else if (k === "c" && pid) byPid[pid].name = v;
          else if (k === "n" && pid) byPid[pid].addrs.add(v);
        }
        const pids = Object.keys(byPid).filter((p) => !SKIP.test(byPid[p].name));
        if (pids.length) {
          const [ps, cwd] = await Promise.all([
            exec("/bin/ps", ["-o", "pid=,command=", "-p", pids.join(",")], { timeout: 5000 }),
            exec("/usr/sbin/lsof", ["-a", "-d", "cwd", "-Fn", "-p", pids.join(",")], { timeout: 5000 }),
          ]);
          const cmds = {}, dirs = {};
          for (const l of ps.stdout.split("\n")) {
            const m = l.trim().match(/^(\d+)\s+(.*)$/);
            if (m) cmds[m[1]] = m[2];
          }
          let at = null;
          for (const l of cwd.stdout.split("\n")) {
            if (l[0] === "p") at = l.slice(1);
            else if (l[0] === "n" && at) dirs[at] = l.slice(1);
          }
          // Servers an agent started for itself (a preview, a test server) are the agent's business: not listed.
          const tree = {};
          try {
            const all = await exec("/bin/ps", ["-axo", "pid=,ppid=,comm="], { timeout: 5000 });
            for (const l of all.stdout.split("\n")) {
              const m = l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
              if (m) tree[m[1]] = { ppid: m[2], comm: m[3] };
            }
          } catch {}
          const AGENT = /(^|\/)(claude|codex|agy|antigravity|opencode|omp|gemini|cursor-agent|goose|amp)$/i;
          const byAgent = (pid) => {
            for (let at = tree[pid]?.ppid, n = 0; at && at !== "1" && n < 40; at = tree[at]?.ppid, n++) {
              if (AGENT.test(tree[at]?.comm ?? "")) return true;
            }
            return false;
          };
          for (const p of pids) {
            const it = byPid[p], dir = dirs[p] ?? "";
            if (byAgent(p) || dir.includes("/scratchpad") || /herdr-remote\.py/.test(cmds[p] ?? "")) continue;
            const mine = dir.startsWith(`${home()}/work`) || dir.startsWith(`${home()}/study`) || dir.includes("/scratchpad");
            if (!DEV.test(it.name) && !mine) continue;
            const ports = [...new Set([...it.addrs].map((a) => a.split(":").pop()))].sort((a, b) => a - b);
            const open = [...it.addrs].some((a) => a.startsWith("*:") || a.startsWith("0.0.0.0") || a.startsWith("[::]:"));
            items.push({ key: `p${p}`, kind: "proc", pid: p, ports, open, what: what(cmds[p] ?? it.name), dir, project: project(dir) });
          }
        }
      } catch {}
      try {
        const d = await exec(DOCKER, ["ps", "--format", '{{.Names}}\t{{.Ports}}\t{{.Label "com.docker.compose.project"}}\t{{.Label "com.docker.compose.service"}}\t{{.Label "com.docker.compose.project.working_dir"}}'], { timeout: 8000 });
        for (const line of d.stdout.trim().split("\n").filter(Boolean)) {
          const [name, ports, proj, service, wd] = line.split("\t");
          const list = [...new Set([...(ports ?? "").matchAll(/:(\d+)->(\d+)/g)].map((m) => m[1]))];
          if (list.length) items.push({ key: `d${name}`, kind: "docker", name, ports: list, what: service || name, project: proj || "docker", dir: wd || "" });
        }
      } catch {}
      this.items = items;
      await this.loadCommands();
      this.loading = false;
      cx.notify();
    });
  }

  async loadCommands() {
    const p = currentProject();
    const cwd = focused()?.cwd ?? null;
    const key = `${p?.folder}|${cwd}`;
    if (key === this.commandsKey) return;
    this.commandsKey = key;
    const list = [];
    if (!p) { this.commands = list; return; }
    // Where to look for package.json scripts: the repo the focused terminal is in, then the template's folders.
    const roots = [];
    try {
      const tpl = JSON.parse(await readTextFile(`${appHome()}/projects.json`)).projects ?? [];
      const proj = tpl.find((x) => inside(expand(x.folder), p.folder) || inside(p.folder, expand(x.folder)));
      for (const tab of proj?.tabs ?? []) {
        if (tab.folder) roots.push(expand(tab.folder));
        if (!tab.argv?.length || AGENTS.test(tab.argv[0])) continue;
        list.push({ name: tab.name || tab.argv.join(" "), argv: tab.argv, folder: expand(tab.folder ?? proj.folder) });
      }
      if (proj) roots.push(expand(proj.folder));
    } catch {}
    if (cwd && inside(cwd, p.folder)) {
      try {
        const top = (await exec("/usr/bin/git", ["-C", cwd, "rev-parse", "--show-toplevel"], { timeout: 4000 })).stdout.trim();
        roots.unshift(top || cwd);
      } catch {}
    }
    const seen = new Set();
    for (const root of roots) {
      if (seen.has(root)) continue;
      seen.add(root);
      try {
        const text = await readTextFile(`${root}/package.json`);
        if (!text) continue;
        const pkg = JSON.parse(text);
        const lock = async (f) => (await exec("/bin/test", ["-e", `${root}/${f}`])).code === 0;
        const pm = (await lock("pnpm-lock.yaml")) ? "pnpm" : (await lock("yarn.lock")) ? "yarn" : (await lock("bun.lockb")) || (await lock("bun.lock")) ? "bun" : "npm";
        // Label by repo only when the project has more than one place with scripts.
        const repo = seen.size > 1 || root !== roots.find((r) => r) ? root.split("/").pop() : null;
        for (const name of SCRIPTS) {
          if (!pkg.scripts?.[name]) continue;
          if (list.some((c) => c.folder === root && (c.argv.at(-1) === name || c.name === name))) continue;
          list.push({ name, repo: root === p.folder ? null : repo, argv: pm === "npm" ? ["npm", "run", name] : [pm, name], folder: root });
        }
      } catch {}
    }
    // One repo only: no need to repeat its name on every button.
    if (new Set(list.map((c) => c.folder)).size <= 1) for (const c of list) c.repo = null;
    this.commands = list;
  }

  runCommand(cx, c) {
    run("tab.new", { name: c.repo ? `${c.repo} ${c.name}` : c.name, folder: c.folder, argv: c.argv, focus: false });
    this.note = `Started ${c.name} in a new tab`;
    cx.notify();
    cx.timer.after(2500, (cx) => { this.note = null; cx.notify(); });
    cx.timer.after(3000, (cx) => this.refresh(cx));
  }

  openUrl(url) {
    exec("/usr/bin/open", [url]);
  }

  url(it) {
    return `http://localhost:${it.ports[0]}`;
  }

  stop(cx, it) {
    if (this.confirm !== it.key) {
      this.confirm = it.key;
      cx.notify();
      cx.timer.after(3000, (cx) => { if (this.confirm === it.key) { this.confirm = null; cx.notify(); } });
      return;
    }
    this.confirm = null;
    cx.spawn(async (cx) => {
      if (it.kind === "docker") await exec(DOCKER, ["stop", it.name], { timeout: 60000 });
      else await exec("/bin/kill", ["-TERM", it.pid]);
      cx.timer.after(800, (cx) => this.refresh(cx));
    });
  }

  // One program running in a Herdr tab: its icon and name, what it says it's doing, the port it serves.
  runRow(t, x) {
    const port = this.items.find((it) => it.kind === "proc" && it.dir && x.cwd && (it.dir === x.cwd || it.dir.startsWith(`${x.cwd}/`)));
    const key = `hr-${x.terminal}`;
    const hot = this.hot === key;
    const label = x.name || (x.tabName && !/^\d+$/.test(x.tabName) ? x.tabName : null) || x.title || x.program?.name;
    return h_flex().id(key).h(30).px(6).gap(8).items_center().rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover)).tooltip(`${x.title || x.program?.name} · ${(x.cwd ?? "").replace(home(), "~")}`)
      .on_hover((h, cx) => { this.hot = h ? key : this.hot === key ? null : this.hot; cx.notify(); })
      .on_click(() => run("pane.focus", { pane: x.pane }))
      .child(div().size(6).flex_none().rounded(3).bg(t.ansi2)) // static: a native .loop() redraws the whole window at 30 fps
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().text_size(12).text_color(t.foreground).child(label))
        .child(div().truncate().text_size(10.5).text_color(t.dim).child(x.program?.name ?? "")))
      .when(Boolean(port) && !hot, (el) => el.child(div().flex_none().text_size(11).text_color(t.accent).child(`:${port.ports[0]}`)))
      .when(hot, (el) => el
        .when(Boolean(port), (r) => r.child(this.icon(t, `ho-${key}`, "open.svg", `Open :${port.ports[0]}`, () => this.openUrl(this.url(port)))))
        .child(this.icon(t, `hs-${key}`, "stop.svg", "Stop it (Ctrl-C)", () => exec(`${home()}/.local/bin/hc`, ["interrupt", x.terminal]), t.blocked)));
  }

  icon(t, id, file, tip, action, color) {
    return h_flex().id(id).size(22).flex_none().rounded(6).justify_center().items_center().cursor_pointer()
      .tooltip(tip).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(svg(`mods/ports/${file}`).size(11).text_color(color ?? t.muted));
  }

  row(t, it) {
    const hot = this.hot === it.key;
    const asking = this.confirm === it.key;
    return h_flex().id(it.key).gap(8).items_center().h(26).px(6).rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .tooltip(it.kind === "docker" ? `${it.name} (Docker)` : `${pretty(it.dir)} · pid ${it.pid}${it.open ? " · reachable from other devices" : ""}`)
      .on_hover((h, cx) => { if (h) this.hot = it.key; else if (this.hot === it.key) this.hot = null; cx.notify(); })
      .on_click(() => this.openUrl(this.url(it)))
      .when(it.kind === "docker", (el) => el.child(svg("mods/docker-watch/docker.svg").size(12).flex_none().text_color(t.dim)))
      .child(div().w(44).flex_none().text_size(12).font_medium().text_color(it.kind === "docker" ? t.muted : t.accent)
        .child(`:${it.ports[0]}`))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(it.what))
      .when(!hot && !asking, (el) => el
        // Its other ports, written out (mailpit: :28025 is its web inbox); click one to open it.
        .children(it.ports.slice(1, 3).map((port) => div().id(`po-${it.key}-${port}`).flex_none().text_size(11).text_color(t.dim)
          .cursor_pointer().hover((st) => st.text_color(t.accent)).tooltip(`Open http://localhost:${port}`)
          .on_click((_e, cx) => { cx.stop_propagation(); this.openUrl(`http://localhost:${port}`); }).child(`:${port}`)))
        .when(it.ports.length > 3, (r) => r.child(div().flex_none().text_size(11).text_color(t.dim).child(`+${it.ports.length - 3}`)))
        .when(Boolean(it.open), (r) => r.child(div().flex_none().px(5).rounded(4).bg(t.raised).text_size(9.5).text_color(t.ansi3)
          .tooltip("Reachable from other devices on your network (it listens on all addresses)").child("LAN"))))
      .when(hot || asking, (el) => el
        .child(this.icon(t, `cp-${it.key}`, "copy.svg", "Copy URL", (cx) => { cx.write_to_clipboard(this.url(it)); this.note = `Copied ${this.url(it)}`; cx.notify(); cx.timer.after(2000, (cx) => { this.note = null; cx.notify(); }); }))
        .child(this.icon(t, `op-${it.key}`, "open.svg", "Open in your browser", () => this.openUrl(this.url(it))))
        // Stop asks first ("Stop?"). Agents' own servers aren't listed, so they can't be stopped from here.
        .child(asking
          ? h_flex().id(`sure-${it.key}`).h(22).px(8).rounded(6).items_center().bg(t.blocked).cursor_pointer()
            .on_click((_e, cx) => { cx.stop_propagation(); this.stop(cx, it); })
            .child(div().text_size(11).font_medium().text_color(t.background).child("Stop?"))
          : this.icon(t, `st-${it.key}`, "stop.svg", it.kind === "docker" ? "Stop this container (docker stop, data kept)"
            : `Stop this server (asks the process to quit, pid ${it.pid})`, (cx) => this.stop(cx, it))));
  }

  body() {
    const t = theme();
    if (isCollapsed("ports")) return collapsedPanel(this, "ports", "Running", t);
    const p = this.scope.project();
    const running = runningInHerdr(p);
    // Servers already shown under their Herdr tab don't repeat below.
    const claimed = (it) => it.kind === "proc" && running.some((x) => x.cwd && it.dir && (it.dir === x.cwd || it.dir.startsWith(`${x.cwd}/`)));
    const items = this.items.filter((it) => (!p || belongs(it, p.folder)) && !this.scope.isHidden(it.project) && !claimed(it));
    const runGroups = {};
    for (const x of running) (runGroups[x.where] ??= []).push(x);
    const groups = {};
    for (const it of items) (groups[it.project] ??= []).push(it);
    const names = Object.keys(groups).sort((a, b) => {
      const da = groups[a].every((x) => x.kind === "docker"), db = groups[b].every((x) => x.kind === "docker");
      return da !== db ? (da ? 1 : -1) : a.localeCompare(b);
    });
    for (const n of names) groups[n].sort((a, b) => a.ports[0] - b.ports[0]);
    return v_flex().relative().size_full().px(12).pb(12)
      .child(h_flex().h(32).flex_none().px(2).gap(6).items_center()
        .child(panelTitle("ports", "Running", t))
        .child(this.scope.chip(t, "ports"))
        .child(div().text_size(12).text_color(t.dim).child(running.length ? `${running.length} running` : ""))
        .child(div().flex_1())
        .child(h_flex().id("ports-refresh").size(24).rounded(6).justify_center().items_center().cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.refresh(cx))
          .child(this.loading
            ? svg("mods/ports/spinner.svg").size(12).text_color(t.dim).spin(900)
            : svg("mods/ports/refresh.svg").size(12).text_color(t.dim))))
      .when(Boolean(this.note), (el) => el.child(div().px(2).pb(4).text_size(11).text_color(t.accent).child(this.note)))
      .child(v_flex().id("ports-list").flex_1().overflow_y_scrollbar().child(fit("ports", 48 + (this.note ? 20 : 0), v_flex().gap(10)
        .when(this.commands.length > 0 && Boolean(p), (el) => el.child(h_flex().flex_wrap().gap(6).px(4)
          .children(this.commands.map((c, i) => {
            // A dev server already serving from that folder: show its port, and open it rather than start another.
            const live = /^(dev|start|preview|.* dev)$/.test(c.name)
              ? this.items.find((it) => it.kind === "proc" && belongs(it, c.folder)) : null;
            return h_flex().id(`run-${i}`).h(24).pl(7).pr(9).gap(5).items_center().rounded(12)
              .bg(live ? t.selected : t.raised).cursor_pointer().hover((s) => s.bg(t.hover))
              .tooltip(live ? `Running on :${live.ports[0]}. Click to open it.` : `${c.argv.join(" ")} in ${c.folder.replace(home(), "~")}`)
              .on_click((_e, cx) => (live ? this.openUrl(this.url(live)) : this.runCommand(cx, c)))
              .child(live ? div().size(6).rounded(3).bg(t.ansi2) : svg("mods/ports/play.svg").size(9).text_color(t.ansi2))
              .child(div().text_size(11.5).text_color(t.foreground).child(c.repo ? `${c.repo}: ${c.name}` : c.name))
              .when(Boolean(live), (el) => el.child(div().text_size(11).text_color(t.dim).child(`:${live.ports[0]}`)));
          }))))
        .children(Object.keys(runGroups).sort().map((g) => v_flex().gap(1)
          .child(div().px(6).h(20).text_size(11.5).text_color(t.dim).child(g))
          .children(runGroups[g].map((x) => this.runRow(t, x)))))
        .when(items.length > 0, (el) => el.child(div().px(6).pt(running.length ? 6 : 0).text_size(10.5).font_semibold().text_color(t.dim)
          .tooltip("Servers you started outside Herdr's tabs, and Docker containers")
          .child(running.length ? "OUTSIDE HERDR" : "NOTHING RUNNING IN YOUR TABS · OUTSIDE HERDR:")))
        .when(!items.length && !running.length && this.loading && !this.items.length, (el) => el.child(div().px(6).text_size(12).text_color(t.dim).child("Loading…")))
        .when(!items.length && !running.length && !this.loading, (el) => el.child(div().px(6).text_size(12).text_color(t.dim)
          .child(p ? `Nothing running in ${p.name}` : "Nothing running")))
        .children(names.map((n) => v_flex().gap(1)
          .child(h_flex().id(`pg-${n}`).px(6).h(20).items_center().rounded(6)
            .on_hover((h, cx) => { this.hotGroup = h ? n : this.hotGroup === n ? null : this.hotGroup; cx.notify(); })
            .child(div().flex_1().text_size(11.5).text_color(t.dim).child(n))
            .when(this.hotGroup === n, (el) => el.child(this.icon(t, `ph-${n}`, "eye-off.svg", "Hide this group", (cx) => { this.scope.hide(n); cx.notify(); }))))
          .children(groups[n].map((it) => this.row(t, it)))))
        .child(this.scope.footer(t, "ports") ?? div()))))
      .child(panelGrip(this, "ports", t));
  }

  render(cx) {
    return panelFade(this, "ports", this.body(), cx);
  }
}
