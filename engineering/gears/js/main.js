/* Gear Bench: put gears on the pegboard, run the motor, see what turns. */
import { UI } from "/utils/components/ui-icons.js";
import { createStage } from "../../shared/stage.js";
import { $, say, face, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { createBits, woodPaint } from "../../shared/bits.js";
import { createMasses, DISC } from "../../shared/masses.js";
import { radius, snap, solve, BOARD, CHALLENGES } from "./gears.js";

const KEY = "gear-bench";
const COLOURS = { 8: "#d62828", 16: "#f2b705", 24: "#1c6fd1", 40: "#2f9e44" };
/* The motor and the train it drives. It speeds up until its push is used up by
   friction; every gear it has to turn adds inertia (a big gear far more than a
   small one), so a heavy train takes longer to get going and runs on a moment
   when it stops. Units: turns of the motor gear a second. */
const MOTOR = { free: 0.25, push: 2, own: 1, rub: 0.04 };
const heft = (teeth) => 0.1 * (teeth / 16) ** 4; // a disc's inertia grows as its radius to the fourth
const scrub = (teeth) => 0.05 * (teeth / 16); // and a big gear rubs more
const TOP = 0.8; // the face of the pegboard
const IDLE = "Drag a gear close to another and their teeth snap together. Tap a gear to put the motor on it.";

let gears = [], motor = null, nextId = 1, running = false, way = 1;
let winchSaved = null, weightsSaved = [];
let done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) ({ gears, motor, nextId } = saved, done = new Set(saved.done), winchSaved = saved.winch || null, weightsSaved = saved.weights || []);
} catch { /* a fresh board */ }

let stage = null, res = solve(gears, motor), turned = 0, rotors = [], drawn = null, motorNode = null, lamp = null;
let pace = 0, shake = 0; // the motor's speed, and how hard a jammed train is shuddering
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ gears, motor, nextId, winch, weights, done: [...done] })); } catch { /* not kept */ }
};

