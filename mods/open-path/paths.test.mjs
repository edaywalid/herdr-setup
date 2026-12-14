// node mods/open-path/paths.test.mjs
import assert from "node:assert/strict";
import { findPaths, split, plausible, resolveAll } from "./paths.js";

const text = [
  "⏺ Wrote the report to ~/work/report.pdf and the chart to out/chart.png.",
  "  See `src/app.ts:42:7` and https://example.com/a/b.png for more.",
  "  Version 1.2.3 is out, 3.5 too.",
  "  The build lives at /Users/me/very/long/folder/that/wraps/acro",
  "  ss/two/lines/build.pdf right there",
  "  README.md was updated.",
].join("\n");

const got = findPaths(text).map(c => c.path);
assert.ok(got.includes("~/work/report.pdf"));
assert.ok(got.includes("out/chart.png"));
assert.ok(got.includes("src/app.ts"));
assert.ok(got.includes("README.md"));
assert.ok(got.includes("/Users/me/very/long/folder/that/wraps/across/two/lines/build.pdf"), got.join("\n"));
assert.ok(!got.some(p => p.includes("example.com")), "URLs are not paths");
assert.ok(!got.includes("1.2.3") && !got.includes("3.5"));
assert.equal(got[0], "README.md", "newest (lowest) first");

assert.deepEqual(split("src/app.ts:42:7"), { path: "src/app.ts", line: 42, col: 7 });
assert.deepEqual(split("notes.md."), { path: "notes.md" });
assert.ok(plausible("docs/") && plausible("a.pdf") && !plausible("1.2.3") && !plausible("ok"));
assert.deepEqual(resolveAll("~/x.pdf", "/h", ["/c"]), ["/h/x.pdf"]);
assert.deepEqual(resolveAll("./x.pdf", "/h", ["/c", "/r", "/c"]), ["/c/x.pdf", "/r/x.pdf"]);
console.log("ok");
