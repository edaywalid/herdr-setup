import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, window, checking, appHome, home, readTextFile, writeTextFile, run, spaces, notify, layout, shared } from "herdr";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";
import { fit } from "./fit.js";

// Today: the next prayer with a countdown and the day's five times (computed here, no network),
// today's and tomorrow's calendar events (with a heads-up before each), and the semester's courses
// as buttons. Settings: mods/today/today.json (city, angles, offsets, study folder).

const CONFIG = "mods/today/today.json";
const CAL = "tools/bin/cal-today.sh";
const NAMES = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const fix = (a, b) => ((a % b) + b) % b;

// Prayer times for a local date, in minutes after local midnight.
function prayerTimes(date, p) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const jd = 367 * y - Math.floor((7 * (y + Math.floor((m + 9) / 12))) / 4) + Math.floor((275 * m) / 9) + d + 1721013.5 + 0.5;
  const D = jd - 2451545.0;
  const g = rad(fix(357.529 + 0.98560028 * D, 360));
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = rad(fix(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), 360));
  const e = rad(23.439 - 0.00000036 * D);
  const ra = fix(deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15, 24);
  const decl = Math.asin(Math.sin(e) * Math.sin(L));
  const eqt = q / 15 - ra;
  const tz = -date.getTimezoneOffset() / 60;
  const lat = rad(p.latitude);
  const noon = 12 + tz - p.longitude / 15 - eqt;
  const T = (alt) => deg(Math.acos((Math.sin(alt) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl)))) / 15;
  const asrAlt = Math.atan(1 / ((p.asr === "hanafi" ? 2 : 1) + Math.tan(Math.abs(lat - decl))));
  const hours = [
    noon - T(rad(-p.fajr_angle)),
    noon - T(rad(-0.833)),
    noon,
    noon + T(asrAlt),
    noon + T(rad(-0.833)),
    noon + T(rad(-p.isha_angle)),
  ];
  const off = p.offsets_minutes ?? {};
  return hours.map((h, i) => Math.round(fix(h * 60, 24 * 60) + (off[NAMES[i].toLowerCase()] ?? 0)));
}

// Whether the layout block `id` is hidden: undefined when the layout has no such block.
const hidden = (node, id) => node?.id === id ? Boolean(node.hidden)
  : (node?.children ?? []).reduce((found, c) => found ?? hidden(c, id), undefined);