/* ── the models ──────────────────────────────────────────────── */
function wheel(teeth, parent, meta) {
  const { B, V, models } = stage;
  const r = radius(teeth), tip = r + 0.2, root = r - 0.28;
  /* each tooth: curved flanks (a tooth is as wide as its gap at the pitch circle,
     narrower at the tip), a rounded top, and a rounded hollow between teeth */
  const half = (t) => 0.3 + 0.004 * t - 0.154 * t * t; // of one tooth's turn, t: root 0 → tip 1
  const ring = [];
  const at = (k, frac, rr) => {
    const a = (k + frac) * Math.PI * 2 / teeth;
    ring.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  };
  for (let k = 0; k < teeth; k++) {
    for (let s = 0; s <= 5; s++) at(k, -half(s / 5), root + (tip - root) * s / 5);
    at(k, -0.07, tip + 0.03);
    at(k, 0.07, tip + 0.03);
    for (let s = 5; s >= 0; s--) at(k, half(s / 5), root + (tip - root) * s / 5);
    at(k, 0.42, root - 0.04);
    at(k, 0.5, root - 0.06);
    at(k, 0.58, root - 0.04);
  }
  const P = [0, 0.6, 0], N = [0, 1, 0], I = [];
  ring.forEach(([x, z]) => { P.push(x, 0.6, z); N.push(0, 1, 0); });
  ring.forEach((_, i) => I.push(0, 1 + i, 1 + (i + 1) % ring.length));
  ring.forEach(([x, z], i) => {
    const [x2, z2] = ring[(i + 1) % ring.length];
    const len = Math.hypot(x2 - x, z2 - z), n = P.length / 3;
    const nx = (z2 - z) / len, nz = (x - x2) / len;
    P.push(x, 0, z, x2, 0, z2, x2, 0.6, z2, x, 0.6, z);
    for (let k = 0; k < 4; k++) N.push(nx, 0, nz);
    I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const body = new B.Mesh("gear", stage.scene);
  Object.assign(new B.VertexData(), { positions: P, normals: N, indices: I }).applyToMesh(body);
  // anodised aluminium: the colour is in the metal, with a satin machined sheen
  const plastic = models.mat(COLOURS[teeth], { metal: 0.65, rough: 0.3 });
  plastic.backFaceCulling = false;
  body.material = plastic;
  body.metadata = meta;
  body.parent = parent;
  const disc = (d, h, at, material, tess = 28) => {
    const m = B.MeshBuilder.CreateCylinder("c", { diameter: d, height: h, tessellation: tess }, stage.scene);
    m.position = at;
    m.material = material;
    m.metadata = meta;
    m.parent = parent;
    return m;
  };
  const dark = models.mat("#4a3826", { rough: 0.8 }); // the hardboard seen through the holes
  // the holes moulded out of the web, a raised boss and the brass axle
  const holes = teeth >= 24 ? 6 : teeth >= 16 ? 4 : 0;
  for (let k = 0; k < holes; k++) {
    const a = (k + 0.5) * Math.PI * 2 / holes, at = r * 0.56;
    disc(r * (holes === 6 ? 0.34 : 0.42), 0.02, V(Math.cos(a) * at, 0.605, Math.sin(a) * at), dark);
    disc(r * (holes === 6 ? 0.34 : 0.42) + 0.06, 0.012, V(Math.cos(a) * at, 0.6, Math.sin(a) * at), models.mat("#e4e7eb", { metal: 0.95, rough: 0.22 }));
  }
  // the turned boss, a bright chamfer round its edge, the steel shaft through its bore,
  // and the grub screw that locks it to the shaft
  const boss = Math.min(1.3, r * 0.9);
  disc(boss, 0.2, V(0, 0.68, 0), plastic, 40);
  disc(boss + 0.06, 0.04, V(0, 0.78, 0), models.mat("#e4e7eb", { metal: 0.95, rough: 0.22 }), 40);
  disc(0.42, 0.5, V(0, 0.9, 0), models.mat("#b9bec6", { metal: 0.95, rough: 0.25 }), 24);
  if (teeth > 8) {
    const grub = disc(0.2, 0.3, V(boss / 2 - 0.08, 0.68, 0), models.mat("#2a2b2f", { metal: 0.8, rough: 0.4 }), 6);
    grub.rotation.z = Math.PI / 2;
  }
  // the lightening holes go right through, so the pegboard shows in them
  // a white spot, so that the turning can be followed
  disc(0.3, 0.03, V(r - 0.62, 0.615, 0), models.mat("#ffffff", { rough: 0.5 }));
}

const place = (node, g) => node.position.set(g.x, TOP + 0.12 + g.layer * 0.75, g.y);

/* A small DC motor standing on the top gear of its axle, wired back to a switch
   box at the board's corner. It does not turn: its shaft does. */
function motorAt(g, parent) {
  const { B, V, models } = stage;
  const meta = { id: g.id };
  const node = new B.TransformNode("motor", stage.scene);
  node.parent = parent;
  const onDrum = winch && winch.x === g.x && winch.y === g.y; // it stands on top of the drum
  const up = onDrum ? DRUM.base + DRUM.h - 0.62 : TOP + 0.12 + Math.max(...gears.filter((o) => o.x === g.x && o.y === g.y).map((o) => o.layer)) * 0.75;
  node.position.set(g.x, up, g.y);
  const can = (d, h, y, material) => {
    const m = B.MeshBuilder.CreateCylinder("can", { diameter: d, height: h, tessellation: 32 }, stage.scene);
    m.position = V(0, y, 0);
    m.material = material;
    m.metadata = meta;
    m.parent = node;
    return m;
  };
  const steel = models.mat("#cfd3d9", { metal: 0.9, rough: 0.28 });
  can(0.3, 0.5, 0.95, steel); // the shaft into the axle
  can(1.0, 0.16, 1.25, models.mat("#e0b550", { metal: 0.9, rough: 0.3 })); // the bearing boss
  can(1.6, 1.7, 2.1, steel);
  can(1.64, 0.5, 2.25, models.mat("#d62828", { rough: 0.4 })); // its label band
  can(1.5, 0.3, 3.05, models.mat("#1c1b20", { rough: 0.5 })); // the end cap
  // two wires from the cap to the switch box
  const box = V(-BOARD.x - 0.4 - g.x, 0.9 - up, BOARD.y + 0.4 - g.y);
  [["#d62828", -0.3], ["#17161a", 0.3]].forEach(([colour, side]) => {
    const from = V(side, 3.2, 0), to = box.add(V(side, 0, 0));
    const path = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      path.push(V(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * 2.2, from.z + (to.z - from.z) * t));
    }
    const wire = B.MeshBuilder.CreateTube("wire", { path, radius: 0.07, tessellation: 8 }, stage.scene);
    wire.material = models.mat(colour, { rough: 0.5 });
    wire.parent = node;
    wire.isPickable = false;
  });
  return node;
}

/* the switch box: a battery holder with a light that shows the motor has power */
function switchBox() {
  const { B, V, models } = stage;
  const at = V(-BOARD.x - 0.4, TOP + 0.5, BOARD.y + 0.4);
  const lid = models.painted("battbox", 512, 320, (g, w, h) => {
    g.fillStyle = "#26262c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#3b3b44";
    g.lineWidth = 6;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#e9e6dc";
    g.font = "700 64px 'JetBrains Mono', monospace";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText("6 V", 40, h * 0.34);
    g.font = "600 30px 'JetBrains Mono', monospace";
    g.fillText("4 × AA   MOTOR", 40, h * 0.62);
    g.fillStyle = "#d62828";
    g.fillText("+", w - 70, h * 0.8);
  }, { rough: 0.5 });
  const shell = models.slab(2.6, 1.6, 1.0, 0.12, { side: models.mat("#2b2b31", { rough: 0.5 }), top: lid, at: V(at.x, TOP, at.z), bevel: 0.06 });
  for (const m of [shell.sides, shell.cap]) { m.isPickable = false; m.receiveShadows = true; }
  // a chrome toggle on a black bush
  bits.cyl(0.36, 0.12, V(at.x - 0.75, TOP + 1.06, at.z), models.mat("#111", { rough: 0.4 }), null, null).isPickable = false;
  const lever = bits.cyl(0.1, 0.45, V(at.x - 0.75, TOP + 1.3, at.z - 0.05), models.mat("#d9dde2", { metal: 0.95, rough: 0.2 }), null, null);
  lever.isPickable = false;
  lever.rotation.x = -0.35;
  switchBox.lever = lever;
  lamp = models.box(0.4, 0.14, 0.4, V(-BOARD.x + 0.4, TOP + 1.07, BOARD.y + 0.4), models.mat("#3a5a3f", { rough: 0.4 }));
  lamp.metadata = null;
  lamp.isPickable = false;
  lamp.setOn = (on) => {
    lamp.material = on ? models.mat("#4dff88", { glow: 1 }) : models.mat("#3a5a3f", { rough: 0.4 });
    switchBox.lever.rotation.x = on ? 0.35 : -0.35; // the toggle flicks over
  };
}

/* how fast, said over each gear */
const tags = new Map();
function tag(text, at, parent) {
  const { B } = stage;
  if (!tags.has(text)) {
    const tex = new B.DynamicTexture("tag", { width: 256, height: 96 }, stage.scene, true);
    const g = tex.getContext();
    g.fillStyle = "#fffdf8";
    g.fillRect(0, 0, 256, 96);
    tex.drawText(text, null, 68, "700 56px 'JetBrains Mono', monospace", "#17161a", null);
    const m = new B.StandardMaterial("tagMat", stage.scene);
    m.emissiveTexture = tex;
    m.disableLighting = true;
    tags.set(text, m);
  }
  const plane = B.MeshBuilder.CreatePlane("tag", { width: 1.9, height: 0.72 }, stage.scene);
  plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
  plane.position = at;
  plane.isPickable = false;
  plane.renderingGroupId = 1; // never hidden behind a gear
  plane.material = tags.get(text);
  plane.parent = parent;
}

const speedText = (v) => (v ? `×${+Math.abs(v).toFixed(2)} ${v * way > 0 ? "↻" : "↺"}` : "still");

function show() {
  const { B, V } = stage;
  drawn?.dispose(false, false);
  drawn = new B.TransformNode("gears", stage.scene);
  rotors = gears.map((g) => {
    const node = new B.TransformNode("gear", stage.scene);
    node.parent = drawn;
    place(node, g);
    wheel(g.teeth, node, { id: g.id });
    const top = !gears.some((o) => o !== g && o.x === g.x && o.y === g.y && o.layer > g.layer);
    if (running && top) tag(g.id === motor ? "motor" : speedText(res.speed.get(g.id)), V(g.x, TOP + 2.2 + g.layer * 0.75, g.y - Math.min(1.2, radius(g.teeth) * 0.7)), drawn);
    return { node, g };
  });
  const m = gears.find((g) => g.id === motor);
  motorNode = m ? motorAt(m, drawn) : null;
  winchModels(drawn);
  stage.cast(drawn);
  spin();
  stage.wake();
}

/* seen from above, a positive speed turns clockwise on the screen */
function spin() {
  const judder = shake * Math.sin(performance.now() / 18);
  for (const { node, g } of rotors) {
    node.rotation.y = -res.angle.get(g.id) + res.speed.get(g.id) * turned + (res.driven.has(g.id) ? judder : 0);
  }
  placeWinch();
}

/* ── the winch ───────────────────────────────────────────────────
   A winding drum rides on top of a gear's axle. Its string runs back along the
   board, under a pulley on a post at its right-hand edge, up the post, over a pulley at the
   top and down to a mass hanger with slotted masses on it, standing on the
   table. Winding the drum lifts the hanger; nothing holds the drum but the
   gears, so with the motor off the load runs back down and lands on the table.
   The motor can only turn so hard: a load too heavy for it on its own axle
   needs a small gear driving a big one (slower, so stronger). */
const DRUM = { r: 0.9, base: 2.35, h: 0.8 }; // its radius, and where it sits on the axle
const ROPE = 2 * Math.PI * DRUM.r; // string wound in for each turn of the drum
const HD = DRUM.base + DRUM.h / 2; // the height the string leaves the drum at
const POST = { x: BOARD.x + 2.4, top: 7.2, R: 0.4 }; // the post beside the board, its top pulley, the pulleys' radius
const HANGER = 2.2, HANGER_KG = 0.5, HOLDS = 1.6; // hook top to the base's underside; its own weight; how high masses pile
const MAXLIFT = POST.top - POST.R - 0.3 - HANGER; // the hook comes up under the top pulley
const LIFT = 0.8; // how hard each kilogram on the drum pushes back on the motor (the motor manages MOTOR.push)
const G = 98;
const CAN = MOTOR.push / LIFT; // kg the motor can just hold on its own axle

let winch = null, weights = [], lift = 0, fall = 0, drumExtra = 0, thud = false;
let drumNode = null, hangerNode = null, rope = null, pulleys = [], bits = null, slotted = null;

const loadKg = () => weights.reduce((n, w) => n + w.kg, 0);
const W = () => (winch ? HANGER_KG + loadKg() : 0);
const pile = () => weights.reduce((n, w) => n + w.kg * DISC, 0);
const drumGear = () => winch && gears.find((g) => g.x === winch.x && g.y === winch.y);
/* turns of the drum for one turn of the motor; null if the motor does not turn it */
function drumV() {
  const g = drumGear();
  if (!g || !res.driven.has(g.id)) return null;
  return res.jammed ? 0 : res.speed.get(g.id);
}
const stalled = () => {
  const v = drumV();
  return running && !!v && v * way > 0 && W() * LIFT * Math.abs(v) >= MOTOR.push && lift < MAXLIFT - 1e-3;
};
const pz = () => winch.y - DRUM.r; // the string leaves the drum's front, running to the right

function drumModel(parent, meta) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("drum", stage.scene);
  node.parent = parent;
  const wood = timber("h"), brass = models.mat("#e0b550", { metal: 0.9, rough: 0.3 });
  bits.cyl(DRUM.r * 2, DRUM.h, V(0, DRUM.h / 2, 0), wood, meta, node, 40);
  for (const y of [0.04, DRUM.h - 0.04]) bits.cyl(DRUM.r * 2 + 0.55, 0.08, V(0, y, 0), brass, meta, node, 40);
  bits.cyl(DRUM.r * 2 + 0.1, DRUM.h * 0.55, V(0, DRUM.h / 2, 0), models.mat("#b5482b", { rough: 0.8 }), meta, node, 40); // turns of string
  bits.cyl(0.3, 0.03, V(DRUM.r + 0.12, DRUM.h + 0.01, 0), models.mat("#ffffff", { rough: 0.5 }), meta, node);
  return node;
}

