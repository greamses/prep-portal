/* Pulley Lab: thread a rope through fixed and moving pulleys and haul a load up. */
import { createStage } from "../../shared/stage.js";
import { $, say, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { createBits, SIZE } from "../../shared/bits.js";
import { solve, fits, rig, HEAVIEST, CHALLENGES } from "./pulleys.js";

const KEY = "pulley-lab";
const R = 0.9; // of a wheel
const BEAM = 17, FIXED = 15, MOVING = 9; // heights
const PULL_UP = 10.8, PULL_DOWN = 12.5; // where the free end starts
const IDLE = "Drag pulleys and weights onto the frame, then drag the spring balance to haul the load.";

let state = { fixed: 1, moving: 0, weights: [], pulled: 0 }, nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && fits(saved.state.fixed, saved.state.moving)) ({ state, nextId } = saved, done = new Set(saved.done));
} catch { /* a bare frame */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ state, nextId, done: [...done] })); } catch { /* not kept */ }
};

let stage = null, res = solve(state), drawn = null, put, cyl, writing, weight, balance;

/* ── the models ──────────────────────────────────────────────── */
const bar = (w, h, d, at, material, meta, parent) => put(
  stage.B.MeshBuilder.CreateBox("bar", { width: w, height: h, depth: d }, stage.scene), at, material, meta, parent);

/* a grooved wheel facing the front, with a white spot to show it turning */
function wheel(x, y, turned, parent, meta) {
  const { B, V, models } = stage;
  const hub = new B.TransformNode("wheel", stage.scene);
  hub.parent = parent;
  hub.position.set(x, y, 0);
  hub.rotation.z = turned;
  const plastic = models.mat(meta?.wheel === "moving" ? "#2f9e44" : "#1c6fd1", { rough: 0.35 });
  const face = (d, h, z, material) => {
    const m = cyl(d, h, V(0, 0, z), material, meta, hub, 40);
    m.rotation.x = Math.PI / 2;
  };
  face(R * 1.7, 0.34, 0, plastic);
  face(R * 2, 0.1, -0.2, plastic);
  face(R * 2, 0.1, 0.2, plastic);
  face(0.4, 0.9, 0, models.mat("#e0b550", { metal: 0.9, rough: 0.3 }));
  cyl(0.26, 0.04, V(R * 0.55, 0, -0.27), models.mat("#ffffff"), meta, hub).rotation.x = Math.PI / 2;
}

function rope(path, parent) {
  const m = stage.B.MeshBuilder.CreateTube("rope", { path, radius: 0.09, tessellation: 10, cap: stage.B.Mesh.CAP_ALL }, stage.scene);
  m.material = stage.models.mat("#b5482b", { rough: 0.8 });
  m.parent = parent;
  m.isPickable = false;
}

function frameWork(parent) {
  const { V, models } = stage;
  const wood = models.mat("#c58b4e", { rough: 0.55 });
  bar(17, 0.9, 0.9, V(0, BEAM, 1.3), wood, null, parent);
  for (const x of [-8, 8]) {
    bar(0.8, BEAM, 0.8, V(x, BEAM / 2, 1.3), wood, null, parent);
    bar(1.2, 0.4, 3.4, V(x, 0.2, 1.3), wood, null, parent);
  }
}

const figure = (n) => +n.toFixed(2);

function show() {
  const { B, V, models } = stage;
  drawn?.dispose(false, false);
  drawn = new B.TransformNode("pulleys", stage.scene);
  frameWork(drawn);
  const { wheels, tie, up } = res;
  const steel = models.mat("#8d9299", { metal: 0.85, rough: 0.4 });
  const x0 = -R * wheels.length;
  const centre = (i) => x0 + R * (2 * i + 1);
  const low = MOVING + res.rose, under = low - 1.3; // the moving axle, and the bar below it

  const riding = wheels.map((kind, i) => (kind === "moving" ? centre(i) : null)).filter((x) => x !== null);
  const hookX = riding.length ? (riding[0] + riding[riding.length - 1]) / 2 : x0;

  wheels.forEach((kind, i) => {
    const x = centre(i), y = kind === "fixed" ? FIXED : low;
    wheel(x, y, (i % 2 ? 1 : -1) * res.hauled / R, drawn, { wheel: kind });
    const strap = (from, to, z) => bar(0.22, Math.abs(to - from), 0.14, V(x, (from + to) / 2, z), steel, { wheel: kind }, drawn);
    if (kind === "fixed") {
      strap(FIXED, BEAM, 0.52);
      bar(0.22, 0.22, 0.8, V(x, BEAM - 0.2, 0.8), steel, null, drawn);
    } else strap(under, low, 0.42);
  });
  if (riding.length) {
    const from = Math.min(tie === "load" ? x0 : riding[0], riding[0]), to = riding[riding.length - 1];
    bar(to - from + 0.5, 0.3, 0.3, V((from + to) / 2, under, 0.42), steel, { wheel: "moving" }, drawn);
  }

  // the rope, from its fast end through every wheel to the hand
  const end = up ? PULL_UP + res.hauled : PULL_DOWN - res.hauled;
  const path = [V(x0, tie === "beam" ? BEAM : under, 0)];
  wheels.forEach((kind, i) => {
    const x = centre(i), over = kind === "fixed" ? 1 : -1, y = kind === "fixed" ? FIXED : low;
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI * (1 - k / 12);
      path.push(V(x + Math.cos(a) * R, y + Math.sin(a) * R * over, 0));
    }
  });
  const handX = x0 + R * 2 * wheels.length;
  path.push(V(handX, end, 0));
  rope(path, drawn);
  if (up) balance(handX, end, `${figure(res.effort)} kg`, drawn, { pull: true });
  else balance(handX, end - 4.6, `${figure(res.effort)} kg`, drawn, { pull: true }, -0.4);

  // the hook and what hangs from it
  const hang = riding.length ? under : under + 0.2;
  const ring = put(B.MeshBuilder.CreateTorus("hook", { diameter: 0.6, thickness: 0.13, tessellation: 24 }, stage.scene), V(hookX, hang - 0.3, 0), steel, { wheel: "moving" }, drawn);
  ring.rotation.x = Math.PI / 2;
  let top = hang - 0.6;
  for (const w of state.weights) {
    const tall = SIZE[w.kg][1] + 0.55;
    top -= tall;
    weight(w.kg, V(hookX, top, 0), drawn, { id: w.id });
  }
  stage.cast(drawn);
  stage.wake();
}