const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.floor(min % 60)).padStart(2, "0")}`;
const clockOf = (ms) => { const d = new Date(ms); return hhmm(d.getHours() * 60 + d.getMinutes()); };
const left = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : m ? `${m}m` : `${s % 60}s`;
};
const expand = (p) => (p?.startsWith("~") ? home() + p.slice(1) : p);
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export default class Today extends View {
  init(_props, cx) {
    this.cfg = null;
    this.events = [];
    this.calErr = null;
    this.courses = [];
    this.told = {}; // alerts already given, by key
    if (checking()) return;
    this.load(cx);
    // Every redraw of a mod redraws the whole window, so redraw only when the text would change: once a minute,
    // and every second only in the last minute before a prayer (the countdown shows seconds then).
    cx.timer.every(1000, (cx) => {
      this.alerts(cx);
      if (window()?.visible === false || hidden(layout(), "p-today") !== false) return;
      const now = new Date(), minute = Math.floor(now.getTime() / 60000);
      const next = this.prayers(now)?.next?.at;
      if (minute !== this.drawnMinute || (next && next - now.getTime() < 61000)) { this.drawnMinute = minute; cx.notify(); }
    });
    cx.timer.every(5 * 60 * 1000, (cx) => this.load(cx));
  }

  load(cx) {
    cx.spawn(async (cx) => {
      try { this.cfg = JSON.parse(await readTextFile(`${appHome()}/${CONFIG}`)); this.cfgErr = null; }
      catch (e) { this.cfgErr = `today.json: ${String(e?.message ?? e).split("\n")[0]}`; }
      // Official prayer times for this month, and the ones next to it (yesterday's Isha, tomorrow's Fajr).
      const d = new Date();
      for (const off of [0, -1, 1]) await this.loadOfficial(new Date(d.getFullYear(), d.getMonth() + off, 15));
      try {
        const r = await exec(`${appHome()}/${CAL}`, [], { timeout: 60000 });
        if (r.stdout.includes('"error":"denied"')) this.calErr = "Allow calendar access: System Settings > Privacy & Security > Calendars";
        else if (r.stdout.includes('"error":"asking"')) this.calErr = "Allow \"Herdr calendar\" in the macOS dialog";
        else {
          this.calErr = null;
          this.events = r.stdout.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
        }
      } catch (e) { this.calErr = /longer than/.test(String(e)) ? "Allow Herdr to see your calendars in the macOS dialog" : null; }
      const folder = expand(this.cfg?.study?.folder ?? "");
      if (folder) try {
        const r = await exec("/usr/bin/find", [folder, "-mindepth", "1", "-maxdepth", "1", "-type", "d", "-not", "-name", ".*"], { timeout: 5000 });
        this.courses = r.stdout.trim().split("\n").filter(Boolean).map((p) => ({ name: p.split("/").pop(), path: p })).sort((a, b) => a.name.localeCompare(b.name));
      } catch {}
      cx.notify();
    });
  }

  // Official times: aladhan.com's monthly calendar for the city with the country's method (Algeria: 19,
  // the Ministry of Religious Affairs), fetched once a month and kept in data/prayer/. Only the city and
  // country are sent. Falls back to the local calculation when it can't be had.
  async loadOfficial(date) {
    const p = this.cfg?.prayer;
    if (!p || p.source === "local") return;
    const y = date.getFullYear(), m = date.getMonth() + 1;
    const key = `${y}-${m}`;
    if (this.official?.[key] || this.fetching?.[key]) return;
    (this.fetching ??= {})[key] = true;
    const file = `${appHome()}/data/prayer/${(p.city ?? "city").toLowerCase()}-${key}.json`;
    let text = null;
    try { text = await readTextFile(file); } catch {}
    if (!text) {
      const url = `https://api.aladhan.com/v1/calendarByCity/${y}/${m}?city=${encodeURIComponent(p.city ?? "")}`
        + `&country=${encodeURIComponent(p.country ?? "")}&method=${p.method ?? 19}`;
      try {
        const r = await exec("/usr/bin/curl", ["-fsS", "--max-time", "15", url], { timeout: 20000 });
        if (r.code === 0 && JSON.parse(r.stdout).code === 200) {
          text = r.stdout;
          await exec("/bin/mkdir", ["-p", `${appHome()}/data/prayer`]);
          await writeTextFile(file, text, null).catch(() => {});
        }
      } catch {}
    }
    this.fetching[key] = false;
    if (!text) return;
    try {
      const days = {};
      for (const d of JSON.parse(text).data) {
        const mins = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"].map((n) => {
          const [h, mm] = d.timings[n].split(" ")[0].split(":").map(Number);
          return h * 60 + mm;
        });
        days[d.date.gregorian.date] = { mins, hijri: `${Number(d.date.hijri.day)} ${d.date.hijri.month.en} ${d.date.hijri.year}` };
      }
      (this.official ??= {})[key] = days;
      this.source = "official";
    } catch {}
  }

  // A day's six times in minutes after midnight: official when known, else computed.
  timesFor(date) {
    const dd = `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;
    const day = this.official?.[`${date.getFullYear()}-${date.getMonth() + 1}`]?.[dd];
    return day ?? { mins: prayerTimes(date, this.cfg.prayer), hijri: null };
  }

  prayers(now) {
    const p = this.cfg?.prayer;
    if (!p) return null;
    const t = now.getTime();
    const base = dayStart(now);
    const day = (offset) => {
      const date = new Date(base + offset * 86400000 + 12 * 3600000);
      const { mins, hijri } = this.timesFor(date);
      const fri = date.getDay() === 5;
      return { hijri, list: NAMES.map((name, i) => ({ name, label: name === "Dhuhr" && fri ? "Jumuʿa" : name,
        at: base + offset * 86400000 + mins[i] * 60000, min: mins[i] })) };
    };
    const today = day(0), list = today.list;
    const prayed = (l) => l.filter((x) => x.name !== "Sunrise");
    const next = prayed(list).find((x) => x.at > t) ?? prayed(day(1).list)[0];
    // The prayer whose time it is, until the next one starts: Fajr until sunrise (then none until
    // Dhuhr), Isha through the night until Fajr. "Fresh" for now_minutes after its adhan.
    let current = prayed(list).filter((x) => x.at <= t).pop() ?? prayed(day(-1).list).pop();
    if (current?.name === "Fajr" && t >= list[1].at) current = null;
    if (current) current = { ...current, ends: current.name === "Fajr" ? list[1].at : null,
      fresh: t - current.at < (p.now_minutes ?? 30) * 60000 };
    return { list, next, current, row: list, hijri: today.hijri };
  }

  // Settings > Show & hide turns prayer and calendar reminders off (shared "setup.hidden").
  alerts(cx) {
    const now = new Date();
    const muted = shared("setup.hidden") ?? [];
    const pr = this.prayers(now);
    const p = this.cfg?.prayer;
    if (pr && p?.alert !== false && !muted.includes("prayer-reminders")) {
      for (const x of pr.list) {
        if (x.name === "Sunrise") continue;
        const key = `p-${x.at}`;
        const since = now.getTime() - x.at;
        // A reminder a few minutes before (remind_minutes_before, 0 = off).
        const before = (p.remind_minutes_before ?? 10) * 60000;
        if (before > 0 && -since <= before && -since > before - 60000 && !this.told[`r-${key}`]) {
          this.told[`r-${key}`] = true;
          notify({ title: `${x.label} in ${Math.round(before / 60000)} min`, body: `${x.label} at ${hhmm(x.min)}`, level: "info", timeout: 20000 });
        }
        if (since >= 0 && since < 60000 && !this.told[key]) {
          this.told[key] = true;
          notify({ title: `${x.label} · ${hhmm(x.min)}`, body: `It's time for ${x.label} in ${p.city ?? "your city"}`, level: "info", timeout: 60000 });
          if (p.pause_music !== false) {
            exec("/bin/sh", ["-c", 'pgrep -x Spotify >/dev/null && osascript -e \'tell application "Spotify" to pause\'']).catch(() => {});
          }
        }
      }
    }
    const ahead = (this.cfg?.calendar?.heads_up_minutes ?? 5) * 60000;
    for (const e of muted.includes("calendar-reminders") ? [] : this.events) {
      if (e.allDay) continue;
      const until = e.start - now.getTime();
      const key = `e-${e.title}-${e.start}`;
      if (until > 0 && until <= ahead && !this.told[key]) {
        this.told[key] = true;
        notify({ title: e.title, body: `Starts at ${clockOf(e.start)}${e.location ? ` · ${e.location}` : ""}`, level: "info", timeout: 30000 });
      }
    }
  }

  // Courses split into rows that fit the panel (about 34 characters of chip text per row).
  courseRows() {
    const rows = [];
    let row = [], used = 0;
    for (const c of this.courses) {
      const w = c.name.length + 4;
      if (row.length && used + w > 38) { rows.push(row); row = []; used = 0; }
      row.push(c);
      used += w;
    }
    if (row.length) rows.push(row);
    return rows;
  }

  openCourse(c) {
    const s = spaces().find((x) => !x.machine && (x.folder === c.path || x.folder?.startsWith(`${c.path}/`)));
    if (s) run("space.select", { id: s.id });
    else run("space.new", { name: c.name, folder: c.path });
  }

  section(t, label, right) {
    return h_flex().h(22).px(4).items_center()
      .child(div().text_size(11.5).text_color(t.dim).child(label))
      .child(div().flex_1())
      .when(Boolean(right), (el) => el.child(div().text_size(11).text_color(t.dim).child(right)));
  }

  body() {
    const t = theme();
    if (isCollapsed("today")) return collapsedPanel(this, "today", "Today", t);
    const now = new Date();
    const pr = this.prayers(now);
    const base = dayStart(now);
    const upcoming = this.events.filter((e) => e.end > now.getTime()).slice(0, 6);

    const city = this.cfg?.prayer?.city ?? "";
    const cur = pr?.current;
    const ago = (ms) => {
      const m = Math.floor(ms / 60000);
      if (m < 1) return "just now";
      if (m < 60) return m === 1 ? "1 min ago" : `${m} min ago`;
      return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m ago`;
    };
    // While a prayer's time is on: its name with "now", when it began (or, for Fajr, when it ends),
    // and the next one underneath. Otherwise the next prayer and the time left.
    const hero = !pr ? div() : cur
      ? v_flex().gap(2)
        .child(div().text_size(11.5).text_color(t.dim).child(`Now · ${city}`))
        .child(h_flex().gap(8).items_center()
          .child(div().text_size(20).font_semibold().text_color(t.foreground).child(cur.label))
          .child(div().px(7).py(1).rounded(8).bg(cur.fresh ? t.accent : t.raised).text_size(10.5).font_medium()
            .text_color(cur.fresh ? t.accent_foreground : t.muted).child(cur.fresh ? "now" : "time"))
          .child(div().flex_1())
          .child(div().text_size(12.5).text_color(t.muted)
            .child(cur.ends ? `ends at sunrise in ${left(cur.ends - now.getTime())}` : `began ${ago(now.getTime() - cur.at)}`)))
        .child(div().text_size(11.5).text_color(t.dim).child(`Next: ${pr.next.label} ${hhmm(pr.next.min)}, in ${left(pr.next.at - now.getTime())}`))
      : h_flex().items_end().gap(8)
        .child(v_flex()
          .child(div().text_size(11.5).text_color(t.dim).child(`Next · ${city}`))
          .child(h_flex().gap(8).items_end()
            .child(div().text_size(20).font_semibold().text_color(t.foreground).child(pr.next.label))
            .child(div().pb(2).text_size(13).text_color(t.muted).child(hhmm(pr.next.min)))))
        .child(div().flex_1())
        .child(div().pb(2).text_size(13).font_medium().text_color(t.accent).child(`in ${left(pr.next.at - now.getTime())}`));
    const prayerBlock = !pr ? div() : v_flex().gap(8).px(4)
      .child(hero)

      .child(h_flex().gap(4)
        .children(pr.row.filter((x) => x.name !== "Sunrise").map((x) => {
          const isNow = cur && x.name === cur.name;
          const isNext = x.name === pr.next.name && x.at === pr.next.at;
          const past = x.at <= now.getTime() && !isNow;
          return v_flex().id(`pr-${x.name}`).flex_1().py(5).items_center().rounded(7)
            .bg(isNow ? t.selected : "#00000000")
            .border_1().border_color(isNext && !isNow ? t.border : "#00000000")
            .child(div().text_size(10.5).text_color(isNow || isNext ? t.accent : t.dim).child(x.label))
            .child(div().text_size(12).font_medium().text_color(past ? t.dim : t.foreground).child(hhmm(x.min)));
        })));

    const event = (e, i) => {
      const live = e.start <= now.getTime() && e.end > now.getTime();
      const tomorrow = e.start >= base + 86400000;
      return h_flex().id(`ev-${i}`).h(26).px(6).gap(8).items_center().rounded(6).hover((s) => s.bg(t.hover))
        .tooltip([e.calendar, e.location].filter(Boolean).join(" · "))
        .child(div().w(3).h(14).rounded(2).bg(e.color || t.accent))
        .child(div().w(44).flex_none().text_size(11.5).text_color(live ? t.accent : t.dim)
          .child(e.allDay ? (tomorrow ? "tmrw" : "all day") : tomorrow ? `tmrw` : live ? "now" : clockOf(e.start)))
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(e.title))
        .when(!e.allDay && !live && !tomorrow, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(left(e.start - now.getTime()))));
    };

    const course = (c) => h_flex().id(`co-${c.name}`).h(24).px(8).items_center().rounded(6).cursor_pointer()
      .bg(t.raised).hover((s) => s.bg(t.hover)).tooltip(`Open ${c.path.replace(home(), "~")} as a space`)
      .on_click(() => this.openCourse(c))
      .child(div().text_size(11.5).text_color(t.muted).child(c.name));

    return v_flex().relative().size_full().px(12).pb(12)
      .child(h_flex().h(32).flex_none().px(2).gap(6).items_center()
        .child(panelTitle("today", "Today", t))
        .child(div().text_size(12).text_color(t.dim)
          .child(`${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}${pr?.hijri ? ` · ${pr.hijri}` : ""}`)))
      .when(Boolean(this.cfgErr), (el) => el.child(div().px(4).text_size(11.5).text_color(t.blocked).child(this.cfgErr)))
      .child(v_flex().id("today-scroll").flex_1().overflow_y_scrollbar().child(fit("today", 48 + (this.cfgErr ? 20 : 0), v_flex().gap(14)
        .child(prayerBlock)
        .child(v_flex().gap(2)
          .child(this.section(t, "Calendar", null))
          .when(Boolean(this.calErr), (el) => el.child(div().px(6).text_size(11.5).text_color(t.dim).child(this.calErr)))
          .when(!this.calErr && !upcoming.length, (el) => el.child(div().px(6).text_size(12).text_color(t.dim).child("Nothing else today")))
          .children(upcoming.map(event)))
        .when(this.courses.length > 0, (el) => el.child(v_flex().gap(6)
          .child(this.section(t, "Courses", null))
          // Fixed rows, not flex_wrap: a wrapping row measures 0 high, which broke the panel's fit height.
          .children(this.courseRows().map((row, i) => h_flex().id(`co-row-${i}`).gap(6).px(4).children(row.map(course)))))))))
      .child(panelGrip(this, "today", t));
  }

  render(cx) {
    return panelFade(this, "today", this.body(), cx);
  }
}
