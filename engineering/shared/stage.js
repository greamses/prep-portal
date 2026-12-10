/* The table every machine bench stands on: camera, light, shadows, picking, the
   pictures for the parts rail. It draws only while something is changing. */
import { createModels } from "../circuit-bench/js/models.js";

export function createStage(canvas, B, { view, turn = true }) {
  const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true, adaptToDeviceRatio: true });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0, 0, 0, 0);
  scene.environmentTexture = B.CubeTexture.CreateFromPrefilteredData("https://assets.babylonjs.com/environments/environmentSpecular.env", scene);
  scene.environmentIntensity = 0.75;
  const V = (x, y, z) => new B.Vector3(x, y, z);

  const camera = new B.ArcRotateCamera("cam", -Math.PI / 2, 0.6, 40, V(0, 0, 0), scene);
  if (turn) camera.attachControl(canvas, true);
  camera.lowerBetaLimit = 0.05;
  camera.upperBetaLimit = 1.45;
  camera.lowerRadiusLimit = 10;
  camera.upperRadiusLimit = 260;
  camera.panningSensibility = 60;
  camera.wheelDeltaPercentage = 0.02;
  camera.pinchDeltaPercentage = 0.01;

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

  let busy = 120, last = 0, moving = null;
  const wake = () => { busy = 60; };
  engine.runRenderLoop(() => {
    const now = performance.now();
    const step = Math.min(0.05, (now - last) / 1000);
    const alive = moving?.(step) || false;
    if (!alive && busy <= 0 && now - last < 600) return;
    busy--;
    last = now;
    scene.render();
  });
  camera.onViewMatrixChangedObservable.add(wake);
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
  }
  new ResizeObserver(() => { engine.resize(); frame(); }).observe(canvas);
  frame();

  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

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
    hold: (held) => { if (turn) { if (held) camera.detachControl(); else camera.attachControl(canvas, true); } },
    /** samples: [{ build(parent), up, radius }] → a picture of each */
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
