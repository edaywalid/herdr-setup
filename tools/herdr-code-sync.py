#!/usr/bin/env python3
"""Update Herdr Code from github.com/hexxt-git/herdr-config and keep this machine's changes.

Run:  python3 ~/.config/herdr-app/tools/herdr-code-sync.py          (update)
      python3 ~/.config/herdr-app/tools/herdr-code-sync.py --dry-run (show what would change)

What it does, in order:
 1. Fetches the latest repo into ~/.cache/herdr-code-upstream.
 2. Builds the new mods in a scratch folder and re-applies this machine's changes there
    (see PATCHES). If any change no longer applies, it stops and touches nothing.
 3. Backs up the live setup to ~/.config/herdr-app.bak-<date>.tgz.
 4. Swaps the new mods in. ccswap-watch, docker-watch and templates are ours and are kept;
    only the shared panel helpers (grip.js, motion.js) are refreshed in them.
 5. Adds new shortcuts and programs without replacing any we have, refreshes their themes
    (never aura.json), and rebuilds layouts/herdr-code.json with our look.
 6. Runs `herdr-app check` on every mod and reports.
"""
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile

REPO = "https://github.com/hexxt-git/herdr-config"
HOME = os.path.expanduser("~")
APP = os.path.join(HOME, ".config/herdr-app")
CACHE = os.path.join(HOME, ".cache/herdr-code-upstream")
OURS = {
    "ask", "board", "ccswap-watch", "changes-grip", "clickup-tasks", "compose", "move-agent", "db",
    "docker-watch", "github", "notes", "now-playing", "open-path", "open-prs",
    "ports", "recap", "templates", "today", "worktrees",
}  # our own mods: never replaced
HELPERS = ("grip.js", "motion.js")  # upstream panel helpers our panels share
DRY = "--dry-run" in sys.argv
NO_PUSH = "--no-push" in sys.argv


def say(msg):
    print(msg, flush=True)


def sub_once(text, pattern, repl, what):
    new, n = re.subn(pattern, repl, text, count=1, flags=re.S)
    if n != 1:
        raise RuntimeError(f"can't re-apply: {what}")
    return new


# This machine's changes to upstream mods. Each is idempotent: it skips when already present.
def patch_detect(s):
    if '"agy"' in s:
        return s
    return sub_once(s, r'(const AGENTS = new Set\(\[[^\]]*?)(\]\);)', r'\1, "agy", "antigravity"\2',
                    'logo-side/detect.js: Antigravity counts as an agent')


def patch_spaces(s):
    if "CODE_ROOTS" in s:
        return s
    return sub_once(
        s,
        r'export function groupOf\(cwd, checkout\) \{\n(\s*)const h = home\(\);\n(\s*)if \(cwd === h\) return "home";',
        lambda m: (
            '// This machine: projects live under ~/work and ~/study (any depth), grouped by that root.\n'
            'const CODE_ROOTS = ["work", "study"];\n'
            'export function groupOf(cwd, checkout) {\n'
            f'{m.group(1)}const h = home();\n'
            f'{m.group(2)}if (cwd === h) return "home";\n'
            '  for (const root of CODE_ROOTS) {\n'
            '    const base = `${h}/${root}`;\n'
            '    if ((checkout ?? cwd)?.startsWith(`${base}/`)) return base;\n'
            '  }'
        ),
        'logo-side/spaces.js: group spaces under ~/work and ~/study')


