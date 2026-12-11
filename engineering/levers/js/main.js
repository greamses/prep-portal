/* Lever Lab: weights, a movable pivot and a spring balance on one long beam.
   The beam really swings: it has weight and inertia, it turns under the moments
   on it, bumps to rest on the table, and the spring stretches to hold it. */
import { createStage } from "../../shared/stage.js";
import { $, say, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { createBits, SIZE, SPRING, stackOf } from "../../shared/bits.js";
import { solve, kind, END, BEAM, CHALLENGES } from "./levers.js";

const KEY = "lever-lab";
const GAP = 1.4; // between two marks
const HIGH = 4.2; // the beam's middle line, when level
const THICK = 0.7, LONG = END * 2 * GAP + 1.4;
const G = 98; // gravity, in scene units (a unit is 10 cm) a second, a second
const IDLE = "Drag weights onto the beam. Drag the grey pivot to move it. A spring balance pulls the beam up.";

let state = { weights: [], pivot: 0, scale: null }, nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) ({ state, nextId } = saved, done = new Set(saved.done));
} catch { /* a fresh beam */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ state, nextId, done: [...done] })); } catch { /* not kept */ }
};

let stage = null, bits = null, res = solve(state);
let drawn = null, beam = null, wedge = null, scale = null, arrow = null;
const masses = new Map(); // weight id → its node on the beam
let angle = 0, turn = 0; // the beam: radians (+ lifts the right end), and how fast it turns
let hand = null; // where the hand holds the balance
let held = null; // what the finger is carrying: { id | pivot | scale, to }

const xOf = (mark) => mark * GAP;
const figure = (n) => +n.toFixed(2);
const stackAt = (mark) => state.weights.filter((w) => w.at === mark && w.id !== held?.id).reduce((n, w) => n + stackOf(w.kg), 0);

/* ── the physics ─────────────────────────────────────────────── */
/* where a point on the beam, `along` it from the pivot and `up` from its middle line, is now */
const onBeam = (along, up, a = angle) => ({
  x: xOf(state.pivot) + Math.cos(a) * along - Math.sin(a) * up,
  y: HIGH + Math.sin(a) * along + Math.cos(a) * up,
});

/* the spring: how far it is stretched, its pull in kg, and which way */
function spring() {
  if (!hand || state.scale === null || held?.scale) return null;
  const along = xOf(state.scale) - xOf(state.pivot);
  const hook = onBeam(along, THICK / 2 + stackAt(state.scale));
  const dx = hand.x - hook.x, dy = hand.y - hook.y, len = Math.hypot(dx, dy);
  const stretch = len - SPRING.rest;
  return { hook, stretch, pull: Math.max(0, stretch) * SPRING.stiff, ux: dx / len, uy: dy / len, along };
}

/* the farthest the beam can tip before an end meets the table */
function limits() {
  const px = xOf(state.pivot), reach = HIGH - THICK / 2;
  return [-Math.asin(Math.min(1, reach / (LONG / 2 - px))), Math.asin(Math.min(1, reach / (LONG / 2 + px)))];
}

/* the masses on the beam, as distances from the pivot; the plank's own weight at its middle */
function loads() {
  return [...state.weights.filter((w) => w.id !== held?.id).map((w) => ({ kg: w.kg, d: xOf(w.at - state.pivot) })),
    { kg: BEAM, d: -xOf(state.pivot), own: LONG * LONG / 12 }];
}

function speedUp(list, inertia) {
  let moment = -Math.cos(angle) * list.reduce((n, l) => n + l.kg * l.d, 0);
  const s = spring();
  let stiff = 0;
  if (s && s.pull > 0) {
    const rx = s.hook.x - xOf(state.pivot), ry = s.hook.y - HIGH;
    moment += rx * s.pull * s.uy - ry * s.pull * s.ux;
    stiff = SPRING.stiff * s.along * s.along;
  }
  return { push: G * moment / inertia, stiff };
}

function physics(dt) {
  const list = loads();
  const inertia = list.reduce((n, l) => n + l.kg * (l.d * l.d + (l.own || 0)), 0);
  const [low, high] = limits();
  const steps = Math.ceil(dt / 0.002);
  for (let k = 0; k < steps; k++) {
    const h = dt / steps;
    const { push, stiff } = speedUp(list, inertia);
    // the pivot rubs a little, and a stretched spring rings down
    const ring = stiff ? 2 * 0.14 * Math.sqrt(G * stiff / inertia) : 0;
    turn += h * (push - (0.9 + ring) * turn);
    angle += h * turn;
    if (angle < low || angle > high) {
      angle = Math.max(low, Math.min(high, angle));
      turn = Math.abs(turn) > 0.4 ? -turn * 0.28 : 0; // a small bounce off the table
    }
  }
  const { push } = speedUp(list, inertia);
  const resting = (angle <= low + 1e-6 && push <= 0) || (angle >= high - 1e-6 && push >= 0) || Math.abs(push) < 0.02;
  return Math.abs(turn) > 0.002 || !resting;
}

