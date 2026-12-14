/* Maker Workshop: build a truck out of cardboard, a motor and a battery, with real tools,
   one step at a time, then drive it. truck.js knows the build and the physics, things.js
   what it all looks like; this is the maker's hands. */
import { UI } from "/utils/components/ui-icons.js";
import { createStage } from "../../shared/stage.js";
import { $, say, face, startShell, paintTray } from "../../shared/shell.js";
import { createThings } from "./things.js";
import { STEPS, stepAt, PLACES, SPOTS, SCREWS, TERMINALS, GEARS, AXLE, MOTOR, WHEEL, CARD, LOAD, TESTS,
  outlines, folds, cutLine, cutTo, cutShare, neatness, drive, newRun, roll, ground, passed, holds } from "./truck.js";

const KEY = "maker-workshop";
const TOOL_NAMES = { hand: "your hand", knife: "the craft knife", scissors: "the scissors", punch: "the hole punch", glue: "the glue gun", screwdriver: "the screwdriver", strippers: "the wire strippers" };
const THING_NAMES = { straw0: "straw", straw1: "straw", axle0: "axle", axle1: "axle", motor: "motor", battery: "battery", switch: "switch", bed: "load bed", cab: "cab" };
const fresh = () => ({ at: 0, top: 0, neat: {}, glue: {}, gears: null, wires: [], load: 0, done: [] });
let state = fresh();
try {
  const was = JSON.parse(localStorage.getItem(KEY));
  if (was && STEPS[was.at]) state = { ...fresh(), ...was };
} catch { /* a new truck */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* not kept */ } };

let stage = null, T = null, B, V;
let tool = "hand", held = null; // the tool in the hand, and its model
let floor = null, rig = null, truck = null; // what this step stands on, and the truck
let now = {}; // this step's own things
let run = null, on = false; // a drive, and whether the switch is on
let busy = false; // a step has just been finished: hands off for a moment
const step = () => STEPS[state.at];
const has = (id) => stepAt(id) < state.at; // that step is behind us

/* ── small movements ── */
let tweens = [];
const move = (secs, go, end) => { tweens.push({ t: 0, secs, go, end }); go(0); stage.wake(); };
const ease = (k) => 1 - (1 - k) ** 3;
const glide = (node, to, secs = 0.35, end) => {
  const from = node.position.clone();
  move(secs, (k) => { node.position = B.Vector3.Lerp(from, to, ease(k)); }, end);
};

/* ── the view: half of what must be seen, across and deep ── */
const VIEWS = {
  cut: { target: [0, 0, 0], alpha: -Math.PI / 2, beta: 0.06, across: 12.4, deep: 9.6 },
  build: { target: [0, 0.6, -2.4], alpha: -Math.PI / 2, beta: 0.72, across: 11, deep: 8 },
  test: { target: [2, 2.6, 0], alpha: -Math.PI / 2 + 0.42, beta: 1.12, across: 17, deep: 7.5 },
};
const mode = () => (["cut", "punch"].includes(step().kind) ? "cut" : step().kind === "test" ? "test" : "build");

/* ── the truck as far as it is built ── */
function makeThing(id, parent, meta = null) {
  const at = V(...PLACES[id]);
  if (id.startsWith("straw")) return { node: T.straw(parent, meta, id === "straw0"), at };
  if (id.startsWith("axle")) return { node: T.skewer(parent, meta), at };
  if (id.startsWith("wheel")) return { node: T.wheel(parent, meta), at };
  if (id === "motor") return { ...T.motor(parent, meta), at };
  if (id === "battery") return { node: T.battery(parent, meta), at };
  if (id === "switch") { const s = T.toggle(parent, meta); s.set(false); return { ...s, at }; }
  const b = T.net(id, parent, () => meta);
  for (let i = 0; i < 4; i++) b.fold(i, 1);
  if (id === "cab") b.node.rotation.x = Math.PI; // its open side goes down on the chassis
  return { ...b, at };
}
const put = (id) => { const t = makeThing(id, truck); t.node.position = t.at; return t; };
const onTruck = (world) => B.Vector3.TransformCoordinates(world, B.Matrix.Invert(truck.computeWorldMatrix(true)));
const inWorld = (at) => B.Vector3.TransformCoordinates(at, truck.computeWorldMatrix(true));
const STAND = WHEEL - AXLE.y; // how high the chassis is on its wheels
function poseTruck(up) {
  truck.rotation.x = up ? 0 : Math.PI;
  truck.position.set(0, (up ? STAND : CARD / 2) + 0.14, 0);
}

