#!/usr/bin/env python3
"""Save or restore this Mac's spaces, sub-spaces and logos.
  restore-spaces.py          recreate whatever is missing (safe to run again)
  restore-spaces.py --check  only say what is missing
  restore-spaces.py --save   take a new backup of the current setup
"""
import json, os, shutil, subprocess, sys, time
H = os.path.expanduser("~/.config/herdr-app/")
B = H + "data/spaces-backup/"
ANCHOR = '    const sub = shared("space.sub-request");\n'
load = lambda p: json.load(open(p))
app = lambda *a: json.loads(subprocess.check_output(["herdr-app", *a], timeout=20))
def dump(p, d):
    with open(p + ".tmp", "w") as f: f.write(json.dumps(d, indent=2, ensure_ascii=False) + "\n")
    os.replace(p + ".tmp", p)
def live():
    spaces = [s for s in app("ls")["spaces"] if not s["machine"] and s["name"] != "~"]
    return spaces, load(H + "shared.json").get("space.parents") or {}

def save():
    spaces, parents = live()
    names = {s["id"]: s["name"] for s in spaces}
    rows = [{"name": s["name"], "folder": s["folder"], "parent": names.get(parents.get(s["id"]))} for s in spaces]
    dump(B + "spaces.json", rows)
    shutil.copy(H + "space-logos.json", B + "space-logos.json")
    shutil.copytree(H + "my-icons", B + "my-icons", dirs_exist_ok=True)
    print(f"Saved {len(rows)} spaces to {B}")

def nest(want):
    path = H + "mods/logo-side/spaces.js"
    orig = open(path).read()
    if orig.count(ANCHOR) != 1: sys.exit("The sidebar code changed: nest by hand (right-click a space, Nest under...).")
    add = ('    { const want = %s, cur = shared("space.parents") ?? {};\n'
           '      if (Object.keys(want).some((k) => cur[k] !== want[k])) { setShared("space.parents", { ...cur, ...want }); cx.notify(); } }\n') % json.dumps(want)
    done = lambda: all((load(H + "shared.json").get("space.parents") or {}).get(k) == v for k, v in want.items())
    try:
        open(path, "w").write(orig.replace(ANCHOR, ANCHOR + add))
        for _ in range(30):
            time.sleep(2)
            subprocess.run(["herdr-app", "shot", "/tmp/herdr-restore.png"], capture_output=True, timeout=20)
            if done(): return True
        return False
    finally:
        open(path, "w").write(orig)

def restore(check):
    rows = load(B + "spaces.json")
    spaces, parents = live()
    ids = {(s["name"], s["folder"]): s["id"] for s in spaces}
    missing = [r for r in rows if (r["name"], r["folder"]) not in ids]
    for r in missing:
        print("missing space:", r["name"])
        if not check:
            if not os.path.isdir(r["folder"]): print("  skipped, folder is gone:", r["folder"]); continue
            ids[(r["name"], r["folder"])] = app("do", "space.new", "--name", r["name"], "--folder", r["folder"], "--focus", "false")["space"]
    tops = {r["name"]: ids.get((r["name"], r["folder"])) for r in rows if not r["parent"]}
    want = {}
    for r in rows:
        i, p = ids.get((r["name"], r["folder"])), tops.get(r["parent"])
        if i and p and parents.get(i) != p: want[i] = p; print("not nested:", r["name"], "under", r["parent"])
    saved = load(B + "space-logos.json")
    try: now = load(H + "space-logos.json")
    except (OSError, ValueError): now = {}
    lost = [k for k in saved if k not in now]
    icons = [f for f in os.listdir(B + "my-icons") if not os.path.exists(H + "my-icons/" + f)]
    if lost or icons: print("missing logos:", len(lost), "settings,", len(icons), "images")
    if not (missing or want or lost or icons): print(f"All {len(rows)} spaces are in place."); return
    if check: return
    os.makedirs(H + "my-icons", exist_ok=True)
    for f in icons: shutil.copy(B + "my-icons/" + f, H + "my-icons/" + f)
    if lost: dump(H + "space-logos.json", {**saved, **now})
    if want: time.sleep(3); print("nested" if nest(want) else "Nesting did not apply: run this again with the Herdr window in front.")

save() if "--save" in sys.argv else restore("--check" in sys.argv)
