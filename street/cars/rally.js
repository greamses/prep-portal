// Lawn tennis as numbers: the court, how a ball flies, spins, bounces and meets the net, how to strike it so that it lands where you want,
// where to stand for the next one, and how the score is kept. Nothing here draws. Court metres: the net lies along x at z = 0;
// the player's side is z < 0 (facing +z, right hand towards -x), the other side z > 0.
import * as THREE from 'three';
export const TENNIS = { x: 230, z: -20, w: 33, d: 53, gate: 2, till: [5.4, 1.15] };
export const COURTS = [{ x: -14, z: 31.5 }, { x: 17, z: 31.5 }]; // grass, and red clay beside it
export const HL = 11.885, HW = 4.115, DW = 5.485, SV = 6.4, BR = .033, SIDE = 9.1, BACK = 18.2, POSTX = 6.4;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, H = 1 / 240;
export const netH = x => .914 + .156 * clamp(Math.abs(x) / POSTX) ** 1.25;

/* ---------- the ball ---------- */
const DRAG = .0196, LIFT = .0356; // half rho A / m, with and without the drag number
export class TBall {
  constructor(clay) { this.p = V(0, BR, 0); this.v = V(); this.w = V(); this.t = 0; this.n = 0; this.rest = true; this.said = []; this.over = 0; this.e = clay ? .78 : .735; this.mu = clay ? .62 : .46; this.acc = 0; }
  copy(b) { this.p.copy(b.p); this.v.copy(b.v); this.w.copy(b.w); this.t = b.t; this.n = b.n; this.e = b.e; this.mu = b.mu; this.rest = b.rest; this.acc = 0; return this; }
  hit(v, w) { this.v.copy(v); this.w.copy(w); this.n = 0; this.cord = false; this.rest = false; }
  step(dt) { this.acc += dt; while (this.acc >= H) { this.acc -= H; this.one(); } }
  one(free) { if (this.rest) return; const { p, v, w } = this, s = v.length(); this.t += H;
    if (p.y > BR + .001 || v.y > .05) { const r = w.length() * BR, cl = r > .05 ? 1 / (2 + s / r) : 0, k = DRAG * (1 + .25 * cl) * s * H, m = r > .05 ? LIFT * cl * s * H / (r / BR) : 0, x = v.x, y = v.y, z = v.z; v.y -= 9.81 * H; v.x += -x * k + m * (w.y * z - w.z * y); v.y += -y * k + m * (w.z * x - w.x * z); v.z += -z * k + m * (w.x * y - w.y * x); }
    else { const h = hyp(v.x, v.z), q = h > 1e-3 ? Math.max(0, 1 - (.9 + .35 * h) * H / h) : 0; v.x *= q; v.z *= q; v.y = 0; p.y = BR; if (h < .03) { v.set(0, 0, 0); this.rest = true; } }
    const was = p.z; p.addScaledVector(v, H);
    if (p.y < BR) { p.y = BR; const d = -v.y; if (d > .45) { const J = this.mu * (1 + this.e) * d, sx = v.x + BR * w.z, sz = v.z - BR * w.x, l = hyp(sx, sz) || 1, j = Math.min(J, .355 * l), jx = -j * sx / l, jz = -j * sz / l; v.x += jx; v.z += jz; w.x -= jz / (.55 * BR); w.z += jx / (.55 * BR); v.y = d * this.e * (1 - .006 * Math.max(0, d - 6)); this.n++; this.said.push(['bounce', p.x, p.z, d]); } else v.y = 0; }
    if (was * p.z <= 0 && was !== p.z && Math.abs(p.x) < POSTX + .1) { const top = netH(p.x), y = p.y; if (y < top + BR * .9) { if (y > top - .028) { v.multiplyScalar(.42); v.y = Math.abs(v.y) + 1.1; w.multiplyScalar(.4); this.cord = true; this.said.push(['cord', p.x, y]); } else { const s_ = Math.sign(was) || -Math.sign(v.z); this.said.push(['net', p.x, y, v.z]); p.z = s_ * .05; v.z = s_ * Math.abs(v.z) * .07; v.x *= .25; v.y *= .35; w.multiplyScalar(.1); } } }
    if (!free) { if (Math.abs(p.x) > SIDE - .05) { p.x = Math.sign(p.x) * (SIDE - .05); this.said.push(['fence', hyp(v.x, v.z)]); v.x *= -.3; v.z *= .6; } if (Math.abs(p.z) > BACK - .05) { p.z = Math.sign(p.z) * (BACK - .05); this.said.push(['fence', hyp(v.x, v.z)]); v.z *= -.28; v.x *= .6; } } }
}

