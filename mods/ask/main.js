import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { run, props, closeOverlay, theme, checking, spaces, knownAgents, readTextFile, appHome, home, exec, shared, setShared } from "herdr";
import { Entrance, fadeIn } from "./motion.js";

// New agent: type a task, pick the project and the agent, Enter. The agent starts in a new tab of
// that project's space (made from templates.json when it isn't open) with the task as its first
// message. Tab / shift-tab: project; ⌘1-9: agent. Opened with ⌘⇧N, or ⌃⌥Space from any app.
// "Separate worktree" (⌘W) gives the agent its own branch (agent/<task words>) and checkout, made from the
// remote's latest default branch in Herdr's worktree folder (settings.json worktrees.directory), so
// parallel agents never touch each other's files. In a folder of several repos, pick the repo.

const expand = (p) => (p?.startsWith("~") ? home() + p.slice(1) : p);
const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, "").trim().split(/\s+/).slice(0, 5).join("-").slice(0, 40).replace(/-+$/, "") || "task";
const last = (k, v) => { try { if (v === undefined) return shared(`ask.${k}`) ?? null; setShared(`ask.${k}`, v); } catch {} return null; };

export default class Ask extends View {
  init(_props, cx) {
    this.fade = new Entrance(cx);
    this.input = InputState.new({ placeholder: "What should the agent do?" });
    this.input.on("submit", (_e, cx) => this.go(cx));
    this.input.on("change", (_e, cx) => { if (this.tree) cx.notify(); });
    this.input.focus();
    cx.timer.after(300, () => this.input.focus());
    this.projects = [];
    this.agents = [];
    this.p = 0;
    this.a = 0;
    this.tree = last("worktree") === "on";
    this.repos = {}; // project folder -> [repo folders]
    this.r = 0;
    this.busy = null;
    this.error = null;
    if (checking()) return;
    cx.spawn(async (cx) => {
      let tpl = [];
      try { tpl = JSON.parse(await readTextFile(`${appHome()}/mods/templates/templates.json`)).projects ?? []; } catch {}
      const list = tpl.map((x) => ({ name: x.name, folder: expand(x.folder) }));
      for (const s of spaces()) {
        if (s.machine || !s.folder || list.some((x) => x.folder === s.folder || s.folder.startsWith(`${x.folder}/`) || x.folder.startsWith(`${s.folder}/`))) continue;
        list.push({ name: s.name, folder: s.folder });
      }
      this.projects = list;
      const active = spaces().find((s) => s.active);
      const want = last("project");
      const i = list.findIndex((x) => x.name === want);
      const j = active && active.folder !== home() ? list.findIndex((x) => active.folder === x.folder || active.folder?.startsWith(`${x.folder}/`) || x.folder.startsWith(`${active.folder}/`)) : -1;
      this.p = Math.max(0, j >= 0 ? j : i);
      try {
        this.agents = (await knownAgents()).filter((x) => x.installed && x.agent);
      } catch {}
      const k = this.agents.findIndex((x) => x.key === last("agent"));
      this.a = Math.max(0, k);
      cx.notify();
    });
  }

  space(p) {
    return spaces().find((s) => !s.machine && s.folder && s.folder !== home()
      && (s.folder === p.folder || s.folder.startsWith(`${p.folder}/`) || p.folder.startsWith(`${s.folder}/`)));
  }

  // The git repos a project holds: itself, or the main clones one level or two down (not worktrees,
  // whose .git is a file).
  loadRepos(cx, p) {
    if (!p || this.repos[p.folder]) return;
    this.repos[p.folder] = [];
    cx.spawn(async (cx) => {
      try {
        const r = await exec("/usr/bin/find", [p.folder, "-maxdepth", "3", "-name", ".git", "-type", "d", "-not", "-path", "*/node_modules/*"], { timeout: 8000 });
        this.repos[p.folder] = r.stdout.trim().split("\n").filter(Boolean).map((g) => g.replace(/\/\.git$/, "")).sort();
      } catch {}
      this.r = Math.max(0, this.repos[p.folder].findIndex((x) => x === last(`repo:${p.folder}`)));
      cx.notify();
    });
  }

  go(cx) {
    const task = this.input.value().trim();
    const p = this.projects[this.p];
    const ag = this.agents[this.a];
    if (!task || !p || !ag || this.busy) return;
    last("project", p.name);
    last("agent", ag.key);
    if (this.tree) return this.goWorktree(cx, task, p, ag);
    closeOverlay(props().overlay);
    const name = task.split(/\s+/).slice(0, 4).join(" ").slice(0, 28);
    const s = this.space(p);
    if (s) run("tab.new", { space: s.id, name, folder: p.folder, argv: ag.run, task });
    else run("space.new", { name: p.name, folder: p.folder, tab: name, argv: ag.run, task });
  }

  goWorktree(cx, task, p, ag) {
    const repo = (this.repos[p.folder] ?? [])[this.r];
    if (!repo) { this.error = "No git repo in this project"; cx?.notify(); return; }
    last(`repo:${p.folder}`, repo);
    const branch = `agent/${slug(task)}`;
    this.busy = "Making the worktree…";
    this.error = null;
    cx.notify();
    cx.spawn(async (cx) => {
      let root = "~/.herdr/worktrees";
      try { root = JSON.parse(await readTextFile(`${appHome()}/settings.json`))?.worktrees?.directory ?? root; } catch {}
      const r = await exec(`${appHome()}/tools/new-worktree.sh`, [repo, branch, root], { timeout: 60000 }).catch((e) => ({ code: 1, stderr: String(e) }));
      const dest = r.stdout?.trim().split("\n").pop();
      if (r.code !== 0 || !dest) {
        this.busy = null;
        this.error = (r.stderr || "git worktree failed").trim().split("\n").pop();
        cx.notify();
        return;
      }
      closeOverlay(props().overlay);
      run("space.new", { folder: dest, tab: slug(task).replace(/-/g, " ").slice(0, 28), argv: ag.run, task });
    });
  }

