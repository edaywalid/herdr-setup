// Claude Code's sub-agents: the reader script on a made-up ~/.claude, and what the list does with it.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { state } from "herdr";
import { shouldLook, asHelpers } from "./subagents.js";

const dir = mkdtempSync(join(tmpdir(), "subs-"));
const child = spawn(process.execPath, ["-e", "console.log(1); setTimeout(() => {}, 30000)"], { env: { HC_TERMINAL_ID: "t9z" } });
await new Promise((resolve) => child.stdout.once("data", resolve)); // running, so ps shows its own environment
try {
  const subs = join(dir, "projects/-x/sess/subagents");
  mkdirSync(subs, { recursive: true });
  mkdirSync(join(dir, "sessions"));
  const started = Date.now() - 60000;
  writeFileSync(join(dir, `sessions/${child.pid}.json`), JSON.stringify({ pid: child.pid, sessionId: "sess", startedAt: started, kind: "interactive" }));
  const add = (id, meta, ageSeconds) => {
    writeFileSync(join(subs, `agent-${id}.meta.json`), JSON.stringify({ agentType: "Explore", description: id, ...meta }));
    const log = join(subs, `agent-${id}.jsonl`);
    writeFileSync(log, '{"content":[{"type":"tool_use","id":"toolu_1","name":"Grep","input":{}}]}\n');
    const at = Date.now() / 1000 - ageSeconds;
    utimesSync(log, at, at);
  };
  add("running", {}, 5);
  add("just-done", { finished: true }, 30);
  add("long-done", { finished: true }, 600);
  add("left-over", {}, 3600);
  if (process.platform === "darwin") {
    const out = JSON.parse(execFileSync("/usr/bin/python3", [new URL("../../tools/claude-subagents.py", import.meta.url).pathname],
      { env: { ...process.env, CLAUDE_CONFIG_DIR: dir }, encoding: "utf8" }));
    assert.deepEqual(out.t9z?.map((s) => [s.id, s.running, s.doing]), [["running", true, "Grep"], ["just-done", false, null]]);
  }
} finally {
  child.kill();
  rmSync(dir, { recursive: true, force: true });
}

const claude = (status) => ({ address: "t1", app: "claude-code", status });
assert.equal(shouldLook([claude("idle")], {}, false), false, "nothing works: no process is started");
assert.equal(shouldLook([claude("idle")], {}, true), true, "the first look");
assert.equal(shouldLook([claude("working")], {}, false), true);
assert.equal(shouldLook([claude("idle")], { t1: [{}] }, false), true, "a sub-agent outlives its parent's turn");
assert.equal(shouldLook([{ ...claude("working"), address: "vps/t1" }], {}, false), false, "another machine's agent");

state.shared["agents.subs"] = { t1: [{ id: "a", name: "Review", running: true }, { id: "b", name: "Old", running: false }] };
assert.deepEqual(asHelpers("t1", null).map((h) => [h.address, h.status]), [["t1#a", "working"], ["t1#b", "idle"]]);
state.shared["setup.hidden"] = ["subagents"];
assert.deepEqual(asHelpers("t1", null), []);
