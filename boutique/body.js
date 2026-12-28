// The human figure as one continuous mathematical surface.
// Every part is a distance function; smooth minimums blend them like clay,
// then the surface is turned into triangles.
import * as THREE from 'three';
import { clamp, lerp, smooth, LITE } from './cloth.js';
import { BUILDS } from './builds.js';

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k), hyp = Math.hypot;
const ball = (x, y, z, r) => hyp(x, y, z) - r;
const egg = (x, y, z, a, b, c) => { const k0 = hyp(x / a, y / b, z / c), k1 = hyp(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
// tapered rod from a to b
function rod(x, y, z, ax, ay, az, bx, by, bz, r1, r2) { const X = bx - ax, Y = by - ay, Z = bz - az, px = x - ax, py = y - ay, pz = z - az, h = clamp((px * X + py * Y + pz * Z) / (X * X + Y * Y + Z * Z)); return hyp(px - X * h, py - Y * h, pz - Z * h) - lerp(r1, r2, h); }

/* ---------- head, in metres around its centre: +z is the face ---------- */
// look-up tables, slightly blurred so the skin has no hard bands
function table(f, a, b) { const n = 256, T = new Float32Array(n + 1), w = [.06, .12, .2, .24, .2, .12, .06]; for (let i = 0; i <= n; i++) { let v = 0; for (let q = -3; q <= 3; q++) v += w[q + 3] * f(clamp(lerp(a, b, i / n) + q * .009, a, b)); T[i] = v; } return y => { const p = clamp((y - a) / (b - a)) * n, i = Math.min(n - 1, p | 0); return T[i] + (T[i + 1] - T[i]) * (p - i); }; }
function handSDF(B, k) { // relaxed, palm to the thigh, thumb forward
  const Y = B.Y, x0 = B.ax(Y(.485)), y0 = Y(.485), z0 = B.az(Y(.485)), q = B.big * (.94 + .1 * (1 - B.m.bust)), F = [];
  [[.0262, .064, .0], [.0088, .072, -.002], [-.0085, .067, -.001], [-.0245, .053, .004]].forEach(([z, len], i) => {
    let p = [.001, -.083 + Math.abs(i - 1.2) * .003, z], a = .12 + i * .05 + k * .1; const L = [.44, .31, .25], R = [.0083, .0076, .0069, .0058];
    for (let s = 0; s < 3; s++) { const n = [p[0] - Math.sin(a) * len * L[s], p[1] - Math.cos(a) * len * L[s], p[2] + z * .05]; F.push([...p, ...n, R[s] * (i === 3 ? .88 : 1), R[s + 1] * (i === 3 ? .88 : 1)]); p = n; a += .24 + i * .03; }
  });
  return (X, y, z) => {
    const x = (Math.abs(X) - x0) / q, yy = (y - y0) / q, zz = (z - z0 - .004) / q;
    let d = rod(x, yy, zz * .8, 0, .03, 0, .001, -.02, 0, .0225, .0185);
    d = smin(d, smax(egg(x, yy + .055, zz, .0145, .046, .0385), -egg(x + .02, yy + .058, zz, .011, .03, .02), .01), .016);
    d = smin(d, egg(x + .005, yy + .042, zz - .022, .012, .026, .014), .014);
    let th = rod(x, yy, zz, -.002, -.03, .026, -.008, -.063, .046, .0118, .0095); th = smin(th, rod(x, yy, zz, -.008, -.063, .046, -.014, -.092, .05, .0092, .0072), .004); d = smin(d, th, .011);
    let f = 9; for (const c of F) f = Math.min(f, rod(x, yy, zz, ...c)); // fingers stay separate from each other
    d = smin(d, f, .007); return d * q;
  };
}
/* ---------- surface to triangles ---------- */
// Surface nets: one vertex in each cell the surface passes through.
function mesh(f, lo, hi, h, keep) {
  const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), S = 6;
  // skip blocks the surface cannot reach
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = f(lo[0] + (i + S / 2) * h, lo[1] + (j + S / 2) * h, lo[2] + (k + S / 2) * h), far = Math.abs(c) > S * h * .95 + .008;
    for (let c3 = k; c3 < Math.min(k + S, nz); c3++) for (let b = j; b < Math.min(j + S, ny); b++) for (let a = i; a < Math.min(i + S, nx); a++) D[id(a, b, c3)] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c3 * h);
  }
  const V = new Int32Array(D.length).fill(-1), P = [], I = [], C8 = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k); let neg = 0; for (let c = 0; c < 8; c++) if (D[o + C8[c]] < 0) neg++; if (!neg || neg === 8) continue;
    let x = 0, y = 0, z = 0, e = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = D[o + C8[a]], q = D[o + C8[a | b]]; if ((p < 0) !== (q < 0)) { const t = p / (p - q); x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2 & 1) + (b === 4 ? t : 0); e++; } }
    V[o] = P.length / 3; P.push(lo[0] + (i + x / e) * h, lo[1] + (j + y / e) * h, lo[2] + (k + z / e) * h);
  }
  const quad = (a, b, c, d, w) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (w) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, k), s = D[o] < 0;
    if (s !== D[o + 1] < 0) quad(V[o - nx - nx * ny], V[o - nx * ny], V[o], V[o - nx], s);
    if (s !== D[o + nx] < 0) quad(V[o - 1 - nx * ny], V[o - 1], V[o], V[o - nx * ny], s);
    if (s !== D[o + nx * ny] < 0) quad(V[o - 1 - nx], V[o - nx], V[o], V[o - 1], s);
  }
  // sit every vertex exactly on the surface and take the true normal from the slope
  const N = new Float32Array(P.length), e = Math.min(.0014, h * .3);
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), q = f(x + e, y + e, z + e), gx = a - b - c + q, gy = c + q - a - b, gz = b + q - a - c, l = hyp(gx, gy, gz) || 1, d = clamp((a + b + c + q) / 4, -h * .7, h * .7);
    N[i] = gx / l; N[i + 1] = gy / l; N[i + 2] = gz / l; P[i] -= N[i] * d; P[i + 1] -= N[i + 1] * d; P[i + 2] -= N[i + 2] * d;
  }
  const J = keep ? [] : I; if (keep) for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3; if (keep(P[a], P[a + 1], P[a + 2])) J.push(I[t], I[t + 1], I[t + 2]); }
  return { P, N, I: J };
}