/* the hand holds the balance where it keeps the beam level */
function holdLevel() {
  if (state.scale === null) { hand = null; return; }
  const along = xOf(state.scale) - xOf(state.pivot);
  const hook = onBeam(along, THICK / 2 + stackAt(state.scale), 0);
  const need = res.need !== null && res.need > 0 ? res.need : 0;
  hand = { x: hook.x, y: hook.y + SPRING.rest + need / SPRING.stiff };
}

/* ── the models ──────────────────────────────────────────────── */
function build() {
  const { B, V, models } = stage;
  const { put, writing, weight } = bits;
  masses.forEach((node) => node.dispose(false, false)); // a carried one has left the beam
  masses.clear();
  drawn?.dispose(false, false);
  scale?.dispose();
  scale = null;
  drawn = new B.TransformNode("lever", stage.scene);
  const px = xOf(state.pivot);

  // the pivot: a steel wedge on a block, its edge under the beam
  wedge = new B.TransformNode("pivot", stage.scene);
  wedge.parent = drawn;
  wedge.position.x = px;
  const steel = models.mat("#8d9299", { metal: 0.85, rough: 0.4 });
  const prism = B.MeshBuilder.CreateCylinder("wedge", { diameter: 4.2, height: 2.4, tessellation: 3 }, stage.scene);
  prism.rotation.y = -Math.PI / 2;
  prism.bakeCurrentTransformIntoVertices();
  put(prism, V(0, HIGH - THICK / 2 - 2.1, 0), steel, { pivot: true }, wedge).rotation.x = -Math.PI / 2;
  const foot = HIGH - THICK / 2 - 3.15;
  put(B.MeshBuilder.CreateBox("base", { width: 4.4, height: Math.max(0.1, foot), depth: 3 }, stage.scene), V(0, foot / 2, 0),
    models.mat("#3a3d44", { metal: 0.6, rough: 0.5 }), { pivot: true }, wedge);

  // the beam turns about the pivot's edge, so it hangs on a node there
  beam = new B.TransformNode("beam", stage.scene);
  beam.parent = drawn;
  beam.position.set(px, HIGH, 0);
  put(B.MeshBuilder.CreateBox("plank", { width: LONG, height: THICK, depth: 2.2 }, stage.scene), V(-px, 0, 0),
    models.mat("#c58b4e", { rough: 0.55 }), { beam: true }, beam);
  for (let m = -END; m <= END; m++) {
    const x = xOf(m) - px;
    put(B.MeshBuilder.CreateBox("tick", { width: 0.07, height: 0.02, depth: 2.2 }, stage.scene), V(x, THICK / 2 + 0.01, 0), models.mat("#4a2f14"), { beam: true }, beam);
    writing(String(Math.abs(m - state.pivot)), 0.9, 0.46, V(x, -0.02, -1.12), beam, "#f1ddb8", { beam: true });
  }
  const high = new Map();
  for (const w of state.weights) {
    const node = new B.TransformNode("mass", stage.scene);
    node.parent = beam;
    const up = high.get(w.at) || 0;
    node.position.set(xOf(w.at) - px, THICK / 2 + up, 0);
    high.set(w.at, up + weight(w.kg, V(0, 0, 0), node, { id: w.id }));
    masses.set(w.id, node);
  }
  if (state.scale !== null) scale = bits.springBalance(drawn, { scale: true });
  stage.cast(drawn);
  place();
}

/* move what moves; nothing is rebuilt */
function place() {
  if (!beam) return;
  beam.rotation.z = angle;
  if (scale) {
    const s = spring();
    if (held?.scale) {
      if (held.to) scale.set(held.to, 0, 0, -1);
    } else scale.set(stage.V(hand.x, hand.y, 0), s ? s.stretch : 0, s ? s.pull : 0, -1);
  }
  if (held?.id && held.to) {
    const node = masses.get(held.id);
    if (node.parent) node.setParent(null);
    node.rotation.z += (0 - node.rotation.z) * 0.3;
    node.position.x += (held.to.x - node.position.x) * 0.35;
    node.position.y += (held.to.y - node.position.y) * 0.35;
  }
  if (held?.pivot && held.to) wedge.position.x += (held.to.x - wedge.position.x) * 0.35;
}

