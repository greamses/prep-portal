// A tennis racket, and the strokes it makes. A stroke is a row of moments: where the hand is, which way the racket points, which way its face looks.
// Body metres for somebody 1.6 m to the eyes: +z ahead, +x to the left, y up.
import * as THREE from 'three';
import { Kit, at, box, lathe, rod, clamp, lerp, smooth } from '../park/things.js';
import { LITE } from '../shared/matter.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const SWEET = .53, COLOURS = ['#c9252b', '#1e5fb0', '#f0c22e', '#17191c'];
// the grip is at the origin, where the hand closes; the head is up +y, its face along z
export function racketGeo(c) { const k = new Kit(), CY = .555, A = .128, B = .17, fr = { rough: .28 }, white = '#f4f2ea';
  // the hoop: a flattened tube, in the colour above and black below
  { const N = LITE ? 44 : 72, M = 10, P = [], Nn = [], I = []; for (let i = 0; i <= N; i++) { const a = i / N * TAU, x = Math.sin(a) * A, y = -Math.cos(a) * B, n = V(Math.sin(a) / A, -Math.cos(a) / B, 0).normalize(); for (let j = 0; j <= M; j++) { const b = j / M * TAU, u = Math.cos(b) * .0062, w = Math.sin(b) * .0115; P.push(x + n.x * u, CY + y + n.y * u, w); const q = V(n.x * Math.cos(b) / .0062, n.y * Math.cos(b) / .0062, Math.sin(b) / .0115).normalize(); Nn.push(q.x, q.y, q.z); if (i < N && j < M) { const o = i * (M + 1) + j; I.push(o, o + M + 1, o + 1, o + 1, o + M + 1, o + M + 2); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setIndex(I); k.add(g, (x, y) => y > CY + .09 ? (y > CY + .145 ? '#1a1b1e' : c) : y > CY - .02 ? white : c, fr); }
  // the throat: two arms that run into the handle
  for (const s of [-1, 1]) { const P = [[s * .086, CY - .127], [s * .05, .335], [s * .019, .25], [s * .0085, .17]]; for (let i = 0; i < 3; i++) for (const z of [-.0045, .0045]) k.add(rod([P[i][0], P[i][1], z], [P[i + 1][0], P[i + 1][1], z], .0068, 10), i ? '#1a1b1e' : c, fr); }
  k.add(rod([-.04, .386, 0], [.04, .386, 0], .0062, 10), '#1a1b1e', fr); k.add(box(.03, .1, .02), '#1a1b1e', fr, at(0, .155, 0));
  // the handle, eight-sided, with its tape wound round
  { const g = new THREE.CylinderGeometry(.0158, .0162, .24, 8, 24); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), q = 1 + .035 * Math.abs(Math.sin((y * 42 + Math.atan2(z, x) / 2))); p.setXYZ(i, x * q * .92, y, z * q * 1.06); } g.computeVertexNormals(); k.add(g, '#f1efe8', { rough: .85, tint: 6 }, at(0, .01, 0)); } k.add(lathe([[0, -.122], [.0175, -.12], [.019, -.112], [.0172, -.1]], 16), '#1a1b1e', { rough: .5 }); k.add(lathe([[.0168, .124], [.0175, .128], [.0165, .14], [.013, .142]], 16), c, { rough: .6 });
  // sixteen strings down, nineteen across
  const r = .00068, st = { rough: .4 }; for (let i = 0; i < 16; i++) { const x = (i - 7.5) / 8.3 * A * .97, h = B * Math.sqrt(1 - (x / A) ** 2) * .99, z = (i % 2 ? .0006 : -.0006); k.add(rod([x, CY - h, z], [x, CY + h, z], r, 4), '#ece9d8', st); } for (let i = 0; i < 19; i++) { const y = (i - 9) / 9.9 * B * .97, h = A * Math.sqrt(1 - (y / B) ** 2) * .99; k.add(rod([-h, CY + y, 0], [h, CY + y, 0], r, 4), '#ece9d8', st); }
  return k.geo(); }

/* ---------- the strokes ---------- */
// t: seconds from the moment it meets the ball. h hand, d towards the head, n where the right palm looks, tw turn of the shoulders (- is to the right), b bend
const K = (t, h, d, n, tw, b = .06, two = 0) => ({ t, h: V(...h), d: V(...d).normalize(), n: V(...n).normalize(), tw, b, two });
const READY = K(-9, [-.06, .98, .4], [.42, .72, .5], [.8, -.5, .1], 0, .16, 1);
export const STROKES = {
  ready: [READY],
  fore: [K(-.34, [-.5, 1.12, -.12], [-.42, .62, -.62], [-.5, -.3, .7], -.82), K(-.2, [-.58, .92, -.2], [-.5, -.1, -.86], [-.8, -.2, .5], -.72, .1), K(-.07, [-.6, .9, .12], [-.9, -.16, -.38], [-.36, 0, .93], -.3, .1), K(0, [-.5, .96, .42], [-.97, .05, .2], [.1, .04, 1], .05, .1), K(.08, [-.22, 1.14, .58], [-.5, .28, .82], [.8, -.05, .55], .34, .08), K(.2, [.16, 1.36, .42], [.5, .52, .5], [.7, -.5, -.3], .6, .04), K(.38, [.26, 1.42, .22], [.46, .2, -.86], [.1, -.9, -.2], .72, .02)],
  back: [K(-.34, [.34, 1.08, .06], [.42, .66, -.62], [-.5, -.2, -.75], .86, .06, 1), K(-.2, [.42, .88, -.04], [.52, -.12, -.84], [-.8, .05, -.55], .8, .12, 1), K(-.07, [.42, .86, .22], [.9, -.18, -.34], [-.34, 0, -.94], .4, .12, 1), K(0, [.34, .93, .42], [.97, .03, .22], [.1, -.04, -1], .06, .1, 1), K(.08, [.1, 1.1, .54], [.5, .26, .82], [.8, .05, -.55], -.3, .08, 1), K(.2, [-.14, 1.3, .42], [-.5, .52, .5], [.7, .5, .3], -.55, .04, 1), K(.38, [-.26, 1.38, .24], [-.46, .24, -.85], [.1, .9, .2], -.66, .02, 1)],
  serve: [K(-.44, [-.44, 1.3, -.06], [.05, .86, -.5], [.6, .3, .7], -.85, -.14), K(-.22, [-.36, 1.52, -.14], [.12, -.3, -.94], [.9, 0, .1], -.7, -.16), K(-.1, [-.3, 1.72, -.06], [.1, -.82, -.56], [.9, 0, .3], -.3, -.04), K(0, [-.14, 2.02, .26], [-.04, .98, .18], [0, -.16, 1], .12, .1), K(.09, [.0, 1.72, .58], [.1, .1, .99], [.3, -.95, .1], .36, .26), K(.24, [.22, 1.06, .46], [.42, -.72, .5], [.6, -.2, -.7], .6, .34), K(.42, [.3, .92, .26], [.5, -.7, -.3], [.3, -.1, -.9], .64, .24)] };
STROKES.carry = [K(-9, [-.27, .78, .1], [-.05, -.5, .86], [.99, 0, .05], 0, 0)];
const mix = (a, b, u) => ({ h: a.h.clone().lerp(b.h, u), d: a.d.clone().lerp(b.d, u).normalize(), n: a.n.clone().lerp(b.n, u).normalize(), tw: lerp(a.tw, b.tw, u), b: lerp(a.b, b.b, u), two: lerp(a.two, b.two, u) });
// a smooth run through the moments, without stopping at any of them
const herm = (p0, p1, p2, p3, t) => { const a = (p2.v - p0.v) / (p2.t - p0.t || 1), b = (p3.v - p1.v) / (p3.t - p1.t || 1), L = p2.t - p1.t, u = (t - p1.t) / L, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1.v + (u3 - 2 * u2 + u) * L * a + (3 * u2 - 2 * u3) * p2.v + (u3 - u2) * L * b; };
export function pose(kind, t) { const S = STROKES[kind]; if (S.length === 1 || t <= S[0].t) return mix(S[0], S[0], 0); const e = S.length - 1; if (t >= S[e].t) return mix(S[e], S[e], 0); let i = 0; while (S[i + 1].t < t) i++; const q = [S[Math.max(0, i - 1)], S[i], S[i + 1], S[Math.min(e, i + 2)]], f = g => herm(...q.map(k => ({ t: k.t, v: g(k) })), t), v3 = n => V(f(k => k[n].x), f(k => k[n].y), f(k => k[n].z)); return { h: v3('h'), d: v3('d').normalize(), n: v3('n').normalize(), tw: f(k => k.tw), b: f(k => k.b), two: S[i].two }; }
// from standing ready to racket back: l 0..1
export const load = (kind, l) => mix(STROKES.ready[0], STROKES[kind][0], smooth(0, 1, l));
// somebody's stroke as it lives: kind, state, time; eased, so that nothing jumps
export class Arm {
  constructor() { this.cur = pose('carry', 0); this.left = V(.3, 1, .2); this.sw = null; this.l = 0; this.toss = 0; }
  // sw: { kind, t } with t running up to 0 at the ball; l: how far back; play: racket up or hanging
  tick(dt, play, reachTo, m) { const s = this.sw; let g; if (s && s.k === 'swing') { g = pose(s.kind, s.t); if (s.t < -.34) g = s.from ? mix(s.from, pose(s.kind, -9), 1 - clamp((-.34 - s.t) / Math.max(.05, s.pre))) : g; if (reachTo && Math.abs(s.t) < .16) { const w = (1 - smooth(.02, .16, Math.abs(s.t))), c = pose(s.kind, 0), e = reachTo.clone().divideScalar(m).sub(c.h).addScaledVector(c.d, -SWEET / m); if (e.length() > .75) e.setLength(.75); g.h.addScaledVector(e, w); } } else if (s) g = load(s.kind, s.l); else g = pose(play ? 'ready' : 'carry', 0);
    const k = s && s.k === 'swing' && s.t > -.3 ? 1 - Math.exp(-dt * 70) : 1 - Math.exp(-dt * 11), c = this.cur; c.h.lerp(g.h, k); if (c.d.dot(g.d) < -.9) c.d.x += .2; c.d.lerp(g.d, k).normalize(); c.n.lerp(g.n, k).normalize(); c.tw = lerp(c.tw, g.tw, k); c.b = lerp(c.b, g.b, k); c.two = lerp(c.two, g.two, 1 - Math.exp(-dt * 16)); return c; } }
// the palm that holds it: for a hand at `up` metres along the handle. hand -1 right, +1 left
export function hold(c, H, up, hand) { const D = c.d, n = c.n.clone().addScaledVector(D, -c.n.dot(D)).normalize(), w = n.multiplyScalar(hand < 0 ? 1 : -1), f = hand < 0 ? V().crossVectors(w, D) : V().crossVectors(D, w); return { P: H.clone().addScaledVector(D, up).addScaledVector(w, -.021), f: f.multiplyScalar(.82).addScaledVector(D, .45).normalize(), w: w.clone() }; }
