/* Lever Lab: weights, a movable pivot and a spring balance on one long beam. */
import { createStage } from "../../shared/stage.js";
import { $, say, startShell, mountCarry, paintTray, drawChallenges } from "../../shared/shell.js";
import { solve, kind, END, CHALLENGES } from "./levers.js";

const KEY = "lever-lab";
const GAP = 1.4; // between two marks
const HIGH = 4.2; // the beam, when level
const IDLE = "Drag weights onto the beam. Drag the grey pivot to move it. A spring balance pulls the beam up.";
const SIZE = { 1: [1.0, 0.9], 2: [1.2, 1.2], 5: [1.35, 1.9] }; // across, tall

let state = { weights: [], pivot: 0, scale: null }, nextId = 1, done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) ({ state, nextId } = saved, done = new Set(saved.done));
} catch { /* a fresh beam */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ state, nextId, done: [...done] })); } catch { /* not kept */ }
};

let stage = null, res = solve(state), drawn = null, beam = null, hung = null, angle = 0, aim = 0, held = null;

/* ── the models ──────────────────────────────────────────────── */
const put = (mesh, at, material, meta, parent) => {
  mesh.position = at;
  mesh.material = material;
  mesh.metadata = meta;
  mesh.parent = parent;
  return mesh;
};
const cyl = (d, h, at, material, meta, parent, tess = 32) => put(
  stage.B.MeshBuilder.CreateCylinder("c", { diameter: d, height: h, tessellation: tess }, stage.scene), at, material, meta, parent);

const words = new Map();
function writing(text, width, height, at, parent, paper = "#fffdf8", meta = null) {
  const { B } = stage;
  const key = `${text}|${paper}`;
  if (!words.has(key)) {
    const w = Math.round(width * 128), h = Math.round(height * 128);
    const tex = new B.DynamicTexture("words", { width: w, height: h }, stage.scene, true);
    const g = tex.getContext();
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    tex.drawText(text, null, h * 0.72, `700 ${Math.round(h * 0.62)}px 'JetBrains Mono', monospace`, "#17161a", null);
    const m = new B.StandardMaterial("wordsMat", stage.scene);
    m.emissiveTexture = tex;
    m.disableLighting = true;
    words.set(key, m);
  }
  const plane = put(B.MeshBuilder.CreatePlane("words", { width, height }, stage.scene), at, words.get(key), meta, parent);
  plane.isPickable = !!meta;
  return plane;
}

/* a slotted brass mass with its knob */
function weight(kg, at, parent, meta) {
  const { V, models } = stage;
  const brass = models.mat("#d6a93c", { metal: 0.9, rough: 0.3 });
  const [d, h] = SIZE[kg];
  cyl(d, h, V(at.x, at.y + h / 2, at.z), brass, meta, parent);
  cyl(d * 0.86, 0.14, V(at.x, at.y + h + 0.06, at.z), brass, meta, parent);
  cyl(d * 0.22, 0.26, V(at.x, at.y + h + 0.22, at.z), brass, meta, parent);
  cyl(d * 0.42, 0.18, V(at.x, at.y + h + 0.42, at.z), brass, meta, parent);
  writing(`${kg}kg`, d * 0.82, 0.46, V(at.x, at.y + h / 2, at.z - d / 2 - 0.03), parent, "#f6dc93", meta);
  return h + 0.55;
}