/* ---------- striking it ---------- */
const T = new TBall();
// one flight, tried out in the head: how far it gets along the line, and how high it is over the net
function fly(from, az, s, el, top, side) { const c = Math.cos(el); T.p.copy(from); T.v.set(Math.sin(az) * c * s, Math.sin(el) * s, Math.cos(az) * c * s); T.w.set(Math.cos(az) * top, side, -Math.sin(az) * top); T.n = 0; T.t = 0; T.rest = false; T.said.length = 0; let over = 9, z = from.z, y = from.y; for (let i = 0; i < 1400 && !T.n; i++) { z = T.p.z; y = T.p.y; const keep = T.p.z; T.one(true); if (keep * T.p.z <= 0 && over === 9) over = y - netH(T.p.x); if (T.said.length && T.said[0][0] !== 'bounce') { T.said.length = 0; if (over < 0) { return { d: -1, over, x: T.p.x, z: T.p.z, t: T.t }; } } } return { d: (T.p.x - from.x) * Math.sin(az) + (T.p.z - from.z) * Math.cos(az), off: (T.p.x - from.x) * Math.cos(az) - (T.p.z - from.z) * Math.sin(az), over, x: T.p.x, z: T.p.z, t: T.t }; }
// from there to there: as fast as asked if it still clears the net, slower if it must. el: a fixed steepness (a lob), and the speed is found
export function stroke(from, to, { speed = 24, top = 180, side = 0, clear = .22, el } = {}) { const D = hyp(to.x - from.x, to.z - from.z); let az = Math.atan2(to.x - from.x, to.z - from.z); const make = (s, e) => { const c = Math.cos(e); return { v: V(Math.sin(az) * c * s, Math.sin(e) * s, Math.cos(az) * c * s), w: V(Math.cos(az) * top, side, -Math.sin(az) * top), s, el: e }; };
  const free = (s, e) => { /* as if there were no net */ const q = fly(from, az, s, e, top, side); return q; };
  const loft = e => { let a = 4, b = 46, q; for (let i = 0; i < 13; i++) { const s = (a + b) / 2; q = free(s, e); q.d < D ? a = s : b = s; } const s = (a + b) / 2; q = free(s, e); return { ...make(s, e), ...q }; };
  if (el !== undefined) return loft(el);
  for (let s = speed; s > 9; s *= .93) { let a = -.42, b = .62, q; if (free(s, b).d < D) continue; for (let i = 0; i < 12; i++) { const e = (a + b) / 2; q = free(s, e); q.d < D ? a = e : b = e; } const e = (a + b) / 2; q = free(s, e); if (Math.abs(q.off) > .03) { az -= Math.atan2(q.off, D); q = free(s, e); } if (q.over >= clear && Math.abs(q.d - D) < 1) return { ...make(s, e), ...q }; }
  return loft(.72); }

/* ---------- where it will be ---------- */
const Q = new TBall();
export function ahead(b) { Q.copy(b); Q.said.length = 0; const L = []; let n0 = b.n; for (let i = 0; i < 1100; i++) { Q.one(); Q.said.length = 0; if (i % 3 === 0) L.push({ t: Q.t, x: Q.p.x, y: Q.p.y, z: Q.p.z, n: Q.n, vy: Q.v.y }); if (Q.n >= 2 || Q.rest) break; } return L; }
export const first = (path, n = 1) => path.find(q => q.n >= n);
// the best place to meet it. me: { x, z, f (+1 looks along +z), v (metres a second), m (size) }. wait: seconds before you can start
export function meet(me, path, now, wait = 0, net) { let best = null, late = null; const f = me.f, m = me.m || 1; for (const q of path) { if (Math.sign(q.z) !== -f && q.z !== 0) continue; if (q.n > 1) break; if (q.y < .3 || q.y > 1.75 * m) continue; if (!q.n && !(net && Math.abs(q.z) < 5.5)) continue; if (Math.abs(q.z) < .9) continue;
    for (const fore of [true, false]) { const lat = (fore ? .98 : .88) * m, x = q.x + f * lat * (fore ? 1 : -1), z = q.z - f * .5 * m, d = hyp(x - me.x, z - me.z), left = q.t - now - wait, need = d / me.v, s = Math.abs(q.y - .98 * m) * 1.1 + (q.t - now) * .22 + d * .2 + (fore ? 0 : .1); const c = { t: q.t, p: V(q.x, q.y, q.z), x, z, fore, s, ok: need < left }; if (c.ok) { if (!best || s < best.s) best = c; } else { c.s = need - left; if (!late || c.s < late.s) late = c; } } } return best || late; }

/* ---------- was it in? ---------- */
export const inCourt = (x, z, to) => Math.sign(z) === to && Math.abs(x) <= HW + BR && Math.abs(z) <= HL + BR;
// a serve goes corner to corner. side: 0 from the right-hand court, 1 from the left. by: +1 served from z > 0
export const inBox = (x, z, by, side) => Math.sign(z) === -by && Math.abs(z) <= SV + BR && Math.abs(x) <= HW + BR && x * boxOf(by, side) >= -BR;
export const boxOf = (by, side) => (by > 0 ? -1 : 1) * (side ? -1 : 1);
const SAY = ['Love', 'Fifteen', 'Thirty', 'Forty'];
export class Score { // 0 is the player, 1 the robot
  constructor(server = 0, to = 3) { this.games = [0, 0]; this.pts = [0, 0]; this.server = server; this.to = to; this.won = -1; this.faults = 0; }
  get side() { return (this.pts[0] + this.pts[1]) % 2; }
  point(w) { this.faults = 0; const p = this.pts; p[w]++; if (p[w] >= 4 && p[w] - p[1 - w] >= 2) { this.games[w]++; this.pts = [0, 0]; this.server = 1 - this.server; if (this.games[w] >= this.to) { this.won = w; return 'match'; } return 'game'; } return 'point'; }
  say(names) { const [a, b] = [this.pts[this.server], this.pts[1 - this.server]]; if (a >= 3 && b >= 3) return a === b ? 'Deuce.' : 'Advantage, ' + names[a > b ? this.server : 1 - this.server] + '.'; return a === b ? SAY[a] + ' all.' : SAY[a] + ', ' + SAY[b].toLowerCase() + '.'; }
  show(i) { const a = this.pts[i], b = this.pts[1 - i]; return a >= 3 && b >= 3 ? a > b ? 'Ad' : a < b ? '' : '40' : ['0', '15', '30', '40'][Math.min(3, a)]; }
}
