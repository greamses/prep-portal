/* Pulley Lab: thread a rope through fixed and moving pulleys and haul a load up.
   The load is a real mass on the rope: slotted masses on a plate that hangs from
   the hook by three strings and stands on the table. The spring balance stretches
   as you pull, the load lifts only once the pull is enough, the wheels lose a
   little to friction and grip enough to hold a load still between, and if you
   let go the spring springs back and the plate drops back onto the table. */
import { createStage } from "../../shared/stage.js";
import { UI } from "/utils/components/ui-icons.js";
import { $, say, face, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { createBits, SPRING, woodPaint } from "../../shared/bits.js";
import { createMasses, DISC } from "../../shared/masses.js";
import { solve, fits, HEAVIEST, TRAVEL, SHEAVE, CHALLENGES } from "./pulleys.js";

const KEY = "pulley-lab";
const R = 0.9; // of a wheel
const BEAM = 17, FIXED = 15; // heights: the cross-beam, the fixed axles
const G = 98; // gravity, scene units (10 cm) a second, a second
const BALANCE_KG = 0.3; // the balance's own weight, hanging on a rope nobody holds
const STRINGS = 3.0, PLATE = 2.4, RING = 0.62; // the plate's strings, its width, and its ring below the hook bar
const HANG = 1.3 + RING + STRINGS + 0.08; // from the moving axles down to the underside of the plate
const HOLDS = 1.6; // how high masses can be piled on the plate
const IDLE = "Drag pulleys and masses onto the frame, then drag the spring balance to haul the load.";

let state = { fixed: 1, moving: 0, weights: [] }, nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && fits(saved.state.fixed, saved.state.moving)) {
    ({ state, nextId } = saved);
    // an older frame may hold more masses than the plate does
    let h = 0;
    state.weights = state.weights.filter((w) => (h += w.kg * DISC) <= HOLDS + 1e-9);
    done = new Set(saved.done);
  }
} catch { /* a bare frame */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ state: { ...state, pulled: undefined }, nextId, done: [...done] })); } catch { /* not kept */ }
};

let stage = null, bits = null, slotted = null, res = solve(state);
let drawn = null, block = null, rope = null, scale = null, spinners = [];
let rise = 0, speed = 0; // the load: how far up it is, how fast it moves
let haul = 0; // how far the hand has pulled from where it started
let recoil = 0, recoilSpeed = 0; // the spring shortening again after it is let go
let stuck = false; // the wheels' friction is holding the load still in the air
let letGo = false, thud = false; // the balance was just let go; the plate has just landed
let held = null, geo = null;
/* the balance clamped where it is: the hand can let go and the pull stays, as if its
   ring were hooked over a peg. Space (or the lock key, or a second finger) sets it. */
let clamped = false, dragging = false;

/* ── where everything is ─────────────────────────────────────── */
function geometry() {
  const { wheels, up, strands } = res;
  const rest = HANG; // the moving axles with the plate standing on the table
  const top = state.moving ? FIXED - 2 * R - 0.4 : FIXED - R + 0.7;
  const most = Math.max(0, Math.min(top - rest, TRAVEL / strands));
  const x0 = -R * wheels.length;
  const handX = x0 + 2 * R * wheels.length;
  const end0 = up ? rest + 0.6 : FIXED - 2.2; // where the rope's free end starts
  const dir = up ? 1 : -1;
  const handRest = end0 + dir * SPRING.rest;
  return { rest, most, x0, handX, end0, dir, handRest, centre: (i) => x0 + R * (2 * i + 1) };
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
  const was = rise, wasStuck = stuck;
  for (let k = 0; k < steps; k++) {
    const h = dt / steps;
    const [lo, hi] = handLimits();
    if (held) haul = Math.max(lo, Math.min(hi, held.want));
    else haul = lo; // let go: the rope runs back as the load drops
    const e = stretchNow();
    const drive = strands * (held ? Math.max(0, e) * SPRING.stiff : geo.dir < 0 ? BALANCE_KG : 0);
    // friction in the wheels works against the way the rope runs, and when it is
    // still it grips: any pull between the two is held without the load moving
    const lifting = drive * loss, holding = drive / loss;
    if (Math.abs(speed) < 0.05 && (rise <= 0 ? lifting <= lifted : lifting <= lifted && holding >= lifted)) {
      speed = 0;
      stuck = rise > 0;
      continue;
    }
    stuck = false;
    const up = speed > 0 || (speed === 0 && lifting > lifted) ? lifting : holding;
    const ring = e > 0 && held ? 2 * 0.25 * Math.sqrt(G * SPRING.stiff * strands * strands / lifted) : 0;
    speed += h * (G * (up - lifted) / lifted - ring * speed);
    rise += h * speed;
    if (rise <= 0) {
      if (speed < -1.2) thud = true; // the plate lands on the table
      rise = 0;
      speed = speed < -1.2 ? -speed * 0.18 : Math.max(0, speed); // and bounces a little
    }
    if (rise >= geo.most) {
      rise = geo.most;
      speed = Math.min(0, speed); // the block has come up against the pulleys
    }
  }
  // a balance let go springs back to its own length, ringing as it goes
  if (recoil || recoilSpeed) {
    for (let k = 0; k < 4; k++) {
      recoilSpeed += dt / 4 * (-900 * recoil - 14 * recoilSpeed);
      recoil += dt / 4 * recoilSpeed;
    }
    if (Math.abs(recoil) < 1e-3 && Math.abs(recoilSpeed) < 1e-2) recoil = recoilSpeed = 0;
  }
  return Math.abs(rise - was) > 1e-5 || Math.abs(speed) > 1e-3 || !!(recoil || recoilSpeed) || stuck !== wasStuck;
}

