// Living cloth. Each garment is reduced to a few hundred linked patches with weight. Every patch feels gravity,
// the pull of its neighbours, the air (drag and lift from the wind relative to it) and the body underneath.
// The drawn cloth is then bent to follow the patches on the graphics chip, so it costs very little.
import * as THREE from 'three';
import { byId } from './catalog.js';
const part = it => it.on ? { ...it, slot: it.on } : it; // underwear moves like the clothes it stands in for
import { carry, plainOf } from './pose.js';
import { LITE, clamp, lerp, smooth } from './cloth.js';

const WEIGHT = { satin: .11, floral: .12, wax: .15, plain: .16, stripe: .18, rib: .26, twill: .28, check: .42, denim: .44, leather: .6, felt: .4 }; // kg per square metre
const BEND = { satin: .012, floral: .012, wax: .035, plain: .02, stripe: .014, rib: .016, twill: .05, check: .06, denim: .11, leather: .16, felt: .2 };
const AIR = 1.2, G = 9.8, SUB = LITE ? 3 : 4;

/* ---------- the air in the shop ---------- */
export const wakes = []; // things that stir the air: { x, y, z, vx, vy, vz, r }
export const air = { door: 0, t: 0 };
export function wind(x, y, z, o) {
  const t = air.t, b = .07 + .05 * Math.sin(t * .31 + x); // the slow breath of the ventilation
  let vx = b * Math.sin(t * .53 + z * 1.3 + y) + .05 * Math.sin(t * 1.7 + x * 2.1 + z), vy = .025 * Math.sin(t * .9 + x * 1.7), vz = b * Math.cos(t * .41 + x * 1.1) + .05 * Math.sin(t * 1.3 + z * 1.9);
  if (air.door > .01) { const d = Math.hypot(x, z - 7.1), g = air.door * 2.3 * Math.exp(-d / 2.6) * (.65 + .35 * Math.sin(t * 2.7 - d * 1.6) + .2 * Math.sin(t * 6.1 - d * 3)); vz -= g * .85; vx += g * .5 * x / (d + .3); vy += g * .12; }
  for (const w of wakes) { const dx = x - w.x, dy = y - w.y, dz = z - w.z, k = Math.exp(-(dx * dx + dy * dy * w.fy + dz * dz) / (w.r * w.r)); if (k > .02) { vx += w.vx * k; vy += w.vy * k; vz += w.vz * k; } }
  o[0] = vx; o[1] = vy; o[2] = vz;
}

/* ---------- the body, as something to bump into ---------- */
const out = [0, 0, 0, 0]; // distance, then the way out
export function touch(B, x, y, z, trunk) { // trunk: leave the arms out, because they are raised
  let d = 9, nx = 0, ny = 0, nz = 0; const s = x < 0 ? -1 : 1, X = x * s, see = (q, a, b, c) => { if (q < d) { d = q; nx = a; ny = b; nz = c; } }, H = B.H;
  const round = (cx, cz, r) => { const dx = X - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1e-4; see(l - r, dx / l * s, 0, dz / l); };
  if (y > B.Y(.45) && y < B.Y(.88)) { const c = B.cz(y), dz = z - c, u = B.bulge(y, Math.atan2(X, dz)), a = B.rx(y) + u * .6, b = B.rz(y) + u, q = Math.hypot(X / a, dz / b) || 1e-3, l = Math.hypot(X, dz) || 1e-4; see(l * (1 - 1 / q), X / l * s, 0, dz / l); }
  if (trunk) {} else if (y > B.Y(.46) && y < B.Y(.8)) round(B.ax(y), B.az(y), B.ar(y)); else if (y > B.Y(.38) && y <= B.Y(.46)) round(B.ax(y), B.az(y) + .01, .04);
  if (y > B.Y(.79)) { const k = H / 1.72, dy = (y - B.Y(.9345)) / 1.4, dz = z - .012, l = Math.hypot(x, dy, dz) || 1e-4; see(l - .088 * k, x / l, dy / l, dz / l); }
  if (y < B.Y(.5) && y > 0) round(B.lx(y), B.lz(y), B.lr(y));
  if (y < .09 && y > -.02) { const dz = clamp(z, -.05, .17); const dx = X - B.lx(0) - dz * .16, e = z - dz, l = Math.hypot(dx, e) || 1e-4; see(l - .045, dx / l * s, 0, e / l); }
  out[0] = d; out[1] = nx; out[2] = ny; out[3] = nz; return out;
}

