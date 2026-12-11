/* The 3D bench (Babylon): the camera, the light, what is on the table and what
   is under the finger. models.js says what things look like; nothing here knows
   anything about electricity. */
import { COLS, isPost } from "./circuit.js";
import { createModels, ROWS, ORDER, TOP, POSTS, BAT_Y, PIN_Y, xOf } from "./models.js";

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

  const V = (x, y, z) => new B.Vector3(x, y, z);
  const models = createModels(scene, B);
  models.table();
  [...models.board(), ...models.battery(), ...models.controller()].forEach(cast);

  const holeTop = (id) => {
    const p = HOLES.get(id);
    return V(p.x, id.startsWith("bat") ? BAT_Y : isPost(id) ? PIN_Y : TOP, p.z);
  };

  const marker = B.MeshBuilder.CreateTorus("marker", { diameter: 0.95, thickness: 0.18, tessellation: 24 }, scene);
  marker.material = models.mat("#2f9e6e", { glow: 0.6 });
  marker.isPickable = false;
  marker.setEnabled(false);

  /* ── parts ─────────────────────────────────────────────────── */
  const draw = (p, i, look, parent) =>
    models.part(p, i, look.leds.get(p.id) || { brightness: 0 }, holeTop(p.a), holeTop(p.b), parent);

  let drawn = null, spinners = [], dials = [];
  /* each meter's needle: where it is and how fast it moves (0 is the left end of the
     scale, 1 the right), and where the current through the coil is pushing it */
  const needles = new Map(), aims = new Map();
  const turnNeedle = (n) => { n.rotation.z = n.metadata.swing * (1 - 2 * (needles.get(n.metadata.needle)?.at ?? 0)); };
  // how fast each motor turns, and how far it has gone, kept across redraws
  const speeds = new Map(), angles = new Map();
  /** parts: the bench; look.leds: id → { brightness, burnt, spin }. */
  function show(parts, look) {
    drawn?.dispose(false, false);
    drawn = new B.TransformNode("parts", scene);
    parts.forEach((p, i) => draw(p, i, look, drawn));
    const made = drawn.getDescendants();
    spinners = made.filter((n) => n.metadata?.rotor);
    for (const n of spinners) n.rotation.x = angles.get(n.metadata.rotor) || 0;
    dials = made.filter((n) => n.metadata?.needle);
    dials.forEach(turnNeedle);
    // light thrown by the two brightest, and the room dimmed so that it shows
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
    // a pin the code has switched on glows
    for (const [id, on] of Object.entries(look.pins || {})) {
      if (!on) continue;
      const lamp = models.box(0.4, 0.2, 0.7, V(POSTS[id].x - 0.75, 0.62, POSTS[id].z), models.mat("#4dff88", { glow: 1 }), null, drawn);
      lamp.metadata = { lit: true };
    }
    drawn.getChildMeshes().forEach(cast);
    wake();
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
    const hole = snap(PIN_Y, true, 0.9) || snap(BAT_Y, true, 1.1) || snap(TOP, false, 0.75);
    return { hole, part: meta.part ?? null, end: meta.end ?? null };
  }

  /* the part in the hand: the same model, see-through, not yet on the board */
  let held = null, heldKey = "";
  function preview(part) {
    // only remade when it would land somewhere else, not on every move of the finger
    const key = part ? JSON.stringify([part.type, part.a, part.b, part.ohms, part.colour, part.turn]) : "";
    if (key === heldKey) return;
    heldKey = key;
    held?.dispose(false, false);
    held = null;
    wake();
    if (!part) return;
    held = new B.TransformNode("held", scene);
    draw({ ...part, id: "held" }, 0, { leds: new Map() }, held);
    held.getChildMeshes().forEach((m) => { m.isPickable = false; m.visibility = 0.65; });
  }

  /** A picture of each model, for the tray. samples: [{ key, part }] → { key: dataUrl } */
  async function pictures(samples) {
    const LAYER = 0x10000000;
    const lens = new B.ArcRotateCamera("lens", -Math.PI / 2, 0.8, 8, V(0, 0, 0), scene);
    lens.layerMask = LAYER;
    const out = {};
    for (const { key, part } of samples) {
      const node = new B.TransformNode("sample", scene);
      draw(part, 0, { leds: new Map() }, node);
      node.position.z = 200; // well away from the bench
      node.getChildMeshes().forEach((m) => { m.layerMask = LAYER; m.isPickable = false; });
      const A = holeTop(part.a), Z = holeTop(part.b);
      const [up, radius] = {
        wire: [1.8, 6.6], resistor: [0.7, 4.8], led: [1.45, 4.4], switch: [1.6, 5], lamp: [2.1, 5.8], buzzer: [0.9, 4.6],
        motor: [1.8, 7], button: [0.9, 4.4], diode: [0.7, 4.8], knob: [1.4, 5], ldr: [1.2, 3.8],
        voltmeter: [1.4, 7.4], ammeter: [1.4, 7.4], galvanometer: [1.4, 7.4], pot: [1.3, 5.2], fuse: [0.8, 5.4],
      }[part.type];
      lens.target = V((A.x + Z.x) / 2, TOP + up, (A.z + Z.z) / 2 + 200);
      lens.radius = radius;
      await scene.whenReadyAsync();
      out[key] = await B.Tools.CreateScreenshotUsingRenderTargetAsync(engine, lens, { width: 240, height: 200 });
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
    camera.target = V(upright ? -5 : -5.2, 0, 0);
    camera.alpha = upright ? Math.PI : -Math.PI / 2;
    camera.beta = upright ? 0.5 : 0.66;
    const [across, deep] = upright ? [11, 22] : [23.5, 11];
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
    scene.render();
  });
  camera.onViewMatrixChangedObservable.add(wake);
  for (const type of ["pointerdown", "pointermove", "wheel"]) canvas.addEventListener(type, wake, { passive: true });
  new ResizeObserver(() => { engine.resize(); frame(); wake(); }).observe(canvas); // the whole bench stays in view
  frame();

  return {
    show, at, mark, frame, preview, pictures,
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
    spin: (next) => { speeds.clear(); for (const [id, s] of next) speeds.set(id, s); wake(); },
    /** fn(dt) → true while it still has something to do */
    onTick: (fn) => { tick = fn; },
    hold: (held) => (held ? camera.detachControl() : camera.attachControl(canvas, true)),
  };
}
