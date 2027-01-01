#!/usr/bin/env node
/* ============================================================================
   RENDER A PREPBOT FILM TO A VIDEO FILE — no screen sharing, no watching
   ----------------------------------------------------------------------------
   *"I sent the media recorded video to my phone and it cuts after some
   seconds. I was hoping I can just click and download the video without
   watching it."*

   Runs on a GitHub Actions machine (.github/workflows/render-film.yml), or
   on any computer with Node, Chrome (Playwright) and ffmpeg:

     node scripts/render-film/render.mjs --film sim-eq [--voice <id>|dansum] [--out out]

   1. The site is served from this checkout; a headless Chrome opens
      tools/render/?film=<id>: PrepBot's real TV, its screen filling a
      1920 x 1080 window.
   2. PICTURE: Chrome's screencast streams every frame it paints, each with
      its time; frames go straight into ffmpeg at a constant 30 a second (a
      frame that does not change is repeated), so the video keeps the film's
      own time however busy the machine is.
   3. SOUND: every line PrepBot says is fetched from ElevenLabs here (the
      lesson voice: the same model, settings and lines-either-side the site
      uses — server/routes/tts.js), cached in .render-cache so a line is paid
      for once; a line the admin KEPT in the film editor plays from its
      recording instead. The page reports when each line and each drawing
      sound starts; ffmpeg lays the real files at those moments.
   4. The file: H.264 + AAC MP4 with its index at the front (+faststart),
      which phones, WhatsApp and YouTube all play to the end. Beside it,
      <id>.json: the title and a description with chapter times.

   Env: ELEVENLABS_API_KEY (the voice), FFMPEG (default "ffmpeg"),
        CHROME_PATH (optional), PLAYWRIGHT_PATH (optional, a path to the module).
   ========================================================================== */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const FILM = arg("film");
if (!FILM) { console.error("usage: render.mjs --film <id> [--voice <id>|dansum] [--out dir] [--encode 0]"); process.exit(2); }
const OUT = path.resolve(ROOT, arg("out", "out"));
const ENCODE = arg("encode", "1") !== "0";
/* ffmpeg (GitHub, any machine with it) or Chrome's own H.264 + AAC encoders (WebCodecs) and a
   JavaScript MP4 writer: the same phone-safe file where there is no ffmpeg */
const ENCODER = arg("encoder", "ffmpeg");
const WEB = ENCODE && ENCODER === "webcodecs";
const FRAMES = path.join(OUT, `${FILM}.frames`);
const LIB = path.join(ROOT, ".render-cache", "lib");
async function muxerLib() {
  const f = path.join(LIB, "mp4-muxer.mjs");
  if (fs.existsSync(f) && fs.statSync(f).size > 10000) return;
  fs.mkdirSync(LIB, { recursive: true });
  for (let i = 1; i <= 6; i++) {
    try {
      const r = await fetch("https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.mjs");
      if (r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); return; }
    } catch { /* again */ }
    await new Promise((ok) => setTimeout(ok, i * 2000));
  }
  throw new Error("could not fetch the MP4 writer (mp4-muxer)");
}
/* a TOUR drives the real site: here, served from this checkout with no account, the pages' sign-in
   guards are switched off and the tour's test mode lifts their veils (tools/tour/tour.js unveil) */