/* ---------- a whole figure ---------- */
/* ---------- the figures ---------- */
// The bare shapes come from MakeHuman (free, CC0), smoothed into four shop mannequins by tools/people.py.
// Their proportions are never changed: the clothes are cut to them.
let people = null;
export async function loadPeople(buf) {
  const b = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), [n, m] = new Uint32Array(b.buffer, 0, 2); let at = 8;
  const two = k => { const a = new Uint16Array(k); for (let i = 0; i < k; i++) a[i] = b[at + i] | b[at + k + i] << 8; at += k * 2; return a; };
  const c = two(m * 4), Q = new Uint32Array(m * 4); let hi = 0; for (let i = 0; i < c.length; i++) { Q[i] = hi - c[i]; if (Q[i] >= hi) hi = Q[i] + 1; }
  const T = new Uint32Array(m * 6); for (let i = 0; i < m; i++) T.set([Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4], Q[i * 4 + 2], Q[i * 4 + 3]], i * 6);
  let arm; const shape = first => { const P = new Float32Array(n * 3); for (let k = 0; k < 3; k++) { const z = two(n); let v = 0; for (let i = 0; i < n; i++) { v += z[i] & 1 ? -(z[i] + 1 >> 1) : z[i] >> 1; P[i * 3 + k] = v / 16383 + [-.3, 0, -.2][k]; } } if (first) { arm = new Float32Array(n); for (let i = 0; i < n; i++) arm[i] = b[at + i] / 255; at += n; } return P; };
  people = {}; Object.keys(BUILDS).forEach((k, i) => { const P = shape(!i); people[k] = { P, T, arm, n }; });
}
const posed = {};
function shaped(B, style) { // life size, feet at the origin, arms moved out if a full skirt needs the room, head turned
  const key = [B.m.build, B.m.height, B.spread, style].join(); if (posed[key]) return posed[key]; const { P, arm, n, T } = people[B.m.build], H = B.H, O = new Float32Array(n * 3), turn = [0, .3, -.3][style || 0] || 0;
  for (let i = 0; i < n; i++) { let x = P[i * 3] * H, y = P[i * 3 + 1], z = (P[i * 3 + 2] - .025) * H; const a = arm[i];
    if (a > 0) x += Math.sign(x) * a * B.away(y * H);
    const th = turn * smooth(.835, .885, y); if (th && a < .1) { const c = Math.cos(th), q = Math.sin(th), pz = B.cz(.88 * H), X = x * c + (z - pz) * q; z = pz - x * q + (z - pz) * c; x = X; }
    O[i * 3] = x; O[i * 3 + 1] = y * H; O[i * 3 + 2] = z; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(O, 3)); g.setIndex(new THREE.BufferAttribute(T, 1)); g.computeVertexNormals(); return posed[key] = { P: O, N: g.attributes.normal.array, I: T };
}
const mats = {};
// one satin lacquer for the whole figure
const coat = c => mats[c] ??= LITE ? new THREE.MeshStandardMaterial({ color: c, roughness: .42 }) : new THREE.MeshPhysicalMaterial({ color: c, roughness: .5, clearcoat: .35, clearcoatRoughness: .32 });
// hidden(x, y, z): true where clothes cover the skin, so nothing is drawn there
export function figureMesh(B, { skin, style, bare, hidden }) {
  if (!people) return new THREE.Group(); const F = shaped(B, style), G = new THREE.Group(), g = new THREE.BufferGeometry(), n = F.P.length / 3;
  let P = F.P; if (hidden) { // cloth presses on what it covers, so near its edge the figure stays just inside it
    P = P.slice(); const { arm } = people[B.m.build]; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (arm[i] > .3 || y < B.Y(.5) || y > B.Y(.8) || !hidden(x, y, z, -.03)) continue; const rx = B.rx(y), rz = B.rz(y), c = B.cz(y) + B.bulge(y, Math.atan2(x / rx, (z - B.cz(y)) / rz)), q = Math.hypot(x / rx, (z - c) / rz); if (q > .975) { P[i * 3] = x * .975 / q; P[i * 3 + 2] = c + (z - c) * .975 / q; } }
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(F.N, 3));
  let I = F.I; if (hidden || !bare) { const h = new Uint8Array(n); for (let i = 0; i < n; i++) h[i] = !bare && F.P[i * 3 + 1] < B.H * .045 || hidden && hidden(F.P[i * 3], F.P[i * 3 + 1], F.P[i * 3 + 2], .03, people[B.m.build].arm[i]) ? 1 : 0; I = []; for (let t = 0; t < F.I.length; t += 3) if (!(h[F.I[t]] && h[F.I[t + 1]] && h[F.I[t + 2]])) I.push(F.I[t], F.I[t + 1], F.I[t + 2]); }
  g.setIndex(Array.isArray(I) ? I : new THREE.BufferAttribute(I, 1)); g.setAttribute("aArm", new THREE.BufferAttribute(people[B.m.build].arm.slice(0, n), 1)); G.add(new THREE.Mesh(g, coat(skin)));
  G.children.forEach(o => { o.castShadow = o.receiveShadow = true; }); return G;
}

// the shopper's own hand, for people holding controllers
export function handMesh(B, skin) { const w = B.ax(B.Y(.42)), y = B.Y(.483); const F = mesh(handSDF(B, .5), [w - .08, B.Y(.483) - .22, -.08], [w + .1, y + .03, .16], .0055); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(F.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(F.N), 3)); g.setIndex(Array.from(F.I)); g.translate(-w, -y, 0); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: skin, roughness: .55 })); }
