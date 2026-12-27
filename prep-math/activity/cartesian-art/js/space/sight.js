/* What a reader who stands inside a model can see. Walls are near there and go on behind the reader, so the
   question is asked in space and not on the picture. labels.js names only what is in sight; the tests ask the same. */
import { opened, point, sample } from "./model.js";

/** The walls of a model, as rows of triangles, each with the ball that holds it. Blood, food and light are no walls. */
export function walls(model) { const rows = []; for (const some of build(model)) rows.push(...some); return rows; }
/** The same, part by part, for a page that must not stand still meanwhile. */
export function* build(model) {
  for (const p of model.patches) {
    const each = p.xyz.some((f) => f.dependencies.has("i")), moving = p.xyz.some((f) => f.dependencies.has("t"));
    if (!p.visible || p.alpha < 0.5 || p.glow >= 0.5 || p.strands > 1 || p.matrices.length > (each ? 24 : 48) || (each && moving && p.matrices.length > 8)) continue;
    const crowd = p.matrices.length > 12, U = crowd ? 8 : 16, V = crowd ? 10 : Math.min(120, Math.max(14, Math.ceil((p.fine?.[1] || 0) / 1.5)));
    for (const [c, m] of p.matrices.entries()) {
      const rows = [];
      const copy = p.copies > 1 && p.matrices.length >= p.copies ? Math.floor(c / (p.matrices.length / p.copies)) : c, grid = [];
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
        const [x, y, z] = sample(p, model.vars, p.range[0] + (i / U) * (p.range[1] - p.range[0]), p.range[2] + (j / V) * (p.range[3] - p.range[2]), 0, each ? copy : 0);
        const at = point(m, x, y, z);
        at.gone = p.holes.length > 0 && !!opened(p, [x, y, z]);
        grid.push(at);
      }
      for (let j = 0; j < V; j++) {
        const row = [];
        for (let i = 0; i < U; i++) {
          const a = j * (U + 1) + i, four = [grid[a], grid[a + 1], grid[a + U + 1], grid[a + U + 2]];
          for (const t of [[four[0], four[1], four[2]], [four[1], four[3], four[2]]]) if (!t.some((q) => q.gone)) row.push(t);
        }
        if (!row.length) continue;
        const all = row.flat(), mid = [0, 1, 2].map((k) => all.reduce((s, q) => s + q[k], 0) / all.length);
        rows.push({ id: p.id, row, mid, r: Math.max(...all.map((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]))) });
      }
      yield rows;
    }
  }
}
/** The first wall between a and b, or null; what lies within `slack` of b is b itself. In a crowded room a label names a
    whole small thing, `own`, and may lie on the far side of it. */
export function between(rows, a, b, slack = 0.05, own = null) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...d) || 1, end = 1 - slack / long;
  if (end <= 0) return null;
  for (const { id, row, mid, r } of rows) {
    const m = [mid[0] - a[0], mid[1] - a[1], mid[2] - a[2]], k = Math.max(0, Math.min(1, (m[0] * d[0] + m[1] * d[1] + m[2] * d[2]) / (long * long)));
    if (Math.hypot(m[0] - k * d[0], m[1] - k * d[1], m[2] - k * d[2]) > r) continue;
    for (const [p, q, s] of row) {
      const ex = q[0] - p[0], ey = q[1] - p[1], ez = q[2] - p[2], fx = s[0] - p[0], fy = s[1] - p[1], fz = s[2] - p[2];
      const hx = d[1] * fz - d[2] * fy, hy = d[2] * fx - d[0] * fz, hz = d[0] * fy - d[1] * fx, det = ex * hx + ey * hy + ez * hz;
      if (Math.abs(det) < 1e-12) continue;
      const tx = a[0] - p[0], ty = a[1] - p[1], tz = a[2] - p[2], v = (tx * hx + ty * hy + tz * hz) / det;
      if (v < 0 || v > 1) continue;
      const gx = ty * ez - tz * ey, gy = tz * ex - tx * ez, gz = tx * ey - ty * ex, w = (d[0] * gx + d[1] * gy + d[2] * gz) / det;
      if (w < 0 || v + w > 1) continue;
      const t = (fx * gx + fy * gy + fz * gz) / det;
      if (t > 1e-4 && t < end && !(id === own && t > 1 - 0.5 / long)) return id;
    }
  }
  return null;
}
