import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, window, checking, layout, settings, nextCommand, appHome } from "herdr";
import { panelGrip, panelTitle, isCollapsed, collapsedPanel, panelFade } from "./grip.js";
import { fit } from "./fit.js";
import { Entrance, fadeIn } from "./motion.js";

// Music: what Spotify is playing (songs from any playlist or album, podcasts, ads), with its cover,
// a seek bar and volume you can click or drag, and shuffle / previous / play / next / repeat.
// Talks to the Spotify app through AppleScript (no account or API key) and never starts it by itself.
// Keys: "now-playing.toggle", "now-playing.next", "now-playing.prev" in keys.json.

const OSA = "osascript"; // from PATH: a stand-in in demo/
const READ = `tell application "Spotify"
  set s to player state as string
  if s is "stopped" then return "stopped"
  set t to current track
  set u to character id 31
  return s & u & (name of t) & u & (artist of t) & u & (album of t) & u & (duration of t) & u & (player position) & u & (artwork url of t) & u & (id of t) & u & (shuffling as string) & u & (repeating as string) & u & (sound volume as string)
end tell`;
const ART_DIR = "mods/now-playing/art";
const tell = (cmd) => `tell application "Spotify" to ${cmd}`;

const clock = (s) => {
  const v = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), sec = v % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
const num = (v) => Number(String(v ?? "").replace(",", "."));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hidden = (node, id) => node?.id === id ? Boolean(node.hidden)
  : (node?.children ?? []).reduce((found, c) => found ?? hidden(c, id), undefined);

