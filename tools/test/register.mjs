// Lets mod tests run in plain Node: `node --import ./tools/test/register.mjs <file>.test.mjs`.
// Herdr's runtime modules (herdr, gpui-kit, gpui-base) only exist inside the app, so these are answered
// by small stand-ins in stubs/, plus herdr-test (helpers to read what a view rendered) and an fs/promises
// that also has the app's `exists`.
import { register } from "node:module";
register("./hooks.mjs", import.meta.url);

// The app gives each mod a localStorage; Node has none without a file. An in-memory one per test run.
if (!globalThis.localStorage || typeof globalThis.localStorage.getItem !== "function") {
  const store = new Map();
  globalThis.localStorage = {
    getItem: k => (store.has(String(k)) ? store.get(String(k)) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: k => { store.delete(String(k)); },
    clear: () => store.clear(),
    key: i => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  };
}
