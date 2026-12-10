/* The 3D bench (Babylon): the breadboard, the battery, the parts on it, and
   finding what is under the finger. It draws what it is given and knows
   nothing about electricity. */
import { COLS, isPost } from "./circuit.js";

/* where every hole is, in board units (one unit = one hole spacing) */
const ROWS = {
  bn: -8.2, bp: -7.1, a: -5, b: -4, c: -3, d: -2, e: -1,
  f: 1, g: 2, h: 3, i: 4, j: 5, tp: 7.1, tn: 8.2,
};
const ORDER = Object.keys(ROWS); // front to back
const BOARD_W = COLS + 3, BOARD_D = 18.4, TOP = 0.8;
const xOf = (col) => col - (COLS + 1) / 2;
const PINS = [["u5v", "5V"], ["u2", "2"], ["u3", "3"], ["u4", "4"], ["u5", "5"], ["ugnd", "GND"]];
const POSTS = {
  "bat+": { x: -21, z: 6.9 }, "bat-": { x: -21, z: 4.5 },
  ...Object.fromEntries(PINS.map(([id], i) => [id, { x: -21, z: 1.4 - i * 1.8 }])),
};

export const HOLES = new Map();
for (const row of ORDER) for (let c = 1; c <= COLS; c++) HOLES.set(row + c, { x: xOf(c), z: ROWS[row] });
for (const [id, p] of Object.entries(POSTS)) HOLES.set(id, p);

/** The hole `dc` columns and `dr` rows from this one, or null off the board. */
export function shift(hole, dc, dr = 0) {
  const m = /^([a-z]+)(\d+)$/.exec(hole);
  if (!m) return null;
  const row = ORDER[ORDER.indexOf(m[1]) + dr], col = +m[2] + dc;
  return row && col >= 1 && col <= COLS ? row + col : null;
}

/** [columns, rows] from one board hole to another. */
export function offset(from, to) {
  const p = /^([a-z]+)(\d+)$/.exec(from), q = /^([a-z]+)(\d+)$/.exec(to);
  return p && q ? [q[2] - p[2], ORDER.indexOf(q[1]) - ORDER.indexOf(p[1])] : null;
}

/* the face of the board: holes, strip lines and letters, drawn once */
function boardFace(scene, B) {
  const S = 44;
  const tex = new B.DynamicTexture("face", { width: Math.round(BOARD_W * S), height: Math.round(BOARD_D * S) }, scene, true);
  const g = tex.getContext();
  const px = (x) => (x + BOARD_W / 2) * S;
  const py = (z) => (BOARD_D / 2 - z) * S;
  g.fillStyle = "#fbf8f0";
  g.fillRect(0, 0, BOARD_W * S, BOARD_D * S);
  g.fillStyle = "#e9e3d4"; // the channel down the middle
  g.fillRect(0, py(0.35), BOARD_W * S, 0.7 * S);
  for (const [z, colour, mark] of [[8.85, "#4a7fc1", "−"], [6.45, "#d9534f", "+"], [-6.45, "#d9534f", "+"], [-8.85, "#4a7fc1", "−"]]) {
    g.fillStyle = colour;
    g.fillRect(px(xOf(1) - 0.4), py(z) - 3, (COLS - 0.2) * S, 6);
    g.font = "700 34px 'JetBrains Mono', monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(mark, px(xOf(1) - 1.1), py(z));
    g.fillText(mark, px(xOf(COLS) + 1.1), py(z));
  }
  g.fillStyle = "#35322d";
  for (const row of ORDER) for (let c = 1; c <= COLS; c++) {
    g.fillRect(px(xOf(c)) - 8, py(ROWS[row]) - 8, 16, 16);
  }
  g.fillStyle = "#8a847a";
  g.font = "600 24px 'JetBrains Mono', monospace";
  for (const row of "abcdefghij") {
    g.fillText(row, px(xOf(1) - 1), py(ROWS[row]));
    g.fillText(row, px(xOf(COLS) + 1), py(ROWS[row]));
  }
  for (let c = 1; c <= COLS; c++) {
    if (c !== 1 && c % 5) continue;
    g.fillText(String(c), px(xOf(c)), py(0));
  }
  tex.update();
  return tex;
}

