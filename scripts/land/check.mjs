// The quick checks of an addition, on the joined code.  node scripts/land/check.mjs <base commit>
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const files = execFileSync("git", ["diff", "--diff-filter=d", "--name-only", process.argv[2], "HEAD"], { encoding: "utf8" }).split("\n").filter(Boolean);
const wrong = [];
for (const f of files) {
  if (/\.json$/.test(f)) try { JSON.parse(readFileSync(f, "utf8")); } catch (e) { wrong.push(`${f}: ${e.message}`); }
  if (!/\.m?js$/.test(f)) continue;
  const src = readFileSync(f, "utf8");
  const module = spawnSync(process.execPath, ["--input-type=module", "--check", "-"], { input: src, encoding: "utf8" });
  if (module.status && spawnSync(process.execPath, ["--input-type=commonjs", "--check", "-"], { input: src }).status)
    wrong.push(`${f} does not read as JavaScript: ${module.stderr.split("\n").find((l) => /Error/.test(l))}`);
  for (const [, from] of src.matchAll(/^\s*(?:import|export)\b[^"'`;]*?["'](\.{0,2}\/[^"'?]+)[^"']*["']/gm)) {
    const at = from.startsWith("/") ? from.slice(1) : join(dirname(f), from);
    if (!existsSync(at)) wrong.push(`${f} imports ${from}, which is not there`);
  }
}
for (const script of ["check-space.mjs", "check-grammar.mjs", "check-rules.mjs"]) {
  const r = spawnSync(process.execPath, ["scripts/" + script], { encoding: "utf8" });
  if (r.status) wrong.push(`scripts/${script} fails:\n${(r.stdout + r.stderr).split("\n").filter((l) => /not ok|✖|Error|✗/.test(l)).slice(0, 8).join("\n")}`);
}
console.log(wrong.length ? wrong.map((s) => "- " + s).join("\n") : `${files.length} files checked`);
process.exit(wrong.length ? 1 : 0);
