/* Lever Lab: two school set-ups for the principle of moments.

   Hanging pivot: a metre rule stood on its edge hangs in a clamp from a pin on a
   retort stand. Its weight is below the pin, so it swings back to level when the
   moments are equal, and a pointer shows the tilt.

   Knife edge: a metre rule lies flat on a steel knife edge on a block; with equal
   moments it rests level, with unequal ones it tips down onto a wooden rest.

   The child hangs everything themselves: a thread loop over the rule, a plate on
   the thread, masses on the plate. The spring balance pulls the rule up. */
import { UI } from "/utils/components/ui-icons.js";
import { createStage } from "../../shared/stage.js";
import { $, say, face, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { createBits, SPRING } from "../../shared/bits.js";
import { solve, kind, END, BEAM, CHALLENGES } from "./levers.js";

const KEY = "lever-lab";
const GAP = 1.4; // between two marks
const LONG = END * 2 * GAP + 1.4;
const PIN = 10, DROP = 1.4; // hanging: the pin's height, and the rule's middle line below it
const EDGE = 7.4; // knife edge: its height
const THREAD = 1.0, STRINGS = 3.0; // the thread below its knot, the plate's strings below their ring
const PLATE = 2.4, MASS = 1.2, DISC = 0.16; // the plate and a mass across; a mass's thickness a kilogram
const HOLDS = 1.6; // how high masses can be piled on a plate
const STOP = 0.2; // radians it can tip
const G = 98; // gravity, in scene units (a unit is 10 cm) a second, a second

/* the shape of each set-up, measured from its pivot */
const SETUPS = {
  hang: { tall: 0.9, deep: 0.3, mid: -DROP, rub: 0.01, at: PIN },
  knife: { tall: 0.18, deep: 1.0, mid: 0.09, rub: 0.03, at: EDGE },
};
const S = () => SETUPS[state.mode];
const top = () => S().mid + S().tall / 2;
const bottom = () => S().mid - S().tall / 2;
const knot = () => bottom() - 0.25;
const EYE = 0.42; // the hook's eye, above the top of the rule

/* ── the state ───────────────────────────────────────────────── */
const fresh = (mode = "hang") => ({ mode, pivot: 0, rider: null, balance: false, loops: [], plates: [], masses: [] });
let state = fresh(), nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved?.state?.loops) ({ state, nextId } = saved);
  else if (saved?.state) {
    // an older bench: masses stood straight on marks; give each mark a thread and a plate
    const old = saved.state;
    state = { mode: "hang", pivot: old.pivot || 0, scale: old.scale ?? null, loops: [], plates: [], masses: [] };
    nextId = (saved.nextId || 1) + 100;
    for (const mark of new Set((old.weights || []).map((w) => w.at))) {
      const loop = { id: `l${nextId++}`, at: mark }, plate = { id: `p${nextId++}`, loop: loop.id };
      state.loops.push(loop);
      state.plates.push(plate);
      for (const w of old.weights.filter((o) => o.at === mark)) state.masses.push({ id: w.id, kg: w.kg, plate: plate.id });
    }
  }
  if (saved?.done) done = new Set(saved.done);
  if (state.rider === undefined) {
    // an older bench put the balance straight on a mark: give it a hook there
    state.rider = state.scale ?? null;
    state.balance = state.rider !== null;
  }
  delete state.scale;
} catch { state = fresh(); }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ state, nextId, done: [...done] })); } catch { /* not kept */ }
};

/* where a loop is now: where the finger is sliding it, or its mark */
const markOf = (loop) => (held?.loop === loop.id && !held.off && held.slide !== undefined ? held.slide : loop.at);
/* where the hook is now: where the finger is sliding it, or its mark */
const riderAt = () => (held?.rider && !held.off && held.slide !== undefined ? held.slide : state.rider);
/* where the balance pulls, if it hangs on the hook */
const scaleMark = () => (state.balance && state.rider !== null && !(held?.rider && held.off) && !(held?.scale && held.away) ? riderAt() : null);
const loopOf = (plate) => state.loops.find((l) => l.id === plate.loop);
const plateOn = (loop) => state.plates.find((p) => p.loop === loop.id);
const massesOn = (plate) => state.masses.filter((m) => m.plate === plate.id);
const loopAt = (mark) => state.loops.find((l) => l.at === mark);
const pile = (plate) => massesOn(plate).reduce((n, m) => n + m.kg * DISC, 0);

let stage = null, bits = null, res = null;
let drawn = null, beam = null, standNode = null, scale = null, riderNode = null;
const rigs = new Map(); // loop id → { node, plateNode, discs: Map, swing, speed, lastX, lastV }
const loopMeshes = new Map(); // loop id → its loop drawn on the rule
const adrift = new Set(); // nodes lifted off their parents while carried
let angle = 0, turn = 0; // the rule: radians (+ lifts the right end), and how fast it turns
let framed = null; // what the view was set for
let held = null; // what the finger is carrying: { loop | plate | mass | pivot | scale, to, node }

/* what is lifted off the rule while something is being carried */
function carried(mass) {
  if (!held) return false;
  if (held.mass) return mass.id === held.mass;
  const plate = state.plates.find((p) => p.id === mass.plate);
  if (held.plate) return plate?.id === held.plate;
  if (held.loop) return held.off && plate?.loop === held.loop;
  return false;
}
/* the masses that really hang from the rule: on a plate, on a thread, on a mark */
const hanging = () => state.masses.filter((m) => !carried(m)).map((m) => {
  const plate = state.plates.find((p) => p.id === m.plate), loop = plate && loopOf(plate);
  return loop ? { id: m.id, kg: m.kg, at: markOf(loop) } : null;
}).filter(Boolean);
const forSums = () => ({ weights: hanging(), pivot: state.pivot, scale: scaleMark() });

const xOf = (mark) => mark * GAP;
const figure = (n) => +n.toFixed(2);

/* ── the physics ─────────────────────────────────────────────── */
/* where a point of the rule is, given in the rule's own frame (from the pivot) */
const world = (bx, by, a = angle) => ({
  x: xOf(state.pivot) + bx * Math.cos(a) - by * Math.sin(a),
  y: S().at + bx * Math.sin(a) + by * Math.cos(a),
});
const along = (mark) => xOf(mark - state.pivot);

function loads() {
  const list = hanging().map((m) => ({ kg: m.kg, bx: along(m.at), by: knot() }));
  list.push({ kg: BEAM, bx: -xOf(state.pivot), by: S().mid, own: (LONG * LONG + S().tall * S().tall) / 12 });
  return list;
}

/* The balance always hangs on the hook by its own hook. While the finger pulls
   its ring up (pullTop, a height) the spring stretches and pulls the rule; let go
   and the spring springs back to its own length and pulls nothing: elasticity. */