const TOUR = FILM.startsWith("tour-");
const FPS = Number(arg("fps", 30));
const W = Number(arg("width", 1920)), H = Number(arg("height", 1080));
const MAX_MIN = Number(arg("max-minutes", 45));
const FFMPEG = process.env.FFMPEG || "ffmpeg";
/* the key from the environment, or (on this computer) from server/.env, which git ignores */
const fromDotEnv = (name) => {
  try {
    const line = fs.readFileSync(path.join(ROOT, "server/.env"), "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
    return line ? line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") : "";
  } catch { return ""; }
};
const API_KEY = process.env.ELEVENLABS_API_KEY || fromDotEnv("ELEVENLABS_API_KEY");
const CACHE = path.join(ROOT, ".render-cache");
const TTS = path.join(CACHE, "tts"), KEPT = path.join(CACHE, "kept"), SFX = path.join(CACHE, "sfx");
for (const d of [OUT, TTS, KEPT, SFX]) fs.mkdirSync(d, { recursive: true });
const log = (...a) => console.log(`[render ${FILM}]`, ...a);

/* ── the voice: as server/routes/tts.js says a lesson line ─────────────────── */
const ALICIA = "BFd5oBc2DDna33pSi4Gf"; // she replaced Alice on 2026-12-31
const MODEL = "eleven_multilingual_v2";
const SETTINGS = { stability: 0.5, similarity_boost: 0.8, style: 0.12, use_speaker_boost: true, speed: 0.94 };
let VOICE = arg("voice", ALICIA);

async function resolveVoice() {
  if (VOICE !== "dansum") return;
  const r = await fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": API_KEY } });
  const { voices = [] } = r.ok ? await r.json() : {};
  const name = (v) => String(v.name || "").trim().toLowerCase();
  const hit = voices.find((v) => name(v) === "dansum") || voices.find((v) => name(v).includes("dansum"));
  VOICE = hit ? hit.voice_id : ALICIA;
  log("voice dansum ->", hit ? VOICE : "not found, Alicia");
}

let paid = 0, reused = 0;
async function tts(text, prev, next) {
  const p = String(prev || "").slice(-600).trim(), n = String(next || "").slice(-600).trim().slice(0, 600);
  const key = crypto.createHash("sha1").update(JSON.stringify([VOICE, MODEL, SETTINGS, p, text, n])).digest("hex");
  const file = path.join(TTS, `${key}.mp3`);
  if (fs.existsSync(file)) { reused++; return `/__render/audio/${key}.mp3`; }
  /* TESTING WITHOUT A KEY: a silent line as long as the words would take to say (2.6 words a second) */
  if (!API_KEY && process.env.RENDER_FAKE_VOICE === "1") {
    const secs = Math.max(0.6, text.split(/\s+/).length / 2.6), rate = 8000, n = Math.round(secs * rate);
    const wav = Buffer.alloc(44 + n * 2);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
    fs.writeFileSync(path.join(TTS, `${key}.wav`), wav);
    return `/__render/audio/${key}.wav`;
  }
  if (!API_KEY) throw new Error("ELEVENLABS_API_KEY is not set: the film would have no voice");
  let plain = false;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}`, {
      method: "POST",
      headers: { "xi-api-key": API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text, model_id: MODEL,
        voice_settings: plain ? { stability: 0.5, similarity_boost: 0.8 } : SETTINGS,
        ...(p && !plain ? { previous_text: p } : {}),
        ...(n && !plain ? { next_text: n } : {}),
      }),
    });
    if (r.ok) {
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      paid++;
      return `/__render/audio/${key}.mp3`;
    }
    const body = (await r.text().catch(() => "")).slice(0, 200);
    if ([400, 422].includes(r.status) && !plain) { plain = true; continue; }
    if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, attempt * 3000)); continue; }
    throw new Error(r.status === 401 ? `ElevenLabs refused the key (${body.includes("missing_permissions") ? "it lacks the Text to Speech permission" : "unauthorised"})` : `ElevenLabs ${r.status}: ${body}`);
  }
  throw new Error("ElevenLabs kept failing");
}

/* ── the site, served from this checkout ───────────────────────────────────── */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ttf": "font/ttf", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file;
    if (req.method === "PUT" && p.startsWith("/__render/piece/")) {
      const dest = path.join(OUT, path.basename(p));
      const pos = Number(new URL(req.url, "http://x").searchParams.get("pos") || 0);
      const parts = [];
      req.on("data", (d) => parts.push(d));
      req.on("end", () => {
        const buf = Buffer.concat(parts);
        const fd = fs.openSync(dest, fs.existsSync(dest) ? "r+" : "w");
        fs.writeSync(fd, buf, 0, buf.length, pos);
        fs.closeSync(fd);
        res.writeHead(200).end("ok");
      });
      return;
    }
    if (req.method === "PUT" && p.startsWith("/__render/save/")) {
      const w = fs.createWriteStream(path.join(OUT, path.basename(p)));
      req.pipe(w);
      w.on("finish", () => res.writeHead(200).end("saved"));
      return;
    }
    if (p.startsWith("/__render/audio/")) file = path.join(TTS, path.basename(p));
    else if (p.startsWith("/__render/frames/")) file = path.join(FRAMES, path.basename(p));
    else if (p.startsWith("/__render/kept/")) file = path.join(KEPT, path.basename(p));
    else if (p.startsWith("/__render/sfx/")) file = path.join(SFX, path.basename(p));
    else if (p.startsWith("/__render/lib/")) file = path.join(LIB, path.basename(p));
    else {
      file = path.join(ROOT, p);
      if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    }
    if (!fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(500).end(); }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${server.address().port}`;

/* ── the browser ───────────────────────────────────────────────────────────── */
const pw = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(process.env.PLAYWRIGHT_PATH).href : "playwright");
const chromium = pw.chromium || pw.default?.chromium;
await resolveVoice();
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--hide-scrollbars", "--force-color-profile=srgb"],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: "block" });
const page = await ctx.newPage();
page.on("pageerror", (e) => log("page error:", e.message.slice(0, 200)));
await page.addInitScript(() => {
  try {
    localStorage.setItem("pp-film-sfx", "on");
    localStorage.setItem("prepbot-voice", "talk");
    localStorage.setItem("prepbot-bubble", "off");     // no subtitles in the video
  } catch { /* fine */ }
});
/* the site's own server is not here: its API answers "unavailable" at once instead of hanging */
/* THE OUTSIDE WORLD, FETCHED HERE WITH RETRIES AND KEPT: a kept voice on Cloudinary, MathJax and its
   fonts, the web fonts, GSAP. A connection the browser lost used to drop the closing line silently
   and leave the maths in plain text; here a file is asked for again until it comes, then kept in
   .render-cache/net for the next render. */
