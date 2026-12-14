/* The 3D bench (Babylon): the camera, the light, what is on the table and what
   is under the finger. models.js says what things look like; nothing here knows
   anything about electricity. */
import { COLS, isPost, fxOf, localOf, inFx, legsOf, familyOf } from "./circuit.js";
import { createModels, ROWS, ORDER, TOP, POSTS, BAT_Y, PIN_Y, FIXTURES, xOf, PANEL, TRAINER_LAMP_X, OUTLETS_OF, LINE, BODY, CABLE_AT, LOOSE, SHOWER_Y, AIR, headOf } from "./models.js";
import { solidOf, boxInto, shared, shiftBy, keyAt, wayRound } from "./solids.js";
import { createWeather } from "./weather.js";

/* every hole on the table: the boards', the batteries' posts, the controllers' pins.
   fixtures: { id, kind, dx, dz }, each moved dx, dz from where the first of its kind sits */
export const HOLES = new Map();
function layHoles(fixtures) {
  HOLES.clear();
  for (const f of fixtures) {
    const put = (local, x, z, y) => HOLES.set(inFx(f.id, local), { x: x + f.dx, z: z + f.dz, y });
    if (familyOf(f.kind) === "board") for (const row of ORDER) for (let c = 1; c <= COLS; c++) put(row + c, xOf(c), ROWS[row]);
    for (const [id, p] of Object.entries(FIXTURES[f.kind].posts)) put(id, p.x, p.z, p.y);
  }
}
/** where a hole is on the table (one on no board, as in a tray picture, is where it would be on the first) */
export function spot(hole) {
  if (HOLES.has(hole)) return HOLES.get(hole);
  const loc = localOf(hole), m = /^([a-z]+)(\d+)$/.exec(loc);
  if (POSTS[loc]) return POSTS[loc];
  return m && ROWS[m[1]] != null ? { x: xOf(+m[2]), z: ROWS[m[1]] } : { x: 0, z: 0 };
}

/** The hole `dc` columns and `dr` rows from this one on the same board, or null off it. */
export function shift(hole, dc, dr = 0) {
  if (isPost(hole)) return null;
  const m = /^([a-z]+)(\d+)$/.exec(localOf(hole));
  if (!m) return null;
  const i = ORDER.indexOf(m[1]);
  const row = i < 0 ? null : ORDER[i + dr], col = +m[2] + dc;
  return row && col >= 1 && col <= COLS ? inFx(fxOf(hole), row + col) : null;
}

/** [columns, rows] from one board hole to another (on the same board or another one). */
export function offset(from, to) {
  if (isPost(from) || isPost(to)) return null;
  const p = /^([a-z]+)(\d+)$/.exec(localOf(from)), q = /^([a-z]+)(\d+)$/.exec(localOf(to));
  return p && q ? [q[2] - p[2], ORDER.indexOf(q[1]) - ORDER.indexOf(p[1])] : null;
}