/* ---------- from drawn cloth to patches ---------- */
const same = new WeakMap(); // cloth that bends needs its own copy of the material
const own = m => { if (!same.has(m)) { const n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; same.set(m, n); if (plainOf.has(m)) plainOf.set(n, plainOf.get(m)); } return same.get(m); };
function patches(meshes) {
  let SIZE = .044;
  const key = new Map(), P = [], S = [], of = []; // points shared by several drawn corners are one point of cloth
  for (const m of meshes) { const p = m.geometry.attributes.position, a = new Int32Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 4000) + '|' + Math.round(y * 4000) + '|' + Math.round(z * 4000); let j = key.get(k); if (j === undefined) { j = P.length / 3; key.set(k, j); P.push(x, y, z); } a[i] = j; } of.push(a); }
  const n = P.length / 3, near = Array.from({ length: n }, () => []), area = new Float32Array(n), N = new Float32Array(n * 3);
  meshes.forEach((m, k) => { const I = m.geometry.index.array, a = of[k]; for (let t = 0; t < I.length; t += 3) { const i = a[I[t]], j = a[I[t + 1]], l = a[I[t + 2]]; if (i === j || j === l || i === l) continue; near[i].push(j, l); near[j].push(i, l); near[l].push(i, j); const ux = P[j * 3] - P[i * 3], uy = P[j * 3 + 1] - P[i * 3 + 1], uz = P[j * 3 + 2] - P[i * 3 + 2], vx = P[l * 3] - P[i * 3], vy = P[l * 3 + 1] - P[i * 3 + 1], vz = P[l * 3 + 2] - P[i * 3 + 2], cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, A = Math.hypot(cx, cy, cz) / 6; for (const q of [i, j, l]) { area[q] += A; N[q * 3] += cx; N[q * 3 + 1] += cy; N[q * 3 + 2] += cz; } } });
  { let all = 0; for (let i = 0; i < n; i++) all += area[i]; SIZE = clamp(Math.sqrt(all / (LITE ? 260 : 430)) * .97, .036, .085); }
  const onArm = new Uint8Array(n); meshes.forEach((m, k) => { const A = m.geometry.attributes.aArm; if (A) of[k].forEach((j, i) => { if (A.getX(i) > .5) onArm[j] = 1; }); });
  const c = new Int32Array(n).fill(-1), piece = new Int32Array(n).fill(-1), seeds = [], sizes = []; let np = 0;
  for (let i = 0; i < n; i++) if (piece[i] < 0) { const q = [i]; piece[i] = np; for (let h = 0; h < q.length; h++) for (const j of near[q[h]]) if (piece[j] < 0) { piece[j] = np; q.push(j); } let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const j of q) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[j * 3 + k]); hi[k] = Math.max(hi[k], P[j * 3 + k]); } sizes[np++] = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); }
  const D2 = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2, big = i => sizes[piece[i]] > .09, best = new Float64Array(n).fill(9);
  for (let i = 0; i < n; i++) if (big(i) && best[i] > SIZE * SIZE) { const k = seeds.length; seeds.push(i); best[i] = 0; c[i] = k; const q = [i]; for (let h = 0; h < q.length; h++) for (const j of near[q[h]]) { const d = D2(i, j); if (d < best[j] && d < SIZE * SIZE * 1.7) { best[j] = d; c[j] = k; q.push(j); } } }
  const cell = new Map(), ck = (i, dx = 0, dy = 0, dz = 0) => (Math.floor(P[i * 3] / .02) + dx) * 73856093 ^ (Math.floor(P[i * 3 + 1] / .02) + dy) * 19349663 ^ (Math.floor(P[i * 3 + 2] / .02) + dz) * 83492791; for (let i = 0; i < n; i++) if (c[i] >= 0) { const k = ck(i); let l = cell.get(k); if (!l) cell.set(k, l = []); l.push(i); }
  const closest = (i, r, ok) => { let b = -1, e = r * r; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const j of cell.get(ck(i, x, y, z)) || []) if (ok(j)) { const d = D2(i, j); if (d < e) { e = d; b = j; } } return b; };
  const m = seeds.length, links = Array.from({ length: m }, () => new Set()); if (!m) return null;
  for (let i = 0; i < n; i++) if (c[i] >= 0) { for (const j of near[i]) if (c[j] >= 0 && c[j] !== c[i]) { links[c[i]].add(c[j]); links[c[j]].add(c[i]); } }
  if (np > 1) for (let i = 0; i < n; i += 2) if (c[i] >= 0) { const j = closest(i, .011, j => piece[j] !== piece[i]); if (j >= 0 && c[j] !== c[i]) { links[c[i]].add(c[j]); links[c[j]].add(c[i]); } } // sewn together
  // buttons and other small parts ride on the cloth beside them, moving as one
  const ride = new Int32Array(n).fill(-1), host = new Map(); for (let i = 0; i < n; i++) if (c[i] < 0) { let h = host.get(piece[i]); if (h === undefined) { h = closest(i, .03, () => true); if (h < 0) { let e = 9; for (let k = 0; k < m; k++) { const d = D2(i, seeds[k]); if (d < e) { e = d; h = seeds[k]; } } } host.set(piece[i], h); } ride[i] = h; }
  const X = new Float32Array(m * 3), A = new Float32Array(m), M = new Float32Array(m * 3), W = new Float32Array(m);
  for (let i = 0; i < n; i++) if (c[i] >= 0) { const k = c[i], w = area[i] + 1e-7; W[k] += w; A[k] += area[i]; for (let q = 0; q < 3; q++) { X[k * 3 + q] += P[i * 3 + q] * w; M[k * 3 + q] += N[i * 3 + q]; } }
  for (let k = 0; k < m; k++) { for (let q = 0; q < 3; q++) X[k * 3 + q] /= W[k]; const l = Math.hypot(M[k * 3], M[k * 3 + 1], M[k * 3 + 2]) || 1; for (let q = 0; q < 3; q++) M[k * 3 + q] /= l; }
  const bi = new Uint16Array(n * 4), bw = new Float32Array(n * 4), R2 = SIZE * 2.1;
  for (let i = 0; i < n; i++) { const h = ride[i] >= 0 ? ride[i] : i, k = c[h], cand = [k, ...links[k]].map(j => { const d = Math.hypot(P[h * 3] - X[j * 3], P[h * 3 + 1] - X[j * 3 + 1], P[h * 3 + 2] - X[j * 3 + 2]); return [j, Math.max(j === k ? .02 : 0, 1 - d / R2) ** 2]; }).sort((a, b) => b[1] - a[1]).slice(0, 4), s = cand.reduce((a, b) => a + b[1], 0); cand.forEach((q, e) => { bi[i * 4 + e] = q[0]; bw[i * 4 + e] = q[1] / s; }); }
  return { SIZE, of, X, A, M, links, m, bi, bw, arm: seeds.map(i => onArm[i]) };
}