function build() {
  tweens = [];
  now = {};
  // whatever was being held is let go: the step it belonged to is over
  if (down) { down = null; stage.hold(false); }
  line?.dispose();
  line = null;
  floor?.dispose(false, false);
  rig?.dispose(false, false);
  floor = T.group("floor");
  rig = T.group("rig");
  truck = T.group("truck", rig);
  const s = step(), m = mode();
  document.querySelector(".cb").classList.toggle("is-driving", m === "test"); // the tools are put away
  if (m === "test") T.track(floor); else T.cuttingMat(floor);
  rig.setEnabled(m !== "cut");
  if (m !== "cut") {
    poseTruck(!!s.up);
    T.chassis(truck, null);
    if (has("straws")) { put("straw0"); put("straw1"); }
    // what turns together hangs on its axle
    now.axles = AXLE.x.map((x) => {
      const n = T.group("turning", truck, V(x, AXLE.y, 0));
      if (has("axles")) T.skewer(n, null);
      if (has("wheels")) for (const z of [-4.15, 4.15]) T.wheel(n, null).position.z = z;
      return n;
    });
    if (has("motor")) now.motor = put("motor");
    if (has("gears") && state.gears) fitGears(state.gears);
    if (has("power")) { put("battery"); now.switch = put("switch"); }
    if (has("wire")) state.wires.forEach((w, i) => cordFor(w, i, null));
    if (has("screws")) for (const p of SCREWS) { const n = T.screw(truck, null); n.position = V(...p); n.rotation.x = Math.PI; }
    for (const joint of ["straws", "bed", "cab"]) {
      if (!has(`glue-${joint}`) && s.joint !== joint) continue;
      (state.glue[joint] || []).forEach((is, i) => { if (is) T.blob(V(...SPOTS[joint][i]), truck); });
    }
    if (has("bed")) now.bed = put("bed");
    if (has("cab")) now.cab = put("cab");
  }
  begin[s.kind]?.(s);
  stage.cast(floor);
  stage.cast(rig);
  $("view").click(); // everything in view, round whatever is on the screen now
}
function fitGears(which) {
  now.gearSet?.forEach((n) => n.dispose(false, false));
  const g = GEARS[which], a = T.gear(g.motor, now.motor.shaft, null), b = T.gear(g.axle, now.axles[0], null);
  a.position.z = 3.5 - MOTOR.z;
  b.position.z = 3.5;
  now.gearSet = [a, b];
  stage.cast(rig);
  stage.wake();
}
const cordFor = (w, i, meta) => T.cord(V(...TERMINALS[w[0]].at), V(...TERMINALS[w[1]].at), T.WIRES[i], truck, meta, -0.9 - i * 0.3);

/* ── what each kind of step lays out ── */
const begin = {
  cut(s) {
    now.sheet = T.sheet(floor);
    now.lines = outlines(s.piece).map((o) => cutLine(o));
    now.folds = folds(s.piece);
    now.sheet.draw(now.lines, now.folds);
  },
  punch() {
    now.punched = [false, false, false, false];
    now.wheels = now.punched.map((_, k) => {
      const flat = T.group("flat", floor, V((k - 1.5) * 5, 0.14 + CARD, 0));
      flat.rotation.x = Math.PI / 2;
      T.wheel(flat, { punch: k }, { hole: false, cross: true });
      return flat;
    });
  },
  place(s) {
    const n = s.things.length;
    now.loose = s.things.map((id, i) => {
      const t = makeThing(id, truck, { thing: id }), big = id === "bed" || id === "cab";
      const low = id.startsWith("wheel") ? WHEEL : /^(straw|axle)/.test(id) ? 0.45 : id === "bed" ? 0.35 : id === "cab" ? 5.1 : 1.1;
      t.id = id;
      t.home = onTruck(V((i - (n - 1) / 2) * (id.startsWith("wheel") ? 4.6 : 6.5), low, big ? -9.2 : -7.4));
      t.node.position = t.home.clone();
      return t;
    });
    // where each belongs, faintly
    now.marks = s.things.map((id) => {
      const g = put(id);
      g.node.getChildMeshes().forEach((x) => { x.isPickable = false; x.visibility = 0.22; });
      return g.node;
    });
  },
  glue(s) {
    const blobs = state.glue[s.joint] ||= SPOTS[s.joint].map(() => false);
    now.rings = SPOTS[s.joint].map((p, i) => (blobs[i] ? null : T.ringAt(V(...p), truck, { spot: i })));
  },
  screw() {
    now.turns = SCREWS.map(() => 0);
    now.screws = SCREWS.map((p, i) => {
      const n = T.screw(truck, { screw: i });
      n.position = V(p[0], p[1] - 0.8, p[2]);
      n.rotation.x = Math.PI;
      return n;
    });
  },
  gears() {
    Object.keys(GEARS).forEach((k, i) => {
      const n = T.group("pair", rig, V((i ? 1 : -1) * 4.6, 0.4, -7.6)), g = GEARS[k], meta = { gears: k };
      n.rotation.x = Math.PI / 2;
      T.gear(g.motor, n, meta).position.x = -1.5;
      T.gear(g.axle, n, meta).position.x = 0.5;
      T.box(6, 4, 0.3, V(0, 0, 0.2), T.mat("#ffffff", { alpha: 0.01 }), n, meta).visibility = 0.01;
    });
  },
  strip() {
    now.bare = [0, 1, 2].map(() => [false, false]);
    now.loose = now.bare.map((b, k) => { const n = T.looseWire(k, rig, b); n.position = V(0, 0.14, -5.8 - k * 2.2); return n; });
  },
  wire() {
    const hex = { bp: "#d62828", m1: "#d62828", bn: "#343a40", m2: "#343a40", s1: "#1c6fd1", s2: "#1c6fd1" };
    for (const [k, t] of Object.entries(TERMINALS)) T.ringAt(V(...t.at).add(V(0, -0.25, 0)), truck, { term: k }, 0.62, hex[k]);
    drawWires();
  },
  fold(s) {
    truck.setEnabled(false); // the mat to itself
    now.net = T.net(s.piece, rig, (i) => ({ flap: i }));
    now.net.node.position = V(0, 0.35, -1);
    now.up = [false, false, false, false];
  },
  test() { restart(); },
};
function drawWires() {
  now.cords?.forEach((c) => c.dispose());
  now.cords = state.wires.map((w, i) => cordFor(w, i, { wire: i }));
  stage.wake();
}

