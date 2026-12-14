import { agents, exec } from "herdr";

// Phone alerts: when an agent needs the person or finishes while they are away from the Mac
// (no keyboard or mouse input for 2 minutes), post a short note to their ntfy topic. Only the
// program and space names are sent, never terminal text. Delete ntfy-topic.txt to turn it off.
// "Open" goes to Herdr remote (tools/herdr-remote.py) on this Mac's Tailscale address, where you
// approve, deny or reply. No login secret is sent: the phone keeps its own after the first visit.

const AWAY_S = 120;

// This Mac's Tailscale address (asked once), for the notification's link; null without Tailscale.
let remote;
async function remoteUrl() {
  if (remote !== undefined) return remote;
  remote = null;
  for (const bin of ["tailscale", "/Applications/Tailscale.app/Contents/MacOS/Tailscale"]) {
    try {
      const r = await exec(bin, ["ip", "-4"], { timeout: 5000 });
      const ip = r.code === 0 ? r.stdout.trim().split("\n")[0] : "";
      if (/^100\.\d+\.\d+\.\d+$/.test(ip)) { remote = `http://${ip}:7429/`; break; }
    } catch {}
  }
  return remote;
}

export class PhoneAlerts {
  constructor(readTopic) {
    this.readTopic = readTopic;
    this.prev = null;
    this.sent = {};
  }

  async idleSeconds() {
    try {
      const r = await exec("/usr/sbin/ioreg", ["-c", "IOHIDSystem", "-d", "4"], { timeout: 5000 });
      const m = r.stdout.match(/"HIDIdleTime" = (\d+)/);
      return m ? Number(m[1]) / 1e9 : 0;
    } catch { return 0; }
  }

  async tick() {
    const now = agents();
    const prev = this.prev;
    this.prev = Object.fromEntries(now.map((a) => [a.address, a.status]));
    if (!prev) return;
    const fresh = now.filter((a) => (a.status === "blocked" || a.status === "done") && prev[a.address] !== a.status);
    if (!fresh.length) return;
    const topic = await this.readTopic();
    if (!topic) return;
    if ((await this.idleSeconds()) < AWAY_S) return;
    const link = await remoteUrl();
    for (const a of fresh) {
      const key = `${a.address}:${a.status}:${a.since}`;
      if (this.sent[key]) continue;
      this.sent[key] = true;
      const who = a.program?.name ?? a.app ?? "Agent";
      const blocked = a.status === "blocked";
      try {
        await fetch("https://ntfy.sh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic,
            title: blocked ? `${who} needs you` : `${who} finished`,
            message: a.space_name || "Herdr",
            priority: blocked ? 4 : 3,
            tags: [blocked ? "raised_hand" : "white_check_mark"],
            ...(link ? { click: link, actions: [{ action: "view", label: blocked ? "Answer" : "Open", url: link }] } : {}),
          }),
        });
      } catch {
        // offline: skip this one
      }
    }
  }
}
