/* Lever Lab, set up as it is in a school lab: a metre rule hangs in a clamp from a
   pin on a retort stand, slotted masses sit on hangers that hang from loops on the
   rule, and a pointer on the stand shows how far it tips.

   The pin is above the rule, so the rule's weight and the hangers hang below the
   pivot: when the moments are equal it swings back to level and settles there,
   and when they are not it tips until the pointer meets a stop. */
import { createStage } from "../../shared/stage.js";
import { $, say, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { createBits, SPRING } from "../../shared/bits.js";
import { solve, kind, END, BEAM, CHALLENGES } from "./levers.js";

const KEY = "lever-lab";
const GAP = 1.4; // between two marks
const PIN = 10; // the pivot pin's height above the table
const DROP = 1.4; // the rule's middle line, below the pin
const TALL = 0.9, DEEP = 0.3, LONG = END * 2 * GAP + 1.4; // the rule, stood on its edge
const HOOK = DROP + TALL / 2 + 0.35; // a hanger's hook, below the pin
const STEM = 4.2; // how much a hanger's stem holds
const DISC = 0.26; // a slotted mass's thickness for each kilogram
const STOP = 0.2; // radians: the stops either side of the pointer
const G = 98; // gravity, in scene units (a unit is 10 cm) a second, a second
const IDLE = "Drag slotted masses onto the rule: each mark has a hanger. Drag the stand to move the pivot. A spring balance pulls the rule up.";

let state = { weights: [], pivot: 0, scale: null }, nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) ({ state, nextId } = saved, done = new Set(saved.done));
} catch { /* a fresh rule */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ state, nextId, done: [...done] })); } catch { /* not kept */ }
};

let stage = null, bits = null, res = solve(state);
let drawn = null, beam = null, standNode = null, scale = null, arrow = null;
const hangers = new Map(); // mark → { node, swing, speed, lastX, lastV, discs: Map(id → node) }
let angle = 0, turn = 0; // the rule: radians (+ lifts the right end), and how fast it turns
let hand = null; // where the hand holds the balance
let framedBare = true; // whether the view was set for a rule with no balance over it
let held = null; // what the finger is carrying: { id | pivot | scale, to }

const xOf = (mark) => mark * GAP;
const figure = (n) => +n.toFixed(2);
const onMark = (mark) => state.weights.filter((w) => w.at === mark && w.id !== held?.id);

/* ── the physics ─────────────────────────────────────────────── */
/* where a point of the rule is, given in the rule's own frame (from the pin) */
const world = (bx, by, a = angle) => ({
  x: xOf(state.pivot) + bx * Math.cos(a) - by * Math.sin(a),
  y: PIN + bx * Math.sin(a) + by * Math.cos(a),
});
const along = (mark) => xOf(mark - state.pivot);

/* the masses on the rule: each hangs from its hook; the rule's own weight at its middle */
function loads() {
  const list = state.weights.filter((w) => w.id !== held?.id).map((w) => ({ kg: w.kg, bx: along(w.at), by: -HOOK }));
  list.push({ kg: BEAM, bx: -xOf(state.pivot), by: -DROP, own: (LONG * LONG + TALL * TALL) / 12 });
  return list;
}

/* the spring: its stretch, its pull in kg and which way, from the loop on top of the rule */
function spring() {
  if (!hand || state.scale === null || held?.scale) return null;
  const bx = along(state.scale), by = -DROP + TALL / 2 + 0.12;
  const hook = world(bx, by);
  const dx = hand.x - hook.x, dy = hand.y - hook.y, len = Math.hypot(dx, dy);
  const stretch = len - SPRING.rest;
  return { hook, stretch, pull: Math.max(0, stretch) * SPRING.stiff, ux: dx / len, uy: dy / len, bx };
}

function moments(list, inertia) {
  // each weight turns the rule by its pull times how far it is, sideways, from the pin
  let moment = -list.reduce((n, l) => n + l.kg * (l.bx * Math.cos(angle) - l.by * Math.sin(angle)), 0);
  const s = spring();
  let stiff = 0;
  if (s && s.pull > 0) {
    const rx = s.hook.x - xOf(state.pivot), ry = s.hook.y - PIN;
    moment += rx * s.pull * s.uy - ry * s.pull * s.ux;
    stiff = SPRING.stiff * s.bx * s.bx;
  }
  return { push: G * moment / inertia, stiff };
}

