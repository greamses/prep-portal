/* ============================================================================
   TALKING FACE — a teacher who is there, and whose lips say the words
   ----------------------------------------------------------------------------
     const t = talkingFace({ face: "alice", bg: "#f6d6e0" });
     somewhere.append(t.el);           // a round <span>; its size is set by CSS
     t.speak({ text, seconds, marks, src, time });
                                       the mouth follows the sentence until t.quiet():
                                         text     the words as they are SPOKEN
                                         marks    when each letter begins (seconds), if known
                                         src      the sound, listened to when there are no marks
                                         time()   where the sound is now, in seconds
     t.heard(letter)                   a voice that only says which word it is at
     t.quiet()                         it has stopped talking
     t.hold(on)                        paused in the middle of a word: the mouth rests
     t.look("board" | "you")           where the eyes rest
     t.listen(on)                      the learner is talking: it nods along
     t.set({ face, bg })               another teacher

   No 3D runs in the page: faces/<name>-talk.webp (about 100 KB, fetched for the
   chosen teacher only) holds pictures of a MakeHuman 3D head (CC0) with its jaw,
   lips, teeth and lids in every position (scripts/teacher-faces/talk.py). This
   file picks the right one, 60 times a second.
   ========================================================================== */

import { timeline, mouthAt } from "./speech-shapes.js";

const DIR = "/utils/components/faces/";
/* as in scripts/teacher-faces/talk.py */
const S = 320, COLS = 5, OPEN = 6, ROUND = 5, SPECIAL = OPEN * ROUND;
const M = { x: 80, y: 180, w: 160, h: 140, top: S }, E = { x: 80, y: 108, w: 160, h: 74, top: S + 7 * 140 };

const sheets = new Map();
const sheet = (who) => {
  if (!sheets.has(who)) sheets.set(who, new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = `${DIR}${who}-talk.webp`; }).catch((e) => { sheets.delete(who); throw e; }));
  return sheets.get(who);
};

/** How loud a recording is, 100 times a second. */
let ears = null;
async function loudness(src) {
  const data = await (await fetch(src)).arrayBuffer();
  ears ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 22050);
  const wave = (await ears.decodeAudioData(data)).getChannelData(0), step = 220.5, out = new Float32Array(Math.floor(wave.length / step));
  for (let i = 0; i < out.length; i++) { let sum = 0; const a = Math.floor(i * step); for (let j = 0; j < 220; j += 2) sum += wave[a + j] ** 2; out[i] = Math.sqrt(sum / 110); }
  return out;
}

