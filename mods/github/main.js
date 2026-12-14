import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, window, checking, home, run, spaces, knownAgents, appHome, readTextFile } from "herdr";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";
import { fit } from "./fit.js";
import { Scope, inside } from "./scope.js";

// GitHub: pull requests waiting for your review and your own open ones, across every repo, with
// checks (pass / fail / running) and review state. Click to open on GitHub; hover for copy link and
// "Review with an agent" (a Claude tab in that repo's local checkout, asked to review the PR).

const GH = "gh"; // from PATH: the real one here, a stand-in in demo/
const REFRESH_MS = 3 * 60 * 1000;
const QUERY = `{
  viewer { pullRequests(states: OPEN, first: 30, orderBy: {field: UPDATED_AT, direction: DESC}) { nodes {
    number title url isDraft updatedAt reviewDecision repository { nameWithOwner name }
    commits(last: 1) { nodes { commit { statusCheckRollup { state } } } } } } }
  search(query: "is:pr is:open review-requested:@me archived:false", type: ISSUE, first: 20) { nodes { ... on PullRequest {
    number title url isDraft updatedAt author { login } repository { nameWithOwner name }
    commits(last: 1) { nodes { commit { statusCheckRollup { state } } } } } } }
}`;

const ago = (iso) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  return `${Math.round(s / 86400)}d`;
};
const checks = (pr) => {
  const st = pr.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state;
  return st === "SUCCESS" ? "pass" : st === "FAILURE" || st === "ERROR" ? "fail" : st === "PENDING" || st === "EXPECTED" ? "run" : null;
};

export default class GitHub extends View {
  init(_props, cx) {
    this.mine = [];
    this.review = [];
    this.error = null;
    this.loading = false;
    this.hot = null;
    this.note = null;
    this.repos = {}; // "Owner/name" -> local folder
    this.folded = {};
    this.scope = new Scope();
    try { this.folded = JSON.parse(localStorage.getItem("folded") ?? "{}"); } catch {}
    if (checking()) return;
    this.scanRepos(cx);
    this.refresh(cx);
    cx.timer.every(REFRESH_MS, (cx) => { if (window()?.visible !== false) this.refresh(cx); });
  }

  // Local checkouts under ~/work and ~/study, by their GitHub remote (a folder named like the repo wins).
  scanRepos(cx) {
    cx.spawn(async (cx) => {
      const script = 'setopt nullglob; for d in "$HOME"/work/*/ "$HOME"/work/*/*/ "$HOME"/study/*/ "$HOME"/study/*/*/ "$HOME"/study/*/*/*/*/; do '
        + '[ -e "$d/.git" ] && u=$(git -C "$d" remote get-url origin 2>/dev/null) && printf "%s\\t%s\\n" "${d%/}" "$u"; done';
      try {
        const r = await exec("/bin/zsh", ["-c", script], { timeout: 20000 });
        const repos = {};
        for (const line of r.stdout.trim().split("\n")) {
          const [dir, url] = line.split("\t");
          const m = url?.match(/github\.com[:/](.+?)(?:\.git)?$/);
          if (!m) continue;
          const name = m[1], base = dir.split("/").pop();
          if (!repos[name] || base === name.split("/")[1]) repos[name] = dir;
          (this.allDirs ??= {})[name] = [...(this.allDirs?.[name] ?? []), dir];
        }
        this.repos = repos;
      } catch {}
      cx.notify();
    });
  }

