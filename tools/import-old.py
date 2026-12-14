#!/usr/bin/env python3
"""Bring a person's own things back from the Herdr folder they had before this setup.

The install moves the old ~/.config/herdr-app aside (to ~/.config/herdr-app.before). This copies back, without
replacing anything of this setup:
  - key bindings: each one whose keys this setup leaves free is added to keys.json; clashes are listed, not applied
  - their own mods and layouts: ones Herdr didn't ship and whose name is free here
  - themes whose name is free here
Herdr's shipped mods and layouts are skipped (Herdr writes them itself, per its installed.json).

Usage: tools/import-old.py [OLD_DIR] [--dry-run]
"""
import json
import os
import shutil
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DRY = "--dry-run" in sys.argv
args = [a for a in sys.argv[1:] if not a.startswith("--")]
OLD = os.path.expanduser(args[0] if args else "~/.config/herdr-app.before")
SHIPPED_LAYOUTS = {"main", "terminals", "win98"}


def say(msg):
    print(f"    {msg}")


def load(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def copy_tree(src, dst):
    say(f"copy  {os.path.relpath(dst, APP)}")
    if not DRY:
        if os.path.isdir(src):
            shutil.copytree(src, dst, ignore=shutil.ignore_patterns("*.d.ts", "jsconfig.json", ".state", ".cache"))
        else:
            shutil.copy2(src, dst)


def keys():
    old, ours = load(os.path.join(OLD, "keys.json"), {}), load(os.path.join(APP, "keys.json"), {})
    added, clashes = 0, []
    for section, binds in old.items():
        if not isinstance(binds, dict):
            continue
        mine = ours.setdefault(section, {})
        for key, action in binds.items():
            if key not in mine:
                mine[key] = action
                added += 1
            elif mine[key] != action:
                clashes.append(f"{section} {key}: yours {action!r}, this setup {mine[key]!r}")
    say(f"keys  {added} of your bindings added" + (f", {len(clashes)} kept as this setup has them:" if clashes else ""))
    for c in clashes:
        say(f"        {c}")
    if added and not DRY:
        with open(os.path.join(APP, "keys.json"), "w") as f:
            json.dump(ours, f, indent=2, ensure_ascii=False)
            f.write("\n")


def mods():
    shipped = set(load(os.path.join(OLD, "installed.json"), {})) | set(load(os.path.join(APP, "installed.json"), {}))
    folder = os.path.join(OLD, "mods")
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        src, dst = os.path.join(folder, name), os.path.join(APP, "mods", name)
        if not os.path.isdir(src) or name in shipped:
            continue
        if os.path.exists(dst):
            say(f"skip  mods/{name} (this setup has one with that name)")
        else:
            copy_tree(src, dst)


def files(sub, skip=()):
    folder = os.path.join(OLD, sub)
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        src, dst = os.path.join(folder, name), os.path.join(APP, sub, name)
        if name.startswith(".") or not os.path.isfile(src) or os.path.splitext(name)[0] in skip:
            continue
        if os.path.exists(dst):
            say(f"skip  {sub}/{name} (this setup has one with that name)")
        else:
            copy_tree(src, dst)


def main():
    if not os.path.isdir(OLD):
        say(f"nothing to import: no {OLD}")
        return
    if os.path.realpath(OLD) == os.path.realpath(APP):
        sys.exit("the old folder is this setup's own folder")
    say(f"from  {OLD}{'  (dry run)' if DRY else ''}")
    keys()
    mods()
    files("layouts", SHIPPED_LAYOUTS)
    files("themes", {"atom-one-dark", "graphite-deep", "win98"})


if __name__ == "__main__":
    main()
