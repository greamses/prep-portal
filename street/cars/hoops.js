// Basketball as numbers: the court, how the ball flies, bounces, rolls round the rim and comes off the glass, and how to throw it so that it drops in.
// Nothing here draws. Court metres: x across (+x is the left hand of somebody who looks at the far basket), z along, y up; the far basket is hoop 0.
import * as THREE from 'three';
export const HOOP = { x: 112, z: -20, w: 23, d: 45, gate: 2, till: [6.6, .95] };
export const COURT = { x: -3, z: 24.5, w: 7.5, l: 14 }, BR = .121, RIM = { y: 3.05, r: .2286, t: .0095 }, BOARD = { w: .915, y0: 2.9, y1: 3.97, d: 12.78 }, OUT = { x: 10.6, z0: 6.4, z1: 42.2 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), hyp = Math.hypot, H = 1 / 240, G = 9.81, DRAG = .0195;
// the two baskets: where the ring hangs, and which way the board looks back (f: from the middle towards the board)
export const RINGS = [1, -1].map(f => ({ f, x: 0, y: RIM.y, z: f * (BOARD.d - .151 - RIM.r), face: f * BOARD.d, post: f * (BOARD.d + 1.25) }));
export const ARC = 6.75; // behind this a basket counts two
export const fromRing = (p, R = RINGS[0]) => hyp(p.x - R.x, p.z - R.z), beyond = (p, R = RINGS[0]) => Math.abs(p.x) > 6.6 && (p.z - R.z) * R.f > -2.9 || fromRing(p, R) > ARC;
export class HBall {
  constructor() { this.p = V(0, BR, 0); this.v = V(); this.w = V(); this.q = new THREE.Quaternion(); this.said = []; this.acc = 0; this.t = 0; this.held = null; this.inside = [0, 0]; this.still = 0; }
  put(x, y, z) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.acc = 0; this.inside = [0, 0]; return this; }
  copy(b) { this.p.copy(b.p); this.v.copy(b.v); this.w.copy(b.w); this.inside = [...b.inside]; this.acc = 0; this.t = 0; this.still = 0; this.said.length = 0; return this; }
  step(dt) { if (this.held) return; this.acc = Math.min(this.acc + dt, .1); while (this.acc >= H) { this.acc -= H; this.one(); } const a = this.w.length(); if (a > .01) { Q.setFromAxisAngle(A.copy(this.w).divideScalar(a), a * dt); this.q.premultiply(Q).normalize(); } }
  // it meets something: n points at the ball, d is how deep it sank in
  meet(n, d, e, mu) { const { p, v, w } = this; p.addScaledVector(n, d); const vn = v.dot(n); if (vn >= 0) return 0; const J = -(1 + (vn > -.35 ? 0 : e)) * vn; const s = T.copy(v).addScaledVector(n, -vn).add(U.copy(n).multiplyScalar(-BR).applyAxisAngle(n, 0).cross(w).negate()); v.addScaledVector(n, J); const l = s.length(); if (l > 1e-4) { const k = Math.min(mu * J, l * .4) / l; v.addScaledVector(s, -k); w.add(U.copy(n).cross(s).multiplyScalar(k / (BR * .667))); } return -vn; }
  one() { const { p, v, w } = this, sp = v.length(); this.t += H; const y0 = p.y; v.y -= G * H; v.multiplyScalar(1 - DRAG * sp * H); v.add(T.copy(w).cross(v).multiplyScalar(.00035 * H * 60 * .25)); p.addScaledVector(v, H); w.multiplyScalar(1 - .12 * H);
    if (p.y < BR) { const k = this.meet(N.set(0, 1, 0), BR - p.y, .79, .5); if (k > .35) this.said.push(['floor', k]); if (k <= .5) { const f = Math.exp(-H * .55); v.x *= f; v.z *= f; w.x = v.z / BR; w.z = -v.x / BR; w.y *= f; this.still = sp < .06 ? this.still + H : 0; if (sp < .03) { v.set(0, 0, 0); w.set(0, 0, 0); } } }
    for (const [i, R] of RINGS.entries()) { const dx = p.x - R.x, dz = p.z - R.z, far = (p.z - R.face) * R.f; if (far < -1.2 || p.y > 4.6) { this.inside[i] = 0; continue; }
      // the glass, and the padded post behind it
      { const t = .025, cx = clamp(p.x, -BOARD.w, BOARD.w), cy = clamp(p.y, BOARD.y0, BOARD.y1), zc = R.face + R.f * t, cz = clamp(p.z, zc - t, zc + t); N.set(p.x - cx, p.y - cy, p.z - cz); const d = N.length(); if (d < BR) { if (d < 1e-5) N.set(0, 0, -R.f); else N.divideScalar(d); const k = this.meet(N, BR - d, .72, .3); if (k > .3) this.said.push(['glass', k, i]); } }
      if (p.y < 2.7) { const d = hyp(p.x, p.z - R.post), r = .17 + BR; if (d < r && d > 1e-4) { const k = this.meet(N.set(p.x / d, 0, (p.z - R.post) / d), r - d, .5, .3); if (k > .4) this.said.push(['post', k]); } }
      // the ring: the nearest point of a circle
      const h = hyp(dx, dz) || 1e-5, qx = R.x + dx / h * RIM.r, qz = R.z + dz / h * RIM.r; N.set(p.x - qx, p.y - R.y, p.z - qz); const d = N.length(), r = BR + RIM.t; if (d < r && d > 1e-5) { const k = this.meet(N.divideScalar(d), r - d, .5, .35); if (k > .25) this.said.push(['rim', k, i]); }
      // the bracket between ring and glass
      if (Math.abs(dx) < .07 && p.y > R.y - .1 && p.y < R.y + BR + .012 && (p.z - R.z) * R.f > RIM.r) { const k = this.meet(N.set(0, 1, 0), R.y + BR + .012 - p.y, .45, .4); if (k > .25) this.said.push(['rim', k, i]); }
      // through: it falls past the ring, and the net holds it back a little
      if (h < RIM.r && y0 > R.y && p.y <= R.y && v.y < 0) { this.inside[i] = 1; }
      if (this.inside[i] === 1 && p.y < R.y - .12) { this.inside[i] = 2; this.said.push(['in', i, sp]); }
      if (this.inside[i]) { if (p.y > R.y + .1) this.inside[i] = 0; else if (p.y > R.y - .45) { const lim = .2286 - .1 * clamp((R.y - p.y) / .42) - BR + .035; if (h > Math.max(.01, lim)) { const k = (h - Math.max(.01, lim)) * 60; v.x -= dx / h * k * H * 9; v.z -= dz / h * k * H * 9; } const f = Math.exp(-H * 7); v.x *= f; v.z *= f; if (v.y < -2.6) v.y *= Math.exp(-H * 5); } else this.inside[i] = 0; } }
    // the fence round the court gives a little
    for (const [k, lo, hi] of [['x', -OUT.x, OUT.x], ['z', OUT.z0 - COURT.z, OUT.z1 - COURT.z]]) for (const [b, n] of [[lo, 1], [hi, -1]]) if ((p[k] - b) * n < BR) { N.set(0, 0, 0)[k] = n; const e = this.meet(N, BR - (p[k] - b) * n, .45, .3); if (e > .5) this.said.push(['fence', e]); } }
}
const A = V(), N = V(), T = V(), U = V(), Q = new THREE.Quaternion();
// where a throw comes down to height y on its way down: a quick flight without anything in the way
const fly = (p, v, y) => { let { x, y: h, z } = p, vx = v.x, vy = v.y, vz = v.z, t = 0; const dt = 1 / 120; while (t < 4) { const s = Math.hypot(vx, vy, vz), k = 1 - DRAG * s * dt; vy -= G * dt; vx *= k; vy *= k; vz *= k; const oh = h; x += vx * dt; h += vy * dt; z += vz * dt; t += dt; if (vy < 0 && h <= y && oh > y) { const u = (oh - y) / (oh - h); return { x: x - vx * dt * (1 - u), z: z - vz * dt * (1 - u), t: t - dt * (1 - u) }; } } return { x, z, t }; };
// the throw that brings the middle of the ball from `from` to `to`, arriving from above; lift: how steep it leaves, radians
export function throwTo(from, to, lift) { const D = hyp(to.x - from.x, to.z - from.z), h = to.y - from.y, a = lift || clamp(1.02 + .05 * clamp((3 - D) / 3) * 4 + Math.max(0, Math.atan2(h, D) - .5) * .7, .9, 1.42), ux = (to.x - from.x) / (D || 1), uz = (to.z - from.z) / (D || 1), c = Math.cos(a), s = Math.sin(a), need = D * Math.tan(a) - h; let sp = Math.sqrt(G * D * D / (2 * c * c * Math.max(.05, need))); const v = V(); for (let i = 0; i < 7; i++) { v.set(ux * c * sp, s * sp, uz * c * sp); const q = fly(from, v, to.y), got = (q.x - from.x) * ux + (q.z - from.z) * uz; sp *= 1 + clamp((D - got) / Math.max(.4, D) * .55, -.2, .2); } v.set(ux * c * sp, s * sp, uz * c * sp); return { v, w: V(uz, 0, -ux).multiplyScalar(-9), t: fly(from, v, to.y).t, lift: a }; }
// a pass: to somebody's hands in a flat line
export function passTo(from, to, sp = 9) { const D = from.distanceTo(to), t = Math.max(.18, D / sp), v = to.clone().sub(from).divideScalar(t); v.y += G * t / 2; v.multiplyScalar(1 + DRAG * sp * t * .5); return { v, w: V(), t }; }
// Close in, the ball must clear the front of the ring on its way up, so it leaves steeply.
// a shot at a ring. off: how far it misses by, long (+) or short and to the side, metres at the ring
export function shotAt(from, R, off = [0, 0], lift) { const D = hyp(R.x - from.x, R.z - from.z) || 1, ux = (R.x - from.x) / D, uz = (R.z - from.z) / D; if (D < 2.3) lift = clamp(1.44 - (D - .75) * .21, 1.1, 1.44); return throwTo(from, V(R.x + ux * off[0] - uz * off[1], R.y, R.z + uz * off[0] + ux * off[1]), lift); }
// how far a throw may stray: a good moment costs nothing. late: seconds off the mark; hard: how far out; press: 0..1 a hand in the face
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * .87;
export const stray = (late, hard, press) => { const e = Math.max(0, Math.abs(late) - .045), s = .012 + .012 * clamp((hard - 6.2) / 3, 0, 2) + e * (.55 + .07 * hard) + press * .26; return [clamp(Math.sign(late || 1) * e * 1.1, -.5, .5) + gauss() * s, gauss() * s * .75]; };
// where a loose ball will be when somebody can reach it: [x, z, seconds]
const GHOST = new HBall(); export function landing(b, reach = 2.2) { GHOST.copy(b); let t = 0; for (let i = 0; i < 150; i++) { GHOST.step(1 / 60); t += 1 / 60; if (GHOST.p.y < reach && (GHOST.v.y < 0 || GHOST.p.y < 1.4) && t > .1) break; } return [GHOST.p.x, GHOST.p.z, t]; }
