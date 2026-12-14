// A stand-in for the app's `herdr` module. Tests change `state` to set up what the app would report;
// `state.exec(program, args, options)` answers exec() (default: success, no output).
const palette = new Proxy({}, { get: (_t, name) => (typeof name === "string" ? "#808080" : undefined) });
export const state = {
  shared: {}, settings: { font_size: 14, zoom: 1, dark: true }, theme: palette, window: { visible: true, active: true, platform: "macos" },
  spaces: [], panes: [], terminals: [], agents: [], keys: [], props: null, focused: null, layout: null, home: "/home/test",
  exec: () => ({ code: 0, stdout: "", stderr: "" }), ran: [], notes: [], files: {},
};
export const exec = async (program, args = [], options = {}) => state.exec(program, args, options);
export const hc = async (...a) => state.exec("hc", ...a);
export const shared = key => state.shared[key];
export const setShared = (key, value) => { state.shared[key] = value; };
export const settings = () => state.settings;
export const theme = () => state.theme;
export const themes = () => [];
export const window = () => state.window;
export const spaces = () => state.spaces;
export const panes = () => state.panes;
export const terminals = () => state.terminals;
export const agents = () => state.agents;
export const knownAgents = () => [];
export const machines = () => [];
export const keys = () => state.keys;
export const commands = () => [];
export const fonts = () => [];
export const layouts = () => [];
export const layoutOptions = () => ({});
export const layout = () => state.layout;
export const props = () => state.props;
export const focused = () => state.focused;
export const home = () => state.home;
export const appHome = () => `${state.home}/.config/herdr-app`;
export const checking = () => false;
export const updates = () => null;
export const telemetry = () => {};
export const run = (name, args) => { state.ran.push([name, args]); };
export const notify = n => { state.notes.push(n); };
export const openOverlay = o => { state.ran.push(["openOverlay", o]); return "overlay"; };
export const closeOverlay = () => {};
export const nextCommand = () => new Promise(() => {});
export const setAgentOrder = () => {};
export const setBadge = () => {};
export const playSound = () => {};
export const watchFolder = () => () => {};
export const pickFiles = async () => [];
export const pickFolder = async () => null;
export const readTextFile = async path => (path in state.files ? state.files[path] : null);
export const writeTextFile = async (path, text) => { state.files[path] = text; };
