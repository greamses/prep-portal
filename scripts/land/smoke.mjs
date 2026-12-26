// Open every page an addition touches, before and after it, on a computer and on a phone's screen.
//   node scripts/land/smoke.mjs <folder with the old site> <base commit>
// Fails on an error, or a missing file, that the old page did not have.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const [before, base] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)("playwright");
const files = execFileSync("git", ["diff", "--name-only", base, "HEAD"], { encoding: "utf8" }).split("\n").filter(Boolean);
const pages = new Set();
for (const f of files) {
  if (!/\.(m?js|css|html|json|webp|png|svg)$/.test(f) || f.startsWith("scripts/")) continue;
  let d = dirname(f);
  while (d !== "." && !existsSync(join(d, "index.html"))) d = dirname(d);
  if (d !== ".") pages.add("/" + d + "/");
}
if (pages.size > 15) throw new Error(`${pages.size} pages are touched: too many to land without a person`);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--mute-audio", "--enable-unsafe-swiftshader"] });
const OUTSIDE = /(^|\.)(gstatic\.com|googleapis\.com|jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)$/;
async function look(root, path, phone) {
  const page = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1240, height: 800 }, isMobile: phone, hasTouch: phone });
  const wrong = new Set();
  page.on("pageerror", (e) => wrong.add("error: " + e.message.split("\n")[0]));
  page.on("dialog", (d) => d.dismiss());
  await page.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.host !== "site.test") return OUTSIDE.test(u.host) && !/firestore|identitytoolkit/.test(u.host) ? route.continue() : route.abort();
    let file = join(root, decodeURIComponent(u.pathname));
    if (u.pathname.endsWith("/")) file = join(file, "index.html");
    if (!existsSync(file)) {
      if (!u.pathname.startsWith("/api/")) wrong.add("missing: " + u.pathname);
      return route.fulfill({ status: 404, body: "" });
    }
    return route.fulfill({ path: file });
  });
  await page.goto("https://site.test" + path, { waitUntil: "load", timeout: 45000 }).catch((e) => wrong.add("did not open: " + e.message.split("\n")[0]));
  await page.waitForTimeout(4000);
  await page.close();
  return wrong;
}
let bad = 0;
for (const path of pages) for (const phone of [false, true]) {
  const now = await look(resolve("."), path, phone);
  const old = now.size && existsSync(join(before, path, "index.html")) ? await look(resolve(before), path, phone) : new Set();
  const fresh = [...now].filter((x) => !old.has(x));
  bad += fresh.length;
  console.log(`${fresh.length ? "✗" : "✓"} ${path}${phone ? " (phone)" : ""}`);
  for (const x of fresh) console.log("  - " + x);
}
await browser.close();
process.exit(bad ? 1 : 0);