/* ── from step to step ── */
function finish(words) {
  if (busy) return;
  busy = true;
  say(words, "good");
  drawCard();
  setTimeout(() => { busy = false; next(); }, 1100);
}
function next() {
  state.at = Math.max(state.at + 1, state.back ?? 0); // after going back to mend something, straight to where we were
  delete state.back;
  state.top = Math.max(state.top, state.at);
  keep();
  go();
}
/* back to a step to do it again, and then return to here */
function mend(id) {
  state.back = state.at;
  state.at = stepAt(id);
  keep();
  go();
}
let wasUp = null; // which way up the truck was last seen
function go() {
  const s = step(), was = wasUp;
  build();
  if (rig.isEnabled() && truck.isEnabled()) wasUp = !!s.up;
  if (s.tool === "hand" && tool !== "hand") pickTool("hand", true); // the last tool is put down by itself
  // it is turned over in front of you
  if (was !== null && mode() === "build" && truck.isEnabled() && was !== !!s.up) {
    const to = s.up ? 0 : Math.PI, h = truck.position.y;
    move(0.8, (k) => {
      const e = ease(k);
      truck.rotation.x = Math.PI - to + (2 * to - Math.PI) * e;
      truck.position.y = h * e + Math.sin(e * Math.PI) * 5;
    }, () => poseTruck(!!s.up));
  }
  say(tool === s.tool || s.kind === "test" ? s.say : `Pick up ${TOOL_NAMES[s.tool]}. ${s.say}`);
  held?.setEnabled(false);
  drawCard();
  drawKeys();
}
function wrongTool() {
  const s = step();
  if (tool === s.tool) return false;
  say(`This needs ${TOOL_NAMES[s.tool]}. Pick it up from the tools.`, "warn");
  return true;
}

/* ── cutting ── */
const sheetPoint = (e) => stage.onPlane(e, V(0, 1, 0), V(0, 0.14 + CARD, 0));
function cutWith(e, starts) {
  const s = step(), p = sheetPoint(e);
  if (!p) return;
  const reach = e.pointerType === "touch" ? 0.95 : 0.7;
  const near = (l) => Math.min(...l.at.map((q) => Math.hypot(q[0] - p.x, q[1] - p.z)));
  const l = now.lines.reduce((a, b) => (near(b) < near(a) ? b : a));
  if (starts || now.line !== l) l.last = -1;
  now.line = l;
  if (cutTo(l, p.x, p.z, reach)) { now.sheet.draw(now.lines, now.folds); stage.wake(); }
  if (cutShare(l) >= 0.96 && !l.through) {
    l.through = true;
    l.cut.fill(1);
    now.sheet.draw(now.lines, now.folds);
    if (now.lines.some((x) => !x.through)) return say("That one is through. Now the other circle.", "good");
  }
  if (now.lines.every((x) => x.through)) {
    const neat = now.lines.reduce((a, x) => a + neatness(x, reach), 0) / now.lines.length;
    state.neat[s.piece] = neat;
    finish(neat > 0.75 ? "A lovely clean cut. It lifts straight out." : neat > 0.5 ? "It is cut out. A bit wavy here and there, but it will do." : "It is out, with rough edges. Go slower next time and watch the line.");
    const sheet = now.sheet.node;
    return move(0.9, (k) => { sheet.position.y = 0.14 + ease(k) * 1.6; sheet.rotation.y = ease(k) * 0.1; });
  }
  if (l.last < 0) say("The blade is off the line. Bring it back to the pencil mark.", "warn");
  else if ($("message").dataset.tone === "warn") say(s.say);
}

