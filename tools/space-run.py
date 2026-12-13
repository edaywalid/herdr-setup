#!/usr/bin/env python3
"""Runs a project's saved run script for the sidebar's Run button, and frees what it used afterwards.

  space-run.py start <script> <project folder> [dev|staging|prod]     in a Herdr terminal (the "Run" tab)

`start` runs the script in this terminal and leaves a detached watcher behind. Once `start` is gone, for
whatever reason (Stop, Ctrl+C, its tab or space closed, a crash), the watcher ends:
  - every process the script started, also ones that went to the background (tracked by process tree while
    running, plus the HERDR_RUN_ID variable they inherit);
  - Docker containers that started during the run and belong to it: labelled herdr.run=<id>, or from a compose
    file inside the project folder. They are stopped, never removed: data and volumes stay.
Nothing that was already running before Run is touched. Log: run/watch.log.

The terminal carries the label herdr.run = running | failed | ended, which the button reads.
"""
import json, os, shutil, signal, subprocess, sys, time, uuid

APP = os.environ.get("HERDR_APP_HOME") or os.path.expanduser("~/.config/herdr-app")
LOG = os.path.join(APP, "run", "watch.log")
GRACE = 8  # seconds between asking processes to stop and forcing them
ENV = {**os.environ, "LC_ALL": "C"}


def log(*words):
    with open(LOG, "a") as f:
        print(time.strftime("%F %T"), *words, file=f)


def out(*cmd, timeout=15):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, errors="replace", timeout=timeout, env=ENV, stdin=subprocess.DEVNULL)
        return r.stdout if r.returncode == 0 else ""
    except (OSError, subprocess.TimeoutExpired):
        return ""


def processes():
    """pid -> (parent pid, start time). The start time tells a reused pid from the original."""
    table = {}
    for line in out("/bin/ps", "-axo", "pid=,ppid=,stat=,lstart=").splitlines():
        w = line.split(None, 3)
        if len(w) == 4 and not w[2].startswith("Z"):
            table[int(w[0])] = (int(w[1]), w[3].strip())
    return table


def below(table, roots):
    """The processes under `roots`, at any depth (roots not included)."""
    kids = {}
    for pid, (parent, _) in table.items():
        kids.setdefault(parent, []).append(pid)
    found, todo = set(), list(roots)
    while todo:
        for kid in kids.get(todo.pop(), []):
            if kid not in found:
                found.add(kid)
                todo.append(kid)
    return found


def marked(run_id):
    """Processes that inherited this run's HERDR_RUN_ID."""
    want = f"HERDR_RUN_ID={run_id}"
    pids = set()
    for line in out("/bin/ps", "-axEww", "-o", "pid=,command=").splitlines():
        if want in line.split():
            pids.add(int(line.split(None, 1)[0]))
    return pids


def containers():
    """Running containers: id -> (its run label, its compose folder)."""
    docker = shutil.which("docker")
    if not docker:
        return {}
    fmt = '{{.ID}}\t{{.Label "herdr.run"}}\t{{.Label "com.docker.compose.project.working_dir"}}'
    rows = [l.split("\t") for l in out(docker, "ps", "--no-trunc", "--format", fmt).splitlines()]
    return {r[0]: (r[1], r[2]) for r in rows if len(r) == 3}


def started(run_id, folder, before):
    """Containers this run started."""
    root = os.path.realpath(folder)
    mine = []
    for cid, (label, compose) in containers().items():
        inside = compose and (os.path.realpath(compose) + "/").startswith(root + "/")
        if label == run_id or (cid not in before and inside):
            mine.append(cid)
    return mine


def label(value, *more):
    terminal = os.environ.get("HC_TERMINAL_ID")
    if terminal:
        out("hc", "label", terminal, f"herdr.run={value}", *more)


def start(script, folder, env="dev"):
    run_id = uuid.uuid4().hex
    folder = os.path.abspath(folder)
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    spec = {"pid": os.getpid(), "started": processes()[os.getpid()][1], "id": run_id, "folder": folder,
            "before": list(containers()), "terminal": os.environ.get("HC_TERMINAL_ID")}
    # The watcher is nobody's child and has none of Herdr's variables, so closing the terminal can't end it too.
    clean = {k: v for k, v in os.environ.items() if not k.startswith("HC_")}
    subprocess.run([sys.executable, os.path.abspath(__file__), "watch", json.dumps(spec)], env=clean, check=True,
                   start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    label("running", f"herdr.run-env={env}")
    stopped = False

    def on_interrupt(*_):
        nonlocal stopped
        stopped = True

    signal.signal(signal.SIGINT, on_interrupt)  # the script gets Ctrl+C itself
    child = subprocess.Popen(["/bin/bash", script], cwd=folder, env={**os.environ, "HERDR_RUN_ID": run_id})
    code = child.wait()
    if stopped:
        return 130
    label("failed" if code else "ended")
    print(f"\n[run] The script {'failed (exit code %d)' % code if code else 'finished'}."
          " Anything it left in the background keeps running.\n[run] Press Enter to stop it all.", flush=True)
    try:
        sys.stdin.readline()
    except KeyboardInterrupt:
        pass
    return code


def watch(spec):
    if os.fork():
        os._exit(0)
    for s in (signal.SIGHUP, signal.SIGINT):
        signal.signal(s, signal.SIG_IGN)
    me, root = os.getpid(), spec["pid"]
    seen = {}  # pid -> start time
    log("watching", spec["folder"], "pid", root)
    while True:
        table = processes()
        if table:  # an empty answer is a failed ps, not an empty computer
            alive = {p for p, at in seen.items() if table.get(p, (0, None))[1] == at}
            running = table.get(root, (0, None))[1] == spec["started"]
            seen = {p: table[p][1] for p in alive | below(table, alive | ({root} if running else set())) if p in table}
            if not running:
                break
        time.sleep(1)

    def left():
        table = processes()
        alive = {p for p, at in seen.items() if table.get(p, (0, None))[1] == at} | (marked(spec["id"]) & set(table))
        alive |= below(table, alive)
        for p in alive:
            seen[p] = table[p][1]
        return alive - {me, 0, 1}

    def send(pids, sig):
        for p in pids:
            try:
                os.kill(p, sig)
            except (ProcessLookupError, PermissionError):
                pass

    asked = left()
    send(asked, signal.SIGTERM)
    end = time.time() + GRACE
    while time.time() < end and left():
        time.sleep(0.3)
    forced = left()
    send(forced, signal.SIGKILL)
    mine = started(spec["id"], spec["folder"], set(spec["before"]))
    if mine:
        out("docker", "stop", *mine, timeout=120)
    if spec["terminal"]:
        out("hc", "label", spec["terminal"], "herdr.run=", "herdr.run-env=")
    log("cleaned", spec["folder"], f"processes={len(asked)} forced={len(forced)} containers={len(mine)}")


if __name__ == "__main__":
    if len(sys.argv) in (4, 5) and sys.argv[1] == "start":
        sys.exit(start(*sys.argv[2:]))
    if len(sys.argv) == 3 and sys.argv[1] == "watch":
        watch(json.loads(sys.argv[2]))
    else:
        sys.exit(__doc__)
