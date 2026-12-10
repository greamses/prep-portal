/* The page: the tray of parts, placing and moving them, Simulate, and what
   the bench says back. */
import { mountTooltips } from "/utils/components/tooltip.js";
import { heroPaint } from "/utils/components/nav-icons.js";
import { UI } from "/utils/components/ui-icons.js";
import { simulate, explain, isPost, CHALLENGES } from "./circuit.js";
import { run, toArduino } from "./program.js";
import { createBlocks } from "./blocks.js";
import { createBench, shift, offset } from "./bench.js";

const BABYLON_URL = "https://cdn.jsdelivr.net/npm/babylonjs@7/babylon.js";
const KEY = "circuit-bench";
const SPAN = { resistor: 4, led: 1, switch: 2, wire: 5 };
const IDLE = "Drag a part onto the board. Drag a leg or a wire end to move just that end. Tap a switch to press it.";
const TOOLS = {
  wire: "Drag the wire onto the board, or tap where it starts and where it ends.",
  resistor: "Drag it onto the board, or tap two holes for its legs.",
  led: "Drag it onto the board, or tap the hole for the + leg and then the − leg.",
  switch: "Drag it onto the board, or tap two holes in different columns.",
  remove: "Tap a part to take it away.",
};

const $ = (id) => document.getElementById(id);
const canvas = $("bench");
const tray = $("tray");

let parts = [], burnt = new Set(), done = new Set();
let tool = null, first = null, running = false, nextId = 1;
let bench = null;
let program = [], blocks = null; // the code's steps, and the saved workspace
let pins = {}, runner = null, timer = null, wasLit = false, blinks = 0;

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) {
    parts = saved.parts;
    burnt = new Set(saved.burnt);
    done = new Set(saved.done);
    nextId = saved.nextId;
    program = saved.program || [];
    blocks = saved.blocks || null;
  }
} catch { /* a fresh bench */ }

const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ parts, burnt: [...burnt], done: [...done], nextId, program, blocks }));
  } catch { /* storage full or off */ }
};

const say = (text, tone = "info") => {
  $("message").textContent = text;
  $("message").dataset.tone = tone;
};

/* a board hole takes one leg; a battery post takes any number of wires */
const taken = (hole, except) => !isPost(hole)
  && parts.some((p) => p.id !== except && (p.a === hole || p.b === hole));

function update({ quiet = false } = {}) {
  const leds = new Map();
  let res = null;
  if (running) {
    res = simulate(parts, burnt, pins);
    res.burntNow.forEach((id) => burnt.add(id));
    for (const [id, s] of res.leds) {
      const brightness = s.current > 0.0005 ? Math.min(1, 0.2 + 0.8 * Math.sqrt(s.current / 0.021)) : 0;
      leds.set(id, { brightness, burnt: burnt.has(id) });
    }
    for (const c of CHALLENGES) if (!res.short && c.met(parts, res, burnt, pins)) done.add(c.id);
    // blinking: the light going out twice while the code is driving a pin
    const isLit = [...leds.values()].some((l) => l.brightness);
    if (wasLit && !isLit && Object.keys(pins).length && ++blinks >= 2) done.add("blink");
    wasLit = isLit;
    const note = explain(parts, res, burnt, pins);
    say(note.text, note.tone);
  } else {
    for (const id of burnt) leds.set(id, { brightness: 0, burnt: true });
    if (!quiet) say(TOOLS[tool] || IDLE);
  }
  for (const c of CHALLENGES) {
    const li = document.querySelector(`[data-challenge="${c.id}"]`);
    li.classList.toggle("is-done", done.has(c.id));
  }
  bench?.show(parts, { leds, pins });
  keep();
}

