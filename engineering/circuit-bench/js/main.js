/* The page: the tray of parts, placing and moving them, Simulate, and what
   the bench says back. */
import { mountTooltips } from "/utils/components/tooltip.js";
import { UI } from "/utils/components/ui-icons.js";
import { simulate, step, explain, isPost, working, wiper, needleAt, METERS, CHALLENGES } from "./circuit.js";
import { run, toArduino } from "./program.js";
import { createBlocks } from "./blocks.js";
import { createBench, shift, offset } from "./bench.js";

const BABYLON_URL = "https://cdn.jsdelivr.net/npm/babylonjs@7/babylon.js";
const KEY = "circuit-bench";
const SPAN = { resistor: 4, led: 1, switch: 2, wire: 5, lamp: 3, buzzer: 2, motor: 4, button: 2, diode: 4, knob: 2, ldr: 1, voltmeter: 4, ammeter: 4, galvanometer: 4, pot: 2, fuse: 3 };
const TURNS = [100, 1000, 4700, 10000]; // what the dimmer knob clicks through
const SIDED = ["led", "buzzer", "diode"];
const IDLE = "Drag a part onto the board. For power, drop a wire on a battery stud, then drag its other end into a hole.";
const TOOLS = {
  wire: "Drag the wire onto the board, or tap where it starts and where it ends.",
  resistor: "Drag it onto the board, or tap two holes for its legs.",
  led: "Drag it onto the board, or tap the hole for the + leg and then the − leg.",
  switch: "Drag it on. Once it is on the board, tap it to switch it.",
  button: "Drag it on. Once it is on the board, press and hold it.",
  lamp: "A filament bulb. It works either way round.",
  buzzer: "Its first leg is +. It sounds when current goes through.",
  motor: "It spins when current goes through, and the other way if you swap its legs.",
  diode: "Current can only go one way through it: toward the silver band.",
  knob: "Once it is on the board, tap it to turn up its resistance.",
  ldr: "A light sensor. Once it is on the board, tap it to cover it.",
  voltmeter: "A voltmeter goes ACROSS a part: one lead each side of it. Red + toward the battery's +. It reads the volts the part uses.",
  ammeter: "An ammeter goes IN the path of the current (in series): break the loop and let the current go through the meter. Red + toward the battery's +.",
  galvanometer: "A galvanometer shows tiny currents, and which way they go: its zero is in the middle. Put it in the path of the current.",
  pot: "A potentiometer has three legs. The middle one, the wiper, slides along the track between the ends. Tap it to turn the knob.",
  fuse: "A fuse goes in the path of the current. If more than 1 amp goes through, its thin wire melts and the circuit opens.",
};

const $ = (id) => document.getElementById(id);
const canvas = $("bench");
const tray = $("tray");

let parts = [], burnt = new Set(), done = new Set();
let tool = null, variant = {}, first = null, running = false, nextId = 1;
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

/* the buzzer's voice */
let audio = null, tone = null;
function buzz(on) {
  if (on === !!tone || (on && !audio)) return;
  if (!on) { tone.stop(); tone = null; return; }
  tone = audio.createOscillator();
  const soft = audio.createGain();
  tone.type = "square";
  tone.frequency.value = 2300;
  soft.gain.value = 0.04;
  tone.connect(soft).connect(audio.destination);
  tone.start();
}

const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ parts, burnt: [...burnt], done: [...done], nextId, program, blocks }));
  } catch { /* storage full or off */ }
};

const say = (text, tone = "info") => {
  $("message").textContent = text;
  $("message").dataset.tone = tone;
};

/* the holes a part's legs are in: a potentiometer has a third, its wiper */
const legsOf = (p) => (p.type === "pot" ? [p.a, p.b, wiper(p)] : [p.a, p.b]);
/* a board hole takes one leg; a battery post takes any number of wires */
const taken = (hole, except) => !isPost(hole)
  && parts.some((p) => p.id !== except && legsOf(p).includes(hole));
const reading = new Map(); // meter id → what it reads now
const fmt = (type, v) => `${Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)} ${METERS[type].unit}`;

/* Bulbs take a moment to warm up and to cool, motors to get up to speed and to
   run down: this is how they are right now. */
