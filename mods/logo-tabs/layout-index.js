// The layouts are committed through a clean filter (tools/layout-clean.py) that drops this machine's state.
// When only that state changed, git still lists the file as modified (a new size is enough), and the Changes
// panel shows it. Every 10 s, if git sees a layout as changed but its filtered content equals what is staged,
// `git add` refreshes the index: nothing new is staged, the listing goes away. A real edit is left alone.
import { exec, appHome, window, checking } from "herdr";

// Started from render: a hot reload stops the old build's timer and loads this module again, so `running`
// starts false in the new build and the next render starts a new timer.
let running = false;

export function keepLayoutIndexClean(cx) {
  if (running || checking()) return;
  running = true;
  const git = (...a) => exec("git", ["-C", appHome(), ...a]).catch(() => ({ code: 1, stdout: "" }));
  let busy = false;
  cx.timer.every(10000, () => {
    if (busy || window()?.visible === false) return;
    busy = true;
    (async () => {
      try {
        const st = await git("status", "--porcelain", "--", "layouts/");
        const files = st.stdout.split("\n").filter(l => /^ M layouts\/herdr-.*\.json$/.test(l)).map(l => l.slice(3));
        for (const f of files) if ((await git("diff", "--quiet", "--", f)).code === 0) await git("add", "--", f);
      } finally {
        busy = false;
      }
    })();
  });
}
