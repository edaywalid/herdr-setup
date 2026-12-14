# move-agent: Move agent

Move an agent to another space or sub-space (right-click an agent in the sidebar). Its terminal keeps running: it leaves its tab (terminal.park) and gets a new tab in the chosen space (terminal.keep), which takes the old tab's name. Props: { terminal, overlay }.

## Behavior to preserve

- Moves by `terminal.park` then `terminal.keep` in the target space, then renames the tab; each step waits for the previous one, no fixed delays.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`
- **Docks:** `none`, overlay {'width': 240, 'height': 280}
- **Reads shared:** `space.logos`, `space.parents`
