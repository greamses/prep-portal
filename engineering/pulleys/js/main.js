/* Pulley Lab: thread a rope through fixed and moving pulleys and haul a load up.
   The load is a real mass on the rope: the spring balance stretches as you pull,
   the load lifts only once the pull is enough, the wheels lose a little to
   friction, and if you let go it drops back to the table. */
import { createStage } from "../../shared/stage.js";
import { $, say, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { createBits, SIZE, SPRING, stackOf } from "../../shared/bits.js";
import { solve, fits, HEAVIEST, TRAVEL, SHEAVE, CHALLENGES } from "./pulleys.js";

const KEY = "pulley-lab";
const R = 0.9; // of a wheel
const BEAM = 17, FIXED = 15; // heights: the cross-beam, the fixed axles
const G = 98; // gravity, scene units (10 cm) a second, a second
const BALANCE_KG = 0.3; // the balance's own weight, hanging on a rope nobody holds
const IDLE = "Drag pulleys and weights onto the frame, then drag the spring balance to haul the load.";

let state = { fixed: 1, moving: 0, weights: [] }, nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && fits(saved.state.fixed, saved.state.moving)) {
    ({ state, nextId } = saved);
    done = new Set(saved.done);
  }
} catch { /* a bare frame */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ state: { ...state, pulled: undefined }, nextId, done: [...done] })); } catch { /* not kept */ }
};

let stage = null, bits = null, res = solve(state);
let drawn = null, block = null, rope = null, scale = null, spinners = [];
let rise = 0, speed = 0; // the load: how far up it is, how fast it moves
let haul = 0; // how far the hand has pulled from where it started
let held = null, geo = null;

/* ── where everything is ─────────────────────────────────────── */
function geometry() {
  const { wheels, up, strands } = res;
  const stack = state.weights.reduce((n, w) => n + stackOf(w.kg), 0);
  const rest = Math.max(stack + 1.9, 2.3); // the moving axles with the load sitting on the table
  const top = state.moving ? FIXED - 2 * R - 0.4 : FIXED - R + 0.7;
  const most = Math.max(0, Math.min(top - rest, TRAVEL / strands));
  const x0 = -R * wheels.length;
  const handX = x0 + 2 * R * wheels.length;
  const end0 = up ? rest + 0.6 : FIXED - 2.2; // where the rope's free end starts
  const dir = up ? 1 : -1;
  const handRest = end0 + dir * SPRING.rest;
  return { stack, rest, most, x0, handX, end0, dir, handRest, centre: (i) => x0 + R * (2 * i + 1) };
}

/* the rope, from its fast end through every wheel to the balance's hook */
function ropePath() {
  const { V } = stage;
  const { wheels, tie, strands } = res;
  const low = geo.rest + rise, under = low - 1.3;
  const path = [V(geo.x0, tie === "beam" ? BEAM - 0.45 : under, 0)];
  wheels.forEach((kind, i) => {
    const x = geo.centre(i), over = kind === "fixed" ? 1 : -1, y = kind === "fixed" ? FIXED : low;
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI * (1 - k / 12);
      path.push(V(x + Math.cos(a) * R, y + Math.sin(a) * R * over, 0));
    }
  });
  path.push(V(geo.handX, geo.end0 + geo.dir * strands * rise, 0));
  return path;
}

/* ── the physics ─────────────────────────────────────────────── */
const stretchNow = () => haul - res.strands * rise;
function handLimits() {
  // the spring stops at its last mark, the rope cannot be pushed, and the table is in the way
  const lo = res.strands * rise, hi = res.strands * rise + SPRING.most;
  const floor = geo.dir < 0 ? (geo.handRest - 0.4) : Infinity;
  return [lo, Math.min(hi, floor)];
}

function physics(dt) {
  const { strands, lifted } = res;
  const loss = SHEAVE ** res.wheels.length;
  const steps = Math.ceil(dt * 1500);
  const was = rise;
  for (let k = 0; k < steps; k++) {
    const h = dt / steps;
    const [lo, hi] = handLimits();
    if (held) haul = Math.max(lo, Math.min(hi, held.want));
    else haul = lo; // let go: the rope runs back as the load drops
    const e = stretchNow();
    const pull = held ? Math.max(0, e) * SPRING.stiff : geo.dir < 0 ? BALANCE_KG : 0;
    // friction works against the way the rope runs
    const rising = speed > 0 || (speed === 0 && strands * pull > lifted);
    const up = strands * pull * (rising ? loss : 1 / loss);
    const ring = e > 0 && held ? 2 * 0.25 * Math.sqrt(G * SPRING.stiff * strands * strands / lifted) : 0;
    speed += h * (G * (up - lifted) / lifted - ring * speed);
    rise += h * speed;
    if (rise <= 0) {
      rise = 0;
      speed = speed < -1.2 ? -speed * 0.18 : Math.max(0, speed); // a little thud on the table
    }
    if (rise >= geo.most) {
      rise = geo.most;
      speed = Math.min(0, speed); // the block has come up against the pulleys
    }
  }
  return Math.abs(rise - was) > 1e-5 || Math.abs(speed) > 1e-3;
}