def patch_tabs(s):
    if 'panelButton("docker"' in s:
        return s
    # Panels this machine shows: Files, Docker, Accounts (no Nutrition: no meal tracker here).
    s = sub_once(s, r'const PANELS = \[[^\]]*\];', 'const PANELS = ["files", "docker", "music", "ccswap"];',
                 'logo-tabs: panel list')
    s = sub_once(s, r'(\.filter\(id => PANELS\.includes\(id\)\)), "ccswap"(?:, "meals")?\]',
                 r'\1, "docker", "music", "ccswap"]', 'logo-tabs: enabled panels')
    s = sub_once(s, r'\+ \(enabled\.includes\("ccswap"\) \? 92 : 0\)',
                 '+ (enabled.includes("docker") ? 76 : 0) + (enabled.includes("music") ? 70 : 0) + (enabled.includes("ccswap") ? 92 : 0)',
                 'logo-tabs: label widths')
    s = s.replace(' + (enabled.includes("meals") ? 90 : 0)', '')
    s = sub_once(s, r'(\n(\s*)\.when\(panelIcons && enabled\.includes\("ccswap"\), el =>)',
                 lambda m: (f'\n{m.group(2)}.when(panelIcons && enabled.includes("docker"), el => '
                            'el.child(panelButton("docker", "Docker", "mods/docker-watch/docker.svg")))'
                            f'\n{m.group(2)}.when(panelIcons && enabled.includes("music"), el => '
                            'el.child(panelButton("music", "Music", "mods/now-playing/music.svg")))'
                            f'{m.group(1)}'),
                 'logo-tabs: Docker button')
    return s


# The Run button (logo-side/runner.js is our own file, kept by the copy below): each edit adds text before or after an anchor.
def run_button(rel, marker, edits):
    def patch(s):
        if marker in s:
            return s
        for before, anchor, after in edits:
            if s.count(anchor) != 1:
                raise RuntimeError(f"can't re-apply: {rel}: Run button")
            s = s.replace(anchor, before + anchor + after)
        return s
    return patch


RUN_SPACES = run_button("logo-side/spaces.js", "./runner.js", [
    ("", 'import { Logos } from "./logos.js";\n', 'import { Runner } from "./runner.js";\n'),
    ("", "    this.logos = new Logos();\n", "    this.runner = new Runner(cx);\n"),
    ("", "            .child(div().size(6).rounded(3).bg(t[w.status]))))", "\n          .children([this.runner.button(t, w)].filter(Boolean))"),
])
RUN_MENU = run_button("logo-side/menus.js", "./runner.js", [
    ("", 'import { Entrance, popIn } from "./motion.js";\n', 'import { runEnv, runState } from "./runner.js";\n'),
    ('    const askRun = (action, env) => () => { setShared("space.run-request", { space: id, action, env }); closeOverlay(props().overlay); };\n    const state = runState(id), env = runEnv(id);\n    const runItems = self?.machine ? [] : [\n      ...(state ? [{ label: state === "failed" ? `Show failed run (${env})` : state === "setup" ? "Cancel automatic start" : `Stop ${env}`, icon: "terminal", action: askRun("press") }]\n        : ["dev", "staging", "prod"].map(e => ({ label: `Run ${e}`, icon: "terminal", action: askRun("press", e) }))),\n      { label: `Fix ${env} script with agent`, icon: "settings", action: askRun("fix") },\n    ];\n', '    return [\n      command("Rename"', ""),
    ('      ...runItems,\n', '      command("Rename"', ""),
])
RUN_MAIN = run_button("logo-side/main.js", "run-project", [
    ("", "      this.scroll = ScrollHandle.new();\n", '      // "Run or stop project" in the palette; run-<space id> names a space.\n      if (persist) cx.spawn(async cx => {\n        for (;;) {\n          const command = await nextCommand();\n          if (!command?.startsWith("run-")) continue;\n          // run-<space id>, run-staging-<space id>, or run-prod-<space id> (sent once prod is confirmed).\n          const [, env, named] = /^run-(?:(staging|prod)-)?(.+)$/.exec(command);\n          const id = named === "project" ? spaces().find(s => s.active)?.id : named;\n          if (id) this.spaces.runner.press(id, cx, env, true);\n        }\n      });\n'),
])
RUN_PALETTE = run_button("logo-side/mod.json", "run-project", [
    ("", '  "palette": [\n', '    { "title": "Run or stop project", "command": "logo-side.run-project", "words": "start dev server launch" },\n'),
])