/* a spring balance: a ring, a clear tube with its marks, and a hook */
function balance(x, y, reading, parent, meta) {
  const { B, V, models } = stage;
  const steel = models.mat("#cfd3d9", { metal: 0.9, rough: 0.3 });
  const red = models.mat("#d62828", { rough: 0.35 });
  const ring = (d, at) => {
    const m = put(B.MeshBuilder.CreateTorus("ring", { diameter: d, thickness: 0.14, tessellation: 24 }, stage.scene), at, steel, meta, parent);
    m.rotation.x = Math.PI / 2;
  };
  ring(0.55, V(x, y + 0.3, 0));
  cyl(0.12, 0.9, V(x, y + 0.9, 0), steel, meta, parent);
  cyl(0.9, 2.6, V(x, y + 2.6, 0), models.mat("#eef4f8", { rough: 0.2 }), meta, parent);
  cyl(0.96, 0.3, V(x, y + 1.3, 0), red, meta, parent);
  cyl(0.96, 0.3, V(x, y + 3.9, 0), red, meta, parent);
  for (let k = 0; k <= 8; k++) put(B.MeshBuilder.CreateBox("mark", { width: k % 2 ? 0.2 : 0.36, height: 0.04, depth: 0.02 }, stage.scene), V(x, y + 1.7 + k * 0.23, -0.46), models.mat("#17161a"), meta, parent);
  ring(0.7, V(x, y + 4.35, 0));
  writing(reading, 2.3, 0.8, V(x, y + 5.4, 0), parent, "#fff3a8", meta);
}

const xOf = (mark) => mark * GAP;
const figure = (n) => +n.toFixed(2);

function show() {
  const { B, V } = stage;
  drawn?.dispose(false, false);
  drawn = new B.TransformNode("lever", stage.scene);
  const { models } = stage;
  // the pivot: a steel wedge under the beam
  const px = xOf(state.pivot);
  const wedge = put(B.MeshBuilder.CreateCylinder("wedge", { diameter: 4.2, height: 2.4, tessellation: 3 }, stage.scene),
    V(px, HIGH - 0.4 - 2.1, 0), models.mat("#8d9299", { metal: 0.85, rough: 0.4 }), { pivot: true }, drawn);
  // point one corner up, with the prism running front to back
  wedge.rotation.y = -Math.PI / 2;
  wedge.bakeCurrentTransformIntoVertices();
  wedge.position.set(px, HIGH - 0.35 - 2.1, 0);
  wedge.rotation.x = -Math.PI / 2;
  const foot = HIGH - 0.4 - 3.15;
  put(B.MeshBuilder.CreateBox("base", { width: 4.4, height: Math.max(0.1, foot), depth: 3 }, stage.scene), V(px, foot / 2, 0), models.mat("#3a3d44", { metal: 0.6, rough: 0.5 }), { pivot: true }, drawn);

  // the beam turns about the pivot, so it hangs on a node there
  beam = new B.TransformNode("beam", stage.scene);
  beam.parent = drawn;
  beam.position.set(px, HIGH, 0);
  beam.rotation.z = angle;
  const wood = models.mat("#c58b4e", { rough: 0.55 });
  put(B.MeshBuilder.CreateBox("plank", { width: END * 2 * GAP + 1.4, height: 0.7, depth: 2.2 }, stage.scene), V(-px, 0, 0), wood, { beam: true }, beam);
  for (let m = -END; m <= END; m++) {
    const x = xOf(m) - px;
    put(B.MeshBuilder.CreateBox("tick", { width: 0.07, height: 0.02, depth: 2.2 }, stage.scene), V(x, 0.36, 0), models.mat("#4a2f14"), { beam: true }, beam);
    writing(String(Math.abs(m - state.pivot)), 0.9, 0.46, V(x, -0.02, -1.12), beam, "#f1ddb8", { beam: true });
  }
  const high = new Map();
  for (const w of state.weights) {
    const up = high.get(w.at) || 0;
    high.set(w.at, up + weight(w.kg, V(xOf(w.at) - px, 0.36 + up, 0), beam, { id: w.id }));
  }
  hung = null;
  if (state.scale !== null) {
    hung = new B.TransformNode("hung", stage.scene);
    hung.parent = drawn;
    balance(0, 0, `${figure(res.pull)} kg`, hung, { scale: true });
    follow();
  }
  stage.cast(drawn);
  stage.wake();
}

