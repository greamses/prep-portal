#!/usr/bin/env node
/* ============================================================================
   RENDER A PROMO FILM (tools/promo) FRAME BY FRAME, on a stepped clock
   ----------------------------------------------------------------------------
     node scripts/render-film/promo.mjs --film truck [--out out] [--fps 30]

   The page's clock is Playwright's: it moves only when this script moves it,
   one frame at a time, and a picture is taken after each step. A slow machine
   (GitHub's, with no graphics card, drawing a 3D bench in software) then
   makes the same smooth film as a fast one, only more slowly.

   Sound: the film reports each sound effect with its moment (film-fx sfx());
   the music bed is made by music.mjs to the film's length; ffmpeg mixes them
   under the picture. H.264 + AAC, index at the front.

   Beside the film: <film>.json (title, description, tags for youtube.mjs)
   and stills/ (a picture every few seconds, to check a render quickly).
   ========================================================================== */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const FILM = arg("film", "truck"), OUT = path.resolve(ROOT, arg("out", "out")), FPS = Number(arg("fps", 30));
const W = 1920, H = 1080, MAX_S = Number(arg("max-seconds", 420));
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const log = (...a) => console.log(`[promo ${FILM}]`, ...a);
fs.mkdirSync(path.join(OUT, "stills"), { recursive: true });

/* ── the site, served from this checkout, on "localhost" (the bench's test hooks answer only there) ── */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain", ".wasm": "application/wasm", ".env": "text/plain" };
const server = http.createServer((req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.startsWith("/api/")) { res.writeHead(503).end(); return; }
    let file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || /[\\/]\.env/.test(file)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file = `${file}.html`;
    if (!fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(500).end(); }
});
await new Promise((ok) => server.listen(0, "localhost", ok));
const BASE = `http://localhost:${server.address().port}`;

/* ── the browser ── */
const pw = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(process.env.PLAYWRIGHT_PATH).href : "playwright");
const chromium = pw.chromium || pw.default?.chromium;
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio", "--hide-scrollbars", "--force-color-profile=srgb", "--autoplay-policy=no-user-gesture-required"],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: "block" });
const page = await ctx.newPage();
page.on("console", (m) => { const t = m.text(); if (/^\[truck\]|film stopped|Error|error/.test(t)) log("page:", t.slice(0, 300)); });
page.on("pageerror", (e) => log("page error:", e.message.slice(0, 300)));
await ctx.route(/\/utils\/auth\/(login|premium)-guard\.js/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
await page.addInitScript(() => { try { localStorage.setItem("pp-film-sfx", "on"); window.speechSynthesis && (window.speechSynthesis.speak = () => {}); } catch { /* fine */ } });
const sounds = [];
await page.exposeFunction("__ppRenderSfx", (name, t) => { sounds.push({ name, t }); });

/* the clock: frozen, moved by hand */
await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
log("opening", `${BASE}/tools/promo/?film=${FILM}`);
await page.goto(`${BASE}/tools/promo/?film=${encodeURIComponent(FILM)}`, { waitUntil: "load", timeout: 120000 });
const real = (ms) => new Promise((r) => setTimeout(r, ms));

/* getting ready (the bench loads, the pictures are taken): the clock runs, nothing is filmed */
const startedReady = Date.now();
for (;;) {
  const s = await page.evaluate(() => ({ ready: !!window.__promoReady, done: !!window.__promoDone, err: window.__promoError || "" }));
  if (s.err) { log("STOPPED before the film:", s.err); break; }
  if (s.ready || s.done) break;
  if (Date.now() - startedReady > 25 * 60000) throw new Error("the film never got ready");
  await page.clock.runFor(100);
  await real(15);
}
log(`ready after ${((Date.now() - startedReady) / 1000).toFixed(0)} s`);

/* ── the picture: one step of the clock, one frame ── */
const cdp = await ctx.newCDPSession(page);
const video = path.join(OUT, `${FILM}.video.mp4`);
const enc = spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", String(FPS), video], { stdio: ["pipe", "inherit", "inherit"] });
const t0 = await page.evaluate(() => Date.now());
let n = 0, lastAt = 0;
const wall = Date.now();
for (;;) {
  const step = Math.round(((n + 1) * 1000) / FPS) - Math.round((n * 1000) / FPS);
  await page.clock.runFor(step);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
  const buf = Buffer.from(data, "base64");
  if (!enc.stdin.write(buf)) await once(enc.stdin, "drain");
  if (n % (FPS * 6) === 0) fs.writeFileSync(path.join(OUT, "stills", `${String(Math.round(n / FPS)).padStart(4, "0")}s.jpg`), buf);
  n++;
  if (n % 15 === 0) {
    const s = await page.evaluate(() => ({ done: !!window.__promoDone, err: window.__promoError || "" }));
    if (s.err && !lastAt) { log("FILM ERROR:", s.err); lastAt = n; }
    if (s.done) break;
  }
  if (n % (FPS * 10) === 0) log(`${n / FPS} s filmed, ${((Date.now() - wall) / 1000).toFixed(0)} s of work`);
  if (n > MAX_S * FPS) { log("too long: stopping"); break; }
}
for (let i = 0; i < FPS / 2; i++) { await page.clock.runFor(1000 / FPS); const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90 }); enc.stdin.write(Buffer.from(data, "base64")); n++; } // a breath at the end
enc.stdin.end();
await once(enc, "exit");
const secs = n / FPS;
log(`${secs.toFixed(1)} s, ${n} frames, ${sounds.length} sounds, ${((Date.now() - wall) / 60000).toFixed(1)} min`);