/* the hanger: a hook, a stem, a base; slotted masses slide on with the stem in their slot */
function hangerModel(parent) {
  const { B, V, models } = stage;
  const node = new B.TransformNode("hanger", stage.scene);
  node.parent = parent;
  const steel = models.mat("#c9ced6", { metal: 0.9, rough: 0.28 });
  bits.cyl(1.3, 0.1, V(0, 0.05, 0), steel, null, node, 40);
  bits.cyl(0.14, 1.95, V(0, 0.1 + 1.95 / 2, 0), steel, null, node, 16);
  const hook = B.MeshBuilder.CreateTorus("hook", { diameter: 0.34, thickness: 0.06, tessellation: 18 }, stage.scene);
  bits.put(hook, V(0, HANGER - 0.17, 0), steel, null, node).rotation.x = Math.PI / 2;
  let y = 0.1;
  for (const w of weights) {
    const { t } = slotted(w.kg, y, node, { mass: w.id });
    y += t;
  }
  return node;
}

/* varnished beech, made once for each way its grain runs */
const woods = {};
const timber = (along) => (woods[along] ||= stage.models.painted(`gear-wood-${along}`, along === "v" ? 256 : 1024, along === "v" ? 1024 : 256, woodPaint(along, along === "v" ? 7 : 13), { rough: 0.42 }));

