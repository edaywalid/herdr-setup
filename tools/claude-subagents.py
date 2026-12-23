#!/usr/bin/python3
"""Sub-agents that Claude Code runs inside its own process (its Agent tool), for the sidebar's Agents list.

Prints JSON: { "<terminal>": [{ id, name, type, model, running, started, ended, doing }] }, times in ms.
Herdr only knows helpers started with `hc run`; Claude's own ones have no terminal. Claude Code writes them to disk:
  ~/.claude/sessions/<pid>.json                             the session each running claude is in
  ~/.claude/projects/*/<session>/subagents/agent-*.meta.json  one per sub-agent; "finished" is set at its end
The terminal is HC_TERMINAL_ID in that claude's environment. Nothing is written, nothing leaves this computer.
"""
import glob, json, os, re, subprocess, time

CLAUDE = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
KEEP_FINISHED = 120  # seconds a finished sub-agent stays listed
TAIL = 64 * 1024


def load(path):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def terminals_of(pids):
    """pid -> Herdr terminal, for the pids still running in one."""
    if not pids:
        return {}
    out = subprocess.run(["/bin/ps", "eww", "-o", "pid=,command=", "-p", ",".join(map(str, pids))],
                         capture_output=True, text=True, errors="replace", timeout=10).stdout
    found = {}
    for line in out.splitlines():
        pid = re.match(r"\s*(\d+)\s", line)
        ids = re.findall(r"(?:^|\s)HC_TERMINAL_ID=(\w+)", line)
        if pid and ids:
            found[int(pid[1])] = ids[-1]
    return found


def last_tool(path):
    """The name of the last tool it called, from the end of its transcript."""
    try:
        with open(path, "rb") as f:
            f.seek(max(0, os.path.getsize(path) - TAIL))
            names = re.findall(rb'"type":"tool_use","id":"[^"]*","name":"([\w-]+)"', f.read())
        return names[-1].decode() if names else None
    except OSError:
        return None


def subagents(session, started, now):
    rows = []
    for meta in glob.glob(os.path.join(CLAUDE, "projects", "*", glob.escape(session), "subagents", "agent-*.meta.json")):
        log = meta[: -len(".meta.json")] + ".jsonl"
        try:
            st = os.stat(log)
        except OSError:
            continue
        info = load(meta)
        if not info:
            continue
        running = not info.get("finished")
        # Left unfinished by an earlier run of a resumed session: it isn't running now.
        if running and st.st_mtime * 1000 < started:
            continue
        if not running and now - st.st_mtime > KEEP_FINISHED:
            continue
        kind = info.get("agentType") or "agent"
        rows.append({
            "id": os.path.basename(log)[len("agent-"):-len(".jsonl")],
            "name": info.get("description") or kind,
            "type": kind,
            "model": info.get("model"),
            "running": running,
            "started": int(getattr(st, "st_birthtime", st.st_ctime) * 1000),
            "ended": None if running else int(st.st_mtime * 1000),
            "doing": last_tool(log) if running else None,
        })
    return sorted(rows, key=lambda r: (not r["running"], r["started"]))


def main():
    sessions = {}
    for path in glob.glob(os.path.join(CLAUDE, "sessions", "*.json")):
        s = load(path)
        if s and s.get("sessionId") and s.get("pid") and s.get("kind", "interactive") == "interactive":
            sessions[int(s["pid"])] = s
    now, out = time.time(), {}
    for pid, terminal in terminals_of(list(sessions)).items():
        s = sessions.get(pid)
        rows = subagents(s["sessionId"], s.get("startedAt", 0), now) if s else []
        if rows:
            out.setdefault(terminal, []).extend(rows)
    print(json.dumps(out))


if __name__ == "__main__":
    main()