function explain() {
  if (!res.kg) return say(IDLE);
  const lengths = res.strands === 1 ? "1 length of rope holds" : `${res.strands} lengths of rope share`;
  const sum = `${lengths} the ${res.kg} kg, so you pull ${figure(res.effort)} kg ${res.up ? "upwards" : "downwards"}.`;
  if (res.rose > 0) say(`${sum} You hauled ${Math.round(res.hauled * 10)} cm and the load rose ${Math.round(res.rose * 10)} cm.`, "good");
  else say(`${sum} Drag the spring balance ${res.up ? "up" : "down"}.`);
}

function update() {
  res = solve(state);
  for (const c of CHALLENGES) if (c.met(state, res)) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  explain();
  show();
  keep();
}

/* ── the finger ──────────────────────────────────────────────── */
const heightAt = (e) => stage.onPlane(e, stage.V(0, 0, 1), stage.V(0, 0, 0))?.y;

function add(type) {
  if (type === "fixed" || type === "moving") {
    const next = { ...state, [type]: state[type] + 1, pulled: 0 };
    if (!fits(next.fixed, next.moving)) {
      const other = type === "fixed" ? "moving" : "fixed";
      return say(next[type] > 3 ? "That is as many as the frame holds." : `Add a ${other} pulley first: the rope goes through them in turn.`, "warn");
    }
    state = next;
  } else {
    if (state.weights.length >= HEAVIEST) return say("The hook is full. Drag a weight back to the parts.", "warn");
    state.weights.push({ id: `w${nextId++}`, kg: +type });
    state.pulled = 0;
  }
  update();
}

function remove(thing) {
  if (thing.id) state.weights = state.weights.filter((w) => w.id !== thing.id);
  else {
    const other = thing.wheel === "fixed" ? "moving" : "fixed";
    if (!state[thing.wheel]) return;
    state[thing.wheel] -= 1;
    // the rope cannot skip a wheel, so the other kind may have to give one up too
    if (!fits(state.fixed, state.moving)) state[other] -= 1;
  }
  state.pulled = 0;
  update();
}

const hooks = {
  over() { return false; },
  drop(type) { add(type); },
  tap(type) { add(type); },
  grab(e) {
    const m = stage.under(e);
    if (!m) return null;
    return m.pull ? { pull: true, y: heightAt(e), from: state.pulled } : m;
  },
  drag(thing, e) {
    if (!thing.pull) return;
    const y = heightAt(e);
    if (y === undefined) return;
    const travel = rig(state.fixed, state.moving).strands * solve({ ...state, pulled: 1 }).rose;
    state.pulled = Math.max(0, Math.min(1, thing.from + (res.up ? y - thing.y : thing.y - y) / travel));
    update();
  },
  release(thing, e, { moved, home }) {
    if (thing.pull) { if (!moved) say(`Hold the spring balance and drag it ${res.up ? "up" : "down"}.`); return; }
    if (moved && home) remove(thing);
  },
};

/* ── the page ────────────────────────────────────────────────── */
$("clear").addEventListener("click", () => {
  if ((state.weights.length || state.fixed + state.moving) && !confirm("Take everything off the frame?")) return;
  state = { fixed: 0, moving: 0, weights: [], pulled: 0 };
  update();
});
drawChallenges(CHALLENGES, done);
say(IDLE);

const canvas = $("bench");
const ready = await startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    turn: false,
    view: () => ({ target: [0, 11, 0], alpha: -Math.PI / 2, beta: 1.45, across: 9.5, deep: 11.5 }),
  });
  ({ put, cyl, writing, weight, balance } = createBits(stage));
  return stage;
});
if (ready) {
  mountCarry(canvas, stage, hooks);
  update();
  const { V } = stage;
  await paintTray(stage, (type) => (type === "fixed" || type === "moving"
    ? { up: 0, beta: 1.4, radius: 3.4, build: (node) => wheel(0, 0, 0, node, { wheel: type }) }
    : { up: SIZE[type][1] / 2 + 0.2, beta: 1.2, radius: SIZE[type][1] * 0.9 + 1.7, build: (node) => weight(+type, V(0, 0, 0), node, null) }));
}
