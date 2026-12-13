// The Run button on each space. First press: an agent writes the project's run script, which then starts by
// itself. Later presses start the saved script at once. Stopping, or closing the space, ends all it started:
// tools/space-run.py does the running and the cleaning up, and labels its terminal herdr.run = running |
// failed | ended, which is what the button shows.
//
// Scripts live in ~/.config/herdr-app/run/<project>/, never in the project's own repo: run.sh for dev,
// run.staging.sh and run.prod.sh. All run the project on this computer, with that environment's settings;
// none deploys. The button is dev; the others are in the space's right-click menu. Prod asks first, and a prod
// script an agent just wrote waits to be read instead of starting by itself.

import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { appHome, checking, exec, home, knownAgents, notify, openOverlay, panes, pickFolder, readTextFile, run, setShared, shared, spaces, terminals } from "herdr";
import { place } from "./spaces.js";

const SETUP_TAB = "Set up Run";
const PENDING = "space.run-pending"; // { space id: { root, file, old, env, at } }: waiting for an agent's script
const LAST = "space.run-env";        // { space id: the environment last run there }
const PICKED = "space.run-root";     // { space id: folder }: chosen by hand for a space that sits in ~

// A project's script: a readable folder name, with a hash so /a/b and /a-b differ.
export function scriptFile(root, env = "dev") {
  let hash = 5381;
  for (const c of root) hash = ((hash * 33) ^ c.codePointAt(0)) >>> 0;
  const name = root.split("/").pop().replace(/[^\w.-]+/g, "-") || "root";
  return `${appHome()}/run/${name}-${hash.toString(16)}/run${env === "dev" ? "" : `.${env}`}.sh`;
}

const setEntry = (key, id, value) => {
  const next = { ...(shared(key) ?? {}) };
  if (value) next[id] = value; else delete next[id];
  setShared(key, next);
};

// The space's Run terminal, if any. Labels hold ids local to this computer, as these spaces' are.
const runTerminal = (id) => terminals().find((t) => t.state === "live" && t.labels?.["herdr.run"] && t.labels["herdr.space"] === id);

export function runState(id) {
  return runTerminal(id)?.labels["herdr.run"] ?? (shared(PENDING)?.[id] ? "setup" : null);
}

// The environment a space's Run terminal, waiting script or last run is for.
export function runEnv(id) {
  return runTerminal(id)?.labels["herdr.run-env"] ?? shared(PENDING)?.[id]?.env ?? shared(LAST)?.[id] ?? "dev";
}

const GOAL = {
  dev: "for local development",
  staging: "on this computer with its staging settings",
  prod: "on this computer with its production settings (production build and config)",
};

function prompt(root, file, fixing, env) {
  return [
    fixing
      ? `The script ${file} starts this project (${root}) ${GOAL[env]}, but it needs fixing. Read it, find out what is wrong${fixing.terminal ? ` (its last output: hc read ${fixing.terminal} --lines 200)` : ""}, and correct it. If it isn't clear what is wrong, ask me.`
      : `Write a bash script that starts this project (${root}) ${GOAL[env]}, and save it as ${file} (create the folder). Herdr's Run button runs it from now on.`,
    `Work out how the project starts from its README, package files, compose files and Makefile. Start everything it needs to be usable: databases, backend, frontend.`,
    ...(env === "dev" ? [] : [
      `Use the project's own ${env} setup: its env file (.env.${env} or similar), compose file, build mode or profile. If it has none, or you can't tell which is the ${env} one, ask me instead of guessing, and never fall back to another environment's settings.`,
      `The script must not deploy, push images, run migrations or seeds, or write to ${env} data by itself. If starting the app does any of that, tell me before saving the script.`,
    ]),
    `Rules for the script:`,
    `- It is run with bash from ${root}. Use absolute paths or cd, and it must work every time, not only the first.`,
    `- It stays in the foreground while the project runs. Several servers: start each with & and end with wait. No nohup, disown, setsid or tmux.`,
    `- Docker: use the project's compose file if it has one. For a plain docker run, add --label herdr.run="$HERDR_RUN_ID".`,
    `- Install dependencies only when they are missing. Never delete data, reset a database, or touch git.`,
    `- No passwords or tokens in it: read the project's own .env files.`,
    `- Do not write cleanup code: Herdr ends everything the script started.`,
    `Do not change the project's files, and do not start the project yourself: ${env === "prod" ? "I will read the script and start it" : "Herdr runs the script as soon as the file is saved"}, so write it once, complete. Then tell me in two lines what it starts and on which ports.`,
  ].join("\n");
}