export function createBench(canvas, B) {
  const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true, adaptToDeviceRatio: true });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0, 0, 0, 0);
  // something for the metal and the plastic to reflect
  scene.environmentTexture = B.CubeTexture.CreateFromPrefilteredData("https://assets.babylonjs.com/environments/environmentSpecular.env", scene);
  scene.environmentIntensity = 0.75;

  const camera = new B.ArcRotateCamera("cam", -Math.PI / 2, 0.68, 40, new B.Vector3(-3, 0, 0), scene);
  camera.attachControl(canvas, true);
  camera.lowerBetaLimit = 0.05;
  camera.upperBetaLimit = 1.25;
  camera.lowerRadiusLimit = 12;
  camera.upperRadiusLimit = 220;
  camera.panningSensibility = 60; // two fingers slide a zoomed bench; Reset view brings it home
  camera.wheelDeltaPercentage = 0.02;
  camera.pinchDeltaPercentage = 0.01;

  const sky = new B.HemisphericLight("sky", new B.Vector3(0.2, 1, -0.3), scene);
  sky.intensity = 0.55;
  const sun = new B.DirectionalLight("sun", new B.Vector3(-0.35, -1, 0.45), scene);
  sun.position = new B.Vector3(14, 40, -18);
  sun.intensity = 1.5;
  const shadows = new B.ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = 0.004;
  shadows.setDarkness(0.45);
  const cast = (mesh) => { if (mesh.isPickable) shadows.addShadowCaster(mesh); };
  /* the lamps of whatever is lit. Made once and left dark, so that lighting
     one does not rebuild every material */
  const lamps = [0, 1].map((i) => {
    const light = new B.PointLight(`lamp${i}`, new B.Vector3(0, 4, 0), scene);
    light.intensity = 0;
    light.range = 14;
    return light;
  });
  // only a lit part glows
  const glow = new B.GlowLayer("glow", scene, { blurKernelSize: 48 });
  glow.intensity = 1.4;
  glow.customEmissiveColorSelector = (mesh, sub, material, out) => {
    if (mesh.metadata?.lit) out.set(material.emissiveColor.r, material.emissiveColor.g, material.emissiveColor.b, 1);
    else out.set(0, 0, 0, 0);
  };

  /* The shadows are drawn again only when something on the table has changed, and the glow
     only while something glows: each is a picture of the whole bench drawn again, and a
     tablet cannot afford them on every frame. (For a while after a change, because a new
     thing's shader takes a few frames to be ready.) */
  const shadeMap = shadows.getShadowMap();
  let shadeFor = 60;
  const stirred = () => { shadeFor = 40; };
  function shade() {
    const rate = shadeFor > 0 ? 1 : 0;
    if (shadeMap.refreshRate !== rate) shadeMap.refreshRate = rate;
    if (shadeFor-- > 0) glow.isEnabled = scene.meshes.some((m) => m.metadata?.lit && m.isEnabled());
  }

  const V = (x, y, z) => new B.Vector3(x, y, z), V3 = B.Vector3;
  const models = createModels(scene, B);
  models.table();

  /* ── the boards, batteries and controllers on the table ────── */
  let fixtures = [];
  const fxKey = (f) => `${f.kind}:${f.id}`;
  const nodes = new Map(); // key → its model
  /* what a fixture looks like beyond its kind: the cells in a holder, a trainer's switches */
  const lookOf = (f) => JSON.stringify([f.cells, f.inputs, f.volts, f.mode, f.on, f.plugged, f.flow, f.air, f.live, f.hx, f.hz, f.state, f.inHand, f.charging, f.charge == null ? null : Math.ceil(f.charge / 25)]);
  function buildFixture(kind, id, f = {}) {
    const family = familyOf(kind);
    const made = family === "board" ? models.anyBoard(kind, f) : family === "battery" ? models.battery(kind, f) : family === "tool" ? models.tool(kind, f) : models.controller(kind);
    const node = new B.TransformNode(`fx-${kind}-${id}`, scene);
    const tag = (m) => {
      const was = m.metadata || {};
      if (was.wash || was.weight || was.drum) return; // the moving pieces of a clothes line keep their names
      // a lamp keeps its glow, a switch on it says it is one (act)
      m.metadata = was.hole ? { hole: inFx(id, was.hole) } : { fixture: `${kind}:${id}`, ...(was.lit ? { lit: true } : {}), ...(was.act ? { act: was.act } : {}) };
    };
    for (const m of made) {
      if (!m.parent) m.parent = node; // a lever keeps its hinge
      tag(m);
    }
    for (const m of node.getChildMeshes()) if (!m.metadata?.fixture && !m.metadata?.hole) tag(m); // the pieces of an iron
    return node;
  }
  /* a stripboard's cuts, a perfboard's solder joints and bridges ride on its node; made again when they change */
  const cutsDrawn = new Map(); // key → { said, meshes }
  function cutMarks(f) {
    const key = fxKey(f), said = [f.cuts, f.joints, f.bridges].map((l) => (l || []).join(",")).join(";");
    const had = cutsDrawn.get(key);
    if (had?.said === said) return;
    had?.meshes.forEach((m) => m.dispose());
    const meshes = [...(f.cuts || []).flatMap((c) => models.cutMark(c)), ...(f.joints || []).flatMap((j) => models.solderMark(j)), ...(f.bridges || []).flatMap((b) => models.bridgeMark(b))];
    for (const m of meshes) { m.parent = nodes.get(key); m.isPickable = false; }
    cutsDrawn.set(key, { said, meshes });
  }
  /* A clothes line: what moves on it. The washing is solid to the rain wherever it has got
     to (`clothAt`), and nothing else may be put anywhere along its way. */
  const lines = new Map(); // key → { wash, weight, drum, hung: [{ node, cubes, skin }], at, tilt, swing }
  let clothAt = new Map();
  function hangOut(f, node) {
    const of = (what) => node.getChildTransformNodes(false, (n) => n.metadata?.[what] !== undefined);
    const hung = of("hung").map((n) => ({ node: n, cubes: solidOf(n.getChildMeshes(), B), skin: n.getChildMeshes().find((m) => m.name === "cloth").material }));
    node.metadata.way = boxInto(new Set(node.metadata.cubes), LINE.wash[0] - 1.7 - LINE.slide, LINE.wash[2] + 1.7, LINE.y - 4.7, LINE.y, -0.4, 0.4);
    lines.set(fxKey(f), { wash: of("wash")[0], weight: of("weight")[0], drum: of("drum")[0], hung, at: -1, tilt: 0, swing: 0 });
    moveLine(fxKey(f), f.in || 0, f.wet || []);
  }
  /* the washing to `at` (0 out, 1 in); true while it still swings */
  function moveLine(key, at, wet = [], dt = 0) {
    const l = lines.get(key), f = fixtures.find((x) => fxKey(x) === key);
    if (!l || !f) return false;
    const went = l.at < 0 ? 0 : at - l.at;
    if (went || l.at < 0) {
      l.at = at;
      l.wash.position.x = -LINE.slide * at;
      l.weight.position.y = LINE.fall * at;
      l.drum.rotation.z = at * 26;
      stirred();
    }
    // the hangers lean back as they are pulled along, and swing when they stop
    for (let k = 0, h = dt / 8; k < 8 && dt; k++) { l.swing += ((-(went / dt) * 1.3 - l.tilt) * 40 - l.swing * 4.5) * h; l.tilt += l.swing * h; }
    l.hung.forEach((h, k) => { h.node.rotation.z = -l.tilt * (1 + k * 0.12); const c = 1 - 0.5 * Math.min(1, wet[k] || 0); if (h.skin.baseColor.r !== c) { h.skin.baseColor = new B.Color3(c, c, Math.min(1, c * 1.05)); h.skin.roughness = 0.5 + 0.4 * c; } });
    const swinging = Math.abs(l.tilt) + Math.abs(l.swing) > 0.004;
    if (swinging) { stirred(); wake(); }
    layCloth();
    return swinging;
  }
  let laid = "";
  function layCloth() {
    const now = [...lines].map(([k, l]) => { const f = fixtures.find((x) => fxKey(x) === k); return f ? `${k},${Math.round((f.dx - LINE.slide * l.at) * 2) / 2},${f.dz}` : ""; }).join(";");
    if (now === laid) return;
    laid = now;
    clothAt = new Map();
    for (const [k, l] of lines) {
      const f = fixtures.find((x) => fxKey(x) === k);
      if (!f) continue;
      const by = shiftBy(Math.round((f.dx - LINE.slide * l.at) * 2) / 2, f.dz);
      l.hung.forEach((h, n) => { for (const c of h.cubes) clothAt.set(c + by, `cloth:${n}:${k}`); });
    }
  }
  function setFixtures(list) {
    fixtures = list.map((f) => ({ ...f }));
    const keys = new Set(fixtures.map(fxKey));
    for (const k of lines.keys()) if (!keys.has(k)) lines.delete(k);
    for (const [k, node] of nodes) if (!keys.has(k)) { node.dispose(false, false); nodes.delete(k); cutsDrawn.delete(k); }
    for (const f of fixtures) {
      const was = nodes.get(fxKey(f));
      if (was && was.metadata?.look !== lookOf(f)) { was.dispose(false, false); nodes.delete(fxKey(f)); cutsDrawn.delete(fxKey(f)); }
      if (!nodes.has(fxKey(f))) {
        const node = buildFixture(f.kind, f.id, f);
        const loose = node.getChildTransformNodes(false, (n) => n.metadata?.wash || n.metadata?.weight), still = node.getChildMeshes().filter((m) => !loose.some((n) => m.isDescendantOf(n)));
        node.metadata = { look: lookOf(f), cubes: familyOf(f.kind) === "board" ? null : solidOf(still, B) };
        if (f.kind === "airer") hangOut(f, node);
        node.getChildMeshes().forEach(cast);
        nodes.set(fxKey(f), node);
      }
      nodes.get(fxKey(f)).position.set(f.dx, 0, f.dz);
      cutMarks(f);
    }
    layHoles(fixtures);
    layCloth();
    drawLeads();
    stirred();
    wake();
  }
  /* one being carried: it and its holes go with the finger */
  function moveFixture(key, dx, dz) {
    const f = fixtures.find((x) => fxKey(x) === key);
    if (!f) return;
    Object.assign(f, { dx, dz });
    nodes.get(key)?.position.set(dx, 0, dz);
    layHoles(fixtures);
    drawLeads();
    stirred();
    wake();
  }
  /* the mains leads: from each thing with a plug to the outlet it is in (`at`: the fixture's id
     and which outlet, "3|0"), or to where its plug lies loose. A plug can be picked up (act
     "plug"); the lead cannot. */
  let leadNodes = [];
  const cableOf = (f) => { const c = CABLE_AT[f.kind]; return { end: V(c.x + f.dx, c.y, c.z + f.dz), out: V(...c.out), far: c.far }; };
  let leads = [], carried = null; // carried: the plug in the hand, { key, at, pos }
  const outletAt = (at) => {
    const [id, n] = String(at).split("|"), s = fixtures.find((x) => x.id === id && OUTLETS_OF[x.kind]), o = s && OUTLETS_OF[s.kind][+n];
    return o ? { pos: V(o.x + s.dx, o.y, o.z + s.dz), front: !!o.front, of: s } : null;
  };
  const roomOf = (f) => { const F = FIXTURES[f.kind]; return { x0: F.x + f.dx - F.w / 2, x1: F.x + f.dx + F.w / 2, z0: F.z + f.dz - F.d / 2, z1: F.z + f.dz + F.d / 2 }; };
  const asPlug = (meshes, key) => { for (const m of meshes) m.metadata = { fixture: key, act: "plug" }; return meshes; };
  function drawLeads() {
    leads.forEach((m) => m.dispose());
    leadNodes.forEach((n) => n.dispose());
    leads = [];
    leadNodes = [];
    const used = new Set();
    for (const f of fixtures) {
      const key = fxKey(f);
      if (!CABLE_AT[f.kind] || carried?.key === key) continue;
      const white = f.kind === "socket", into = f.plugged ? outletAt(f.at) : null, a = cableOf(f), l = f.loose || LOOSE[f.kind];
      const x = l.x + f.dx, z = l.z + f.dz;
      const plug = into ? models.plug(into.pos, into.front ? "front" : "up", white) : models.plug(V(x, 0, z), "lying", white, Math.atan2(a.end.x + a.out.x * (a.far || 2) - x, a.end.z + a.out.z * (a.far || 2) - z));
      asPlug(plug.meshes, key);
      // along the table, round whatever is standing on it
      const [from, to] = models.leadSpots(a, plug);
      const way = wayRound(from, to, [...fixtures.filter((q) => q !== f && q !== into?.of).map(roomOf), ...[f, into?.of].filter((q) => q && BODY[q.kind]).map((q) => { const [x0, x1, z0, z1] = BODY[q.kind]; return { x0: q.dx + x0 - 0.4, x1: q.dx + x1 + 0.4, z0: q.dz + z0 - 0.4, z1: q.dz + z1 + 0.4 }; })], [roomOf(f), ...(into ? [roomOf(into.of)] : [])], used);
      leadNodes.push(plug.node);
      leads.push(...plug.meshes, models.grommet(a.end, a.out, white), models.lead(a, plug, way.map((w) => ({ ...w, over: used.has(`${w.x},${w.z}`) })), white));
      way.forEach((w) => used.add(`${w.x},${w.z}`));
    }
    for (const m of leads) { cast(m); if (!m.metadata?.act) m.isPickable = false; }
  }
  /* a plug being carried: it follows the pointer, green rings on the outlets it could go in,
     and sits in the one it is near. Gives that outlet back, or null. */
  let inHand = [], rings = new Map();
  function holdPlug(key, clientX, clientY, free) {
    const f = fixtures.find((x) => fxKey(x) === key);
    if (!f) return null;
    if (!carried) {
      carried = { key };
      drawLeads();
      for (const at of free) {
        const o = outletAt(at);
        if (!o) continue;
        const ring = B.MeshBuilder.CreateTorus("outlet", { diameter: 3, thickness: 0.22, tessellation: 32 }, scene);
        ring.material = models.mat("#2f9e6e", { glow: 0.7 });
        ring.position = o.pos.add(o.front ? V(0, 0, -0.1) : V(0, 0.1, 0));
        if (o.front) ring.rotation.x = Math.PI / 2;
        ring.isPickable = false;
        rings.set(at, ring);
      }
    }
    const rect = canvas.getBoundingClientRect(), k = rect.width / engine.getRenderWidth();
    const view = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    let near = null, best = 44;
    for (const at of rings.keys()) {
      const q = V3.Project(rings.get(at).position, B.Matrix.Identity(), scene.getTransformMatrix(), view);
      const d = Math.hypot(q.x * k + rect.left - clientX, q.y * k + rect.top - clientY);
      if (d < best) { best = d; near = at; }
    }
    inHand.forEach((m) => m.dispose());
    const white = f.kind === "socket", o = near && outletAt(near), g = o ? null : ground(clientX, clientY, 2.5);
    if (!o && !g) { inHand = []; return null; }
    const pos = o ? o.pos : V(g.x, 2, g.z);
    const a = cableOf(f), plug = models.plug(pos, o?.front ? "front" : "up", white);
    inHand = [plug.node, ...plug.meshes, models.grommet(a.end, a.out, white), models.slack(a, plug, white)];
    inHand.forEach((m) => { m.isPickable = false; });
    for (const [at, ring] of rings) ring.scaling.setAll(at === near ? 1.25 : 1);
    stirred();
    wake();
    return near;
  }
  function dropPlug() {
    carried = null;
    inHand.forEach((m) => m.dispose());
    inHand = [];
    rings.forEach((r) => r.dispose());
    rings.clear();
    drawLeads();
    stirred();
    wake();
  }
  /* the iron in the hand: over the hole the pointer is on, tip down on it */
  const hands = new Map();
  function handIron(kind, hole) {
    for (const [k, h] of hands) h.node.setEnabled(k === kind && !!hole);
    stirred();
    if (!kind || !hole) return wake();
    if (!hands.has(kind)) {
      const h = models.pen(kind, "ready");
      h.meshes.forEach((m) => { cast(m); m.isPickable = false; });
      models.aim(h.node, new B.Vector3(0.72, 0.66, -0.2));
      hands.set(kind, h);
    }
    const s = spot(hole);
    hands.get(kind).node.position = V(s.x, TOP + 0.1, s.z);
    wake();
  }
  /* solder wire touching the joint for a moment while it melts: from the hand's other
     side for an iron, out of its own nozzle for the feeder */
  function feedWire(hole, kind) {
    const s = spot(hole), at = V(s.x, TOP + 0.15, s.z);
    const from = kind === "feeder" ? at.add(V(0.25, 0.9, -0.5)) : at.add(V(-1.6, 1.6, -1.1));
    const wire = models.solderWire(from, at);
    wire.isPickable = false;
    wake();
    setTimeout(() => { wire.dispose(); wake(); }, 450);
  }
  /* one on its way out of the tray: the model itself, see-through */
  const ghosts = new Map();
  function ghostFixture(kind, dx, dz) {
    for (const [k, g] of ghosts) g.setEnabled(k === kind && dx != null);
    stirred();
    if (!kind || dx == null) return wake();
    if (!ghosts.has(kind)) {
      const g = buildFixture(kind, "ghost");
      g.getChildMeshes().forEach((m) => { m.isPickable = false; m.visibility = 0.55; });
      ghosts.set(kind, g);
    }
    ghosts.get(kind).position.set(dx, 0, dz);
    wake();
  }

  const holeTop = (id) => {
    const p = spot(id);
    return V(p.x, p.y ?? (localOf(id).startsWith("bat") ? BAT_Y : isPost(id) ? PIN_Y : TOP), p.z);
  };

  const marker = B.MeshBuilder.CreateTorus("marker", { diameter: 0.95, thickness: 0.18, tessellation: 24 }, scene);
  marker.material = models.mat("#2f9e6e", { glow: 0.6 });
  marker.isPickable = false;
  marker.setEnabled(false);

  /* ── parts ─────────────────────────────────────────────────── */
  const draw = (p, i, look, parent, way = null) => {
    const [A, Z] = way?.ends || [holeTop(p.a), holeTop(p.b)];
    models.part(p, i, look.leds.get(p.id) || { brightness: 0 }, A, Z, parent,
      legsOf(p).map((l) => ({ pin: l.pin, at: holeTop(l.hole) })), way?.path);
  };

  /* ── the space things fill: nothing passes through anything else ── */
  const TOUCH = 5; // sharing fewer cubes than this is only touching
  const shapes = new Map(); // a part's shape and place → its cubes
  const shapeKey = (p) => {
    const { id, wet, temp, c, brightness, ...rest } = p, A = holeTop(p.a), Z = holeTop(p.b);
    return JSON.stringify([rest, A.x, A.y, A.z, Z.x, Z.y, Z.z]);
  };
  /* plugs on one battery post stand one on top of another, as stacking plugs do */
  function endsOf(p, parts) {
    const before = parts.slice(0, Math.max(0, parts.findIndex((q) => q.id === p.id)) || (parts.some((q) => q.id === p.id) ? 0 : parts.length)).filter((q) => q.type === "wire");
    return [p.a, p.b].map((h) => holeTop(h).add(V(0, 1.75 * before.filter((q) => q.a === h || q.b === h).length, 0)));
  }
  /* has each end of this wire another plug on top of it? */
  const underOf = (p, parts) => {
    const at = parts.findIndex((q) => q.id === p.id);
    return [p.a, p.b].map((h) => at >= 0 && parts.some((q, k) => k > at && q.type === "wire" && (q.a === h || q.b === h)));
  };
  /* a wire's two plugs and the first of the wire above each: its middle finds its own way */
  function feetOf(ends) {
    const s = new Set();
    for (const e of ends) {
      boxInto(s, e.x - 0.4, e.x + 0.4, e.y + 0.18, e.y + 2, e.z - 0.4, e.z + 0.4);
      boxInto(s, e.x - 0.2, e.x + 0.2, e.y + 2, e.y + 2.6, e.z - 0.2, e.z + 0.2);
    }
    return s;
  }
  function shapeOf(p, parts, holder = null) {
    if (p.type === "wire") return feetOf(endsOf(p, parts));
    const key = shapeKey(p);
    if (!shapes.has(key)) {
      if (shapes.size > 400) shapes.clear();
      const node = holder || new B.TransformNode("shape", scene);
      if (!holder) draw({ ...p, id: "shape" }, 0, { leds: new Map() }, node);
      shapes.set(key, solidOf(node.getChildMeshes().filter((m) => m.metadata?.part), B));
      if (!holder) node.dispose(false, false);
    }
    return shapes.get(key);
  }
  /* what stands on the table beside the boards: its cubes where it was made, moved to where it is */
  const standing = (all = true) => fixtures.filter((f) => familyOf(f.kind) !== "board").map((f) => ({ f, cubes: (all && nodes.get(fxKey(f))?.metadata.way) || nodes.get(fxKey(f))?.metadata.cubes, by: shiftBy(f.dx, f.dz) })).filter((s) => s.cubes);
  /** What `part` would pass through if it were put there: { part } or { fixture }, or null.
   *  `parts`: everything on the bench (itself left out by its id). */
  function bump(part, parts) {
    const mine = shapeOf(part, parts), holes = new Set(legsOf(part).map((l) => l.hole));
    for (const q of parts) {
      if (q.id === part.id || legsOf(q).some((l) => holes.has(l.hole))) continue; // on one post or peg they are meant to meet
      if (shared(mine, shapeOf(q, parts), TOUCH) >= TOUCH) return { part: q };
    }
    for (const { f, cubes, by } of standing()) {
      if ([part.a, part.b].some((h) => isPost(h) && fxOf(h) === f.id)) continue;
      if (shared(mine, cubes, TOUCH, -by) >= TOUCH) return { fixture: f };
    }
    return null;
  }
  /** what a battery, a stand... would pass through where it is now, or null */
  function fixtureBump(key, parts) {
    const all = standing(), me = all.find((s) => fxKey(s.f) === key);
    if (!me) return null;
    for (const q of parts) {
      if (legsOf(q).some((l) => isPost(l.hole) && fxOf(l.hole) === me.f.id)) continue;
      if (shared(shapeOf(q, parts), me.cubes, TOUCH, -me.by) >= TOUCH) return { part: q };
    }
    for (const s of all) if (s !== me && shared(s.cubes, me.cubes, TOUCH, me.by - s.by) >= TOUCH) return { fixture: s.f };
    return null;
  }
  /* every cube that is filled → whose: parts by id, the rest as "fx:kind:id" */
  let filled = new Map();
  const wires = new Map(); // a wire's id → { ends, path }
  const RING = [[0, 0, 0], [0.27, 0, 0], [-0.27, 0, 0], [0, 0, 0.27], [0, 0, -0.27], [0, -0.27, 0], [0, 0.27, 0]];
  /* the first way for a wire, from the lowest and straightest up, that touches nothing */
  function routeWire(p, i, ends, under) {
    let best = null;
    const tries = [];
    for (const bow of [0, 1.2, -1.2, 2.4, -2.4, 4, -4, 6, -6]) for (let lift = 0; lift <= 12; lift += 0.6) tries.push([lift, bow, lift + Math.abs(bow) * 1.3]);
    tries.sort((x, y) => x[2] - y[2]);
    for (const [lift, bow] of tries) {
      const path = models.wirePath(i, ...ends, lift, bow, under);
      let hits = 0;
      for (const q of path) for (const [x, y, z] of RING) {
        const who = filled.get(keyAt(q.x + x, q.y + y, q.z + z));
        if (who !== undefined && who !== p.id) hits++;
      }
      if (!best || hits < best.hits) best = { path, hits };
      if (!hits) break;
    }
    return best;
  }
  function fill(parts) {
    filled = new Map();
    const put = (cubes, who, by = 0) => { for (const k of cubes) filled.set(k + by, who); };
    for (const { f, cubes, by } of standing(false)) put(cubes, `fx:${fxKey(f)}`, by);
    for (const p of parts) put(shapeOf(p, parts, p.type === "wire" ? null : holders.get(p.id)), p.id);
  }
  /* the wires' ways, worked out together once everything solid is in its place */
  function layWires(parts) {
    wires.clear();
    parts.forEach((p, i) => {
      if (p.type !== "wire") return;
      const ends = endsOf(p, parts), { path, hits } = routeWire(p, i, ends, underOf(p, parts));
      wires.set(p.id, { ends, path, hits });
      for (const q of path) for (const [x, y, z] of RING) { const k = keyAt(q.x + x * 0.6, q.y + y * 0.6, q.z + z * 0.6); if (!filled.has(k)) filled.set(k, p.id); }
    });
  }

  let drawn = null, spinners = [], dials = [], screens = [];
  /* what each multimeter's window shows: id → { digits, unit } */
  const displays = new Map();
  const showDisplay = (n) => { const d = displays.get(n.metadata.lcd) || { digits: "", unit: "" }; n.material = models.lcd(d.digits, d.unit); };
  /* each meter's needle: where it is and how fast it moves (0 is the left end of the
     scale, 1 the right), and where the current through the coil is pushing it */
  const needles = new Map(), aims = new Map();
  const turnNeedle = (n) => { n.rotation.z = n.metadata.swing * (1 - 2 * (needles.get(n.metadata.needle)?.at ?? 0)); };
  // how fast each motor turns, and how far it has gone, kept across redraws
  const speeds = new Map(), angles = new Map();
  /** parts: the bench; look.leds: id → { brightness, burnt, spin }. */
  /* each part in a holder of its own, so one can be redrawn without the rest */
  const holders = new Map();
  function drawOne(p, i, look) {
    const holder = new B.TransformNode(`part-${p.id}`, scene);
    holder.parent = drawn;
    holders.set(p.id, holder);
    draw(p, i, look, holder, wires.get(p.id));
  }
  /* light thrown by the two brightest, and the room dimmed so that it shows */
  function lightRoom(made) {
    const shining = made.filter((n) => n.metadata?.shine).sort((x, y) => y.metadata.shine.power - x.metadata.shine.power);
    lamps.forEach((light, i) => {
      const from = shining[i];
      light.intensity = from ? 55 * from.metadata.shine.power : 0;
      if (!from) return;
      light.position = from.getAbsolutePosition().add(V(0, 0.6, 0));
      light.diffuse = B.Color3.FromHexString(from.metadata.shine.colour);
      light.specular = light.diffuse;
    });
    const dim = shining.length ? Math.min(1, 0.4 + shining[0].metadata.shine.power) : 0;
    sun.intensity = 1.5 - dim;
    sky.intensity = 0.55 - 0.3 * dim;
    scene.environmentIntensity = 0.75 - 0.45 * dim;
  }
  /** Redraw only these parts (LEDs following an AC wave): new see-through meshes take
   *  a frame or two to show, so redrawing everything made labels and water blink. */
  /* each oscilloscope's screen: one canvas it keeps, redrawn as its samples come in */
  const scopeMats = new Map(), traces = new Map();
  function scopeMat(id) {
    if (!scopeMats.has(id)) {
      const m = models.painted(`scope-${id}`, 512, 320, () => {}, { rough: 0.25 });
      m.emissiveTexture = m.baseTexture;
      m.emissiveColor = new B.Color3(1, 1, 1);
      scopeMats.set(id, m);
      drawTrace(id);
    }
    return scopeMats.get(id);
  }
  function drawTrace(id) {
    const m = scopeMats.get(id);
    if (!m) return;
    const tex = m.baseTexture, g = tex.getContext(), W = 512, H = 320, top = 36;
    const tr = traces.get(id) || { mode: "scope", samples: [], now: 0 };
    g.fillStyle = "#06150f";
    g.fillRect(0, 0, W, H);
    // the grid: 8 across, 6 down
    g.strokeStyle = "#1f4a36";
    g.lineWidth = 1;
    for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo((k * W) / 8, top); g.lineTo((k * W) / 8, H); g.stroke(); }
    for (let k = 0; k <= 6; k++) { g.beginPath(); g.moveTo(0, top + (k * (H - top)) / 6); g.lineTo(W, top + (k * (H - top)) / 6); g.stroke(); }
    const S = tr.samples, logic = tr.mode === "logic";
    const peak = Math.max(0.01, ...S.map((p) => Math.max(Math.abs(p.a), Math.abs(p.b))));
    const div = [0.5, 1, 2, 5].find((d) => d * 3 >= peak) || 5; // three divisions above the middle line
    const x = (t) => W - ((tr.now - t) / 2) * W;
    g.font = "700 22px monospace";
    g.textBaseline = "middle";
    g.fillStyle = "#9fe8c4";
    g.fillText(logic ? "LOGIC  0.25 s/div" : `${div} V/div  0.25 s/div`, 10, top / 2);
    if (!S.length) { g.fillText("no signal: press Simulate", 120, H / 2); tex.update(); return; }
    const lanes = [["a", "#ffd43b"], ["b", "#4dabf7"]];
    for (const [k, colour] of lanes) {
      g.strokeStyle = colour;
      g.lineWidth = 3;
      g.beginPath();
      S.forEach((p, i) => {
        const v = p[k];
        const y = logic ? top + (k === "a" ? 0.15 : 0.6) * (H - top) + (v > 2.5 ? 0 : 0.25 * (H - top))
          : top + (H - top) / 2 - (v / div) * ((H - top) / 6);
        if (i) g.lineTo(x(p.t), y); else g.moveTo(x(p.t), y);
      });
      g.stroke();
    }
    if (logic) { g.fillStyle = "#ffd43b"; g.fillText("CH1", W - 60, top + 0.12 * (H - top)); g.fillStyle = "#4dabf7"; g.fillText("CH2", W - 60, top + 0.57 * (H - top)); }
    tex.update();
  }
  /* ── rain and wind ─────────────────────────────────────────── */
  /* how high the flat top under a place is: a board's, or the table's */
  function surfaceAt(x, z) {
    for (const f of fixtures) {
      if (familyOf(f.kind) !== "board") continue;
      const F = FIXTURES[f.kind];
      if (Math.abs(x - F.x - f.dx) < F.w / 2 && Math.abs(z - F.z - f.dz) < F.d / 2) return TOP;
    }
    return 0;
  }
  let clouds = null;
  /** The weather on by dt: which parts were hit by how many drops, and whether anything moves. */
  function weather(dt, parts) {
    const showers = fixtures.filter((f) => f.kind === "shower" && f.flow), winds = fixtures.filter((f) => f.kind === "dryer" && f.live && f.air);
    if (!clouds && !showers.length && !winds.length) return { hits: new Map(), moving: false };
    clouds ||= createWeather(scene, B, { water: models.water, surfaceAt, filled: () => (clothAt.size ? { get: (k) => clothAt.get(k) ?? filled.get(k) } : filled), dim: (m) => glow.addExcludedMesh(m) });
    const u = V(AIR.u.x, AIR.u.y, AIR.u.z).normalize();
    const out = clouds.step(dt, showers.map((f) => { const h = headOf(f); return { x: f.dx + h.x, y: SHOWER_Y, z: f.dz + h.z, flow: f.flow }; }),
      winds.map((f) => { const h = headOf(f), to = V(f.dx + h.x, AIR.y, f.dz + h.z); return { to, from: to.add(u.scale(AIR.off)), hot: f.air === 2 }; }),
      parts.filter((p) => p.type === "rain" && p.wet > 0.3).map((p) => { const a = spot(p.a), b = spot(p.b); return { wet: p.wet, x: (a.x + b.x) / 2, y: TOP + 1.7, z: (a.z + b.z) / 2, w: 4.6, d: 3.6 }; }));
    if (out.moving || out.damp) wake();
    return out;
  }
  /** how wet a rain plate looks, without drawing it afresh */
  function wetPlate(id, wet) { const h = holders.get(id); if (h) { models.setWet(h.getChildMeshes(), wet); wake(); } }

  function relight(parts, look, ids) {
    if (!drawn) return show(parts, look);
    for (const id of ids) {
      const i = parts.findIndex((p) => p.id === id);
      if (i < 0) continue;
      holders.get(id)?.dispose(false, false);
      drawOne(parts[i], i, look);
      holders.get(id).getChildMeshes().forEach(cast);
      holders.get(id).getChildMeshes().filter((n) => n.metadata?.scope).forEach((n) => { n.material = scopeMat(n.metadata.scope); });
    }
    lightRoom(drawn.getDescendants());
    stirred();
    if (glowKey) hoverGlow(glowKey);
    wake();
  }
  /* what the mouse is over: the whole part (or battery, controller...) is washed with a
     light blue, so it is clear what a press would pick up or work */
  let glowKey = null, glowing = [];
  const GLOW = new B.Color3(0.43, 0.72, 0.91);
  function hoverGlow(key) {
    for (const m of glowing) if (!m.isDisposed()) m.renderOverlay = false;
    glowKey = key;
    glowing = !key ? [] : scene.meshes.filter((m) => m.isEnabled() && m.metadata && (key.part ? m.metadata.part === key.part : m.metadata.fixture === key.fixture));
    const tall = /^(shower|dryer):/.test(key?.fixture || ""); // a big shiny thing needs only a tint
    for (const m of glowing) { m.overlayColor = GLOW; m.overlayAlpha = tall ? 0.18 : 0.45; m.renderOverlay = true; }
    wake();
  }
  function show(parts, look) {
    drawn?.dispose(false, false);
    drawn = new B.TransformNode("parts", scene);
    holders.clear();
    // the parts first; then the wires, which find their way over and round them
    parts.forEach((p, i) => { if (p.type !== "wire") drawOne(p, i, look); });
    fill(parts);
    layWires(parts);
    parts.forEach((p, i) => { if (p.type === "wire") drawOne(p, i, look); });
    const made = drawn.getDescendants();
    spinners = made.filter((n) => n.metadata?.rotor);
    for (const n of spinners) n.rotation.x = angles.get(n.metadata.rotor) || 0;
    dials = made.filter((n) => n.metadata?.needle);
    dials.forEach(turnNeedle);
    screens = made.filter((n) => n.metadata?.lcd);
    screens.forEach(showDisplay);
    made.filter((n) => n.metadata?.scope).forEach((n) => { n.material = scopeMat(n.metadata.scope); });
    lightRoom(made);
    if (glowKey) hoverGlow(glowKey); // the part was drawn afresh: wash the new one
    // each power supply's display: the volts across its posts and the amps it gives; its CV or CC lamp
    for (const f of fixtures) {
      if (f.kind !== "psu") continue;
      const now = look.psus?.get(f.id) || { volts: f.volts ?? 5, amps: 0, cc: false };
      const at = models.psuScreen(), shift = V(f.dx, 0, f.dz);
      for (const [where, digits, unit] of [[at.volts, Math.max(0, now.volts).toFixed(2).padStart(5, " "), "V"], [at.amps, Math.max(0, now.amps).toFixed(3), "A"]]) {
        const plane = B.MeshBuilder.CreatePlane("psu-lcd", { width: at.width, height: at.width * 0.36 }, scene);
        plane.position = where.add(shift);
        plane.rotation.y = 0;
        plane.material = models.lcd(digits, unit);
        plane.parent = drawn;
        plane.isPickable = false;
      }
      for (const [where, lit, colour] of [[at.cv, !now.cc, "#33ff77"], [at.cc, now.cc, "#ff3b2f"]]) {
        const dot = B.MeshBuilder.CreateSphere("psu-lamp", { diameter: 0.4, segments: 10 }, scene);
        dot.position = where.add(shift);
        dot.material = models.mat(lit ? colour : "#3a3d42", lit ? { glow: 1.2 } : { rough: 0.5 });
        dot.parent = drawn;
        dot.isPickable = false;
      }
    }
    // a logic trainer's lamp glows when its post is high
    for (const f of fixtures) {
      if (f.kind !== "logic") continue;
      TRAINER_LAMP_X.forEach((x, k) => {
        if (!look.trainer?.get(inFx(f.id, `ll${k + 1}`))) return;
        const dome = B.MeshBuilder.CreateSphere("lit", { diameter: 0.9, slice: 0.5, segments: 16 }, scene);
        dome.position = V(x + f.dx, PANEL.top + 0.2, PANEL.z + f.dz);
        dome.material = models.mat("#ff3b2f", { glow: 1.2 });
        dome.parent = drawn;
        dome.isPickable = false;
        dome.metadata = { lit: true };
      });
    }
    // a pin the code has switched on glows, on every controller
    for (const f of fixtures) {
      if (familyOf(f.kind) !== "uno") continue;
      for (const [id, on] of Object.entries(look.pins || {})) {
        if (!on) continue;
        const lamp = models.box(0.4, 0.2, 0.7, V(POSTS[id].x - 0.75 + f.dx, 0.62, POSTS[id].z + f.dz), models.mat("#4dff88", { glow: 1 }), null, drawn);
        lamp.metadata = { lit: true };
      }
    }
    drawn.getChildMeshes().forEach(cast);
    stirred();
    wake();
  }

  /** What is at (clientX, clientY): { hole, part, end, fixture }, each or null.
   *  fixture: a board, battery or controller grabbed where there is no hole. */
  function at(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left, y = clientY - rect.top;
    // a finger is wider than a resistor: look a little way around it too
    let hit = null;
    for (const [dx, dy] of [[0, 0], [0, -9], [0, 9], [-9, 0], [9, 0]]) {
      hit = scene.pick(x + dx, y + dy, (m) => m.isPickable && !!m.metadata);
      if (hit?.hit) break;
    }
    const meta = hit?.pickedMesh?.metadata || {};
    if (meta.hole) return { hole: meta.hole, part: null, end: null, fixture: null };
    const ray = scene.createPickingRay(x, y, B.Matrix.Identity(), camera);
    const snap = (height, posts, reach) => {
      const t = (height - ray.origin.y) / ray.direction.y;
      if (t <= 0) return null;
      const p = ray.origin.add(ray.direction.scale(t));
      let best = reach, found = null;
      for (const [id, h] of HOLES) {
        if (isPost(id) !== posts) continue;
        const d = Math.hypot(h.x - p.x, h.z - p.z);
        if (d < best) { best = d; found = id; }
      }
      return found;
    };
    // a battery or a controller is picked up by its body (its posts and pins are meshes of their own); a board where no hole is near
    if (meta.fixture && familyOf(meta.fixture.split(":")[0]) !== "board") return { hole: null, part: null, end: null, fixture: meta.fixture, act: meta.act || null };
    // a post counts even when a wire's pin is sitting on top of it
    // each post is looked for at its own height: a battery's studs stand higher than a controller's pins
    let post = null, best = 1;
    for (const [id, h] of HOLES) {
      if (!isPost(id) || h.y == null) continue;
      const t = (h.y - ray.origin.y) / ray.direction.y;
      if (t <= 0) continue;
      const q = ray.origin.add(ray.direction.scale(t)), d = Math.hypot(h.x - q.x, h.z - q.z);
      if (d < best) { best = d; post = id; }
    }
    const hole = post || snap(TOP, false, 0.75);
    return { hole, part: meta.part ?? null, end: meta.end ?? null, fixture: !hole && !meta.part ? meta.fixture ?? null : null };
  }

  /** where on the table (y = 0) a point of the screen is */
  /* from here, is there nothing standing between the eye and this point? (look() first:
     a thing just put down has not been placed yet) */
  const look = () => scene.render();
  function clearView(x, y, z) {
    const w = engine.getRenderWidth(), h = engine.getRenderHeight(), k = engine.getHardwareScalingLevel();
    const q = V3.Project(V(x, y, z), B.Matrix.Identity(), scene.getTransformMatrix(), camera.viewport.toGlobal(w, h));
    if (q.x < 0 || q.y < 0 || q.x > w || q.y > h) return false;
    const hit = scene.pick(q.x * k, q.y * k, (m) => m.isPickable && !!m.metadata && m.isEnabled());
    return !hit?.hit || V3.Distance(hit.pickedPoint, camera.globalPosition) > V3.Distance(V(x, y, z), camera.globalPosition) - 0.6;
  }
  function ground(clientX, clientY, y = 0) {
    const rect = canvas.getBoundingClientRect();
    const ray = scene.createPickingRay(clientX - rect.left, clientY - rect.top, B.Matrix.Identity(), camera);
    if (ray.direction.y >= -1e-4) return null;
    const p = ray.origin.add(ray.direction.scale((y - ray.origin.y) / ray.direction.y));
    return { x: p.x, z: p.z };
  }

  /* the part in the hand: the same model, see-through, not yet on the board */
  let held = null, heldKey = "";
  function preview(part, parts = []) {
    // only remade when it would land somewhere else, not on every move of the finger
    const key = part ? JSON.stringify([part.type, part.a, part.b, part.ohms, part.colour, part.turn, part.mode, part.chip]) : "";
    if (key === heldKey) return;
    heldKey = key;
    stirred();
    held?.dispose(false, false);
    held = null;
    wake();
    if (!part) return;
    held = new B.TransformNode("held", scene);
    let way = null;
    if (part.type === "wire") {
      const ends = endsOf(part, parts);
      way = { ends, path: routeWire(part, 0, ends, underOf(part, parts)).path };
    }
    draw({ ...part, id: "held" }, 0, { leds: new Map() }, held, way);
    held.getChildMeshes().forEach((m) => { m.isPickable = false; m.visibility = 0.65; });
  }

  /** A picture of each model, for the tray. samples: [{ key, part }] → { key: dataUrl };
   *  each(key, dataUrl) is told of each one as soon as it is taken */
  async function pictures(samples, each) {
    const LAYER = 0x10000000;
    const lens = new B.ArcRotateCamera("lens", -Math.PI / 2, 0.8, 8, V(0, 0, 0), scene);
    lens.layerMask = LAYER;
    const out = {};
    for (const { key, part, fixture } of samples) {
      if (fixture) {
        const node = buildFixture(fixture, "sample", fixture === "shower" ? { hx: 7, hz: -3, flow: 1 } : fixture === "dryer" ? { hx: -3, hz: -6 } : {});
        node.position.z = 200;
        node.getChildMeshes().forEach((m) => { m.layerMask = LAYER; m.isPickable = false; });
        const F = FIXTURES[fixture];
        const [up, radius] = { board: [0, 38], strip: [0, 38], perf: [0, 38], pcb: [0, 38], snap: [0, 38], spring: [0, 38], logic: [0, 44], cells: [1.2, 27], psu: [2.8, 21], fgen: [2.8, 21], battery: [3.6, 15], uno: [0.6, 16], esp: [0.6, 16], aa3: [1.2, 25], coin: [0.6, 13], socket: [1.2, 19], wall: [3.8, 17], airer: [5, 33], station: [2.5, 26], cordless: [1.2, 15], feeder: [1.5, 18], shower: [7, 30], dryer: [5.5, 27] }[fixture];
        lens.target = V(F.x + (fixture === "shower" ? 3.5 : 0), up, F.z + 200 - (["shower", "dryer"].includes(fixture) ? 4 : 0));
        lens.radius = radius;
        await scene.whenReadyAsync();
        out[key] = await B.Tools.CreateScreenshotUsingRenderTargetAsync(engine, lens, { width: 240, height: 200 });
        each?.(key, out[key]);
        node.dispose(false, false);
        continue;
      }
      const node = new B.TransformNode("sample", scene);
      draw(part, 0, { leds: new Map() }, node);
      node.position.z = 200; // well away from the bench
      node.getChildMeshes().forEach((m) => { m.layerMask = LAYER; m.isPickable = false; });
      const A = holeTop(part.a), Z = holeTop(part.b);
      const [up, radius] = {
        wire: [1.8, 6.6], resistor: [0.7, 4.8], led: [1.45, 4.4], switch: [1.6, 5], lamp: [2.1, 5.8], buzzer: [0.9, 4.6],
        motor: [1.8, 7], button: [0.9, 4.4], diode: [0.7, 4.8], knob: [1.4, 5], ldr: [1.2, 3.8],
        voltmeter: [1.4, 7.4], ammeter: [1.4, 7.4], galvanometer: [1.4, 7.4], pot: [1.3, 5.2], fuse: [0.8, 5.4], dmm: [2.4, 9.6],
        npn: [1.6, 5], scope: [5.5, 17], probe: [1.2, 9], pnp: [1.6, 5], nmos: [1.6, 5], spdt: [1.4, 5.4], slide: [0.8, 5], dpdt: [1.6, 6.4], breaker: [1.2, 5.2], ccap: [1.6, 4.4], ecap: [1.8, 6], coil: [1.6, 6.4], xup: [2, 9.5], xdown: [2, 9.5], zener: [0.9, 4.8], servo: [3.8, 15], piezo: [2.3, 7.5], solenoid: [1.6, 6.6], relay: [1.6, 9], opto: [0.8, 5.2], bicolor: [1.45, 4.4], rgbcc: [1.9, 5.8], rgbca: [1.9, 5.8], seg7: [0.9, 10], matrix: [0.9, 12.5], solar: [2.4, 8], ntc: [1.8, 4.2], ptc: [2, 4.2], rain: [1.6, 6.4], chip: part.chip === "nano" ? [1.2, 10] : [0.8, part.chip === "mcu" ? 6.4 : 9],
      }[part.type];
      lens.target = V((A.x + Z.x) / 2, TOP + up, (A.z + Z.z) / 2 + 200);
      lens.radius = radius;
      lens.beta = { seg7: 0.45, matrix: 0.45 }[part.type] ?? 0.8; // a display is seen from above, its face toward you
      await scene.whenReadyAsync();
      out[key] = await B.Tools.CreateScreenshotUsingRenderTargetAsync(engine, lens, { width: 240, height: 200 });
      each?.(key, out[key]);
      node.dispose(false, false);
    }
    lens.dispose();
    scene.activeCamera = camera;
    return out;
  }

  function mark(hole) {
    wake();
    marker.setEnabled(!!hole);
    if (hole) marker.position = holeTop(hole).add(V(0, 0.08, 0));
  }

  /* far enough back for the whole bench, in the part of the screen nothing lies
     over. On an upright screen it is looked at from the battery end, so the long
     board runs up the screen. */
  let cover = { left: 0, right: 0, top: 0, bottom: 0 };
  function frame(next) {
    cover = next || cover;
    wake();
    const W = canvas.clientWidth, H = Math.max(1, canvas.clientHeight);
    const w = Math.max(120, W - cover.left - cover.right), h = Math.max(120, H - cover.top - cover.bottom);
    const half = Math.tan(camera.fov / 2);
    const upright = w / h < 0.85;
    // everything on the table, with a margin
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const f of fixtures) {
      const F = FIXTURES[f.kind];
      x0 = Math.min(x0, F.x + f.dx - F.w / 2); x1 = Math.max(x1, F.x + f.dx + F.w / 2);
      z0 = Math.min(z0, F.z + f.dz - F.d / 2); z1 = Math.max(z1, F.z + f.dz + F.d / 2);
    }
    for (const f of fixtures) if (LOOSE[f.kind] && !f.plugged) { // and the plugs lying loose
      const l = f.loose || LOOSE[f.kind];
      x0 = Math.min(x0, f.dx + l.x - 1.5); x1 = Math.max(x1, f.dx + l.x + 1.5); z0 = Math.min(z0, f.dz + l.z - 1.5); z1 = Math.max(z1, f.dz + l.z + 1.5);
    }
    if (!fixtures.length) [x0, x1, z0, z1] = [-16.5, 16.5, -9.2, 9.2];
    const hw = (x1 - x0) / 2 + 1.8, hd = (z1 - z0) / 2 + 1.8;
    camera.target = V((x0 + x1) / 2, 0, (z0 + z1) / 2);
    camera.alpha = upright ? Math.PI : -Math.PI / 2;
    camera.beta = upright ? 0.5 : 0.66;
    const [across, deep] = upright ? [hd, hw] : [hw, hd];
    camera.radius = Math.max(across * H / (half * w), deep * H / (half * h)) + 6;
    // slide the picture into the middle of the free space
    const unit = 2 * half * camera.radius / H;
    camera.targetScreenOffset = new B.Vector2((cover.left - cover.right) / 2 * unit, (cover.bottom - cover.top) / 2 * unit);
  }

  /* draw while something is changing; at rest only now and then (a late shader or
     texture still turns up), so a still bench does not drain a phone */
  let busy = 120, last = 0;
  const wake = () => { busy = 60; };
  let tick = null;
  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    const alive = tick?.(dt) || false;
    let turning = false;
    for (const [id, s] of speeds) {
      if (!s) continue;
      turning = true;
      stirred();
      angles.set(id, ((angles.get(id) || 0) + dt * 22 * s) % (Math.PI * 2));
    }
    for (const n of spinners) n.rotation.x = angles.get(n.metadata.rotor) || 0;
    // a moving coil: its hairspring pulls the needle toward the reading, the air
    // vane damps it, so it swings a little past and settles; the stops at each end
    // of the scale knock it back
    for (const [id, aim] of aims) {
      const n = needles.get(id);
      if (!n) continue;
      if (Math.abs(n.at - aim) < 1e-4 && Math.abs(n.speed) < 1e-3) { n.at = aim; n.speed = 0; continue; }
      turning = true;
      for (let k = 0; k < 8; k++) {
        const h = dt / 8;
        n.speed += h * (90 * (aim - n.at) - 11 * n.speed);
        n.at += h * n.speed;
        if (n.at < -0.03 || n.at > 1.03) {
          n.at = Math.max(-0.03, Math.min(1.03, n.at));
          n.speed *= -0.25;
        }
      }
    }
    dials.forEach(turnNeedle);
    if (!turning && !alive && busy <= 0 && now - last < 600) return;
    busy--;
    last = now;
    shade();
    scene.render();
  });
  camera.onViewMatrixChangedObservable.add(wake);
  for (const type of ["pointerdown", "pointermove", "wheel"]) canvas.addEventListener(type, wake, { passive: true });
  new ResizeObserver(() => { engine.resize(); frame(); wake(); }).observe(canvas); // the whole bench stays in view
  frame();

  return {
    show, relight, bump, fixtureBump, wires, weather, wetPlate, at, mark, glow: hoverGlow, handIron, feedWire, frame, preview, pictures, ground, setFixtures, moveLine, holdPlug, dropPlug, look, clearView, moveFixture, ghostFixture,
    /** id → { digits, unit }: what each multimeter's window shows, without redrawing the bench */
    display: (next) => {
      let changed = false;
      for (const [id, d] of next) {
        const was = displays.get(id);
        if (was?.digits === d.digits && was?.unit === d.unit) continue;
        displays.set(id, d);
        changed = true;
      }
      if (!changed) return;
      screens.forEach(showDisplay);
      wake();
    },
    /** id → turns: motors speed up and slow down without the bench being redrawn */
    /** id → { at, rest }: where each needle is pushed (rest: where a new one starts) */
    aim: (next) => {
      for (const id of [...aims.keys()]) if (!next.has(id)) { aims.delete(id); needles.delete(id); }
      let changed = false;
      for (const [id, { at, rest }] of next) {
        if (!needles.has(id)) needles.set(id, { at: Math.max(-0.03, Math.min(1.03, rest)), speed: 0 });
        if (Math.abs((aims.get(id) ?? -9) - at) > 1e-4) changed = true;
        aims.set(id, at);
      }
      if (changed) wake(); // the render loop keeps going while a needle moves
    },
    /** id → { mode, now, samples }: redraw each oscilloscope's screen */
    trace: (next) => { for (const [id, t] of next) { traces.set(id, t); drawTrace(id); } wake(); },
    spin: (next) => { speeds.clear(); for (const [id, s] of next) speeds.set(id, s); wake(); },
    /** fn(dt) → true while it still has something to do */
    onTick: (fn) => { tick = fn; },
    hold: (held) => (held ? camera.detachControl() : camera.attachControl(canvas, true)),
  };
}