function postModel(parent) {
  const { B, V, models } = stage;
  const wood = timber("v"), steel = models.mat("#8d9299", { metal: 0.85, rough: 0.4 });
  const z = pz(), side = z + 0.7;
  const box = (w, h, d, at, m) => bits.put(B.MeshBuilder.CreateBox("post", { width: w, height: h, depth: d }, stage.scene), at, m, null, parent);
  box(0.5, POST.top + 0.7, 0.5, V(POST.x, (POST.top + 0.7) / 2, side), wood);
  box(1.6, 0.3, 1.6, V(POST.x, 0.15, side), wood);
  pulleys = [HD + POST.R, POST.top].map((y) => {
    const hub = new B.TransformNode("pulley", stage.scene);
    hub.parent = parent;
    hub.position.set(POST.x, y, z);
    // a turned aluminium sheave: a V groove for the string between two cheeks, and a bronze bush
    const alu = models.mat("#c3c8cf", { metal: 0.95, rough: 0.32 }), R = POST.R;
    const prof = [[0.08, -0.08], [R * 0.7, -0.08], [R + 0.12, -0.16], [R + 0.12, -0.11], [R * 0.86, -0.02], [R * 0.86, 0.02], [R + 0.12, 0.11], [R + 0.12, 0.16], [R * 0.7, 0.08], [0.08, 0.08], [0.08, -0.08]];
    const sheave = B.MeshBuilder.CreateLathe("sheave", { shape: prof.map(([a, b]) => V(a, b, 0)), tessellation: 40, closed: true, sideOrientation: B.Mesh.DOUBLESIDE }, stage.scene);
    bits.put(sheave, V(0, 0, 0), alu, null, hub).rotation.x = Math.PI / 2;
    bits.cyl(0.22, 0.2, V(0, 0, 0), models.mat("#c0954a", { metal: 0.9, rough: 0.3 }), null, hub, 20).rotation.x = Math.PI / 2;
    // a dark hole drilled in its web, to see it turn
    bits.cyl(0.14, 0.18, V(R * 0.45, 0, 0), models.mat("#1d2024", { rough: 0.7 }), null, hub, 12).rotation.x = Math.PI / 2;
    bits.cyl(0.12, 0.75, V(POST.x, y, z + 0.37), steel, null, parent).rotation.x = Math.PI / 2;
    return hub;
  });
}