PATCHES = {
    "logo-side/detect.js": patch_detect,
    "logo-side/spaces.js": lambda s: RUN_SPACES(patch_spaces(s)),
    "logo-side/menus.js": RUN_MENU,
    "logo-side/main.js": RUN_MAIN,
    "logo-side/mod.json": RUN_PALETTE,
}
# Upstream files we changed a lot (panels Docker/Ports/Today/Music, content-sized panels, fold fixes,
# viewer follows the disk for PDFs/images):
# a 3-way merge of our live file, the upstream version it came from (tools/sync-base) and the new one.
MERGED = ("logo-tabs/main.js", "files-grip/main.js", "files-grip/mod.json", "my-toast/main.js",
          "viewer/main.js")
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sync-base")
# Our side panels, added to the layout before Accounts when missing: (block id, mod).
EXTRA_PANELS = (("p-docker", "docker-watch"), ("p-ports", "ports"), ("p-github", "github"), ("p-clickup", "clickup-tasks"), ("p-notes", "notes"), ("p-today", "today"), ("p-music", "now-playing"))


def merge3(rel, staged):
    """Our live file + the base it came from + upstream's new one. Raises on a conflict."""
    ours, base = os.path.join(APP, "mods", rel), os.path.join(BASE, rel)
    if not os.path.isfile(base):
        raise RuntimeError(f"{rel}: no merge base in {BASE}")
    with open(staged) as f:
        theirs_text = f.read()
    r = subprocess.run(["git", "merge-file", "-p", "-L", "ours", "-L", "base", "-L", "upstream", ours, base, staged],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"{rel}: {r.returncode} conflicting change(s) with upstream")
    return r.stdout, theirs_text


def find(node, wanted):
    if node.get("id") == wanted:
        return node
    for child in node.get("children", []):
        hit = find(child, wanted)
        if hit:
            return hit
    return None


def build_layout(src_path):
    """Their layout and theme, our frosted glass, our extra panels, no Nutrition."""
    d = json.load(open(src_path))
    glass = json.load(open(os.path.join(APP, "layouts/herdr-glass.json")))
    # Their theme (hexxt-theme in the dark), on our frosted glass: neutral translucent blacks to match it.
    d["theme"] = d.get("theme") or {"light": "paper", "dark": "hexxt-theme"}
    for k in ("window_blur", "terminal_padding"):
        if k in glass:
            d[k] = glass[k]
    d["colors"] = {"background": "#0f0f0fe0", "border": "#ffffff18", "canvas": "#00000000",
                   "chrome": "#0a0a0ab8", "surface": "#121212e6"}
    d["background"] = glass.get("background", "#00000000")
    col = find(d, "panel")
    if col:
        kids = [c for c in col["children"] if c.get("id") != "p-meals"]
        for block, mod in EXTRA_PANELS:
            if any(c.get("id") == block for c in kids):
                continue
            cc = next((c for c in kids if c.get("id") == "p-ccswap"), None)
            if cc:
                b = json.loads(json.dumps(cc))
                b.update(id=block, hidden=True, size={"weight": 1},
                         content={"mod": mod, "props": dict(cc.get("content", {}).get("props", {}))})
                kids.insert(kids.index(cc), b)
        # Terminal panels (Discord: Discordo, in a background terminal): carried over from the live layout.
        for term_block in ("p-discord",):
            if any(c.get("id") == term_block for c in kids):
                continue
            live = find(json.load(open(os.path.join(APP, "layouts/herdr-code.json"))), term_block)
            cc = next((c for c in kids if c.get("id") == "p-ccswap"), None)
            if live and cc:
                kids.insert(kids.index(cc), live)
        col["children"] = kids
    return d


