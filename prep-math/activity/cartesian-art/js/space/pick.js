/* Which part is under the pointer, and where in space it is touched. Worked out from the equations,
   so it is the same over WebGL and over the plain Canvas. A few points of a part tell whether it can
   be there at all; only then is a net laid over it. */
import { point, project, sample } from "./model.js";

/** { at: [x, y, z], id } of the nearest surface at (px, py) of the picture, or null over bare paper. Glass is looked through. */
export function pick(model, cam, px, py, t = 0) {
  let best = null;
  for (const p of model.patches) {
    if (!p.visible || p.strands > 1 || p.alpha < 0.5) continue;
    const [a, b, c, d] = p.range, own = p.xyz.some((f) => f.dependencies.has("i")), each = p.matrices.length / (p.copies || 1);
    const kept = new Map();
    const net = (U, V, i) => {
      const key = own ? -1 : U;
      if (kept.has(key)) return kept.get(key);
      const out = [];
      for (let k = 0; k <= V; k++) for (let j = 0; j <= U; j++) out.push(sample(p, model.vars, a + (j / U) * (b - a), c + (k / V) * (d - c), t, i));
      if (!own) kept.set(key, out);
      return out;
    };
    for (const [n, m] of p.matrices.entries()) {
      const i = Math.floor(n / each), lay = (U, V) => net(U, V, i).map((g) => { const w = point(m, g[0], g[1], g[2]); return [...project(cam, ...w), w]; });
      const few = lay(5, 4), xs = few.map((q) => q[0]), ys = few.map((q) => q[1]);
      const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), foot = Math.max(...ys), more = 0.2 * Math.max(right - left, foot - top) + 2;
      if (px < left - more || px > right + more || py < top - more || py > foot + more) continue;
      if (best && Math.max(...few.map((q) => q[2])) + more / cam.scale < best.depth) continue; // all of it behind what is found
      const fine = Math.max(right - left, foot - top) > 60, U = fine ? 28 : 12, V = fine ? 18 : 8, at = lay(U, V);
      for (let k = 0; k < V; k++) for (let j = 0; j < U; j++) {
        const q = k * (U + 1) + j;
        for (const [A, B, C] of [[at[q], at[q + 1], at[q + U + 1]], [at[q + 1], at[q + U + 2], at[q + U + 1]]]) {
          const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
          if (Math.abs(area) < 1e-9) continue;
          const v = ((px - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (py - A[1])) / area;
          const w = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) / area;
          if (!(v >= 0 && w >= 0 && v + w <= 1)) continue;
          const depth = A[2] + v * (B[2] - A[2]) + w * (C[2] - A[2]);
          if (!best || depth > best.depth) best = { depth, id: p.id, at: [0, 1, 2].map((x) => A[3][x] + v * (B[3][x] - A[3][x]) + w * (C[3][x] - A[3][x])) };
        }
      }
    }
  }
  return best;
}