/* ── the models ──────────────────────────────────────────────── */
const bar = (w, h, d, at, material, meta, parent) => bits.put(
  stage.B.MeshBuilder.CreateBox("bar", { width: w, height: h, depth: d }, stage.scene), at, material, meta, parent);

/* a grooved wheel facing the front, with a white spot to show it turning */
function wheel(x, y, parent, meta) {
  const { B, V, models } = stage;
  const hub = new B.TransformNode("wheel", stage.scene);
  hub.parent = parent;
  hub.position.set(x, y, 0);
  const plastic = models.mat(meta?.wheel === "moving" ? "#2f9e44" : "#1c6fd1", { rough: 0.35 });
  const face = (d, h, z, material) => {
    bits.cyl(d, h, V(0, 0, z), material, meta, hub, 40).rotation.x = Math.PI / 2;
  };
  face(R * 1.7, 0.34, 0, plastic);
  face(R * 2, 0.1, -0.2, plastic);
  face(R * 2, 0.1, 0.2, plastic);
  face(0.4, 0.9, 0, models.mat("#e0b550", { metal: 0.9, rough: 0.3 }));
  bits.cyl(0.26, 0.04, V(R * 0.55, 0, -0.27), models.mat("#ffffff"), meta, hub).rotation.x = Math.PI / 2;
  return hub;
}

function frameWork() {
  const { V, models } = stage;
  const wood = models.mat("#c58b4e", { rough: 0.55 });
  const node = new stage.B.TransformNode("frame", stage.scene);
  bar(17, 0.9, 0.9, V(0, BEAM, 1.3), wood, null, node);
  for (const x of [-8, 8]) {
    bar(0.8, BEAM, 0.8, V(x, BEAM / 2, 1.3), wood, null, node);
    bar(1.2, 0.4, 3.4, V(x, 0.2, 1.3), wood, null, node);
  }
  stage.cast(node);
}

function build() {
  const { B, V, models } = stage;
  drawn?.dispose(false, false);
  scale?.dispose();
  drawn = new B.TransformNode("pulleys", stage.scene);
  geo = geometry();
  const { wheels, tie } = res;
  const steel = models.mat("#8d9299", { metal: 0.85, rough: 0.4 });
  // everything that rides with the load hangs on one node, drawn where it sits on the table
  block = new B.TransformNode("block", stage.scene);
  block.parent = drawn;
  const low = geo.rest, under = low - 1.3;
  const riding = wheels.map((kind, i) => (kind === "moving" ? geo.centre(i) : null)).filter((x) => x !== null);
  const hookX = riding.length ? (riding[0] + riding[riding.length - 1]) / 2 : geo.x0;
  spinners = wheels.map((kind, i) => {
    const x = geo.centre(i);
    if (kind === "fixed") {
      const hub = wheel(x, FIXED, drawn, { wheel: kind });
      bar(0.22, BEAM - FIXED, 0.14, V(x, (FIXED + BEAM) / 2, 0.52), steel, { wheel: kind }, drawn);
      bar(0.22, 0.22, 0.8, V(x, BEAM - 0.2, 0.8), steel, null, drawn);
      return { hub, sign: -(i + 1) };
    }
    const hub = wheel(x, low, block, { wheel: kind });
    bar(0.22, 1.3, 0.14, V(x, low - 0.65, 0.42), steel, { wheel: kind }, block);
    return { hub, sign: i + 1 };
  });
  if (riding.length) {
    const from = tie === "load" ? Math.min(geo.x0, riding[0]) : riding[0], to = riding[riding.length - 1];
    bar(to - from + 0.5, 0.3, 0.3, V((from + to) / 2, under, 0.42), steel, { wheel: "moving" }, block);
  } else if (tie === "load") bar(0.5, 0.3, 0.3, V(hookX, under, 0), steel, null, block);
  const ring = bits.put(B.MeshBuilder.CreateTorus("hook", { diameter: 0.6, thickness: 0.13, tessellation: 24 }, stage.scene),
    V(hookX, under - 0.3, 0), steel, null, block);
  ring.rotation.x = Math.PI / 2;
  let top = under - 0.6;
  for (const w of state.weights) {
    top -= stackOf(w.kg);
    bits.weight(w.kg, V(hookX, top, 0), block, { id: w.id });
  }
  rope = B.MeshBuilder.CreateTube("rope", { path: ropePath(), radius: 0.09, tessellation: 10, updatable: true }, stage.scene);
  rope.material = models.mat("#b5482b", { rough: 0.8 });
  rope.parent = drawn;
  rope.isPickable = false;
  scale = bits.springBalance(drawn, { pull: true });
  stage.cast(drawn);
  place();
}