/* ── the models ──────────────────────────────────────────────── */
const cotton = () => stage.models.mat("#f2eee3", { rough: 0.9 });

/* the plate the masses sit on, on three strings from its ring (the lever's plate) */
function plateModel(parent, meta) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("plate", stage.scene);
  node.parent = parent;
  const steel = models.mat("#c9ced6", { metal: 0.9, rough: 0.28 });
  const ring = B.MeshBuilder.CreateTorus("ring", { diameter: 0.3, thickness: 0.05, tessellation: 18 }, stage.scene);
  bits.put(ring, V(0, 0, 0), steel, meta, node).rotation.x = Math.PI / 2;
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + Math.PI / 2;
    const path = [V(0, -0.1, 0), V(Math.cos(a) * PLATE * 0.46, -STRINGS, Math.sin(a) * PLATE * 0.46)];
    const s = B.MeshBuilder.CreateTube("string", { path, radius: 0.025, tessellation: 6 }, stage.scene);
    bits.put(s, V(0, 0, 0), cotton(), meta, node);
  }
  const pan = models.mat("#b7bcc3", { metal: 0.9, rough: 0.3 });
  bits.cyl(PLATE, 0.08, V(0, -STRINGS - 0.04, 0), pan, meta, node, 40);
  const rim = B.MeshBuilder.CreateTorus("rim", { diameter: PLATE, thickness: 0.08, tessellation: 40 }, stage.scene);
  bits.put(rim, V(0, -STRINGS + 0.02, 0), pan, meta, node);
  return node;
}
const pile = () => state.weights.reduce((n, w) => n + w.kg * DISC, 0);

const bar = (w, h, d, at, material, meta, parent) => bits.put(
  stage.B.MeshBuilder.CreateBox("bar", { width: w, height: h, depth: d }, stage.scene), at, material, meta, parent);

/* a turned aluminium sheave facing the front: a deep V groove for the rope, a thinner web
   with four lightening holes (they show it turning), and a bush on a steel axle */
function wheel(x, y, parent, meta) {
  const { B, V, models } = stage;
  const hub = new B.TransformNode("wheel", stage.scene);
  hub.parent = parent;
  hub.position.set(x, y, 0);
  const alu = models.mat("#c3c8cf", { metal: 0.95, rough: 0.32 });
  const rim = R + 0.12, root = R * 0.86, web = 0.09;
  // the section, out from the axle: across the web, up the cheek, down into the groove and out again
  const prof = [[0.2, -web], [R * 0.62, -web], [R * 0.7, -0.27], [rim, -0.27], [rim, -0.21], [root, -0.04], [root, 0.04], [rim, 0.21], [rim, 0.27], [R * 0.7, 0.27], [R * 0.62, web], [0.2, web], [0.2, -web]];
  const sheave = B.MeshBuilder.CreateLathe("sheave", { shape: prof.map(([r, z]) => V(r, z, 0)), tessellation: 48, closed: true, sideOrientation: B.Mesh.DOUBLESIDE }, stage.scene);
  bits.put(sheave, V(0, 0, 0), alu, meta, hub).rotation.x = Math.PI / 2;
  const hole = models.mat("#1d2024", { rough: 0.7 });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    for (const z of [-web - 0.005, web + 0.005]) {
      bits.cyl(R * 0.34, 0.01, V(Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4, z), hole, meta, hub).rotation.x = Math.PI / 2;
    }
  }
  const bush = models.mat(meta?.wheel === "moving" ? "#d8b25a" : "#9aa1aa", { metal: 0.9, rough: 0.28 });
  bits.cyl(0.55, 0.62, V(0, 0, 0), bush, meta, hub, 28).rotation.x = Math.PI / 2;
  bits.cyl(0.24, 0.8, V(0, 0, 0), models.mat("#6d737b", { metal: 0.9, rough: 0.35 }), meta, hub, 20).rotation.x = Math.PI / 2;
  return hub;
}

