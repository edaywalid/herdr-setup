// A stand-in for a GPUI element: every builder call is recorded in `calls` ([name, args]) and returns the
// element, so chains work. `child`/`children` collect `kids` (strings stay strings); `when` and `when_some`
// run their callback as the app does, so tests see the branch that would render.
export function element(kind = "div") {
  const el = { kind, calls: [], kids: [] };
  const proxy = new Proxy(el, {
    get(target, name) {
      if (name in target || typeof name === "symbol") return target[name];
      if (name === "then") return undefined;
      return (...args) => {
        target.calls.push([name, args]);
        if (name === "child") { if (args[0] !== undefined && args[0] !== null && args[0] !== false) target.kids.push(args[0]); }
        else if (name === "children") for (const k of args[0] ?? []) { if (k !== undefined && k !== null && k !== false) target.kids.push(k); }
        else if (name === "when") { if (args[0]) return args[1](proxy) ?? proxy; }
        else if (name === "when_some") { if (args[0] !== undefined && args[0] !== null) return args[1](proxy, args[0]) ?? proxy; }
        else if (name === "when_else") return (args[0] ? args[1] : args[2])(proxy) ?? proxy;
        return proxy;
      };
    },
  });
  return proxy;
}

// Anything else the app hands out (handles, states): every property is a function that returns another.
export function thing() {
  const f = () => thing();
  return new Proxy(f, { get: (t, name) => (name === "then" ? undefined : typeof name === "symbol" ? t[name] : thing()) });
}