/* a tray key is armed for tapping two holes; tapping it again puts it down */
function pick(name) {
  tool = name;
  first = null;
  bench?.mark(null);
  bench?.preview(null);
  tray.querySelectorAll("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tool === name)));
  say(TOOLS[name] || IDLE);
}

const newPart = (type, a, b) => ({
  id: `p${nextId}`, type, a, b,
  ...(type === "resistor" ? { ohms: +document.querySelector("[name=ohms]:checked").value } : {}),
  ...(type === "switch" ? { on: false } : {}),
});

/* why a part cannot sit with its legs in a and b, or null if it can */
function refusal(type, a, b, except) {
  if (!a || !b || a === b) return "A part needs two different holes.";
  if (taken(a, except) || taken(b, except)) return "There is already a leg in that hole. Use another one in the same column: they are joined.";
  if (type !== "wire" && (isPost(a) || isPost(b))) return "Only wires go to the battery and the controller. Run a wire to the board first.";
  return null;
}

function place(type, a, b) {
  const no = refusal(type, a, b);
  if (no) return say(no, "warn");
  parts.push(newPart(type, a, b));
  nextId++;
  update();
}

function remove(id) {
  parts = parts.filter((p) => p.id !== id);
  burnt.delete(id);
  update();
}

/* ── the finger on the bench ─────────────────────────────────── */
let down = null;

/* where a held part would land if let go over `hole`: centred under the finger */
function landing(type, hole) {
  if (!hole || isPost(hole)) return null;
  const half = Math.floor(SPAN[type] / 2);
  const a = shift(hole, -half) || shift(hole, 1 - +hole.replace(/\D/g, ""));
  const b = a && shift(a, SPAN[type]);
  return b ? [a, b] : shift(hole, -SPAN[type]) ? [shift(hole, -SPAN[type]), hole] : null;
}

/* where the part being carried would end up: one end, or the whole of it */
function moved(part, from, end, to) {
  if (!to) return null;
  if (end) return { ...part, [end]: to };
  const step = from && offset(from, to);
  if (!step) return null;
  const [a, b] = ["a", "b"].map((k) => (isPost(part[k]) ? part[k] : shift(part[k], ...step)));
  return a && b ? { ...part, a, b } : null;
}

const over = (e, selector) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.(selector);

function pointerDown(e) {
  if (!bench || e.button > 0) return;
  const hit = bench.at(e.clientX, e.clientY);
  down = { x: e.clientX, y: e.clientY, hit, moved: false };
  if (hit.part && tool !== "remove") bench.hold(true); // do not turn the bench while carrying
}

function pointerMove(e) {
  if (!down) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
  const { hit } = down;
  if (!down.moved || !hit.part || tool === "remove") return;
  const part = parts.find((p) => p.id === hit.part);
  const next = part && moved(part, hit.hole, hit.end, bench.at(e.clientX, e.clientY).hole);
  bench.preview(next && !refusal(next.type, next.a, next.b, next.id) ? next : null);
}

function pointerUp(e) {
  if (!down) return;
  const { hit, moved: dragged } = down;
  down = null;
  bench.hold(false);
  bench.preview(null);
  const part = parts.find((p) => p.id === hit.part);
  if (tool === "remove") {
    if (part && !dragged) remove(part.id);
    return;
  }
  if (part && dragged) {
    if (over(e, "[data-tool=remove]")) return remove(part.id); // dragged to the bin
    const next = moved(part, hit.hole, hit.end, bench.at(e.clientX, e.clientY).hole);
    if (!next) return;
    const no = refusal(next.type, next.a, next.b, next.id);
    if (no) return say(no, "warn");
    Object.assign(part, { a: next.a, b: next.b });
    update();
    return;
  }
  if (dragged) return; // they were turning the bench
  if (part && part.type === "switch" && !first) {
    part.on = !part.on;
    update();
    return;
  }
  if (!tool || !hit.hole) return;
  if (!first) {
    if (taken(hit.hole)) return say("There is already a leg in that hole. Use another one in the same column: they are joined.", "warn");
    first = hit.hole;
    bench.mark(first);
    say(tool === "led" ? "Now tap the hole for the − leg." : "Now tap the second hole.");
    return;
  }
  const a = first;
  first = null;
  bench.mark(null);
  if (a !== hit.hole) place(tool, a, hit.hole);
  else say(TOOLS[tool]);
}

/* ── out of the tray and onto the board ──────────────────────── */
let carry = null; // { type, x, y, out, ghost }

tray.addEventListener("pointerdown", (e) => {
  const key = e.target.closest("[data-tool]");
  if (!key || !SPAN[key.dataset.tool] || !bench || e.button > 0) return;
  carry = { type: key.dataset.tool, x: e.clientX, y: e.clientY, out: false, ghost: null };
});

document.addEventListener("pointermove", (e) => {
  if (!carry) return;
  if (!carry.out) {
    if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 10) return;
    carry.out = true;
    pick(null);
    carry.ghost = tray.querySelector(`[data-tool=${carry.type}] img`).cloneNode();
    carry.ghost.className = "cb-ghost";
    document.body.appendChild(carry.ghost);
  }
  const onBoard = e.target === canvas || document.elementFromPoint(e.clientX, e.clientY) === canvas;
  const ends = onBoard && landing(carry.type, bench.at(e.clientX, e.clientY).hole);
  const fits = ends && !refusal(carry.type, ...ends);
  // over the board it is the model itself, snapped to the holes; elsewhere, its picture
  bench.preview(fits ? newPart(carry.type, ...ends) : null);
  carry.ghost.hidden = !!fits;
  carry.ghost.style.left = `${e.clientX}px`;
  carry.ghost.style.top = `${e.clientY}px`;
});