/* ── putting a thing on the truck ── */
const DONE = { straws: "Both straws are in place.", axles: "They spin freely in their straws.", wheels: "Four wheels on.", motor: "The motor sits beside the back axle.", power: "Battery and switch are stuck down.", bed: "The bed is on. It still needs glue.", cab: "That looks like a truck. Now glue it." };
function carryThing(t, e) {
  const p = stage.onPlane(e, V(0, 1, 0), inWorld(t.at));
  if (p) { t.node.position = onTruck(p); stage.wake(); }
}
function dropThing(t) {
  // any empty place of the same kind will do: a wheel is a wheel
  const kindOf = (id) => id.replace(/\d$/, ""), at = t.node.position;
  const away = (id) => Math.hypot(PLACES[id][0] - at.x, PLACES[id][2] - at.z);
  const free = step().things.filter((id) => kindOf(id) === kindOf(t.id) && !now.loose.some((o) => o.on === id)).sort((a, b) => away(a) - away(b));
  if (!free.length || away(free[0]) > (t.id === "bed" || t.id === "cab" ? 4 : 2.6)) {
    glide(t.node, t.home);
    return say(`Not there. Drag the ${THING_NAMES[t.id] || "wheel"} onto its faint mark on the truck.`, "warn");
  }
  t.on = free[0];
  const to = V(...PLACES[t.on]);
  t.node.position = to.add(V(0, step().up ? 1.2 : -1.2, 0));
  glide(t.node, to, 0.25);
  now.marks[step().things.indexOf(t.on)].setEnabled(false);
  drawCard();
  if (now.loose.every((o) => o.on)) finish(DONE[step().id]);
}

/* ── glue ── */
function glueAt(i) {
  const s = step(), blobs = state.glue[s.joint];
  if (blobs[i]) return;
  blobs[i] = true;
  now.rings[i]?.dispose(false, false);
  const b = T.blob(V(...SPOTS[s.joint][i]), truck), full = b.scaling.clone();
  move(0.3, (k) => { b.scaling = full.scale(0.15 + 0.85 * ease(k)); });
  keep();
  drawCard();
  if (blobs.every(Boolean)) finish("Glued all the way along. That will hold.");
}

/* ── wires ── */
let line = null; // the one being stretched from a terminal
function joinWire(from, to) {
  if (!to || to === from) return say(to ? "Drag it to a different terminal." : "Let go on another terminal to join them.", "warn");
  if (state.wires.some(([a, b]) => (a === from && b === to) || (a === to && b === from))) return say("Those two are joined already.");
  if (state.wires.length >= 3) return say("All three wires are used. Tap one to take it off first.", "warn");
  state.wires.push([from, to]);
  keep();
  drawWires();
  drawCard();
  const r = drive(state.wires), off = drive(state.wires, false);
  if (r.short || off.short) return say("Short circuit! The battery's + runs straight to its −, past the motor. It gets hot and goes flat. Tap that wire to take it off.", "warn");
  if (r.spin && off.spin) return say("The motor runs, but the switch cannot stop it: the current goes round without it. Put the switch in the loop.", "warn");
  if (r.spin) return say("A complete loop, with the switch in it. Press the arrow to go on.", "good");
  const stuck = state.wires.length === 3;
  say(`Joined ${TERMINALS[from].name} to ${TERMINALS[to].name}.${stuck ? " But it is not a whole loop yet. Follow it round from + to −." : ""}`, stuck ? "warn" : "info");
}

