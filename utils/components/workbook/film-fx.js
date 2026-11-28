/* ============================================================================
   FILM FX — sound effects and screen transitions for PrepBot's films
   ----------------------------------------------------------------------------
     sfx(name, delaySeconds)      play one effect (made by the browser, no files)
     SFX                          the names: pop, tick, draw, strike, snip, flip,
                                  whoosh, ding, warn, chalk
     transition(stage, kind, gsap) a screen change: wipe, slide, fade, iris, page
     TRANSITIONS                  the kinds
     setSfx(on) / sfxOn()         the learner's switch (remembered on this device)

   The hand that draws (film-kit.js `hand`) calls sfx itself, so every film
   built with the kit is heard as it is drawn: a bar growing is a pencil, a
   number landing is a soft pop, a cancel is a pen stroke. A film step asks for
   a screen change with `push(say, { transition: "wipe" })`.

   Every sound is quiet and short: they are there to make the drawing feel
   made by hand, never to talk over PrepBot.
   ========================================================================== */

let ctx = null;
let master = null;
const KEY = "pp-film-sfx";

export function sfxOn() {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}
export function setSfx(on) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
}

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    /* LOUD ENOUGH TO HEAR ("make it louder"), through a limiter so two at once never crackle */
    master = ctx.createGain();
    master.gain.value = 0.85;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    limit.attack.value = 0.003;
    limit.release.value = 0.12;
    master.connect(limit).connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/* a short burst of noise, the raw stuff of pencils, pens and whooshes */
let noiseBuf = null;
function noise(a) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 1.2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

function env(a, t, peak, attack, release) {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  return g;
}

function tone(a, t, { f0, f1 = f0, type = "sine", peak = 0.5, attack = 0.005, release = 0.12 }) {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + attack + release);
  const g = env(a, t, peak, attack, release);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + attack + release + 0.05);
}