export default class NowPlaying extends View {
  init(_props, cx) {
    this.track = null; // { state, name, artist, album, kind, duration, position, art, id, shuffle, repeat, volume, at }
    this.running = false;
    this.err = null;
    this.arts = {}; // track id -> cover file under the app home
    this.artFade = new Entrance();
    this.widths = {}; // slider id -> measured width
    this.drag = null; // "seek" | "volume" while the pointer holds a bar
    this.preview = null; // fraction shown while dragging
    this.hover = null;
    this.quietUntil = 0; // after a command, skip reads briefly so the screen doesn't jump back
    this.gen = 0; // bumps on every command: a read started before the latest command is thrown away
    this.queue = []; // AppleScript commands, run one at a time in order
    if (checking()) return;
    this.poll(cx);
    cx.timer.every(1000, (cx) => {
      if (window()?.visible === false || this.drag) return;
      const shown = hidden(layout(), "p-music") === false && !isCollapsed("music");
      this.ticks = (this.ticks ?? 0) + 1;
      if (shown && this.track?.state === "playing") {
        if (this.ticks % 3 === 0) this.poll(cx);
        else cx.notify(); // the clock and bar move every second between reads
      } else if (this.ticks % 5 === 0) this.poll(cx);
    });
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "toggle") this.playPause(cx);
        else if (c === "next") this.skip(cx, 1);
        else if (c === "prev") this.skip(cx, -1);
      }
    });
  }

  // Where playback is now, counting time since the last read.
  elapsed() {
    const t = this.track;
    if (!t) return 0;
    const moving = t.state === "playing" ? (Date.now() - t.at) / 1000 : 0;
    return clamp(t.position + moving, 0, t.duration || Infinity);
  }

  poll(cx) {
    if (this.polling) return;
    this.polling = true;
    const gen = this.gen;
    const stale = () => gen !== this.gen || Date.now() < this.quietUntil;
    cx.spawn(async (cx) => {
      try {
        // Asking a closed Spotify through AppleScript would launch it: look first.
        this.running = (await exec("pgrep", ["-x", "Spotify"], { timeout: 4000 })).code === 0;
        if (!this.running) { this.track = null; this.err = null; }
        else if (Date.now() >= this.quietUntil) {
          const r = await exec(OSA, ["-e", READ], { timeout: 6000 });
          if (stale()) { /* a click happened meanwhile: this answer is older than the screen */ }
          else if (r.code !== 0) {
            this.err = /-1743|not allowed|not authori/i.test(r.stderr)
              ? "Herdr isn't allowed to control Spotify: System Settings > Privacy & Security > Automation"
              : "Spotify didn't answer";
          } else {
            this.err = null;
            const out = r.stdout.trim();
            if (out === "stopped") this.track = null;
            else this.take(cx, out.split("\u001f"));
          }
        }
      } catch (e) {
        this.err = /longer than|timed? ?out/i.test(String(e))
          ? "Allow Herdr to control Spotify in the macOS dialog" : "Spotify didn't answer";
      }
      this.polling = false;
      cx.notify();
      const t = this.track;
      if (t && !this.arts[t.id]) {
        try { await this.fetchArt(t); } catch {}
        cx.notify();
      }
    });
  }

  take(cx, [state, name, artist, album, dur, pos, art, id, shuffle, repeat, volume]) {
    if (id !== this.track?.id) this.artFade.play(cx);
    this.track = {
      state, name, artist, album, id, art,
      kind: id?.split(":")[1] ?? "track", // track | episode | ad
      duration: num(dur) / 1000, position: num(pos),
      shuffle: shuffle === "true", repeat: repeat === "true", volume: num(volume),
      at: Date.now(),
    };
  }

  async fetchArt(t) {
    if (!t.art?.startsWith("https://")) return;
    const file = `${ART_DIR}/${t.art.split("/").pop().replace(/[^\w-]/g, "")}.jpg`;
    const abs = `${appHome()}/${file}`;
    const have = await exec("/bin/test", ["-s", abs]);
    const r = have.code === 0 ? have
      : await exec("/usr/bin/curl", ["-fsS", "--max-time", "8", "-o", abs, t.art], { timeout: 10000 });
    if (r.code === 0) this.arts[t.id] = file;
    await exec("/bin/sh", ["-c", `cd "${appHome()}/${ART_DIR}" && ls -t | tail -n +13 | xargs rm -f`]);
  }

  // Runs AppleScript after the screen already shows the result; a read follows to confirm.
  send(cx, script, settle = 900) {
    this.gen += 1;
    this.quietUntil = Infinity; // no reads until the queue is empty and Spotify had time to settle
    this.queue.push(script);
    cx.notify();
    if (this.draining) return;
    this.draining = true;
    cx.spawn(async (cx) => {
      while (this.queue.length) {
        const next = this.queue.shift();
        try {
          if (!this.running) await exec("/usr/bin/open", ["-a", "Spotify"]);
          else await exec(OSA, ["-e", next], { timeout: 6000 });
        } catch {}
      }
      this.draining = false;
      const gen = this.gen;
      this.quietUntil = Date.now() + settle;
      cx.timer.after(settle, (cx) => {
        if (gen !== this.gen || this.draining) return; // a newer command owns the next read
        this.quietUntil = 0;
        this.polling = false;
        this.poll(cx);
      });
    });
  }

  playPause(cx) {
    const t = this.track;
    if (t) {
      t.position = this.elapsed();
      t.at = Date.now();
      t.state = t.state === "playing" ? "paused" : "playing";
    }
    // Say what the screen shows, not "toggle": fast clicks then can't end up out of step.
    this.send(cx, tell(t?.state === "paused" ? "pause" : "play"));
  }

  skip(cx, dir) {
    if (this.track?.kind === "episode") return this.seekTo(cx, this.elapsed() + (dir > 0 ? 30 : -15));
    this.send(cx, tell(dir > 0 ? "next track" : "previous track"), 600);
  }

  seekTo(cx, seconds) {
    const t = this.track;
    if (!t) return;
    t.position = clamp(seconds, 0, Math.max(0, t.duration - 1));
    t.at = Date.now();
    this.send(cx, tell(`set player position to ${t.position.toFixed(1)}`));
  }

  setVolume(cx, v) {
    if (!this.track) return;
    this.track.volume = Math.round(clamp(v, 0, 100));
    this.send(cx, tell(`set sound volume to ${this.track.volume}`), 600);
  }

  flip(cx, prop, key) {
    const t = this.track;
    if (!t) return;
    t[key] = !t[key];
    this.send(cx, tell(`set ${prop} to ${t[key]}`), 700);
  }

  // A bar to click or drag: seek or volume. `value` is 0..1; `commit(cx, fraction)` on release.
  slider(t, id, value, height, color, commit) {
    const frac = clamp(this.drag === id && this.preview !== null ? this.preview : value, 0, 1);
    const hot = this.hover === id || this.drag === id;
    const width = this.widths[id] ?? 0;
    const h = hot ? height + 2 : height;
    const at = (e) => (e.bounds?.width && e.local_position ? clamp(e.local_position.x / e.bounds.width, 0, 1) : null);
    return div().id(`${id}-hit`).relative().w_full().h(16).cursor_pointer()
      .on_size_change((size, cx) => {
        const px = Math.round(size.width / settings().zoom);
        if (px > 0 && px !== this.widths[id]) { this.widths[id] = px; cx.notify(); }
      })
      .on_hover((on, cx) => {
        if (on) this.hover = id;
        else if (this.hover === id) this.hover = null;
        cx.notify();
      })
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        const f = at(e);
        if (f === null) return;
        this.drag = id;
        this.preview = f;
        cx.notify();
      })
      .on_window_mouse_move((e, cx) => {
        if (this.drag !== id) return;
        if (e.pressed_button !== "left") { this.drag = null; this.preview = null; cx.notify(); return; }
        const f = at(e);
        if (f !== null && f !== this.preview) { this.preview = f; cx.notify(); }
      })
      .on_window_mouse_up("left", (e, cx) => {
        if (this.drag !== id) return;
        const f = at(e) ?? this.preview;
        this.drag = null;
        this.preview = null;
        if (f !== null) commit(cx, f);
        cx.notify();
      })
      .child(div().absolute().left(0).right(0).top(8 - h / 2).h(h).rounded(3).bg(t.raised))
      .child(div().id(`${id}-fill`).absolute().left(0).top(8 - h / 2).h(h).rounded(3).bg(hot ? t.accent : color)
        .w(Math.round(width * frac))
        .transition("width", { duration: this.drag === id ? 1 : id === "seek" ? 1000 : 200, easing: "linear" }))
      .when(hot && width > 0, (el) => el.child(div().absolute().top(3).size(10).rounded(5).bg(t.foreground)
        .left(clamp(Math.round(width * frac) - 5, -2, width - 8))));
  }

  control(t, id, icon, size, tip, action, opts = {}) {
    const { strong = false, on = null } = opts;
    const box = strong ? 38 : 30;
    const color = strong ? t.background : on === true ? t.accent : on === false ? t.dim : t.foreground;
    return h_flex().id(id).size(box).flex_none().rounded(box / 2).justify_center().items_center().cursor_pointer()
      .tooltip(tip)
      .bg(strong ? t.foreground : "#00000000")
      .hover((s) => strong ? s.opacity(0.85) : s.bg(t.hover))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(svg(`mods/now-playing/${icon}.svg`).size(size).text_color(color))
      .when(on === true, (el) => el.relative().child(div().absolute().bottom(3).size(3).rounded(2).bg(t.accent)));
  }

  // Three bars that dance while music plays.
  bars(t, playing) {
    const bar = (i, period) => div().id(`eq-${i}${playing ? "p" : ""}`).w(2).rounded(1).bg(playing ? t.accent : t.dim)
      .h(playing ? 8 : 3)
      .when(playing, (el) => el.loop("height", { from: 3, to: 11, period }));
    return h_flex().h(12).gap(2).items_end().flex_none()
      .child(bar(0, 700)).child(bar(1, 520)).child(bar(2, 860));
  }

  body() {
    const t = theme();
    if (isCollapsed("music")) return collapsedPanel(this, "music", "Music", t);
    const tr = this.track;
    const playing = tr?.state === "playing";
    const episode = tr?.kind === "episode";
    const ad = tr?.kind === "ad";
    const elapsed = this.drag === "seek" && this.preview !== null && tr ? this.preview * tr.duration : this.elapsed();
    const art = tr && this.arts[tr.id];
    const showInSpotify = (cx) => this.send(cx, tell("activate"), 300);

    const header = h_flex().h(32).flex_none().px(2).gap(6).items_center()
      .child(panelTitle("music", "Music", t))
      .child(div().flex_1())
      .when(playing, (el) => el.child(this.bars(t, true)));

    let content;
    if (!tr) {
      content = h_flex().px(6).gap(10).items_center()
        .child(div().flex_1().text_size(12).text_color(t.dim)
          .child(this.err ?? (this.running ? "Nothing playing. Pick something in Spotify." : "Spotify is closed")))
        .child(this.control(t, "np-start", "play", 14, this.running ? "Play" : "Open Spotify",
          (cx) => this.send(cx, tell("play")), { strong: true }));
    } else {
      content = v_flex().gap(12).px(6)
        .child(h_flex().gap(12).items_center()
          .child(fadeIn(div().id("np-art").size(64).flex_none().rounded(8).overflow_hidden().bg(t.raised).cursor_pointer()
            .tooltip("Show in Spotify")
            .on_click((_e, cx) => showInSpotify(cx))
            .when(Boolean(art), (el) => el.child(image(art).size(64).rounded(8)))
            .when(!art, (el) => el.child(h_flex().size_full().justify_center().items_center()
              .child(svg("mods/now-playing/music.svg").size(22).text_color(t.dim)))), this.artFade))
          .child(v_flex().id("np-title").flex_1().min_w(0).gap(2).cursor_pointer()
            .tooltip("Show in Spotify")
            .on_click((_e, cx) => showInSpotify(cx))
            .child(div().truncate().text_size(13).font_medium().text_color(t.foreground)
              .child(ad ? "Advertisement" : tr.name || "Untitled"))
            .child(div().truncate().text_size(12).text_color(t.muted)
              .child(episode ? (tr.album || "Podcast") : tr.artist || tr.album || "Spotify"))
            .when(!episode && Boolean(tr.artist && tr.album), (el) =>
              el.child(div().truncate().text_size(11).text_color(t.dim).child(tr.album)))))
        .child(v_flex().gap(0)
          .child(this.slider(t, "seek", tr.duration ? elapsed / tr.duration : 0, 4, playing ? t.foreground : t.muted,
            (cx, f) => this.seekTo(cx, f * tr.duration)))
          .child(h_flex().text_size(10.5).text_color(t.dim)
            .child(clock(elapsed)).child(div().flex_1())
            .child(tr.duration ? `-${clock(tr.duration - elapsed)}` : "")))
        .child(h_flex().justify_between().items_center()
          .child(this.control(t, "np-shuffle", "shuffle", 14, tr.shuffle ? "Shuffle: on" : "Shuffle: off",
            (cx) => this.flip(cx, "shuffling", "shuffle"), { on: tr.shuffle }))
          .child(h_flex().gap(8).items_center()
            .child(this.control(t, "np-prev", episode ? "back15" : "prev", episode ? 17 : 15,
              episode ? "Back 15 seconds" : "Previous", (cx) => this.skip(cx, -1)))
            .child(this.control(t, "np-play", playing ? "pause" : "play", 16, playing ? "Pause" : "Play",
              (cx) => this.playPause(cx), { strong: true }))
            .child(this.control(t, "np-next", episode ? "fwd30" : "next", episode ? 17 : 15,
              episode ? "Forward 30 seconds" : "Next", (cx) => this.skip(cx, 1))))
          .child(this.control(t, "np-repeat", "repeat", 14, tr.repeat ? "Repeat: on" : "Repeat: off",
            (cx) => this.flip(cx, "repeating", "repeat"), { on: tr.repeat })))
        .child(h_flex().gap(6).items_center()
          .child(this.control(t, "np-mute", tr.volume > 0 ? "volume" : "mute", 14, tr.volume > 0 ? "Mute" : "Unmute",
            (cx) => {
              if (tr.volume > 0) { this.lastVolume = tr.volume; this.setVolume(cx, 0); }
              else this.setVolume(cx, this.lastVolume || 60);
            }))
          .child(div().flex_1().child(this.slider(t, "volume", tr.volume / 100, 3, t.muted,
            (cx, f) => this.setVolume(cx, f * 100))))
          .child(div().w(24).flex_none().text_right().text_size(10.5).text_color(t.dim)
            .child(String(Math.round(this.drag === "volume" && this.preview !== null ? this.preview * 100 : tr.volume)))))
        .when(Boolean(this.err), (el) => el.child(div().text_size(11).text_color(t.dim).child(this.err)));
    }
    return v_flex().relative().size_full().px(12).pb(12)
      .child(header)
      .child(v_flex().id("np-scroll").flex_1().pt(2).overflow_y_scrollbar().child(fit("music", 50, content)))
      .child(panelGrip(this, "music", t));
  }

  render(cx) {
    return panelFade(this, "music", this.body(), cx);
  }
}