/* ── the pointer on the bench ── */
let down = null;
/* a terminal can be reached even when a wire lies over it */
function terminalAt(e) {
  const r = $("bench").getBoundingClientRect();
  return stage.scene.pick(e.clientX - r.left, e.clientY - r.top, (m) => !!m.metadata?.term && m.isEnabled())?.pickedMesh?.metadata.term || null;
}
const press = {
  punch(hit) {
    if (hit.punch === undefined || wrongTool() || now.punched[hit.punch]) return;
    now.punched[hit.punch] = true;
    const was = now.wheels[hit.punch], n = T.group("flat", floor, was.position.clone());
    was.dispose(false, false);
    n.rotation.x = Math.PI / 2;
    T.wheel(n, null);
    stage.cast(n);
    stage.wake();
    drawCard();
    if (now.punched.every(Boolean)) finish("Four wheels, each with its hole in the middle.");
  },
  place(hit, start) {
    const t = hit.thing && now.loose.find((o) => o.id === hit.thing);
    if (t && !t.on && !wrongTool()) start({ thing: t });
  },
  glue(hit, start) {
    if (hit.spot === undefined || wrongTool()) return;
    start({ glue: true });
    glueAt(hit.spot);
  },
  screw(hit, start) { if (hit.screw !== undefined && !wrongTool()) start({ screw: hit.screw }); },
  gears(hit) {
    if (!hit.gears || wrongTool()) return;
    state.gears = hit.gears;
    fitGears(hit.gears);
    keep();
    const g = GEARS[hit.gears];
    say(`${g.name}: ${g.what}. Happy with them? Press the arrow.`, "good");
    drawCard();
  },
  strip(hit) {
    if (!hit.end || wrongTool()) return;
    const [k, i] = hit.end.split(":").map(Number);
    if (now.bare[k][i]) return;
    now.bare[k][i] = true;
    const at = now.loose[k].position.clone();
    now.loose[k].dispose(false, false);
    now.loose[k] = T.looseWire(k, rig, now.bare[k]);
    now.loose[k].position = at;
    stage.cast(now.loose[k]);
    stage.wake();
    drawCard();
    if (now.bare.flat().every(Boolean)) finish("Bright bare copper at every end.");
  },
  wire(hit, start, e) {
    const term = terminalAt(e);
    if ((!term && hit.wire === undefined) || wrongTool()) return;
    if (term) return start({ term });
    state.wires.splice(hit.wire, 1);
    keep();
    drawWires();
    drawCard();
    say("That wire is off.");
  },
  fold(hit) {
    if (!(hit.flap >= 0) || now.up[hit.flap] || wrongTool()) return;
    now.up[hit.flap] = true;
    move(0.45, (k) => now.net.fold(hit.flap, ease(k)));
    drawCard();
    if (now.up.every(Boolean)) finish("Folded into a box.");
  },
};
function pointerDown(e) {
  if (!stage || e.button > 0 || busy) return;
  const s = step(), start = (what) => { down = what; stage.hold(true); };
  if (s.kind === "cut") {
    if (wrongTool()) return;
    start({ cut: true });
    return cutWith(e, true);
  }
  press[s.kind]?.(stage.under(e) || {}, start, e);
}
function pointerMove(e) {
  if (!stage) return;
  followTool(e);
  if (!down || busy) return;
  if (down.cut) cutWith(e, false);
  else if (down.thing) carryThing(down.thing, e);
  else if (down.glue) { const h = stage.under(e); if (h?.spot !== undefined) glueAt(h.spot); }
  else if (down.term) {
    const from = V(...TERMINALS[down.term].at), p = stage.onPlane(e, V(0, 1, 0), inWorld(from.add(V(0, -0.6, 0))));
    line?.dispose();
    line = p ? T.cord(from, onTruck(p), T.WIRES[state.wires.length] || "#868e96", truck, null, -0.8) : null;
    if (line) line.isPickable = false;
    stage.wake();
  }
}
function pointerUp(e) {
  if (!down) return;
  const d = down;
  down = null;
  stage.hold(false);
  if (now.line) now.line.last = -1;
  if (d.thing) dropThing(d.thing);
  if (d.term) {
    line?.dispose();
    line = null;
    stage.wake();
    joinWire(d.term, e.type === "pointerup" ? terminalAt(e) : null);
  }
}
/* the tool in the hand goes where the pointer is */
function followTool(e) {
  if (!held) return;
  const c = $("bench"), r = c.getBoundingClientRect();
  const show = e.pointerType !== "touch" && (e.target === c || !!down) && mode() !== "test";
  held.setEnabled(show);
  if (!show) return;
  const p = mode() === "cut" ? sheetPoint(e) : stage.scene.pick(e.clientX - r.left, e.clientY - r.top, (m) => m.isPickable && m.isEnabled())?.pickedPoint;
  if (p) { held.position.copyFrom(p); stage.wake(); }
}
function pickTool(id, quiet = false) {
  tool = id;
  held?.dispose(false, false);
  held = id === "hand" ? null : T.tool(id, null);
  held?.setEnabled(false);
  for (const b of $("tray").querySelectorAll("[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === id));
  $("bench").style.cursor = held ? "none" : "";
  const s = step();
  if (!quiet && s.kind !== "test") say(id === s.tool ? s.say : `You have ${TOOL_NAMES[id]}. This step needs ${TOOL_NAMES[s.tool]}.`, id === s.tool ? "info" : "warn");
  drawCard();
}

/* ── the drive ── */
const count = (j) => { const b = state.glue[j] || []; return [b.filter(Boolean).length, b.length || 1]; };
const share = (j) => count(j)[0] / count(j)[1];
const setup = () => ({
  spin: on ? drive(state.wires).spin : 0, gear: state.gears || "fast", load: state.load,
  glue: { bed: share("bed"), cab: share("cab") }, round: state.neat.wheels ?? 0.8,
});
let power = null; // the setup for this run, worked out when the switch is pressed
function restart() {
  on = false;
  run = newRun();
  if (now.fallen) { sweep(); build(); return; } // the truck is put together again (build comes back here)
  now.blocks?.forEach((b) => b.dispose());
  now.blocks = Array.from({ length: state.load }, (_, k) => {
    const b = T.block(k, truck);
    b.position = V(-6.6 + (k % 3) * 2.8, CARD * 1.5 + 0.87, k < 3 ? -1.35 : 1.35);
    return b;
  });
  stage.cast(rig);
  now.switch?.set(false);
  power = setup();
  ride(0);
  drawKeys();
}
function ride(dt) {
  const t = power, what = dt ? roll(run, dt, t) : null;
  const back = ground(run.x + AXLE.x[0]), front = ground(run.x + AXLE.x[1]);
  rig.position.x = run.x;
  truck.position.y = STAND + 0.07 + (back + front) / 2 + (1 - t.round) * 0.22 * Math.sin(run.turned);
  truck.rotation.z = run.lean || 0;
  now.axles.forEach((a) => { a.rotation.z = -run.turned; });
  now.motor.shaft.rotation.z = run.turned * GEARS[t.gear].ratio;
  stage.camera.target.x = VIEWS.test.target[0] + run.x;
  stage.camera.target.y = VIEWS.test.target[1] + (back + front) / 4;
  const dash = $("dash");
  if (dash) dash.textContent = `${Math.abs(run.v).toFixed(0)} cm/s   ${Math.max(0, run.x).toFixed(0)} cm`;
  for (const id of passed(run, t)) if (!state.done.includes(id)) { state.done.push(id); keep(); drawTests(); }
  if (what === "bed" || what === "cab") fall(what);
  if (what === "back") { flip(false); say("It has run backwards to the end of the road. The current goes through the motor the other way round: turn the truck over and swap the motor's two wires.", "warn"); }
  if (what === "stall") say(t.load ? "It has stalled: the load is too heavy for these gears on this slope. Try the strong gears, or take some blocks off." : "It has stalled: not enough push for the slope. Try the strong gears.", "warn");
  if (what === "flag") {
    flip(false);
    const whole = !run.lost.cab && !run.lost.bed;
    say(!whole ? "It reached the flag, but not in one piece. Glue it better and go again."
      : `It is at the flag${state.load ? `, carrying ${Math.round(state.load * LOAD.each * 1000)} g` : ""}! ${state.load >= 4 ? "That is a proper truck." : "Now load it up and try again."}`, whole ? "good" : "warn");
  }
}
function flip(to) {
  on = to;
  power = setup();
  now.switch?.set(on);
  drawKeys();
}
/* a badly glued piece comes off and lands beside the track, with whatever was in it */
function fall(id) {
  now.fallen = true;
  const off = id === "bed" ? [now.bed.node, ...now.blocks] : [now.cab.node];
  if (id === "bed") now.blocks = [];
  off.forEach((x, i) => {
    x.setParent(null);
    const q = x.rotationQuaternion ? x.rotationQuaternion.toEulerAngles() : x.rotation.clone(), from = x.position.clone();
    x.rotationQuaternion = null;
    const side = i % 2 ? 1 : -1, to = V(from.x + i * 1.7 - 2, 1 + (i ? 0 : 0.8), side * (8 + i));
    now.litter = [...(now.litter || []), x];
    move(0.7, (k) => {
      x.position = B.Vector3.Lerp(from, to, k);
      x.position.y += Math.sin(k * Math.PI) * 2.5;
      x.rotation = V(q.x + side * k * 1.3, q.y, q.z + k * 0.5);
    });
  });
  say(`The ${id === "bed" ? "load bed" : "cab"} has shaken off! It had too little glue. Take it back and glue it properly.`, "warn");
  drawKeys();
}
const sweep = () => { now.litter?.forEach((n) => n.dispose(false, false)); now.litter = []; };

/* ── the card, the tests and the keys ── */
function progress() {
  const s = step(), of = (list) => [list?.filter(Boolean).length || 0, list?.length || 1];
  switch (s.kind) {
    case "punch": return of(now.punched);
    case "place": return of(now.loose?.map((o) => o.on) || s.things.map(() => 0));
    case "glue": return of(state.glue[s.joint]);
    case "screw": return of(now.turns?.map((t) => t >= 1));
    case "strip": return of(now.bare?.flat());
    case "fold": return of(now.up);
    case "wire": return [state.wires.length, 3];
    default: return null;
  }
}
/* may we go on? Glue can be skimped (the track will tell); the rest must be done */
function ready() {
  const s = step();
  if (s.kind === "glue") return (state.glue[s.joint] || []).some(Boolean);
  if (s.kind === "gears") return !!state.gears;
  if (s.kind === "wire") return !!drive(state.wires).spin && !drive(state.wires, false).spin;
  return false;
}
function drawCard() {
  const s = step(), p = progress(), test = s.kind === "test";
  $("card").innerHTML = `
    <p class="mk-n"><b>Step ${state.at + 1} of ${STEPS.length}</b>${p && p[1] > 1 ? `<span>${p[0]} of ${p[1]}</span>` : ""}</p>
    <h2 class="cb-sub">${s.title}</h2>
    <p>${s.say}</p>
    ${s.why ? `<p class="mk-why">${s.why}</p>` : ""}
    ${test ? `<p class="mk-dash" id="dash">0 cm/s   0 cm</p>` : `<div class="mk-nav"><span class="mk-bar" aria-hidden="true"><i style="width:${Math.round((state.at / (STEPS.length - 1)) * 100)}%"></i></span><button type="button" class="pp-plain cb-pview" id="onward" aria-label="Next step" data-tip="Next step"${ready() && !busy ? "" : " disabled"}>${UI.arrowRight(18)}</button></div>`}`;
  for (const b of $("tray").querySelectorAll("[data-tool]")) b.classList.toggle("is-wanted", !test && b.dataset.tool === s.tool && tool !== s.tool);
}
function drawTests() {
  $("challenges").innerHTML = TESTS.map((c) => `<li class="${state.done.includes(c.id) ? "is-done" : ""}">${c.title}</li>`).join("");
}
function drawKeys() {
  const test = step().kind === "test";
  for (const id of ["run", "again", "load", "swap", "rewire"]) $(id).hidden = !test;
  face("run", on ? UI.pause : UI.play, on ? "Switch it off" : "Switch it on");
  $("run").setAttribute("aria-pressed", String(on));
  $("reglue").hidden = !test || (holds(...count("bed")) && holds(...count("cab")));
}
$("card").addEventListener("click", (e) => { if (e.target.closest("#onward") && ready() && !busy) next(); });
$("tray").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (b && T) pickTool(b.dataset.tool); });

