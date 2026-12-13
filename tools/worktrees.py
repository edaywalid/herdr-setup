#!/usr/bin/python3
"""Worktrees of the git repos under ~/work and ~/study, for Herdr's Worktrees window.

  worktrees.py list                     JSON: every linked worktree with its state
  worktrees.py remove <path> [--branch] removes a worktree, only when it has no uncommitted changes;
                                        --branch also deletes its local branch, only when that is merged

A worktree's branch counts as merged when its pull request was merged on GitHub (squash merges
included) or when origin's default branch already contains it. Nothing is ever force-removed.
"""
import json, os, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

HOME = os.path.expanduser("~")
ROOTS = [os.path.join(HOME, "work"), os.path.join(HOME, "study")]
GH = shutil.which("gh") or ("/opt/homebrew/bin/gh" if os.path.exists("/opt/homebrew/bin/gh") else "/usr/local/bin/gh")


def run(args, cwd=None, timeout=30):
    try:
        r = subprocess.run(args, cwd=cwd, capture_output=True, text=True, timeout=timeout)
        return r.returncode, r.stdout, r.stderr
    except Exception as e:
        return 1, "", str(e)


def busy_dirs():
    """Every running process's current folder (lsof), to tell which worktrees something is working in."""
    code, out, _ = run(["/usr/sbin/lsof", "-a", "-d", "cwd", "-Fn", "-u", str(os.getuid())], timeout=20)
    return {l[1:] for l in out.splitlines() if l.startswith("n/")}


def in_use(path, dirs):
    return any(d == path or d.startswith(path + "/") for d in dirs)


def main_repos():
    found = []
    for root in ROOTS:
        for dirpath, dirnames, _ in os.walk(root):
            depth = dirpath[len(root):].count(os.sep)
            if depth > 4 or "node_modules" in dirpath:
                dirnames[:] = []
                continue
            if os.path.isdir(os.path.join(dirpath, ".git")):
                found.append(dirpath)
                dirnames[:] = []  # a repo's own folders aren't separate repos
    return found


def worktrees(repo):
    code, out, _ = run(["git", "-C", repo, "worktree", "list", "--porcelain"])
    items, cur = [], {}
    for line in out.splitlines() + [""]:
        if not line:
            if cur:
                items.append(cur)
            cur = {}
            continue
        key, _, val = line.partition(" ")
        cur[key] = val or True
    return [w for w in items[1:]]  # the first is the main checkout


def default_branch(repo):
    code, out, _ = run(["git", "-C", repo, "symbolic-ref", "--short", "refs/remotes/origin/HEAD"])
    return out.strip() if code == 0 and out.strip() else "origin/main"


def prs(repo):
    """{branch: (state, number)} from GitHub, merged and open; {} when gh can't tell."""
    found = {}
    for state in ("merged", "open"):
        code, out, _ = run([GH, "pr", "list", "--state", state, "--limit", "300", "--json", "headRefName,number"], cwd=repo, timeout=40)
        if code != 0:
            continue
        for p in json.loads(out or "[]"):
            found.setdefault(p["headRefName"], (state, p["number"]))
    return found


def describe(repo, w, base, pr_map):
    path = w.get("worktree")
    branch = (w.get("branch") or "").replace("refs/heads/", "") or None
    item = {"repo": repo, "repo_name": os.path.basename(repo), "path": path, "branch": branch,
            "detached": bool(w.get("detached")), "prunable": bool(w.get("prunable")), "locked": bool(w.get("locked"))}
    if item["prunable"] or not os.path.isdir(path or ""):
        item.update(missing=True, dirty=0, merged=False, age=None)
        return item
    code, out, _ = run(["git", "-C", path, "status", "--porcelain"])
    item["dirty"] = len([l for l in out.splitlines() if l.strip()]) if code == 0 else -1
    code, out, _ = run(["git", "-C", path, "log", "-1", "--format=%ct"])
    item["age"] = int(out.strip()) if code == 0 and out.strip() else None
    state = pr_map.get(branch) if branch else None
    item["pr"] = {"state": state[0], "number": state[1]} if state else None
    contained = run(["git", "-C", path, "merge-base", "--is-ancestor", "HEAD", base])[0] == 0
    item["merged"] = (state and state[0] == "merged") or (contained and branch is not None)
    return item


def list_all():
    repos = [r for r in main_repos() if len(worktrees(r)) > 0]
    out = []

    def one(repo):
        base = default_branch(repo)
        pr_map = prs(repo)
        return [describe(repo, w, base, pr_map) for w in worktrees(repo)]

    with ThreadPoolExecutor(max_workers=6) as pool:
        for items in pool.map(one, repos):
            out.extend(items)
    dirs = busy_dirs()
    for x in out:
        x["in_use"] = bool(x.get("path")) and in_use(x["path"], dirs)
    out.sort(key=lambda x: (x["repo_name"], -(x.get("age") or 0)))
    print(json.dumps({"worktrees": out, "at": int(time.time())}))


def remove(path, with_branch):
    code, out, err = run(["git", "-C", path, "rev-parse", "--git-common-dir"])
    if code != 0:
        sys.exit(f"not a git worktree: {path}")
    common = os.path.abspath(os.path.join(path, out.strip()))
    repo = os.path.dirname(common)
    if os.path.abspath(path) == repo:
        sys.exit("that's the main checkout, not a worktree")
    code, out, _ = run(["git", "-C", path, "status", "--porcelain"])
    if code != 0 or out.strip():
        sys.exit("has uncommitted changes: not removed")
    if in_use(os.path.abspath(path), busy_dirs()):
        sys.exit("a program is working in it: not removed")
    code, branch, _ = run(["git", "-C", path, "symbolic-ref", "--quiet", "--short", "HEAD"])
    branch = branch.strip() if code == 0 else None
    code, _, err = run(["git", "-C", repo, "worktree", "remove", path])  # refuses dirty trees by itself
    if code != 0:
        sys.exit(err.strip() or "git worktree remove failed")
    if with_branch and branch:
        code, _, err = run(["git", "-C", repo, "branch", "-d", branch])  # -d: only if merged locally
        if code != 0:
            # Squash-merged on GitHub: git can't see it merged. Delete only if GitHub says merged.
            pr = prs(repo).get(branch)
            if pr and pr[0] == "merged":
                run(["git", "-C", repo, "branch", "-D", branch])
            else:
                print(f"kept branch {branch} (not merged)")
    print("removed")


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "list":
        list_all()
    elif len(sys.argv) >= 3 and sys.argv[1] == "remove":
        remove(sys.argv[2], "--branch" in sys.argv)
    else:
        sys.exit(__doc__)