/* the string: off the drum, under the low pulley, up the post, over the top, down to the hook */
function ropePath() {
  const { V } = stage;
  const x = POST.x, R = POST.R, z = pz(), low = HD + R, top = POST.top;
  const path = [V(winch.x, HD, z)];
  for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + (k / 6) * Math.PI / 2; path.push(V(x + Math.cos(a) * R, low + Math.sin(a) * R, z)); }
  for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; path.push(V(x + Math.cos(a) * R, top + Math.sin(a) * R, z)); }
  path.push(V(x - R, lift + HANGER - 0.05, z));
  return path;
}

function winchModels(parent) {
  drumNode = hangerNode = rope = null;
  pulleys = [];
  if (!winch || !drumGear()) return;
  const { B, models } = stage;
  const top = Math.max(...gears.filter((g) => g.x === winch.x && g.y === winch.y).map((g) => g.layer));
  // the axle carries on up from the top gear to the drum
  const from = TOP + 0.72 + top * 0.75;
  bits.cyl(0.36, DRUM.base - from, stage.V(winch.x, (from + DRUM.base) / 2, winch.y), models.mat("#e0b550", { metal: 0.9, rough: 0.3 }), { drum: true }, parent);
  drumNode = drumModel(parent, { drum: true });
  drumNode.position.set(winch.x, DRUM.base, winch.y);
  postModel(parent);
  hangerNode = hangerModel(parent);
  rope = B.MeshBuilder.CreateTube("string", { path: ropePath(), radius: 0.06, tessellation: 8, updatable: true }, stage.scene);
  rope.material = models.mat("#b5482b", { rough: 0.8 });
  rope.parent = parent;
  rope.isPickable = false;
  placeWinch();
}

function placeWinch() {
  if (!hangerNode) return;
  hangerNode.position.set(POST.x - POST.R, lift, pz());
  stage.B.MeshBuilder.CreateTube("string", { path: ropePath(), instance: rope });
  pulleys.forEach((p) => { p.rotation.z = lift / POST.R; });
  const g = drumGear(), v = g ? res.speed.get(g.id) : 0;
  drumNode.rotation.y = -res.angle.get(g.id) + (res.driven.has(g.id) ? v * turned : 0) + drumExtra;
}

/* the load, when the motor does not hold the drum: it runs back down */
function freeFall(dt) {
  if (!winch || drumV() !== null || lift <= 0) { fall = 0; return false; }
  const w = W();
  fall += dt * (G * w / (w + 6) - 3 * fall); // the drum and its gear are heavy to spin, and rub
  const was = lift;
  lift = Math.max(0, lift - fall * dt);
  drumExtra -= (was - lift) / ROPE * Math.PI * 2;
  if (lift === 0) { if (fall > 0.8) thud = true; fall = 0; }
  return true;
}

/* one step of the motor and everything it turns, the load on the drum included */
function drive(dt) {
  let inertia = MOTOR.own, drag = 0;
  if (!res.jammed) {
    for (const g of gears) {
      if (!res.driven.has(g.id)) continue;
      const v = res.speed.get(g.id);
      inertia += heft(g.teeth) * v * v;
      drag += scrub(g.teeth) * v * v;
    }
  }
  const falling = freeFall(dt);
  if (res.jammed) {
    // it cannot turn: the motor stalls and the teeth grind against each other; the load stays where it is
    pace = 0;
    shake = running ? 0.025 : shake * Math.exp(-dt * 8);
    return running || shake > 1e-3 || falling;
  }
  shake = 0;
  const vd = drumV(), w = W();
  const steps = Math.max(1, Math.ceil(dt * 600)), h = dt / steps;
  for (let k = 0; k < steps; k++) {
    const push = running ? MOTOR.push * (way - pace / MOTOR.free) : 0;
    // the string pulls back on the drum while the load hangs on it, or as soon as the drum starts to wind
    const taut = vd !== null && vd !== 0 && w > 0 && (lift > 1e-6 || vd * pace > 0 || (pace === 0 && vd * push > 0));
    const back = taut ? w * LIFT * vd : 0;
    const heavy = taut ? w * LIFT * vd * vd * ROPE / G : 0;
    // still gears grip: they start only when the push beats the rubbing
    if (pace === 0 && Math.abs(push - back) <= MOTOR.rub * 2) continue;
    const rub = MOTOR.rub * Math.sign(pace || push - back);
    let next = pace + h * (push - drag * pace - rub - back) / (inertia + heavy);
    if (pace && Math.sign(next) !== Math.sign(pace)) next = 0; // it comes to rest, and must start again
    pace = next;
    turned += pace * Math.PI * 2 * h;
    if (vd) {
      const was = lift;
      lift += vd * pace * ROPE * h;
      if (lift <= 0) {
        if (was > 0 && (was - lift) / h > 0.8) thud = true; // it lands on the table
        lift = 0;
      }
      if (lift >= MAXLIFT && vd * pace > 0) { lift = MAXLIFT; pace = 0; } // the hook is up against the pulley
    }
  }
  return running || Math.abs(pace) > 1e-4 || falling;
}

