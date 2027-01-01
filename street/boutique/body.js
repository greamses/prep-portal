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
// The two shoppers. Their bodies are those of two of the mannequins, with a real face, skin, eyes and hair (tools/human.py).
const humans = {};
export async function loadHuman(who, base, tex) {
  if (humans[who]) return humans[who];
  const [buf, skin, hair, eyes] = await Promise.all([import(`./${who}.js`).then(q => Uint8Array.from(atob(q.default), c => c.charCodeAt(0))), ...['skin', 'hair', 'eyes'].map(k => tex(`${base}${who}-${k}.webp`))]);
  const b = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), jl = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + jl))); let at = 4 + jl;
  const cols = (n, k, f) => { const O = f ? new Float32Array(n * k) : new Uint32Array(n * k); for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < n; i++) { const z = b[at + i] | b[at + n + i] << 8; v += z & 1 ? -(z + 1 >> 1) : z >> 1; O[i * k + c] = f ? f(v, c) : v; } at += n * 2; } return O; };
  const parts = {}; for (const k in head.parts) { const [n, m, l] = head.parts[k], q = parts[k] = { n, P: cols(n, 3, (v, c) => v / 32000 - [.3, 0, .2][c]), uv: cols(n, 2, v => v / 16000 - 1), T: cols(m * 3, 1), lid: new Float32Array(n * 3) }, ids = cols(l, 1), d = cols(l, 3, v => (v - 20000) / 1e5); ids.forEach((i, j) => { for (let c = 0; c < 3; c++) q.lid[i * 3 + c] = d[j * 3 + c]; }); if (k === 'body') { q.src = cols(n, 1); q.arm = cols(n, 1, v => v / 255); } }
  const std = o => LITE ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#8a5a48') });
  return humans[who] = { ...parts.body, parts, tone: '#' + new THREE.Color().setRGB(...head.tone, THREE.SRGBColorSpace).getHexString(), mat: { skin: wearsUnder(std({ map: skin, roughness: .56, emissive: '#ffffff', emissiveMap: skin, emissiveIntensity: .16 })), hair: new THREE.MeshStandardMaterial({ map: hair, roughness: who[0] === 'm' ? 1 : .6, envMapIntensity: who[0] === 'm' ? .5 : 1, side: THREE.DoubleSide, alphaTest: .3, alphaToCoverage: !LITE }), eye: new THREE.MeshPhysicalMaterial({ map: eyes, roughness: .18, clearcoat: LITE ? 0 : .8, clearcoatRoughness: .05 }), fine: new THREE.MeshStandardMaterial({ map: eyes, transparent: true, depthWrite: false, roughness: .8, side: THREE.DoubleSide }) } };
}
const frameOf = m => humans[m.person] || people && people[m.build];
const posed = {};
function shaped(B, style) { // life size, feet at the origin, arms moved out if a full skirt needs the room, head turned
  const key = [B.m.person, B.m.build, B.m.height, B.spread, style, B.shoe ? B.shoe.cut : ''].join(); if (posed[key]) return posed[key]; const { P, arm, n, T, src } = frameOf(B.m), H = B.H, O = new Float32Array(n * 3), turn = [0, .3, -.3][style || 0] || 0;
  for (let i = 0; i < n; i++) { let x = P[i * 3] * H, y = P[i * 3 + 1], z = (P[i * 3 + 2] - .025) * H; const a = arm[i];
    if (a > 0) x += Math.sign(x) * a * B.away(y * H);
    const th = turn * smooth(.835, .885, y); if (th && a < .1) { const c = Math.cos(th), q = Math.sin(th), pz = B.cz(.88 * H), X = x * c + (z - pz) * q; z = pz - x * q + (z - pz) * c; x = X; }
    O[i * 3] = x; O[i * 3 + 1] = y * H; O[i * 3 + 2] = z; }
  if (B.shoe) for (const s of [-1, 1]) shod(O, arm, B, s);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(O, 3)); g.setIndex(new THREE.BufferAttribute(T, 1)); g.computeVertexNormals(); if (src) weld(g.attributes.normal.array, src); return posed[key] = { P: O, N: g.attributes.normal.array, I: T };
}
// The person's own foot bent into a shoe: pressed to the shoe's width, the toes lowered by the height of its heel, and all of it still one skin with the leg
function shod(P, arm, B, side) {
  const { F, closed } = B.shoe, k = B.H / 1.72, low = .075 * k, N = 24, L = []; let z0 = 9, z1 = -9;
  for (let i = 0; i < P.length; i += 3) if (P[i] * side > 0 && P[i + 1] < .19 * k && arm[i / 3] < .3) { L.push(i); if (P[i + 1] < low * .6) { z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); } }
  const lo = new Float32Array(N + 1).fill(9), hi = new Float32Array(N + 1).fill(-9); for (const i of L) if (P[i + 1] < low * .7) { const b = Math.round(clamp((P[i + 2] - z0) / (z1 - z0)) * N); lo[b] = Math.min(lo[b], P[i]); hi[b] = Math.max(hi[b], P[i]); }
  let C = [], W = []; for (let b = 0; b <= N; b++) { let a = b, c = b; while (a > 0 && hi[a] < lo[a]) a--; while (c < N && hi[c] < lo[c]) c++; if (hi[a] < lo[a]) a = c; if (hi[c] < lo[c]) c = a; C.push((lo[a] + hi[a] + lo[c] + hi[c]) / 4); W.push((hi[a] - lo[a] + hi[c] - lo[c]) / 4); }
  for (const A of [C, W]) for (let n = 0; n < 3; n++) { const S = A.slice(); for (let b = 1; b < N; b++) A[b] = (S[b - 1] + 2 * S[b] + S[b + 1]) / 4; }
  const at = (A, s) => { const p = clamp(s) * N, i = Math.min(N - 1, p | 0); return lerp(A[i], A[i + 1], p - i); }, x0 = side * B.lx(0), a = F.z(0) + .003, b = F.z(1) - (closed === 'point' ? .034 : .009);
  for (const i of L) { const y = P[i + 1], q = clamp((P[i + 2] - z0) / (z1 - z0), -.1, 1.02), zz = lerp(a, b, q), s = clamp((zz + .062) / .235), w = 1 - smooth(.085 * k, .175 * k, y), wd = F.w(s) - .0008, t = F.t(s);
    let dx = (P[i] - at(C, q)) * Math.min(1, wd / Math.max(.004, at(W, q))), Y = y; const fore = smooth(.46, .66, s), press = Math.max(fore, 1 - smooth(.035, .075, y)), r = Math.min(Y / t, .93), room = wd * Math.sqrt(1 - r * r);
    if (Math.abs(dx) > room) dx = lerp(dx, Math.sign(dx) * room, press); if (Y > t * .95) Y = lerp(Y, t * .95, fore);
    P[i] = lerp(P[i], x0 + zz * side * .16 + dx, w); P[i + 1] = Y + F.b(s) * w; P[i + 2] = lerp(P[i + 2], zz + B.lz(0), w); }
}
// points that were cut apart for the picture still share one smooth surface
function weld(N, src) { const S = new Float32Array(src.length * 3); src.forEach((s, i) => { for (let c = 0; c < 3; c++) S[s * 3 + c] += N[i * 3 + c]; }); src.forEach((s, i) => { const l = hyp(S[s * 3], S[s * 3 + 1], S[s * 3 + 2]) || 1; for (let c = 0; c < 3; c++) N[i * 3 + c] = S[s * 3 + c] / l; }); }
// distance from a point to the body and the way out, both smoothed over a couple of centimetres
const skins = {};
export function skinOf(B, sleeve) { // sleeves feel only the arm, and the rest only the trunk, until both meet at the shoulder
  if (!frameOf(B.m)) return null; const real = sleeve === 'real', key = [B.m.build, B.m.height, B.spread, sleeve, real && B.m.person].join(); if (skins[key]) return skins[key]; const { arm } = real ? frameOf(B.m) : people[B.m.build]; if (real) sleeve = 0;
  const F = shaped(real ? B : { ...B, m: { ...B.m, person: undefined } }, 0), C = .03, map = new Map(), id = (a, b, c) => (a + 64) * 65536 + (b + 8) * 256 + c + 64; for (let i = 0; i < F.P.length; i += 3) { const y = F.P[i + 1]; if (y < B.Y(sleeve ? .53 : .48) || y > B.Y(.9) || (sleeve ? arm[i / 3] < .5 && y < B.Y(.745) : arm[i / 3] > .35 && y < B.Y(.765))) continue; const k = id(Math.floor(F.P[i] / C), Math.floor(y / C), Math.floor(F.P[i + 2] / C)); (map.get(k) || map.set(k, []).get(k)).push(i); }
  return skins[key] = (x, y, z, q, n) => { let near = 1e9, X = Math.floor(x / C), Y = Math.floor(y / C), Z = Math.floor(z / C); const L = []; for (const R of [1, 2]) { L.length = 0; near = 1e9; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) { const l = map.get(id(X + a, Y + b, Z + c)); if (l) for (const i of l) { const d = (F.P[i] - x) ** 2 + (F.P[i + 1] - y) ** 2 + (F.P[i + 2] - z) ** 2; near = Math.min(near, d); L.push(i, d); } } if (near < (C * R) ** 2) break; }
    if (!L.length) return null; const s = real ? 2 * (.0045 + Math.sqrt(near) * .12) ** 2 : 2 * (.011 + Math.sqrt(near) * .35) ** 2; let W = 0; q.set(0, 0, 0); n.set(0, 0, 0); for (let j = 0; j < L.length; j += 2) { const i = L[j], w = Math.exp(-(L[j + 1] - near) / s); W += w; q.x += w * F.P[i]; q.y += w * F.P[i + 1]; q.z += w * F.P[i + 2]; n.x += w * F.N[i]; n.y += w * F.N[i + 1]; n.z += w * F.N[i + 2]; }
    if (n.lengthSq() < 1e-4 * W * W) return null; q.divideScalar(W); n.normalize(); return (x - q.x) * n.x + (y - q.y) * n.y + (z - q.z) * n.z; };
}
// how high the crown is, hair and all, in every direction from ear to ear at depth z: what a hairband lies on
const crowns = {};
export function crownOf(B, z) {
  const key = [B.m.person, B.m.build, B.m.height].join(); if (crowns[key]) return crowns[key]; if (!frameOf(B.m)) return { y: B.Y(.925), r: () => .1 }; const F = shaped({ ...B, spread: B.spread }, 0), y = B.Y(.925), K = 36, R = new Float32Array(K + 1), H = B.H, hair = humans[B.m.person] && humans[B.m.person].parts.hair, put = (a, b, c) => { if (Math.abs(c - z) > .02 || b < y - .02) return; const t = Math.atan2(a, b - y), i = Math.round((t / 1.75 + 1) / 2 * K); if (i >= 0 && i <= K) R[i] = Math.max(R[i], hyp(a, b - y)); };
  for (let i = 0; i < F.P.length; i += 3) put(F.P[i], F.P[i + 1], F.P[i + 2]); if (hair) for (let i = 0; i < hair.n; i++) put(hair.P[i * 3] * H, hair.P[i * 3 + 1] * H, (hair.P[i * 3 + 2] - .025) * H);
  for (let i = 0; i <= K; i++) if (!R[i]) { let a = i, c = i; while (a > 0 && !R[a]) a--; while (c < K && !R[c]) c++; R[i] = R[a] && R[c] ? (R[a] + R[c]) / 2 : R[a] || R[c] || .08; } for (let n = 0; n < 4; n++) { const S = R.slice(); for (let i = 1; i < K; i++) R[i] = (S[i - 1] + S[i] * 2 + S[i + 1]) / 4; for (let i = 0; i <= K / 2; i++) R[i] = R[K - i] = Math.max(R[i], R[K - i]); }
  return crowns[key] = { y, r: a => { const p = clamp((a / 1.75 + 1) / 2) * K, i = Math.min(K - 1, p | 0); return R[i] + (R[i + 1] - R[i]) * (p - i); } };
}
// every point of the body as it stands, for a boot to be built round its foot
export const footPoints = B => frameOf(B.m) ? shaped(B, 0).P : null;
// the round of a wrist or an ankle at height y, measured on the figure itself: centre and half-widths
const rounds = {};
export function roundOf(B, y, arm) {
  const key = [B.m.person, B.m.build, B.m.height, B.spread, y.toFixed(3), arm, B.shoe ? B.shoe.cut : ''].join(); if (rounds[key]) return rounds[key]; if (!frameOf(B.m)) return arm ? { x: B.ax(y), z: B.az(y), rx: B.ar(y), rz: B.ar(y) } : { x: B.lx(y), z: B.lz(y), rx: B.lr(y), rz: B.lr(y) }; const F = shaped(B, 0), A = frameOf(B.m).arm; let h = .008, a, b, c, d, n;
  do { a = c = 9; b = d = -9; n = 0; for (let i = 0; i < F.P.length; i += 3) if (F.P[i] > 0 && Math.abs(F.P[i + 1] - y) < h && (A[i / 3] > .5) === !!arm) { a = Math.min(a, F.P[i]); b = Math.max(b, F.P[i]); c = Math.min(c, F.P[i + 2]); d = Math.max(d, F.P[i + 2]); n++; } h *= 1.5; } while (n < 8 && h < .1);
  return rounds[key] = { x: (a + b) / 2, z: (c + d) / 2, rx: (b - a) / 2, rz: (d - c) / 2 };
}
// the same as a ring, seen from above: how far the skin stands from its middle in every direction
const rings = {}, TAU = Math.PI * 2;
export function ringOf(B, y) {
  const key = [B.m.person, B.m.build, B.m.height, B.spread, y.toFixed(3), B.shoe ? B.shoe.cut : ''].join(); if (rings[key]) return rings[key]; const c = roundOf(B, y), K = 32, R = new Float32Array(K); if (!frameOf(B.m)) return { ...c, r: () => c.rx }; const F = shaped(B, 0), A = frameOf(B.m).arm;
  for (let i = 0; i < F.P.length; i += 3) if (F.P[i] > 0 && Math.abs(F.P[i + 1] - y) < .009 && A[i / 3] < .5) { const x = F.P[i] - c.x, z = F.P[i + 2] - c.z; for (let k = 0; k < K; k++) { const a = k / K * TAU; R[k] = Math.max(R[k], x * Math.sin(a) + z * Math.cos(a)); } }
  return rings[key] = { ...c, r: a => { const p = (a / TAU % 1 + 1) % 1 * K, i = p | 0; return lerp(R[i % K], R[(i + 1) % K], p - i); } };
}
// close-fitting cloth: the skin itself, a few millimetres further out, cut along the line where far(x, y, z) is nought.
// Gives the cloth and its edging. x is counted from the middle, y and z in body heights.
export function snug(B, far, off = .0035, edge = .007) {
  const { P, N, I } = shaped(B, 0), arm = frameOf(B.m).arm, H = B.H, out = [[[], [], []], [[], [], []]], D = v => far(v[0] / H, v[1] / H, v[2] / H) * H;
  const mix = (a, b, t) => { const r = a.map((q, i) => q + (b[i] - q) * t), l = Math.hypot(r[3], r[4], r[5]) || 1; r[3] /= l; r[4] /= l; r[5] /= l; return r; }, cut = (L, lim, up) => { const R = []; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], x = up ? a[6] - lim : lim - a[6], y = up ? b[6] - lim : lim - b[6]; if (x >= 0) R.push(a); if (x >= 0 !== y >= 0) { const m = mix(a, b, x / (x - y)); m[6] = lim; R.push(m); } } return R; };
  const lay = (L, k) => { const [p, n, u] = out[k]; for (let i = 1; i + 1 < L.length; i++) { const t = [L[0], L[i], L[i + 1]], a0 = Math.atan2(t[0][0], t[0][2]); for (const v of t) { let a = Math.atan2(v[0], v[2]); if (a - a0 > Math.PI) a -= Math.PI * 2; if (a0 - a > Math.PI) a += Math.PI * 2; p.push(v[0] + v[3] * off, v[1] + v[4] * off, v[2] + v[5] * off); n.push(v[3], v[4], v[5]); u.push(a / Math.PI / 2 * 3, v[1] * 3); } } };
  const one = (a, b, c, deep) => { const m = Math.max(a[6], b[6], c[6]), l = Math.min(a[6], b[6], c[6]); if (m < -.02) return; if (deep && l < .02) { const ab = mix(a, b, .5), bc = mix(b, c, .5), ca = mix(c, a, .5); for (const v of [ab, bc, ca]) v[6] = D(v); one(a, ab, ca, deep - 1); one(ab, b, bc, deep - 1); one(ca, bc, c, deep - 1); one(ab, bc, ca, deep - 1); return; } if (m <= 0) return; if (l >= edge) { lay([a, b, c], 0); return; } const in_ = cut([a, b, c], 0, true); lay(cut(in_, edge, true), 0); lay(cut(in_, edge, false), 1); };
  const vert = i => { const v = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], 0]; v[6] = (v[1] > .52 * H ? arm[i] > .62 : Math.abs(v[0]) > .122 * H || arm[i] > .35 && Math.abs(v[0]) > .1 * H) ? -1 : D(v); return v; }, lo = (far.low ?? .16) * H, hi = .9 * H, memo = []; for (let t = 0; t < I.length; t += 3) { if (P[I[t] * 3 + 1] < lo || P[I[t] * 3 + 1] > hi) continue; one(...[0, 1, 2].map(k => memo[I[t + k]] ??= vert(I[t + k])), 2); }
  return out.map(([p, n, u]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex([...Array(p.length / 3).keys()]); return g; }); }
