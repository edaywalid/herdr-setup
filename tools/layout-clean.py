#!/usr/bin/env python3
"""Git clean filter for layouts/herdr-*.json: what gets committed is the layout, not this machine's state.

Herdr and logo-tabs rewrite the layout file as you use the window: opening a panel unhides it, a drag stores a
size, the Discord panel points at a terminal address (t27) that exists only on this machine. Committed as is,
every session dirties the repo, and a fresh clone shows a stranger's terminal in the Discord panel.

This filter (set up by `./setup.sh --configs`; see .gitattributes) normalizes the committed copy only. The file on
disk keeps its live state, and `git status` stays clean when only that state changed:
  - side panels (`p-*` blocks in the `panel` column) are closed, in the default order, sized `weight: 1`
    (logo-tabs sizes them to their content when shown)
  - blocks that show a terminal (the Discord panel) are dropped: logo-tabs adds them back when their program runs
  - the panel column, sidebar and spaces/agents split get their default sizes
Anything that isn't valid JSON passes through untouched. Reads stdin, writes stdout.
"""
import json
import sys

PANEL_ORDER = ["files", "changes", "prs", "notes", "docker", "ports", "devices", "github", "clickup", "today", "music", "ccswap"]
KEY_ORDER = ["id", "type", "content", "size", "min", "max", "hidden", "background", "radius", "padding"]
# Default sizes per layout file stem (from %f), by node id.
SIZES = {
    "herdr-setup": {"panel": {"px": 338}, "sidebar": {"px": 287}, "spaces": {"weight": 1.25}, "agents": {"weight": 0.75}},
}


def walk(node, sizes):
    if not isinstance(node, dict):
        return
    if node.get("id") in sizes:
        node["size"] = dict(sizes[node["id"]])
    kids = node.get("children")
    if not isinstance(kids, list):
        return
    if node.get("id") == "panel":
        # An open device screen (mods/devices) turns its block into a column: a bar over a terminal. Commit the block.
        for i, k in enumerate(kids):
            if isinstance(k, dict) and k.get("id") == "p-devices" and k.get("type") == "column":
                rest = {key: v for key, v in k.items() if key not in ("type", "children")}
                kids[i] = {**rest, "type": "block", "content": {"mod": "devices"}}
        kept = [k for k in kids if not (isinstance(k, dict) and "terminal" in (k.get("content") or {}))]
        for i, k in enumerate(kept):
            if isinstance(k, dict) and str(k.get("id", "")).startswith("p-"):
                k["hidden"] = True
                k["size"] = {"weight": 1}
                # Herdr moves "hidden" around as it toggles it: one key order, so only real edits show.
                kept[i] = {key: k[key] for key in sorted(k, key=lambda x: (KEY_ORDER.index(x) if x in KEY_ORDER else len(KEY_ORDER), x))}
        rank = lambda k: PANEL_ORDER.index(k["id"][2:]) if isinstance(k, dict) and str(k.get("id", ""))[2:] in PANEL_ORDER else len(PANEL_ORDER)
        node["children"] = sorted(kept, key=rank)
    for k in node["children"]:
        walk(k, sizes)


def main():
    raw = sys.stdin.read()
    name = sys.argv[1] if len(sys.argv) > 1 else ""
    stem = name.rsplit("/", 1)[-1].removesuffix(".json")
    try:
        tree = json.loads(raw)
    except ValueError:
        sys.stdout.write(raw)
        return
    walk(tree, SIZES.get(stem, {}))
    sys.stdout.write(json.dumps(tree, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