let pullTop = null; // where the finger holds the ring, or null
let recoil = 0, recoilSpeed = 0; // the spring shortening again after it is let go
const pulling = () => pullTop !== null && held?.scale && !held.away;
const eyeAt = (m, a = angle) => world(along(m), top() + EYE, a);

/* where the balance's ring is, and how far its spring is stretched */
function hand() {
  const m = scaleMark();
  if (m === null) return null;
  const eye = eyeAt(m);
  const e = pulling() ? Math.max(0, pullTop - eye.y - SPRING.rest) : Math.max(0, recoil);
  return { x: eye.x, y: eye.y + SPRING.rest + e, e, eye };
}

function spring() {
  const h = hand();
  if (!h) return null;
  // only a spring that is being pulled pulls the rule
  const pull = pulling() ? h.e * SPRING.stiff : 0;
  return { hook: h.eye, stretch: h.e, pull, ux: 0, uy: 1, bx: along(scaleMark()) };
}

function moments(list) {
  // each weight turns the rule by its pull times how far it is, sideways, from the pivot
  let moment = -list.reduce((n, l) => n + l.kg * (l.bx * Math.cos(angle) - l.by * Math.sin(angle)), 0);
  const s = spring();
  let stiff = 0;
  if (s && s.pull > 0) {
    const rx = s.hook.x - xOf(state.pivot), ry = s.hook.y - S().at;
    moment += rx * s.pull * s.uy - ry * s.pull * s.ux;
    stiff = SPRING.stiff * s.bx * s.bx;
  }
  return { moment, stiff };
}

/* ── the table under the plates ──────────────────────────────
   A plate cannot go through the table. When one lands, the thread above it
   would go slack if the rule tipped any further, so the rule stops there: the
   table is a stop for the side that plate hangs on, as the wooden rest is. */
const BELOW = THREAD + STRINGS + 0.08; // from the knot to the underside of the plate
const plateLow = (bx, a) => S().at + bx * Math.sin(a) + knot() * Math.cos(a) - BELOW;
function plated() {
  return state.loops.filter((l) => plateOn(l) && !(held?.loop === l.id && held.off) && held?.plate !== plateOn(l).id);
}
/* how far the rule may tip each way before a plate meets the table */
function reach() {
  let lo = -STOP, hi = STOP;
  for (const loop of plated()) {
    const bx = along(markOf(loop));
    if (Math.abs(bx) < 1e-6) continue;
    const down = -Math.sign(bx) * STOP; // the way that lowers this side
    if (plateLow(bx, down) >= 0 || plateLow(bx, 0) <= 0) continue;
    let ok = 0, bad = down; // the plate is clear at `ok` and through the table at `bad`
    for (let k = 0; k < 30; k++) {
      const m = (ok + bad) / 2;
      if (plateLow(bx, m) >= 0) ok = m; else bad = m;
    }
    if (bx > 0) lo = Math.max(lo, ok); else hi = Math.min(hi, ok);
  }
  return { lo, hi };
}
/* is this loop's plate sitting on the table? */
const landed = (loop) => plated().includes(loop) && plateLow(along(markOf(loop)), angle) < 0.01;

function physics(dt) {
  const list = loads();
  const { lo, hi } = reach();
  const inertia = list.reduce((n, l) => n + l.kg * (l.bx * l.bx + l.by * l.by + (l.own || 0)), 0);
  const total = list.reduce((n, l) => n + l.kg, 0);
  // the pivot rubs: enough that the rule settles in a swing or two, as a real one does
  const low = Math.max(0.2, list.reduce((n, l) => n + l.kg * Math.abs(l.by), 0));
  const rub = Math.max(0.7, 2 * 0.6 * Math.sqrt(G * low / inertia));
  const grip = S().rub * total; // the moment the pivot can hold still against
  const steps = Math.ceil(dt / 0.002);
  for (let k = 0; k < steps; k++) {
    const h = dt / steps;
    const { moment, stiff } = moments(list);
    if (Math.abs(turn) < 0.004 && Math.abs(moment) < grip) { turn = 0; continue; }
    const ring = stiff ? 2 * 0.14 * Math.sqrt(G * stiff / inertia) : 0;
    turn += h * (G * moment / inertia - (rub + ring) * turn);
    angle += h * turn;
    if (angle < lo || angle > hi) {
      angle = Math.min(hi, Math.max(lo, angle));
      turn = Math.abs(turn) > 0.3 ? -turn * 0.3 : 0; // it knocks against its stop, or a plate lands
    }
  }
  const { moment } = moments(list);
  const stopped = (angle <= lo + 1e-6 && moment < 0) || (angle >= hi - 1e-6 && moment > 0);
  const resting = stopped || Math.abs(moment) < grip;
  return Math.abs(turn) > 0.001 || !resting;
}

/* the pull, read off the balance, if the rule were level */
const levelPull = () => (pulling() ? Math.max(0, pullTop - eyeAt(scaleMark(), 0).y - SPRING.rest) * SPRING.stiff : 0);
/* the balance is lifted to just the height that holds the rule level */
const atLevel = () => pulling() && res && res.need !== null && res.need >= 0 && Math.abs(levelPull() - res.need) < 1e-6;

/* ── the models ──────────────────────────────────────────────── */
const box = (w, h, d, at, material, meta, parent) => bits.put(
  stage.B.MeshBuilder.CreateBox("box", { width: w, height: h, depth: d }, stage.scene), at, material, meta, parent);
const rod = (d, h, at, material, meta, parent, lying) => {
  const m = bits.cyl(d, h, at, material, meta, parent, 18);
  if (lying === "x") m.rotation.z = Math.PI / 2;
  if (lying === "z") m.rotation.x = Math.PI / 2;
  return m;
};
const tube = (path, r, material, meta, parent) => {
  const m = stage.B.MeshBuilder.CreateTube("thread", { path, radius: r, tessellation: 8 }, stage.scene);
  return bits.put(m, stage.V(0, 0, 0), material, meta, parent);
};
const steel = () => stage.models.mat("#c9ced6", { metal: 0.9, rough: 0.28 });
const cotton = () => stage.models.mat("#f2eee3", { rough: 0.9 });
const cord = () => stage.models.mat("#b3261e", { rough: 0.75 }); // the hoop, red so it shows on the wood

/* the printed scale of a metre rule: a tick at every mark, a short one half way,
   and the distance from the pivot under each */