/* ---------- one living garment ---------- */
const tmp = new THREE.Matrix4(), inv = new THREE.Matrix4(), w3 = [0, 0, 0], noop = () => {};
export class Live {
  // group: what buildGarment returned. B: the body it is on, or null when it hangs from a hanger
  constructor(group, id, B) {
    const it = this.it = part(byId[id]), meshes = group.children.filter(o => o.isMesh); this.group = group; this.B = B; const Q = patches(meshes); if (!Q) { this.dead = true; return; }
    const n = this.n = Q.m; this.r = Q.X; this.x = Q.X.slice(); this.p = Q.X.slice(); this.v = new Float32Array(n * 3); this.nrm = Q.M; this.sleeve = Q.arm; this.goal = Q.X.slice(); this.q = new Float32Array(n * 4); for (let i = 0; i < n; i++) this.q[i * 4 + 3] = 1;
    const mass = WEIGHT[it.f] || .2; this.fly = AIR * .5 / mass; // how strongly the air moves this cloth
    let top = -9, low = 9; for (let i = 0; i < n; i++) { top = Math.max(top, this.r[i * 3 + 1]); low = Math.min(low, this.r[i * 3 + 1]); } this.top = top; this.low = low;
    this.k = new Float32Array(n); this.gap = new Float32Array(n); this.dir = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = this.r[i * 3], y = this.r[i * 3 + 1], z = this.r[i * 3 + 2], L = Math.max(.05, top - y); let k = G / L;
      if (B) { const o = touch(B, x, y, z); this.gap[i] = clamp(o[0], .001, .5); this.dir.set([o[1], o[2], o[3]], i * 3); k += 1500 * smooth(.032, .007, o[0]) + 900 * smooth(.09, .03, L) + (it.slot === 'outer' || it.slot === 'top' || it.slot === 'dress' && y > B.Y(.6) ? 60 * smooth(B.Y(.6), B.Y(.76), y) : 0); if (this.gap[i] < .012) k += 700; } else k += 2600 * smooth(.1, .03, L); this.k[i] = k; }
    const E = [], S = [], F = [], seen = new Set(), put = (i, j, s) => { const a = Math.min(i, j) * 65536 + Math.max(i, j); if (i === j || seen.has(a)) return; seen.add(a); E.push(i, j); S.push(Math.hypot(this.r[i * 3] - this.r[j * 3], this.r[i * 3 + 1] - this.r[j * 3 + 1], this.r[i * 3 + 2] - this.r[j * 3 + 2])); F.push(s); };
    for (let i = 0; i < n; i++) for (const j of Q.links[i]) put(i, j, 1); const bend = BEND[it.f] || .03; for (let i = 0; i < n; i++) for (const j of Q.links[i]) for (const l of Q.links[j]) if (l > i) put(i, l, bend);
    this.E = new Uint16Array(E); this.len = new Float32Array(S); this.f = new Float32Array(F); this.near = Q.links.map(s => [...s]); this.bend = bend;
    // hand the bending to the graphics chip
    const w = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4), arr = this.bones = new Float32Array(w * w * 4), tex = this.tex = new THREE.DataTexture(arr, w, w, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    const sk = { boneMatrices: arr, boneTexture: tex, bones: [], boneInverses: [], update: noop, computeBoneTexture: noop, pose: noop, dispose: noop, frame: -1 };
    this.drawn = meshes.map((o, k) => { const g = o.geometry, c = g.attributes.position.count, si = new Uint16Array(c * 4), sw = new Float32Array(c * 4); for (let i = 0; i < c; i++) { const a = Q.of[k][i]; for (let e = 0; e < 4; e++) { si[i * 4 + e] = Q.bi[a * 4 + e]; sw[i * 4 + e] = Q.bw[a * 4 + e]; } } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const s = new THREE.SkinnedMesh(g, own(o.material)); s.skeleton = sk; s.bindMode = 'detached'; s.frustumCulled = false; s.castShadow = o.castShadow; s.receiveShadow = o.receiveShadow; s.layers.mask = o.layers.mask; s.renderOrder = o.renderOrder; s.raycast = THREE.Mesh.prototype.raycast; s.getVertexPosition = THREE.Mesh.prototype.getVertexPosition; group.remove(o); group.add(s); return s; });
    this.M = new THREE.Matrix4(); this.first = true; this.t = 0; this.clear = it.slot === 'bottom' ? .7 : it.slot === 'outer' ? .68 : .72; this.pose();
  }
  // where every patch should be when the garment is this far off the body (0 worn, 1 off)
  path(t, off) {
    if (this.you) return this.yours(t); const { r, goal: g, B, n, it } = this; if (t <= 0) { g.set(r); return; } const s = it.slot, H = B.H, top = this.top, low = this.low, tall = top - low;
    for (let i = 0; i < n; i++) { let x = r[i * 3], y = r[i * 3 + 1], z = r[i * 3 + 2]; const sg = x < 0 ? -1 : 1, X = Math.abs(x), wob = Math.sin(y * 70 + x * 9);
      if (s === 'bottom') { // down over the hips and legs, then out from under the feet
        const a = smooth(0, .72, t), b = smooth(.74, 1, t), c = lerp(lerp(1, .13, a), .95, b), y2 = lerp(low, .035, a) + (y - low) * c + b * .42; const legs = it.cut !== 'pleat' && it.cut !== 'mini'; if (legs && y < B.hipY) x = sg * (B.lx(Math.max(0, y2)) + (X - B.lx(y))); else x *= lerp(1, .92, a); z = z + (legs ? B.lz(Math.max(0, y2)) - B.lz(y) : 0) + b * .42; const w = wob * Math.max(0, 1 - c) * .022; x += sg * w; z += w * (z < 0 ? -1 : 1); y = y2; }
      else if (s === 'outer') { // off the shoulders, then down the arms behind the back
        const a = smooth(0, .3, t), b = smooth(.12, 1, t), y2 = y - b * .62 * H / 1.72, sleeve = smooth(B.sw - .05, B.sw + .02, X) * smooth(B.Y(.46), B.Y(.5), y); const ym = clamp(y2, B.Y(.41), B.Y(.8)), up = clamp(y, B.Y(.41), B.Y(.8)); const xs = sg * (B.ax(ym) + (X - B.ax(up)) * lerp(1, .8, b)), zs = z - B.az(up) + B.az(ym) - .1 * smooth(.7, 1, t); const back = a * .05 + b * .16; x = lerp(x * (1 + .16 * a * smooth(B.Y(.6), B.Y(.8), y)), xs, sleeve); z = lerp(z - back * (z > 0 ? 1.25 : 1), zs, sleeve); y = y2 - .03 * a * smooth(B.Y(.7), B.Y(.8), y) + .3 * smooth(.76, 1, t); x += .62 * smooth(.72, .92, t); z += .5 * smooth(.8, 1, t); }
      else { // up over the head, gathered in the hands
        const c = 1 - Math.min(.74, .3 + tall * .32) * smooth(0, .4, t) * smooth(1, .8, t), t1 = smooth(0, .74, t), t2 = smooth(.72, 1, t), lift = t1 * Math.max(.12, H * 1.03 - top + tall * c) - t2 * .5, y2 = top + lift - (top - y) * c; const sleeve = smooth(B.sw - .035, B.sw + .03, X) * smooth(B.Y(.45), B.Y(.5), y) * (y > B.Y(.47) ? 1 : 0) * (this.wideArm(i) ? 1 : 0);
        const pass = smooth(B.Y(.8), B.Y(.89), y2), wide = lerp(1, clamp(.2 / Math.max(.12, this.half), .5, 1), pass); const ym = clamp(y2, B.Y(.41), B.Y(.8)), xs = sg * lerp(B.ax(ym) + (X - B.ax(clamp(y, B.Y(.41), B.Y(.8)))), .13 + (X - B.ax(clamp(y, B.Y(.41), B.Y(.8)))) * .7, pass); const wv = wob * (1 - c) * .03; x = lerp(x * wide, xs, sleeve) + sg * wv; z = z * lerp(1, .95, pass) + wv * (z < 0 ? -1 : 1) + pass * .012 + t2 * .62; y = y2; }
      g[i * 3] = x; g[i * 3 + 1] = y; g[i * 3 + 2] = z; }
    if (off) { const q = smooth(.72, 1, t); for (let i = 0; i < n; i++) { g[i * 3] += off.x * q; g[i * 3 + 1] += off.y * q; g[i * 3 + 2] += off.z * q; } }
  }
  // a person dressing: the cloth goes where their hands take it, and the sleeves and legs slide along the limbs inside them
  begin(way) { const { x, p, v, n, sleeve, r, it } = this; this.you = act[it.slot === 'dress' ? 'top' : it.slot](this.B, this); if (way < 0) for (let i = 0; i < n; i++) if (sleeve[i]) carry(x, i * 3, 1, r[i * 3 + 1], r[i * 3]); p.set(x); v.fill(0); this.pose(); }
  finish() { this.you = null; this.x.set(this.r); this.p.set(this.r); this.v.fill(0); this.t = 0; this.pose(); }
  yours(t) {
    this.calm = 0;
    const { r, goal: g, B, n, it, sleeve, top, low } = this, Y = this.you.at(t), s = it.slot, held = this.calm = Y.held || 0, out = B.ax(B.Y(.41)), oz = B.az(B.Y(.41)), slope = (B.ax(B.Y(.41)) - B.ax(B.Y(.47))) / (B.H * .06);
    const ax = y => y > B.Y(.41) ? B.ax(Math.min(y, B.Y(.8))) : out + (B.Y(.41) - y) * slope * .3, az = y => y > B.Y(.41) ? B.az(Math.min(y, B.Y(.8))) : oz, wide = y => lerp(lerp(B.rx(clamp(y, B.hipY, B.Y(.77))) + .03, .175, smooth(B.Y(.765), B.Y(.83), y)), .15, smooth(B.Y(.98), B.Y(1.04), y)), deep = y => lerp(B.rz(clamp(y, B.hipY, B.Y(.77))) + .035, .15, smooth(B.Y(.765), B.Y(.85), y));
    const hold = (j, x, y, z) => { const q = Y.held; g[j] = lerp(g[j], x * lerp(.62, .92, Y.grow), q); g[j + 1] = lerp(g[j + 1], (y - B.Y(.8)) * Y.grow + Y.hold.y, q); g[j + 2] = lerp(g[j + 2], z * .45 + Y.hold.z, q); }; // held up in front by the shoulders
    for (let i = 0; i < n; i++) { const j = i * 3; let x = r[j], y = r[j + 1], z = r[j + 2]; const sg = x < 0 ? -1 : 1, X = Math.abs(x), wob = Math.sin(y * 62 + x * 11);
      if (sleeve[i]) { const y2 = y - Y.slide; g[j] = sg * (ax(y2) + X - ax(y)); g[j + 1] = y2; g[j + 2] = az(y2) + z - az(y); carry(g, j, 1, y2, x); g[j] += Y.sx || 0; g[j + 1] += Y.dy; g[j + 2] += Y.dz; if (Y.held) hold(j, x, y, z); continue; }
      const cy = clamp(y, B.hipY, B.Y(.8)), th = Math.atan2(x / B.rx(cy), (z - B.cz(cy)) / B.rz(cy));
      if (s === 'outer') { // opens at the front, slips off the shoulders and slides down behind the back
        const a = Math.abs(th), f = Y.open, th2 = sg * (f + a * (1 - f / Math.PI)), y2 = y - Y.slide * .92, yb = clamp(y2, B.hipY, B.Y(.78)), k = smooth(0, .25, f), q = Math.max(1, Math.hypot(x / (B.rx(cy) + .02), (z - B.cz(cy)) / (B.rz(cy) + .02))); x = lerp(x, Math.sin(th2) * (B.rx(yb) * q + .045), k); z = lerp(z, B.cz(yb) + Math.cos(th2) * (B.rz(yb) * q + .045) - Y.back, k); x += Y.sx; y = y2 + Y.dy; z += Y.dz; }
      else if (s === 'bottom') { // the waistband goes down and the legs gather round the ankles
        const w = Y.h, b = Math.max(low + .01, w - Y.pack), y2 = y <= b ? y : b + (w - b) * (y - b) / (top - b), k = smooth(0, .04, y - y2), split = it.cut !== 'pleat' && it.cut !== 'mini' && y < B.hipY - .02, lx = B.lx(Math.max(0, y2)), lr = B.lr(Math.max(0, y2)) + .028; let X2, Z2;
        if (split) { const dx = X - B.lx(y), dz = z - B.lz(y), l = Math.hypot(dx, dz) || 1e-4, R = Math.max(lr, l * .8) + wob * .008 * k; X2 = Math.max(.004, lx + dx / l * R); Z2 = B.lz(Math.max(0, y2)) + dz / l * R; } else if (y2 > B.hipY - .03) { X2 = X * 1.05; Z2 = z * 1.05; } else { X2 = Math.abs(Math.sin(th)) * (lx + lr); Z2 = B.lz(Math.max(0, y2)) + Math.cos(th) * (lr + .015); }
        const f = Y.free[sg > 0 ? 0 : 1]; g[j] = sg * lerp(X, X2, k); g[j + 1] = y2; g[j + 2] = lerp(z, Z2, k); const hx = g[j], hy = g[j + 1], hz = g[j + 2]; carry(g, j, 0, y2, x); const pile = Math.max(.012, hy - .02); g[j] = lerp(g[j], hx, f) + Y.sx; g[j + 1] = lerp(g[j + 1], pile, f) + Y.dy; g[j + 2] = lerp(g[j + 2], hz + .27 * f, f) + Y.dz; continue; }
      else { // the hem is lifted, the cloth gathers above it, and all of it goes over the head
        const h = Y.h, b = Math.min(h + Y.pack, Math.max(top, h + Y.pack)), e = Math.min(b, top), y2 = y >= b ? y : h + (b - h) * (y - low) / (e - low), k = smooth(0, .05, y2 - y); x = lerp(x, Math.sin(th) * (wide(y2) + wob * .012), k); z = lerp(z, B.cz(clamp(y2, B.hipY, B.Y(.9))) + Math.cos(th) * (deep(y2) + wob * .012), k); x *= Y.narrow; y = y2 + Y.dy; z += Y.dz; }
      g[j] = x; g[j + 1] = y; g[j + 2] = z; if (Y.held) hold(j, x = r[j], y = r[j + 1], z = r[j + 2]); }
    // the hands are in the way: under them the cloth gives, so that fingers lie on it and never come through
    const H = this.you.body(t), q = smooth(.08, .16, t); if (s !== 'bottom' && q > 0) for (const h of [H.left, H.right]) if (h.z > 0 && h.y < B.Y(.84)) for (let i = 0; i < n; i++) { const j = i * 3, y = g[j + 1] - h.y, d = Math.hypot(g[j] - h.x, y > 0 ? y * .7 : y) / .13; if (d < 1 && g[j + 2] > h.z - .16) { const z = h.z - .055 + d * d * .055; if (g[j + 2] > z) g[j + 2] = lerp(g[j + 2], z, q * (1 - smooth(B.Y(.76), B.Y(.84), h.y)) * (1 - .6 * held)); } }
  }
  wideArm(i) { if (this.arm === undefined) { let a = 0, h = 0; for (let j = 0; j < this.n; j++) { const X = Math.abs(this.r[j * 3]), y = this.r[j * 3 + 1]; if (y > this.B.Y(.66) && X > this.B.sw + .01) a++; if (y > this.B.Y(.66)) h = Math.max(h, Math.min(X, this.B.sw)); } this.arm = a > 3 && this.it.slot !== 'bottom'; this.half = h || .2; } if (!this.arm) return false; const y = this.r[i * 3 + 1], X = Math.abs(this.r[i * 3]), B = this.B; return Math.hypot(X - B.ax(y), this.r[i * 3 + 2] - B.az(y)) < B.ar(y) + .075 && X > B.rx(clamp(y, B.Y(.45), B.Y(.8))) - .005; }
  step(dt) {
    if (this.dead) return; const { n, x, p, v, r, goal: g, k, E, len, f, B, q, nrm } = this, t = this.t, moving = t > 0; this.group.updateWorldMatrix(true, false); const W = this.group.matrixWorld;
    if (this.first) { this.M.copy(W); this.first = false; } else { let same = true; for (let i = 0; i < 16; i++) if (Math.abs(W.elements[i] - this.M.elements[i]) > 1e-6) { same = false; break; }
      if (!same) { // the cloth stays where it was in the room while its support moves
        const a = W.elements, b = this.M.elements, far = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]); if (far < .3) { tmp.copy(W).invert().multiply(this.M); const m = tmp.elements; if (!B) { const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], q = .5; for (let e = 0; e < 16; e++) m[e] = I[e] + (m[e] - I[e]) * q; } for (let i = 0; i < n; i++) { const j = i * 3, X = x[j], Y = x[j + 1], Z = x[j + 2], A = v[j], C = v[j + 1], D = v[j + 2]; x[j] = m[0] * X + m[4] * Y + m[8] * Z + m[12]; x[j + 1] = m[1] * X + m[5] * Y + m[9] * Z + m[13]; x[j + 2] = m[2] * X + m[6] * Y + m[10] * Z + m[14]; v[j] = m[0] * A + m[4] * C + m[8] * D; v[j + 1] = m[1] * A + m[5] * C + m[9] * D; v[j + 2] = m[2] * A + m[6] * C + m[10] * D; } } this.M.copy(W); } }
    inv.copy(W).invert(); const m = W.elements, o = inv.elements, h = dt / SUB, damp = Math.exp(-h * (moving ? 7 : B ? 1.6 : 2.6)), loose = moving ? this.you ? 2600 : t > this.clear ? 1500 : 420 : 0, fly = this.fly;
    // wind on each patch: drag along the flow, lift across it
    const a = this.a ||= new Float32Array(n * 3), pp = this.wv ||= new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const j = i * 3, X = x[j], Y = x[j + 1], Z = x[j + 2]; wind(m[0] * X + m[4] * Y + m[8] * Z + m[12], m[1] * X + m[5] * Y + m[9] * Z + m[13], m[2] * X + m[6] * Y + m[10] * Z + m[14], w3); pp[j] = o[0] * w3[0] + o[4] * w3[1] + o[8] * w3[2]; pp[j + 1] = o[1] * w3[0] + o[5] * w3[1] + o[9] * w3[2]; pp[j + 2] = o[2] * w3[0] + o[6] * w3[1] + o[10] * w3[2]; }
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < n; i++) { const j = i * 3, I = i * 4, qx = q[I], qy = q[I + 1], qz = q[I + 2], qw = q[I + 3], ax = nrm[j], ay = nrm[j + 1], az = nrm[j + 2], tx = 2 * (qy * az - qz * ay), ty = 2 * (qz * ax - qx * az), tz = 2 * (qx * ay - qy * ax), nx = ax + qw * tx + qy * tz - qz * ty, ny = ay + qw * ty + qz * tx - qx * tz, nz = az + qw * tz + qx * ty - qy * tx;
        const ux = pp[j] - v[j], uy = pp[j + 1] - v[j + 1], uz = pp[j + 2] - v[j + 2], sp = Math.hypot(ux, uy, uz), vn = ux * nx + uy * ny + uz * nz, F = Math.min(fly * sp, .6 / h), dr = F * .06, lf = F * 1.25 * vn; // skin friction, and pressure on the face
        v[j] = (v[j] + (ux * dr + nx * lf) * h) * damp; v[j + 1] = (v[j + 1] + (uy * dr + ny * lf) * h) * damp; v[j + 2] = (v[j + 2] + (uz * dr + nz * lf) * h) * damp; p[j] = x[j]; p[j + 1] = x[j + 1]; p[j + 2] = x[j + 2]; x[j] += v[j] * h; x[j + 1] += v[j + 1] * h; x[j + 2] += v[j + 2] * h;
        const kk = (moving ? loose : k[i]) * h * h, c = kk / (1 + kk); x[j] += (g[j] - x[j]) * c; x[j + 1] += (g[j + 1] - x[j + 1]) * c; x[j + 2] += (g[j + 2] - x[j + 2]) * c; }
      for (let e = 0, l = len.length; e < l; e++) { const i = E[e * 2] * 3, j = E[e * 2 + 1] * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, u = f[e] === 1 ? (d > len[e] ? .42 : moving ? .06 : .2) : f[e], c = (d - len[e]) / d * u * .5; x[i] += dx * c; x[i + 1] += dy * c; x[i + 2] += dz * c; x[j] -= dx * c; x[j + 1] -= dy * c; x[j + 2] -= dz * c; }
      if (B) { const dir = this.dir, gap = this.gap; for (let i = 0; i < n; i++) { const j = i * 3; if (moving) { if (this.you ? this.sleeve[i] || t > this.you.clear : t > this.clear) continue; const c = touch(B, x[j], x[j + 1], x[j + 2], !!this.you), need = lerp(Math.min(gap[i], .012), .026, Math.min(1, t * 7)); if (c[0] < need) { const d = Math.min(need - c[0], .03); x[j] += c[1] * d; x[j + 1] += c[2] * d; x[j + 2] += c[3] * d; } } else { const d = (x[j] - r[j]) * dir[j] + (x[j + 1] - r[j + 1]) * dir[j + 1] + (x[j + 2] - r[j + 2]) * dir[j + 2], lim = -gap[i] * .75; if (d < lim) { const c = lim - d; x[j] += dir[j] * c; x[j + 1] += dir[j + 1] * c; x[j + 2] += dir[j + 2] * c; } } } }
      if (!moving) { const top = this.top; for (let i = 0; i < n; i++) { const j = i * 3, dx = x[j] - r[j], dy = x[j + 1] - r[j + 1], dz = x[j + 2] - r[j + 2], d = Math.hypot(dx, dy, dz), lim = (B ? { top: .06, bottom: .07, outer: .14 }[this.it.slot] || .3 : .42) * (top - r[j + 1]) + .004; if (d > lim) { const c = lim / d; x[j] = r[j] + dx * c; x[j + 1] = r[j + 1] + dy * c; x[j + 2] = r[j + 2] + dz * c; } } } // no cloth swings further than it is long
      const ih = 1 / h; for (let j = 0; j < n * 3; j++) { const u = (x[j] - p[j]) * ih; v[j] = u > 6 ? 6 : u < -6 ? -6 : u; }
    }
    if (this.you && this.calm > 0) for (let j = 0, c = .8 * this.calm; j < n * 3; j++) { x[j] += (g[j] - x[j]) * c; v[j] *= 1 - c; } // firmly in both hands
    this.pose();
  }
  pose() { // find how each patch has turned, then write one matrix for it
    const { n, x, r, q, near, bones: b } = this, still = !(this.t > 0); let live = 0;
    for (let i = 0; i < n; i++) { const j = i * 3, I = i * 4, N = near[i]; let a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0, a6 = 0, a7 = 0, a8 = 0;
      for (let e = 0; e < N.length; e++) { const l = N[e] * 3, X = x[l] - x[j], Y = x[l + 1] - x[j + 1], Z = x[l + 2] - x[j + 2], u = r[l] - r[j], v = r[l + 1] - r[j + 1], w = r[l + 2] - r[j + 2]; a0 += X * u; a1 += Y * u; a2 += Z * u; a3 += X * v; a4 += Y * v; a5 += Z * v; a6 += X * w; a7 += Y * w; a8 += Z * w; }
      if (still && q[I + 3] < .8 && Math.hypot(x[j] - r[j], x[j + 1] - r[j + 1], x[j + 2] - r[j + 2]) < .03) { q[I] = q[I + 1] = q[I + 2] = 0; q[I + 3] = 1; }
      let qx = q[I], qy = q[I + 1], qz = q[I + 2], qw = q[I + 3]; if (this.you && this.calm > 0) { const k = .85 * this.calm, s = qw < 0 ? -1 : 1; qx *= 1 - k; qy *= 1 - k; qz *= 1 - k; qw = qw * (1 - k) + s * k; const l = 1 / Math.hypot(qx, qy, qz, qw); qx *= l; qy *= l; qz *= l; qw *= l; } let m0, m1, m2, m3, m4, m5, m6, m7, m8;
      const mat = () => { m0 = 1 - 2 * (qy * qy + qz * qz); m1 = 2 * (qx * qy + qw * qz); m2 = 2 * (qx * qz - qw * qy); m3 = 2 * (qx * qy - qw * qz); m4 = 1 - 2 * (qx * qx + qz * qz); m5 = 2 * (qy * qz + qw * qx); m6 = 2 * (qx * qz + qw * qy); m7 = 2 * (qy * qz - qw * qx); m8 = 1 - 2 * (qx * qx + qy * qy); };
      mat(); for (let s = 0, S = this.you ? 12 : 3; s < S; s++) { const ox = m1 * a2 - m2 * a1 + m4 * a5 - m5 * a4 + m7 * a8 - m8 * a7, oy = m2 * a0 - m0 * a2 + m5 * a3 - m3 * a5 + m8 * a6 - m6 * a8, oz = m0 * a1 - m1 * a0 + m3 * a4 - m4 * a3 + m6 * a7 - m7 * a6, d = 1 / (Math.abs(m0 * a0 + m1 * a1 + m2 * a2 + m3 * a3 + m4 * a4 + m5 * a5 + m6 * a6 + m7 * a7 + m8 * a8) + 1e-6), X = ox * d, Y = oy * d, Z = oz * d, w = Math.hypot(X, Y, Z); if (w < 1e-5) break; const sn = Math.sin(w / 2) / w, c = Math.cos(w / 2), px = X * sn, py = Y * sn, pz = Z * sn, nx = c * qx + px * qw + py * qz - pz * qy, ny = c * qy + py * qw + pz * qx - px * qz, nz = c * qz + pz * qw + px * qy - py * qx, nw = c * qw - px * qx - py * qy - pz * qz, L = 1 / Math.hypot(nx, ny, nz, nw); qx = nx * L; qy = ny * L; qz = nz * L; qw = nw * L; mat(); }
      q[I] = qx; q[I + 1] = qy; q[I + 2] = qz; q[I + 3] = qw; const o = i * 16, X = r[j], Y = r[j + 1], Z = r[j + 2]; b[o] = m0; b[o + 1] = m1; b[o + 2] = m2; b[o + 4] = m3; b[o + 5] = m4; b[o + 6] = m5; b[o + 8] = m6; b[o + 9] = m7; b[o + 10] = m8; b[o + 12] = x[j] - m0 * X - m3 * Y - m6 * Z; b[o + 13] = x[j + 1] - m1 * X - m4 * Y - m7 * Z; b[o + 14] = x[j + 2] - m2 * X - m5 * Y - m8 * Z; b[o + 15] = 1; live = Math.max(live, Math.abs(x[j] - r[j]) + Math.abs(x[j + 2] - r[j + 2])); }
    this.stir = live; this.tex.needsUpdate = true;
  }
  jump() { this.x.set(this.goal); this.p.set(this.goal); this.v.fill(0); this.first = true; this.pose(); }
  dispose() { this.tex.dispose(); }
}

