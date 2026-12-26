// May this addition go live by itself?  node scripts/land/gate.mjs <base commit>
// Run on the joined code. Prints what must wait for Daniel, and exits 1 if anything must.
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";

const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28 });
/* Only these may land without a person. A list of what is allowed, not of what is forbidden:
   logins, payments, the server, database rules, shared parts and this gate are all left off it. */
export const OPEN = [
  "prep-math/activity/", "home/games/", "engineering/", "virtual-lab/", "flashcards/",
  "exam-archive/national/drills/", "exam-archive/national/grammar/", "exam-archive/national/planner/",
  "exam-archive/national/puzzles/", "exam-archive/national/vocab/",
  "suggestions/", "corrections/", "responses/",
  "sitemap.xml", "scripts/check-space.mjs", "scripts/check-space-browser.mjs",
];
const NOTES = /^(suggestions|corrections|responses)\//;
const RISKY = [
  [/paystack|flutterwave|stripe\.com/i, "payments"],
  [/signInWith|createUserWith|sendPasswordReset|updatePassword/, "logins"],
  [/service_?account|private_key|sk_live|sk_test|api[_-]?secret/i, "secret keys"],
  [/\beval\s*\(|new Function\s*\(|document\.cookie|serviceWorker\.register/, "code that needs a person to read it"],
];
const LARGE = 5e6;

/** Reasons to wait. files: [status, path]; added: [path, line]; hosts: true when the site already uses a host. */
export function reasons(files, added, size, hosts) {
  const out = [];
  for (const [status, path] of files) {
    if (!OPEN.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p))) out.push(`${path} is outside the folders that may land by themselves`);
    else if (status === "D" && !NOTES.test(path)) out.push(`${path} is deleted`);
    else if (status !== "D" && size(path) > LARGE) out.push(`${path} is larger than 5 MB`);
  }
  for (const [path, line] of added) {
    if (!/\.(m?js|html|css|json)$/.test(path) || path.startsWith("scripts/")) continue;
    for (const [re, what] of RISKY) if (re.test(line)) out.push(`${path} touches ${what}`);
    for (const [, host] of line.matchAll(/(?:https?:|["'`(])\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)) if (!hosts(host)) out.push(`${path} talks to a new site, ${host}`);
  }
  return [...new Set(out)];
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("land/gate.mjs")) {
  const base = process.argv[2];
  const files = git("diff", "--no-renames", "--name-status", "-z", base, "HEAD").split("\0").filter(Boolean)
    .reduce((l, x, i, all) => (i % 2 ? l : [...l, [x, all[i + 1]]]), []);
  let path = "";
  const added = [];
  for (const line of git("diff", "--no-renames", "--unified=0", base, "HEAD", "--", ":!*.webp", ":!*.png").split("\n")) {
    if (line.startsWith("+++ ")) path = line.slice(6).trim();
    else if (line[0] === "+") added.push([path, line.slice(1)]);
  }
  const known = new Map();
  const hosts = (h) => {
    if (/(^|\.)(w3\.org|prepportal\.com\.ng)$/.test(h)) return true;
    if (!known.has(h)) {
      let yes = false;
      try { yes = !!git("grep", "-lF", "//" + h, base, "--", "*.js", "*.html"); } catch {}
      known.set(h, yes);
    }
    return known.get(h);
  };
  const why = files.length ? reasons(files, added, (p) => statSync(p).size, hosts) : ["there is nothing new in it"];
  console.log(why.length ? why.slice(0, 30).map((s) => "- " + s).join("\n") : `${files.length} files, all in folders that may land by themselves`);
  process.exit(why.length ? 1 : 0);
}