/* ── the sound ── */
await page.clock.resume();
const SFX = path.join(OUT, "sfx");
fs.mkdirSync(SFX, { recursive: true });
for (const name of new Set(sounds.map((s) => s.name))) {
  const b64 = await page.evaluate(async (nm) => (await import("/utils/components/workbook/film-fx.js")).renderSfxWav(nm), name).catch(() => null);
  if (b64) fs.writeFileSync(path.join(SFX, `${name}.wav`), Buffer.from(b64, "base64"));
}
await browser.close();
server.close();
const music = path.join(OUT, "music.wav");
execFileSync(process.execPath, [path.join(ROOT, "scripts/render-film/music.mjs"), "--seconds", String(Math.ceil(secs + 1)), "--out", music], { stdio: "inherit" });

const hits = sounds.map((s) => ({ f: path.join(SFX, `${s.name}.wav`), at: (s.t - t0) / 1000 })).filter((s) => s.at >= 0 && s.at < secs && fs.existsSync(s.f)).slice(0, 700);
const args = ["-y", "-loglevel", "error", "-i", video, "-i", music];
hits.forEach((h) => args.push("-i", h.f));
const lines = [`[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=0.42[m]`];
hits.forEach((h, i) => { const ms = Math.round(h.at * 1000); lines.push(`[${i + 2}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${ms}|${ms},volume=0.6[s${i}]`); });
lines.push(`[m]${hits.map((_, i) => `[s${i}]`).join("")}amix=inputs=${hits.length + 1}:normalize=0:dropout_transition=0,alimiter=limit=0.95[a]`);
const script = path.join(OUT, `${FILM}.mix.txt`);
fs.writeFileSync(script, lines.join(";\n"));
const final = path.join(OUT, `${FILM}.mp4`);
args.push("-filter_complex_script", script, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", String(secs), "-movflags", "+faststart", final);
const mix = spawn(FFMPEG, args, { stdio: ["ignore", "inherit", "inherit"] });
const [code] = await once(mix, "exit");
if (code) throw new Error(`ffmpeg mix exited ${code}`);
fs.rmSync(video, { force: true });

const META = {
  truck: {
    title: "Build a cardboard truck that drives | Maker Workshop",
    description: "A cardboard truck with a motor, two gears and four wheels, built step by step on Prep Portal's free Maker Workshop: trace the plans, cut the card, fit straws and skewers for axles, gear the motor 8 to 24, wire the battery and switch, then drive it over the hurdles.\n\nBuild it yourself, free: https://www.prepportal.com.ng/engineering/maker/",
    tags: ["cardboard truck", "DIY", "STEM", "engineering for kids", "gears", "motor", "Prep Portal", "Maker Workshop"],
  },
}[FILM] || { title: FILM, description: "", tags: [] };
fs.writeFileSync(path.join(OUT, `${FILM}.json`), JSON.stringify({ file: `${FILM}.mp4`, ...META }, null, 1));
log("done:", final, `${(fs.statSync(final).size / 1048576).toFixed(1)} MB`);
process.exit(0);
