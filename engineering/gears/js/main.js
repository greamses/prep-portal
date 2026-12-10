/* Gear Bench: put gears on the pegboard, run the motor, see what turns. */
import { UI } from "/utils/components/ui-icons.js";
import { createStage } from "../../shared/stage.js";
import { $, say, face, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { radius, layerFor, solve, BOARD, CHALLENGES } from "./gears.js";

const KEY = "gear-bench";
const COLOURS = { 8: "#d62828", 16: "#f2b705", 24: "#1c6fd1", 40: "#2f9e44" };
const MOTOR_TURNS = 0.2; // a second
const TOP = 0.8; // the face of the pegboard
const IDLE = "Drag gears onto the pegs so their teeth meet. Tap a gear to put the motor on it.";

let gears = [], motor = null, nextId = 1, running = false, way = 1;
let done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) ({ gears, motor, nextId } = saved, done = new Set(saved.done));
} catch { /* a fresh board */ }

let stage = null, res = solve(gears, motor), turned = 0, rotors = [], drawn = null, held = null;
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ gears, motor, nextId, done: [...done] })); } catch { /* not kept */ }
};

/* ── the models ──────────────────────────────────────────────── */
function wheel(teeth, parent, meta) {
  const { B, V, models } = stage;
  const r = radius(teeth), tip = r + 0.2, root = r - 0.28;
  const ring = [];
  for (let k = 0; k < teeth; k++) {
    for (const [at, rr] of [[-0.34, root], [-0.23, r], [-0.13, tip], [0.13, tip], [0.23, r], [0.34, root]]) {
      const a = (k + at) * Math.PI * 2 / teeth;
      ring.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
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
  const plastic = models.mat(COLOURS[teeth], { rough: 0.35 });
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
  const dark = models.mat("#17161a", { rough: 0.6 });
  // the holes moulded out of the web, a raised boss and the brass axle
  const holes = teeth >= 24 ? 6 : teeth >= 16 ? 4 : 0;
  for (let k = 0; k < holes; k++) {
    const a = (k + 0.5) * Math.PI * 2 / holes, at = r * 0.56;
    disc(r * (holes === 6 ? 0.34 : 0.42), 0.02, V(Math.cos(a) * at, 0.605, Math.sin(a) * at), dark);
  }
  disc(Math.min(1.3, r * 0.9), 0.2, V(0, 0.68, 0), plastic);
  disc(0.42, 0.5, V(0, 0.9, 0), models.mat("#e0b550", { metal: 0.9, rough: 0.3 }), 6);
  // a white spot, so that the turning can be followed
  disc(0.3, 0.03, V(r - 0.62, 0.615, 0), models.mat("#ffffff", { rough: 0.5 }));
}

const place = (node, g) => node.position.set(g.x, TOP + 0.12 + g.layer * 0.75, g.y);

function crank(parent, meta) {
  const { B, V, models } = stage;
  const part = (m, at, material) => { m.position = at; m.material = material; m.metadata = meta; m.parent = parent; };
  const steel = models.mat("#cfd3d9", { metal: 0.9, rough: 0.3 });
  part(B.MeshBuilder.CreateBox("arm", { width: 1.5, height: 0.2, depth: 0.34 }, stage.scene), V(0.6, 1.25, 0), steel);
  part(B.MeshBuilder.CreateCylinder("grip", { diameter: 0.44, height: 0.9 }, stage.scene), V(1.25, 1.7, 0), models.mat("#17161a", { rough: 0.4 }));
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
    if (g.id === motor) crank(node, { id: g.id });
    const top = !gears.some((o) => o !== g && o.x === g.x && o.y === g.y && o.layer > g.layer);
    if (running && top) tag(g.id === motor ? "motor" : speedText(res.speed.get(g.id)), V(g.x, TOP + 2.2 + g.layer * 0.75, g.y - Math.min(1.2, radius(g.teeth) * 0.7)), drawn);
    return { node, g };
  });
  stage.cast(drawn);
  spin();
  stage.wake();
}

/* seen from above, a positive speed turns clockwise on the screen */
function spin() {
  for (const { node, g } of rotors) node.rotation.y = -res.angle.get(g.id) + res.speed.get(g.id) * turned;
}

function update() {
  if (!gears.some((g) => g.id === motor)) motor = gears[0]?.id ?? null;
  res = solve(gears, motor);
  if (running) for (const c of CHALLENGES) if (gears.length && c.met(gears, res, motor)) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  if (res.jammed) say("Jammed! Some gears are being told to turn two ways at once. Take one out of the ring.", "warn");
  else if (running && res.driven.size > 1) say("Look at the number over each gear: how many turns it makes for one turn of the motor.", "good");
  else if (running) say("Only the motor gear is turning. Bring another gear close enough for the teeth to meet.");
  else say(IDLE);
  show();
  keep();
}

