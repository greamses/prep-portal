// Canvas fallback. Sample each distinct patch once, then reuse its coloured
// vertices for all instances and camera angles. A small depth buffer keeps
// intersecting branches and curls in the right order without sorting faces.
import { createModel, fineness, product, sample } from "./model.js";

function triangle(a, b, c, alpha, w, h, pixels, depth, water) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    ex = c[0] - a[0],
    ey = c[1] - a[1];
  const area = dx * ey - dy * ex;
  if (!(Math.abs(area) > 0.001) || (water && area < 0)) return; // water is only seen from inside
  const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
  const x1 = Math.min(w - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
  const y1 = Math.min(h - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  if (x0 > x1 || y0 > y1) return;
  const inv = 1 / area;
  const nx = (dy * (c[2] - a[2]) - ey * (b[2] - a[2])) / area;
  const ny = (ex * (b[2] - a[2]) - dx * (c[2] - a[2])) / area;
  const light = water ? 255 : 255 * (0.67 + 0.45 * Math.max(0, (0.5 - 0.46 * nx - 0.73 * ny) / Math.hypot(nx, ny, 1)));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const u = ((x - a[0]) * ey - (y - a[1]) * ex) * inv,
        v = ((y - a[1]) * dx - (x - a[0]) * dy) * inv;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const index = y * w + x,
        rest = 1 - u - v,
        z = a[2] * rest + b[2] * u + c[2] * v;
      if (z <= depth[index]) continue;
      const under = pixels[index * 4 + 3] / 255;
      // a see-through part lets what is already there show, and hides nothing behind it
      const over = alpha < 1 ? alpha / (alpha + under * (1 - alpha)) : 1;
      if (alpha === 1) depth[index] = z;
      for (let k = 0; k < 3; k++) pixels[index * 4 + k] += over * (light * (a[3 + k] * rest + b[3 + k] * u + c[3 + k] * v) - pixels[index * 4 + k]);
      pixels[index * 4 + 3] = 255 * (alpha + under * (1 - alpha));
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
    const axis = (v, k, offset) => [v[0] * k, v[1] * k, v[2] * k, offset - (cam.x * v[0] + cam.y * v[1] + cam.z * v[2]) * k];
    const s = cam.scale * ratio;
    const projection = [...axis(cam.right, s, w / 2), ...axis(cam.up, -s, h / 2), ...axis(cam.eye, s, 0)];
    const lines = (drag ? [8, 12, 20] : [16, 24, 36])[detail];
    const fine = fineness(model, lines, lines, drag ? 60000 : 240000);
    const share = (drag ? [0.12, 0.16, 0.2] : [0.25, 0.32, 0.4])[detail];
    const visible = new Set();
    for (const p of [...model.patches].sort((a, b) => (a.alpha < 1) - (b.alpha < 1))) {
      // strands are too fine for this grid: the shape underneath them stands in
      if (!p.visible || p.alpha === 0 || p.strands > 1) continue;
      visible.add(p.id);
      // a part that stands alone and asks for a fine grid (a shell of many turns) gets a share of it
      const own = p.fine && p.matrices.length < 3 ? p.fine.map((n, k) => Math.min([240, 64][k], Math.round(n * share))) : [0, 0];
      const nx = Math.max(fine(p), own[0]),
        ny = Math.max(fine(p) / 2, own[1]);
      const key = JSON.stringify([
        nx,
        ny,
        drag && p.copies > 96,
        p.xyz.map((f) => f.code),
        p.paint.code,
        p.range,
        p.copies,
        p.deps.map((k) => (k === "t" ? time : model.vars[k])),
      ]);
      let entry = cache.get(p.id);
      if (entry?.key !== key) {
        const [a, b, c, d] = p.range;
        const trace = (copy) => {
          const vertices = [];
          for (let j = 0; j <= ny; j++)
            for (let i = 0; i <= nx; i++)
              vertices.push(sample(p, model.vars, a + ((b - a) * i) / nx, c + ((d - c) * j) / ny, time, copy));
          return vertices;
        };
        const vertices = trace(0);
        entry = { key, vertices };
        // the equation itself asks which copy this is: each has a shape of its own, colours and all
        if (p.xyz.some((f) => f.dependencies.has("i"))) entry.shapes = Array.from({ length: p.copies }, (_, k) => (k ? trace(k) : vertices));
        else if (p.paint.dependencies.has("i")) {
          // each copy has a colour of its own; in a crowd on the move, neighbours share one
          entry.stride = drag ? Math.ceil(p.copies / 96) : 1;
          entry.tints = new Float32Array(3 * Math.ceil(p.copies / entry.stride) * vertices.length);
          const env = { ...model.vars, t: time };
          let at = 0;
          for (env.i = 0; env.i < p.copies; env.i += entry.stride)
            for (let j = 0; j <= ny; j++)
              for (let i = 0; i <= nx; i++) {
                const v = vertices[j * (nx + 1) + i];
                env.u = a + ((b - a) * i) / nx;
                env.v = c + ((d - c) * j) / ny;
                [env.x, env.y, env.z] = v;
                for (const f of p.paint.run(env)) entry.tints[at++] = f;
              }
        }
        cache.set(p.id, entry);
      }
      const each = p.matrices.length / p.copies;
      for (const [which, pose] of p.matrices.entries()) {
        const m = product(projection, pose);
        const tint = 3 * Math.floor(which / each / (entry.stride || 1)) * entry.vertices.length;
        const shape = entry.shapes ? entry.shapes[Math.floor(which / each)] : entry.vertices;
        for (let i = 0; i < shape.length; i++) {
          const v = shape[i],
            out = (screen[i] ||= new Float64Array(6));
          for (let j = 0; j < 3; j++) {
            const k = 4 * j;
            out[j] = m[k] * v[0] + m[k + 1] * v[1] + m[k + 2] * v[2] + m[k + 3];
            out[j + 3] = entry.tints ? entry.tints[tint + 3 * i + j] : v[j + 3];
          }
        }
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++) {
            const k = j * (nx + 1) + i,
              l = k + nx + 1;
            triangle(screen[k], screen[k + 1], screen[l], p.alpha, w, h, pixels, depth, p.stuff === "water");
            triangle(screen[l], screen[k + 1], screen[l + 1], p.alpha, w, h, pixels, depth, p.stuff === "water");
          }
      }
    }
    for (const id of cache.keys()) if (!visible.has(id)) cache.delete(id);
    return { w, h, pixels };
  };
}