function letGo(e) {
  const c = carry;
  carry = null;
  if (!c?.out) return;
  c.ghost.remove();
  bench.preview(null);
  c.swallow = true;
  if (e.type !== "pointerup" || document.elementFromPoint(e.clientX, e.clientY) !== canvas) return;
  const ends = landing(c.type, bench.at(e.clientX, e.clientY).hole);
  if (ends) place(c.type, ...ends);
}
document.addEventListener("pointerup", letGo);
document.addEventListener("pointercancel", letGo);
/* a finger that began on the tray keeps its events there: let them go */
tray.addEventListener("gotpointercapture", (e) => e.target.releasePointerCapture(e.pointerId));

tray.addEventListener("click", (e) => {
  const key = e.target.closest("[data-tool]");
  if (key) pick(key.dataset.tool === tool ? null : key.dataset.tool);
});

/* ── the code ────────────────────────────────────────────────── */
function stopCode() {
  clearTimeout(timer);
  runner = null;
  pins = {};
  wasLit = false;
  blinks = 0;
}

function startCode() {
  stopCode();
  if (!program.length) return;
  const mine = (runner = run(program, pins, (pin) => simulate(parts, burnt, pins).high[pin]));
  const next = () => {
    if (runner !== mine) return;
    const step = mine.next();
    update();
    if (!step.done) timer = setTimeout(next, Math.max(20, step.value * 1000));
  };
  next();
}

let editor = null;
function openCode(open) {
  document.querySelector(".cb").classList.toggle("is-coding", open);
  $("code").setAttribute("aria-pressed", String(open));
  $("codePane").hidden = !open;
  if (!open || editor) return;
  editor = createBlocks($("blocks"), blocks, (steps, state) => {
    const changed = JSON.stringify(steps) !== JSON.stringify(program);
    program = steps;
    blocks = state;
    $("arduino").textContent = toArduino(program);
    keep();
    if (changed && running) { startCode(); update(); }
  }).catch(() => {
    editor = null;
    say("The blocks could not load. Check your connection and press Code again.", "warn");
  });
}
$("code").addEventListener("click", () => openCode($("codePane").hidden));
$("sketch").addEventListener("click", () => {
  const show = $("arduino").hidden;
  $("arduino").hidden = !show;
  $("blocks").hidden = show;
  $("sketch").textContent = show ? "Show blocks" : "Show Arduino code";
});

$("run").addEventListener("click", () => {
  running = !running;
  if (running) startCode(); else stopCode();
  $("run").setAttribute("aria-pressed", String(running));
  $("run").textContent = running ? "Stop" : "Simulate";
  update();
});
$("clear").addEventListener("click", () => {
  if (parts.length && !confirm("Take every part off the board?")) return;
  parts = [];
  burnt = new Set();
  first = null;
  bench?.mark(null);
  update();
});
$("view").addEventListener("click", () => bench?.frame());
$("ohms-row").addEventListener("change", () => {
  say(TOOLS.resistor);
  paintTray();
});

/* the tray shows the models themselves */
const SAMPLES = () => Object.entries(SPAN).map(([type, span]) => ({
  ...newPart(type, "e12", `e${12 + (type === "wire" ? 3 : span === 1 ? 1 : span)}`), id: "sample",
}));
async function paintTray() {
  if (!bench) return;
  for (const [type, src] of Object.entries(await bench.pictures(SAMPLES()))) {
    tray.querySelector(`[data-tool=${type}] img`).src = src;
  }
}

$("paint").innerHTML = heroPaint();
$("challenges").innerHTML = CHALLENGES.map((c) => `<li data-challenge="${c.id}">${c.title}</li>`).join("");
mountTooltips();
tray.querySelector("[data-tool=remove]").innerHTML = UI.trash(30);
pick(null);
update({ quiet: true });

const script = document.createElement("script");
script.src = BABYLON_URL;
script.onload = async () => {
  await document.fonts.ready; // the letters on the board are drawn once
  bench = createBench(canvas, window.BABYLON);
  canvas.addEventListener("pointerdown", pointerDown);
  window.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", () => { down = null; bench.hold(false); bench.preview(null); });
  $("loading").hidden = true;
  update({ quiet: true });
  await paintTray();
};
script.onerror = () => { $("loading").textContent = "The 3D bench could not load. Check your connection and reload."; };
document.head.appendChild(script);