async function projectRoot(space) {
  const cwd = place(space, panes());
  if (!cwd || cwd === home()) {
    const picked = shared(PICKED)?.[space.id];
    if (picked) return picked;
    const folder = await pickFolder({ prompt: "Run this project" });
    if (!folder || folder === home()) return null;
    setEntry(PICKED, space.id, folder);
    return folder;
  }
  const git = await exec("git", ["rev-parse", "--show-toplevel"], { cwd });
  return (git.code === 0 && git.stdout.trim()) || cwd;
}

function launch(id, root, file, env) {
  const old = runTerminal(id); // a failed run still on screen
  if (old) run("terminal.kill", { terminal: old.address });
  run("tab.new", { space: id, name: env === "dev" ? "Run" : `Run ${env}`, folder: root, focus: false, argv: ["python3", `${appHome()}/tools/space-run.py`, "start", file, root, env] });
}

async function askAgent(id, root, file, old, fixing, env) {
  const agents = (await knownAgents()).filter((a) => a.installed && a.agent);
  if (!agents.length) throw new Error("No coding agent is installed to write the run script.");
  setEntry(PENDING, id, { root, file, old, env, at: Date.now() });
  run("tab.new", { space: id, name: SETUP_TAB, folder: root, argv: agents[0].run, task: prompt(root, file, fixing, env) });
}

export class Runner {
  constructor(cx) {
    this.busy = new Set();    // spaces whose press is being handled, until their terminal shows
    this.failed = new Set();  // Run terminals already reported as failed
    if (checking()) return;
    cx.timer.every(1000, (cx) => this.tick(cx));
  }

  error(e) {
    notify({ title: "Couldn't run the project", body: String(e?.message ?? e), level: "error" });
  }

  tick(cx) {
    // The space menu closes at once, so what it asks for is done here.
    const request = shared("space.run-request");
    if (request) {
      setShared("space.run-request", null);
      if (request.action === "fix") this.fix(request.space, cx);
      else this.press(request.space, cx, request.env);
    }
    const sp = spaces();
    for (const s of sp) {
      const t = runTerminal(s.id);
      if (t?.labels["herdr.run"] !== "failed") { if (t) this.failed.delete(t.address); continue; }
      if (this.failed.has(t.address)) continue;
      this.failed.add(t.address);
      notify({ title: `${s.name}: run failed`, body: "Click to see why. Right-click the space to have an agent fix the script.", level: "error",
        action: { name: "pane.focus", args: { terminal: t.address } } });
    }
    for (const [id, p] of Object.entries(shared(PENDING) ?? {})) {
      const space = sp.find((s) => s.id === id);
      // The agent's tab was closed before it wrote anything: stop waiting.
      if (Date.now() - p.at > 15000 && !space?.tabs.some((b) => b.name === SETUP_TAB)) { setEntry(PENDING, id, null); continue; }
      if (!space || this.busy.has(id)) continue;
      this.work(id, cx, async () => {
        const text = await readTextFile(p.file);
        if (!text || text === p.old) return;
        if ((await exec("/bin/bash", ["-n", p.file])).code !== 0) return; // half written
        if (!shared(PENDING)?.[id]) return;
        setEntry(PENDING, id, null);
        if (p.env === "prod") notify({ title: `${space.name}: prod script ready`, body: "Read it, then right-click the space and choose Run prod.", level: "info",
          action: { name: `files-grip.open:${JSON.stringify({ path: p.file })}` } });
        else launch(id, p.root, p.file, p.env ?? "dev");
      });
    }
  }

