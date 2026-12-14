import { element, thing } from "./element.mjs";
export const h_flex = () => element("h_flex");
export const v_flex = () => element("v_flex");
export const v_virtual_list = (...a) => element("v_virtual_list").args(...a);
// Widgets: any static constructor (Button.new, Scrollbar.vertical, ...) makes an element.
const widget = kind => new Proxy({}, { get: (_t, name) => (typeof name === "symbol" || name === "then" ? undefined : (...a) => element(kind)[name](...a)) });
export const Button = widget("Button"), Editor = widget("Editor"), Input = widget("Input"), Textarea = widget("Textarea"),
  TextView = widget("TextView"), Popup = widget("Popup"), Scrollbar = widget("Scrollbar");
const handle = () => ({ new: () => thing() });
export const InputState = handle(), EditorState = handle(), TextareaState = handle(), ScrollHandle = handle(), VirtualListScrollHandle = handle();