function ruleFace(width, height) {
  const { B } = stage;
  const w = 4096, h = Math.max(64, Math.round(4096 * height / width));
  const tex = new B.DynamicTexture("rule", { width: w, height: h }, stage.scene, true);
  const g = tex.getContext();
  g.fillStyle = "#efdca8";
  g.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k++) { // a little grain in the wood
    g.strokeStyle = `rgba(150,105,45,${0.05 + (k % 5) * 0.015})`;
    g.lineWidth = 1 + (k % 3);
    g.beginPath();
    const y = (k * 37) % h;
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y + 2);
    g.stroke();
  }
  const px = (x) => (x + LONG / 2) / LONG * w;
  g.textAlign = "center";
  const size = Math.round(Math.min(h * 0.34, 64));
  g.font = `700 ${size}px 'JetBrains Mono', monospace`;
  for (let m = -END; m <= END; m++) {
    const x = px(xOf(m));
    g.fillStyle = "#17161a";
    g.fillRect(x - 2, 0, 4, h * 0.38);
    if (m < END) g.fillRect(px(xOf(m + 0.5)) - 1.5, 0, 3, h * 0.2);
    g.fillStyle = m === state.pivot ? "#c62828" : "#17161a";
    g.fillText(String(Math.abs(m - state.pivot)), x, h * 0.38 + size * 1.05);
  }
  tex.update();
  const m = new B.StandardMaterial("ruleFace", stage.scene);
  m.diffuseTexture = tex;
  m.specularColor = new B.Color3(0.12, 0.12, 0.12);
  return m;
}

/* hanging pivot: a retort stand with a boss and an arm carrying the pin, and on the
   stand the tilt scale with a stop at each end */
function retortStand(node) {
  const { B, V, models } = stage;
  const meta = { pivot: true };
  const iron = models.mat("#2f3a35", { metal: 0.5, rough: 0.55 });
  box(4.6, 0.45, 3.2, V(0, 0.225, 1.3), iron, meta, node);
  box(4.2, 0.1, 2.8, V(0, 0.5, 1.3), iron, meta, node);
  rod(0.32, PIN + 3.4, V(0, (PIN + 3.4) / 2, 1.4), steel(), meta, node);
  box(0.7, 0.6, 0.7, V(0, PIN, 1.4), models.mat("#3a3d44", { metal: 0.7, rough: 0.4 }), meta, node);
  rod(0.22, 1.9, V(0, PIN, 0.5), steel(), meta, node, "z");
  const size = 512, tex = new B.DynamicTexture("tilt", { width: size, height: size }, stage.scene, true);
  tex.hasAlpha = true;
  const g = tex.getContext();
  g.clearRect(0, 0, size, size);
  const cx = size / 2, cy = size * 0.86, r = size * 0.8;
  g.fillStyle = "#fbf8ef";
  g.beginPath();
  g.moveTo(cx, cy);
  g.arc(cx, cy, r, -Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3);
  g.closePath();
  g.fill();
  g.strokeStyle = "#17161a";
  for (let d = -15; d <= 15; d += 5) {
    const a = -Math.PI / 2 + d * Math.PI / 180;
    g.lineWidth = d ? 3 : 6;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * (d ? 0.86 : 0.78), cy + Math.sin(a) * r * (d ? 0.86 : 0.78));
    g.lineTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98);
    g.stroke();
  }
  tex.update();
  const face = new B.StandardMaterial("tiltFace", stage.scene);
  face.diffuseTexture = tex;
  face.useAlphaFromDiffuseTexture = true;
  face.specularColor = new B.Color3(0, 0, 0);
  const plate = bits.put(B.MeshBuilder.CreatePlane("tilt", { width: 3.2, height: 3.2 }, stage.scene), V(0, PIN + 3.2 * 0.36, 1.05), face, null, node);
  plate.isPickable = false;
  for (const s of [-1, 1]) {
    rod(0.16, 0.3, V(Math.sin(s * STOP) * 2.35, PIN + Math.cos(s * STOP) * 2.35, 0.9), models.mat("#c62828", { rough: 0.5 }), null, node, "z");
  }
}

/* knife edge: a hardwood block with a steel wedge on top, its edge running front
   to back, and a cheek either side that stops the rule tipping too far */
function knifeStand(node) {
  const { B, V, models } = stage;
  const meta = { pivot: true };
  const wood = models.mat("#8a5a32", { rough: 0.6 });
  box(3.4, 0.4, 3.0, V(0, 0.2, 0), wood, meta, node);
  box(1.6, EDGE - 1.3, 1.6, V(0, 0.4 + (EDGE - 1.3) / 2, 0), wood, meta, node);
  const prism = B.MeshBuilder.CreateCylinder("knife", { diameter: 1.6, height: 1.8, tessellation: 3 }, stage.scene);
  prism.rotation.y = -Math.PI / 2;
  prism.bakeCurrentTransformIntoVertices();
  prism.rotation.x = -Math.PI / 2;
  bits.put(prism, V(0, EDGE - 0.4, 0), models.mat("#9aa1aa", { metal: 0.9, rough: 0.25 }), meta, node);
  // two cheeks either side of the edge: the rule tips down onto one when its side wins
  for (const side of [-1, 1]) {
    const high = EDGE - Math.sin(STOP) - 0.03 - 0.4; // its top just under the tipped rule
    box(0.4, high, 1.6, V(side * 1.0, 0.4 + high / 2, 0), wood, meta, node);
  }
}

/* the rule; on the hanging pivot also its clamp, pin and pointer */
function rule(parent) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("rule", stage.scene);
  node.parent = parent;
  node.position.set(xOf(state.pivot), S().at, 0);
  const { tall, deep, mid } = S();
  const meta = { beam: true };
  box(LONG, tall, deep, V(-xOf(state.pivot), mid, 0), models.mat("#e3c98f", { rough: 0.6 }), meta, node);
  if (state.mode === "hang") {
    bits.put(B.MeshBuilder.CreatePlane("ruleFace", { width: LONG, height: tall }, stage.scene),
      V(-xOf(state.pivot), mid, -deep / 2 - 0.002), ruleFace(LONG, tall), meta, node);
    const plate = models.mat("#8d939b", { metal: 0.85, rough: 0.35 });
    for (const z of [-deep / 2 - 0.06, deep / 2 + 0.06]) box(0.7, DROP + tall / 2 + 0.45, 0.08, V(0, -(DROP + tall / 2) / 2 + 0.1, z), plate, { pivot: true }, node);
    box(0.7, 0.1, deep + 0.28, V(0, bottom() - 0.05, 0), plate, { pivot: true }, node);
    rod(0.3, 0.25, V(0, mid + 0.1, -deep / 2 - 0.2), models.mat("#e0b550", { metal: 0.9, rough: 0.3 }), { pivot: true }, node, "z");
    rod(0.18, 1.2, V(0, 0, 0.3), steel(), null, node, "z");
    box(0.06, 2.3, 0.04, V(0, 1.15, 0.92), models.mat("#17161a"), null, node);
    box(0.16, 0.16, 0.05, V(0, 2.3, 0.92), models.mat("#c62828"), null, node);
  } else {
    // lying flat, its scale printed on the top face
    const faceUp = bits.put(B.MeshBuilder.CreatePlane("ruleFace", { width: LONG, height: deep }, stage.scene),
      V(-xOf(state.pivot), top() + 0.003, 0), ruleFace(LONG, deep), meta, node);
    faceUp.rotation.x = Math.PI / 2;
  }
  return node;
}