  chip(t, id, label, on, click, icon) {
    return h_flex().id(id).h(26).px(10).gap(6).items_center().rounded(13).cursor_pointer().flex_none()
      .bg(on ? t.selected : t.raised).border_1().border_color(on ? t.accent : "#00000000")
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { click(); cx.notify(); })
      .when(Boolean(icon?.icon), (el) => el.child(icon.tint ? svg(icon.icon).size(13).text_color(t.muted) : image(icon.icon).size(13)))
      .child(div().text_size(12).text_color(on ? t.foreground : t.muted).child(label));
  }

  render(_cx) {
    const t = theme();
    const np = this.projects.length;
    const proj = this.projects[this.p];
    if (this.tree && proj && !checking()) this.loadRepos(_cx, proj);
    const repos = proj ? this.repos[proj.folder] ?? [] : [];
    return fadeIn(v_flex().id("ask").size_full().p(16).gap(14)
      .on_key_down((e, cx) => {
        const k = e.keystroke;
        if (k === "escape") { closeOverlay(props().overlay); cx.stop_propagation(); }
        else if (k === "tab" && np) { this.p = (this.p + 1) % np; cx.notify(); cx.stop_propagation(); }
        else if (k === "shift-tab" && np) { this.p = (this.p - 1 + np) % np; cx.notify(); cx.stop_propagation(); }
        else if (k === "cmd-w") { this.tree = !this.tree; last("worktree", this.tree ? "on" : "off"); cx.notify(); cx.stop_propagation(); }
        else if (/^cmd-[1-9]$/.test(k ?? "")) {
          const i = Number(k.slice(4)) - 1;
          if (i < this.agents.length) { this.a = i; cx.notify(); }
          cx.stop_propagation();
        }
      })
      .child(div().text_size(15).font_semibold().text_color(t.foreground).child("New agent"))
      .child(h_flex().h(42).px(12).items_center().rounded(10).bg(t.hover).border_1().border_color(t.border)
        .child(Input.new(this.input).flex_1().h_full().text_size(14).text_color(t.foreground)))
      .child(v_flex().id("ask-mid").flex_1().min_h(0).gap(14).overflow_y_scrollbar()
      .child(v_flex().gap(6)
        .child(div().text_size(11).text_color(t.dim).child("Project · tab"))
        .child(h_flex().flex_wrap().gap(6)
          .children(this.projects.map((p, i) => this.chip(t, `pj-${i}`, p.name, i === this.p, () => { this.p = i; })))))
      .child(v_flex().gap(6)
        .child(div().text_size(11).text_color(t.dim).child("Agent · ⌘1-9"))
        .child(h_flex().flex_wrap().gap(6)
          .children(this.agents.map((a, i) => this.chip(t, `ag-${i}`, a.name, i === this.a, () => { this.a = i; }, a)))))
      .when(this.tree && repos.length > 1, (el) => el.child(v_flex().gap(6)
        .child(div().text_size(11).text_color(t.dim).child("Repo"))
        .child(h_flex().flex_wrap().gap(6)
          .children(repos.map((r, i) => this.chip(t, `rp-${i}`, r.split("/").pop(), i === this.r, () => { this.r = i; })))))))
      .child(h_flex().items_center().gap(10)
        .child(h_flex().id("ask-tree").gap(6).items_center().cursor_pointer()
          .tooltip("Its own branch and checkout, from the latest main (⌘W)")
          .on_click((_e, cx) => { this.tree = !this.tree; last("worktree", this.tree ? "on" : "off"); cx.notify(); })
          .child(div().w(22).h(12).rounded(6).bg(this.tree ? t.accent : t.raised).relative()
            .child(div().absolute().top(2).left(this.tree ? 12 : 2).size(8).rounded(4).bg(this.tree ? t.accent_foreground : t.dim)))
          .child(div().text_size(11.5).text_color(this.tree ? t.foreground : t.muted).child("Separate worktree")))
        .child(div().flex_1().truncate().text_size(11).text_color(this.error ? t.blocked : t.dim)
          .child(this.busy ?? this.error ?? (this.tree
            ? (repos.length ? `New branch agent/${slug(this.input.value()) || "…"} in ${(repos[this.r] ?? "").split("/").pop()}` : "No git repo found here")
            : proj && this.space(proj) ? "Opens a new tab in the open space" : "Opens the project's space")))
        .child(h_flex().id("ask-go").h(30).px(14).gap(6).items_center().rounded(9).bg(t.solid).cursor_pointer()
          .hover((s) => s.opacity(0.85)).on_click((_e, cx) => this.go(cx))
          .child(div().text_size(12.5).font_medium().text_color(t.solid_foreground).child("Start"))
          .child(div().text_size(11).text_color(t.solid_foreground).opacity(0.6).child("↵")))), this.fade);
  }
}
