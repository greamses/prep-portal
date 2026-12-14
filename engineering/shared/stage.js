/* The table every machine bench stands on: camera, light, shadows, picking, the
   pictures for the parts rail. It draws only while something is changing. */
import { createModels } from "../circuit-bench/js/models.js";
import { createPace } from "./pace.js";

/* turn: true   drag turns the bench round (pinch and wheel zoom)
         "pan"  drag slides the view about, wheel and pinch zoom, and it never turns
         "pan+turn"  drag slides, the right mouse button turns */
export function createStage(canvas, B, { view, turn = true }) {
  const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true, adaptToDeviceRatio: true });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0, 0, 0, 0);
  scene.environmentTexture = B.CubeTexture.CreateFromPrefilteredData("https://assets.babylonjs.com/environments/environmentSpecular.env", scene);
  scene.environmentIntensity = 0.75;
  const V = (x, y, z) => new B.Vector3(x, y, z);

  const camera = new B.ArcRotateCamera("cam", -Math.PI / 2, 0.6, 40, V(0, 0, 0), scene);
  camera.lowerBetaLimit = 0.05;
  camera.upperBetaLimit = 1.45;
  camera.lowerRadiusLimit = 10;
  camera.upperRadiusLimit = 260;
  camera.panningSensibility = 60;
  camera.wheelDeltaPercentage = 0.02;
  camera.pinchDeltaPercentage = 0.01;
  const panning = turn === "pan" || turn === "pan+turn";
  // panning: the left button and one finger slide, the right button turns (attaching sets which)
  const attach = () => camera.attachControl(canvas, true, true, panning ? 0 : 2);
  if (turn) attach();
  if (panning) {
    const pointers = camera.inputs.attached.pointers;
    pointers.multiTouchPanAndZoom = true;
    pointers.multiTouchPanning = true;
  }
  // a slide moves the bench as far as the finger moves (the inertia carries each nudge on, so less per nudge), however near or far you stand
  const panPace = () => { if (panning) camera.panningSensibility = Math.max(1, canvas.clientHeight / (2 * Math.tan(camera.fov / 2) * camera.radius) / (1 - camera.panningInertia)); };

  new B.HemisphericLight("sky", V(0.2, 1, -0.3), scene).intensity = 0.55;
  const sun = new B.DirectionalLight("sun", V(-0.35, -1, 0.45), scene);
  sun.position = V(14, 40, -18);
  sun.intensity = 1.5;
  const shadows = new B.ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = 0.004;
  shadows.setDarkness(0.45);

  const models = createModels(scene, B);
  const table = models.table();

  let busy = 120, last = 0, waits = 0, moving = null;
  const wake = () => { busy = 60; };
  const pace = createPace(engine);
  engine.runRenderLoop(() => {
    const now = performance.now();
    const step = Math.min(0.05, (now - last) / 1000);
    const alive = moving?.(step) || false;
    if (!alive && busy <= 0 && now - last < 600) return;
    busy--;
    last = now;
    pace(alive || busy > 25);
    scene.render();
    if (busy > 1) return;
    if (scene.isReady()) waits = 0; else if (waits++ < 30) busy = 20; // never go to sleep on a half-made picture
  });
  camera.onViewMatrixChangedObservable.add(() => { wake(); panPace(); });
  for (const type of ["pointerdown", "pointermove", "wheel"]) canvas.addEventListener(type, wake, { passive: true });

  let cover = { left: 0, right: 0, top: 0, bottom: 0 };
  /** Stand far enough back for the whole machine, in the part of the screen nothing lies over. */
  function frame(next) {
    cover = next || cover;
    wake();
    const W = canvas.clientWidth, H = Math.max(1, canvas.clientHeight);
    const w = Math.max(120, W - cover.left - cover.right), h = Math.max(120, H - cover.top - cover.bottom);
    const half = Math.tan(camera.fov / 2);
    const v = view(w / h);
    camera.target = V(...v.target);
    camera.alpha = v.alpha;
    camera.beta = v.beta;
    camera.radius = Math.max(v.across * H / (half * w), v.deep * H / (half * h)) + 6;
    const unit = 2 * half * camera.radius / H;
    camera.targetScreenOffset = new B.Vector2((cover.left - cover.right) / 2 * unit, (cover.bottom - cover.top) / 2 * unit);
    if (panning) {
      // zoom in to a quarter of the whole view, out to twice it; slide no further than the view is wide
      camera.lowerRadiusLimit = camera.radius * 0.25;
      camera.upperRadiusLimit = camera.radius * 2;
      camera.panningOriginTarget.copyFrom(camera.target);
      camera.panningDistanceLimit = camera.radius * 0.6;
      if (turn === "pan") {
        camera.lowerAlphaLimit = camera.upperAlphaLimit = v.alpha;
        camera.lowerBetaLimit = camera.upperBetaLimit = v.beta;
      }
      panPace();
    }
  }
  new ResizeObserver(() => { engine.resize(); frame(); }).observe(canvas);
  frame();

  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  /* stands a lens so that what is under `node` just fills its picture */
  function fill(lens, node, alpha, beta, aspect, wide, tall = wide) {
    const f = V(-Math.cos(alpha) * Math.sin(beta), -Math.cos(beta), -Math.sin(alpha) * Math.sin(beta)), x = B.Vector3.Cross(V(0, 1, 0), f).normalize(), y = B.Vector3.Cross(f, x), half = Math.tan(lens.fov / 2), dot = B.Vector3.Dot;
    node.computeWorldMatrix(true);
    const all = node.getChildMeshes().filter((m) => m.visibility > 0.05 && m.getTotalVertices()).flatMap((m) => { m.computeWorldMatrix(true); return m.getBoundingInfo().boundingBox.vectorsWorld.map((c) => c.clone()); });
    if (!all.length) return;
    const span = (d) => { const l = all.map((c) => dot(c, d)); return (Math.min(...l) + Math.max(...l)) / 2; };
    const mid = x.scale(span(x)).add(y.scale(span(y))).add(f.scale(span(f)));
    lens.target = mid;
    lens.alpha = alpha; // (a new target swings it round)
    lens.beta = beta;
    lens.radius = Math.max(...all.map((c) => { const q = c.subtract(mid); return Math.max(Math.abs(dot(q, x)) / (half * aspect * wide), Math.abs(dot(q, y)) / (half * tall)) - dot(q, f); }));
  }

  return {
    B, scene, V, models, table, camera, frame, wake,
    cast: (node) => node.getChildMeshes().forEach((m) => { if (m.isPickable) shadows.addShadowCaster(m); }),
    onTick: (fn) => { moving = fn; },
    /** The metadata of the thing under the finger, or null. */
    under(e) {
      const [x, y] = local(e);
      for (const [dx, dy] of [[0, 0], [0, -9], [0, 9], [-9, 0], [9, 0]]) {
        const hit = scene.pick(x + dx, y + dy, (m) => m.isPickable && !!m.metadata);
        if (hit?.hit) return hit.pickedMesh.metadata;
      }
      return null;
    },
    /** Where the finger's ray crosses a flat plane through `point`, facing `normal`. */
    onPlane(e, normal, point) {
      const ray = scene.createPickingRay(...local(e), B.Matrix.Identity(), camera);
      const t = B.Vector3.Dot(point.subtract(ray.origin), normal) / B.Vector3.Dot(ray.direction, normal);
      return t > 0 ? ray.origin.add(ray.direction.scale(t)) : null;
    },
    hold: (held) => { if (turn) { if (held) camera.detachControl(); else attach(); } },
    /** One large picture of whatever build(parent) makes, and where `marks` (points on it) fall in the picture, 0 to 1. */
    async portrait({ build, alpha = -Math.PI / 2, beta = 0.9, width = 900, height = 620, marks = [], wide = 0.92, tall = 0.9 }) {
      const LAYER = 0x10000000, node = new B.TransformNode("portrait", scene), lens = new B.ArcRotateCamera("lens", alpha, beta, 10, V(0, 0, 600), scene);
      lens.layerMask = LAYER;
      lens.maxZ = 2000;
      build(node);
      node.position.z = 600;
      node.getChildMeshes().forEach((m) => { m.layerMask = LAYER; m.isPickable = false; });
      fill(lens, node, alpha, beta, width / height, wide, tall);
      await scene.whenReadyAsync();
      const src = await B.Tools.CreateScreenshotUsingRenderTargetAsync(engine, lens, { width, height });
      const look = lens.getViewMatrix(true), half = Math.tan(lens.fov / 2);
      const at = marks.map((p) => { const q = B.Vector3.TransformCoordinates(V(p[0], p[1], p[2] + 600), look); return [0.5 + q.x / (q.z * half * (width / height)) / 2, 0.5 - q.y / (q.z * half) / 2]; });
      node.dispose(false, false);
      lens.dispose();
      scene.activeCamera = camera;
      wake();
      return { src, at };
    },
    /** samples: [{ build(parent), up, radius, beta, fit }] → a picture of each; fit: as big as the picture allows */
    async pictures(samples) {
      const LAYER = 0x10000000;
      const lens = new B.ArcRotateCamera("lens", -Math.PI / 2, 0.8, 8, V(0, 0, 0), scene);
      lens.layerMask = LAYER;
      const out = [];
      for (const s of samples) {
        const node = new B.TransformNode("sample", scene);
        s.build(node);
        node.position.z = 300;
        node.getChildMeshes().forEach((m) => { m.layerMask = LAYER; m.isPickable = false; });
        lens.target = V(0, s.up, 300);
        lens.beta = s.beta ?? 0.8;
        lens.radius = s.radius;
        if (s.fit) fill(lens, node, -Math.PI / 2, s.beta ?? 0.8, 1.2, 0.94);
        await scene.whenReadyAsync();
        out.push(await B.Tools.CreateScreenshotUsingRenderTargetAsync(engine, lens, { width: 240, height: 200 }));
        node.dispose(false, false);
      }
      lens.dispose();
      scene.activeCamera = camera;
      wake();
      return out;
    },
  };
}
