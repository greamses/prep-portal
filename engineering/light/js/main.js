/* Light Bench: an optics board on the table, and loose parts to put on it.

   Nothing is laid out: the child puts a ray box, a laser, a lamp or a lit arrow
   down, and mirrors, lenses, glass and screens in its light. Drag a part to move
   it, drag its yellow knob to turn it, tap it for its settings, drag it back
   onto the rail to put it away. The light is traced the moment anything moves,
   and runs across the board as bright streaks, the way a ray box's light runs
   along the paper. */
import { UI } from "/utils/components/ui-icons.js";
import { createStage } from "../../shared/stage.js";
import { $, say, face, startShell, drawChallenges } from "../../shared/shell.js";
import * as O from "./optics.js";
import { createScene, S } from "./scene.js";

const KEY = "light-bench";
const canvas = $("bench");
let stage = null, look = null;

/* ── the state ───────────────────────────────────────────────── */
let parts = [], nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (Array.isArray(saved?.parts)) ({ parts, nextId } = saved), done = new Set(saved.done || []);
} catch { /* a fresh bench */ }
parts = parts.filter((p) => O.TYPES[p.type]).map((p) => ({ ...O.TYPES[p.type], ...p }));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ parts, nextId, done: [...done] })); } catch { /* not kept */ } };

let sel = null; // the part picked out
let showAngles = true;
let sim = null, images = new Map(), glows = new Map();

/* which way a part faces when it is put down */
const FACING = { mirror: 180, concave: 180, convex: 180, screen: 180, semi: 180 };
const onBoard = (p) => !!p && p.x > 0 && p.y > 0 && p.x < O.BOARD.w && p.y < O.BOARD.h;

/* ── working out the light ───────────────────────────────────── */
let quick = false; // while something is being dragged: fewer rays for the images
function work() {
  sim = O.simulate(parts);
  images = new Map();
  for (const c of parts.filter((p) => p.type === "candle")) images.set(c.id, O.candleImages(c, parts, quick ? 512 : 2048));
  glows = new Map();
  for (const s of parts.filter((p) => p.type === "screen")) glows.set(s.id, screenRow(s));
}
/* the light on a screen: from rays, from lamps (with their shadows), from slits */
function screenRow(s) {
  const row = O.screenLight(s, sim.deposits, 120);
  const peak = Math.max(1e-6, ...row.map((c) => Math.max(...c)));
  for (const c of row) for (let i = 0; i < 3; i++) c[i] /= peak;
  for (const lamp of parts.filter((p) => p.type === "lamp")) {
    const sh = O.shadowOf(s, lamp, parts, 120);
    sh.forEach((v, i) => { for (let k = 0; k < 3; k++) row[i][k] = Math.max(row[i][k], v * [1, 0.93, 0.78][k]); });
  }
  return row;
}