function physics(dt) {
  const list = loads();
  const inertia = list.reduce((n, l) => n + l.kg * (l.bx * l.bx + l.by * l.by + (l.own || 0)), 0);
  // the clamp's knife edge rubs: enough that the rule settles in a swing or two,
  // as a real one does, rather than rocking on and on
  const low = list.reduce((n, l) => n + l.kg * -l.by, 0);
  const rub = Math.max(0.7, 2 * 0.6 * Math.sqrt(G * low / inertia));
  const steps = Math.ceil(dt / 0.002);
  for (let k = 0; k < steps; k++) {
    const h = dt / steps;
    const { push, stiff } = moments(list, inertia);
    // the pin rubs a little, and a stretched spring rings down
    const ring = stiff ? 2 * 0.14 * Math.sqrt(G * stiff / inertia) : 0;
    turn += h * (push - (rub + ring) * turn);
    angle += h * turn;
    if (Math.abs(angle) > STOP) {
      angle = Math.sign(angle) * STOP;
      turn = Math.abs(turn) > 0.3 ? -turn * 0.3 : 0; // the pointer knocks against its stop
    }
  }
  const { push } = moments(list, inertia);
  const resting = Math.abs(angle) >= STOP - 1e-6 && Math.sign(push) === Math.sign(angle);
  return Math.abs(turn) > 0.001 || (!resting && Math.abs(push) > 0.002);
}

/* the hand holds the balance where it keeps the rule level */
function holdLevel() {
  if (state.scale === null) { hand = null; return; }
  const top = world(along(state.scale), -DROP + TALL / 2 + 0.12, 0);
  const need = res.need !== null && res.need > 0 ? res.need : 0;
  hand = { x: top.x, y: top.y + SPRING.rest + need / SPRING.stiff };
}

/* ── the models ──────────────────────────────────────────────── */
const box = (w, h, d, at, material, meta, parent) => bits.put(
  stage.B.MeshBuilder.CreateBox("box", { width: w, height: h, depth: d }, stage.scene), at, material, meta, parent);
const rod = (d, h, at, material, meta, parent, lying) => {
  const m = bits.cyl(d, h, at, material, meta, parent, 18);
  if (lying === "x") m.rotation.z = Math.PI / 2;
  if (lying === "z") m.rotation.x = Math.PI / 2;
  return m;
};
const steel = () => stage.models.mat("#c9ced6", { metal: 0.9, rough: 0.28 });

/* the printed face of a metre rule: a tick at every mark, a short one half way,
   and the distance from the pivot under each */
function ruleFace(parent) {
  const { B, V } = stage;
  const w = 4096, h = Math.round(4096 * TALL / LONG);
  const tex = new B.DynamicTexture("rule", { width: w, height: h }, stage.scene, true);
  const g = tex.getContext();
  g.fillStyle = "#efdca8";
  g.fillRect(0, 0, w, h);
  // a little grain in the wood
  for (let k = 0; k < 90; k++) {
    g.strokeStyle = `rgba(150,105,45,${0.05 + (k % 5) * 0.015})`;
    g.lineWidth = 1 + (k % 3);
    g.beginPath();
    const y = (k * 37) % h;
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y + 2);
    g.stroke();
  }
  const px = (x) => (x + LONG / 2) / LONG * w;
  g.fillStyle = "#17161a";
  g.textAlign = "center";
  g.font = `700 ${Math.round(h * 0.34)}px 'JetBrains Mono', monospace`;
  for (let m = -END; m <= END; m++) {
    const x = px(xOf(m));
    g.fillRect(x - 2, 0, 4, h * 0.4);
    if (m < END) g.fillRect(px(xOf(m + 0.5)) - 1.5, 0, 3, h * 0.2);
    g.fillStyle = m === state.pivot ? "#c62828" : "#17161a";
    g.fillText(String(Math.abs(m - state.pivot)), x, h * 0.86);
    g.fillStyle = "#17161a";
  }
  g.fillRect(0, h - 3, w, 3);
  tex.update();
  const m = new B.StandardMaterial("ruleFace", stage.scene);
  m.diffuseTexture = tex;
  m.specularColor = new B.Color3(0.15, 0.15, 0.15);
  const face = B.MeshBuilder.CreatePlane("ruleFace", { width: LONG, height: TALL }, stage.scene);
  return bits.put(face, V(-xOf(state.pivot), -DROP, -DEEP / 2 - 0.002), m, { beam: true }, parent);
}

/* the retort stand: a cast-iron foot, a steel rod behind the rule, a boss and an arm
   carrying the pin; on the stand, the tilt scale with its two stops */