/* a thread looped over the rule, tied below it */
function loopOnRule(loop, parent) {
  const { V } = stage;
  const x = along(loop.at), { deep } = S();
  const t = top() + 0.03, b = bottom() - 0.03, z = deep / 2 + 0.03;
  const path = [V(x, knot(), 0), V(x, b, -z), V(x, t, -z), V(x, t, z), V(x, b, z), V(x, knot(), 0)];
  const hoop = tube(path, 0.06, cord(), { loop: loop.id }, parent);
  const tie = stage.B.MeshBuilder.CreateSphere("knot", { diameter: 0.2, segments: 8 }, stage.scene);
  bits.put(tie, V(x, knot(), 0), cord(), { loop: loop.id }, hoop);
  loopMeshes.set(loop.id, hoop);
}

/* a steel hook that clips over the rule and slides along it, an eye on top */
function riderModel(parent, meta) {
  const { B, V } = stage;
  const node = new B.TransformNode("rider", stage.scene);
  node.parent = parent;
  const { tall, deep, mid } = S();
  const metal = stage.models.mat("#aeb4bc", { metal: 0.9, rough: 0.3 });
  const wrap = Math.min(tall * 0.7, 0.5);
  for (const z of [-deep / 2 - 0.04, deep / 2 + 0.04]) box(0.34, wrap, 0.05, V(0, top() - wrap / 2 + 0.02, z), metal, meta, node);
  box(0.34, 0.06, deep + 0.13, V(0, top() + 0.03, 0), metal, meta, node);
  rod(0.12, 0.12, V(0, top() - wrap / 2, -deep / 2 - 0.1), stage.models.mat("#e0b550", { metal: 0.9, rough: 0.3 }), meta, node, "z"); // its thumb screw
  rod(0.07, EYE - 0.2, V(0, top() + 0.06 + (EYE - 0.2) / 2, 0), metal, meta, node);
  const eye = B.MeshBuilder.CreateTorus("eye", { diameter: 0.28, thickness: 0.06, tessellation: 20 }, stage.scene);
  bits.put(eye, V(0, top() + EYE - 0.08, 0), metal, meta, node).rotation.x = Math.PI / 2;
  return node;
}

/* ── slotted masses ──────────────────────────────────────────── */
const SLOT = 0.3; // the slot's width; it runs from the back edge to the middle
const N = 1024, BAND = 200; // the mass's picture: the top face in a 768 square, the edge along the bottom
/* silver (nickel plate), gold (polished brass) and black (blackened steel, where
   the engraving cuts through to bright steel) */
const FINISH = {
  1: { tone: [228, 231, 235], metal: 255, rough: 34, cut: "rgba(60,60,66,0.3)" },
  2: { tone: [236, 196, 112], metal: 255, rough: 34, cut: "rgba(60,45,25,0.28)" },
  5: { tone: [34, 34, 38], metal: 110, rough: 64, cut: "rgba(212,214,218,0.85)" },
};
const looks = new Map();

/* the turned metal of a mass, with its value engraved on the top and on the edge:
   a colour picture, a roughness picture, and a normal map cut from a height picture */