/* ---------- putting on and pulling off ---------- */
// What a person does with their hands (left is +x), back and feet from 0 (worn) to 1 (off), and what that does to the cloth.
const at3 = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a.clone().lerp(b, k);
const act = {
  top(B, L) { const low = L.low, Y = B.Y, H = B.H, arms = L.sleeve.some(q => q), pack = clamp((L.top - low) * .22, .1, .2), high = Y(1.0) + .015; return { time: L.it.slot === 'dress' ? 2.5 : 2.1, clear: .6,
    at(t) { const h = lerp(low, high, smooth(.14, .62, t) * .35 + clamp((t - .14) / .48) * .65), over = smooth(.62, .92, t), lift = Math.max(0, h + pack - L.top); // once the gathered part reaches the neck, everything rises
      const slide = arms ? Math.max(lift, 0) + smooth(.58, .93, t) * H * .36 : 0; return { h, pack, slide, narrow: lerp(1, .8, over), dy: -H * .26 * over, dz: .3 * over, held: smooth(.655, .73, t), grow: lerp(.22, 1, smooth(.7, .93, t)), hold: { y: lerp(high + pack, Y(.76), smooth(.66, .92, t)), z: lerp(.16, .42, smooth(.62, .85, t)) } }; },
    body(t) { const q = this.at(t), y = Math.max(q.h, Y(.5)) + .05, w = lerp(B.rx(clamp(y, B.hipY, Y(.77))) * .8, .14, smooth(Y(.7), Y(.95), y)), z = B.cz(clamp(y, B.hipY, Y(.8))) + .17, hand = mix(at3(w, y + q.dy, z + q.dz), at3(.17, q.hold.y, q.hold.z), q.held), side = at3(B.ax(Y(.47)) + .02, Y(.49), .06), k = smooth(0, .13, t), m = p => at3(-p.x, p.y, p.z), p = mix(side, hand, k); return { left: p, right: m(p), bend: .16 * smooth(.1, .3, t) * smooth(.62, .4, t), legs: [0, 0] }; } }; },
  outer(B, L) { const Y = B.Y, H = B.H; return { time: 1.9, clear: .8,
    at(t) { const end = smooth(.86, 1, t); return { open: 1.95 * smooth(.08, .42, t), slide: H * .37 * smooth(.34, .95, t), back: .06 * smooth(.3, .6, t), sx: -.06 * end, dy: 0, dz: 0 }; },
    body(t) { const side = at3(B.ax(Y(.47)) + .02, Y(.49), .06), lapel = at3(.12, Y(.72), .2), wide = at3(B.sw + .16, Y(.6), .16), behind = at3(.2, Y(.49), -.26), p = mix(mix(mix(side, lapel, smooth(0, .1, t)), wide, smooth(.12, .3, t)), behind, smooth(.3, .5, t)); const q = mix(p, side, smooth(.9, 1, t)); return { left: q, right: at3(-q.x, q.y, q.z), bend: .1 * smooth(.2, .45, t) * smooth(1, .8, t), legs: [0, 0] }; } }; },
  bottom(B, L) { const Y = B.Y, tall = L.top - L.low; return { time: 2.5, clear: .56,
    at(t) { const end = smooth(.9, 1, t); return { h: lerp(L.top, .17, smooth(.12, .56, t)), pack: clamp(tall * .2, .1, .17), free: [smooth(.6, .7, t), smooth(.76, .86, t)], sx: -.12 * end, dy: .4 * end, dz: 0 }; },
    body(t) { const w = Math.max(this.at(t).h, .3) - .03, side = at3(B.ax(Y(.47)) + .02, Y(.49), .06), hand = at3((w > B.hipY ? B.rx(w) : lerp(B.lx(w) + B.lr(w), B.rx(B.hipY), smooth(Y(.42), B.hipY, w))) + .035, w, .07), k = smooth(0, .12, t) * smooth(.74, .58, t), p = mix(side, hand, k), up = (a, b) => smooth(a, a + .075, t) * smooth(b, b - .075, t); return { left: p, right: at3(-p.x, p.y, p.z), bend: 1.0 * smooth(.12, .42, t) * smooth(.78, .56, t), legs: [up(.58, .74), up(.74, .9)] }; } }; },
};
export const RIGID = { shoes: 1, socks: 1, hat: 1, bag: 1, glasses: 1, neck: 1, ears: 1, belt: 1, wrist: 1 };
export class Dressing {
  // m: who. g: the worn garment. way: 1 putting on, -1 pulling off. hand(): where the hand is, in the room
  constructor(m, g, id, way, { wait = 0, hand, done, you, still, from = 1 } = {}) {
    const it = part(byId[id]); Object.assign(this, { m, g, id, way, wait, hand, done, you, still, slot: it.slot }); this.rigid = !!RIGID[it.slot]; this.t = way > 0 ? from : 0; this.time = it.slot === 'dress' ? 1.75 : it.slot === 'bottom' ? 1.6 : this.rigid ? .7 : 1.35; this.off = new THREE.Vector3(); this.B = m.B;
    if (!this.rigid) { this.live = g.userData.live ||= new Live(g, id, m.B); if (this.live.dead) this.rigid = true; else if (still) {} else { const L = this.live, m_ = this.m; for (const o of L.drawn) { o.userData.was = o.material; const base = you && plainOf.get(o.material) || o.material, m = o.material = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = it.slot === 'bottom' && this.B.man && m_.wear.top ? 0 : you && it.slot !== 'bottom' ? -7000 : -3000; o.userData.free = !!you; } /* what is moving lies on top of what stays */ if (you) { L.begin(way); this.time = L.you.time; } if (wait > 0 && way > 0) g.visible = false; this.live.t = Math.max(.001, this.t); if (way > 0) { this.aim(); this.live.path(this.t, this.off); this.live.jump(); } } } if (this.rigid) { this.place(); if (wait > 0 && way > 0) g.visible = false; }
  }
  aim() { const h = this.hand && this.hand(); if (!h) { this.off.set(0, 0, 0); return; } const p = this.g.parent ? this.g.parent.worldToLocal(h.clone()) : h.clone(), H = this.m.B.H, at = this.slot === 'bottom' ? new THREE.Vector3(0, 1.0, .42) : this.slot === 'outer' ? new THREE.Vector3(.62, H * .75, .3) : new THREE.Vector3(0, H * 1.0, .62); this.off.copy(p.sub(at)).clampLength(0, .9); this.off.multiplyScalar(.75); }
  place() { const t = smooth(0, 1, this.t), g = this.g; if (this.slot === 'shoes') { g.position.set(0, -.06 * smooth(.15, .5, this.t), .34 * smooth(.35, 1, this.t)); } else if (this.slot === 'hat') { g.position.set(0, .34 * t, .1 * t); } else if (this.slot === 'glasses') g.position.set(0, .02 * Math.sin(t * Math.PI), .3 * t); else if (this.slot === 'neck' || this.slot === 'belt' || this.slot === 'ears') g.position.set(0, .03 * Math.sin(t * Math.PI), .32 * t); else g.position.set(.22 * t, .1 * Math.sin(t * Math.PI), .16 * t); }
  // what the body does just now
  get act() { return this.you && !this.rigid && !this.still && this.wait <= 0 && this.live.you ? this.live.you.body(this.t) : null; }
  end() { if (this.live && this.live.drawn && !this.still) { for (const o of this.live.drawn) if (o.userData.was) { o.material.dispose(); o.material = o.userData.was; delete o.userData.was; delete o.userData.free; } if (this.live.you) this.live.finish(); } }
  get hop() { const t = this.t; if (this.you && !this.rigid) return 0; return this.slot === 'bottom' ? .13 * smooth(.6, .74, t) * smooth(1, .9, t) : this.slot === 'shoes' ? .13 * smooth(0, .25, t) * smooth(1, .8, t) : 0; } // the figure is lifted for a moment so things pass under its feet
  step(dt) { // true once finished
    if (this.still) return this.still(); if (this.wait > 0) { this.wait -= dt; if (this.way < 0) { if (!this.rigid) { this.live.path(this.t, this.off); this.live.step(dt); } return false; } if (this.wait <= 0) { this.g.visible = true; if (this.live && !this.rigid) { this.live.path(this.t, this.off); this.live.jump(); } } return false; } let speed = 1; if (this.hand && this.way < 0) { const h = this.hand(); if (h) { if (this.last) speed += Math.min(2.2, h.distanceTo(this.last) / dt * 1.1); this.last = h.clone(); } } // pull faster and it comes off faster
    this.t = clamp(this.t - this.way * dt / this.time * speed); if (this.rigid) this.place(); else { this.aim(); this.live.t = this.t; this.live.path(this.t, this.off); this.live.step(dt); } return this.way > 0 ? this.t <= 0 : this.t >= 1;
  }
}