/* ── drawing ─────────────────────────────────────────────────── */
let pending = false;
function draw() {
  if (pending || !look) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    if (!sim) work();
    look.sync(parts, sel);
    look.light(sim, parts, images);
    look.marks(parts, sel, showAngles ? angleEvents() : [], images);
    look.screens(parts, glows);
    look.turner(sel);
    stage.wake();
    if (!$("view-screen").hidden) screenView();
  });
}
/* the angles shown: where one ray meets a surface (the middle ray of a beam, one colour of white) */
function angleEvents() {
  const one = new Set(parts.filter((p) => p.type === "laser" || (p.type === "raybox" && p.rays === 1)).map((p) => p.id));
  const mid = new Set(parts.filter((p) => p.type === "raybox" && p.rays > 1).map((p) => p.id));
  const seen = new Set();
  return sim.events.filter((e) => {
    if (!e.normal || e.weak || e.part.type === "concave" || e.part.type === "convex") return false;
    if (sel && !["raybox", "laser"].includes(sel.type) && e.part !== sel) return false; // a part picked out: its own angles only
    if (!(one.has(e.src) || (mid.has(e.src) && e.tag === (parts.find((p) => p.id === e.src).rays - 1) / 2))) return false;
    if (e.nm && e.nm !== 570 && O.COLOURS[parts.find((p) => p.id === e.src)?.colour] === null) return false; // white: the yellow ray stands for it
    const key = `${Math.round(e.p.x * 10)},${Math.round(e.p.y * 10)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    // with nothing picked out, only where each ray FIRST meets a surface: more and the numbers cover the light
    if (!sel || ["raybox", "laser"].includes(sel.type)) {
      if (seen.has(e.src)) return false;
      seen.add(e.src);
    }
    return true;
  }).slice(0, sel ? 2 : 3);
}

function update() {
  work();
  tell();
  save();
  draw();
}

/* ── putting parts down, moving and turning them ─────────────── */
function add(type, at) {
  const p = O.make(type, 0, 0, FACING[type] || 0, `p${nextId++}`);
  const spot = at || freeSpot();
  p.x = snap(spot.x); p.y = snap(spot.y);
  parts.push(p);
  sel = p;
  inspect();
  update();
  return p;
}
const snap = (n) => Math.round(n * 2) / 2;
function freeSpot() {
  for (let r = 0; r < 60; r += 6) for (let t = 0; t < 12; t++) {
    const x = O.BOARD.w / 2 + r * Math.cos(t * Math.PI / 6) * 1.4, y = O.BOARD.h / 2 + r * Math.sin(t * Math.PI / 6);
    if (onBoard({ x, y }) && !parts.some((p) => Math.hypot(p.x - x, p.y - y) < 10)) return { x, y };
  }
  return { x: O.BOARD.w / 2, y: O.BOARD.h / 2 };
}
/* ── the finger on the bench ─────────────────────────────────── */
const byId = (id) => parts.find((p) => p.id === id);
let grip = null; // { part, dx, dy, turn, moved, x, y } or { empty }
canvas.addEventListener("pointerdown", (e) => {
  if (e.button > 0 || !look) return;
  const m = stage.under(e), q = look.pointAt(e);
  if (m?.turn && byId(m.turn)) grip = { part: byId(m.turn), turn: true, x: e.clientX, y: e.clientY, moved: false };
  else if (m?.part && byId(m.part) && q) { const p = byId(m.part); grip = { part: p, dx: q.x - p.x, dy: q.y - p.y, x: e.clientX, y: e.clientY, moved: false }; }
  else { grip = { empty: true, x: e.clientX, y: e.clientY }; return; }
  stage.hold(true); // the bench does not turn while a part is carried
});
window.addEventListener("pointermove", (e) => {
  if (!grip || grip.empty) return;
  if (!grip.moved && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 6) return;
  grip.moved = true;
  const q = look.pointAt(e), p = grip.part;
  if (!q) return;
  quick = true;
  if (grip.turn) {
    // the knob sits off the part's top end: the part faces a right angle round from it
    let a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI - 90;
    if (!e.shiftKey) {
      a = Math.round(a);
      const m = Math.round(a / 15) * 15;
      if (Math.abs(a - m) <= 2) a = m; // a gentle pull to every 15 degrees
    }
    p.a = ((a % 360) + 360) % 360;
  } else {
    p.x = snap(Math.min(O.BOARD.w, Math.max(0, q.x - grip.dx)));
    p.y = snap(Math.min(O.BOARD.h, Math.max(0, q.y - grip.dy)));
    $("parts").classList.toggle("is-home", overRail(e));
  }
  work();
  tell();
  draw();
});
const overRail = (e) => !!document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".cb-rail--left");
function letGo(e) {
  if (!grip) return;
  const g = grip;
  grip = null;
  if (g.empty) {
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6 && e.target === canvas && sel) { sel = null; inspect(); draw(); }
    return;
  }
  stage.hold(false);
  quick = false;
  $("parts").classList.remove("is-home");
  if (g.moved && !g.turn && overRail(e)) { remove(g.part); return; }
  if (!g.moved) { sel = g.part; inspect(); }
  if (g.turn) inspect();
  update();
}
window.addEventListener("pointerup", letGo);
window.addEventListener("pointercancel", letGo);

function remove(p) {

  parts = parts.filter((q) => q !== p);
  if (sel === p) sel = null;
  inspect();
  update();
}

/* keys for the picked-out part */
window.addEventListener("keydown", (e) => {
  if (!sel || e.target.closest?.("input, textarea")) return;
  if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(sel); }
  else if (e.key === "[" || e.key === "]") { sel.a = (sel.a + (e.key === "]" ? 1 : -1) + 360) % 360; update(); }
  else if (e.key === "Escape") { sel = null; inspect(); draw(); }
});

/* ── carrying a part off the rail ────────────────────────────── */
let carry = null;
function keyDown(e) {
  const key = e.target.closest("[data-tool]");
  if (!key || e.button > 0) return;
  carry = { key, type: key.dataset.tool, x: e.clientX, y: e.clientY, ghost: null };
}
window.addEventListener("pointermove", (e) => {
  if (!carry) return;
  if (!carry.ghost) {
    if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 10) return;
    carry.ghost = carry.key.querySelector("img").cloneNode();
    carry.ghost.className = "cb-ghost";
    document.body.appendChild(carry.ghost);
    shutFlies();
  }
  carry.ghost.style.left = `${e.clientX}px`;
  carry.ghost.style.top = `${e.clientY}px`;
});
window.addEventListener("pointerup", (e) => {
  const c = carry;
  carry = null;
  if (!c?.ghost) return;
  c.ghost.remove();
  c.dropped = true;
  if (document.elementFromPoint(e.clientX, e.clientY) !== canvas || !look) return;
  const q = look.pointAt(e);
  if (onBoard(q)) { toFront(c.key); add(c.type, q); }
});
function keyClick(e) {
  const key = e.target.closest("[data-tool]");
  if (!key) return;
  shutFlies();
  toFront(key);
  add(key.dataset.tool);
}

/* the tray's families: one key showing, the rest in a flyout beside the rail */
const tray = $("tray");
const ARROW = '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M8 8H2.6L8 2.6Z" fill="currentColor"/></svg>';
const flies = new Map();
for (const fam of tray.querySelectorAll(".cb-fam")) {
  const slots = [...fam.querySelectorAll(":scope > .cb-slot")];
  if (slots.length < 2) continue;
  const name = fam.dataset.name;
  const fly = document.createElement("div");
  fly.className = "cb-fly pp-receipt";
  fly.hidden = true;
  fly.innerHTML = `<div class="pp-receipt__paper cb-flypaper" role="toolbar" aria-label="${name}"></div>`;
  fly.firstElementChild.append(...slots.slice(1));
  document.querySelector(".cb").append(fly);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "pp-plain cb-more";
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-label", `More: ${name.toLowerCase()}`);
  more.dataset.tip = `More: ${name.toLowerCase()}`;
  more.innerHTML = ARROW;
  fam.append(more);
  flies.set(fam, fly);
}
function shutFlies() {
  flies.forEach((fly, fam) => { fly.hidden = true; fam.querySelector(".cb-more").setAttribute("aria-expanded", "false"); });
}
function toFront(key) {
  const slot = key?.closest(".cb-slot"), fly = slot?.closest(".cb-fly");
  if (!fly) return;
  const fam = [...flies].find(([, f]) => f === fly)?.[0];
  const front = fam?.querySelector(":scope > .cb-slot");
  if (!front) return;
  const mark = document.createComment("");
  slot.replaceWith(mark);
  mark.replaceWith(front);
  fam.prepend(slot);
}
tray.addEventListener("click", (e) => {
  const more = e.target.closest(".cb-more");
  if (!more) return;
  e.stopPropagation();
  const fam = more.closest(".cb-fam"), fly = flies.get(fam);
  const opening = fly.hidden;
  shutFlies();
  if (!opening) return;
  const rail = $("parts").querySelector(".pp-receipt").getBoundingClientRect(), row = fam.getBoundingClientRect();
  fly.hidden = false;
  fly.style.left = `${Math.round(rail.right + 8)}px`;
  fly.style.top = `${Math.round(row.top)}px`;
  const past = fly.getBoundingClientRect().bottom - (window.innerHeight - 8);
  if (past > 0) fly.style.top = `${Math.round(Math.max(8, row.top - past))}px`;
  more.setAttribute("aria-expanded", "true");
});
document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".cb-fam, .cb-fly")) shutFlies(); });
for (const root of [tray, ...[...flies.values()].map((f) => f.firstElementChild)]) {
  root.addEventListener("pointerdown", keyDown);
  root.addEventListener("click", (e) => { if (!e.target.closest(".cb-more")) keyClick(e); });
  root.addEventListener("gotpointercapture", (e) => e.target.releasePointerCapture(e.pointerId));
}

/* ── the settings of the picked-out part ─────────────────────── */
const NICE = {
  raybox: "Ray box", laser: "Laser", lamp: "Lamp", candle: "Lit arrow (the object)", mirror: "Plane mirror", concave: "Concave mirror",
  convex: "Convex mirror", converging: "Converging lens", diverging: "Diverging lens", block: "Glass block", semi: "Semicircular block",
  prism: "Triangular prism", screen: "Screen", card: "Card", pinhole: "Card with a pinhole", filter: "Colour filter", slits: "Slits",
};
const MATS = Object.entries(O.MATERIALS).map(([k, m]) => [k, `${m.name} ${m.n}`]);
/* what can be set on each kind of part: a choice of words, or a number to step */
const SETTINGS = {
  raybox: [["rays", "Rays", [[1, "1"], [3, "3"], [5, "5"]]], ["colour", "Light", [["white", "white"], ["red", "red"], ["green", "green"], ["blue", "blue"]]]],
  laser: [["nm", "Wavelength", { min: 400, max: 700, step: 10, unit: "nm" }]],
  lamp: [["size", "Bulb", [["small", "small"], ["large", "large"]]]],
  candle: [["h", "Height", { min: 1, max: 8, step: 0.5, unit: "cm" }], ["rays", "Rays", [["principal", "the three rules"], ["fan", "a fan"]]]],
  mirror: [["len", "Length", { min: 4, max: 40, step: 1, unit: "cm" }]],
  concave: [["f", "Focal length", { min: 5, max: 40, step: 1, unit: "cm" }]],
  convex: [["f", "Focal length", { min: 5, max: 40, step: 1, unit: "cm" }]],
  converging: [["f", "Focal length", { min: 5, max: 50, step: 1, unit: "cm" }]],
  diverging: [["f", "Focal length", { min: 5, max: 50, step: 1, unit: "cm" }]],
  block: [["mat", "Made of", MATS], ["w", "Width", { min: 4, max: 30, step: 1, unit: "cm" }], ["h", "Depth", { min: 2, max: 20, step: 1, unit: "cm" }]],
  semi: [["mat", "Made of", MATS], ["r", "Radius", { min: 3, max: 15, step: 1, unit: "cm" }]],
  prism: [["mat", "Made of", MATS], ["s", "Side", { min: 5, max: 24, step: 1, unit: "cm" }]],
  screen: [["len", "Length", { min: 10, max: 60, step: 2, unit: "cm" }]],
  card: [["len", "Length", { min: 2, max: 30, step: 1, unit: "cm" }]],
  pinhole: [["hole", "Hole", { min: 0.1, max: 3, step: 0.1, unit: "cm" }], ["len", "Length", { min: 8, max: 40, step: 2, unit: "cm" }]],
  filter: [["colour", "Lets through", [["red", "red"], ["green", "green"], ["blue", "blue"]]]],
  slits: [["kind", "Kind", [["single", "single"], ["double", "double"], ["grating", "grating"]]],
    ["slit", "Slit width", { min: 0.02, max: 0.5, step: 0.01, unit: "mm", when: (p) => p.kind !== "grating" }],
    ["d", "Slit spacing", { min: 0.1, max: 1, step: 0.05, unit: "mm", when: (p) => p.kind === "double" }],
    ["lines", "Lines", { min: 100, max: 600, step: 50, unit: "per mm", when: (p) => p.kind === "grating" }]],
};
const fig = (n) => +n.toFixed(2);
function inspect() {
  const box = $("inspect");
  if (!sel) { box.hidden = true; return; }
  box.hidden = false;
  const rows = (SETTINGS[sel.type] || []).filter(([, , o]) => !o.when || o.when(sel)).map(([k, name, o]) => {
    if (Array.isArray(o)) {
      return `<div class="lb-row"><span class="lb-name">${name}</span><span class="lb-pills">${o.map(([v, w]) =>
        `<button type="button" class="pp-plain lb-pill" data-set="${k}" data-v="${v}" aria-pressed="${String(sel[k]) === String(v)}">${w}</button>`).join("")}</span></div>`;
    }
    return `<div class="lb-row"><span class="lb-name">${name}</span><span class="lb-step">` +
      `<button type="button" class="pp-plain lb-key" data-step="${k}" data-by="-1" aria-label="Less" data-tip="Less">${UI.chevronLeft(16)}</button>` +
      `<output>${fig(sel[k])} ${o.unit}</output>` +
      `<button type="button" class="pp-plain lb-key" data-step="${k}" data-by="1" aria-label="More" data-tip="More">${UI.chevronRight(16)}</button></span></div>`;
  }).join("");
  box.querySelector(".pp-receipt__paper").innerHTML =
    `<h2 class="cb-sub">${NICE[sel.type]}</h2>${rows}` +
    `<div class="lb-row lb-turns"><span class="lb-name">Turn</span><span class="lb-step">` +
    `<button type="button" class="pp-plain lb-key" data-turn="15" aria-label="Turn 15 degrees anticlockwise" data-tip="Turn 15 degrees anticlockwise">${UI.rotateLeft(16)}</button>` +
    `<button type="button" class="pp-plain lb-key" data-turn="1" aria-label="Turn 1 degree anticlockwise" data-tip="Turn 1 degree anticlockwise">${UI.chevronUp(16)}</button>` +
    `<output>${Math.round(sel.a)}&deg;</output>` +
    `<button type="button" class="pp-plain lb-key" data-turn="-1" aria-label="Turn 1 degree clockwise" data-tip="Turn 1 degree clockwise">${UI.chevronDown(16)}</button>` +
    `<button type="button" class="pp-plain lb-key" data-turn="-15" aria-label="Turn 15 degrees clockwise" data-tip="Turn 15 degrees clockwise">${UI.rotateRight(16)}</button>` +
    `<button type="button" class="pp-plain lb-key" data-turn="180" aria-label="Turn it round" data-tip="Turn it round">${UI.swap(16)}</button>` +
    `<button type="button" class="pp-plain lb-key" data-remove aria-label="Take it off the board" data-tip="Take it off the board">${UI.trash(16)}</button></span></div>`;
}
$("inspect").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || !sel) return;
  if (b.dataset.remove !== undefined) return remove(sel);
  if (b.dataset.turn) sel.a = (((sel.a + +b.dataset.turn) % 360) + 360) % 360;
  if (b.dataset.set) { const v = b.dataset.v; sel[b.dataset.set] = isNaN(+v) ? v : +v; }
  if (b.dataset.step) {
    const k = b.dataset.step, o = SETTINGS[sel.type].find((s) => s[0] === k)[2];
    sel[k] = fig(Math.min(o.max, Math.max(o.min, sel[k] + o.step * +b.dataset.by)));
  }
  inspect();
  update();
});

/* ── the close look at a screen ──────────────────────────────── */
const sv = $("screen-view").getContext("2d");
function screenView() {
  const cv = $("screen-view"), W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr;
  sv.setTransform(dpr, 0, 0, dpr, 0, 0);
  sv.fillStyle = "#0d1015"; sv.fillRect(0, 0, W, H);
  const s = sel?.type === "screen" ? sel : parts.find((p) => p.type === "screen");
  const words = $("screen-words");
  if (!s) { words.textContent = "Put a screen on the board to see what lands on it."; return; }
  const top = 10, h = H - 46;
  const centre = O.patternCentre(s, sim.patterns);
  let from, to, row;
  if (centre) {
    // slits: zoom in on the middle of the pattern, a few fringes either side
    const p = centre.pat, gap = p.part.kind === "grating" ? null : (p.nm * 1e-7 * centre.D) / (p.part.kind === "double" ? p.part.d / 10 : p.part.slit / 10);
    const half = gap ? Math.min(s.len / 2, gap * (p.part.kind === "double" ? 6 : 3)) : s.len / 2;
    from = centre.s - half; to = centre.s + half;
    row = O.screenPattern(s, sim.patterns, from, to, Math.round(W));
    const peak = Math.max(1e-6, ...row.map((c) => Math.max(...c.rgb)));
    row.forEach((c, i) => { sv.fillStyle = `rgb(${c.rgb.map((v) => Math.round(255 * Math.min(1, v / peak) ** 0.8)).join(",")})`; sv.fillRect(i * W / row.length, top, W / row.length + 1, h); });
    const kind = p.part.kind;
    words.textContent = kind === "grating"
      ? `Grating, ${p.part.lines} lines per mm: d = ${fig(1000 / p.part.lines)} µm. Bright orders where d sin θ = mλ.`
      : kind === "double"
        ? `Double slit: fringes ${fig(gap * 10)} mm apart. λD/d = ${p.nm} nm × ${fig(centre.D)} cm ÷ ${p.part.d} mm = ${fig(gap * 10)} mm.`
        : `Single slit: the middle band is ${fig(2 * gap * 10)} mm wide, twice the others. Its edges are where a sin θ = λ.`;
  } else {
    from = -s.len / 2; to = s.len / 2;
    const glow = glows.get(s.id) || [];
    const n = glow.length || 1;
    glow.forEach((c, i) => { sv.fillStyle = `rgb(${c.map((v) => Math.round(255 * Math.min(1, v))).join(",")})`; sv.fillRect(i * W / n, top, W / n + 1, h); });
    // the lit arrow's own picture, when its light reaches the screen
    for (const c of parts.filter((p) => p.type === "candle")) {
      const hits = O.candleOnScreen(c, parts, s, 12, quick ? 120 : 360);
      for (const hit of hits) {
        const x = (hit.s - from) / (to - from) * W;
        sv.fillStyle = hit.k > 0.85 ? "rgba(255, 190, 80, 0.35)" : "rgba(255, 240, 215, 0.22)";
        sv.fillRect(x - 1, top, 2.5, h);
      }
    }
    words.textContent = screenWords(s);
  }
  // a ruler along the bottom
  sv.fillStyle = "#f6f3ea"; sv.fillRect(0, H - 34, W, 34);
  sv.strokeStyle = "#14130f"; sv.fillStyle = "#14130f"; sv.font = "600 10px 'JetBrains Mono', monospace"; sv.textAlign = "center";
  // millimetres either side of the middle of a pattern, or centimetres along the screen
  const span = to - from, mm = !!centre, origin = mm ? (from + to) / 2 : from;
  const step = mm ? (span < 0.6 ? 0.01 : span < 1.5 ? 0.05 : span < 4 ? 0.1 : 0.5) : (span < 12 ? 0.5 : 1);
  for (let n = Math.ceil((from - origin) / step - 1e-9); origin + n * step <= to + 1e-9; n++) {
    const v = origin + n * step, x = (v - from) / span * W, big = n % 5 === 0;
    sv.beginPath(); sv.moveTo(x, H - 34); sv.lineTo(x, H - 34 + (big ? 11 : 6)); sv.stroke();
    if (big) sv.fillText(mm ? `${fig(n * step * 10)} mm` : `${fig(v - from)} cm`, x, H - 10);
  }
}
function screenWords(s) {
  const c = parts.find((p) => p.type === "candle");
  const img = c && images.get(c.id)?.[0];
  if (img && img.real && !img.infinite && onScreen(s, img.foot)) return "A sharp, real image of the arrow: the light from each point of it meets again on the screen.";
  if (c && parts.some((p) => p.type === "pinhole")) return "Light from the tip of the arrow lands on one side, from its foot on the other: the pinhole image is upside down.";
  if (parts.some((p) => p.type === "lamp")) return "Where none of the lamp can be seen it is dark (the umbra); where part of it can, it is half lit (the penumbra).";
  return "What lands on the screen, along its length in cm.";
}
const onScreen = (s, pt, tol = 1) => {
  const { u, v } = O.axes(s), w = { x: pt.x - s.x, y: pt.y - s.y };
  return Math.abs(w.x * u.x + w.y * u.y) < tol && Math.abs(w.x * v.x + w.y * v.y) <= s.len / 2;
};

/* ── what the bench says ─────────────────────────────────────── */
const deg = (x) => `${fig(x)}°`;
const sinr = (d) => Math.sin(d * Math.PI / 180);
function tell() {
  const facts = factsOf();
  for (const c of CHALLENGES) if (!done.has(c.id) && c.met(facts)) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  const words = message(facts);
  say(words[0], words[1]);
}
/* what to say: about the part last touched, or else the first part with something to tell */
function message(F) {
  const first = say1(F, sel || parts[parts.length - 1]);
  if (!first.plain) return first;
  for (const p of [...parts].reverse()) { const w = say1(F, p); if (!w.plain) return w; }
  return first;
}
function say1(F, focus) {
  if (!parts.length) return ["Drag a ray box onto the board, then put a mirror, a lens or a glass block in its light. Drag the yellow knob to turn a part; tap a part to change it."];
  // the lit arrow: what its image is
  const cand = focus.type === "candle" ? focus : parts.find((p) => p.type === "candle" && images.get(p.id)?.length);
  if (cand && (focus === cand || ["concave", "convex", "converging", "diverging", "mirror"].includes(focus.type) && images.get(cand.id)?.length)) {
    const list = images.get(cand.id) || [];
    if (!list.length) return ["Put a lens or a mirror in front of the lit arrow, on the side its light goes, to see its image."];
    const m = O.measure(cand, list[0], parts);
    if (m.infinite) return [`The arrow is at the focus: the light leaves parallel and never meets, so the image is at infinity.`];
    if (focus.type === "mirror" || m.el?.type === "mirror") {
      const n = O.planeImages(list);
      if (n > 1) return [`${n} images. Two mirrors at θ make 360 ÷ θ − 1 of them.`, "good"];
      return [`The image is as far behind the mirror (${fig(-m.v)} cm) as the arrow is in front (${fig(m.u)} cm), the same size and upright. It is virtual: the light only seems to come from there.`];
    }
    const kind = `${m.real ? "real" : "virtual"}, ${m.upright ? "upright" : "upside down"}, ${fig(Math.abs(m.m))} times as big`;
    if (m.f) {
      const lhs = 1 / m.u + 1 / m.v, rhs = 1 / m.f;
      return [`Image: ${kind}. u = ${fig(m.u)} cm, v = ${fig(m.v)} cm, f = ${fig(m.f)} cm. 1/u + 1/v = ${lhs.toFixed(3)}, 1/f = ${rhs.toFixed(3)}. Magnification v/u = ${fig(Math.abs(m.v / m.u))}.`, "good"];
    }
    return [`Image: ${kind}, ${fig(Math.abs(m.v))} cm from the ${m.el ? NICE[m.el.type].toLowerCase() : "glass"}.`];
  }
  const ev = (kind, part) => F.events.find((e) => !e.weak && e.kind === kind && (!part || e.part === part) && F.single.has(e.src));
  if (focus.type === "mirror") {
    const e = ev("reflect", focus);
    if (!e) return Object.assign(["Shine a ray box or a laser at the shiny side of the mirror (not the hatched back)."], { plain: true });
    if (e) return [`Angle of incidence ${deg(e.i)}, angle of reflection ${deg(e.r)}: equal, as the first law of reflection says. Both are measured from the normal, the dashed line.`, "good"];
  }
  if (["block", "semi", "prism"].includes(focus.type)) {
    const t = ev("tir", focus);
    if (t) return [`The ray meets the face at ${deg(t.i)}, more than the critical angle (${deg(t.crit)} for ${O.MATERIALS[focus.mat].name}), so none of it gets out: total internal reflection.`, "good"];
    const out = F.events.find((e) => e.kind === "refract" && e.part === focus && !e.entering && F.single.has(e.src) && e.r > 0.5);
    if (out && out.r > 85) return [`The ray leaves along the face: the angle inside, ${deg(out.i)}, is the critical angle. sin c = 1/n, so n = ${fig(1 / sinr(out.i))}.`, "good"];
    const inn = F.events.find((e) => e.kind === "refract" && e.part === focus && e.entering && F.single.has(e.src) && e.i > 0.5);
    if (focus.type === "prism" && F.events.some((e) => e.part === focus && e.nm && O.COLOURS[parts.find((p) => p.id === e.src)?.colour] === null))
      return ["White light is split into its colours: glass bends violet the most and red the least. This is dispersion."];
    if (inn) return [`Into ${O.MATERIALS[focus.mat].name}: i = ${deg(inn.i)}, r = ${deg(inn.r)}. n = sin i / sin r = ${fig(sinr(inn.i) / sinr(inn.r))}. The ray bends towards the normal as it slows down.`, "good"];
    return Object.assign([`Shine a single ray at the ${NICE[focus.type].toLowerCase()} from one side; the normal and the angles appear where it meets a face.`], { plain: true });
  }
  if (focus.type === "slits") {
    const d = F.events.find((e) => e.kind === "diffract" && e.part === focus);
    if (!d) return ["Shine a laser (or a coloured ray) through the middle of the slits, onto a screen a long way off."];
    if (focus.kind === "grating") {
      const dd = 1e6 / focus.lines, s1 = d.nm / dd;
      return [s1 < 1 ? `d sin θ = mλ: the first order comes out at ${deg(Math.asin(s1) * 180 / Math.PI)} from straight on.` : "The light's wavelength is longer than the gap: no orders come out but the straight one."];
    }
    return ["The light spreads out from the slits (diffraction) and the waves add up on the screen. Open the screen view to see the pattern close up.", "good"];
  }
  if (focus.type === "filter") return [`A ${focus.colour} filter lets ${focus.colour} light through and soaks up every other colour.`];
  if (focus.type === "concave" || focus.type === "converging") return [`Parallel light is brought to a point at F, ${focus.f} cm away: the principal focus. Put a screen there to see it.`];
  if (focus.type === "convex" || focus.type === "diverging") return [`Parallel light spreads out as if it came from F, ${focus.f} cm away on the other side: a virtual focus.`];
  if (focus.type === "lamp") return ["A lamp sends light out in straight lines every way. Put a card and a screen in front of it to see a shadow."];
  if (focus.type === "pinhole") return ["Put the lit arrow in front of the pinhole and a screen behind it: light travels in straight lines, so the image comes out upside down."];
  if (focus.type === "screen") return Object.assign([screenWords(focus)], { plain: true });
  if (focus.type === "laser") return Object.assign([`A ${O.NAMES(focus.nm)} laser, ${focus.nm} nm: light of one colour, in one narrow ray.`], { plain: true });
  return Object.assign(["Put mirrors, lenses or glass in its light. Drag the yellow knob to turn it."], { plain: true });
}

/* ── the challenges ──────────────────────────────────────────── */
function factsOf() {
  const single = new Set(parts.filter((p) => p.type === "laser" || p.type === "raybox").map((p) => p.id));
  return { events: sim.events, paths: sim.paths, deposits: sim.deposits, patterns: sim.patterns, single };
}
const byType = (t) => parts.filter((p) => p.type === t);
const rays = (F) => F.paths.filter((p) => F.single.has(p.src) && !p.diff);
const angleOf = (a, b) => { const d = Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI; };
const firstDir = (p) => ({ x: p.pts[1].x - p.pts[0].x, y: p.pts[1].y - p.pts[0].y });
const lastDir = (p) => { const a = p.pts[p.pts.length - 2], b = p.pts[p.pts.length - 1]; return { x: b.x - a.x, y: b.y - a.y }; };
/* the main image of the first candle that has one, measured */
const imageM = () => { for (const c of byType("candle")) { const i = images.get(c.id)?.[0]; if (i && !i.infinite) return { c, i, m: O.measure(c, i, parts) }; } return null; };
/* do the rays of one ray box all land within `tol` cm of each other on a screen, after going through `type`? */
function focusOn(F, type) {
  for (const box of parts.filter((p) => p.type === "raybox" && p.rays >= 3)) {
    const hits = F.deposits.filter((d) => d.src === box.id);
    const went = F.events.some((e) => e.src === box.id && e.part.type === type);
    if (!went || hits.length < box.rays) continue;
    const s = hits.map((h) => h.s);
    if (Math.max(...s) - Math.min(...s) < 0.35) return true;
  }
  return false;
}
const CHALLENGES = [
  { id: "shadow", title: "Make a shadow with a dark middle and a fuzzy edge (umbra and penumbra)", met: () => byType("lamp").some((l) => l.size === "large" && byType("screen").some((s) => { const r = O.shadowOf(s, l, parts, 80); return r.filter((v) => v === 0).length >= 3 && r.filter((v) => v > 0.05 && v < 0.95).length >= 3 && r.some((v) => v > 0.95); })) },
  { id: "pinhole", title: "Pinhole camera: an upside-down arrow on a screen", met: () => byType("candle").some((c) => byType("pinhole").length && byType("screen").some((s) => {
    const hits = O.candleOnScreen(c, parts, s, 2, 240);
    const top = hits.filter((h) => h.k === 1), foot = hits.filter((h) => h.k === 0);
    if (!top.length || !foot.length) return false;
    const mean = (l) => l.reduce((n, h) => n + h.s, 0) / l.length, { v } = O.axes(s), cv = O.axes(c).v;
    return Math.sign(mean(top) - mean(foot)) === -Math.sign(cv.x * v.x + cv.y * v.y) && Math.abs(mean(top) - mean(foot)) > 0.3;
  })) },
  { id: "law", title: "Shine a ray at a plane mirror, 30° from the normal", met: (F) => F.events.some((e) => e.kind === "reflect" && e.part.type === "mirror" && F.single.has(e.src) && Math.abs(e.i - 30) <= 0.5) },
  { id: "right", title: "Turn a ray through a right angle with one mirror", met: (F) => rays(F).some((p) => p.seq.length === 1 && byType("mirror").some((m) => m.id === p.seq[0]) && Math.abs(angleOf(firstDir(p), lastDir(p)) - 90) < 0.6) },
  { id: "periscope", title: "Periscope: two mirrors send a ray on parallel to how it set off", met: (F) => rays(F).some((p) => p.seq.length === 2 && p.seq.every((id) => byType("mirror").some((m) => m.id === id)) && angleOf(firstDir(p), lastDir(p)) < 0.6) },
  { id: "kaleido", title: "Two mirrors at 60°: count five images of the arrow", met: () => byType("candle").some((c) => O.planeImages(images.get(c.id) || []) === 5) },
  { id: "cavefocus", title: "Bring a beam of rays to one point on a screen with a concave mirror", met: (F) => focusOn(F, "concave") },
  { id: "snell", title: "Bend a ray into glass and find n = sin i / sin r", met: (F) => F.events.some((e) => e.kind === "refract" && e.entering && e.part.mat === "glass" && F.single.has(e.src) && e.i >= 20 && e.i <= 75) },
  { id: "shift", title: "A ray comes out of a glass block parallel to how it went in, but moved along", met: (F) => rays(F).some((p) => byType("block").some((b) => p.seq.filter((id) => id === b.id).length === 2) && angleOf(firstDir(p), lastDir(p)) < 0.3 && (() => {
    const a = p.pts[0], d = firstDir(p), e = p.pts[p.pts.length - 1], l = Math.hypot(d.x, d.y);
    return Math.abs(((e.x - a.x) * d.y - (e.y - a.y) * d.x) / l) > 0.5;
  })()) },
  { id: "critical", title: "Find the critical angle: a ray leaves a semicircular block along its flat face", met: (F) => F.events.some((e) => e.kind === "refract" && !e.entering && e.part.type === "semi" && F.single.has(e.src) && e.r >= 87) },
  { id: "tir", title: "Total internal reflection: trap a ray inside glass", met: (F) => F.events.some((e) => e.kind === "tir" && F.single.has(e.src)) },
  { id: "spectrum", title: "Split white light into a spectrum on a screen with a prism", met: (F) => byType("screen").some((s) => { const d = F.deposits.filter((x) => x.screen === s.id && x.white && F.events.some((e) => e.src === x.src && e.part.type === "prism")); return new Set(d.map((x) => x.nm)).size >= 6 && Math.max(...d.map((x) => x.s)) - Math.min(...d.map((x) => x.s)) > 0.4; }) },
  { id: "filter", title: "Shine white light through a red filter: only red gets through", met: (F) => F.events.some((e) => e.kind === "filter" && e.part.colour === "red" && e.nm >= 600) && F.events.some((e) => e.kind === "stop" && e.part.type === "filter" && e.nm && e.nm < 590) },
  { id: "lensfocus", title: "Find the focal length of a converging lens: a beam meets at a point on a screen", met: (F) => focusOn(F, "converging") },
  { id: "real", title: "A converging lens throws a sharp image of the arrow on a screen", met: () => { const r = imageM(); return !!r && r.i.real && r.m.el?.type === "converging" && byType("screen").some((s) => onScreen(s, r.i.foot, 1)); } },
  { id: "same", title: "Make a real image exactly as big as the arrow (u = 2f)", met: () => { const r = imageM(); return !!r && r.i.real && Math.abs(Math.abs(r.m.m) - 1) <= 0.03; } },
  { id: "magnify", title: "Use a converging lens as a magnifying glass: an upright image, bigger", met: () => { const r = imageM(); return !!r && !r.i.real && r.m.el?.type === "converging" && r.m.m > 1.2; } },
  { id: "diverge", title: "A diverging lens: its image is upright and smaller, wherever the arrow is", met: () => { const r = imageM(); return !!r && !r.i.real && r.m.el?.type === "diverging" && r.m.m > 0 && r.m.m < 1; } },
  { id: "convex", title: "A convex mirror, like a car's wing mirror: a small upright image", met: () => { const r = imageM(); return !!r && !r.i.real && r.m.el?.type === "convex" && r.m.m > 0 && r.m.m < 1; } },
  { id: "fringes", title: "Double slit: bright and dark fringes on a screen", met: (F) => byType("screen").some((s) => { const c = O.patternCentre(s, F.patterns); return c && c.pat.part.kind === "double"; }) },
  { id: "grating", title: "A diffraction grating sends a laser out in several orders", met: (F) => F.events.some((e) => e.kind === "diffract" && e.part.kind === "grating") && F.paths.filter((p) => p.seq.some((id) => byType("slits").some((s) => s.id === id && s.kind === "grating"))).length >= 3 },
];

/* ── the keys ────────────────────────────────────────────────── */
function keys() {
  face("angles", UI.crosshair, "Hide the normals and angles");
  face("screen", UI.monitor, "Look closely at the screen");
  $("angles").addEventListener("click", () => {
    showAngles = !showAngles;
    face("angles", UI.crosshair, showAngles ? "Hide the normals and angles" : "Show the normals and angles");
    $("angles").setAttribute("aria-pressed", String(showAngles));
    draw();
  });
  $("screen").addEventListener("click", () => {
    const box = $("view-screen");
    box.hidden = !box.hidden;
    $("screen").setAttribute("aria-pressed", String(!box.hidden));
    draw();
  });
  $("clear").addEventListener("click", () => {
    parts = [];
    sel = null;
    inspect();
    update();
  });
}

/* small samples of each part, for the keys on the rail */
const ICON = { mirror: { len: 10 }, screen: { len: 12 }, card: { len: 5 }, pinhole: { len: 10, hole: 1 }, concave: { f: 9 }, convex: { f: 9 }, converging: { f: 9 }, diverging: { f: 9 }, semi: { r: 5 }, prism: { s: 9 }, block: { w: 10, h: 6 } };
async function paintKeys() {
  const keys = [...document.querySelectorAll(".cb [data-tool]")];
  const shots = await stage.pictures(keys.map((key) => {
    const type = key.dataset.tool, p = { id: "icon", type, x: 0, y: 0, a: type === "screen" || type === "card" || type === "pinhole" || type === "slits" || type === "filter" ? 90 : 0, ...O.TYPES[type], ...(ICON[type] || {}) };
    return { up: 0.35, beta: 0.85, radius: 4.2, build: (node) => look.sample(p, node) };
  }));
  shots.forEach((src, i) => { keys[i].querySelector("img").src = src; });
}

/* the stretch of board the parts stand on, with room round them for the light */
function around() {
  if (!parts.length) return { x: O.BOARD.w / 2, y: O.BOARD.h / 2, w: O.BOARD.w, h: O.BOARD.h };
  const xs = parts.map((p) => p.x), ys = parts.map((p) => p.y);
  let x0 = Math.min(...xs) - 14, x1 = Math.max(...xs) + 14, y0 = Math.min(...ys) - 12, y1 = Math.max(...ys) + 12;
  const w = Math.min(O.BOARD.w, Math.max(70, x1 - x0)), h = Math.min(O.BOARD.h, Math.max(45, y1 - y0));
  const cx = Math.min(O.BOARD.w - w / 2, Math.max(w / 2, (x0 + x1) / 2)), cy = Math.min(O.BOARD.h - h / 2, Math.max(h / 2, (y0 + y1) / 2));
  return { x: cx, y: cy, w, h };
}

startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    // the whole board, seen from the front and above
    // close in on the parts (never on less than 70 by 45 cm of board), so the glass and the light are big enough to read
    view: (aspect) => {
      const b = around();
      const target = [(b.x - O.BOARD.w / 2) * S, 0, (b.y - O.BOARD.h / 2) * S];
      return aspect < 0.85
        ? { target, alpha: Math.PI, beta: 0.55, across: b.h * S / 2 + 1, deep: b.w * S / 2 * 0.62 + 1 }
        : { target, alpha: -Math.PI / 2, beta: 0.7, across: b.w * S / 2 * 0.86, deep: b.h * S / 2 * 0.7 };
    },
  });
  look = createScene(stage);
  return stage;
}).then(async (ready) => {
  if (!ready) return;
  keys();
  inspect();
  update();
  await paintKeys();
});