function update() {
  if (!gears.some((g) => g.id === motor)) motor = gears[0]?.id ?? null;
  if (winch && !drumGear()) { winch = null; weights = []; lift = 0; } // its axle has no gear left
  res = solve(gears, motor);
  check();
  talk();
  show();
  frameFor();
  keep();
}
const facts = () => ({ top: !!winch && lift >= MAXLIFT - 1e-3, kg: loadKg(), W: W() });
function check() {
  const before = done.size;
  if (running) for (const c of CHALLENGES) if (gears.length && c.met(gears, res, motor, facts())) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  if (done.size !== before) keep();
}
const fig = (n) => +n.toFixed(2);
const times = (v) => (Math.abs(v - 1) < 1e-9 ? "once" : `${fig(v)} times`);
function talk() {
  if (res.jammed) return say("Jammed! Some gears are being told to turn two ways at once. Take one out of the ring.", "warn");
  if (winch) {
    const v = drumV(), w = W(), feel = v ? w * Math.abs(v) : w;
    if (!weights.length && !lift) return say(`The drum winds the string onto ${drumGear()?.id === motor ? "the motor's" : "that gear's"} axle. Now put slotted masses on the hanger: drag them from the parts. The motor can just hold about ${fig(CAN)} kg on its own axle.`);
    if (v === null && lift > 0) return say("Nothing holds the drum, so the load runs back down. Mesh the drum's gear with the motor's gears to wind it up.", "warn");
    if (v === null) return say("The motor does not turn the drum's gear. Mesh it with the motor's gears, or put the drum on the motor's own axle.");
    if (stalled()) return say(`Too heavy. The hanger and masses weigh ${fig(w)} kg, and the drum turns ${times(Math.abs(v))} for each turn of the motor, so the motor feels ${fig(w)} × ${fig(Math.abs(v))} = ${fig(feel)} kg; it can only manage about ${fig(CAN)} kg. Drive a big gear with a small one: the drum turns slower and pulls harder.`, "warn");
    if (lift >= MAXLIFT - 1e-3) return say(`Lifted! ${fig(w)} kg, ${Math.round(MAXLIFT * 10)} cm up. The drum turns ${times(Math.abs(v))} for each motor turn, so the motor only feels ${fig(feel)} kg: a slower drum pulls harder. Stop the motor and watch it run back down.`, "good");
    if (running && v * way > 0) return say(`Winding up ${fig(w)} kg: ${Math.round(lift * 10)} cm so far. The drum turns ${times(Math.abs(v))} for each motor turn, so the motor feels ${fig(feel)} kg of the ${fig(CAN)} it can manage.`, "good");
    if (running) return say("The motor is turning the drum the way that lets the string out. Turn the motor the other way to wind it in.");
    if (thud) return say("With the motor off, nothing holds the drum: the weight of the load turns the gears backwards and the hanger runs down until it lands on the table.");
    if (lift > 0) return say(`The gears' friction holds ${fig(w)} kg ${Math.round(lift * 10)} cm up. Start the motor to wind it up the rest of the way.`);
    return say(`The hanger and masses weigh ${fig(w)} kg. Start the motor to wind them up.`);
  }
  if (running && res.driven.size > 1) say("Look at the number over each gear: how many turns it makes for one turn of the motor.", "good");
  else if (running) say("Only the motor gear is turning. Bring another gear close enough for the teeth to meet.");
  else say(IDLE);
}
/* stand back further, and look more from the front, when there is a load to watch rise */
let framed = null;
function frameFor() {
  const now = !!winch;
  if (now === framed) return;
  framed = now;
  stage.frame();
}

/* ── the finger ──────────────────────────────────────────────── */
const pegAt = (e, layer = 0) => {
  const p = stage.onPlane(e, stage.V(0, 1, 0), stage.V(0, TOP + 0.4 + layer * 0.75, 0));
  return p && { x: p.x, y: p.z };
};