function stand(parent) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("stand", stage.scene);
  node.parent = parent;
  node.position.x = xOf(state.pivot);
  const meta = { pivot: true };
  const iron = models.mat("#2f3a35", { metal: 0.5, rough: 0.55 });
  box(4.6, 0.45, 3.2, V(0, 0.225, 1.3), iron, meta, node);
  box(4.2, 0.1, 2.8, V(0, 0.5, 1.3), iron, meta, node);
  rod(0.32, PIN + 3.4, V(0, (PIN + 3.4) / 2, 1.4), steel(), meta, node);
  // the boss on the rod and the arm out to the pin
  box(0.7, 0.6, 0.7, V(0, PIN, 1.4), models.mat("#3a3d44", { metal: 0.7, rough: 0.4 }), meta, node);
  rod(0.22, 1.9, V(0, PIN, 0.5), steel(), meta, node, "z");
  // the tilt scale: a white arc with a mark every 5 degrees, and a red stop at each end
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
  const plate = B.MeshBuilder.CreatePlane("tilt", { width: 3.2, height: 3.2 }, stage.scene);
  bits.put(plate, V(0, PIN + 3.2 * (0.5 - 0.14), 1.05), face, null, node);
  plate.isPickable = false;
  for (const s of [-1, 1]) {
    const a = s * STOP;
    rod(0.16, 0.3, V(Math.sin(a) * 2.35, PIN + Math.cos(a) * 2.35, 0.9), models.mat("#c62828", { rough: 0.5 }), null, node, "z");
  }
  return node;
}

/* the rule in its clamp, the pin through the clamp, and the pointer, all turning together */
function rule(parent) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("rule", stage.scene);
  node.parent = parent;
  node.position.set(xOf(state.pivot), PIN, 0);
  const meta = { beam: true };
  box(LONG, TALL, DEEP, V(-xOf(state.pivot), -DROP, 0), models.mat("#e3c98f", { rough: 0.6 }), meta, node);
  ruleFace(node);
  // the knife-edge clamp: two plates either side of the rule, a screw, and the pin
  const plate = models.mat("#8d939b", { metal: 0.85, rough: 0.35 });
  for (const z of [-DEEP / 2 - 0.06, DEEP / 2 + 0.06]) box(0.7, DROP + TALL / 2 + 0.45, 0.08, V(0, -(DROP + TALL / 2) / 2 + 0.1, z), plate, { pivot: true }, node);
  box(0.7, 0.1, DEEP + 0.28, V(0, -DROP - TALL / 2 - 0.05, 0), plate, { pivot: true }, node);
  rod(0.3, 0.25, V(0, -DROP + 0.1, -DEEP / 2 - 0.2), models.mat("#e0b550", { metal: 0.9, rough: 0.3 }), { pivot: true }, node, "z");
  rod(0.18, 1.2, V(0, 0, 0.3), steel(), null, node, "z");
  // the pointer, up from the pin in front of the tilt scale
  box(0.06, 2.3, 0.04, V(0, 1.15, 0.92), models.mat("#17161a"), null, node);
  box(0.16, 0.16, 0.05, V(0, 2.3, 0.92), models.mat("#c62828"), null, node);
  return node;
}

/* a mass hanger: a wire loop over the rule (it turns with the rule), and below it
   a hook, a stem and a base that always hang straight down */
function loopOn(mark, parent) {
  const { V, models } = stage;
  const wire = models.mat("#b8bec6", { metal: 0.9, rough: 0.3 });
  const x = along(mark);
  const top = -DROP + TALL / 2 + 0.04, low = -HOOK + 0.12;
  box(0.07, 0.07, DEEP + 0.2, V(x, top, 0), wire, { beam: true }, parent);
  for (const z of [-DEEP / 2 - 0.08, DEEP / 2 + 0.08]) box(0.06, top - low, 0.06, V(x, (top + low) / 2, z), wire, { beam: true }, parent);
  box(0.07, 0.07, DEEP + 0.2, V(x, low, 0), wire, { beam: true }, parent);
}

function slotted(kg, y, parent, meta) {
  const { B, V, models } = stage;
  const t = kg * DISC;
  const node = new B.TransformNode("mass", stage.scene);
  node.parent = parent;
  node.position.y = y;
  const metal = models.mat(kg === 5 ? "#9c7b3c" : kg === 2 ? "#cfa649" : "#b9bfc7", { metal: 0.85, rough: 0.32 });
  bits.cyl(1.8, t - 0.02, V(0, t / 2, 0), metal, meta, node, 40);
  // the slot it slid on through, open to the right, and its bevelled edges
  box(0.92, t + 0.004, 0.16, V(0.47, t / 2, 0), models.mat("#3b3226", { rough: 0.8 }), meta, node);
  bits.cyl(1.7, 0.02, V(0, t - 0.005, 0), models.mat("#e7d9a4", { metal: 0.8, rough: 0.3 }), meta, node, 40);
  bits.writing(`${kg} kg`, 0.8, Math.min(0.26, t * 0.75), V(-0.3, t / 2, -0.905), node, kg === 1 ? "#e9edf1" : "#f3dd97", meta);
  return { node, t };
}