let dyn = { temps: new Map(), spins: new Map() }, leds = new Map(), glowing = "";
const glowOf = (heat) => (heat < 0.3 ? 0 : Math.min(1, ((heat - 0.3) / 0.7) ** 1.6));
function lampsLook() {
  for (const p of parts) if (p.type === "lamp") leds.set(p.id, { brightness: glowOf(dyn.temps.get(p.id) || 0) });
  // redrawn only when a bulb has visibly changed
  glowing = parts.filter((p) => p.type === "lamp").map((p) => Math.round(leds.get(p.id).brightness * 12)).join();
}
function live(dt) {
  if (!bench) return false;
  for (const p of parts) if (p.type === "lamp" && !dyn.temps.has(p.id)) dyn.temps.set(p.id, 0); // a new bulb starts cold
  const now = running ? simulate(parts, burnt, pins, dyn) : null;
  const next = step(parts, now, dyn, dt);
  dyn = next.dyn;
  bench.spin(new Map(parts.filter((p) => p.type === "motor").map((p) => [p.id, dyn.spins.get(p.id) || 0])));
  const was = glowing;
  if (now) { reading.clear(); for (const [id, v] of now.meters) reading.set(id, v); }
  metersLook();
  lampsLook();
  if (glowing !== was) bench.show(parts, { leds, pins });
  return next.moving;
}

/* what the meters say, in words */
function meterWords() {
  const out = [];
  for (const p of parts) {
    if (!(p.type in METERS) || !reading.has(p.id)) continue;
    const v = reading.get(p.id);
    const name = { voltmeter: "voltmeter", ammeter: "ammeter", galvanometer: "galvanometer" }[p.type];
    if (p.type === "galvanometer") out.push(Math.abs(v) < 0.01 ? "The galvanometer is at zero: no current through it." : `The galvanometer reads ${fmt(p.type, v)}${v < 0 ? ": the current goes through it the other way" : ""}${Math.abs(v) > METERS.galvanometer.full ? " (off its scale: the needle is hard against the stop, too much for so sensitive a meter)" : ""}.`);
    else if (v < -0.01) out.push(`The ${name} reads backwards: swap its leads, red + toward the battery's +.`);
    else out.push(`The ${name} reads ${fmt(p.type, v)}${v > METERS[p.type].full ? " (off its scale: the needle is hard against the stop)" : ""}.`);
  }
  return out.length ? ` ${out.join(" ")}` : "";
}
/* where the current through each meter's coil pushes its needle */
function metersLook() {
  bench?.aim(new Map(parts.filter((p) => p.type in METERS)
    .map((p) => [p.id, { at: needleAt(p.type, reading.get(p.id)), rest: needleAt(p.type, 0) }])));
}

function update({ quiet = false } = {}) {
  leds = new Map();
  let res = null;
  if (running) {
    res = simulate(parts, burnt, pins);
    res.burntNow.forEach((id) => burnt.add(id));
    for (const [id, s] of res.leds) {
      const brightness = s.current > 0.0005 ? Math.min(1, 0.2 + 0.8 * Math.sqrt(s.current / 0.021)) : 0;
      leds.set(id, { brightness, burnt: burnt.has(id) });
    }
    reading.clear();
    for (const [id, v] of res.meters) reading.set(id, v);
    for (const c of CHALLENGES) if (!res.short && c.met(parts, res, burnt, pins)) done.add(c.id);
    // blinking: the light going out twice while the code is driving a pin
    const isLit = [...leds.values()].some((l) => l.brightness);
    if (wasLit && !isLit && Object.keys(pins).length && ++blinks >= 2) done.add("blink");
    wasLit = isLit;
    const note = explain(parts, res, burnt, pins);
    say(note.text + (res.short ? "" : meterWords()), note.tone);
  } else {
    reading.clear();
    for (const id of burnt) leds.set(id, { brightness: 0, burnt: true });
    if (!quiet) say(TOOLS[tool] || IDLE);
  }
  for (const c of CHALLENGES) {
    const li = document.querySelector(`[data-challenge="${c.id}"]`);
    li.classList.toggle("is-done", done.has(c.id));
  }
  buzz(!!res && working(res, "buzzer").length > 0);
  for (const p of parts) if (p.type === "fuse") leds.set(p.id, { burnt: burnt.has(p.id) });
  metersLook();
  lampsLook();
  bench?.show(parts, { leds, pins });
  keep();
}

/* a tray key is armed for tapping two holes; tapping it again puts it down */
const variantOf = (key) => (key.dataset.ohms ? { ohms: +key.dataset.ohms } : key.dataset.colour ? { colour: key.dataset.colour } : {});
function pick(name, value = {}) {
  tool = name;
  variant = value;
  first = null;
  bench?.mark(null);
  bench?.preview(null);
  tray.querySelectorAll("[data-tool]").forEach((b) => b.setAttribute("aria-pressed",
    String(b.dataset.tool === name && Object.entries(variantOf(b)).every(([k, v]) => value[k] === v))));
  say(TOOLS[name] || IDLE);
}

const defaults = (type) => ({
  resistor: { ohms: 330 }, led: { colour: "red" }, switch: { on: false }, button: { on: false },
  knob: { ohms: TURNS[0] }, ldr: { dark: false }, pot: { turn: 0.5 },
}[type] || {});
const newPart = (type, a, b, extra = variant) => ({ id: `p${nextId}`, type, a, b, ...defaults(type), ...extra });