/* the gear in the hand: made once for each size, then only moved. It glides to
   where it would land, or follows the finger, fainter, if it cannot land there. */
const ghosts = new Map();
let carried = null; // { node, to, lifted }
function ghost(teeth, g, e) {
  stage.wake();
  if (!teeth) {
    if (carried) carried.node.setEnabled(false);
    carried = null;
    return;
  }
  if (!ghosts.has(teeth)) {
    const node = new stage.B.TransformNode("held", stage.scene);
    wheel(teeth, node, null);
    node.getChildMeshes().forEach((m) => { m.isPickable = false; });
    node.setEnabled(false);
    ghosts.set(teeth, node);
  }
  const node = ghosts.get(teeth);
  const p = e && pegAt(e, 2);
  if (!g && !p) { node.setEnabled(false); return; }
  const to = g ? stage.V(g.x, TOP + 0.12 + g.layer * 0.75, g.y) : stage.V(p.x, TOP + 1.8, p.y);
  if (!carried || carried.node !== node) {
    if (carried) carried.node.setEnabled(false);
    node.position.copyFrom(to);
    carried = { node };
  }
  carried.to = to;
  node.setEnabled(true);
  node.getChildMeshes().forEach((m) => { m.visibility = g ? 0.7 : 0.35; });
}

const spot = (teeth, e, except) => {
  const p = e && pegAt(e);
  return p ? snap(gears, teeth, p.x, p.y, except) : null;
};

const NO_ROOM = "No room there. Gears can meet at the teeth or share a peg, but not overlap.";

function add(teeth, g) {
  if (!g) return say(NO_ROOM, "warn");
  gears.push({ id: `g${nextId++}`, ...g });
  update();
}

/* the gear whose axle is under the finger, for the drum */
function axleAt(e) {
  const p = e && pegAt(e);
  if (!p) return null;
  const near = gears.filter((g) => Math.hypot(g.x - p.x, g.y - p.y) < radius(g.teeth) + 0.3)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  return near[0] || null;
}
function putDrum(g) {
  if (!g) return say("Drop the drum on a gear: it rides on top of that gear's axle.", "warn");
  winch = { x: g.x, y: g.y };
  lift = 0;
  thud = false;
  update();
}
function addMass(kg) {
  if (!winch) return say("Put the winding drum on a gear first: the masses hang on its string.", "warn");
  if (pile() + kg * DISC > HOLDS + 1e-9) return say("The hanger is full. Drag a mass back to the parts.", "warn");
  weights.push({ id: `w${nextId++}`, kg });
  update();
}
const isGear = (type) => ["8", "16", "24", "40"].includes(String(type));

const hooks = {
  over(type, e) {
    if (!isGear(type)) return false;
    if (!e) { ghost(null); return false; }
    const g = spot(+type, e);
    ghost(+type, g, e);
    return true;
  },
  drop(type, e) {
    if (type === "drum") return putDrum(axleAt(e));
    if (!isGear(type)) return addMass(+type);
    add(+type, spot(+type, e));
  },
  tap(type) {
    if (type === "drum") return putDrum(gears.find((g) => g.id === motor) || null);
    if (!isGear(type)) return addMass(+type);
    say("Drag the gear from the parts onto a peg.");
  },
  grab(e) {
    const m = stage.under(e);
    if (m?.mass) return { mass: m.mass };
    if (m?.drum) return { drum: true };
    return m && gears.find((g) => g.id === m.id);
  },
  drag(g, e, home) {
    if (g.mass || g.drum) return;
    rotors.find((r) => r.g === g)?.node.setEnabled(false); // lifted off its peg
    if (home) ghost(null); else ghost(g.teeth, spot(g.teeth, e, g.id), e);
  },
  release(g, e, { moved, home }) {
    if (g.mass) {
      if (moved && home) { weights = weights.filter((w) => w.id !== g.mass); update(); }
      return;
    }
    if (g.drum) {
      if (moved && home) { winch = null; weights = []; lift = 0; update(); } else if (moved) { const to = axleAt(e); if (to) putDrum(to); }
      return;
    }
    ghost(null);
    rotors.find((r) => r.g === g)?.node.setEnabled(true);
    if (!moved) { motor = g.id; return update(); }
    if (home) { gears = gears.filter((o) => o !== g); return update(); }
    const to = spot(g.teeth, e, g.id);
    if (!to) return say(NO_ROOM, "warn");
    Object.assign(g, to);
    update();
  },
};