/* ── the finger ──────────────────────────────────────────────── */
const pegAt = (e, layer = 0) => {
  const p = stage.onPlane(e, stage.V(0, 1, 0), stage.V(0, TOP + 0.4 + layer * 0.75, 0));
  return p && { x: Math.round(p.x), y: Math.round(p.z) };
};

function ghost(g) {
  held?.dispose(false, false);
  held = null;
  stage.wake();
  if (!g) return;
  held = new stage.B.TransformNode("held", stage.scene);
  place(held, g);
  wheel(g.teeth, held, null);
  held.getChildMeshes().forEach((m) => { m.isPickable = false; m.visibility = 0.55; });
}

const spot = (teeth, e, except) => {
  const peg = e && pegAt(e);
  if (!peg) return null;
  const layer = layerFor(gears, teeth, peg.x, peg.y, except);
  return layer === null ? null : { teeth, ...peg, layer };
};

const NO_ROOM = "No room there. Gears can meet at the teeth or share a peg, but not overlap.";

function add(teeth, g) {
  if (!g) return say(NO_ROOM, "warn");
  gears.push({ id: `g${nextId++}`, ...g });
  update();
}

const hooks = {
  over(type, e) { const g = spot(+type, e); ghost(g); return !!g; },
  drop(type, e) { add(+type, spot(+type, e)); },
  tap() { say("Drag the gear from the parts onto a peg."); },
  grab(e) { const m = stage.under(e); return m && gears.find((g) => g.id === m.id); },
  drag(g, e, home) { ghost(home ? null : spot(g.teeth, e, g.id)); },
  release(g, e, { moved, home }) {
    ghost(null);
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
  g.fillStyle = "#e7dcc3";
  g.fillRect(0, 0, w * 48, d * 48);
  for (let x = 1; x < w; x++) for (let y = 1; y < d; y++) {
    g.fillStyle = "#b9a883";
    g.beginPath();
    g.arc(x * 48, y * 48, 10, 0, 7);
    g.fill();
    g.fillStyle = "#4a3c24";
    g.beginPath();
    g.arc(x * 48, y * 48 + 1, 7, 0, 7);
    g.fill();
  }
  tex.update();
  tex.anisotropicFilteringLevel = 8;
  const face = new B.PBRMetallicRoughnessMaterial("pegface", stage.scene);
  face.baseTexture = tex;
  face.baseColor = new B.Color3(0.5, 0.45, 0.36); // or the light bleaches it
  face.metallic = 0;
  face.roughness = 0.6;
  models.box(w, TOP, d, V(0, TOP / 2, 0), models.mat("#c9b48a", { rough: 0.6 }));
  const top = B.MeshBuilder.CreateGround("pegtop", { width: w, height: d }, stage.scene);
  top.position.y = TOP + 0.005;
  top.material = face;
  top.receiveShadows = true;
}

face("run", UI.play, "Start the motor");
face("way", UI.swap, "Turn the motor the other way");
$("run").addEventListener("click", () => {
  running = !running;
  face("run", running ? UI.pause : UI.play, running ? "Stop the motor" : "Start the motor");
  $("run").setAttribute("aria-pressed", String(running));
  update();
});
$("way").addEventListener("click", () => { way = -way; update(); });
$("clear").addEventListener("click", () => {
  if (gears.length && !confirm("Take every gear off the board?")) return;
  gears = [];
  update();
});
drawChallenges(CHALLENGES, done);
say(IDLE);

const canvas = $("bench");
const ready = await startShell(KEY, (B) => {
  stage = createStage(canvas, B, {
    view: (aspect) => (aspect < 0.85
      ? { target: [0, 0, 0], alpha: Math.PI, beta: 0.25, across: BOARD.y + 1.5, deep: BOARD.x + 1.5 }
      : { target: [0, 0, 0], alpha: -Math.PI / 2, beta: 0.4, across: BOARD.x + 1.5, deep: BOARD.y + 1.5 }),
  });
  board();
  stage.onTick((dt) => {
    if (!running || res.jammed || !gears.length) return false;
    turned += way * MOTOR_TURNS * Math.PI * 2 * dt;
    spin();
    return true;
  });
  return stage;
});
if (ready) {
  mountCarry(canvas, stage, hooks);
  update();
  await paintTray(stage, (type) => ({
    up: 0.5, beta: 0.45, radius: radius(+type) * 2.5 + 0.9,
    build: (node) => wheel(+type, node, null),
  }));
}