const NET = path.join(CACHE, "net");
fs.mkdirSync(NET, { recursive: true });
const OUTSIDE = /^https:\/\/(res\.cloudinary\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com|cdnjs\.cloudflare\.com|www\.gstatic\.com)\//;
await ctx.route((u) => OUTSIDE.test(u.href), async (route) => {
  const req = route.request();
  if (req.method() !== "GET") return route.continue();
  const url = req.url();
  const fresh = /[?&]cb=/.test(url);                       // a manifest asked for fresh: not kept
  const key = crypto.createHash("sha1").update(url).digest("hex");
  const body = path.join(NET, key), head = `${body}.json`;
  const send = (buf, type, status = 200) => route.fulfill({ status, body: buf, headers: { "content-type": type || "application/octet-stream", "access-control-allow-origin": "*" } });
  if (!fresh && fs.existsSync(body) && fs.existsSync(head)) return send(fs.readFileSync(body), JSON.parse(fs.readFileSync(head, "utf8")).type);
  for (let i = 1; i <= 6; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": req.headers()["user-agent"] || "Mozilla/5.0" } });
      if (r.status === 404 || r.status === 403) return send(Buffer.from(""), "text/plain", r.status);
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer()), type = r.headers.get("content-type") || "";
        if (!fresh) { fs.writeFileSync(body, buf); fs.writeFileSync(head, JSON.stringify({ url, type })); }
        return send(buf, type);
      }
    } catch { /* again */ }
    await new Promise((ok) => setTimeout(ok, i * 1500));
  }
  log("could not fetch", url.slice(0, 100));
  return route.abort();
});
await page.route("**/api/**", (r) => r.fulfill({ status: 503, body: "" }));
/* ...except the KEPT VOICE: the lines the admin saved live on Cloudinary (server/routes/tts.js
   /kept), one manifest per film; read straight from there, so a kept line is never paid for again */