/* ── the page ────────────────────────────────────────────────── */
function board() {
  const { B, V, models } = stage;
  const w = BOARD.x * 2 + 2, d = BOARD.y * 2 + 2;
  const tex = new B.DynamicTexture("pegs", { width: w * 48, height: d * 48 }, stage.scene, true);
  const g = tex.getContext();
  // tempered hardboard: a warm brown, a faint fibrous mottle, and drilled holes with a
  // slightly crushed lip and shadow in them
  g.fillStyle = "#9a7650";
  g.fillRect(0, 0, w * 48, d * 48);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < w * d * 40; k++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(70, 44, 20, ${0.05 + rnd() * 0.08})` : `rgba(255, 224, 180, ${0.04 + rnd() * 0.06})`;
    g.fillRect(rnd() * w * 48, rnd() * d * 48, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  for (let x = 1; x < w; x++) for (let y = 1; y < d; y++) {
    g.fillStyle = "#7c5c3c";
    g.beginPath();
    g.arc(x * 48, y * 48, 10, 0, 7);
    g.fill();
    g.fillStyle = "#1e140b";
    g.beginPath();
    g.arc(x * 48, y * 48 + 1.5, 7, 0, 7);
    g.fill();
  }
  tex.update();
  tex.anisotropicFilteringLevel = 8;
  const face = new B.PBRMetallicRoughnessMaterial("pegface", stage.scene);
  face.baseTexture = tex;
  face.baseColor = new B.Color3(0.82, 0.8, 0.78); // or the light bleaches it
  face.metallic = 0;
  face.roughness = 0.7;
  // the board's edge: hardboard on a frame of beech battens
  models.box(w - 0.2, TOP - 0.1, d - 0.2, V(0, (TOP - 0.1) / 2, 0), models.mat("#6e5237", { rough: 0.7 }));
  const rail = timber("h");
  for (const [bw, bd, x, z] of [[w + 0.5, 0.25, 0, -d / 2 - 0.12], [w + 0.5, 0.25, 0, d / 2 + 0.12], [0.25, d, -w / 2 - 0.12, 0], [0.25, d, w / 2 + 0.12, 0]]) {
    const batten = models.box(bw, TOP + 0.08, bd, V(x, (TOP + 0.08) / 2, z), rail);
    batten.isPickable = false;
    batten.receiveShadows = true;
  }
  const top = B.MeshBuilder.CreateGround("pegtop", { width: w, height: d }, stage.scene);
  top.position.y = TOP + 0.005;
  top.material = face;
  top.receiveShadows = true;
}

face("run", UI.play, "Start the motor");
face("way", UI.swap, "Turn the motor the other way");
$("run").addEventListener("click", () => {
  running = !running;
  thud = false;
  lamp?.setOn(running);
  face("run", running ? UI.pause : UI.play, running ? "Stop the motor" : "Start the motor");
  $("run").setAttribute("aria-pressed", String(running));
  update();
});
$("way").addEventListener("click", () => { way = -way; thud = false; update(); });
$("clear").addEventListener("click", () => {
  if (gears.length && !confirm("Take every gear off the board?")) return;
  gears = [];
  winch = null;
  weights = [];
  lift = 0;
  update();
});
drawChallenges(CHALLENGES, done);
say(IDLE);

let said = "";
const canvas = $("bench");
const ready = await startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    turn: "pan+turn", // drag slides the board, the right button turns it, wheel and pinch zoom
    view: (aspect) => (winch
      ? { target: [1.8, 2.6, 0], alpha: -Math.PI / 2, beta: 1.0, across: BOARD.x + 2.4, deep: BOARD.y + 1.2 }
      : aspect < 0.85
      ? { target: [0, 0, 0], alpha: Math.PI, beta: 0.25, across: BOARD.y + 1.5, deep: BOARD.x + 1.5 }
      : { target: [0, 0, 0], alpha: -Math.PI / 2, beta: 0.4, across: BOARD.x + 1.5, deep: BOARD.y + 1.5 }),
  });
  bits = createBits(stage);
  ({ slotted } = createMasses(stage, bits));
  board();
  switchBox();
  stage.onTick((dt) => {
    let alive = false;
    if (gears.length) {
      alive = drive(dt);
      spin();
      // the words and the ticks follow the load, but only when they would change
      const now = `${Math.round(lift * 10)}|${running}|${stalled()}|${thud}|${drumV()}`;
      if (now !== said) { said = now; talk(); check(); }
    }
    if (carried?.to) {
      const n = carried.node.position;
      n.addInPlace(carried.to.subtract(n).scale(Math.min(1, dt * 18)));
      alive = true;
    }
    return alive;
  });
  return stage;
});
if (ready) {
  winch = winchSaved;
  weights = weightsSaved;
  mountCarry(canvas, stage, hooks);
  update();
  await paintTray(stage, (type) => (type === "drum"
    ? { up: DRUM.h / 2, beta: 1.0, radius: 3.0, build: (node) => drumModel(node, null) }
    : isGear(type)
      ? { up: 0.5, beta: 0.45, radius: radius(+type) * 2.5 + 0.9, build: (node) => wheel(+type, node, null) }
      : { up: +type * DISC / 2, beta: 1.0, radius: 2.0, build: (node) => slotted(+type, 0, node, null) }));
}