function hiss(a, t, { dur = 0.2, from = 2000, to = from, q = 1.2, peak = 0.4, attack = 0.01, type = "bandpass", wobble = 0 }) {
  const s = noise(a);
  const f = a.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
  const g = env(a, t, peak, attack, Math.max(0.02, dur - attack));
  s.connect(f).connect(g);
  if (wobble) {
    /* a pencil does not hiss evenly: it scratches */
    const lfo = a.createOscillator();
    const depth = a.createGain();
    lfo.frequency.value = wobble;
    depth.gain.value = peak * 0.6;
    lfo.connect(depth).connect(g.gain);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  g.connect(master);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

const MAKERS = {
  /* a number or a tile landing */
  pop: (a, t) => tone(a, t, { f0: 520, f1: 880, peak: 0.35, release: 0.09 }),
  /* a figure being written */
  tick: (a, t) => hiss(a, t, { dur: 0.04, from: 4500, type: "highpass", peak: 0.35 }),
  /* a pencil drawing a line or a bar */
  draw: (a, t) => hiss(a, t, { dur: 0.45, from: 2600, to: 3400, q: 0.9, peak: 0.18, wobble: 22 }),
  /* chalk on a board, for a longer stroke */
  chalk: (a, t) => hiss(a, t, { dur: 0.6, from: 1800, to: 2600, q: 0.7, peak: 0.2, wobble: 14 }),
  /* a pen striking a figure out */
  strike: (a, t) => hiss(a, t, { dur: 0.16, from: 3200, to: 1800, q: 1.4, peak: 0.32 }),
  /* a cut through a bar */
  snip: (a, t) => { hiss(a, t, { dur: 0.05, from: 5200, type: "highpass", peak: 0.4 }); hiss(a, t + 0.07, { dur: 0.05, from: 4200, type: "highpass", peak: 0.3 }); },
  /* a figure turning over */
  flip: (a, t) => hiss(a, t, { dur: 0.18, from: 900, to: 2400, q: 0.8, peak: 0.25 }),
  /* the screen changing */
  whoosh: (a, t) => hiss(a, t, { dur: 0.55, from: 300, to: 2600, q: 0.6, peak: 0.3, attack: 0.12 }),
  /* right: the answer checks out */
  ding: (a, t) => { tone(a, t, { f0: 880, peak: 0.3, release: 0.9 }); tone(a, t + 0.09, { f0: 1320, peak: 0.22, release: 0.9 }); },
  /* careful: the trap */
  warn: (a, t) => { tone(a, t, { f0: 196, type: "triangle", peak: 0.3, release: 0.16 }); tone(a, t + 0.2, { f0: 165, type: "triangle", peak: 0.3, release: 0.22 }); },
};
export const SFX = Object.keys(MAKERS);

/** Play one effect, `delay` seconds from now. Quiet, short, and never an error. */
export function sfx(name, delay = 0) {
  if (!sfxOn() || !MAKERS[name]) return;
  /* a film being rendered to a video file (scripts/render-film) puts the effect on its soundtrack */
  if (typeof window !== "undefined" && typeof window.__ppRenderSfx === "function") {
    try { window.__ppRenderSfx(name, Date.now() + Math.max(0, delay) * 1000); } catch { /* not rendering */ }
  }
  try {
    const a = audio();
    if (!a) return;
    MAKERS[name](a, a.currentTime + Math.max(0, delay));
  } catch { /* no sound is better than a broken lesson */ }
}

/* ── screen transitions ───────────────────────────────────────────────────
   The new picture is already on the stage when a step begins; a transition
   is a sheet of the screen's own paper that covers it and then leaves, in
   one of five manners. */
const PAPER = "var(--vm-paper, #fffdf8)";
const SHEET = (stage) => {
  const host = stage.querySelector(".vm-tv") || stage;
  const d = document.createElement("div");
  d.className = "vm-transition";
  d.style.cssText = `position:absolute;inset:0;z-index:50;pointer-events:none;background:${PAPER};`;
  host.appendChild(d);
  return d;
};
const WAYS = {
  wipe: (g, d) => g.fromTo(d, { xPercent: 0 }, { xPercent: 101, duration: 0.7, ease: "power2.inOut" }),
  slide: (g, d) => g.fromTo(d, { yPercent: 0 }, { yPercent: -101, duration: 0.7, ease: "power3.inOut" }),
  fade: (g, d) => g.fromTo(d, { opacity: 1 }, { opacity: 0, duration: 0.6, ease: "power1.out" }),
  iris: (g, d) => {
    d.style.setProperty("--r", "0%");
    d.style.webkitMaskImage = d.style.maskImage = "radial-gradient(circle at 50% 50%, transparent var(--r), #000 calc(var(--r) + 0.5%))";
    return g.fromTo(d, { "--r": "0%" }, { "--r": "75%", duration: 0.8, ease: "power2.in" });
  },
  page: (g, d) => {
    d.parentElement.style.perspective = "1400px";
    d.style.transformOrigin = "0% 50%";
    d.style.boxShadow = "8px 0 18px rgba(0,0,0,.12)";
    return g.fromTo(d, { rotationY: 0 }, { rotationY: -100, duration: 0.85, ease: "power2.in" });
  },
};
/* A TITLE CARD: the whole screen turns to paper, the name of what comes next is written big in
   the middle, it holds, and then it lifts away to show it. A new method starts on its own screen. */
WAYS.card = (g, d, { title = "", sub = "", hold = 1.6 } = {}) => {
  d.style.display = "grid";
  d.style.placeItems = "center";
  d.innerHTML = `<div style="text-align:center;font-family:var(--font-display,'Unbounded',sans-serif);color:#2a2723">`
    + `<div class="vm-card__t" style="font-size:calc(var(--u,9px) * 6.2);font-weight:800;letter-spacing:.01em">${title}</div>`
    + (sub ? `<div class="vm-card__s" style="margin-top:calc(var(--u,9px) * 1.2);font-family:var(--font-mono,monospace);font-size:calc(var(--u,9px) * 2.4);color:#6b645b">${sub}</div>` : "")
    + `<div class="vm-card__r" style="margin:calc(var(--u,9px) * 1.6) auto 0;height:calc(var(--u,9px) * .45);width:calc(var(--u,9px) * 18);background:var(--accent-warning,#e8b93a);transform-origin:0 50%"></div></div>`;
  const tl = g.timeline();
  tl.fromTo(d, { xPercent: -101 }, { xPercent: 0, duration: 0.55, ease: "power3.out" })
    .fromTo(d.querySelector(".vm-card__t"), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "back.out(1.6)" }, 0.3)
    .fromTo(d.querySelector(".vm-card__r"), { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "power2.out" }, 0.55);
  const s = d.querySelector(".vm-card__s");
  if (s) tl.fromTo(s, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.7);
  tl.to(d, { xPercent: 101, duration: 0.6, ease: "power3.in" }, 0.55 + hold);
  sfx("whoosh", 0.55 + hold);
  sfx("ding", 0.6);
  return tl;
};
/** How long a title card keeps the screen, so the voice can wait for it. */
export const cardTime = (hold = 1.6) => 1.15 + hold;

export const TRANSITIONS = Object.keys(WAYS);

/** Change the screen in one of the TRANSITIONS. Without gsap (or replaying a step instantly) nothing happens. */
export function transition(stage, kind = "wipe", gsap = null, opts = {}) {
  if (!stage || !gsap || !WAYS[kind]) return;
  const d = SHEET(stage);
  sfx("whoosh", 0.02);
  const tw = WAYS[kind](gsap, d, opts);
  const done = () => d.remove();
  if (tw && typeof tw.eventCallback === "function") tw.eventCallback("onComplete", done);
  else setTimeout(done, 1000);
}


/**
 * ONE EFFECT AS A WAV FILE (base64), made offline: the renderer (scripts/render-film) lays these on a
 * video's soundtrack where the film played them. The same makers, through the same limiter.
 */
export async function renderSfxWav(name) {
  const make = MAKERS[name];
  if (!make || typeof OfflineAudioContext === "undefined") return null;
  const rate = 48000, off = new OfflineAudioContext(2, Math.ceil(rate * 1.6), rate);
  const keep = master, keepNoise = noiseBuf;
  master = off.createGain();
  master.gain.value = 0.85;
  const limit = off.createDynamicsCompressor();
  limit.threshold.value = -10; limit.knee.value = 6; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.12;
  master.connect(limit).connect(off.destination);
  noiseBuf = null;
  try { make(off, 0.01); } finally { /* restored below, after rendering */ }
  const buf = await off.startRendering();
  master = keep; noiseBuf = keepNoise;
  /* 16-bit PCM WAV */
  const ch = [buf.getChannelData(0), buf.getChannelData(1)], n = buf.length;
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, t) => [...t].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); out.setUint32(4, 36 + n * 4, true); str(8, "WAVE"); str(12, "fmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, rate, true);
  out.setUint32(28, rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, "data"); out.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < 2; c++, o += 2) out.setInt16(o, Math.max(-1, Math.min(1, ch[c][i])) * 0x7fff, true);
  let bin = "";
  const bytes = new Uint8Array(out.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
