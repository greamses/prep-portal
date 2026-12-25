// Canvas fallback. Sample each distinct patch once, then reuse its coloured
// vertices for all instances and camera angles. A small depth buffer keeps
// intersecting branches and curls in the right order without sorting faces.
import { createModel, product, sample } from "./model.js";

function triangle(a, b, c, alpha, w, h, pixels, depth) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    ex = c[0] - a[0],
    ey = c[1] - a[1];
  const area = dx * ey - dy * ex;
  if (!(Math.abs(area) > 0.001)) return;
  const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
  const x1 = Math.min(w - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
  const y1 = Math.min(h - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  if (x0 > x1 || y0 > y1) return;
  const inv = 1 / area;
  const nx = (dy * (c[2] - a[2]) - ey * (b[2] - a[2])) / area;
  const ny = (ex * (b[2] - a[2]) - dx * (c[2] - a[2])) / area;
  const light = 255 * (0.67 + 0.45 * Math.max(0, (0.5 - 0.46 * nx - 0.73 * ny) / Math.hypot(nx, ny, 1)));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const u = ((x - a[0]) * ey - (y - a[1]) * ex) * inv,
        v = ((y - a[1]) * dx - (x - a[0]) * dy) * inv;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const index = y * w + x,
        rest = 1 - u - v,
        z = a[2] * rest + b[2] * u + c[2] * v;
      if (z <= depth[index]) continue;
      depth[index] = z;
      for (let k = 0; k < 3; k++) pixels[index * 4 + k] = light * (a[3 + k] * rest + b[3 + k] * u + c[3 + k] * v);
      pixels[index * 4 + 3] = alpha * 255;
    }
}

export function rasterizer() {
  const prepare = createModel(),
    cache = new Map();
  let model, depth;
  const screen = [];
  return ({ doc, isolate, cam, detail, time, drag }) => {
    if (doc) model = prepare(doc, isolate);
    const limit = (drag ? [300, 420, 560] : [520, 720, 960])[detail];
    const ratio = Math.min(drag ? 0.7 : 1, limit / Math.max(cam.width, cam.height));
    const w = Math.max(1, Math.round(cam.width * ratio)),
      h = Math.max(1, Math.round(cam.height * ratio));
    const pixels = new Uint8ClampedArray(4 * w * h);
    if (depth?.length !== w * h) depth = new Float32Array(w * h);
    depth.fill(-Infinity);
    // Fold the camera into the pose once per copy. Reuse transformed vertices
    // across copies so rotating a tree does not allocate thousands of arrays.
    const axis = (v, k, offset) => [v[0] * k, v[1] * k, v[2] * k, offset - cam.z * v[2] * k];
    const s = cam.scale * ratio;
    const projection = [...axis(cam.right, s, w / 2), ...axis(cam.up, -s, h / 2), ...axis(cam.eye, s, 0)];
    const nx = (drag ? [8, 12, 20] : [16, 24, 36])[detail],
      ny = nx / 2;
    const visible = new Set();
    for (const p of model.patches) {
      // strands are too fine for this grid: the shape underneath them stands in
      if (!p.visible || p.alpha === 0 || p.strands > 1) continue;
      visible.add(p.id);
      const key = JSON.stringify([
        nx,
        p.xyz.map((f) => f.code),
        p.paint.code,
        p.range,
        p.deps.map((k) => (k === "t" ? time : model.vars[k])),
      ]);
      let entry = cache.get(p.id);
      if (entry?.key !== key) {
        const [a, b, c, d] = p.range,
          vertices = [];
        for (let j = 0; j <= ny; j++)
          for (let i = 0; i <= nx; i++)
            vertices.push(sample(p, model.vars, a + ((b - a) * i) / nx, c + ((d - c) * j) / ny, time));
        entry = { key, vertices };
        cache.set(p.id, entry);
      }
      for (const pose of p.matrices) {
        const m = product(projection, pose);
        for (let i = 0; i < entry.vertices.length; i++) {
          const v = entry.vertices[i],
            out = (screen[i] ||= new Float64Array(6));
          for (let j = 0; j < 3; j++) {
            const k = 4 * j;
            out[j] = m[k] * v[0] + m[k + 1] * v[1] + m[k + 2] * v[2] + m[k + 3];
            out[j + 3] = v[j + 3];
          }
        }
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++) {
            const k = j * (nx + 1) + i,
              l = k + nx + 1;
            triangle(screen[k], screen[k + 1], screen[l], p.alpha, w, h, pixels, depth);
            triangle(screen[l], screen[k + 1], screen[l + 1], p.alpha, w, h, pixels, depth);
          }
      }
    }
    for (const id of cache.keys()) if (!visible.has(id)) cache.delete(id);
    return { w, h, pixels };
  };
}
