# compose: Write

Write: a real text box over Herdr for the terminal you're in (an agent's prompt, a shell). Herdr's own text boxes join Arabic letters and run right to left, which terminals can't; the text is then pasted into that terminal and Enter is pressed. Only ⌘↵ or the Send button sends; Enter is a new line and esc only closes (a stray key must never send). ⌘I opens it.

## Behavior to preserve

- Never send on `submit` or Escape: only on ⌘Enter or the Send button.
- Joins Arabic and runs right to left (the reason it exists); sends to the focused terminal through `hc send`.

<!-- Generated below by tools/mod-notes.py: edit above this line only. -->

## Facts

- **Files:** `main.js`, `mod.json`, `motion.js`
- **Docks:** `none`, overlay {'width': 620, 'height': 220}
- **Keys:** `cmd-i` mod.open:compose