function hanger(mark, parent) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("hanger", stage.scene);
  node.parent = parent;
  const wire = models.mat("#b8bec6", { metal: 0.9, rough: 0.3 });
  const meta = { mark };
  const hook = B.MeshBuilder.CreateTorus("hook", { diameter: 0.34, thickness: 0.06, tessellation: 20 }, stage.scene);
  bits.put(hook, V(0, -0.12, 0), wire, meta, node).rotation.y = Math.PI / 2;
  rod(0.1, STEM + 0.3, V(0, -0.3 - (STEM + 0.3) / 2, 0), wire, meta, node);
  const base = -0.3 - STEM - 0.3;
  bits.cyl(1.8, 0.1, V(0, base + 0.05, 0), models.mat("#7d838c", { metal: 0.8, rough: 0.35 }), meta, node, 40);
  const discs = new Map();
  let y = base + 0.1;
  for (const w of onMark(mark)) {
    const { node: disc, t } = slotted(w.kg, y, node, { id: w.id });
    discs.set(w.id, disc);
    y += t;
  }
  return { node, discs, swing: 0, speed: 0, lastX: null, lastV: 0 };
}

function build() {
  const { B } = stage;
  hangers.forEach((h) => h.node.dispose(false, false));
  hangers.clear();
  drawn?.dispose(false, false);
  scale?.dispose();
  scale = null;
  drawn = new B.TransformNode("lever", stage.scene);
  standNode = stand(drawn);
  beam = rule(drawn);
  for (const mark of new Set(state.weights.map((w) => w.at))) {
    loopOn(mark, beam);
    hangers.set(mark, hanger(mark, drawn));
  }
  if (state.scale !== null) {
    loopOn(state.scale, beam);
    scale = bits.springBalance(drawn, { scale: true });
  }
  stage.cast(drawn);
  place(0);
}

/* move what moves; nothing is rebuilt */
function place(dt) {
  if (!beam) return;
  beam.rotation.z = angle;
  for (const [mark, h] of hangers) {
    const at = world(along(mark), -HOOK);
    // the hanger swings a little on its hook as the rule moves under it
    if (dt > 0 && h.lastX !== null) {
      const v = (at.x - h.lastX) / dt, a = (v - h.lastV) / dt;
      h.lastV = v;
      h.speed += dt * (-(G / 4.5) * Math.sin(h.swing) - 1.6 * h.speed - Math.max(-60, Math.min(60, a)) / 4.5 * Math.cos(h.swing));
      h.swing += dt * h.speed;
    }
    h.lastX = at.x;
    h.node.position.set(at.x, at.y, 0);
    h.node.rotation.z = h.swing;
  }
  if (scale) {
    const s = spring();
    if (held?.scale) {
      if (held.to) scale.set(held.to, 0, 0, -1);
    } else scale.set(stage.V(hand.x, hand.y, 0), s ? s.stretch : 0, s ? s.pull : 0, -1);
  }
  if (held?.disc && held.to) {
    const n = held.disc;
    if (n.parent) n.setParent(null);
    n.rotation.z *= 0.7;
    n.position.x += (held.to.x - n.position.x) * 0.35;
    n.position.y += (held.to.y - n.position.y) * 0.35;
  }
  if (held?.pivot && held.to) standNode.position.x += (held.to.x - standNode.position.x) * 0.35;
}

const swaying = () => [...hangers.values()].some((h) => Math.abs(h.swing) > 2e-4 || Math.abs(h.speed) > 2e-3);