  refresh(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await exec(GH, ["api", "graphql", "-f", `query=${QUERY}`], { timeout: 30000 });
        if (r.code !== 0) throw new Error(/auth|login/i.test(r.stderr) ? "Run `gh auth login`" : (r.stderr || "gh failed").trim().split("\n")[0]);
        const d = JSON.parse(r.stdout).data;
        this.mine = d.viewer.pullRequests.nodes;
        this.review = d.search.nodes.filter((p) => p?.number);
        this.loaded = true;
        this.error = null;
      } catch (e) {
        this.error = String(e?.message ?? e).split("\n")[0];
      }
      this.loading = false;
      cx.notify();
    });
  }

  // The agents installed here (programs.json entries with `run`), for the review picker.
  loadAgents(cx) {
    if (this.agents) return;
    this.agents = [];
    cx.spawn(async (cx) => {
      try { this.agents = (await knownAgents()).filter((a) => a.installed && a.agent); } catch {}
      cx.notify();
    });
  }

  reviewWithAgent(cx, pr, agent) {
    this.picking = null;
    try { localStorage.setItem("review-agent", agent.key); } catch {}
    cx.spawn(async () => {
      const dir = this.repos[pr.repository.nameWithOwner];
      const claude = agent.run;
      const task = `Review GitHub pull request ${pr.url} ("${pr.title}"). Use gh to read the diff and the discussion. `
        + "List real problems first (bugs, security, missing tests), most serious first, then smaller notes. Don't change files or post anything.";
      const folder = dir ?? home();
      const space = spaces().find((s) => !s.machine && s.folder && s.folder !== home() && (folder === s.folder || folder.startsWith(`${s.folder}/`)));
      const name = `${agent.name} review #${pr.number}`;
      if (space) run("tab.new", { space: space.id, name, folder, argv: claude, task });
      else run("space.new", { name: pr.repository.name, folder, tab: name, argv: claude, task });
    });
  }

  // The PR's branch in its own worktree (tools/pr-worktree.sh), opened as a space: the repo's own
  // checkout, and any agent working in it, is never switched.
  checkout(cx, pr) {
    const dir = this.repos[pr.repository.nameWithOwner];
    if (!dir || this.busy) return;
    this.busy = pr.url;
    this.note = `Checking out #${pr.number}…`;
    cx.notify();
    cx.spawn(async (cx) => {
      let root = "~/.herdr/worktrees";
      try { root = JSON.parse(await readTextFile(`${appHome()}/settings.json`))?.worktrees?.directory ?? root; } catch {}
      const r = await exec(`${appHome()}/tools/pr-worktree.sh`, [dir, String(pr.number), root], { timeout: 120000 })
        .catch((e) => ({ code: 1, stderr: String(e) }));
      const dest = r.stdout?.trim().split("\n").pop();
      this.busy = null;
      if (r.code === 0 && dest) {
        const open = spaces().find((s) => s.folder === dest);
        if (open) run("space.select", { id: open.id });
        else run("space.new", { name: `${pr.repository.name} #${pr.number}`, folder: dest });
        this.note = null;
      } else {
        this.note = (r.stderr || "checkout failed").trim().split("\n").pop().slice(0, 80);
        cx.timer.after(6000, (cx) => { this.note = null; cx.notify(); });
      }
      cx.notify();
    });
  }

  icon(t, id, file, tip, action) {
    return h_flex().id(id).size(22).flex_none().rounded(6).justify_center().items_center().cursor_pointer()
      .tooltip(tip).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(svg(`mods/github/${file}`).size(11).text_color(t.muted));
  }

  row(t, pr, kind) {
    const key = `${kind}-${pr.url}`;
    const hot = this.hot === key;
    const c = checks(pr);
    const color = c === "fail" ? t.blocked : c === "run" ? t.ansi3 : c === "pass" ? t.ansi2 : t.dim;
    const approved = pr.reviewDecision === "APPROVED", changes = pr.reviewDecision === "CHANGES_REQUESTED";
    const sub = kind === "review" ? `${pr.repository.name} · ${pr.author?.login ?? ""}` : pr.repository.name;
    return h_flex().id(key).gap(8).items_center().h(38).px(6).rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .tooltip(`${pr.repository.nameWithOwner} #${pr.number}${c ? ` · checks ${c === "pass" ? "passed" : c === "fail" ? "failed" : "running"}` : ""}${approved ? " · approved" : changes ? " · changes requested" : ""}`)
      .on_hover((h, cx) => { if (h) this.hot = key; else if (this.hot === key) this.hot = null; cx.notify(); })
      .on_click(() => exec("/usr/bin/open", [pr.url]))
      // Checks running: a slow two-step blink (.frames, 2 redraws a second), not a 30 fps .loop() fade.
      .child(c === "run" ? div().w(6).flex_none().text_size(9).line_height(6).text_color(color).frames(["●", "○"], 500).child("●")
        : div().size(6).flex_none().rounded(3).bg(color))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().text_size(12).text_color(pr.isDraft ? t.muted : t.foreground).child(pr.title))
        .child(div().truncate().text_size(11).text_color(t.dim).child(`#${pr.number} · ${sub}${pr.isDraft ? " · draft" : ""}`)))
      .when(!hot, (el) => el
        .when(approved || changes, (r) => r.child(div().flex_none().text_size(10.5).text_color(approved ? t.ansi2 : t.blocked).child(approved ? "approved" : "changes")))
        .child(div().w(26).flex_none().text_right().text_size(11).text_color(t.dim).child(ago(pr.updatedAt))))
      .when(hot, (el) => el
        .child(this.icon(t, `cp-${key}`, "copy.svg", "Copy link", (cx) => {
          cx.write_to_clipboard(pr.url);
          this.note = "Link copied";
          cx.notify();
          cx.timer.after(1500, (cx) => { this.note = null; cx.notify(); });
        }))
        .when(Boolean(this.repos[pr.repository.nameWithOwner]), (r) => r.child(this.icon(t, `co-${key}`, "branch.svg",
          "Check out in its own worktree (opens as a space)", (cx) => this.checkout(cx, pr))))
        .child(this.icon(t, `hd-${key}`, "eye-off.svg", `Hide ${pr.repository.name}`, (cx) => { this.scope.hide(pr.repository.nameWithOwner); cx.notify(); }))
        .child(this.icon(t, `ag-${key}`, "agent.svg", this.repos[pr.repository.nameWithOwner] ? "Review with an agent: pick which" : "Review with an agent (no local checkout found)",
          (cx) => { this.picking = this.picking === pr.url ? null : pr.url; this.loadAgents(cx); cx.notify(); })));
  }

  // "Review with": one chip per installed agent, the one used last first.
  picker(t, pr) {
    let last = null;
    try { last = localStorage.getItem("review-agent"); } catch {}
    const list = [...(this.agents ?? [])].sort((a, b) => (b.key === last) - (a.key === last));
    return h_flex().id(`pick-${pr.url}`).flex_wrap().gap(5).px(18).pb(6).items_center()
      .child(div().text_size(11).text_color(t.dim).mr(2).child("Review with"))
      .when(!this.agents?.length, (el) => el.child(div().text_size(11).text_color(t.dim).child(this.agents ? "No agents installed" : "…")))
      .children(list.map((a, i) => h_flex().id(`pa-${pr.url}-${a.key}`).h(22).px(8).gap(5).items_center().rounded(11).cursor_pointer()
        .bg(i === 0 && a.key === last ? t.selected : t.raised).hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { cx.stop_propagation(); this.reviewWithAgent(cx, pr, a); cx.notify(); })
        .when(Boolean(a.icon), (el) => el.child(a.tint ? svg(a.icon).size(11).text_color(t.muted) : image(a.icon).size(11)))
        .child(div().text_size(11).text_color(t.foreground).child(a.name))))
      .child(div().id(`pc-${pr.url}`).text_size(11).text_color(t.dim).cursor_pointer().ml(2).child("cancel")
        .on_click((_e, cx) => { cx.stop_propagation(); this.picking = null; cx.notify(); }));
  }

  group(t, id, label, list) {
    const folded = this.folded[id] ?? false;
    return v_flex().gap(1)
      .child(h_flex().id(`grp-${id}`).h(22).px(4).gap(6).items_center().rounded(6).cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => {
          this.folded[id] = !folded;
          try { localStorage.setItem("folded", JSON.stringify(this.folded)); } catch {}
          cx.notify();
        })
        .child(svg(`mods/files-grip/chevron-${folded ? "right" : "down"}.svg`).size(10).text_color(t.dim))
        .child(div().text_size(11.5).text_color(t.dim).child(label))
        .child(div().text_size(11.5).text_color(t.dim).opacity(0.7).child(String(list.length))))
      .when(!folded, (el) => el
        .when(!list.length, (r) => r.child(div().px(6).py(4).text_size(12).text_color(t.dim).child(this.loaded || this.error ? "None" : "Loading…")))
        .children(list.flatMap((pr) => this.picking === pr.url ? [this.row(t, pr, id), this.picker(t, pr)] : [this.row(t, pr, id)])));
  }

  body() {
    const t = theme();
    if (isCollapsed("github")) return collapsedPanel(this, "github", "GitHub", t);
    const p = this.scope.project();
    const keep = (pr) => !this.scope.isHidden(pr.repository.nameWithOwner)
      && (!p || (this.allDirs?.[pr.repository.nameWithOwner] ?? []).some((d) => inside(d, p.folder)));
    const review = this.review.filter(keep), mine = this.mine.filter(keep);
    const failing = mine.filter((x) => checks(x) === "fail").length;
    return v_flex().relative().size_full().px(12).pb(12)
      .child(h_flex().h(32).flex_none().px(2).gap(6).items_center()
        .child(panelTitle("github", "GitHub", t))
        .child(this.scope.chip(t, "github"))
        .when(review.length > 0, (el) => el.child(div().text_size(12).text_color(t.accent).child(`${review.length} to review`)))
        .when(failing > 0, (el) => el.child(div().text_size(12).text_color(t.blocked).child(`${failing} failing`)))
        .child(div().flex_1())
        .when(Boolean(this.note), (el) => el.child(div().text_size(11).text_color(t.accent).child(this.note)))
        .child(h_flex().id("gh-refresh").size(24).rounded(6).justify_center().items_center().cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.refresh(cx))
          .child(this.loading
            ? svg("mods/github/spinner.svg").size(12).text_color(t.dim).spin(900)
            : svg("mods/github/refresh.svg").size(12).text_color(t.dim))))
      .when(Boolean(this.error), (el) => el.child(div().px(2).pb(6).text_size(11.5).text_color(t.dim).child(this.error)))
      .child(v_flex().id("gh-list").flex_1().overflow_y_scrollbar()
        .child(fit("github", 48 + (this.error ? 20 : 0), v_flex().gap(10)
          .child(this.group(t, "review", "Waiting for your review", review))
          .child(this.group(t, "mine", "Your pull requests", mine))
          .child(this.scope.footer(t, "github") ?? div()))))
      .child(panelGrip(this, "github", t));
  }

  render(cx) {
    return panelFade(this, "github", this.body(), cx);
  }
}
