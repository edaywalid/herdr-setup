import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextareaState, Textarea } from "gpui-base";
import { exec, props, closeOverlay, theme, checking, focused, agents, terminals, home } from "herdr";
import { Entrance, fadeIn } from "./motion.js";

// Write: a real text box over Herdr for the terminal you're in (an agent's prompt, a shell). Herdr's own
// text boxes join Arabic letters and run right to left, which terminals can't; the text is then pasted
// into that terminal and Enter is pressed. Only ⌘↵ or the Send button sends; Enter is a new line and esc
// only closes (a stray key must never send). ⌘I opens it.

const HC = () => `${home()}/.local/bin/hc`;

export default class Compose extends View {
  init(_props, cx) {
    this.fade = new Entrance(cx);
    const f = focused();
    // The terminal you're focused on (fixed when opened, so typing can't move it elsewhere).
    this.target = f?.terminal ?? f?.agent ?? null;
    const ag = agents().find((a) => a.address === this.target);
    const term = terminals().find((x) => x.address === this.target);
    this.label = ag ? `${ag.space_name} · ${ag.tab_name || ag.title}` : term?.name || term?.where || this.target || "no terminal";
    this.box = TextareaState.new({ placeholder: "اكتب هنا… / Write here…" });
    this.box.set_soft_wrap(true);
    this.box.focus();
    cx.timer.after(250, () => this.box.focus());
    this.error = null;
  }

  send(cx) {
    const text = this.box.value().trim();
    if (!text || !this.target || checking() || this.sending) return;
    this.sending = true;
    cx.spawn(async (cx) => {
      const r = await exec(HC(), ["send", this.target, text], { timeout: 8000 }).catch((e) => ({ code: 1, stderr: String(e) }));
      if (r.code === 0) closeOverlay(props().overlay);
      else { this.sending = false; this.error = (r.stderr || "couldn't send").trim().split("\n").pop(); cx.notify(); }
    });
  }

  render(_cx) {
    const t = theme();
    return fadeIn(v_flex().id("compose").size_full().p(14).gap(10)
      .on_key_down((e, cx) => {
        if (e.keystroke === "escape") { closeOverlay(props().overlay); cx.stop_propagation(); }
        else if (e.keystroke === "cmd-enter") { this.send(cx); cx.stop_propagation(); }
      })
      .child(h_flex().gap(8).items_center()
        .child(div().text_size(13.5).font_semibold().text_color(t.foreground).child("Write"))
        .child(div().flex_1().truncate().text_size(12).text_color(t.dim).child(`to ${this.label}`)))
      .child(div().flex_1().min_h(0).p(10).rounded(10).bg(t.hover).border_1().border_color(t.border)
        .child(Textarea.new(this.box).size_full().text_size(15).text_color(t.foreground)))
      .child(h_flex().gap(8).items_center()
        .child(div().flex_1().text_size(11).text_color(this.error ? t.blocked : t.dim)
          .child(this.error ?? "⌘Enter sends · Enter new line · esc closes without sending"))
        .child(h_flex().id("compose-send").h(28).px(14).items_center().rounded(8).bg(t.solid).cursor_pointer()
          .hover((s) => s.opacity(0.85)).on_click((_e, cx) => this.send(cx))
          .child(div().text_size(12.5).font_medium().text_color(t.solid_foreground).child("Send"))
          .child(div().text_size(11).text_color(t.solid_foreground).opacity(0.6).child("⌘↵")))), this.fade);
  }
}
