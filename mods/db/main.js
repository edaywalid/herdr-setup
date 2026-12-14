import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, props, closeOverlay, theme, checking } from "herdr";
import { Entrance, fadeIn } from "./motion.js";

// Database peek: the Postgres databases running in Docker, their tables with row counts, and the
// first rows of a table, or any query you type. Everything runs read-only (the session refuses writes).
// Keys: ⌘↵ runs the query, esc closes.

const DOCKER = "docker"; // from PATH (OrbStack here; a stand-in in demo/)
const PG_IMAGE = /postgres|pgvector|postgis|timescale|supabase\/postgres/i;
const LIMIT = 100;
const SEP = "\u001f";

export default class Db extends View {
  init(_props, cx) {
    this.fade = new Entrance(cx);
    this.dbs = []; // { container, user, db, image }
    this.at = null; // selected db
    this.tables = [];
    this.table = null;
    this.result = null; // { cols, rows, note }
    this.error = null;
    this.busy = false;
    this.query = InputState.new({ placeholder: "SELECT … (read-only)  ⌘↵ to run" });
    this.query.on("submit", () => this.run(cx, this.query.value()));
    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        const r = await exec(DOCKER, ["ps", "--format", "{{.Names}}\t{{.Image}}"], { timeout: 10000 });
        const names = r.stdout.trim().split("\n").map((l) => l.split("\t")).filter(([, img]) => PG_IMAGE.test(img ?? ""));
        for (const [container, image] of names) {
          const env = await exec(DOCKER, ["inspect", "-f", "{{range .Config.Env}}{{println .}}{{end}}", container], { timeout: 8000 });
          const get = (k) => env.stdout.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1];
          const user = get("POSTGRES_USER") ?? "postgres";
          this.dbs.push({ container, image, user, db: get("POSTGRES_DB") ?? user });
        }
        if (!this.dbs.length) this.error = "No Postgres container is running";
      } catch (e) { const m = String(e?.message ?? e); this.error = /cannot run|No such file/i.test(m) ? "Database peek needs Docker (OrbStack): brew install --cask orbstack" : m.split("\n")[0]; }
      cx.notify();
      if (this.dbs.length) this.pick(cx, this.dbs[0]);
    });
  }

  async psql(d, sql) {
    const args = ["exec", "-i", d.container, "psql", "-U", d.user, "-d", d.db, "-X", "-q", "-A", "-F", SEP, "-P", "footer=off",
      "-v", "ON_ERROR_STOP=1", "-c", "SET default_transaction_read_only = on", "-c", "SET statement_timeout = '8s'", "-c", sql];
    const r = await exec(DOCKER, args, { timeout: 15000 });
    if (r.code !== 0) throw new Error((r.stderr || "query failed").replace(/^psql:[^:]*:\d+: /gm, "").trim().split("\n")[0]);
    const lines = r.stdout.replace(/\n$/, "").split("\n").filter((l) => l !== "SET");
    const cols = (lines.shift() ?? "").split(SEP);
    return { cols, rows: lines.map((l) => l.split(SEP)) };
  }

  pick(cx, d) {
    this.at = d;
    this.tables = [];
    this.table = null;
    this.result = null;
    this.error = null;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await this.psql(d, "SELECT n.nspname || '.' || c.relname, c.reltuples::bigint FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
          + "WHERE c.relkind IN ('r','p','v','m') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' ORDER BY 1");
        this.tables = r.rows.map(([name, n]) => ({ name: name.replace(/^public\./, ""), full: name, rows: Number(n) }));
      } catch (e) { this.error = String(e?.message ?? e); }
      cx.notify();
    });
  }

  open(cx, tb) {
    this.table = tb.full;
    const [schema, name] = tb.full.split(".");
    const sql = `SELECT * FROM "${schema}"."${name}" LIMIT ${LIMIT}`;
    this.query.set_value(sql);
    this.run(cx, sql);
  }

  run(cx, sql) {
    if (!this.at || !sql.trim() || this.busy) return;
    this.busy = true;
    this.error = null;
    cx.notify();
    cx.spawn(async (cx) => {
      const t0 = Date.now();
      try {
        const r = await this.psql(this.at, sql.trim().replace(/;+\s*$/, ""));
        this.result = { ...r, note: `${r.rows.length} row${r.rows.length === 1 ? "" : "s"} · ${Date.now() - t0} ms` };
      } catch (e) { this.error = String(e?.message ?? e); this.result = null; }
      this.busy = false;
      cx.notify();
    });
  }

  grid(t) {
    const r = this.result;
    if (!r) return div().flex_1();
    const w = r.cols.map((c, i) => Math.min(260, Math.max(60, 8 + 7 * Math.max(c.length, ...r.rows.slice(0, 40).map((row) => (row[i] ?? "").length)))));
    const cell = (text, i, head) => div().w(w[i]).flex_none().px(8).h(24).flex().items_center().overflow_hidden().whitespace_nowrap()
      .text_size(11.5).text_color(head ? t.muted : text === "" ? t.dim : t.foreground).font_family("Menlo")
      .child(head ? text : text === "" ? "∅" : text.length > 80 ? `${text.slice(0, 80)}…` : text);
    return v_flex().id("db-grid").flex_1().min_h(0).rounded(8).border_1().border_color(t.border).overflow_scroll()
      .child(h_flex().flex_none().bg(t.raised).children(r.cols.map((c, i) => cell(c, i, true))))
      .children(r.rows.map((row, j) => h_flex().id(`r-${j}`).flex_none().hover((s) => s.bg(t.hover))
        .children(r.cols.map((_c, i) => cell(row[i] ?? "", i, false)))));
  }

  render(_cx) {
    const t = theme();
    const chip = (d) => {
      const on = d === this.at;
      return h_flex().id(`db-${d.container}`).h(26).px(10).items_center().rounded(13).cursor_pointer()
        .bg(on ? t.selected : t.raised).border_1().border_color(on ? t.accent : "#00000000").hover((s) => s.bg(t.hover))
        .tooltip(`${d.container} · ${d.image}`)
        .on_click((_e, cx) => this.pick(cx, d))
        .child(div().text_size(12).text_color(on ? t.foreground : t.muted).child(`${d.db} · ${d.container.replace(/-postgres-\d+$/, "")}`));
    };
    return fadeIn(v_flex().id("db").size_full().p(14).gap(10)
      .on_key_down((e, cx) => {
        if (e.keystroke === "escape") { closeOverlay(props().overlay); cx.stop_propagation(); }
        else if (e.keystroke === "cmd-enter") { this.run(cx, this.query.value()); cx.stop_propagation(); }
      })
      .child(h_flex().gap(8).items_center()
        .child(div().text_size(15).font_semibold().text_color(t.foreground).child("Database"))
        .child(div().text_size(11).text_color(t.dim).child("read-only"))
        .child(div().flex_1())
        .children(this.dbs.map(chip)))
      .child(h_flex().flex_1().min_h(0).gap(12)
        .child(v_flex().id("db-tables").w(220).flex_none().h_full().gap(1).overflow_y_scrollbar()
          .children(this.tables.map((tb) => h_flex().id(`tb-${tb.full}`).h(26).px(8).gap(6).items_center().rounded(6).cursor_pointer()
            .bg(this.table === tb.full ? t.selected : "#00000000").hover((s) => s.bg(t.hover))
            .on_click((_e, cx) => this.open(cx, tb))
            .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(tb.name))
            .child(div().flex_none().text_size(10.5).text_color(t.dim).child(tb.rows < 0 ? "" : tb.rows >= 1000 ? `${Math.round(tb.rows / 1000)}k` : String(tb.rows))))))
        .child(v_flex().flex_1().min_w(0).h_full().gap(8)
          .child(h_flex().h(34).px(10).items_center().rounded(8).bg(t.hover).border_1().border_color(t.border)
            .child(Input.new(this.query).flex_1().h_full().text_size(12).font_family("Menlo").text_color(t.foreground)))
          .child(h_flex().h(16).gap(8)
            .child(div().text_size(11).text_color(this.error ? t.blocked : t.dim)
              .child(this.busy ? "Running…" : this.error ?? this.result?.note ?? (this.tables.length ? "Pick a table" : ""))))
          .child(this.grid(t)))), this.fade);
  }
}
