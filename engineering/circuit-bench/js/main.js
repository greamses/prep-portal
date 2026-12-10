/* The page: the tray of parts, placing and moving them, Simulate, and what
   the bench says back. */
import { mountTooltips } from "/utils/components/tooltip.js";
import { heroPaint } from "/utils/components/nav-icons.js";
import { simulate, explain, CHALLENGES } from "./circuit.js";
import { createBench, shift, offset } from "./bench.js";

const BABYLON_URL = "https://cdn.jsdelivr.net/npm/babylonjs@7/babylon.js";
const KEY = "circuit-bench";
const SPAN = { resistor: 4, led: 1, switch: 2, wire: 5 };
const TOOLS = {
  move: "Drag a part to move it. Tap a switch to press it. Drag the empty bench to turn it.",
  wire: "Tap where the wire starts, then where it ends.",
  resistor: "Tap two holes for its two legs.",
  led: "Tap a hole for the + leg, then one for the − leg.",
  switch: "Tap two holes in different columns.",
  remove: "Tap a part to take it away.",
};

const $ = (id) => document.getElementById(id);
const canvas = $("bench");
const tray = $("tray");

let parts = [], burnt = new Set(), done = new Set();
let tool = "wire", first = null, running = false, nextId = 1;
let bench = null;

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) {
    parts = saved.parts;
    burnt = new Set(saved.burnt);
    done = new Set(saved.done);
    nextId = saved.nextId;
  }
} catch { /* a fresh bench */ }

const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ parts, burnt: [...burnt], done: [...done], nextId }));
  } catch { /* storage full or off */ }
};

const say = (text, tone = "info") => {
  $("message").textContent = text;
  $("message").dataset.tone = tone;
};

/* a board hole takes one leg; a battery post takes any number of wires */
const taken = (hole, except) => !hole.startsWith("bat")
  && parts.some((p) => p.id !== except && (p.a === hole || p.b === hole));

function update({ quiet = false } = {}) {
  const leds = new Map();
  let res = null;
  if (running) {
    res = simulate(parts, burnt);
    res.burntNow.forEach((id) => burnt.add(id));
    for (const [id, s] of res.leds) {
      const brightness = s.current > 0.0005 ? Math.min(1, 0.2 + 0.8 * Math.sqrt(s.current / 0.021)) : 0;
      leds.set(id, { brightness, burnt: burnt.has(id) });
    }
    for (const c of CHALLENGES) if (!res.short && c.met(parts, res, burnt)) done.add(c.id);
    const note = explain(parts, res, burnt);
    say(note.text, note.tone);
  } else {
    for (const id of burnt) leds.set(id, { brightness: 0, burnt: true });
    if (!quiet) say(TOOLS[tool]);
  }
  for (const c of CHALLENGES) {
    const li = document.querySelector(`[data-challenge="${c.id}"]`);
    li.classList.toggle("is-done", done.has(c.id));
  }
  bench?.show(parts, { leds });
  keep();
}

function pick(name) {
  tool = name;
  first = null;
  bench?.mark(null);
  tray.querySelectorAll("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tool === name)));
  $("ohms-row").hidden = name !== "resistor";
  say(TOOLS[name]);
}

function place(type, a, b) {
  if (!a || !b || a === b) return say("A part needs two different holes.", "warn");
  if (taken(a) || taken(b)) return say("There is already a leg in that hole. Use another one in the same column: they are joined.", "warn");
  if (type !== "wire" && (a.startsWith("bat") || b.startsWith("bat"))) return say("Only wires go to the battery. Run a wire from it to the board first.", "warn");
  const part = { id: `p${nextId++}`, type, a, b };
  if (type === "resistor") part.ohms = +document.querySelector("[name=ohms]:checked").value;
  if (type === "switch") part.on = false;
  parts.push(part);
  update();
}

function remove(id) {
  parts = parts.filter((p) => p.id !== id);
  burnt.delete(id);
  update();
}

/* ── the finger on the bench ─────────────────────────────────── */
let down = null;

function pointerDown(e) {
  if (!bench || e.button > 0) return;
  const hit = bench.at(e.clientX, e.clientY);
  down = { x: e.clientX, y: e.clientY, hit, moved: false };
  if (tool === "move" && hit.part) bench.hold(true); // do not turn the bench while carrying
}

function pointerMove(e) {
  if (!down) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
  if (down.moved && tool === "move" && down.hit.part) bench.mark(bench.at(e.clientX, e.clientY).hole);
}

function pointerUp(e) {
  if (!down) return;
  const { hit, moved } = down;
  down = null;
  if (tool === "move" && hit.part) {
    bench.hold(false);
    bench.mark(null);
    const part = parts.find((p) => p.id === hit.part);
    if (!moved) {
      if (part.type === "switch") { part.on = !part.on; update(); }
      return;
    }
    drag(part, hit.hole, bench.at(e.clientX, e.clientY).hole);
    return;
  }
  if (moved) return; // they were turning the bench
  if (tool === "remove") {
    if (hit.part) remove(hit.part);
    return;
  }
  if (tool === "move" || !hit.hole) return;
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

/* carry a part by whole holes; an end on the battery stays there */
function drag(part, from, to) {
  const step = from && to && offset(from, to);
  if (!step) return;
  const ends = ["a", "b"].map((k) => (part[k].startsWith("bat") ? part[k] : shift(part[k], ...step)));
  if (ends.some((h) => !h || taken(h, part.id))) return say("It will not fit there.", "warn");
  [part.a, part.b] = ends;
  update();
}

/* a part dragged straight off the tray onto the board */
let fromTray = null;
tray.addEventListener("pointerdown", (e) => {
  const b = e.target.closest("[data-tool]");
  if (!b) return;
  pick(b.dataset.tool);
  if (SPAN[tool]) fromTray = { x: e.clientX, y: e.clientY };
});
tray.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tool]");
  if (b && b.dataset.tool !== tool) pick(b.dataset.tool); // keyboard
});
document.addEventListener("pointerup", (e) => {
  const start = fromTray;
  fromTray = null;
  if (!start || !bench || Math.hypot(e.clientX - start.x, e.clientY - start.y) < 20) return;
  const over = document.elementFromPoint(e.clientX, e.clientY);
  if (over !== canvas) return;
  const { hole } = bench.at(e.clientX, e.clientY);
  if (hole) place(tool, hole, shift(hole, SPAN[tool]));
});
/* a finger that began on the tray keeps its events there: let them go */
tray.addEventListener("gotpointercapture", (e) => e.target.releasePointerCapture(e.pointerId));

$("run").addEventListener("click", () => {
  running = !running;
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
$("ohms-row").addEventListener("change", () => say(TOOLS.resistor));

$("paint").innerHTML = heroPaint();
$("challenges").innerHTML = CHALLENGES.map((c) => `<li data-challenge="${c.id}">${c.title}</li>`).join("");
mountTooltips();
pick(parts.length ? "move" : "wire");
update({ quiet: true });

const script = document.createElement("script");
script.src = BABYLON_URL;
script.onload = async () => {
  await document.fonts.ready; // the letters on the board are drawn once
  bench = createBench(canvas, window.BABYLON);
  canvas.addEventListener("pointerdown", pointerDown);
  window.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", () => { down = null; bench.hold(false); bench.mark(null); });
  $("loading").hidden = true;
  update({ quiet: true });
};
script.onerror = () => { $("loading").textContent = "The 3D bench could not load. Check your connection and reload."; };
document.head.appendChild(script);