def snapshot(message):
    """Commits everything in APP when it's a git repo (no-op otherwise, or when nothing changed)."""
    if not os.path.isdir(os.path.join(APP, ".git")):
        return
    subprocess.run(["git", "-C", APP, "add", "-A"], check=False)
    r = subprocess.run(["git", "-C", APP, "commit", "-q", "-m", message], capture_output=True, text=True)
    if r.returncode == 0:
        say(f"git: {message}")
        # Push to the configured backup remote unless --no-push was passed.
        if not NO_PUSH and subprocess.run(["git", "-C", APP, "remote", "get-url", "origin"], capture_output=True).returncode == 0:
            subprocess.run(["git", "-C", APP, "push", "-q"], capture_output=True, timeout=120)


def main():
    # 1. Fetch.
    if os.path.isdir(os.path.join(CACHE, ".git")):
        subprocess.run(["git", "-C", CACHE, "pull", "-q", "--ff-only"], check=True)
    else:
        os.makedirs(os.path.dirname(CACHE), exist_ok=True)
        subprocess.run(["git", "clone", "-q", "--depth", "50", REPO, CACHE], check=True)
    rev = subprocess.run(["git", "-C", CACHE, "log", "-1", "--format=%h %ad %s", "--date=short"],
                         capture_output=True, text=True).stdout.strip()
    say(f"upstream: {rev}")
    src = os.path.join(CACHE, "herdr-code")
    if not os.path.isdir(src):
        sys.exit("upstream no longer has herdr-code/: read its README before updating by hand")

    # 2. Stage mods and re-apply our changes; any failure stops here.
    stage = tempfile.mkdtemp(prefix="herdr-code-sync-")
    theirs = sorted(m for m in os.listdir(os.path.join(src, "mods"))
                    if os.path.isfile(os.path.join(src, "mods", m, "main.js"))
                    or os.path.isfile(os.path.join(src, "mods", m, "link.js")))
    for m in theirs:
        if m not in OURS:
            shutil.copytree(os.path.join(src, "mods", m), os.path.join(stage, m))
    try:
        for rel, fn in PATCHES.items():
            path = os.path.join(stage, rel)
            with open(path) as f:
                text = f.read()
            with open(path, "w") as f:
                f.write(fn(text))
        # Files we added inside their mods (my-toast/summary.js, ...): kept, never overwritten.
        for m in os.listdir(stage):
            live = os.path.join(APP, "mods", m)
            if not os.path.isdir(live):
                continue
            for name in os.listdir(live):
                src, dst = os.path.join(live, name), os.path.join(stage, m, name)
                if os.path.isfile(src) and not name.startswith(".") and not name.endswith(".d.ts") \
                        and name != "jsconfig.json" and not os.path.exists(dst):
                    shutil.copy2(src, dst)
        new_bases = {}
        for rel in MERGED:
            path = os.path.join(stage, rel)
            merged, theirs_text = merge3(rel, path)
            with open(path, "w") as f:
                f.write(merged)
            new_bases[rel] = theirs_text
    except (RuntimeError, FileNotFoundError) as e:
        shutil.rmtree(stage)
        sys.exit(f"stopped, nothing changed: {e}. Upstream moved this code; update PATCHES/MERGED in {__file__}.")
    say(f"staged {len(theirs) - len(OURS & set(theirs))} mods, all changes re-applied")
    if DRY:
        for m in sorted(os.listdir(stage)):
            live = os.path.join(APP, "mods", m)
            state = "new" if not os.path.isdir(live) else (
                "same" if subprocess.run(["diff", "-rq", "-x", "*.d.ts", "-x", "jsconfig.json", "-x", ".*", live, os.path.join(stage, m)],
                                         capture_output=True).returncode == 0 else "updated")
            say(f"  {state:8} {m}")
        shutil.rmtree(stage)
        return

    # 3. Back up (and commit what's there, when ~/.config/herdr-app is a git repo).
    snapshot(f"Before upstream sync {rev.split()[0]}")
    stamp = datetime.datetime.now().strftime("%Y-%m-%d-%H%M")
    backup = os.path.join(HOME, f".config/herdr-app.bak-{stamp}.tgz")
    with tarfile.open(backup, "w:gz") as tar:
        for part in ("mods", "layouts", "themes", "keys.json", "programs.json"):
            tar.add(os.path.join(APP, part), arcname=f"herdr-app/{part}",
                    filter=lambda t: None if t.name.endswith(".d.ts") else t)
    say(f"backup: {backup}")

    # 4. Swap mods in; refresh the shared helpers in our own panels.
    for m in sorted(os.listdir(stage)):
        live = os.path.join(APP, "mods", m)
        if os.path.isdir(live):
            # Keep what the mod wrote for itself at run time (hidden caches such as logo-side/.sky).
            for entry in os.listdir(live):
                if entry.startswith(".") and not os.path.exists(os.path.join(stage, m, entry)):
                    shutil.move(os.path.join(live, entry), os.path.join(stage, m, entry))
            shutil.rmtree(live)
        shutil.move(os.path.join(stage, m), live)
    shutil.rmtree(stage)
    for rel, text in new_bases.items():
        os.makedirs(os.path.dirname(os.path.join(BASE, rel)), exist_ok=True)
        with open(os.path.join(BASE, rel), "w") as f:
            f.write(text)
    for m in OURS:
        for h in HELPERS:
            up = os.path.join(src, "mods/ccswap-watch", h)
            if os.path.isfile(up) and os.path.isdir(os.path.join(APP, "mods", m)) and (
                    h == "motion.js" or os.path.isfile(os.path.join(APP, "mods", m, h))):
                shutil.copy(up, os.path.join(APP, "mods", m, h))

    # 5. Keys and programs (add only), themes (not ours), layout.
    keys_path = os.path.join(APP, "keys.json")
    keys = json.load(open(keys_path))
    added = 0
    for section, bindings in json.load(open(os.path.join(src, "keys.json"))).items():
        keys.setdefault(section, {})
        for key, action in bindings.items():
            if key not in keys[section]:
                keys[section][key] = action
                added += 1
    json.dump(keys, open(keys_path, "w"), indent=2, ensure_ascii=False)
    prog_path = os.path.join(APP, "programs.json")
    progs = json.load(open(prog_path)) if os.path.isfile(prog_path) else {}
    up = json.load(open(os.path.join(src, "programs.json")))
    progs["programs"] = {**up.get("programs", {}), **progs.get("programs", {})}
    progs["interpreters"] = sorted(set(progs.get("interpreters", [])) | set(up.get("interpreters", [])))
    json.dump(progs, open(prog_path, "w"), indent=2)
    for name in os.listdir(os.path.join(src, "themes")):
        if name not in ("aura.json",):
            shutil.copy(os.path.join(src, "themes", name), os.path.join(APP, "themes", name))
    for name in os.listdir(os.path.join(src, "layouts")):
        if name.endswith(".png"):
            shutil.copy(os.path.join(src, "layouts", name), os.path.join(APP, "layouts", name))
    lay = os.path.join(src, "layouts/herdr-code.json")
    if os.path.isfile(lay):
        json.dump(build_layout(lay), open(os.path.join(APP, "layouts/herdr-code.json"), "w"), indent=2)
    say(f"keys: {added} added; programs, themes and layout updated")

    # 6. Check every mod.
    failed = []
    for m in sorted(os.listdir(os.path.join(APP, "mods"))):
        d = os.path.join(APP, "mods", m)
        if os.path.isfile(os.path.join(d, "main.js")) or os.path.isfile(os.path.join(d, "link.js")):
            if subprocess.run(["herdr-app", "check", d], capture_output=True).returncode != 0:
                failed.append(m)
    say("all mods pass herdr-app check" if not failed else f"CHECK FAILED: {', '.join(failed)} (backup: {backup})")
    snapshot(f"Upstream sync {rev.split()[0]}" + ("" if not failed else f" (check failed: {', '.join(failed)})"))


if __name__ == "__main__":
    main()
