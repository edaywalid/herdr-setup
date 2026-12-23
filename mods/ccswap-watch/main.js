import { View, div, svg, image } from "gpui-kit";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";
import { fit } from "./fit.js";
import { PhoneAlerts } from "./phone-alerts.js";
import { DesktopAlerts } from "./desktop-alerts.js";
import { Wallpaper } from "./wallpaper.js";
import { v_flex, h_flex } from "gpui-base";
import { notify, exec, home, appHome, theme, window, settings, checking, run, readTextFile, writeTextFile, watchFolder, agents, setBadge, shared } from "herdr";

// Accounts panel: every ccswap account (Claude Code, Codex, Antigravity) as a card with its
// usage windows, pace, plan state and actions. Switch / disable / enable run here; add and
// remove open a terminal tab (account.sh) because they log in through a browser or ask y/N.

const PROVIDERS = {
  claude: { title: "Claude Code", icon: "icons/claude.svg" },
  codex: { title: "Codex", icon: "icons/codex.svg" },
  agy: { title: "Antigravity", icon: "icons/antigravity.svg" },
};
const ORDER = ["claude", "codex", "agy"];
const REFRESH_MS = 30000;
const AGY_EVERY_MS = 5 * 60000;
const DAY = 86400000;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n) => String(n).padStart(2, "0");
const when = (ms) => {
  const d = new Date(ms);
  const soon = ms - Date.now() < 6 * DAY;
  return soon ? `${DAYS[d.getDay()]} ${pad(d.getHours())}:${pad(d.getMinutes())}` : `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};
const dateOnly = (ms) => { const d = new Date(ms); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };
const countdown = (ms) => {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${m % 60}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};
const ago = (ms) => {
  if (!ms) return "";
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
};

// Shorter names for Antigravity's scoped windows ("Gemini Models · weekly" -> "Gemini 7d").
const windowLabel = (w) => (w.label ?? w.id ?? "")
  .replace("Gemini Models", "Gemini").replace("Claude and GPT models", "Claude/GPT")
  .replace(" · weekly", " 7d").replace(" · 5h", " 5h");

// Short labels for the one-line rows.
const short = (w) => {
  const base = windowLabel(w);
  if (base === "5h" || base === "Gemini 5h") return "Session";
  if (base === "7d" || base === "Gemini 7d") return "Week";
  return base.replace("Claude/GPT", "Other").replace(" 5h", " 5h").replace(" 7d", " 7d");
};
// "5h" is the rolling session window, "7d" the week.
const friendly = (w) => {
  const base = windowLabel(w);
  if (base === "5h") return "Session";
  if (base === "7d") return "Week";
  return base.replace(/ 7d$/, " · week").replace(/ 5h$/, " · session");
};

// A window is real when its reset is a real date. A reset further away than the window lasts
// means nothing is counting right now (no use since it last reset).
function windowState(w) {
  if (w.unused) return { note: "unused", idle: true };
  // No reset time and nothing used: the window hasn't started (no use since it last reset).
  if (!w.resetsAt && !(w.pct > 0)) return { note: "not started", idle: true };
  const at = Date.parse(w.resetsAt ?? "");
  if (!Number.isFinite(at) || at < Date.UTC(2000, 0, 1)) return null;
  const left = at - Date.now();
  if (left <= 0) return { note: "reset since", at };
  if (w.durationS && left > w.durationS * 1000 * 1.05) return { note: "not started", at, idle: true };
  return { note: `resets in ${w.countdown ?? ""}`, at };
}

// At the pace used so far in this window, when it would reach 100% (only if that comes before
// its reset, and once at least a tenth of the window has gone by).
function pace(w, state, pct) {
  if (!state?.at || !w.durationS || state.idle || pct <= 0 || pct >= 100) return null;
  const now = Date.now(), dur = w.durationS * 1000;
  const elapsed = dur - (state.at - now);
  if (elapsed < dur * 0.1) return null;
  const rate = pct / elapsed;
  const fullAt = now + (100 - pct) / rate;
  if (fullAt >= state.at) return null;
  const d = new Date(fullAt), hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const hours = (fullAt - now) / 3600000;
  const short = hours < 1 ? `~${Math.max(1, Math.round(hours * 60))}m` : hours < 24 ? `~${Math.round(hours)}h` : `~${DAYS[d.getDay()]}`;
  return { short, long: `${hours < 24 ? "today" : DAYS[d.getDay()]} ${hm}` };
}

// base64url JSON from a JWT payload (no atob in the mod runtime).
function jwtClaims(token) {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const s = (token?.split(".")[1] ?? "").replace(/=+$/, "");
  let bits = 0, buf = 0, out = "";
  for (const ch of s) {
    const v = abc.indexOf(ch === "+" ? "-" : ch === "/" ? "_" : ch);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 255); }
  }
  try { return JSON.parse(decodeURIComponent(escape(out))); } catch { return null; }
}

export default class CcswapWatch extends View {
  init(_props, cx) {
    this.data = null;
    this.error = null;
    this.loading = false;
    this.fetchedAt = 0;
    this.codexPlan = null;
    this.agyLive = null;
    this.agyAt = 0;
    this.barWidths = {};
    this.hot = null;
    this.confirm = null;
    this.busy = null;
    this.notice = null;
    this.removing = {};
    this.auto = null;
    this.badge = undefined;
    if (checking()) return;
    this.alerts = new PhoneAlerts(async () => {
      try { return (await readTextFile(`${appHome()}/mods/ccswap-watch/ntfy-topic.txt`)).trim() || null; } catch { return null; }
    });
    this.desktop = new DesktopAlerts();
    cx.timer.every(4000, () => { this.alerts.tick(); this.desktop.tick(); });
    // Morning recap: once a day, the first time Herdr is in front after 5 am.
    cx.timer.every(20000, () => { this.recapOnce(); });
    // Living background (wallpaper.js): now, then every 10 minutes.
    this.wallpaper = new Wallpaper();
    this.wallpaper.tick().catch(() => {});
    cx.timer.every(10 * 60 * 1000, () => { this.wallpaper.tick().catch(() => {}); });
    cx.spawn(async (cx) => {
      const dir = `${home()}/.claude-swap-backup`;
      for (;;) {
        let changed;
        try { changed = await watchFolder(dir); } catch { return; }
        if (changed.some((f) => f === dir || /\/(sequence|accounts)\.json$/.test(f))) this.refresh(cx);
      }
    });
    cx.timer.every(REFRESH_MS, (cx) => {
      if (window()?.visible !== false) this.refresh(cx);
    });
    this.refresh(cx);
  }

  refresh(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await exec(`${home()}/.local/bin/ccswap`, ["list", "--json"], { timeout: 25000 });
        this.data = JSON.parse(r.stdout);
        const claude = (this.data.providers ?? []).find((p) => p.id === "claude");
        const act = (claude?.accounts ?? []).find((a) => a.active);
        const label = act ? (act.alias || act.email || "").replace(/@gmail\.com$/, "") : null;
        if (this.activeClaude && label && label !== this.activeClaude) {
          notify({ title: `Claude now uses ${label}`, body: `Switched from ${this.activeClaude}`, level: "info", timeout: 8000 });
        }
        if (label) this.activeClaude = label;
        const present = new Set((this.data.providers ?? []).flatMap((p) => (p.accounts ?? []).map((a) => `${p.id}-${a.number}`)));
        for (const [k, at] of Object.entries(this.removing)) {
          if (!present.has(k) || Date.now() - at > 120000) delete this.removing[k];
        }
        this.error = null;
        this.fetchedAt = Date.now();
      } catch (e) {
        const msg = String(e?.message ?? e).split("\n")[0];
        // Not installed yet (a new setup): say how to get it, not the raw error.
        this.error = /No such file|not found|cannot run/i.test(msg)
          ? "Accounts needs ccswap: run  uv tool install ccswap  then  ccswap add" : msg;
      }
      await this.readCodexPlan();
      try {
        const st = await exec(`${home()}/.local/bin/ccswap`, ["auto", "--service-status"], { timeout: 15000 });
        this.auto = !/not installed/i.test(st.stdout + st.stderr);
      } catch { this.auto = null; }
      if (Date.now() - this.agyAt > AGY_EVERY_MS) await this.readAgyUsage();
      this.loading = false;
      cx.notify();
    });
  }

  // `agy -p /usage` answers per model group and window. Unused buckets have no reset time.
  async readAgyUsage() {
    this.agyAt = Date.now();
    try {
      const r = await exec("agy", ["-p", "/usage", "--output-format", "json"], { cwd: home(), timeout: 90000 });
      const d = JSON.parse(r.stdout);
      if (d.status !== "SUCCESS") throw new Error("agy usage failed");
      const windows = [];
      for (const g of d.command?.data?.groups ?? []) {
        for (const b of g.buckets ?? []) {
          const frac = Number(b.remaining_fraction);
          if (!Number.isFinite(frac)) continue;
          windows.push({
            id: `${g.name}/${b.window}`,
            label: `${g.name} · ${b.window}`,
            pct: (1 - frac) * 100,
            resetsAt: b.reset_time ?? null,
            unused: !b.reset_time && frac >= 1,
            durationS: b.window === "weekly" ? 604800 : 18000,
          });
        }
      }
      for (const w of windows) {
        const at = Date.parse(w.resetsAt ?? "");
        if (Number.isFinite(at)) w.countdown = countdown(at - Date.now());
      }
      if (windows.length) this.agyLive = { windows, at: Date.now() };
    } catch {
      // keep the last live answer; the card says how old it is
    }
  }

  // ccswap's Codex plan can be stale; the login's own token says what ChatGPT plan is live
  // and when the paid one ends. Only those claims are kept, never the token.
  async readCodexPlan() {
    try {
      const auth = JSON.parse(await readTextFile(`${home()}/.codex/auth.json`));
      const c = jwtClaims(auth?.tokens?.id_token)?.["https://api.openai.com/auth"];
      if (!c) return;
      this.codexPlan = {
        plan: c.chatgpt_plan_type ?? null,
        until: Date.parse(c.chatgpt_subscription_active_until ?? "") || null,
      };
    } catch {
      this.codexPlan = null;
    }
  }

  ccswap(cx, args, id) {
    this.busy = id;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await exec(`${home()}/.local/bin/ccswap`, args, { timeout: 30000 });
        if (r.code !== 0) this.notice = (r.stderr || r.stdout).trim().split("\n")[0] || "ccswap failed";
      } catch (e) {
        this.notice = String(e?.message ?? e).split("\n")[0];
      }
      this.busy = null;
      this.refresh(cx);
    });
  }

  terminal(name, ...args) {
    run("tab.new", { name, argv: ["/bin/zsh", `${appHome()}/mods/ccswap-watch/account.sh`, ...args] });
  }

  // One line per limit: name, bar, % used, time to reset. Red only when nearly out.
  usageRow(t, w, key, active) {
    const state = windowState(w);
    if (!state) return null;
    const fresh = state.note === "reset since";
    const pct = fresh ? 0 : Math.max(0, Math.min(100, w.pct ?? 0));
    const width = this.barWidths[key] ?? 0;
    const hot = pct >= 90;
    const fill = hot ? t.blocked : active ? t.accent : t.muted;
    const left = state.note.startsWith("resets in ") ? state.note.slice(10) : "";
    const full = hot ? null : pace(w, state, pct);
    return h_flex().id(`row-${key}`).gap(8).items_center().h(22)
      .tooltip(full ? `${Math.round(pct)}% used. At this pace it's full ${full.long}, before it resets in ${left}`
        : left ? `${Math.round(pct)}% used, resets in ${left}` : `${Math.round(pct)}% used`)
      .child(div().w(52).flex_none().truncate().text_size(12).text_color(t.dim).child(short(w)))
      .child(div().id(`track-${key}`).flex_1().min_w(0).h(4).rounded(2).bg(t.raised)
        .on_size_change((size, cx) => {
          const px = Math.round(size.width / settings().zoom);
          if (px > 0 && px !== this.barWidths[key]) { this.barWidths[key] = px; cx.notify(); }
        })
        .child(div().id(`fill-${key}`).h(4).rounded(2).bg(fill)
          .w(Math.round((width * pct) / 100)).transition("width", { duration: 600, easing: "ease-out" })))
      .child(div().w(34).flex_none().text_right().text_size(12)
        .text_color(hot ? t.blocked : active ? t.foreground : t.muted).child(`${Math.round(pct)}%`))
      .child(div().w(44).flex_none().text_right().text_size(12).text_color(full ? t.ansi3 : t.dim).child(full ? full.short : left));
  }

  button(t, id, label, opts, action) {
    const { icon, color = t.muted, strong = false, danger = false } = opts ?? {};
    const bg = strong ? t.accent : danger ? t.blocked : "#00000000";
    const fg = strong ? t.accent_foreground : danger ? t.background : color;
    return h_flex().id(id).flex_none().gap(4).items_center().justify_center().px(label ? 8 : 0).h(22).rounded(6)
      .when(!label, (el) => el.w(22))
      .cursor_pointer().text_size(11).font_medium().text_color(fg).bg(bg)
      .hover((s) => (strong || danger) ? s.opacity(0.85) : s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .when(Boolean(icon), (el) => el.child(svg(icon).size(11).text_color(fg)))
      .when(Boolean(label), (el) => el.child(label));
  }

  accountCard(t, p, a) {
    const id = `${p.id}-${a.number}`;
    const hot = this.hot === id;
    const busy = this.busy === id;
    const confirming = this.confirm === id;
    const removing = Boolean(this.removing[id]);
    const caps = p.capabilities ?? {};
    const now = Date.now();
    const name = a.alias || (a.email ?? `Account ${a.number}`).replace(/@gmail\.com$/, "");

    // Only real problems get a line: an ended paid Codex plan, or a login about to expire.
    let plan = a.plan?.label ?? a.label ?? null;
    let warn = null;
    if (p.id === "codex" && a.active && this.codexPlan) {
      const { plan: cp, until } = this.codexPlan;
      if (cp) plan = cp[0].toUpperCase() + cp.slice(1);
      if (until && until < now) warn = `Paid plan ended ${dateOnly(until)}`;
    }
    const loginLeft = Date.parse(a.loginExpiresAt ?? "") - now;
    if (Number.isFinite(loginLeft) && loginLeft < 7 * DAY) {
      warn = loginLeft <= 0 ? "Login expired" : `Login expires in ${Math.max(1, Math.round(loginLeft / DAY))}d`;
    }

    const live = p.id === "agy" && a.active && this.agyLive ? this.agyLive : null;
    const windows = (live ? live.windows : (a.windows ?? [])).filter((w) => !w.unused);
    const old = !live && a.windowsSource === "lastGood";
    const rows = windows.map((w, i) => this.usageRow(t, w, `${id}-${w.id ?? i}`, a.active)).filter(Boolean);

    const actions = h_flex().gap(2).items_center()
      .when(!a.active && !a.disabled && caps.switch !== false, (el) =>
        el.child(this.button(t, `sw-${id}`, "Switch", { strong: true }, (cx) =>
          this.ccswap(cx, p.id === "claude" ? ["switch", String(a.number)] : [p.id, "switch", String(a.number)], id))))
      .when(Boolean(caps.disable), (el) =>
        el.child(this.button(t, `dis-${id}`, a.disabled ? "Resume" : "Pause", {}, (cx) => {
          const verb = a.disabled ? "enable" : "disable";
          this.ccswap(cx, p.id === "claude" ? [verb, String(a.number)] : [p.id, verb, String(a.number)], id);
        })))
      .child(this.button(t, `rm-${id}`, null, { icon: "mods/ccswap-watch/close.svg", color: t.dim }, (cx) => {
        this.confirm = id;
        cx.notify();
      }));

    return v_flex().id(`card-${id}`).gap(2).px(6).py(4).rounded(6)
      .hover((s) => s.bg(t.hover))
      .opacity(removing ? 0.4 : a.disabled ? 0.5 : 1).transition("opacity", 200)
      .on_hover((h, cx) => {
        if (h) this.hot = id;
        else if (this.hot === id) this.hot = null;
        cx.notify();
      })
      .child(h_flex().gap(6).items_center().h(24)
        .when(a.active, (el) => el.child(div().size(5).flex_none().rounded(3).bg(t.accent)))
        .child(div().min_w(0).truncate().text_size(12)
          .text_color(a.active ? t.foreground : t.muted).child(name))
        .when(Boolean(plan), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(plan)))
        .child(div().flex_1())
        .when(busy || removing, (el) => el.child(svg("mods/ccswap-watch/spinner.svg").size(12).text_color(t.dim).spin(900)))
        .when(hot && !busy && !removing && !confirming, (el) => el.child(actions)))
      .when(confirming, (el) => el.child(
        h_flex().gap(6).items_center()
          .child(div().flex_1().text_size(11.5).text_color(t.muted).child("Remove from ccswap?"))
          .child(this.button(t, `rmno-${id}`, "Cancel", {}, (cx) => { this.confirm = null; cx.notify(); }))
          .child(this.button(t, `rmyes-${id}`, "Remove", { danger: true }, (cx) => {
            this.confirm = null;
            this.removing[id] = now;
            this.terminal(`Remove ${PROVIDERS[p.id]?.title ?? p.id} account`, "remove", p.id, String(a.number));
            cx.notify();
          }))))
      .when(Boolean(warn), (el) => el.child(div().text_size(11).text_color(t.blocked).child(warn)))
      .children(rows)
      .when(old, (el) => el.child(div().text_size(11).text_color(t.dim).child("Usage may be out of date")));
  }

  section(t, p) {
    const meta = PROVIDERS[p.id] ?? { title: p.label ?? p.id, icon: null };
    const accounts = p.accounts ?? [];
    const ambiguous = /backend is ambiguous|fallback file conflict/.test(p.error ?? "");
    return v_flex().gap(6)
      .child(h_flex().gap(7).items_center().px(6).h(22)
        .when(Boolean(meta.icon), (el) => el.child(image(meta.icon).size(12).flex_none()))
        .child(div().text_size(11.5).text_color(t.dim).child(meta.title))
        .child(div().flex_1())
        .child(this.button(t, `add-${p.id}`, null, { icon: "mods/ccswap-watch/plus.svg", color: t.dim }, () =>
          this.terminal(`Add ${meta.title} account`, "add", p.id))))
      .when(Boolean(p.error), (el) => el.child(h_flex().gap(6).px(2).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.blocked).child(p.error))
        .when(ambiguous, (row) => row.child(this.button(t, `fix-${p.id}`, "Fix", {}, () =>
          this.terminal("Fix Antigravity login", "fix", "agy"))))))
      .when(!accounts.length && !p.error, (el) => el.child(
        div().px(6).text_size(12).text_color(t.dim).child("No accounts")))
      .children(accounts.map((a) => this.accountCard(t, p, a)));
  }

  render(cx) {
    return panelFade(this, "ccswap", this.body(), cx);
  }

  async recapOnce() {
    const now = new Date();
    if (this.recapBusy || now.getHours() < 5 || !window()?.active) return;
    if ((shared("setup.hidden") ?? []).includes("recap")) return;
    const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    const file = `${appHome()}/tools/recap-last.txt`;
    this.recapBusy = true;
    try {
      const last = await readTextFile(file);
      if (last?.trim() !== day) {
        await writeTextFile(file, day, last);
        run("mod.open", { name: "recap" });
      }
    } catch {}
    this.recapBusy = false;
  }

  body() {
    const t = theme();
    const waiting = agents().filter((a) => a.status === "blocked").length;
    const badge = waiting ? String(waiting) : null;
    if (!checking() && badge !== this.badge) { this.badge = badge; setBadge(badge); }
    const providers = (this.data?.providers ?? [])
      .slice().sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
    if (isCollapsed("ccswap")) return collapsedPanel(this, "ccswap", "Accounts", t);
    return v_flex().relative().size_full().px(12).pb(12)
      .child(
        h_flex().h(32).flex_none().px(2).gap(6).items_center()
          .child(panelTitle("ccswap", "Accounts", t))
          .child(div().flex_1())
          .when(this.auto !== null, (el) => el.child(
            h_flex().id("ccswap-auto").gap(5).items_center().px(6).h(22).rounded(6).cursor_pointer()
              .hover((s) => s.bg(t.hover))
              .on_click((_e, cx) => this.ccswap(cx, ["auto", this.auto ? "--uninstall-service" : "--install-service"], "auto"))
              .child(div().w(18).h(10).rounded(5).bg(this.auto ? t.accent : t.raised).relative()
                .child(div().id("ccswap-knob").absolute().top(1).size(8).rounded(4)
                  .bg(this.auto ? t.accent_foreground : t.dim)
                  .left(this.auto ? 9 : 1).transition("left", { duration: 160, easing: "ease-out" })))
              .child(div().text_size(11).text_color(this.auto ? t.muted : t.dim).child("Auto switch"))))
          .child(h_flex().id("ccswap-refresh").size(24).rounded(6).justify_center().items_center().cursor_pointer()
            .hover((s) => s.bg(t.hover))
            .on_click((_e, cx) => this.refresh(cx))
            .child(this.loading
              ? svg("mods/ccswap-watch/spinner.svg").size(12).text_color(t.dim).spin(900)
              : svg("mods/ccswap-watch/refresh.svg").size(12).text_color(t.dim))))
      .when(Boolean(this.error), (el) => el.child(div().pb(8).text_size(11.5).text_color(t.blocked).child(this.error)))
      .when(Boolean(this.notice), (el) => el.child(
        h_flex().id("ccswap-notice").gap(8).mb(8).p(8).rounded(8).items_center().bg(`${t.ansi3}14`).cursor_pointer()
          .on_click((_e, cx) => { this.notice = null; cx.notify(); })
          .child(div().flex_1().text_size(11).text_color(t.ansi3).child(this.notice))
          .child(svg("mods/ccswap-watch/close.svg").size(10).text_color(t.dim))))
      .child(v_flex().id("ccswap-list").flex_1().pt(2).pb(8).overflow_y_scrollbar()
        .child(fit("ccswap", 54 + (this.error ? 24 : 0) + (this.notice ? 48 : 0), v_flex().gap(12)
          .children(providers.flatMap((p, i) => [
            i > 0 ? div().h(1).mx(6).bg(t.border) : null,
            this.section(t, p),
          ]).filter(Boolean)))))
      .child(panelGrip(this, "ccswap", t));
  }
}