const CLOUDINARY = process.env.CLOUDINARY_CLOUD_NAME || "duvqnpvbu";
await page.route("**/api/tts/kept*", async (r) => {
  const film = new URL(r.request().url()).searchParams.get("film") || "";
  let lines = {};
  try {
    const m = await fetch(`https://res.cloudinary.com/${CLOUDINARY}/raw/upload/prep-portal/film-audio/${encodeURIComponent(film)}/manifest.json?cb=${Date.now()}`);
    if (m.ok) lines = (await m.json())?.lines || {};
  } catch { /* none kept */ }
  if (Object.keys(lines).length) log(`kept voice for ${film}: ${Object.keys(lines).length} lines`);
  r.fulfill({ contentType: "application/json", body: JSON.stringify({ lines }) });
});
if (TOUR) {
  const empty = (r) => r.fulfill({ contentType: "text/javascript", body: "" });
  await ctx.route("**/utils/auth/login-guard.js", empty);
  await ctx.route("**/utils/auth/premium-guard.js", empty);
}

const said = [], sounds = [], steps = [];
let ended = null;
const endP = new Promise((ok) => { ended = ok; });
/* A REFUSED VOICE STOPS THE RENDER: the page would quietly carry on without one, and a silent video
   is worse than no video */
let fatal = null;
await page.exposeFunction("__ppRenderVoice", async (text, prev, next) => {
  try { return await tts(text, prev, next); }
  catch (e) { if (!fatal) { fatal = e; log("STOPPING:", e.message); ended(); } return null; }
});
await page.exposeFunction("__ppRenderSaid", (src, t) => { said.push({ src, t }); });
await page.exposeFunction("__ppRenderSfx", (name, t) => { sounds.push({ name, t }); });
await page.exposeFunction("__ppRenderStep", (i, chapter, t) => { steps.push({ i, chapter, t }); });
await page.exposeFunction("__ppRenderEnd", () => ended());

/* --resume: a render stopped after its capture (the machine short of memory, the network gone) is
   finished from what it left on disk — the frames, the voice and the chapters — without playing the
   film again */
const RESUME = process.argv.includes("--resume");
const videoPath = path.join(OUT, `${FILM}.video.mp4`);
let meta = null, t0 = null, tEnd = null, frameList = [], written = 0;
if (RESUME) {
  const tl = JSON.parse(fs.readFileSync(path.join(OUT, `${FILM}.timeline.json`), "utf8"));
  if (!tl.frames?.length || !fs.existsSync(FRAMES)) throw new Error("nothing to resume: no frames were kept");
  t0 = tl.t0; tEnd = tl.t0 + tl.ms; frameList = tl.frames;
  said.push(...tl.said); sounds.push(...tl.sounds); steps.push(...tl.steps);
  const prev = fs.existsSync(path.join(OUT, `${FILM}.json`)) ? JSON.parse(fs.readFileSync(path.join(OUT, `${FILM}.json`), "utf8")) : {};
  meta = tl.meta || { id: FILM, name: String(prev.title || FILM).replace(/ \| PrepBot TV$/, ""), of: "", topic: "" };
  await page.goto(`${BASE}/tools/render/blank.html`);
  log(`resuming from ${frameList.length} frames, ${said.length} lines`);
} else {
log("opening", `${BASE}/tools/render/?film=${FILM}`);
await page.goto(`${BASE}/tools/render/?film=${encodeURIComponent(FILM)}${TOUR ? "&test=1" : ""}`, { waitUntil: "load", timeout: 120000 });
await page.waitForFunction(() => window.__renderReady === true, null, { timeout: 120000 });
meta = await page.evaluate(() => window.__renderFilm);

/* ── the picture: the screencast, straight into ffmpeg ─────────────────────── */
// WebCodecs: each changed frame once, with its time (frameList)
if (WEB) { fs.rmSync(FRAMES, { recursive: true, force: true }); fs.mkdirSync(FRAMES, { recursive: true }); }
const ff = ENCODE && !WEB ? spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
  "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), videoPath], { stdio: ["pipe", "inherit", "inherit"] }) : null;
const ffDone = ff ? once(ff, "exit") : Promise.resolve([0]);
let last = null, queue = Promise.resolve();
const put = async (buf) => {
  written++;
  if (ff && !ff.stdin.write(buf)) await once(ff.stdin, "drain");
};
const upTo = async (t) => { const n = Math.round(((t - t0) / 1000) * FPS) - written; for (let i = 0; i < n; i++) await put(last); };
const cdp = await ctx.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  const t = metadata.timestamp * 1000;
  const buf = Buffer.from(data, "base64");
  queue = queue.then(async () => {
    if (t0 === null) t0 = t;
    if (WEB) {
      const name = `${String(frameList.length).padStart(6, "0")}.jpg`;
      fs.writeFileSync(path.join(FRAMES, name), buf);
      frameList.push({ name, t: t - t0 });
      last = buf;
      return;
    }
    if (last) await upTo(t);
    last = buf;
  });
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
for (let i = 0; i < 50 && t0 === null; i++) await new Promise((ok) => setTimeout(ok, 100));
if (t0 === null) t0 = Date.now();
await new Promise((ok) => setTimeout(ok, 800));      // a still beat before the curtain moves
log("playing");
await page.evaluate(() => window.__renderGo());

const cap = setTimeout(() => { log(`stopping at the ${MAX_MIN}-minute cap`); ended(); }, MAX_MIN * 60000);
let lastNote = Date.now();
const ticker = setInterval(() => { if (Date.now() - lastNote > 30000) { lastNote = Date.now(); log(`${Math.round((Date.now() - t0) / 1000)} s rendered, ${said.length} lines said`); } }, 5000);
await endP;
clearTimeout(cap); clearInterval(ticker);
if (fatal) { await browser.close(); server.close(); console.error(`[render ${FILM}] no video made: ${fatal.message}`); process.exit(1); }
await new Promise((ok) => setTimeout(ok, 1800));     // the last picture holds a moment
tEnd = Date.now();
await cdp.send("Page.stopScreencast").catch(() => {});
await queue;
if (last && !WEB) await upTo(tEnd);
if (ff) { ff.stdin.end(); const [code] = await ffDone; if (code) throw new Error(`ffmpeg (video) exited ${code}`); }
log(`${((tEnd - t0) / 1000).toFixed(1)} s, ${WEB ? `${frameList.length} distinct` : written} frames, ${said.length} lines (${paid} new, ${reused} cached), ${sounds.length} sounds`);
}