/* the balance stays upright over its mark, wherever the beam has gone */
function follow() {
  if (!hung) return;
  const along = xOf(state.scale) - xOf(state.pivot);
  const up = Math.max(0, ...state.weights.filter((w) => w.at === state.scale).map((w) => SIZE[w.kg][1] + 0.55));
  hung.position.set(xOf(state.pivot) + Math.cos(angle) * along, HIGH + Math.sin(angle) * along + 0.35 + up, 0);
}

function update() {
  res = solve(state);
  // how far it drops: until the long end meets the table
  const length = (res.tilt > 0 ? END - state.pivot : END + state.pivot) * GAP + 0.7;
  aim = res.tilt ? -res.tilt * Math.min(0.32, Math.asin(Math.min(0.9, (HIGH - 0.4) / Math.max(1, length)))) : 0;
  for (const c of CHALLENGES) if (c.met(state, res)) done.add(c.id);
  drawChallenges(CHALLENGES, done);
  const sum = `Left of the pivot ${figure(res.left)}, right ${figure(res.right)} (weight × distance).`;
  if (!state.weights.length) say(IDLE);
  else if (state.scale !== null && res.holds) {
    const load = state.weights.reduce((n, w) => n + w.kg, 0);
    const k = kind(state);
    say(`Level. The balance pulls ${figure(res.pull)} kg to hold ${load} kg.${k ? ` This is a class ${k} lever.` : ""}`, "good");
  } else if (state.scale !== null) say(`${sum} The balance can only pull up: put it where pulling would help.`, "warn");
  else if (!res.tilt) say(`${sum} Balanced!`, "good");
  else say(`${sum} The ${res.tilt > 0 ? "right" : "left"} side wins.`);
  show();
  keep();
}

/* ── the finger ──────────────────────────────────────────────── */
function markAt(e) {
  const p = e && stage.onPlane(e, stage.V(0, 0, 1), stage.V(0, 0, 0));
  if (!p) return null;
  const mark = Math.round(p.x / GAP);
  return Math.abs(mark) <= END ? mark : null;
}

/* a see-through arrow over the mark a part would go to */
function pointer(mark) {
  held?.dispose();
  held = null;
  stage.wake();
  if (mark === null) return;
  held = put(stage.B.MeshBuilder.CreateCylinder("arrow", { diameterTop: 1.1, diameterBottom: 0, height: 1.4 }, stage.scene),
    stage.V(xOf(mark), HIGH + 5, 0), stage.models.mat("#2f9e6e", { glow: 0.6 }), null, null);
  held.isPickable = false;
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
    return m && (m.id || m.scale || m.pivot) ? m : null;
  },
  drag(thing, e, home) { pointer(home ? null : markAt(e)); },
  release(thing, e, { moved, home }) {
    pointer(null);
    if (!moved) return;
    const mark = markAt(e);
    if (thing.pivot) {
      if (mark !== null) state.pivot = Math.max(-END + 1, Math.min(END - 1, mark));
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
    view: () => ({ target: [0, 5, 0], alpha: -Math.PI / 2, beta: 1.32, across: END * GAP + 1.5, deep: 8 }),
  });
  stage.onTick((dt) => {
    if (Math.abs(aim - angle) < 0.0005) return false;
    angle += (aim - angle) * Math.min(1, dt * 5);
    if (beam) beam.rotation.z = angle;
    follow();
    return true;
  });
  return stage;
});
if (ready) {
  mountCarry(canvas, stage, hooks);
  update();
  const { V } = stage;
  await paintTray(stage, (type) => (type === "scale"
    ? { up: 2.4, beta: 1.45, radius: 5.8, build: (node) => balance(0, 0, "kg", node, null) }
    : { up: SIZE[type][1] / 2 + 0.2, beta: 1.2, radius: SIZE[type][1] * 0.9 + 1.7, build: (node) => weight(+type, V(0, 0, 0), node, null) }));
}
