// Garden plants from formulas: every leaf is a small folded shape with its own colour,
// and gets its own measured dot of light (see the foliage case in world.js layout).
import * as THREE from 'three';
import { TAU, lerp, clamp, rng } from './cloth.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const SUN = V(-.62, .95, .5).normalize();

// outlines: [along, half width] from stalk to tip
const LANCE = [[.42, .5]], LEAF = [[.22, .36], [.5, .5], [.8, .26]], BLADE = [[.3, 1], [.55, .9], [.8, .55]], IVY = [[-.1, .3], [.06, .5], [.2, .3], [.42, .43], [.52, .2]];

export class Foliage {
  constructor() { this.P = []; this.I = []; this.C = []; this.W = []; this.L = []; this.dots = []; }
  // p: stalk, d: direction, n: which way the face looks, l/w: length and width, fold and droop, sway: how far wind moves it
  leaf(p, d, n, l, w, shape, col, o = {}) {
    const s = d.clone().cross(n).normalize(), N = s.clone().cross(d).normalize(), b = this.P.length / 3, k = this.dots.length, fold = o.fold ?? .25, droop = o.droop ?? .2, sway = o.sway ?? 0;
    const at = (t, x, h) => { const q = p.clone().addScaledVector(d, t * l).addScaledVector(s, x * w).addScaledVector(N, h * w - droop * l * t * t); return q; };
    const put = (q, c) => { this.P.push(q.x, q.y, q.z); this.C.push(...c); this.W.push(sway); this.L.push(k); return this.P.length / 3 - 1; };
    const vein = mix(col, [.5, .55, .3], o.vein ?? .16), dark = col.map(v => v * .82), lit = col.map(v => v * 1.1);
    const root = put(at(0, 0, 0), vein); let m0 = root, l0 = root, r0 = root;
    if (shape === IVY) { // a broad lobed leaf: a fan round the middle
      const mid = put(at(.22, 0, .06), vein), tip = put(at(1, 0, -.1), col), L = [], R = []; for (const [t, x] of shape) { L.push(put(at(t, -x, fold * x), dark)); R.push(put(at(t, x, fold * x), lit)); }
      const ring = [root, ...R, tip, ...L.reverse()]; ring.forEach((a, i) => this.I.push(mid, a, ring[(i + 1) % ring.length]));
    } else {
      for (const [t, x] of shape) { const L = put(at(t, -x, fold * x), dark), M = put(at(t, 0, 0), vein), R = put(at(t, x, fold * x), lit);
        if (m0 === root) this.I.push(root, M, L, root, R, M); else this.I.push(l0, m0, M, l0, M, L, m0, r0, R, m0, R, M); l0 = L; m0 = M; r0 = R; }
      const T = put(at(1, 0, 0), col); this.I.push(l0, m0, T, m0, r0, T);
    }
    // the dot of light: middle of one face, on the side towards the sun (thin leaves glow through)
    const [a, e, f] = this.I.slice(-3).map(i => V(...this.P.slice(i * 3, i * 3 + 3))), g = e.clone().sub(a).cross(f.clone().sub(a)).normalize(); if (g.dot(SUN) < 0) g.negate();
    this.dots.push([...a.add(e).add(f).divideScalar(3).toArray(), ...g.toArray()]); return b;
  }
}

const tube = (sheet, m, path, r, st, nu = 7, nv = 6) => { const L = path(0).distanceTo(path(1)); sheet(m, (u, v) => { const p = path(v), t = path(Math.min(1, v + .02)).sub(path(Math.max(0, v - .02))).normalize(), s = t.clone().cross(Math.abs(t.z) > .8 ? V(1, 0, 0) : V(0, 0, 1)).normalize(), n = s.clone().cross(t), a = -u * TAU, q = r(v, a); return p.addScaledVector(s, Math.cos(a) * q).addScaledVector(n, Math.sin(a) * q).toArray(); }, .12, L, { nu, nv, d: 22, street: st }); };
const curve = (a, b, bend) => t => a.clone().lerp(b, t).addScaledVector(bend, Math.sin(t * Math.PI));
const jit = (R, k) => V(R() - .5, R() - .5, R() - .5).multiplyScalar(2 * k), ball = R => { const y = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - y * y); return V(r * Math.cos(a), y, r * Math.sin(a)); };

