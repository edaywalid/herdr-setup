// Repo hygiene that needs neither Herdr nor macOS (CI runs it): every JSON file parses, every mod has a
// main.js or link.js and a mod.json, no secret or machine-only file is tracked, no em dash in the docs.
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const tracked = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
const problems = [];

for (const f of tracked.filter(f => f.endsWith(".json")))
  try { JSON.parse(readFileSync(join(root, f), "utf8")); } catch (e) { problems.push(`${f}: ${e.message}`); }

const mods = [...new Set(tracked.filter(f => f.startsWith("mods/")).map(f => f.split("/")[1]))];
for (const m of mods) {
  const has = f => existsSync(join(root, "mods", m, f));
  if (!has("mod.json")) problems.push(`mods/${m}: no mod.json`);
  if (!has("main.js") && !has("link.js")) problems.push(`mods/${m}: no main.js or link.js`);
}

// Kept out of git on purpose (see .gitignore): tokens, personal presets, runtime state.
const FORBIDDEN = [/(^|\/)token\.txt$/, /remote-token\.txt$/, /ntfy-topic\.txt$/, /\.auth-header$/, /^space-logos\.json$/,
  /^projects\.json$/, /^mods\/today\/today\.json$/, /^(shared|view|window|seen|installed)\.json$/, /^data\//, /^telemetry\//];
for (const f of tracked) if (FORBIDDEN.some(re => re.test(f))) problems.push(`${f}: must not be tracked`);
// Anything .gitignore excludes (the viewer's cache holds pictures of opened files) must not be tracked either.
for (const f of execFileSync("git", ["ls-files", "-ci", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean))
  if (!FORBIDDEN.some(re => re.test(f))) problems.push(`${f}: ignored by .gitignore, must not be tracked`);

for (const f of tracked.filter(f => f.endsWith(".md")))
  if (readFileSync(join(root, f), "utf8").includes("\u2014")) problems.push(`${f}: has an em dash`);

// Smoothness: a native .loop() animates at 30 fps and every frame redraws the whole window, for as long as it is
// drawn. Our mods step with .frames() instead (a few redraws a second). Herdr's own mods (cloned_from) are left alone.
for (const f of tracked.filter(f => /^mods\/[^/]+\/[^/]+\.js$/.test(f) && !f.includes(".test."))) {
  const meta = join(root, f.split("/").slice(0, 2).join("/"), "mod.json");
  if (existsSync(meta) && readFileSync(meta, "utf8").includes("cloned_from")) continue;
  if (/\.loop\(\s*"/.test(readFileSync(join(root, f), "utf8"))) problems.push(`${f}: uses .loop() (30 fps whole-window redraw); step with .frames()`);
}

// Layouts are committed normalized (tools/layout-clean.py): no terminal address from one machine.
for (const f of tracked.filter(f => /^layouts\/herdr-.*\.json$/.test(f)))
  if (/"terminal":\s*"t\d+/.test(execFileSync("git", ["show", `:${f}`], { cwd: root, encoding: "utf8" }))) problems.push(`${f}: has a terminal address (run git add --renormalize layouts/)`);

if (problems.length) { console.log(problems.join("\n")); process.exit(1); }
console.log(`ok: ${tracked.filter(f => f.endsWith(".json")).length} JSON files, ${mods.length} mods, nothing private tracked`);