export function talkingFace({ face = "alice", bg = "#e6e1d8" } = {}) {
  const el = document.createElement("span");
  el.className = "pp-talkface";
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = "position:relative;display:block;overflow:hidden;border-radius:50%";
  const still = document.createElement("img"), canvas = document.createElement("canvas");
  still.alt = ""; still.draggable = false;
  for (const n of [still, canvas]) { n.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; el.append(n); }
  canvas.width = canvas.height = S;
  const paper = canvas.getContext("2d"), head = document.createElement("canvas");
  head.width = head.height = S;
  const ink = head.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)");

  let who = "", art = null, line = [], text = "", clock = null, seconds = 0, turn = 0, off = 0;
  let gaze = "you", attending = false, held = false, brow = 0, blinkAt = 0, energy = 0, drawn = "", last = 0, raf = 0, glance = 0;

  function set(next) {
    el.style.backgroundColor = next.bg || bg;
    if (next.face === who) return;
    who = next.face;
    still.src = `${DIR}${who}.webp`;
    still.hidden = false; art = null; drawn = "";
    paper.clearRect(0, 0, S, S);
    const mine = who;
    sheet(who).then((im) => { if (who === mine) { art = im; wake(); } }).catch(() => {}); // the still face stays
  }

  const cell = (b, i) => {
    ink.clearRect(b.x, b.y, b.w, b.h);
    ink.drawImage(art, (i % COLS) * b.w, b.top + Math.floor(i / COLS) * b.h, b.w, b.h, b.x, b.y, b.w, b.h);
  };
  function mouthCell(m) {
    if (m.shut) return SPECIAL + 1;
    if (m.lip) return SPECIAL + 3;
    if (m.quiet && m.o < 0.04) return -1; // at rest: the still face, a small smile
    return Math.round(Math.min(1, m.o) * (OPEN - 1)) * ROUND + Math.round(((Math.max(-1, Math.min(1, m.r)) + 1) / 2) * (ROUND - 1));
  }
  function eyeCell(now, talking) {
    if (!blinkAt) blinkAt = now + 1500;
    const b = now - blinkAt;
    let lid = 0;
    if (b > 190) blinkAt = now + 1800 + Math.random() * 3600;
    else if (b > 0) lid = b < 45 || b > 130 ? 1 : 2;
    /* a teacher looks at the board while writing, and up at you now and then */
    if (now > glance) glance = now + (gaze === "board" ? 2600 : 5200) + Math.random() * 1800;
    const atBoard = gaze === "board" ? glance - now > 1100 : talking && glance - now < 700;
    return (atBoard ? 6 : 0) + (now < brow ? 3 : 0) + lid;
  }

  function tick(now) {
    raf = 0;
    if (!el.isConnected || document.hidden) return; // wake() starts it again
    const talking = !!clock && !held;
    if (!art || (!talking && now - last < 60)) return wake(); // 16 a second is enough at rest
    last = now;
    const t = talking ? clock() + 0.045 - off : 0; // the lips lead the sound by a breath
    const m = talking ? mouthAt(line, t) : { o: 0, r: 0, quiet: true };
    const a = mouthCell(m), b = eyeCell(now, talking), key = a + "," + b;
    if (key !== drawn) {
      drawn = key;
      ink.clearRect(0, 0, S, S);
      ink.drawImage(art, 0, 0, S, S, 0, 0, S, S);
      if (a >= 0) cell(M, a);
      cell(E, b);
    }
    energy += ((talking && !m.quiet ? 0.35 + m.o : 0) - energy) * 0.09;
    const s = now / 1000, move = calm.matches ? 0 : 1;
    const nod = attending ? Math.max(0, Math.sin(s * 3.1)) * 3 : 0;
    const x = move * (Math.sin(s * 0.61) * 1.6 + Math.sin(s * 1.37) * 1.4 * energy + (gaze === "board" ? 2 : 0));
    const y = move * (Math.sin(s * 1.05) * 1.1 + Math.sin(s * 2.3) * 2.4 * energy + nod);
    const lean = move * (Math.sin(s * 0.43) * 0.012 + Math.sin(s * 1.71) * 0.02 * energy + (attending ? 0.035 : 0));
    paper.setTransform(1, 0, 0, 1, 0, 0);
    paper.clearRect(0, 0, S, S);
    // it moves about the bottom of the neck, a hair larger than its frame so that no edge shows
    paper.translate(S / 2 + x, S + 6 + y);
    paper.rotate(lean);
    paper.scale(1.05, 1.05);
    paper.drawImage(head, -S / 2, -S);
    still.hidden = true;
    wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });

  set({ face, bg });
  return {
    el, set,
    speak(s) {
      const mine = ++turn;
      text = s.text || ""; seconds = s.seconds || 1; clock = s.time; off = 0;
      line = timeline(text, seconds, s.marks);
      if (/\?\s*$/.test(text)) brow = performance.now() + 900;
      else if (Math.random() < 0.4) brow = performance.now() + 500;
      if (!s.marks && s.src) loudness(s.src).then((loud) => { if (mine === turn && clock) line = timeline(text, seconds, null, loud); }).catch(() => {});
      wake();
    },
    heard(at) { const s = line.find((q) => q.at >= at); if (s && clock) off = clock() - s.t0; },
    hold(on) { held = !!on; },
    quiet() { turn++; clock = null; line = []; },
    look(at) { if (gaze !== at) { gaze = at; glance = 0; } },
    listen(on) { attending = !!on; if (on) gaze = "you"; },
    get speaking() { return !!clock; },
    /** For tests: which mouth and eyes are drawn. */
    get drawn() { return drawn; },
  };
}