export function plants(sheet) {
  const out = (F, st) => sheet('foliage', () => [0, 0, 0], .1, .1, { street: st, leaves: F });
  const OL = [C('#46543a'), C('#5f6c49'), C('#7b8762')], SILVER = C('#a3ab94');
  // an olive: a gnarled trunk, limbs, twigs, and narrow grey-green leaves in pairs with silver backs
  function olive(x, y, z, h, w, seed, n, st = true) {
    const R = rng(seed), F = new Foliage(), base = V(x, y, z), fork = V(x + (R() - .5) * .12 * h, y + h * .38, z + (R() - .5) * .16 * h), tr = .021 * h;
    tube(sheet, 'bark', curve(base, fork, V(.03, 0, .04).multiplyScalar(h * .7)), (v, a) => tr * (1.25 - .45 * v + .55 * Math.exp(-v * 9)) * (1 + .13 * Math.sin(3 * a + v * 7) + .07 * Math.sin(5 * a - v * 11)), st, 12, 12);
    const limbs = 5, mid = V(x, y + h * .7, z), rad = V(w / 2, h * .32, w / 2), tips = [];
    for (let i = 0; i < limbs; i++) { const a = i / limbs * TAU + R() * .7, e = mid.clone().add(V(Math.cos(a) * rad.x * .55, (R() - .3) * rad.y * .8, Math.sin(a) * rad.z * .55)), p = curve(fork, e, V(Math.cos(a), .2, Math.sin(a)).multiplyScalar(.05 * h)); tube(sheet, 'bark', p, v => tr * lerp(.62, .22, v), st, 6, 6); tips.push(p); }
    const twigs = Math.round(n / 26);
    for (let i = 0; i < twigs; i++) {
      const p = tips[i % limbs], s = p(.35 + .65 * R()), b = ball(R), e = mid.clone().add(b.clone().multiply(rad).multiplyScalar(.72 + .36 * R())); if (e.y < s.y - .2) e.y = s.y - .1; const len = s.distanceTo(e), q = curve(s, e, V(0, .1 * len, 0)); if (i % 4 === 0) tube(sheet, 'bark', q, v => tr * lerp(.13, .045, v), st, 4, 3);
      for (let k = 0; k < 13; k++) { const t = lerp(.3, 1, (k + R() * .5) / 13), o = q(t), d = q(Math.min(1, t + .05)).sub(q(t - .05)).normalize(), side = d.clone().cross(ball(R)).normalize(); for (const sg of [-1, 1]) { const dir = d.clone().multiplyScalar(.75).addScaledVector(side, sg).add(jit(R, .3)).normalize(), c = R() < .26 ? mix(SILVER, OL[2], R() * .5) : mix(OL[R() * 3 | 0], OL[1], R() * .6), l = (.052 + .03 * R()) * (h > 2 ? 1.15 : .9); F.leaf(o, dir, ball(R).add(V(0, .7, 0)), l, l * .23, LANCE, c, { fold: .2, droop: .12, sway: st ? clamp((o.y - y) / h) * .012 : 0 }); } }
    }
    out(F, st);
  }
  // ivy hanging over a wall whose face looks along +x: runners that fork downwards, leaves shingled like tiles
  function ivy(xw, z0, z1, top, n, seed) {
    const R = rng(seed), F = new Foliage(), A = [C('#24391f'), C('#304a27'), C('#3f5a2f')], Y = C('#74883f'), reach = z => .55 + .5 * Math.sin(z * 1.7 + 1) ** 2 + .45 * Math.sin(z * 4.1) ** 2 + .25 * Math.sin(z * 9.7), run = [];
    for (let i = 0; i < 46; i++) { const z = lerp(z0, z1, (i + R()) / 46); run.push({ z, w: R() * 6, a: .05 + .07 * R(), l: reach(z) * (.75 + .5 * R()) }); }
    for (let i = 0; i < n; i++) {
      const r = run[R() * run.length | 0], t = R() ** 1.25, y = top + .07 - t * r.l, deep = R(), z = r.z + Math.sin(t * 5 + r.w) * r.a + (R() - .5) * lerp(.3, .07, t), edge = clamp((t - .72) / .28), s = lerp(.075, .115, R()) * lerp(1.05, .55, edge), over = clamp((y - top + .06) / .12);
      const x = xw + .015 + (.03 + .1 * deep) * (1 - .55 * t), d = V(.28 + .3 * R(), -1, (R() - .5) * 1.5).normalize(), nn = V(1, .35 + over * 1.6 + R() * .4, (R() - .5) * .9), c = mix(mix(A[R() * 3 | 0], A[0], (1 - deep) * .6), Y, clamp(edge * .8 * R() + (R() < .05 ? .4 : 0)));
      F.leaf(V(x, y, Math.min(z0 + .02, z)), d, nn, s, s, IVY, c, { fold: .12, droop: .16, vein: .24, sway: .004 });
    }
    for (let i = 0; i < run.length; i += 2) { const r = run[i]; tube(sheet, 'bark', t => V(xw + .012, top - t * r.l, r.z + Math.sin(t * 5 + r.w) * r.a), () => .004, true, 4, 7); }
    out(F, true);
  }
  // clumps for the bed: lavender in flower, clipped box, and arching grass
  function lavender(x, y, z, h, seed) {
    const R = rng(seed), F = new Foliage(), G = [C('#6f7d62'), C('#87937a')], B = [C('#6a5a9c'), C('#8473b4'), C('#574884')];
    for (let i = 0; i < 90; i++) { const a = R() * TAU, r = .11 * Math.sqrt(R()), d = V(Math.cos(a) * r * 7, 1, Math.sin(a) * r * 7).normalize(), l = h * (.35 + .25 * R()); F.leaf(V(x + Math.cos(a) * r, y, z + Math.sin(a) * r), d, V(-Math.cos(a), .5, -Math.sin(a)), l, .008, BLADE, G[R() * 2 | 0], { fold: .3, droop: .25, sway: .004 }); }
    for (let i = 0; i < 34; i++) { const a = R() * TAU, r = .1 * Math.sqrt(R()), d = V(Math.cos(a) * r * 5.5 + (R() - .5) * .2, 1, Math.sin(a) * r * 5.5 + (R() - .5) * .2).normalize(), l = h * (.75 + .3 * R()), p = V(x + Math.cos(a) * r, y, z + Math.sin(a) * r); F.leaf(p, d, V(-Math.cos(a), .5, -Math.sin(a)), l, .003, BLADE, G[0], { fold: .2, droop: .06, sway: .014 });
      for (let k = 0; k < 9; k++) { const t = lerp(.74, 1.02, k / 8), q = p.clone().addScaledVector(d, l * t), b = k * 2.4 + a, e = V(Math.cos(b), .9, Math.sin(b)).normalize(); F.leaf(q, e, V(0, 1, 0).add(jit(R, .3)), .021 - .0008 * k, .012, LANCE, mix(B[R() * 3 | 0], B[1], R()), { fold: .3, sway: .014 }); } }
    out(F, true);
  }
  function box(x, y, z, r, seed, n) { // a clipped ball
    const R = rng(seed), F = new Foliage(), G = [C('#2f4425'), C('#3e5530'), C('#56703c')];
    for (let i = 0; i < n; i++) { const d = ball(R); if (d.y < -.75) { i--; continue; } const deep = R(), q = V(x, y, z).addScaledVector(d, r * (1 - .16 * deep) * (1 + .035 * Math.sin(d.x * 9 + d.z * 7))), l = .03 + .012 * R(); F.leaf(q, d.clone().multiplyScalar(.6).add(jit(R, .8)).normalize(), d, l, l * .62, LANCE, mix(G[R() * 3 | 0], G[0], deep * .6), { fold: .16, droop: .1, sway: .002 }); }
    out(F, true);
  }
  function grass(x, y, z, h, seed, n = 85) {
    const R = rng(seed), F = new Foliage(), G = [C('#5d6f37'), C('#74833f'), C('#94945a')];
    for (let i = 0; i < n; i++) { const a = R() * TAU, k = .25 + .75 * R(), d = V(Math.cos(a) * .7 * k, 1, Math.sin(a) * .7 * k).normalize(); F.leaf(V(x + Math.cos(a) * .04 * R(), y, z + Math.sin(a) * .04 * R()), d, V(-Math.cos(a), .6, -Math.sin(a)), h * (.6 + .4 * R()), .009, BLADE, mix(G[R() * 3 | 0], G[1], R() * .6), { fold: .35, droop: .6 * k + .08, sway: .012 }); }
    out(F, true);
  }
  // cut stems in a vase, seen close up
  function stems(x, y, z, h, n, seed, spread) {
    const R = rng(seed), F = new Foliage(), G = [C('#4d6350'), C('#5f7560'), C('#7a8d78')], base = V(x, y, z);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + R(), k = spread * (.5 + .5 * R()), e = V(x + Math.cos(a) * k, y + h * (.65 + .35 * R()), z + Math.sin(a) * k), q = curve(base.clone().add(V(Math.cos(a) * .02, 0, Math.sin(a) * .02)), e, V(-Math.cos(a) * k * .22, .05, -Math.sin(a) * k * .22)); tube(sheet, 'bark', q, v => lerp(.0035, .0014, v), false, 5, 10);
      for (let j = 0; j < 13; j++) { const t = lerp(.22, 1, j / 12), o = q(t), d = q(Math.min(1, t + .04)).sub(q(t - .04)).normalize(), b = j * 1.57 + a, f = V(Math.cos(b), 0, Math.sin(b)); for (const s of [-1, 1]) { const l = lerp(.062, .03, t) * (.85 + .3 * R()); F.leaf(o, d.clone().multiplyScalar(.55).addScaledVector(f, s).add(jit(R, .14)).normalize(), d.clone().add(V(0, .5, 0)), l, l * .72, LEAF, mix(G[R() * 3 | 0], G[1], R() * .7), { fold: .14, droop: .2, vein: .22 }); } } }
    out(F, false);
  }
  return { olive, ivy, lavender, box, grass, stems };
}