/* why a part cannot sit with its legs in a and b, or null if it can */
function refusal(type, a, b, except) {
  if (!a || !b || a === b) return "A part needs two different holes.";
  if (taken(a, except) || taken(b, except) || (type === "pot" && taken(wiper({ a, b }), except))) return "There is already a leg in that hole. Use another one in the same column: they are joined.";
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
  if (!hole) return null;
  if (isPost(hole)) {
    if (type !== "wire") return null;
    // the other end waits in the nearest handy hole, to be dragged where it is wanted
    const row = { "bat+": "tp", "bat-": "tn", u5v: "bp", ugnd: "bn" }[hole] || "a";
    for (let c = 1; c <= 30; c++) if (!taken(row + c)) return [hole, row + c];
    return null;
  }
  const half = Math.floor(SPAN[type] / 2);
  const a = shift(hole, -half) || shift(hole, 1 - +hole.replace(/\D/g, ""));
  const b = a && shift(a, SPAN[type]);
  return b ? [a, b] : shift(hole, -SPAN[type]) ? [shift(hole, -SPAN[type]), hole] : null;
}

/* where the part being carried would end up: one end, or the whole of it */
function moved(part, from, end, to) {
  if (!to) return null;
  if (end && part.type === "pot") { from = part[end]; end = null; } // its legs are fixed in a row: it moves whole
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
  if (!hit.part) return;
  bench.hold(true); // do not turn the bench while carrying
  const part = parts.find((p) => p.id === hit.part);
  if (part?.type === "button" && !tool) { part.on = true; update(); } // down for as long as the finger is
}

function pointerMove(e) {
  if (!down) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
  const { hit } = down;
  if (!down.moved || !hit.part) return;
  const home = !!over(e, ".cb-rail--left");
  $("parts").classList.toggle("is-home", home);
  const part = parts.find((p) => p.id === hit.part);
  if (part?.type === "button" && part.on) { part.on = false; update(); }
  const next = part && moved(part, hit.hole, hit.end, bench.at(e.clientX, e.clientY).hole);
  bench.preview(next && !refusal(next.type, next.a, next.b, next.id) ? next : null);
}

function pointerUp(e) {
  if (!down) return;
  const { hit, moved: dragged } = down;
  down = null;
  bench.hold(false);
  bench.preview(null);
  $("parts").classList.remove("is-home");
  const part = parts.find((p) => p.id === hit.part);
  if (part && dragged) {
    if (over(e, ".cb-rail--left")) return remove(part.id); // dragged back to the parts
    const next = moved(part, hit.hole, hit.end, bench.at(e.clientX, e.clientY).hole);
    if (!next) return;
    const no = refusal(next.type, next.a, next.b, next.id);
    if (no) return say(no, "warn");
    Object.assign(part, { a: next.a, b: next.b });
    update();
    return;
  }
  if (dragged) return; // they were turning the bench
  if (part && !first) {
    // a tap works the part: switch it, turn it, cover it
    const worked = ["switch", "button", "knob", "ldr", "pot"].includes(part.type) || (part.type === "fuse" && burnt.has(part.id));
    if (part.type === "switch") part.on = !part.on;
    else if (part.type === "button") part.on = false;
    else if (part.type === "knob") part.ohms = TURNS[(TURNS.indexOf(part.ohms) + 1) % TURNS.length];
    else if (part.type === "ldr") part.dark = !part.dark;
    else if (part.type === "pot") part.turn = Math.round(((part.turn ?? 0.5) + 0.1) * 10) % 11 / 10;
    else if (part.type === "fuse") burnt.delete(part.id); // a new fuse in the clips
    if (worked) {
      update();
      if (part.type === "knob" && !running) say(`The knob is at ${part.ohms} ohms.`);
      if (part.type === "pot" && !running) say(`The wiper is ${Math.round(part.turn * 100)}% of the way along the track: ${Math.round(part.turn * 10000)} ohms from its first leg, ${Math.round((1 - part.turn) * 10000)} from its last.`);
      if (part.type === "fuse" && !running) say("A new fuse is in the clips.");
      return;
    }
  }
  if (!tool || !hit.hole) return;
  if (!first) {
    if (taken(hit.hole)) return say("There is already a leg in that hole. Use another one in the same column: they are joined.", "warn");
    first = hit.hole;
    bench.mark(first);
    say(SIDED.includes(tool) ? "Now tap the hole for the − leg." : "Now tap the second hole.");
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
  carry = { type: key.dataset.tool, variant: variantOf(key), key, x: e.clientX, y: e.clientY, out: false, ghost: null };
});