/* move what moves; nothing is rebuilt */
function place() {
  if (!block) return;
  block.position.y = rise;
  // each wheel turns as fast as the rope runs over it: the later in the rope, the faster
  for (const { hub, sign } of spinners) hub.rotation.z = sign * rise / R;
  stage.B.MeshBuilder.CreateTube("rope", { path: ropePath(), instance: rope });
  const end = geo.end0 + geo.dir * res.strands * rise;
  const e = Math.max(0, stretchNow());
  const kg = held ? e * SPRING.stiff : 0;
  scale.set(stage.V(geo.handX, end + geo.dir * (SPRING.rest + e), 0), e, kg, geo.dir < 0 ? 1 : -1);
}

/* ── what the bench says ─────────────────────────────────────── */
const cm = (units) => Math.round(units * 10);
function explain() {
  if (!res.kg) return say(IDLE);
  const share = res.strands === 1 ? "1 length of rope holds" : `${res.strands} lengths of rope share`;
  const lifted = +res.lifted.toFixed(2);
  const sum = `${share} ${lifted} kg (the weights, the hook${state.moving ? " and the moving pulleys" : ""}), so a steady pull takes about ${res.effort.toFixed(1)} kg ${res.up ? "upwards" : "downwards"}${res.wheels.length ? ": a little more than " + res.ideal.toFixed(1) + " kg, for friction in the wheels" : ""}.`;
  if (rise > 0.02) say(`${sum} The load is up ${cm(rise)} cm and you have hauled ${cm(res.strands * rise)} cm of rope.`, "good");
  else if (held) say(`${sum} Keep pulling: the spring stretches until the pull is enough.`);
  else say(`${sum} Drag the spring balance ${res.up ? "up" : "down"}.`);
}

function update() {
  res = solve(state);
  rise = 0;
  speed = 0;
  haul = 0;
  drawChallenges(CHALLENGES, done);
  explain();
  build();
  stage.wake();
  keep();
}

/* ── the finger ──────────────────────────────────────────────── */
const heightAt = (e) => stage.onPlane(e, stage.V(0, 0, 1), stage.V(0, 0, 0))?.y;

function add(type) {
  if (type === "fixed" || type === "moving") {
    const next = { ...state, [type]: state[type] + 1 };
    if (!fits(next.fixed, next.moving)) {
      const other = type === "fixed" ? "moving" : "fixed";
      return say(next[type] > 3 ? "That is as many as the frame holds." : `Add a ${other} pulley first: the rope goes through them in turn.`, "warn");
    }
    state = next;
  } else {
    if (state.weights.length >= HEAVIEST) return say("The hook is full. Drag a weight back to the parts.", "warn");
    state.weights.push({ id: `w${nextId++}`, kg: +type });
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
  update();
}

const hooks = {
  over() { return false; },
  drop(type) { add(type); },
  tap(type) { add(type); },
  grab(e) {
    const m = stage.under(e);
    if (!m) return null;
    return m.pull ? { pull: true, y: heightAt(e), from: haul } : m;
  },
  drag(thing, e) {
    if (!thing.pull) return;
    const y = heightAt(e);
    if (y === undefined) return;
    if (!held) held = { want: haul };
    held.want = thing.from + geo.dir * (y - thing.y);
    stage.wake();
  },
  release(thing, e, { moved, home }) {
    if (thing.pull) {
      held = null;
      if (!moved) say(`Hold the spring balance and drag it ${res.up ? "up" : "down"}.`);
      stage.wake();
      return;
    }
    if (moved && home) remove(thing);
  },
};

/* ── the page ────────────────────────────────────────────────── */
$("clear").addEventListener("click", () => {
  if ((state.weights.length || state.fixed + state.moving) && !confirm("Take everything off the frame?")) return;
  state = { fixed: 0, moving: 0, weights: [] };
  update();
});
drawChallenges(CHALLENGES, done);
say(IDLE);

const canvas = $("bench");
let said = "";
const ready = await startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    turn: false,
    view: () => ({ target: [0, 12, 0], alpha: -Math.PI / 2, beta: 1.45, across: 9.5, deep: 13 }),
  });
  bits = createBits(stage);
  frameWork();
  stage.onTick((dt) => {
    if (!geo) return false;
    const moving = physics(dt);
    place();
    // the words and the ticks follow the load, but only when they would change
    const now = `${cm(rise)}|${!!held}`;
    if (now !== said) {
      said = now;
      explain();
      const before = done.size;
      for (const c of CHALLENGES) if (c.met({ ...state, pulled: geo.most ? rise / geo.most : 0 }, res)) done.add(c.id);
      if (done.size !== before) { drawChallenges(CHALLENGES, done); keep(); }
    }
    return moving || !!held;
  });
  return stage;
});
if (ready) {
  mountCarry(canvas, stage, hooks);
  update();
  const { V } = stage;
  await paintTray(stage, (type) => (type === "fixed" || type === "moving"
    ? { up: 0, beta: 1.4, radius: 3.4, build: (node) => wheel(0, 0, node, { wheel: type }) }
    : { up: SIZE[type][1] / 2 + 0.2, beta: 1.2, radius: SIZE[type][1] * 0.9 + 1.7, build: (node) => bits.weight(+type, V(0, 0, 0), node, null) }));
}