/* ── the sound ─────────────────────────────────────────────────────────────── */
const fileFor = async (src) => {
  if (src.includes("/__render/audio/")) return path.join(TTS, path.basename(new URL(src, BASE).pathname));
  if (src.startsWith("data:")) {
    const f = path.join(KEPT, `${crypto.createHash("sha1").update(src).digest("hex")}.mp3`);
    if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(src.slice(src.indexOf(",") + 1), "base64"));
    return f;
  }
  const f = path.join(KEPT, `${crypto.createHash("sha1").update(src).digest("hex")}.mp3`);    // a kept recording
  if (!fs.existsSync(f)) { const r = await fetch(src); if (!r.ok) return null; fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  return f;
};
const tracks = [];
for (const s of said) { const f = await fileFor(s.src); if (f) tracks.push({ f, at: s.t - t0, vol: 1 }); }
for (const name of [...new Set(sounds.map((s) => s.name))]) {
  const f = path.join(SFX, `${name}.wav`);
  if (!fs.existsSync(f)) {
    const b64 = await page.evaluate(async (n) => (await import("/utils/components/workbook/film-fx.js")).renderSfxWav(n), name);
    if (b64) fs.writeFileSync(f, Buffer.from(b64, "base64"));
  }
}
for (const s of sounds) { const f = path.join(SFX, `${s.name}.wav`); if (fs.existsSync(f)) tracks.push({ f, at: s.t - t0, vol: 0.55 }); }
const keep = tracks.filter((t) => t.at >= 0 && t.at < tEnd - t0).sort((a, b) => a.at - b.at).slice(0, 900);
fs.writeFileSync(path.join(OUT, `${FILM}.timeline.json`), JSON.stringify({ t0, ms: tEnd - t0, meta, steps, said, sounds, frames: frameList }, null, 1));