document.addEventListener("pointermove", (e) => {
  if (!carry) return;
  if (!carry.out) {
    if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 10) return;
    carry.out = true;
    pick(null, carry.variant);
    carry.ghost = carry.key.querySelector("img").cloneNode();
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
  if (key) pick(key.getAttribute("aria-pressed") === "true" ? null : key.dataset.tool, variantOf(key));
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
  if (open) slide("help", false); else fitStage();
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
  // a browser only lets a page make noise once a key has been pressed
  if (window.AudioContext) (audio ||= new AudioContext()).resume();
  if (running) startCode(); else stopCode();
  $("run").setAttribute("aria-pressed", String(running));
  face("run", running ? UI.pause : UI.play, running ? "Stop" : "Simulate");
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
$("view").addEventListener("click", () => fitStage());

/* the tray shows the models themselves */
const SAMPLES = () => [...tray.querySelectorAll("[data-tool]")].map((key, i) => {
  const type = key.dataset.tool;
  return { key: i, part: { ...newPart(type, "e12", `e${12 + (type === "wire" ? 3 : SPAN[type])}`, variantOf(key)), id: "sample" } };
});
async function paintTray() {
  const keys = tray.querySelectorAll("[data-tool]");
  for (const [i, src] of Object.entries(await bench.pictures(SAMPLES()))) keys[i].querySelector("img").src = src;
}

/* ── the side rails: slid away behind their tabs, and back ───── */
const RAILS = "circuit-bench:rails";
const narrow = () => window.innerWidth < 760;

function fitStage() {
  const taken = (id) => {
    const rail = $(id);
    return rail.classList.contains("is-shut") ? 20 : rail.offsetWidth + 20;
  };
  bench?.frame({
    left: taken("parts"), right: taken("help"),
    top: $("message").offsetTop + $("message").offsetHeight + 8, bottom: $("actions").offsetHeight + 16,
  });
}

function slide(id, away) {
  const rail = $(id);
  rail.classList.toggle("is-shut", away);
  const tab = rail.querySelector(".cb-rail__tab");
  const name = id === "parts" ? "parts" : "challenges and code";
  tab.setAttribute("aria-expanded", String(!away));
  tab.setAttribute("aria-label", `${away ? "Bring back" : "Slide away"} the ${name}`);
  tab.dataset.tip = tab.getAttribute("aria-label");
  rail.querySelector(".pp-receipt").inert = away;
  if (!away && narrow()) {
    const other = id === "parts" ? "help" : "parts";
    if (!$(other).classList.contains("is-shut")) slide(other, true);
  }
  if (!narrow()) {
    try { localStorage.setItem(RAILS, JSON.stringify({ parts: $("parts").classList.contains("is-shut"), help: $("help").classList.contains("is-shut") })); } catch { /* not kept */ }
  }
  fitStage();
}

for (const id of ["parts", "help"]) {
  $(id).querySelector(".cb-rail__tab").addEventListener("click", () => slide(id, !$(id).classList.contains("is-shut")));
}

/* a key shows its picture only; the words are its tip */
function face(id, icon, name) {
  $(id).innerHTML = icon(24);
  $(id).setAttribute("aria-label", name);
  $(id).dataset.tip = name;
}
document.addEventListener("fullscreenchange", () => {
  const on = !!document.fullscreenElement;
  face("full", on ? UI.shrink : UI.expand, on ? "Leave full screen" : "Full screen");
});

$("full").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => say("This browser will not go full screen.", "warn"));
});

$("challenges").innerHTML = CHALLENGES.map((c) => `<li data-challenge="${c.id}">${c.title}</li>`).join("");
mountTooltips();
face("run", UI.play, "Simulate");
face("code", UI.puzzles, "Code the controller");
face("view", UI.recentre, "Look at the whole bench again");
face("clear", UI.trash, "Clear the board");
face("full", UI.expand, "Full screen");
document.querySelector(".cb-back").innerHTML = UI.arrowLeft(22);
pick(null);
{
  let was = {};
  try { was = JSON.parse(localStorage.getItem(RAILS)) || {}; } catch { /* both open */ }
  slide("parts", !narrow() && !!was.parts);
  slide("help", narrow() || !!was.help);
}
update({ quiet: true });

const script = document.createElement("script");
script.src = BABYLON_URL;
script.onload = async () => {
  await document.fonts.ready; // the letters on the board are drawn once
  bench = createBench(canvas, window.BABYLON);
  bench.onTick(live);
  canvas.addEventListener("pointerdown", pointerDown);
  window.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", () => { down = null; bench.hold(false); bench.preview(null); $("parts").classList.remove("is-home"); });
  $("loading").hidden = true;
  update({ quiet: true });
  fitStage();
  await paintTray();
};
script.onerror = () => { $("loading").textContent = "The 3D bench could not load. Check your connection and reload."; };
document.head.appendChild(script);
