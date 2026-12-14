import { agents, exec, home, window } from "herdr";

// Desktop alerts: when an agent needs the person or finishes while Herdr is not the front app, a macOS
// notification says which one (program, space, tab title). With terminal-notifier installed
// (`brew install terminal-notifier`), clicking it brings Herdr forward on that agent; without it, a plain
// notification that only informs. One per agent: a newer state replaces the older one in Notification Center.
// Nothing leaves the Mac. Turn it off: touch ~/.config/herdr-app/tools/desktop-alerts.off

const NOTIFIERS = ["/opt/homebrew/bin/terminal-notifier", "/usr/local/bin/terminal-notifier"];

export class DesktopAlerts {
  constructor() {
    this.prev = null;
    this.sent = {};
    this.notifier = undefined; // path, or null when not installed (looked up once per load)
  }

  async findNotifier() {
    if (this.notifier !== undefined) return this.notifier;
    this.notifier = null;
    for (const p of NOTIFIERS) if ((await exec("/bin/test", ["-x", p])).code === 0) { this.notifier = p; break; }
    return this.notifier;
  }

  async tick() {
    const now = agents();
    const prev = this.prev;
    this.prev = Object.fromEntries(now.map((a) => [a.address, a.status]));
    if (!prev || window()?.active) return;
    const fresh = now.filter((a) => (a.status === "blocked" || a.status === "done") && prev[a.address] !== a.status);
    if (!fresh.length) return;
    if ((await exec("/bin/test", ["-e", `${home()}/.config/herdr-app/tools/desktop-alerts.off`])).code === 0) return;
    const notifier = await this.findNotifier();
    for (const a of fresh) {
      const key = `${a.address}:${a.status}:${a.since}`;
      if (this.sent[key]) continue;
      this.sent[key] = true;
      const who = a.program?.name ?? a.app ?? "Agent";
      const title = a.status === "blocked" ? `${who} needs you` : `${who} finished`;
      const where = [a.space_name, a.pane_name || a.title].filter(Boolean).join(" · ") || "Herdr";
      try {
        // terminal-notifier exits 3 until macOS allows its notifications: fall back to a plain one then.
        let shown = false;
        if (notifier) {
          shown = (await exec(notifier, [
            "-title", title, "-message", where, "-group", `herdr-${a.address}`,
            "-activate", "dev.herdr.app",
            "-execute", `${home()}/.local/bin/herdr-app do agent.focus --terminal ${a.address}`,
          ], { timeout: 5000 })).code === 0;
        }
        if (!shown) {
          await exec("/usr/bin/osascript", ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)",
            "-e", "end run", title, where], { timeout: 5000 });
        }
      } catch {
        // Notification Center refused: skip this one
      }
    }
  }
}