/* ── what the bench says ─────────────────────────────────────── */
function update() {
  res = solve(state);
  holdLevel();
  for (const c of CHALLENGES) if (c.met(state, res)) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  const own = state.pivot ? ` The beam's own ${BEAM} kg pulls down at its middle, ${Math.abs(state.pivot)} marks from the pivot.` : "";
  const sum = `Turning the beam left ${figure(res.left)}, right ${figure(res.right)} (weight × distance).${own}`;
  if (!state.weights.length && state.pivot === 0 && state.scale === null) say(IDLE);
  else if (state.scale !== null && res.holds) {
    const load = state.weights.reduce((n, w) => n + w.kg, 0);
    const k = kind(state);
    say(`Level. The spring stretches until it pulls ${figure(res.pull)} kg, holding ${load} kg.${k ? ` This is a class ${k} lever.` : ""}${own}`, "good");
  } else if (state.scale !== null) say(`${sum} The balance can only pull up: put it where pulling would help.`, "warn");
  else if (!res.tilt) say(`${sum} Balanced!`, "good");
  else say(`${sum} The ${res.tilt > 0 ? "right" : "left"} side wins.`);
  build();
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

/* a see-through arrow over the mark a part would go to; made once, then moved */
function pointer(mark) {
  if (!arrow) {
    arrow = bits.put(stage.B.MeshBuilder.CreateCylinder("arrow", { diameterTop: 1.1, diameterBottom: 0, height: 1.4 }, stage.scene),
      stage.V(0, 0, 0), stage.models.mat("#2f9e6e", { glow: 0.6 }), null, null);
    arrow.isPickable = false;
  }
  arrow.setEnabled(mark !== null);
  if (mark !== null) arrow.position.set(xOf(mark), onBeam(xOf(mark) - xOf(state.pivot), 0).y + 3 + stackAt(mark), 0);
  stage.wake();
}

function add(type, mark) {
  if (mark === null) return;
  if (type === "scale") state.scale = mark;
  else state.weights.push({ id: `w${nextId++}`, kg: +type, at: mark });
  update();
}

const hooks = {
  over(type, e) { pointer(markAt(e)); return false; },
  drop(type, e) { add(type, markAt(e)); },
  tap(type) { say(type === "scale" ? "Drag the spring balance to a mark on the beam." : "Drag the weight onto a mark on the beam."); },
  grab(e) {
    const m = stage.under(e);
    if (!m || !(m.id || m.scale || m.pivot)) return null;
    return { ...m, to: null };
  },
  drag(thing, e, home) {
    const p = onWall(e);
    if (!p) return;
    held = thing; // the beam feels a weight lifted off it straight away
    pointer(home ? null : markAt(e));
    // carried a little above the finger, so that it can be seen
    thing.to = stage.V(p.x, thing.pivot ? 0 : p.y + (thing.scale ? SPRING.rest + 0.6 : 0.4), 0);
    stage.wake();
  },
  release(thing, e, { moved, home }) {
    pointer(null);
    held = null;
    if (!moved) return;
    const mark = markAt(e);
    if (thing.pivot) {
      if (mark !== null) state.pivot = Math.max(-END + 1, Math.min(END - 1, mark));
      angle = Math.max(limits()[0], Math.min(limits()[1], angle));
    } else if (thing.scale) {
      if (home) state.scale = null; else if (mark !== null) state.scale = mark;
    } else {
      const w = state.weights.find((o) => o.id === thing.id);
      if (home) state.weights = state.weights.filter((o) => o !== w); else if (mark !== null) w.at = mark;
    }
    update();
  },
};

/* ── the page ────────────────────────────────────────────────── */
$("clear").addEventListener("click", () => {
  if ((state.weights.length || state.scale !== null) && !confirm("Take everything off the beam?")) return;
  state = { weights: [], pivot: 0, scale: null };
  update();
});
drawChallenges(CHALLENGES, done);
say(IDLE);

const canvas = $("bench");
const ready = await startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    turn: false,
    view: () => ({ target: [0, 5.5, 0], alpha: -Math.PI / 2, beta: 1.32, across: END * GAP + 1.5, deep: 8.5 }),
  });
  bits = createBits(stage);
  stage.onTick((dt) => {
    const swinging = physics(dt);
    place();
    return swinging || !!held;
  });
  return stage;
});
if (ready) {
  // start where it would be lying
  res = solve(state);
  if (res.tilt && !(state.scale !== null && res.holds)) angle = res.tilt > 0 ? limits()[0] : limits()[1];
  mountCarry(canvas, stage, hooks);
  update();
  const { V } = stage;
  await paintTray(stage, (type) => (type === "scale"
    ? { up: -2.7, beta: 1.45, radius: 6.2, build: (node) => bits.springBalance(node, null).set(V(0, 0, 0), 0, 0, -1) }
    : { up: SIZE[type][1] / 2 + 0.2, beta: 1.2, radius: SIZE[type][1] * 0.9 + 1.7, build: (node) => bits.weight(+type, V(0, 0, 0), node, null) }));
}