  work(id, cx, job) {
    if (this.busy.has(id)) return;
    this.busy.add(id);
    cx.spawn(async (cx) => {
      try { await job(); } catch (e) { this.error(e); }
      this.busy.delete(id);
      cx.notify();
    });
  }

  // `sure`: the prod question was answered.
  press(id, cx, env = "dev", sure = false) {
    const t = runTerminal(id);
    if (t) {
      if (t.labels["herdr.run"] === "failed") run("pane.focus", { terminal: t.address });
      else run("terminal.kill", { terminal: t.address });
      return;
    }
    if (shared(PENDING)?.[id]) { setEntry(PENDING, id, null); return; }
    // Just started, its label not there yet: a double click must not start it twice.
    if (Date.now() - (this.last?.[id] ?? 0) < 4000) return;
    const space = spaces().find((s) => s.id === id);
    if (!space || space.machine) return;
    if (env === "prod" && !sure) {
      openOverlay({ mod: "my-confirm", kind: "dialog", frame: "none", width: 440, height: 170, props: {
        title: `Run ${space.name} with prod settings?`, detail: "It runs on this computer but can reach real production data.",
        confirm: "Run prod", command: { name: `logo-side.run-prod-${id}` } } });
      return;
    }
    this.last = { ...this.last, [id]: Date.now() };
    setEntry(LAST, id, env);
    this.work(id, cx, async () => {
      const root = await projectRoot(space);
      if (!root) return;
      const file = scriptFile(root, env);
      if (await readTextFile(file)) launch(id, root, file, env);
      else await askAgent(id, root, file, null, null, env);
    });
  }

  fix(id, cx) {
    const space = spaces().find((s) => s.id === id);
    if (!space || space.machine) return;
    const env = runEnv(id);
    this.work(id, cx, async () => {
      const root = await projectRoot(space);
      if (!root) return;
      const file = scriptFile(root, env);
      const old = await readTextFile(file);
      await askAgent(id, root, file, old, old ? { terminal: runTerminal(id)?.address } : null, env);
    });
  }

  // Run, or Stop while it runs. `size`: the icon's.
  button(t, w, size = 13) {
    if (w.machine) return null; // this computer's spaces only
    const state = runState(w.id);
    const env = state ? runEnv(w.id) : "dev";
    const [icon, color, tip] = {
      running: ["stop", t.ansi2, "Stop the project"],
      ended: ["stop", t.ansi2, "The script finished. Click to stop what it left running"],
      failed: ["play", t.blocked, "Run failed. Click to see why"],
      setup: ["spinner", t.working, "An agent is writing the run script. Click to cancel the automatic start"],
    }[state] ?? ["play", t.dim, "Run dev. Right-click for staging and prod"];
    const glyph = icon === "spinner" ? svg("mods/workspace-chrome/spinner.svg").size(size).spin(900) : svg(`mods/ports/${icon}.svg`).size(size);
    const button = h_flex().id(`space-run-${w.id}`).size(20).flex_none().items_center().justify_center().rounded(5).cursor_pointer()
      .text_color(color).hover((s) => s.bg(t.raised)).tooltip(tip).accessibility_label(tip)
      // The row selects and drags on mouse down/up: keep both from it.
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_mouse_up("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); this.press(w.id, cx); cx.notify(); })
      .child(glyph);
    // Anything but dev says so, all the time it is on.
    if (env === "dev") return button;
    return h_flex().flex_none().gap(2).items_center()
      .child(div().px(5).rounded(4).bg(t.raised).text_size(10.5).font_medium().text_color(env === "prod" ? t.blocked : t.ansi3).child(env))
      .child(button);
  }
}