/* The frame: two posts on feet, a cross-beam across their tops, braced at the
   corners and screwed together, all in varnished beech. */
function frameWork() {
  const { B, V, models } = stage;
  const node = new B.TransformNode("frame", stage.scene);
  const opt = { rough: 0.42 };
  const upright = models.painted("wood-v", 256, 1024, woodPaint("v", 7), opt);
  const along = models.painted("wood-h", 1024, 256, woodPaint("h", 13), opt);
  const plank = models.painted("wood-top", 1024, 256, woodPaint("h", 29), opt);
  const own = (part) => { for (const m of [part.sides, part.cap]) { m.parent = node; m.receiveShadows = true; } return part; };
  const Z = 1.3;
  // the cross-beam: its underside is where the rope is tied
  own(models.slab(18.6, 1.1, 1.0, 0.14, { side: along, top: plank, at: V(0, BEAM - 0.45, Z), bevel: 0.1 }));
  for (const s of [-1, 1]) {
    const x = s * 8;
    own(models.slab(1.7, 5.2, 0.7, 0.25, { side: along, top: plank, at: V(x, 0, Z), bevel: 0.12 })); // the foot
    own(models.slab(0.95, 0.95, BEAM - 0.45 - 0.7, 0.12, { side: upright, at: V(x, 0.7, Z), bevel: 0.04 })); // the post
    // a brace across each top corner, and two more holding the post upright on its foot
    const brace = bar(0.45, 3.4, 0.5, V(x - s * 1.2, BEAM - 1.65, Z), upright, null, node);
    brace.rotation.z = s * Math.PI / 4;
    for (const dz of [-1, 1]) {
      const prop = bar(0.4, 2.4, 0.4, V(x, 1.45, Z + dz * 1.05), upright, null, node);
      prop.rotation.x = -dz * Math.PI / 4;
    }
    // brass screw heads where the timbers meet
    const brass = models.mat("#d8b25a", { metal: 0.9, rough: 0.3 });
    for (const [sx, sy] of [[x, BEAM - 0.45 + 0.5], [x - s * 0.55, BEAM - 2.3], [x - s * 1.85, BEAM - 1.0]]) {
      bits.cyl(0.28, 0.06, V(sx, sy, Z - 0.5), brass, null, node).rotation.x = Math.PI / 2;
    }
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
  // the plate hangs from the hook and the masses sit on it, the first at the bottom
  const plate = plateModel(block, null);
  plate.position.set(hookX, under - RING, 0);
  let y = -STRINGS;
  for (const w of state.weights) {
    const { t } = slotted(w.kg, y, plate, { id: w.id });
    y += t;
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
  const e = held ? Math.max(0, stretchNow()) : Math.max(0, recoil);
  const kg = held ? e * SPRING.stiff : 0;
  scale.set(stage.V(geo.handX, end + geo.dir * (SPRING.rest + e), 0), e, kg, geo.dir < 0 ? 1 : -1);
}

/* ── what the bench says ─────────────────────────────────────── */
const cm = (units) => Math.round(units * 10);
function explain() {
  if (!res.kg) return say(IDLE);
  const share = res.strands === 1 ? "1 length of rope holds" : `${res.strands} lengths of rope share`;
  const lifted = +res.lifted.toFixed(2);
  const sum = `${share} ${lifted} kg (the masses, the plate, the hook${state.moving ? " and the moving pulleys" : ""}), so a steady pull takes about ${res.effort.toFixed(1)} kg ${res.up ? "upwards" : "downwards"}${res.wheels.length ? ": a little more than " + res.ideal.toFixed(1) + " kg, for friction in the wheels" : ""}.`;
  if (clamped && held) say(`${sum} The balance is clamped where you left it: it reads ${(Math.max(0, stretchNow()) * SPRING.stiff).toFixed(1)} kg and the load is up ${cm(rise)} cm. Press Space or the lock key to let go.`, "good");
  else if (stuck && held) say(`${sum} The load is up ${cm(rise)} cm and stays there: the wheels grip the rope, so a pull a little less than it takes to lift it still holds it still. Pull harder to lift it, or ease off to let it down.`, "good");
  else if (rise > 0.02) say(`${sum} The load is up ${cm(rise)} cm and you have hauled ${cm(res.strands * rise)} cm of rope.`, "good");
  else if (held) say(`${sum} Keep pulling: the spring stretches until the pull is enough.`);
  else if (letGo || thud) say(`You let go, so the spring sprang back to its own length and pulls nothing: that is elasticity. The load ${thud ? "dropped back and its plate landed on the table" : "stays on the table"}. Drag the spring balance ${res.up ? "up" : "down"} again.`);
  else say(`${sum} Drag the spring balance ${res.up ? "up" : "down"}.`);
}

function update() {
  res = solve(state);
  clamped = false;
  held = null;
  if (stage) { face("clamp", UI.lock, "Hold the spring balance where it is (Space)"); $("clamp").setAttribute("aria-pressed", "false"); }
  rise = 0;
  speed = 0;
  haul = 0;
  recoil = recoilSpeed = 0;
  stuck = letGo = thud = false;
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
    if (state.weights.length >= HEAVIEST || pile() + +type * DISC > HOLDS + 1e-9) return say("The plate is full. Drag a mass back to the parts.", "warn");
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
    dragging = true;
    const y = heightAt(e);
    if (y === undefined) return;
    if (!held) { held = { want: haul }; recoil = recoilSpeed = 0; letGo = thud = false; }
    held.want = thing.from + geo.dir * (y - thing.y);
    stage.wake();
  },
  release(thing, e, { moved, home }) {
    if (thing.pull) {
      dragging = false;
      if (clamped && held) { explain(); stage.wake(); return; } // it stays where it was left
      if (held) { recoil = Math.max(0, stretchNow()); recoilSpeed = 0; letGo = recoil > 0.02 || rise > 0.02; }
      held = null;
      if (!moved) say(`Hold the spring balance and drag it ${res.up ? "up" : "down"}.`);
      stage.wake();
      return;
    }
    if (moved && home) remove(thing);
  },
};

/* clamp the balance where it is, or let it go */
function setClamp(on) {
  if (on && !held) return say(`Drag the spring balance ${res.up ? "up" : "down"} first, then press Space (or the lock key) to hold it there.`);
  clamped = on;
  face("clamp", UI.lock, on ? "Let go of the spring balance (Space)" : "Hold the spring balance where it is (Space)");
  $("clamp").setAttribute("aria-pressed", String(on));
  if (!on && held && !dragging) {
    // let go: the spring springs back and the load runs down, as when the hand lets go
    recoil = Math.max(0, stretchNow());
    recoilSpeed = 0;
    letGo = recoil > 0.02 || rise > 0.02;
    held = null;
  }
  said = "";
  explain();
  stage?.wake();
}
face("clamp", UI.lock, "Hold the spring balance where it is (Space)");
$("clamp").addEventListener("click", () => setClamp(!clamped));
window.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.repeat || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
  e.preventDefault(); // not a scroll, not a press of whatever key has focus
  setClamp(!clamped);
});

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
    turn: "pan", // slide and zoom, always face on
    // close enough that the frame fills the screen, the table under it
    view: () => ({ target: [0, 9.2, 0], alpha: -Math.PI / 2, beta: 1.4, across: 9.6, deep: 9.8 }),
  });
  bits = createBits(stage);
  ({ slotted } = createMasses(stage, bits));
  frameWork();
  stage.onTick((dt) => {
    if (!geo) return false;
    const moving = physics(dt);
    place();
    // the words and the ticks follow the load, but only when they would change
    const now = `${cm(rise)}|${!!held}|${stuck}|${thud}`;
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
  // on a phone: while one finger drags the balance, a tap of a second finger clamps it
  canvas.addEventListener("pointerdown", (e) => {
    if (e.isPrimary || !dragging) return;
    e.stopImmediatePropagation();
    setClamp(true);
  });
  mountCarry(canvas, stage, hooks);
  update();
  const { V } = stage;
  await paintTray(stage, (type) => (type === "fixed" || type === "moving"
    ? { up: 0, beta: 1.4, radius: 3.4, build: (node) => wheel(0, 0, node, { wheel: type }) }
    : { up: +type * DISC / 2, beta: 1.0, radius: 2.0, build: (node) => slotted(+type, 0, node, null) }));
}
