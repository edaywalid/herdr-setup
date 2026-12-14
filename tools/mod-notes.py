#!/usr/bin/env python3
"""Keeps docs/agents/<mod>.md up to date: one page per mod for the agents (and people) who change it.

Each page has a hand-written part (what the mod is, "Behavior to preserve") and a generated "Facts" part below the
marker line, rebuilt from the code every run: files, programs it runs, URLs it reaches, shared state it reads and
writes, commands it answers, keys bound to it. The hand-written part is never touched; a new mod gets a stub.
docs/agents/README.md is the index.

Usage: tools/mod-notes.py          write the pages
       tools/mod-notes.py --check  exit 1 if a page's facts are out of date (CI)
"""
import json
import os
import re
import subprocess
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(APP, "docs", "agents")
MARK = "<!-- Generated below by tools/mod-notes.py: edit above this line only. -->"
CHECK = "--check" in sys.argv


def tracked_mods():
    files = subprocess.run(["git", "-C", APP, "ls-files", "mods"], capture_output=True, text=True).stdout.split()
    mods = {}
    for f in files:
        parts = f.split("/")
        if len(parts) >= 3:
            mods.setdefault(parts[1], []).append("/".join(parts[2:]))
    return mods


def read(path):
    try:
        with open(path, encoding="utf-8") as f:
            return f.read()
    except (OSError, UnicodeDecodeError):
        return ""


def facts(name, files):
    src = {f: read(os.path.join(APP, "mods", name, f)) for f in files if f.endswith((".js", ".mjs")) and ".test." not in f}
    code = "\n".join(src.values())
    meta = json.loads(read(os.path.join(APP, "mods", name, "mod.json")) or "{}")
    keys = json.loads(read(os.path.join(APP, "keys.json")) or "{}")

    def found(pattern, group=1):
        return sorted({m.group(group) for m in re.finditer(pattern, code)})

    programs = sorted({os.path.basename(p) for p in found(r'exec\(\s*[`"\']([^`"\'$]+)[`"\']')} - {""})
    urls = sorted({re.sub(r"\$\{[^}]*\}.*", "", u).rstrip("/?&") for u in found(r'(https?://[^\s"\'`)]+)')})
    reads = found(r'shared\(\s*"([^"]+)"')
    writes = found(r'setShared\(\s*"([^"]+)"')
    commands = found(r'===?\s*"([a-z][\w.:-]*)"', 1) if "nextCommand" in code else []
    commands = [c for c in commands if re.search(rf'(c|cmd|command|name)\s*===?\s*"{re.escape(c)}"', code)]
    bound = sorted(f"`{k}` {a}" for sec in keys.values() if isinstance(sec, dict) for k, a in sec.items()
                   if isinstance(a, str) and (a.startswith(f"{name}.") or a.endswith(f":{name}")))
    lines = [MARK, "", "## Facts", ""]
    lines.append(f"- **Files:** {', '.join(f'`{f}`' for f in sorted(files) if not f.endswith(('.svg', '.png', '.d.ts')) and f != 'jsconfig.json')}")
    if meta.get("cloned_from"):
        c = meta["cloned_from"]
        lines.append(f"- **Copy of Herdr's** `{c.get('name')}` (version {c.get('version')}); see `.claude/skills/herdr-update`.")
    if meta.get("place"):
        lines.append(f"- **Docks:** `{meta['place']}`" + (f", overlay {meta['overlay']}" if meta.get("overlay") else ""))
    for label, items in (("Runs", programs), ("Network", urls), ("Reads shared", reads), ("Writes shared", writes),
                         ("Answers commands", commands), ("Keys", bound)):
        if items:
            fmt = (lambda x: x) if label == "Keys" else (lambda x: f"`{x}`")
            lines.append(f"- **{label}:** {', '.join(fmt(i) for i in items)}")
    tests = sorted(f for f in files if ".test." in f)
    if tests:
        lines.append(f"- **Tests:** {', '.join(f'`{t}`' for t in tests)} (`npm test`)")
    return "\n".join(lines) + "\n"


def stub(name, files):
    first = ""
    for line in read(os.path.join(APP, "mods", name, "main.js")).splitlines():
        if line.startswith("//"):
            first += line[2:].strip() + " "
        elif first:
            break
    title = json.loads(read(os.path.join(APP, "mods", name, "mod.json")) or "{}").get("title") or name
    return f"# {name}: {title}\n\n{first.strip() or 'TODO: what it is, in one paragraph.'}\n\n## Behavior to preserve\n\n- TODO\n\n"


def main():
    os.makedirs(OUT, exist_ok=True)
    stale, index = [], []
    for name, files in sorted(tracked_mods().items()):
        path = os.path.join(OUT, f"{name}.md")
        old = read(path)
        head = old.split(MARK)[0] if MARK in old else (old or stub(name, files))
        new = head.rstrip() + "\n\n" + facts(name, files)
        if new != old:
            stale.append(name)
            if not CHECK:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(new)
        title = head.splitlines()[0].lstrip("# ").strip() if head else name
        index.append(f"- [{title}]({name}.md)")
    readme = ("# Mod notes\n\nOne page per mod: what it is, the behavior to preserve when changing it, and facts generated from\n"
              "the code (`tools/mod-notes.py`). Read the page before changing a mod; add to its \"Behavior to preserve\" when the\n"
              "person asks for something that must keep working.\n\n" + "\n".join(index) + "\n")
    if read(os.path.join(OUT, "README.md")) != readme:
        stale.append("README")
        if not CHECK:
            with open(os.path.join(OUT, "README.md"), "w", encoding="utf-8") as f:
                f.write(readme)
    if CHECK and stale:
        print("out of date (run tools/mod-notes.py): " + ", ".join(stale))
        sys.exit(1)
    print(f"{'checked' if CHECK else 'wrote'} {len(index)} mod pages" + (f", {len(stale)} changed" if stale and not CHECK else ""))


if __name__ == "__main__":
    main()