function massLook(kg) {
  if (looks.has(kg)) return looks.get(kg);
  const { B } = stage;
  const t = kg * DISC, r = MASS / 2;
  const arc = r * (Math.PI + 2 * Math.acos(SLOT / 2 / r));
  const sheet = () => Object.assign(document.createElement("canvas"), { width: N, height: N });
  const colour = sheet(), rough = sheet(), height = sheet();
  const gc = colour.getContext("2d"), gr = rough.getContext("2d"), gh = height.getContext("2d");
  const finish = FINISH[kg] || FINISH[1], [cr, cg, cb] = finish.tone;
  const shine = () => `rgb(255,${Math.round(finish.rough + rnd() * 30)},${finish.metal})`;
  gc.fillStyle = `rgb(${cr},${cg},${cb})`;
  gc.fillRect(0, 0, N, N);
  gr.fillStyle = `rgb(255,${finish.rough + 10},${finish.metal})`; // red: no shade, green: roughness, blue: how metal
  gr.fillRect(0, 0, N, N);
  gh.fillStyle = "#fff";
  gh.fillRect(0, 0, N, N);
  let seed = kg * 7919;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // the lathe leaves fine rings on the top face, and fine lines round the edge
  const C = 384;
  for (let k = 4; k < C; k += 3) {
    const lift = (rnd() - 0.5) * 18;
    gc.strokeStyle = `rgba(${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${Math.abs(lift) / 260})`;
    gc.lineWidth = 2;
    gc.beginPath(); gc.arc(C, C, k, 0, Math.PI * 2); gc.stroke();
    gr.strokeStyle = shine();
    gr.lineWidth = 2;
    gr.beginPath(); gr.arc(C, C, k, 0, Math.PI * 2); gr.stroke();
  }
  for (let y = N - BAND; y < N; y += 3) {
    const lift = (rnd() - 0.5) * 18;
    gc.fillStyle = `rgba(${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${lift > 0 ? 255 : 0},${Math.abs(lift) / 400})`;
    gc.fillRect(0, y, N, 2);
    gr.fillStyle = shine();
    gr.fillRect(0, y, N, 2);
  }
  // the value, stamped: cut into the height, darker and duller where it is cut
  const words = `${kg} kg`;
  const stamp = (x, y, size, squash) => {
    for (const [g, fill] of [[gh, "#000"], [gc, finish.cut], [gr, "rgb(120,90,255)"]]) {
      g.save();
      g.translate(x, y);
      g.scale(squash, 1);
      g.font = `800 ${size}px Arial, Helvetica, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = fill;
      g.fillText(words, 0, 0);
      g.restore();
    }
  };
  stamp(C, C + C * 0.5, 104, 1); // on the top, in front of the middle
  stamp(N / 2, N - BAND / 2, Math.min(0.6 * t, 0.2) * BAND / t, (N / arc) / (BAND / t)); // round the front of the edge, a stamp's height
  // soften the height so the cut has sloping walls, then turn it into a normal map
  const soft = sheet(), gs = soft.getContext("2d");
  gs.filter = "blur(2.5px)";
  gs.drawImage(height, 0, 0);
  const hd = gs.getImageData(0, 0, N, N).data;
  const normal = sheet(), gn = normal.getContext("2d"), out = gn.createImageData(N, N);
  const at = (x, y) => hd[(Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 9, dy = (at(x, y + 1) - at(x, y - 1)) * 9;
      const len = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
      out.data[i] = (-dx / len * 0.5 + 0.5) * 255;
      out.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
      out.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  gn.putImageData(out, 0, 0);
  const tex = (c, name) => {
    const d = new B.DynamicTexture(name, c, stage.scene, true);
    d.update();
    d.anisotropicFilteringLevel = 8;
    return d;
  };
  const m = new B.PBRMaterial(`mass${kg}`, stage.scene);
  m.albedoTexture = tex(colour, "massColour");
  m.metallic = 1;
  m.roughness = 1;
  m.metallicTexture = tex(rough, "massRough");
  m.useRoughnessFromMetallicTextureAlpha = false; // Babylon reads alpha unless told not to
  m.useRoughnessFromMetallicTextureGreen = true;
  m.useMetallnessFromMetallicTextureBlue = true;
  m.useAmbientOcclusionFromMetallicTextureRed = true;
  m.bumpTexture = tex(normal, "massNormal");
  m.environmentIntensity = 1.35; // polished metal shows the room in it
  m.backFaceCulling = false;
  looks.set(kg, m);
  return m;
}

/* the shape of a slotted mass: a disc with a slot from its back edge to its middle */
function massShape(t) {
  const { B } = stage;
  const R0 = MASS / 2, c = Math.min(0.035, t / 5), r = R0 - c; // r: the faces, inside the bevel
  const w = SLOT / 2, top = Math.acos(w / r), seg = 72;
  const pos = [], nor = [], uv = [], idx = [];
  const capUV = (x, z) => [(x / (2 * R0) + 0.5) * 0.75, 0.25 + (z / (2 * R0) + 0.5) * 0.75];
  const vert = (x, y, z, n, u) => { pos.push(x, y, z); nor.push(...n); uv.push(...u); return pos.length / 3 - 1; };
  const fan = (cx, cz, from, to) => {
    for (const y of [0, t]) {
      const n = [0, y ? 1 : -1, 0];
      const c = vert(cx, y, cz, n, capUV(cx, cz));
      let last = null;
      for (let k = 0; k <= seg / 4; k++) {
        const a = from + (to - from) * k / (seg / 4), x = r * Math.cos(a), z = r * Math.sin(a);
        const v = vert(x, y, z, n, capUV(x, z));
        if (last !== null) idx.push(c, last, v);
        last = v;
      }
    }
  };
  fan(0, 0, Math.PI, Math.PI * 2); // the front half
  fan(w, 0, 0, top); // beside the slot, on the right
  fan(-w, 0, Math.PI - top, Math.PI); // and on the left
  // round the edge, from one side of the slot to the other the long way: a small
  // bevel at the top and bottom, where turned metal catches the light
  const from = Math.PI - top, span = Math.PI + 2 * top, h = Math.SQRT1_2;
  const rows = [[r, 0, -1], [R0, c, -1], [R0, c, 0], [R0, t - c, 0], [R0, t - c, 1], [r, t, 1]];
  for (let k = 0; k <= seg; k++) {
    const a = from + span * k / seg, ca = Math.cos(a), sa = Math.sin(a), u = k / seg;
    const first = pos.length / 3;
    for (const [rad, y, tilt] of rows) {
      const n = tilt ? [ca * h, tilt * h, sa * h] : [ca, 0, sa];
      vert(rad * ca, y, rad * sa, n, [u, BAND / N * y / t]);
    }
    if (k) for (const j of [0, 2, 4]) {
      const p0 = first - 6 + j, p1 = first + j;
      idx.push(p0, p0 + 1, p1 + 1, p0, p1 + 1, p1);
    }
  }
  // the slot's three walls, in a plain patch of the picture
  const zt = Math.sqrt(r * r - w * w);
  const wall = (a, b, n) => {
    const p = [vert(a[0], 0, a[1], n, [0.8, 0.5]), vert(b[0], 0, b[1], n, [0.95, 0.5]), vert(b[0], t, b[1], n, [0.95, 0.6]), vert(a[0], t, a[1], n, [0.8, 0.6])];
    idx.push(p[0], p[1], p[2], p[0], p[2], p[3]);
  };
  wall([w, 0], [w, zt], [-1, 0, 0]);
  wall([-w, 0], [-w, zt], [1, 0, 0]);
  wall([-w, 0], [w, 0], [0, 0, 1]);
  const mesh = new B.Mesh("mass", stage.scene);
  Object.assign(new B.VertexData(), { positions: pos, normals: nor, uvs: uv, indices: idx }).applyToMesh(mesh);
  return mesh;
}

/* a slotted mass, its slot to the back and its value engraved where it can be read */
function slotted(kg, y, parent, meta) {
  const t = kg * DISC;
  const node = new stage.B.TransformNode("mass", stage.scene);
  node.parent = parent;
  node.position.y = y;
  bits.put(massShape(t - 0.004), stage.V(0, 0, 0), massLook(kg), meta, node);
  return { node, t };
}

/* a plate on three strings, as it hangs from its ring */
function plateModel(parent, meta) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("plate", stage.scene);
  node.parent = parent;
  const ring = B.MeshBuilder.CreateTorus("ring", { diameter: 0.3, thickness: 0.05, tessellation: 18 }, stage.scene);
  bits.put(ring, V(0, 0, 0), steel(), meta, node).rotation.x = Math.PI / 2;
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + Math.PI / 2;
    tube([V(0, -0.1, 0), V(Math.cos(a) * PLATE * 0.46, -STRINGS, Math.sin(a) * PLATE * 0.46)], 0.025, cotton(), meta, node);
  }
  const pan = models.mat("#b7bcc3", { metal: 0.9, rough: 0.3 });
  bits.cyl(PLATE, 0.08, V(0, -STRINGS - 0.04, 0), pan, meta, node, 40);
  const rim = B.MeshBuilder.CreateTorus("rim", { diameter: PLATE, thickness: 0.08, tessellation: 40 }, stage.scene);
  bits.put(rim, V(0, -STRINGS + 0.02, 0), pan, meta, node);
  return node;
}

/* what hangs from a loop: the thread down to its ring, the plate, the masses */
function rig(loop, parent) {
  const { B, V } = stage;
  const node = new B.TransformNode("rig", stage.scene);
  node.parent = parent;
  const meta = { loop: loop.id };
  tube([V(0, 0, 0), V(0, -THREAD, 0)], 0.04, cord(), meta, node);
  const discs = new Map();
  let plateNode = null;
  const plate = plateOn(loop);
  if (plate) {
    plateNode = plateModel(node, { plate: plate.id });
    plateNode.position.y = -THREAD;
    let y = -STRINGS;
    for (const m of massesOn(plate)) {
      const { node: disc, t } = slotted(m.kg, y, plateNode, { mass: m.id });
      discs.set(m.id, disc);
      y += t;
    }
  } else {
    const hook = B.MeshBuilder.CreateTorus("hook", { diameter: 0.3, thickness: 0.05, tessellation: 18 }, stage.scene);
    bits.put(hook, V(0, -THREAD, 0), steel(), meta, node).rotation.x = Math.PI / 2;
  }
  return { node, plateNode, discs, swing: 0, speed: 0, lastX: null, lastV: 0 };
}

function build() {
  const { B } = stage;
  rigs.forEach((r) => r.node.dispose(false, false));
  rigs.clear();
  adrift.forEach((n) => n.dispose(false, false)); // things carried off their thread
  adrift.clear();
  loopMeshes.clear();
  drawn?.dispose(false, false);
  scale?.dispose();
  scale = null;
  drawn = new B.TransformNode("lever", stage.scene);
  standNode = new B.TransformNode("stand", stage.scene);
  standNode.parent = drawn;
  standNode.position.x = xOf(state.pivot);
  if (state.mode === "hang") retortStand(standNode); else knifeStand(standNode);
  beam = rule(drawn);
  for (const loop of state.loops) {
    loopOnRule(loop, beam);
    rigs.set(loop.id, rig(loop, drawn));
  }
  riderNode = null;
  if (state.rider !== null) riderNode = riderModel(beam, { rider: true });
  if (state.balance && state.rider !== null) scale = bits.springBalance(drawn, { scale: true });
  stage.cast(drawn);
  // a thread is thin: give each one an unseen, fatter handle to take hold of
  for (const loop of state.loops) {
    const meta = { loop: loop.id }, { tall, deep, mid } = S();
    const grip = stage.B.MeshBuilder.CreateBox("grip", { width: 0.7, height: THREAD + 0.5, depth: 0.7 }, stage.scene);
    bits.put(grip, stage.V(0, -THREAD / 2 + 0.1, 0), null, meta, rigs.get(loop.id).node).isVisible = false;
    const ring = stage.B.MeshBuilder.CreateBox("grip", { width: 0.7, height: tall + 0.7, depth: deep + 0.5 }, stage.scene);
    bits.put(ring, stage.V(along(loop.at), mid - 0.1, 0), null, meta, loopMeshes.get(loop.id)).isVisible = false;
  }
  if (riderNode) {
    const grip = stage.B.MeshBuilder.CreateBox("grip", { width: 0.8, height: S().tall + EYE + 0.6, depth: S().deep + 0.6 }, stage.scene);
    bits.put(grip, stage.V(0, top() + EYE / 2 - S().tall / 2, 0), null, { rider: true }, riderNode).isVisible = false;
  }
  place(0);
}

/* move what moves; nothing is rebuilt */
function place(dt) {
  if (!beam) return;
  beam.rotation.z = angle;
  for (const [id, r] of rigs) {
    if (held?.loop === id && held.off) continue;
    const loop = state.loops.find((l) => l.id === id);
    const at = world(along(markOf(loop)), knot());
    const hoop = loopMeshes.get(id);
    if (hoop) hoop.position.x = along(markOf(loop)) - along(loop.at);
    // it swings a little on its thread as the rule moves above it
    if (dt > 0 && r.lastX !== null) {
      const v = (at.x - r.lastX) / dt, a = (v - r.lastV) / dt;
      r.lastV = v;
      const len = THREAD + STRINGS;
      r.speed += dt * (-(G / len) * Math.sin(r.swing) - 1.6 * r.speed - Math.max(-60, Math.min(60, a)) / len * Math.cos(r.swing));
      r.swing += dt * r.speed;
    }
    r.lastX = at.x;
    // a plate standing on the table does not swing
    if (loop && landed(loop)) r.swing = r.speed = 0;
    r.node.position.set(at.x, at.y, 0);
    r.node.rotation.z = r.swing;
  }
  if (riderNode && !(held?.rider && held.off)) riderNode.position.x = along(riderAt());
  if (dt > 0 && (recoil || recoilSpeed)) {
    for (let k = 0; k < 4; k++) {
      recoilSpeed += dt / 4 * (-900 * recoil - 14 * recoilSpeed);
      recoil += dt / 4 * recoilSpeed;
    }
    if (Math.abs(recoil) < 1e-3 && Math.abs(recoilSpeed) < 1e-2) recoil = recoilSpeed = 0;
  }
  if (scale) {
    const s = spring(), h = hand();
    if (h) scale.set(stage.V(h.x, h.y, 0), s ? s.stretch : 0, s ? s.pull : 0, -1);
    else if (held?.to) scale.set(stage.V(held.to.x, held.to.y + (held.rider ? SPRING.rest + EYE : 0.4), 0), 0, 0, -1); // carried with its hook, or away
  }
  // whatever is being carried follows the finger
  if (held?.node && held.to) {
    const n = held.node;
    if (n.parent) { n.setParent(null); adrift.add(n); }
    n.rotation.z *= 0.7;
    n.position.x += (held.to.x - n.position.x) * 0.35;
    n.position.y += (held.to.y - n.position.y) * 0.35;
    n.position.z += (0 - n.position.z) * 0.35;
  }
  if (held?.pivot && held.to) standNode.position.x += (held.to.x - standNode.position.x) * 0.35;
}

const swaying = () => !!(recoil || recoilSpeed) || [...rigs.values()].some((r) => Math.abs(r.swing) > 2e-4 || Math.abs(r.speed) > 2e-3);

/* ── what the bench says ─────────────────────────────────────── */
let letGo = false; // the balance was just let go after a pull
function tell() {
  const sums = forSums();
  res = solve(sums);
  const hooked = sums.scale !== null;
  if (hooked) {
    // what the balance does is up to the hand: it holds the rule level only when lifted just enough
    const level = atLevel();
    res.holds = level;
    res.pull = level ? res.need : 0;
    if (!level) res.tilt = Math.sign(res.right - res.left);
  }
  for (const c of CHALLENGES) if (c.met(sums, res)) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  const own = state.pivot ? ` The rule's own ${BEAM} kg pulls down at its middle, ${Math.abs(state.pivot)} marks from the pivot.` : "";
  const sum = `Moments: left ${figure(res.left)}, right ${figure(res.right)} (kg × marks from the pivot).${own}`;
  const bare = state.plates.find((p) => !massesOn(p).length);
  const loose = state.loops.find((l) => !plateOn(l));
  const away = hooked ? Math.abs(sums.scale - state.pivot) : 0;
  if (!state.loops.length && state.rider === null && !state.pivot) {
    say("Drag a thread loop onto the rule, hang a plate on the thread, then put masses on the plate. To pull the rule up, slide a hook onto it and hang the spring balance on the hook.");
  } else if (state.rider !== null && !state.balance) {
    say("Now hang the spring balance on the hook: drag it from the parts onto the rule. Slide the hook along the rule to move it.");
  } else if (hooked && res.need === null) {
    say("The hook is right over the pivot, so pulling there turns nothing. Slide the hook along the rule, away from the pivot.", "warn");
  } else if (hooked && res.need < 0) {
    say(`${sum} Pulling up here would only lift the side that is already up. Slide the hook to the other side of the pivot.`, "warn");
  } else if (hooked && res.holds) {
    const k = kind(sums), load = sums.weights.reduce((n, w) => n + w.kg, 0);
    say(`Level. The balance reads ${figure(res.need)} kg, ${away} marks from the pivot: ${figure(res.need)} × ${away} = ${figure(res.need * away)}, the same turning the masses${state.pivot ? " and the rule" : ""} give the other way.${load ? ` It holds up ${load} kg.` : ""}${k ? ` This is a class ${k} lever.` : ""}`, "good");
  } else if (hooked && !pulling()) {
    say(letGo
      ? "You let go, so the spring sprang back to its own length and pulls nothing: that is elasticity. Pull the balance up again and read it while the rule is level."
      : "Pull the spring balance: drag it up and keep holding. The spring stretches as it pulls; when the rule is level, read the balance.");
    letGo = false;
  } else if (hooked) {
    say(levelPull() < res.need
      ? "Pull the spring balance: drag it up, a little at a time, until the rule is level. Then read the balance."
      : "You are pulling too hard: the rule tips the other way. Let the balance down a little.");
  } else if (!sums.weights.length) {
    say(loose ? "Now drag a plate onto the thread to hang it." : bare ? "Now put masses on the plate." : sum);
  } else if (!res.tilt) say(`${sum} They are equal, so the rule ${state.mode === "hang" ? "settles" : "rests"} level.`, "good");
  else {
    const { lo, hi } = reach(); // the right goes down as the angle goes negative
    const down = res.tilt > 0 ? lo > -STOP + 1e-6 : hi < STOP - 1e-6;
    say(`${sum} The ${res.tilt > 0 ? "right" : "left"} side's moment is bigger, so that side goes down${down ? " until its plate lands on the table" : ""}.`);
  }
}

function update() {
  tell();
  build();
  const view = `${state.mode}|${state.balance}`;
  if (view !== framed) { framed = view; stage.frame(); }
  stage.wake();
  keep();
}

/* ── the finger ──────────────────────────────────────────────── */
const onWall = (e) => e && stage.onPlane(e, stage.V(0, 0, 1), stage.V(0, 0, 0));
function markAt(e) {
  const p = onWall(e);
  if (!p) return null;
  const mark = Math.round(p.x / GAP);
  return Math.abs(mark) <= END ? mark : null;
}

/* where a part let go over `mark` goes; returns why not, if it cannot */
function put(type, mark, item) {
  if (mark === null) return "Let go of it over the rule.";
  if (type === "loop") {
    const there = loopAt(mark);
    if (there && there.id !== item?.id) return "There is already a thread on that mark.";
    if (item) item.at = mark; else state.loops.push({ id: `l${nextId++}`, at: mark });
  } else if (type === "pan") {
    const loop = loopAt(mark);
    if (!loop) return "Hang a thread loop on that mark first, then hang the plate on it.";
    const there = plateOn(loop);
    if (there && there.id !== item?.id) return "That thread already has a plate.";
    if (item) item.loop = loop.id; else state.plates.push({ id: `p${nextId++}`, loop: loop.id });
  } else if (type === "rider") {
    state.rider = mark;
  } else if (type === "scale") {
    if (state.rider === null) return "Slide a hook onto the rule first, then hang the spring balance on the hook.";
    state.balance = true;
  } else {
    const loop = loopAt(mark), plate = loop && plateOn(loop);
    if (!plate) return loop ? "Hang a plate on that thread first: the masses go on the plate." : "Masses go on a plate: hang a thread loop and a plate there first.";
    const kg = item ? item.kg : +type;
    if (pile(plate) - (item?.plate === plate.id ? kg * DISC : 0) + kg * DISC > HOLDS + 1e-9) return "That plate is full. Use another one.";
    if (item) {
      state.masses = state.masses.filter((m) => m !== item);
      item.plate = plate.id;
      state.masses.push(item); // on top of the pile
    } else state.masses.push({ id: `m${nextId++}`, kg, plate: plate.id });
  }
  return null;
}

/* the free mark nearest a sliding thread */
function nearestFree(id, f) {
  let best = null;
  for (let m = -END; m <= END; m++) {
    if (state.loops.some((l) => l.id !== id && l.at === m)) continue;
    if (best === null || Math.abs(m - f) < Math.abs(best - f)) best = m;
  }
  return best;
}

function remove(thing) {
  if (thing.loop) {
    const plate = state.plates.find((p) => p.loop === thing.loop);
    state.loops = state.loops.filter((l) => l.id !== thing.loop);
    if (plate) {
      state.plates = state.plates.filter((p) => p !== plate);
      state.masses = state.masses.filter((m) => m.plate !== plate.id);
    }
  } else if (thing.plate) {
    state.plates = state.plates.filter((p) => p.id !== thing.plate);
    state.masses = state.masses.filter((m) => m.plate !== thing.plate);
  } else if (thing.mass) state.masses = state.masses.filter((m) => m.id !== thing.mass);
  else if (thing.scale) state.balance = false;
  else if (thing.rider) { state.rider = null; state.balance = false; }
}

const hooks = {
  over() { return false; },
  drop(type, e) {
    const why = put(type, markAt(e));
    if (why) { say(why, "warn"); return; }
    update();
  },
  tap(type) {
    say({
      loop: "Drag the thread loop onto a mark on the rule. Slide it along the rule to move it; pull it off over an end.",
      pan: "Drag the plate onto a thread hanging from the rule.",
      rider: "Drag the hook onto the rule. It slides along the rule; the spring balance hangs on it.",
      scale: "Hang the spring balance on the hook, then drag the balance up to pull the rule. Read it when the rule is level.",
    }[type] || "Drag the mass onto a plate hanging from the rule.");
  },
  grab(e) {
    const m = stage.under(e);
    if (!m) return null;
    if (m.scale || m.pivot || m.loop || m.plate || m.rider) return { ...m, to: null };
    if (m.mass) {
      // a plate gives up its top mass, the last one put on
      const mass = state.masses.find((o) => o.id === m.mass);
      const plate = state.plates.find((p) => p.id === mass.plate);
      return { mass: massesOn(plate).at(-1).id, to: null };
    }
    return null;
  },
  drag(thing, e, home) {
    const p = onWall(e);
    if (!p) return;
    if (thing.scale) {
      // drag the balance up and down to pull; over the parts it comes off
      thing.away = home;
      held = thing;
      if (home) {
        thing.to = stage.V(p.x, p.y, 0);
      } else {
        // geared down, so the reading can be set finely
        if (thing.y0 === undefined) { thing.y0 = p.y; thing.top0 = hand()?.y ?? p.y; recoil = 0; recoilSpeed = 0; }
        const slack = eyeAt(scaleMark(), 0).y + SPRING.rest;
        let ring = Math.min(slack + SPRING.most, thing.top0 + (p.y - thing.y0) * 0.4);
        if (res?.need > 0 && Math.abs((ring - slack) * SPRING.stiff - res.need) < 0.5) ring = slack + res.need / SPRING.stiff; // it settles at level
        pullTop = ring;
        tell();
      }
      stage.wake();
      return;
    }
    if (thing.rider && !thing.off) {
      const f = p.x / GAP;
      if (Math.abs(f) <= END + 0.8) {
        // the hook slides along the rule, and the balance with it; it comes off over an end
        thing.slide = Math.max(-END, Math.min(END, f));
        held = thing;
        stage.wake();
        return;
      }
      thing.off = true;
      thing.node = riderNode;
    }
    if (thing.loop && !thing.off) {
      const f = p.x / GAP;
      if (Math.abs(f) <= END + 0.8) {
        // a thread slides along the rule; it only comes off over an end
        thing.slide = Math.max(-END, Math.min(END, f));
        held = thing;
        stage.wake();
        return;
      }
      thing.off = true;
    }
    if (!thing.node && !thing.pivot && !thing.scale) {
      if (thing.loop) {
        thing.node = rigs.get(thing.loop)?.node;
        loopMeshes.get(thing.loop)?.setEnabled(false);
      } else if (thing.plate) {
        const plate = state.plates.find((pl) => pl.id === thing.plate);
        thing.node = rigs.get(plate.loop)?.plateNode;
      } else if (thing.mass) {
        thing.node = [...rigs.values()].find((r) => r.discs.has(thing.mass))?.discs.get(thing.mass);
      }
    }
    held = thing; // the rule feels it lifted off straight away
    const lift = thing.rider ? 0.2 : thing.loop || thing.plate ? 0.4 : 0.2;
    thing.to = stage.V(p.x, thing.pivot ? 0 : p.y + lift, 0);
    stage.wake();
  },
  release(thing, e, { moved, home }) {
    held = null;
    if (!moved) return;
    if (thing.pivot) {
      const mark = markAt(e);
      if (mark !== null) state.pivot = Math.max(-END + 1, Math.min(END - 1, mark));
      return update();
    }
    if (thing.scale) {
      // let go: the stretched spring springs back to its own length
      recoil = pullTop !== null && state.rider !== null ? Math.max(0, pullTop - eyeAt(state.rider).y - SPRING.rest) : 0;
      recoilSpeed = 0;
      letGo = recoil > 0.05;
      pullTop = null;
      if (home) remove(thing);
      return update();
    }
    if (thing.rider && !thing.off) {
      state.rider = Math.max(-END, Math.min(END, Math.round(thing.slide ?? state.rider)));
      return update();
    }
    if (thing.rider) {
      const mark = markAt(e);
      if (home) remove(thing); else if (mark !== null) state.rider = mark;
      return update();
    }
    if (thing.loop && !thing.off) {
      // let go of a sliding thread: it settles on the nearest free mark
      state.loops.find((l) => l.id === thing.loop).at = nearestFree(thing.loop, thing.slide ?? 0);
      return update();
    }
    if (home) { remove(thing); return update(); }
    const type = thing.loop ? "loop" : thing.plate ? "pan" : thing.mass ? "mass" : "scale";
    const item = thing.loop ? state.loops.find((l) => l.id === thing.loop)
      : thing.plate ? state.plates.find((pl) => pl.id === thing.plate)
        : thing.mass ? state.masses.find((m) => m.id === thing.mass) : null;
    const why = put(type, markAt(e), item);
    update();
    if (why) say(why, "warn");
  },
};

/* ── the page ────────────────────────────────────────────────── */
function setMode(mode) {
  state.mode = mode;
  angle = 0;
  turn = 0;
  face("mode", UI.swap, mode === "hang" ? "Switch to the knife edge" : "Switch to the hanging pivot");
}
$("mode").addEventListener("click", () => { setMode(state.mode === "hang" ? "knife" : "hang"); update(); });
$("clear").addEventListener("click", () => {
  if ((state.loops.length || state.rider !== null) && !confirm("Take everything off the rule?")) return;
  state = fresh(state.mode);
  update();
});
setMode(state.mode);
drawChallenges(CHALLENGES, done);

const canvas = $("bench");
const ready = await startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    // turn, zoom and slide it like the circuit bench; the view key brings it home
    view: () => {
      const balance = state.balance ? 2.6 : 0;
      return state.mode === "hang"
        ? { target: [0, 6.6 + balance, 0], alpha: -Math.PI / 2, beta: 1.36, across: END * GAP + 0.3, deep: 6.6 + balance }
        : { target: [0, 4.4 + balance, 0], alpha: -Math.PI / 2, beta: 1.05, across: END * GAP + 0.3, deep: 5.2 + balance };
    },
  });
  bits = createBits(stage);
  stage.onTick((dt) => {
    const swinging = physics(dt);
    place(dt);
    return swinging || swaying() || !!held;
  });
  return stage;
});
if (ready) {
  mountCarry(canvas, stage, hooks);
  update();
  // let it settle before it is first seen
  for (let k = 0; k < 600; k++) physics(1 / 60);
  rigs.forEach((r) => { r.lastX = null; });
  place(0);
  const { V } = stage;
  await paintTray(stage, (type) => ({
    loop: { up: -0.3, beta: 1.2, radius: 2.6, build: (node) => tube([V(-0.3, 0.4, 0), V(0, 0.65, 0), V(0.3, 0.4, 0), V(0, -0.2, 0), V(-0.3, 0.4, 0), V(0, -0.2, 0), V(0, -1.2, 0)], 0.05, cotton(), null, node) },
    pan: { up: -1.7, beta: 1.15, radius: 5.2, build: (node) => plateModel(node, null) },
    rider: { up: 0.1, beta: 1.2, radius: 2.4, build: (node) => riderModel(node, null) },
    scale: { up: -2.7, beta: 1.45, radius: 6.2, build: (node) => bits.springBalance(node, null).set(V(0, 0, 0), 0, 0, -1) },
  }[type] || { up: +type * DISC / 2, beta: 1.0, radius: 2.0, build: (node) => slotted(+type, 0, node, null) }));
}