$("run").addEventListener("click", () => {
  if (!run) return;
  if (!on && (run.home || run.stuck > 1 || run.x <= -8 || now.fallen)) restart();
  flip(!on);
  if (!on) return say("Switched off. It rolls to a stop.");
  const back = power.spin < 0;
  say(back ? "It is going backwards! The current goes through the motor the other way round. Turn the truck over and swap the motor's two wires." : "Off it goes.", back ? "warn" : "info");
});
$("again").addEventListener("click", () => { restart(); say("Back at the start line."); });
$("load").addEventListener("click", () => {
  state.load = state.load >= LOAD.most ? 0 : state.load + 1;
  keep();
  restart();
  say(state.load ? `${state.load} block${state.load > 1 ? "s" : ""} in the bed: ${Math.round(state.load * LOAD.each * 1000)} g.` : "The bed is empty.");
});
$("swap").addEventListener("click", () => {
  state.gears = state.gears === "fast" ? "strong" : "fast";
  keep();
  restart();
  fitGears(state.gears);
  const g = GEARS[state.gears];
  say(`${g.name}: ${g.what}.`);
});
$("rewire").addEventListener("click", () => { sweep(); mend("wire"); });
$("reglue").addEventListener("click", () => { sweep(); mend(`glue-${holds(...count("cab")) ? "bed" : "cab"}`); });
$("clear").addEventListener("click", () => {
  if (!stage || (state.top && !confirm("Start a new truck? This one will be taken apart."))) return;
  state = { ...fresh(), done: state.done };
  sweep();
  keep();
  go();
});