/* ── what the bench says ─────────────────────────────────────── */
function update() {
  res = solve(state);
  holdLevel();
  for (const c of CHALLENGES) if (c.met(state, res)) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  const own = state.pivot ? ` The rule's own ${BEAM} kg pulls down at its middle, ${Math.abs(state.pivot)} marks from the pivot.` : "";
  const sum = `Moments: left ${figure(res.left)}, right ${figure(res.right)} (kg × marks from the pivot).${own}`;
  if (!state.weights.length && state.pivot === 0 && state.scale === null) say(IDLE);
  else if (state.scale !== null && res.holds) {
    const load = state.weights.reduce((n, w) => n + w.kg, 0);
    const k = kind(state);
    say(`Level. The spring stretches until it pulls ${figure(res.pull)} kg, holding ${load} kg.${k ? ` This is a class ${k} lever.` : ""}${own}`, "good");
  } else if (state.scale !== null) say(`${sum} The balance can only pull up: put it where pulling would help.`, "warn");
  else if (!res.tilt) say(`${sum} They are equal, so the rule settles level.`, "good");
  else say(`${sum} The ${res.tilt > 0 ? "right" : "left"} side's moment is bigger, so that side goes down.`);
  build();
  if ((state.scale === null) !== framedBare) { framedBare = state.scale === null; stage.frame(); }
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
  if (mark !== null) arrow.position.set(xOf(mark), world(along(mark), 0).y + 1.2, 0);
  stage.wake();
}

const load = (mark) => state.weights.filter((w) => w.at === mark).reduce((n, w) => n + w.kg * DISC, 0);
function add(type, mark) {
  if (mark === null) return;
  if (type === "scale") state.scale = mark;
  else {
    if (load(mark) + +type * DISC > STEM) return say("That hanger is full. Use another mark.", "warn");
    state.weights.push({ id: `w${nextId++}`, kg: +type, at: mark });
  }
  update();
}

const hooks = {
  over(type, e) { pointer(markAt(e)); return false; },
  drop(type, e) { add(type, markAt(e)); },
  tap(type) { say(type === "scale" ? "Drag the spring balance to a mark on the rule." : "Drag the mass onto a mark on the rule: it goes on that mark's hanger."); },
  grab(e) {
    const m = stage.under(e);
    if (!m) return null;
    if (m.scale || m.pivot) return { ...m, to: null };
    // a hanger gives up its top mass, the last one put on
    const mark = m.mark ?? state.weights.find((w) => w.id === m.id)?.at;
    if (mark === undefined) return null;
    const top = state.weights.filter((w) => w.at === mark).at(-1);
    return top ? { id: top.id, mark, to: null } : null;
  },
  drag(thing, e, home) {
    const p = onWall(e);
    if (!p) return;
    if (thing.id && !thing.disc) thing.disc = hangers.get(thing.mark)?.discs.get(thing.id);
    held = thing; // the rule feels a mass lifted off it straight away
    pointer(home ? null : markAt(e));
    thing.to = stage.V(p.x, thing.pivot ? 0 : p.y + (thing.scale ? SPRING.rest + 0.6 : 0.2), 0);
    stage.wake();
  },
  release(thing, e, { moved, home }) {
    pointer(null);
    held = null;
    if (!moved) return;
    thing.disc?.dispose(false, false);
    const mark = markAt(e);
    if (thing.pivot) {
      if (mark !== null) state.pivot = Math.max(-END + 1, Math.min(END - 1, mark));
    } else if (thing.scale) {
      if (home) state.scale = null; else if (mark !== null) state.scale = mark;
    } else {
      const w = state.weights.find((o) => o.id === thing.id);
      if (home) state.weights = state.weights.filter((o) => o !== w);
      else if (mark !== null && (mark === w.at || load(mark) + w.kg * DISC <= STEM)) {
        state.weights = [...state.weights.filter((o) => o !== w), { ...w, at: mark }]; // on top of that hanger
      }
    }
    update();
  },
};

/* ── the page ────────────────────────────────────────────────── */
$("clear").addEventListener("click", () => {
  if ((state.weights.length || state.scale !== null) && !confirm("Take everything off the rule?")) return;
  state = { weights: [], pivot: 0, scale: null };
  update();
});
drawChallenges(CHALLENGES, done);
say(IDLE);

const canvas = $("bench");
const ready = await startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    turn: false,
    // a little higher when a spring balance stands over the rule
    view: () => (state.scale === null
      ? { target: [0, 6.6, 0], alpha: -Math.PI / 2, beta: 1.38, across: END * GAP + 0.3, deep: 6.6 }
      : { target: [0, 9.2, 0], alpha: -Math.PI / 2, beta: 1.38, across: END * GAP + 0.3, deep: 9.2 }),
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
  hangers.forEach((h) => { h.lastX = null; });
  place(0);
  const { V } = stage;
  await paintTray(stage, (type) => (type === "scale"
    ? { up: -2.7, beta: 1.45, radius: 6.2, build: (node) => bits.springBalance(node, null).set(V(0, 0, 0), 0, 0, -1) }
    : { up: +type * DISC / 2, beta: 1.05, radius: 3.1, build: (node) => slotted(+type, 0, node, null) }));
}