const mats = {};
// one satin lacquer for the whole figure
const coat = c => mats[c] ??= LITE ? new THREE.MeshStandardMaterial({ color: c, roughness: .42 }) : new THREE.MeshPhysicalMaterial({ color: c, roughness: .5, clearcoat: .35, clearcoatRoughness: .32 });
// hidden(x, y, z): true where clothes cover the skin, so nothing is drawn there
function face(G, Q, B, hat) { // eyes, lashes, brows and hair
  for (const k of ['eye', 'lash', 'brow', 'hair']) { const q = Q.parts[k], g = new THREE.BufferGeometry(), P = new Float32Array(q.n * 3), H = B.H; for (let i = 0; i < q.n; i++) { let x = q.P[i * 3] * H, y = q.P[i * 3 + 1] * H, z = (q.P[i * 3 + 2] - .025) * H; if (hat && k === 'hair') { const t = smooth(.945, .965, y / H), c = B.cz(.88 * H); x = lerp(x, x * .86, t); z = lerp(z, c + (z - c) * .86, t); y = Math.min(y, lerp(y, .985 * H, t)); } P.set([x, y, z], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(q.uv, 2)); g.setAttribute('aLid', new THREE.BufferAttribute(q.lid, 3)); g.setAttribute('aArm', new THREE.BufferAttribute(new Float32Array(q.n), 1)); g.setIndex(new THREE.BufferAttribute(q.T, 1)); g.computeVertexNormals(); const o = new THREE.Mesh(g, Q.mat[k === 'lash' || k === 'brow' ? 'fine' : k]); o.renderOrder = k === 'hair' ? 2 : 1; o.userData.head = true; G.add(o); } }
export const toneOf = m => humans[m.person] && humans[m.person].tone;
// under their clothes grown-ups wear a plain vest and shorts, in the skin's own shape: seen only while something is being changed
function underwear(g, F, B, [up, low], arm) { const n = F.P.length / 3, A = new Float32Array(n).fill(-1), Y = B.Y, lo = low ? Y(.4) : B.waistY - .05; if (up || low) for (let i = 0; i < n; i++) { if (arm[i] > .35) continue; const x = Math.abs(F.P[i * 3]), y = F.P[i * 3 + 1], hi = up ? lerp(Y(.775), Y(.84), smooth(.035, .1, x)) : B.waistY + .03; let d = Math.min(y - lo, hi - y); if (up && y > Y(.75)) d = Math.min(d, B.sw - .012 - x); A[i] = d; } g.setAttribute('aSuit', new THREE.BufferAttribute(A, 1)); }
function wearsUnder(m) { const was = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.vertexShader = 'attribute float aSuit; varying float vSuit;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuit=aSuit;'); s.fragmentShader = 'varying float vSuit;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat su=smoothstep(.0006,.0024,vSuit); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.032,.045),su);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-su*.97;'); }; m.customProgramCacheKey = () => 'suit' + key; return m; }
export function figureMesh(B, { skin, style, bare, hidden, hat, suit }) {
  if (!people) return new THREE.Group(); const F = shaped(B, style), G = new THREE.Group(), g = new THREE.BufferGeometry(), n = F.P.length / 3;
  let P = F.P; if (hidden) { // cloth presses on what it covers, so near its edge the figure stays just inside it
    P = P.slice(); const { arm } = frameOf(B.m); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (arm[i] > .35 && y > B.Y(.52) && y < B.Y(.76) && hidden(x, y, z, 0, arm[i])) { const c = Math.sign(x) * B.ax(y), a = B.az(y); P[i * 3] = c + (x - c) * .84; P[i * 3 + 2] = a + (z - a) * .84; continue; } if (arm[i] > .3 || y < B.Y(.5) || y > B.Y(.8) || !hidden(x, y, z, -.03)) continue; const rx = B.rx(y), rz = B.rz(y), c = B.cz(y) + B.bulge(y, Math.atan2(x / rx, (z - B.cz(y)) / rz)), q = Math.hypot(x / rx, (z - c) / rz); if (q > .975) { P[i * 3] = x * .975 / q; P[i * 3 + 2] = c + (z - c) * .975 / q; } }
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(F.N, 3));
  let I = F.I; if (hidden || !bare) { const low = B.H * .045, end = B.shoe && B.shoe.closed ? B.lz(0) + B.shoe.F.z(.74) : 9, gone = i => !bare && (B.shoe ? F.P[i * 3 + 1] < low && F.P[i * 3 + 2] > end : F.P[i * 3 + 1] < low || F.P[i * 3 + 1] < low * 1.6 && F.P[i * 3 + 2] > B.lz(0) + .045), h = new Uint8Array(n); for (let i = 0; i < n; i++) h[i] = gone(i) || hidden && hidden(F.P[i * 3], F.P[i * 3 + 1], F.P[i * 3 + 2], .03, frameOf(B.m).arm[i]) ? 1 : 0; I = []; for (let t = 0; t < F.I.length; t += 3) if (!(h[F.I[t]] && h[F.I[t + 1]] && h[F.I[t + 2]])) I.push(F.I[t], F.I[t + 1], F.I[t + 2]); }
  g.setIndex(Array.isArray(I) ? I : new THREE.BufferAttribute(I, 1)); g.setAttribute("aArm", new THREE.BufferAttribute(frameOf(B.m).arm.slice(0, n), 1)); const Q = humans[B.m.person]; if (Q) { underwear(g, F, B, suit || [0, 0], frameOf(B.m).arm); g.setAttribute('uv', new THREE.BufferAttribute(Q.uv, 2)); g.setAttribute('aLid', new THREE.BufferAttribute(Q.lid, 3)); } G.add(new THREE.Mesh(g, Q ? Q.mat.skin : coat(skin))); if (Q) face(G, Q, B, hat);
  G.children.forEach(o => { o.castShadow = o.receiveShadow = true; }); return G;
}

// the shopper's own hand, for people holding controllers
export function handMesh(B, skin) { const w = B.ax(B.Y(.42)), y = B.Y(.483); const F = mesh(handSDF(B, .5), [w - .08, B.Y(.483) - .22, -.08], [w + .1, y + .03, .16], .0055); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(F.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(F.N), 3)); g.setIndex(Array.from(F.I)); g.translate(-w, -y, 0); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: skin, roughness: .55 })); }
