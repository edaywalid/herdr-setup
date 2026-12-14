// Runs every mod test: `node tools/test/run.mjs` (or `npm test`). Each test file runs on its own, with
// the stand-ins of register.mjs; exits non-zero if any fails.
import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const register = join(root, "tools/test/register.mjs");
const files = readdirSync(join(root, "mods")).flatMap(m => {
  const dir = join(root, "mods", m);
  if (!statSync(dir).isDirectory()) return [];
  return readdirSync(dir).filter(f => /\.test\.(mjs|cjs|js)$/.test(f)).map(f => join(dir, f));
});
let failed = 0;
for (const f of files.sort()) {
  const r = spawnSync(process.execPath, ["--import", register, f], { cwd: dirname(f), encoding: "utf8" });
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${relative(root, f)}`);
  if (!ok) console.log((r.stderr || r.stdout).split("\n").filter(l => !/^\s+at /.test(l)).slice(0, 12).join("\n"));
}
console.log(`\n${files.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
