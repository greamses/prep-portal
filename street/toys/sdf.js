// turns a formula for distance into a skin of triangles (surface nets)
const hyp = Math.hypot, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const finish = g => { let r; do r = g.next(); while (!r.done); return r.value; };
export const mesh = (...a) => finish(steps(...a));
// the same work in small bites, with a breath every few thousandths of a second, so that the picture never stops
export async function bites(g, rest) { let t = performance.now(), r, bite = 8; for (;;) { r = g.next(); if (r.done) return r.value; if (performance.now() - t > bite) { const a = performance.now(); await rest(); t = performance.now(); bite = Math.min(300, Math.max(8, (t - a) * .6)); /* a slow machine takes longer bites, or it would never finish */ } } }
export function* steps(f, lo, hi, h, keep) {
  const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), S = 6;
  // skip blocks the surface cannot reach
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = f(lo[0] + (i + S / 2) * h, lo[1] + (j + S / 2) * h, lo[2] + (k + S / 2) * h), far = Math.abs(c) > S * h * .95 + .008;
    for (let c3 = k; c3 < Math.min(k + S, nz); c3++) for (let b = j; b < Math.min(j + S, ny); b++) for (let a = i; a < Math.min(i + S, nx); a++) D[id(a, b, c3)] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c3 * h);
    if (i + S >= nx) yield;
  }
  const V = new Int32Array(D.length).fill(-1), P = [], I = [], C8 = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  for (let k = 0; k < nz - 1; k++, yield) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k); let neg = 0; for (let c = 0; c < 8; c++) if (D[o + C8[c]] < 0) neg++; if (!neg || neg === 8) continue;
    let x = 0, y = 0, z = 0, e = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = D[o + C8[a]], q = D[o + C8[a | b]]; if ((p < 0) !== (q < 0)) { const t = p / (p - q); x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2 & 1) + (b === 4 ? t : 0); e++; } }
    V[o] = P.length / 3; P.push(lo[0] + (i + x / e) * h, lo[1] + (j + y / e) * h, lo[2] + (k + z / e) * h);
  }
  const quad = (a, b, c, d, w) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (w) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++, yield) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, k), s = D[o] < 0;
    if (s !== D[o + 1] < 0) quad(V[o - nx - nx * ny], V[o - nx * ny], V[o], V[o - nx], s);
    if (s !== D[o + nx] < 0) quad(V[o - 1 - nx * ny], V[o - 1], V[o], V[o - nx * ny], s);
    if (s !== D[o + nx * ny] < 0) quad(V[o - 1 - nx], V[o - nx], V[o], V[o - 1], s);
  }
  // sit every vertex exactly on the surface and take the true normal from the slope
  const N = new Float32Array(P.length), e = Math.min(.0014, h * .3);
  for (let i = 0; i < P.length; i += 3) { if (i % 900 === 0) yield;
    const x = P[i], y = P[i + 1], z = P[i + 2], a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), q = f(x + e, y + e, z + e), gx = a - b - c + q, gy = c + q - a - b, gz = b + q - a - c, l = hyp(gx, gy, gz) || 1, d = clamp((a + b + c + q) / 4, -h * .7, h * .7);
    N[i] = gx / l; N[i + 1] = gy / l; N[i + 2] = gz / l; P[i] -= N[i] * d; P[i + 1] -= N[i + 1] * d; P[i + 2] -= N[i + 2] * d;
  }
  const J = keep ? [] : I; if (keep) for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3; if (keep(P[a], P[a + 1], P[a + 2])) J.push(I[t], I[t + 1], I[t + 2]); }
  return { P, N, I: J };
}