/* ── the description: the chapters YouTube shows (first at 0:00, at least 10 s apart) ── */
const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const chapters = [];
for (const st of steps) {
  if (!st.chapter) continue;
  const at = chapters.length ? st.t - t0 : 0;
  if (chapters.length && at - chapters[chapters.length - 1].at < 10000) continue;
  chapters.push({ at, name: st.chapter });
}
const TAG = { percent: "percentages", ratio: "ratio", patterns: "patterns", averages: "averages", soroban: "soroban", geometry: "geometry", algebra: "algebra" };
const description = [
  `${meta.name} | PrepBot TV`, "",
  "PrepBot works it through step by step: every step is drawn on the board and said out loud, so you see WHY it works, not just the answer. Pause at any step and try the next one yourself.", "",
  ...(chapters.length >= 3 ? ["Chapters", ...chapters.map((c) => `${fmt(c.at)} ${c.name}`), ""] : []),
  "Practise this, and many more like it, at https://www.prepportal.com.ng", "",
  ["#PrepBot", "#maths", TAG[meta.topic] ? `#${TAG[meta.topic]}` : "", "#mathstutorial", "#learnmaths"].filter(Boolean).join(" "),
].join("\n");
const finalPath = path.join(OUT, `${FILM}.mp4`);
fs.writeFileSync(path.join(OUT, `${FILM}.json`), JSON.stringify({
  id: FILM, title: `${meta.name} | PrepBot TV`.slice(0, 100), description, file: `${FILM}.mp4`,
  tags: ["PrepBot", "maths", "math tutorial", TAG[meta.topic] || "maths", "Prep Portal"], seconds: Math.round((tEnd - t0) / 1000),
}, null, 1));

if (!ENCODE) { await browser.close(); server.close(); log("--encode 0: timeline and description written, no video made"); process.exit(0); }