/* ── My projects ── */
const TRUCK_SVG = `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M3 12h25v15H3z" fill="#c9995f" stroke="#8a5f33" stroke-width="2"/><path d="M31 8h10l4 9v10H31z" fill="#dfb783" stroke="#8a5f33" stroke-width="2" stroke-linejoin="round"/><path d="M34 11h6l3 6h-9z" fill="#9fd8f0"/><path d="M3 27h42v3H3z" fill="#8a5f33"/><circle cx="12" cy="31" r="5.5" fill="#c9995f" stroke="#2a2723" stroke-width="2"/><circle cx="37" cy="31" r="5.5" fill="#c9995f" stroke="#2a2723" stroke-width="2"/><circle cx="12" cy="31" r="1.4" fill="#2a2723"/><circle cx="37" cy="31" r="1.4" fill="#2a2723"/></svg>`;
let warned = "", savedAs = "";
$("mine").addEventListener("click", async () => {
  const { openMyWorkbooks } = await import("/utils/components/workbook/myworkbooks.js");
  const { done, ...mine } = state, me = JSON.stringify(mine); // the tests passed belong to the maker, not the truck
  openMyWorkbooks({
    wb: "maker-workshop", wbName: "Maker Workshop", store: KEY, settings: () => me, count: () => state.top + 1,
    as: {
      title: "My projects", one: "project", many: "projects", counts: ["step", "steps"], icon: TRUCK_SVG, name: step().kind === "test" ? "My cardboard truck" : "",
      saved: () => { savedAs = me; },
      open(file) {
        let was;
        try { was = JSON.parse(file.settings); } catch { was = null; }
        if (!STEPS[was?.at]) return "That project could not be read.";
        if (state.top && savedAs !== me && warned !== file.id) {
          warned = file.id;
          return "The truck on your table has not been saved, and this would replace it. Save it first, or open this one again to go ahead.";
        }
        state = { ...fresh(), ...was, done };
        savedAs = file.settings;
        sweep();
        keep();
        go();
        return "";
      },
    },
  });
});

