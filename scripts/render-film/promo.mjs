#!/usr/bin/env node
/* ============================================================================
   RENDER A PROMO FILM (tools/promo) FRAME BY FRAME, on a stepped clock
   ----------------------------------------------------------------------------
     node scripts/render-film/promo.mjs --film truck [--out out] [--fps 30]

   The page runs in slow motion (--slow, 6 times by default) while Chrome films it,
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

/* SLOW MOTION: every frame of the page (the film and the bench in its frame) lives K times slower
   than the wall: its clocks, its timers, its animation frames and its CSS animations. The machine
   then has K times as long to draw each moment, and the recording is played back K times faster.
   E is the moment both clocks agree. */
const K = Number(arg("slow", 6)), E = Date.now();
await ctx.addInitScript(({ K, E }) => {
  const pn = performance.now.bind(performance), origin = performance.timeOrigin, dn = Date.now;
  const vAbs = (abs) => E + (abs - E) / K;                   // a wall moment → the page's moment
  const vPerf = (p) => vAbs(origin + p) - origin;
  performance.now = () => vPerf(pn());
  const RD = Date;
  function FD(...a) { if (!new.target) return new RD(vAbs(dn())).toString(); return a.length ? new RD(...a) : new RD(vAbs(dn())); }
  FD.now = () => vAbs(dn()); FD.UTC = RD.UTC; FD.parse = RD.parse; FD.prototype = RD.prototype;
  window.Date = FD;
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window), raf = window.requestAnimationFrame.bind(window);
  window.setTimeout = (f, d = 0, ...x) => st(f, (+d || 0) * K, ...x);
  window.setInterval = (f, d = 0, ...x) => si(f, (+d || 0) * K, ...x);
  window.requestAnimationFrame = (cb) => raf((ts) => cb(vPerf(ts)));
}, { K, E });
log(`slow motion: ${K} times`);
log("opening", `${BASE}/tools/promo/?film=${FILM}`);
await page.goto(`${BASE}/tools/promo/?film=${encodeURIComponent(FILM)}`, { waitUntil: "load", timeout: 180000 });
const real = (ms) => new Promise((r) => setTimeout(r, ms));
const cdp = await ctx.newCDPSession(page);
await cdp.send("Animation.enable").catch(() => {});
await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / K }).catch(() => {});

/* PROGRESS, readable while it runs (GitHub shows a job's log only at the end): with PROMO_PROGRESS=1
   a line and the latest picture go on the "films" release every minute or so, as
   promo-progress.txt and promo-latest.jpg */
const said = [];
let sentAt = 0;
function report(line, pic = null, force = false) {
  said.push(`${new Date().toISOString().slice(11, 19)}  ${line}`);
  if (process.env.PROMO_PROGRESS !== "1" || (!force && Date.now() - sentAt < 60000)) return;
  sentAt = Date.now();
  try {
    fs.writeFileSync(path.join(OUT, "promo-progress.txt"), said.slice(-60).join("\n") + "\n");
    const files = [path.join(OUT, "promo-progress.txt")];
    if (pic) { fs.writeFileSync(path.join(OUT, "promo-latest.jpg"), pic); files.push(path.join(OUT, "promo-latest.jpg")); }
    spawn("gh", ["release", "upload", "films", ...files, "--clobber"], { stdio: "ignore" }).on("error", () => {});
  } catch { /* progress is a courtesy */ }
}
page.on("console", (m) => { const t = m.text(); if (/^\[truck\]/.test(t)) report(t.slice(0, 200)); });

/* getting ready (the bench loads, the pictures are taken): nothing is filmed */
const startedReady = Date.now();
for (;;) {
  const s = await page.evaluate(() => ({ ready: !!window.__promoReady, done: !!window.__promoDone, err: window.__promoError || "" }));
  if (s.err) { log("STOPPED before the film:", s.err); break; }
  if (s.ready || s.done) break;
  if (Date.now() - startedReady > 40 * 60000) throw new Error("the film never got ready");
  await real(500);
  report(`getting ready: ${((Date.now() - startedReady) / 1000).toFixed(0)} s`);
}
log(`ready after ${((Date.now() - startedReady) / 1000).toFixed(0)} s`);
report(`ready after ${((Date.now() - startedReady) / 1000).toFixed(0)} s; filming starts`, null, true);

/* ── the picture: Chrome's screencast, every frame it paints, with its wall time ── */
const FR = path.join(OUT, "frames");
fs.mkdirSync(FR, { recursive: true });
const shots = []; // { f, v: the page's moment, ms }
const vOf = (wallMs) => E + (wallMs - E) / K;
const t0 = vOf(Date.now());
const wall = Date.now();
let lastPic = null, lastStill = -1;
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  const v = vOf((metadata.timestamp || Date.now() / 1000) * 1000) - t0;
  if (v < 0) return;
  const f = path.join(FR, `${String(shots.length).padStart(6, "0")}.jpg`), buf = Buffer.from(data, "base64");
  fs.writeFileSync(f, buf);
  shots.push({ f, v });
  lastPic = buf;
  const sec = Math.floor(v / 1000);
  if (sec % 6 === 0 && sec !== lastStill) { lastStill = sec; fs.copyFileSync(f, path.join(OUT, "stills", `${String(sec).padStart(4, "0")}s.jpg`)); }
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
let errSeen = false;
for (;;) {
  await real(1000);
  const s = await page.evaluate(() => ({ done: !!window.__promoDone, err: window.__promoError || "" })).catch(() => ({ done: true, err: "page gone" }));
  if (s.err && !errSeen) { errSeen = true; log("FILM ERROR:", s.err); report(`FILM ERROR: ${s.err.slice(0, 300)}`, lastPic, true); }
  if (s.done) break;
  const filmed = (vOf(Date.now()) - t0) / 1000;
  if (Math.floor(filmed) % 10 === 0) { const l = `${filmed.toFixed(0)} s filmed, ${shots.length} pictures, ${((Date.now() - wall) / 60000).toFixed(1)} min of work`; log(l); report(l, lastPic); }
  if (filmed > MAX_S) { log("too long: stopping"); break; }
}
await real(K * 600); // a breath at the end
await cdp.send("Page.stopScreencast").catch(() => {});
const tEnd = vOf(Date.now()) - t0;
const secs = tEnd / 1000;

/* a steady FPS from what was painted: each tick shows the latest picture painted by then */
const video = path.join(OUT, `${FILM}.video.mp4`);
const enc = spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", String(FPS), video], { stdio: ["pipe", "inherit", "inherit"] });
const total = Math.round(secs * FPS);
let j = 0;
for (let n = 0; n < total; n++) {
  const at = (n * 1000) / FPS;
  while (j + 1 < shots.length && shots[j + 1].v <= at) j++;
  if (!shots.length) break;
  if (!enc.stdin.write(fs.readFileSync(shots[j].f))) await once(enc.stdin, "drain");
}
enc.stdin.end();
await once(enc, "exit");
fs.rmSync(FR, { recursive: true, force: true });
const n = total;
log(`${secs.toFixed(1)} s, ${shots.length} pictures painted, ${sounds.length} sounds, ${((Date.now() - wall) / 60000).toFixed(1)} min`);
report(`filmed ${secs.toFixed(1)} s from ${shots.length} pictures; mixing`, null, true);

/* ── the sound ── */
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
report(`done: ${secs.toFixed(1)} s of film`, null, true);
await real(3000);
process.exit(0);
