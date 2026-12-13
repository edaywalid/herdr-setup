#!/usr/bin/python3
"""Builds the README images from the HTML designs here: inlines the setup's real panel icons ({{icon:name}}),
then renders each page with headless Chrome at 2x.  Usage: python3 assets/src/build.py"""
import os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(HERE))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
ICONS = {
    "files": "mods/files/file.svg", "notes": "mods/notes/notes.svg", "docker": "mods/docker-watch/docker.svg",
    "ports": "mods/ports/ports.svg", "github": "mods/github/github.svg", "today": "mods/today/today.svg",
    "music": "mods/now-playing/music.svg", "discord": "my-icons/discord.svg", "accounts": "mods/ccswap-watch/accounts.svg",
}
PAGES = {"banner.html": ("banner.png", 1280, 640), "panels.html": ("panels.png", 1280, 490)}


def icon(name):
    svg = open(os.path.join(APP, ICONS[name])).read()
    return re.sub(r"<svg ", '<svg class="ic" ', svg, count=1)


for src, (out, w, h) in PAGES.items():
    path = os.path.join(HERE, src)
    if not os.path.exists(path):
        continue
    html = re.sub(r"\{\{icon:(\w+)\}\}", lambda m: icon(m.group(1)), open(path).read())
    tmp = os.path.join(HERE, f".render-{src}")
    open(tmp, "w").write(html)
    dest = os.path.join(APP, "assets", out)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--window-size={w},{h}",
                    "--force-device-scale-factor=2", f"--screenshot={dest}", f"file://{tmp}"],
                   check=True, capture_output=True, timeout=60)
    os.remove(tmp)
    print("built", os.path.relpath(dest, APP))
