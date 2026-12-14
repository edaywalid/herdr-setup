// Reading what a stand-in view rendered.
const isEl = x => x && typeof x === "object" && Array.isArray(x.calls);
// Every string (and number) child under `el`, in order.
export function textOf(el) {
  if (el === null || el === undefined || el === false) return [];
  if (typeof el === "string" || typeof el === "number") return [String(el)];
  if (Array.isArray(el)) return el.flatMap(textOf);
  return isEl(el) ? el.kids.flatMap(textOf) : [];
}
// Every element under `el` (itself included) that had `method` called on it.
export function find(el, method) {
  if (!isEl(el)) return [];
  const here = el.calls.some(c => c[0] === method) ? [el] : [];
  return [...here, ...el.kids.flatMap(k => find(k, method))];
}