export function createBench(canvas, B) {
  const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true, adaptToDeviceRatio: true });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0, 0, 0, 0);

  const camera = new B.ArcRotateCamera("cam", -Math.PI / 2, 0.68, 40, new B.Vector3(-3, 0, 0), scene);
  camera.attachControl(canvas, true);
  camera.lowerBetaLimit = 0.05;
  camera.upperBetaLimit = 1.25;
  camera.lowerRadiusLimit = 12;
  camera.upperRadiusLimit = 90;
  camera.panningSensibility = 60; // two fingers slide a zoomed bench; Reset view brings it home
  camera.wheelDeltaPercentage = 0.02;
  camera.pinchDeltaPercentage = 0.01;

  new B.HemisphericLight("sky", new B.Vector3(0.2, 1, -0.3), scene).intensity = 0.85;
  new B.DirectionalLight("sun", new B.Vector3(-0.4, -1, 0.5), scene).intensity = 0.35;
  const glow = new B.GlowLayer("glow", scene, { blurKernelSize: 48 });
  glow.intensity = 0.9;

  const mats = new Map();
  function mat(hex, glowing = 0) {
    const key = `${hex}|${glowing}`;
    if (!mats.has(key)) {
      const m = new B.StandardMaterial(key, scene);
      m.diffuseColor = B.Color3.FromHexString(hex);
      m.specularColor = new B.Color3(0.12, 0.12, 0.12);
      if (glowing) m.emissiveColor = B.Color3.FromHexString(hex).scale(glowing);
      mats.set(key, m);
    }
    return mats.get(key);
  }

  const V = (x, y, z) => new B.Vector3(x, y, z);
  const fit = (mesh, material, meta, parent) => {
    mesh.material = material;
    mesh.metadata = meta;
    if (parent) mesh.parent = parent;
    return mesh;
  };
  const box = (name, w, h, d, at, material, meta, parent) => {
    const m = B.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position = at;
    return fit(m, material, meta, parent);
  };
  const tube = (path, radius, material, meta, parent) =>
    fit(B.MeshBuilder.CreateTube("tube", { path, radius, tessellation: 10, cap: B.Mesh.CAP_ALL }, scene), material, meta, parent);

  /* flat writing that always faces the child; each one is made once */
  const inks = new Map();
  function labelMat(text, ink, paper) {
    const key = `${text}|${ink}|${paper}`;
    if (!inks.has(key)) {
      const tex = new B.DynamicTexture("label", { width: 128, height: 128 }, scene, true);
      tex.hasAlpha = true;
      const g = tex.getContext();
      g.fillStyle = paper;
      g.fillRect(14, 14, 100, 100);
      const px = text.length > 2 ? 54 : text.length > 1 ? 76 : 92;
      tex.drawText(text, null, 64 + px * 0.36, `700 ${px}px 'JetBrains Mono', monospace`, ink, null);
      const material = new B.StandardMaterial("labelMat", scene);
      material.diffuseTexture = tex;
      material.emissiveTexture = tex;
      material.useAlphaFromDiffuseTexture = true;
      material.disableLighting = true;
      inks.set(key, material);
    }
    return inks.get(key);
  }
  function label(text, at, size, parent, ink = "#2a2723", paper = "#ffffff") {
    const m = B.MeshBuilder.CreatePlane("label", { size }, scene);
    m.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    m.position = at;
    m.isPickable = false;
    return fit(m, labelMat(text, ink, paper), null, parent);
  }

  /* ── the board and the battery ─────────────────────────────── */
  box("board", BOARD_W, TOP, BOARD_D, V(0, TOP / 2, 0), mat("#e6e0d0"));
  const face = B.MeshBuilder.CreateGround("face", { width: BOARD_W, height: BOARD_D }, scene);
  face.position.y = TOP + 0.005;
  const faceMat = new B.StandardMaterial("faceMat", scene);
  faceMat.diffuseTexture = boardFace(scene, B);
  faceMat.diffuseTexture.anisotropicFilteringLevel = 8;
  faceMat.specularColor = B.Color3.Black();
  face.material = faceMat;

  box("battery", 6, 3.4, 5.6, V(-23, 1.7, 5.7), mat("#34302b"));
  box("batteryBand", 6.05, 0.7, 5.65, V(-23, 1.1, 5.7), mat("#f4c95d"));
  label("9V", V(-24, 5, 5.7), 2.4);
  box("controller", 6, 1, 11.4, V(-22.6, 0.5, -3.1), mat("#2f7d6d"));
  box("chip", 2.4, 0.5, 2.4, V(-23.8, 1.25, -3.1), mat("#2a2723"));
  box("usb", 1.8, 1, 2, V(-25.2, 1.4, 1), mat("#b9bcc2"));
  for (const [id, text] of PINS) {
    const p = POSTS[id];
    const post = B.MeshBuilder.CreateCylinder(id, { diameter: 0.9, height: 0.9 }, scene);
    post.position = V(p.x, 1.45, p.z);
    fit(post, mat(id === "u5v" ? "#d9534f" : id === "ugnd" ? "#4a4640" : "#f4c95d"), { hole: id });
    label(text, V(p.x - 1.4, 2.1, p.z), 1.2);
  }
  for (const id of ["bat+", "bat-"]) {
    const p = POSTS[id];
    const plus = id === "bat+";
    const post = B.MeshBuilder.CreateCylinder(id, { diameter: 1, height: 0.9 }, scene);
    post.position = V(p.x, 3.7, p.z);
    fit(post, mat(plus ? "#d9534f" : "#4a4640"), { hole: id });
    label(plus ? "+" : "−", V(p.x - 1.3, 4.5, p.z), 1.1, null, plus ? "#d9534f" : "#2a2723");
  }
  const holeTop = (id) => {
    const p = HOLES.get(id);
    return V(p.x, id.startsWith("bat") ? 4.1 : isPost(id) ? 1.9 : TOP, p.z);
  };

  const marker = B.MeshBuilder.CreateTorus("marker", { diameter: 0.95, thickness: 0.18, tessellation: 24 }, scene);
  fit(marker, mat("#2f9e6e", 0.6), null);
  marker.isPickable = false;
  marker.setEnabled(false);

  /* ── parts ─────────────────────────────────────────────────── */
  const WIRES = ["#4faf5a", "#3d8bd9", "#f0a040", "#e6c229", "#9b6bd1"];
  const BANDS = ["#1d1b18", "#7a4a21", "#d9534f", "#f0883e", "#f1d132", "#4faf5a", "#3d8bd9", "#9b6bd1", "#8a847a", "#ffffff"];
  const wireColour = (p, i) => {
    const ends = [p.a, p.b];
    if (ends.some((h) => h === "bat+" || h === "u5v" || /^[tb]p/.test(h))) return "#d9534f";
    if (ends.some((h) => h === "bat-" || h === "ugnd" || /^[tb]n/.test(h))) return "#3a362f";
    return WIRES[i % WIRES.length];
  };
  /* a leg goes up out of its hole and bends in to the body */
  const leg = (from, to, meta, parent) => tube([from, V(from.x, to.y, from.z), to], 0.12, mat("#b9bcc2"), meta, parent);

  function draw(p, i, look, parent) {
    const meta = { part: p.id };
    const A = holeTop(p.a), Z = holeTop(p.b);
    const mid = A.add(Z).scale(0.5);
    const along = Z.subtract(A);
    const flat = V(along.x, 0, along.z).normalize();
    const yaw = Math.atan2(-flat.z, flat.x);

    if (p.type === "wire") {
      const lift = Math.max(A.y, Z.y) + 1 + Math.min(2.6, along.length() * 0.12) + (i % 3) * 0.25;
      const path = B.Curve3.CreateCatmullRomSpline(
        [A, V(A.x, A.y + 0.7, A.z), V(mid.x, lift, mid.z), V(Z.x, Z.y + 0.7, Z.z), Z], 12, false).getPoints();
      tube(path, 0.17, mat(wireColour(p, i)), meta, parent);
      for (const [end, at] of [["a", A], ["b", Z]]) box("pin", 0.6, 0.65, 0.6, V(at.x, at.y + 0.3, at.z), mat("#2a2723"), { part: p.id, end }, parent);
    } else if (p.type === "resistor") {
      const half = Math.min(1.1, Math.max(0.5, along.length() * 0.3));
      const y = TOP + 0.9;
      const e1 = V(mid.x - flat.x * half, y, mid.z - flat.z * half);
      const e2 = V(mid.x + flat.x * half, y, mid.z + flat.z * half);
      leg(A, e1, { ...meta, end: "a" }, parent);
      leg(Z, e2, { ...meta, end: "b" }, parent);
      tube([e1, e2], 0.38, mat("#e3c89c"), meta, parent);
      const digits = String(p.ohms);
      const bands = [+digits[0], +digits[1] || 0, digits.length - 2].map((n) => BANDS[n]).concat("#c9a227");
      bands.forEach((colour, k) => {
        const t = 0.18 + k * 0.2 + (k === 3 ? 0.04 : 0);
        const from = B.Vector3.Lerp(e1, e2, t);
        tube([from, B.Vector3.Lerp(e1, e2, t + 0.09)], 0.4, mat(colour), meta, parent);
      });
    } else if (p.type === "led") {
      const state = look.leds.get(p.id) || { brightness: 0 };
      const colour = state.burnt ? "#4a4640" : "#e0433d";
      const material = state.brightness ? mat("#ff4a3d", +(0.35 + state.brightness * 0.65).toFixed(2)) : mat(colour);
      const foot = V(mid.x, TOP + 1.5, mid.z);
      leg(A, V(foot.x - flat.x * 0.25, foot.y, foot.z - flat.z * 0.25), { ...meta, end: "a" }, parent);
      leg(Z, V(foot.x + flat.x * 0.25, foot.y, foot.z + flat.z * 0.25), { ...meta, end: "b" }, parent);
      const body = B.MeshBuilder.CreateCylinder("led", { diameter: 1.1, height: 0.9, tessellation: 24 }, scene);
      body.position = V(mid.x, foot.y + 0.45, mid.z);
      fit(body, material, meta, parent);
      const dome = B.MeshBuilder.CreateSphere("dome", { diameter: 1.1, slice: 0.5 }, scene);
      dome.position = V(mid.x, foot.y + 0.9, mid.z);
      fit(dome, material, meta, parent);
      label("+", V(A.x - flat.x * 0.5, foot.y + 0.2, A.z - flat.z * 0.5), 0.65, parent, "#d9534f");
      label("−", V(Z.x + flat.x * 0.5, foot.y + 0.2, Z.z + flat.z * 0.5), 0.65, parent);
    } else if (p.type === "switch") {
      const y = TOP + 0.9;
      leg(A, V(mid.x - flat.x * 0.6, y, mid.z - flat.z * 0.6), { ...meta, end: "a" }, parent);
      leg(Z, V(mid.x + flat.x * 0.6, y, mid.z + flat.z * 0.6), { ...meta, end: "b" }, parent);
      box("switch", 1.8, 0.8, 1.5, V(mid.x, y, mid.z), mat("#34302b"), meta, parent).rotation.y = yaw;
      const cap = B.MeshBuilder.CreateCylinder("cap", { diameter: 0.9, height: 0.55 }, scene);
      cap.position = V(mid.x, y + (p.on ? 0.45 : 0.68), mid.z);
      fit(cap, mat(p.on ? "#4faf5a" : "#f4c95d", p.on ? 0.35 : 0), meta, parent);
    }
  }

  let drawn = null;
  /** parts: the bench; look.leds: id → { brightness, burnt }. */
  function show(parts, look) {
    drawn?.dispose(false, false);
    drawn = new B.TransformNode("parts", scene);
    parts.forEach((p, i) => draw(p, i, look, drawn));
    // a pin the code has switched on glows
    for (const [id, on] of Object.entries(look.pins || {})) {
      if (on) box("live", 0.7, 0.25, 0.7, V(POSTS[id].x + 1, 1.15, POSTS[id].z), mat("#7dff9a", 0.9), null, drawn);
    }
  }

  /** What is at (clientX, clientY): { hole, part, end }, each or null. */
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
    if (meta.hole) return { hole: meta.hole, part: null, end: null };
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
    // a post counts even when a wire's pin is sitting on top of it
    const hole = snap(1.9, true, 0.9) || snap(4.1, true, 0.9) || snap(TOP, false, 0.75);
    return { hole, part: meta.part ?? null, end: meta.end ?? null };
  }

  /* the part in the hand: the same model, see-through, not yet on the board */
  let held = null;
  function preview(part) {
    held?.dispose(false, false);
    held = null;
    if (!part) return;
    held = new B.TransformNode("held", scene);
    draw({ ...part, id: "held" }, 0, { leds: new Map() }, held);
    held.getChildMeshes().forEach((m) => { m.isPickable = false; m.visibility = 0.65; });
  }

  /** A picture of each model, for the tray. → { wire: dataUrl, … } */
  async function pictures(samples) {
    const LAYER = 0x10000000;
    const lens = new B.ArcRotateCamera("lens", -Math.PI / 2, 0.85, 8, V(0, 0, 0), scene);
    lens.layerMask = LAYER;
    const out = {};
    for (const part of samples) {
      const node = new B.TransformNode("sample", scene);
      draw(part, 0, { leds: new Map() }, node);
      node.position.z = 200; // well away from the bench
      node.getChildMeshes().forEach((m) => { m.layerMask = LAYER; });
      const A = holeTop(part.a), Z = holeTop(part.b);
      lens.target = V((A.x + Z.x) / 2, TOP + (part.type === "led" ? 1.3 : 0.6), (A.z + Z.z) / 2 + 200);
      lens.radius = { wire: 6.5, resistor: 6, led: 6, switch: 5 }[part.type];
      await scene.whenReadyAsync();
      out[part.type] = await B.Tools.CreateScreenshotUsingRenderTargetAsync(engine, lens, { width: 240, height: 150 });
      node.dispose(false, false);
    }
    lens.dispose();
    scene.activeCamera = camera;
    return out;
  }

  function mark(hole) {
    marker.setEnabled(!!hole);
    if (hole) marker.position = holeTop(hole).add(V(0, 0.08, 0));
  }

  /* far enough back for the whole bench. On an upright screen it is looked at
     from the battery end, so the long board runs up the screen. */
  function frame() {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const half = Math.tan(camera.fov / 2);
    const upright = (aspect < 0.85 || (aspect < 1.2 && canvas.clientWidth < 600));
    camera.target = new B.Vector3(upright ? -5 : -3, 0, 0);
    camera.alpha = upright ? Math.PI : -Math.PI / 2;
    camera.beta = upright ? 0.5 : 0.68;
    camera.radius = upright
      ? Math.max(11 / (half * aspect), 22 / half)
      : Math.max(26 / (half * aspect), 11 / half);
  }

  engine.runRenderLoop(() => scene.render());
  new ResizeObserver(() => { engine.resize(); frame(); }).observe(canvas); // the whole bench stays in view
  frame();

  return {
    show, at, mark, frame, preview, pictures,
    hold: (held) => (held ? camera.detachControl() : camera.attachControl(canvas, true)),
  };
}
