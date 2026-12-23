// Claude Code's own sub-agents (its Agent tool) for the Agents list. They run inside claude, so Herdr has no
// terminal for them: tools/claude-subagents.py reads what Claude Code writes to disk. The result is published in
// shared "agents.subs" as { [terminal]: [sub-agent] }, which the pane header (logo-pane) reads too.
import { agents, appHome, checking, exec, setShared, shared, window } from "herdr";

const EVERY = 4000;
export const subagentsHidden = () => (shared("setup.hidden") ?? []).includes("subagents");

// Each look starts a process, so look only while a Claude agent works or one of its sub-agents is still listed.
export function shouldLook(list, subs, first) {
  const claude = list.filter((a) => a.app === "claude-code" && !a.address.includes("/"));
  if (!claude.length) return Object.keys(subs).length > 0;
  return first || claude.some((a) => a.status === "working" || subs[a.address]);
}

export class SubAgents {
  constructor(cx) {
    this.first = true;
    this.busy = false;
    if (checking()) return;
    this.look(cx);
    cx.timer.every(EVERY, (cx) => this.look(cx));
  }

  publish(next) {
    if (JSON.stringify(next) !== JSON.stringify(shared("agents.subs") ?? {})) setShared("agents.subs", next);
  }

  look(cx) {
    if (this.busy || window()?.visible === false) return;
    if (subagentsHidden()) { this.first = true; return this.publish({}); }
    if (!shouldLook(agents(), shared("agents.subs") ?? {}, this.first)) return;
    this.busy = true;
    cx.spawn(async () => {
      try {
        const r = await exec("/usr/bin/python3", [`${appHome()}/tools/claude-subagents.py`], { timeout: 15000 });
        if (r.code === 0) { this.publish(JSON.parse(r.stdout)); this.first = false; }
      } catch {} finally { this.busy = false; }
    });
  }
}

// As the list's helpers look: a terminal-like entry whose parent is the agent, without a terminal of its own.
export function asHelpers(parent, program) {
  if (subagentsHidden()) return [];
  return (shared("agents.subs")?.[parent] ?? []).map((s) => ({
    address: `${parent}#${s.id}`, parent, program, name: s.name, state: "live", status: s.running ? "working" : "idle", sub: s,
  }));
}