/* ── off we go ── */
function tick(dt) {
  let alive = false;
  for (const t of [...tweens]) {
    alive = true;
    t.t += dt / t.secs;
    t.go(Math.min(1, t.t));
    if (t.t >= 1) { tweens = tweens.filter((x) => x !== t); t.end?.(); }
  }
  if (down?.screw !== undefined && now.turns && !busy) {
    alive = true;
    const i = down.screw;
    if (now.turns[i] < 1) {
      now.turns[i] = Math.min(1, now.turns[i] + dt / 1.1);
      now.screws[i].position.y = SCREWS[i][1] - 0.8 * (1 - now.turns[i]);
      now.screws[i].rotation.y += dt * 9;
      if (held) held.rotation.y += dt * 9;
      if (now.turns[i] >= 1) {
        drawCard();
        if (now.turns.every((t) => t >= 1)) finish("Both screws are tight. The motor cannot move.");
        else say("Tight. Now the other one.", "good");
      }
    }
  }
  if (step().kind === "test" && run && (on || Math.abs(run.v) > 0.05)) {
    alive = true;
    for (let k = 0, n = Math.max(1, Math.ceil(dt / 0.02)); k < n; k++) ride(dt / n);
  }
  return alive;
}
for (const [id, icon, name] of [["again", UI.undo, "Back to the start line"], ["load", UI.box, "Put a block in the bed"], ["swap", UI.gear, "Change the gears"],
  ["rewire", UI.circuit, "Turn it over and change the wires"], ["reglue", UI.droplet, "Glue the body again"], ["mine", UI.folder, "My projects"]]) face(id, icon, name);
drawTests();
drawCard();
drawKeys();
stage = await startShell(KEY, (Babylon) => {
  B = Babylon;
  const s = createStage($("bench"), B, { view: () => VIEWS[mode()] });
  V = s.V;
  return s;
});
if (stage) {
  face("clear", UI.trash, "Start a new truck");
  T = createThings(stage);
  stage.onTick(tick);
  $("bench").addEventListener("pointerdown", pointerDown);
  window.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", pointerUp);
  pickTool("hand", true);
  go();
  await paintTray(stage, (id) => ({ build: (n) => { T.tool(id, n); }, up: 3, radius: 10, beta: 1.15 }));
  document.body.dataset.ready = "1";
}