if (WEB) {
  /* ── CHROME'S OWN ENCODERS: picture and sound, made into an MP4 in a page of this browser ── */
  const urlOf = (f) => (f.startsWith(TTS) ? `/__render/audio/${path.basename(f)}` : f.startsWith(SFX) ? `/__render/sfx/${path.basename(f)}` : `/__render/kept/${path.basename(f)}`);
  await muxerLib();
  fs.rmSync(path.join(OUT, `${FILM}.mp4`), { force: true });
  const enc = await ctx.newPage();
  enc.on("console", (m) => { if (m.text().startsWith("[enc]")) log(m.text()); });
  enc.on("pageerror", (e) => log("encoder error:", e.message));
  await enc.goto(`${BASE}/tools/render/blank.html`);
  const res = await enc.evaluate(async ({ frames, tracks, ms, fps, W, H, name }) => {
    const { Muxer, StreamTarget } = await import("/__render/lib/mp4-muxer.mjs");
    const RATE = 48000;
    /* THE FILE GOES TO DISK AS IT IS MADE: holding a whole film in memory was more than a small
       computer had (a render was stopped for it). Each piece is written at its place; the muxer
       comes back at the end to fill in the header. */
    let writes = Promise.resolve(), bytes = 0;
    const target = new StreamTarget({
      chunked: true, chunkSize: 8 * 1024 * 1024,
      onData: (data, position) => {
        const copy = data.slice();
        bytes = Math.max(bytes, position + copy.byteLength);
        writes = writes.then(() => fetch(`/__render/piece/${name}?pos=${position}`, { method: "PUT", body: copy }));
      },
    });
    const muxer = new Muxer({
      target, fastStart: false, firstTimestampBehavior: "offset",
      video: { codec: "avc", width: W, height: H, frameRate: fps },
      ...(tracks.length ? { audio: { codec: "aac", numberOfChannels: 1, sampleRate: RATE } } : {}),
    });
    let failed = null;
    /* the picture: a constant fps, each frame the latest one Chrome painted by then */
    const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { failed = e; } });
    venc.configure({ codec: "avc1.640028", width: W, height: H, bitrate: 6_000_000, framerate: fps, latencyMode: "quality", avc: { format: "avc" } });
    const total = Math.round((ms / 1000) * fps);
    let fi = 0, bmp = null;
    for (let n = 0; n < total; n++) {
      if (failed) throw failed;
      const at = (n * 1000) / fps;
      let changed = false;
      while (fi < frames.length && frames[fi].t <= at) { fi++; changed = true; }
      if (changed || !bmp) {
        bmp?.close();
        bmp = await createImageBitmap(await (await fetch(`/__render/frames/${frames[Math.max(0, fi - 1)].name}`)).blob());
      }
      const vf = new VideoFrame(bmp, { timestamp: Math.round(at * 1000), duration: Math.round(1e6 / fps) });
      venc.encode(vf, { keyFrame: n % (fps * 2) === 0 });
      vf.close();
      while (venc.encodeQueueSize > 24) await new Promise((r) => setTimeout(r, 5));
      if (n % (fps * 30) === 0) console.log(`[enc] picture ${Math.round(at / 1000)} s of ${Math.round(ms / 1000)} s`);
    }
    await venc.flush();
    bmp?.close();
    /* the sound: every line and every effect at its moment, through a limiter */
    if (tracks.length) {
      const len = Math.ceil((ms / 1000) * RATE);
      /* ONE channel: the voice is mono, and a stereo mix of a long film held twice the memory (a
         render was stopped for it) */
      const off = new OfflineAudioContext(1, len, RATE);
      const limit = off.createDynamicsCompressor();
      limit.threshold.value = -3; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.1;
      limit.connect(off.destination);
      const decoded = new Map();
      for (const t of tracks) {
        if (!decoded.has(t.url)) decoded.set(t.url, await off.decodeAudioData(await (await fetch(t.url)).arrayBuffer()).catch(() => null));
        const buf = decoded.get(t.url);
        if (!buf) continue;
        const src = off.createBufferSource(), g = off.createGain();
        src.buffer = buf;
        g.gain.value = t.vol;
        src.connect(g).connect(limit);
        src.start(Math.max(0, t.at / 1000));
      }
      console.log("[enc] mixing the sound");
      const mix = await off.startRendering();
      const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => { failed = e; } });
      aenc.configure({ codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 1, bitrate: 128000 });
      const L = mix.getChannelData(0), STEP = 4800;
      for (let i = 0; i < len; i += STEP) {
        const n = Math.min(STEP, len - i);
        const ad = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: n, numberOfChannels: 1, timestamp: Math.round((i / RATE) * 1e6), data: L.slice(i, i + n) });
        aenc.encode(ad);
        ad.close();
      }
      await aenc.flush();
      if (failed) throw failed;
    }
    muxer.finalize();
    await writes;
    return { ok: true, bytes };
  }, { frames: frameList, tracks: keep.map((t) => ({ url: urlOf(t.f), at: t.at, vol: t.vol })), ms: tEnd - t0, fps: FPS, W, H, name: `${FILM}.mp4` });
  await browser.close();
  server.close();
  if (!res.ok) throw new Error("the finished file could not be saved");
  fs.rmSync(FRAMES, { recursive: true, force: true });
  log("done:", path.join(OUT, `${FILM}.mp4`), `${(res.bytes / 1048576).toFixed(1)} MB`);
  process.exit(0);
}
await browser.close();
server.close();

/* the voice and the sounds laid at their moments, mixed under the picture; the index at the front */
const ffArgs = ["-y", "-loglevel", "error", "-i", videoPath];
keep.forEach((t) => ffArgs.push("-i", t.f));
if (keep.length) {
  const lines = keep.map((t, i) => {
    const ms = Math.round(t.at);
    return `[${i + 1}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${ms}|${ms},volume=${t.vol}[a${i}]`;
  });
  lines.push(`${keep.map((_, i) => `[a${i}]`).join("")}amix=inputs=${keep.length}:normalize=0:dropout_transition=0,alimiter=limit=0.95[aout]`);
  const script = path.join(OUT, `${FILM}.mix.txt`);
  fs.writeFileSync(script, lines.join(";\n"));
  ffArgs.push("-filter_complex_script", script, "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
    "-t", String((tEnd - t0) / 1000));
} else {
  ffArgs.push("-c", "copy");
}
ffArgs.push("-movflags", "+faststart", finalPath);
const mix = spawn(FFMPEG, ffArgs, { stdio: ["ignore", "inherit", "inherit"] });
const [code] = await once(mix, "exit");
if (code) throw new Error(`ffmpeg (mix) exited ${code}`);
fs.rmSync(videoPath, { force: true });
log("done:", finalPath, `${(fs.statSync(finalPath).size / 1048576).toFixed(1)} MB`);
process.exit(0);
