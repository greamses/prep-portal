// The children's shop, next door to the boutique: its walls, front, till, low rails and shelves, all from formulas.
import { shapes } from '../shared/shape.js';
import { layout } from '../shared/street.js';
import { rack, frame, COUNTER, JUNIOR as J, KIDRAILS } from './world.js';
export { layout };
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
export const MATS = {
  floor: ['#d0b083', .42, 0, 'oak', 1.2], wall: ['#f1e4c4', .95, 0, 'plaster', 2], dado: ['#7fb8ad', .55, 0, 'boards', .9], ceiling: ['#f3eee2', .97, 0, 'plaster', 2], trim: ['#f4eddd', .5, 0, 'paint', 1],
  wood: ['#c79a63', .5, 0, 'grain', 1], dark: ['#4a3324', .5, 0, 'grain', 1], top: ['#efe7d8', .4, 0, 'stone', 1.1], brass: ['#b98d4a', .3, 1, 'steel', .6], coral: ['#e2705a', .5, 0, 'paint', 1], sun: ['#eeb23c', .5, 0, 'paint', 1], sky: ['#5a9fd0', .5, 0, 'paint', 1], leafp: ['#62a566', .5, 0, 'paint', 1],
  black: ['#1c1a1a', .4, 0, null, 1], paper: ['#f1ead9', .9, 0, null, 1], linen: ['#d9b99a', .95, 0, 'weave', .3], front: ['#2b6a9e', .3, 0, 'paint', 1], fcream: ['#f0e2bf', .45, 0, 'paint', 1], fstone: ['#c9bba6', .5, 0, 'stone', 1.1],
};
export const LAMPS = []; for (const x of [8.2, 9.9, 11.7]) for (const z of [1.5, 3.7, 5.7]) LAMPS.push({ p: [x, 2.86, z], d: [0, -1, 0], wall: false, k: 1.15 }); for (const z of [1.8, 3.6]) { LAMPS.push({ p: [7.7, 2.9, z], d: [-.6, -.8, 0], wall: true }); LAMPS.push({ p: [12.1, 2.9, z], d: [.6, -.8, 0], wall: true }); }
export function buildSheets() {
  const { S, sheet, quad, box, turn, pole } = shapes(), { x0, x1, z0, z1, h: H, cx, gx } = J, W = x1 - x0, L = z1 - z0, zi = z1, zo = z1 + .32, o = { d: 26 }, wy0 = .5, wy1 = 2.72, top = 3.9;
  const ball = (m, x, y, z, r) => turn(m, x, y, z, v => [r * Math.sin(v * Math.PI) + .0005, -r * Math.cos(v * Math.PI)], 16, 10, { w: .3, h: .16, d: 14 });
  /* the room: light walls above painted boards */
  quad('floor', [x0, 0, z1], [W, 0, 0], [0, 0, -L], { d: 34 }); quad('ceiling', [x0, H, z0], [W, 0, 0], [0, 0, L], { d: 18 });
  const D = .95, wall = (a, b, n) => { quad('dado', a, b, [0, D, 0], o); quad('wall', [a[0], D, a[2]], b, [0, H - D, 0], o); };
  wall([x0, 0, z1], [0, 0, -L]); wall([x1, 0, z0], [0, 0, L]); wall([x0, 0, z0], [W, 0, 0]);
  box('trim', x0 + .02, D, (z0 + z1) / 2, .04, .06, L, 'lfk', o); box('trim', x1 - .02, D, (z0 + z1) / 2, .04, .06, L, 'rfk', o); box('trim', (x0 + x1) / 2, D, z0 + .02, W, .06, .04, 'klr', o);
  box('trim', x0 + .01, .06, (z0 + z1) / 2, .02, .12, L, 'blfk', o); box('trim', x1 - .01, .06, (z0 + z1) / 2, .02, .12, L, 'brfk', o); box('trim', (x0 + x1) / 2, .06, z0 + .01, W, .12, .02, 'bklr', o);
  /* the front: a skin inside, a skin outside, deep windows and a door between them */
  const win = [[x0 + .45, cx - gx - .4], [cx + gx + .4, x1 - .45]], face = (m, z, out, d) => { const q = (a, b, y0, y1) => out ? quad(m, [a, y0, z], [b - a, 0, 0], [0, y1 - y0, 0], { d }) : quad(m, [b, y0, z], [a - b, 0, 0], [0, y1 - y0, 0], { d }); const a = out ? 6.42 : x0, b = out ? 13.48 : x1; q(a, b, wy1, out ? top : H); q(a, win[0][0], 0, wy1); q(win[0][1], cx - gx, 0, wy1); q(cx + gx, win[1][0], 0, wy1); q(win[1][1], b, 0, wy1); for (const [p, r] of win) q(p, r, 0, wy0); };
  face('wall', zi, false, 20); face('front', zo, true, 16);
  const reveal = (a, b, y0, y1, door) => { const d = zo - zi, e = { d: 22 }; quad('trim', [a, y0, zo], [0, 0, -d], [0, y1 - y0, 0], e); quad('trim', [b, y0, zi], [0, 0, d], [0, y1 - y0, 0], e); quad('trim', [a, y1, zi], [b - a, 0, 0], [0, 0, d], e); quad(door ? 'fstone' : 'trim', [a, y0 + (door ? .004 : 0), zo], [b - a, 0, 0], [0, 0, -d], e); };
  reveal(cx - gx, cx + gx, 0, wy1, 1); for (const [a, b] of win) reveal(a, b, wy0, wy1);
  const s = { d: 14 }; box('fcream', cx, 2.98, zo + .03, 7.1, .05, .06, 'k', s); box('fcream', cx, 3.86, zo + .11, 7.14, .1, .22, 'k', s); box('fcream', cx, 3.77, zo + .06, 7.1, .08, .12, 'kt', s);
  for (const x of [6.6, cx - gx - .2, cx + gx + .2, 13.3]) { const w = Math.abs(x - cx) > 2 ? .36 : .22; box('front', x, 1.35, zo + .025, w, 2.7, .05, 'kb', s); box('fcream', x, .16, zo + .045, w + .06, .32, .09, 'kb', s); box('fcream', x, 2.62, zo + .05, w + .07, .1, .1, 'k', s); }
  win.forEach(([a, b]) => { const c = (a + b) / 2, w = b - a; for (const x of [a + .02, b - .02]) box('fcream', x, (wy0 + wy1) / 2, zo - .16, .04, wy1 - wy0, .05, '', s); for (const y of [wy0 + .02, wy1 - .02]) box('fcream', c, y, zo - .16, w, .04, .05, '', s); box('fcream', c, .27, zo + .01, w - .2, .22, .02, 'k', s); box('wood', c, wy0 / 2 - .02, z1 - .5, w + .5, wy0 - .04, .96, 'bf', { d: 24 }); });
  box('fcream', cx, 2.36, zo - .16, 2 * gx, .04, .06, '', s);
  /* the till, as in the shop next door, in colours */
  { const X = v => v + J.till, [a, b] = COUNTER.x.map(X), [c, d] = COUNTER.z, m = (a + b) / 2, n = (c + d) / 2, y = COUNTER.y; box('sky', m, (y - .04) / 2 + .03, n, b - a - .06, y - .1, d - c - .06, 'bt', { d: 26 }); box('top', m, y - .02, n, b - a, .04, d - c, '', { d: 34 }); box('black', m, .03, n, b - a - .12, .06, d - c - .12, 'bt', s); ['coral', 'sun', 'leafp', 'coral', 'sun', 'leafp'].forEach((k, i) => box(k, a + .016, y / 2, lerp(c + .12, d - .12, (i + .5) / 6), .03, y - .3, .17, 'r', { d: 18 })); }
  /* shelves for shoes and bags, the looking-glass, a round rug and two stools */
  for (const r of J.racks) rack(box, r, 'junior'); frame(box, J.mirror);
  turn('coral', 9.3, 0, 3.5, v => v < .1 ? [1.25, .013 * v * 10] : [1.25 - .4 * (v - .1) / .9, .013], 48, 3, { w: 6, h: .5, d: 16 }); turn('sun', 9.3, .001, 3.5, v => [.85 - .4 * v, .013], 48, 1, { w: 4, h: .4, d: 16 }); turn('sky', 9.3, .001, 3.5, v => [.45 * (1 - v) + .001, .013], 40, 1, { w: 2, h: .45, d: 16 });
  for (const [x, z, k] of J.stools) { turn(k, x, .3, z, v => v < .8 ? [.17 + .012 * Math.sin(v / .8 * Math.PI), v / .8 * .09] : [.17 * (1 - (v - .8) / .2) + .001, .09 + .012 * Math.sin((v - .8) / .2 * 1.57)], 28, 8, { w: 1.1, h: .3, d: 26 }); for (let i = 0; i < 3; i++) { const q = i / 3 * TAU + .4; pole('wood', [x + .1 * Math.sin(q), .3, z + .1 * Math.cos(q)], [x + .15 * Math.sin(q), 0, z + .15 * Math.cos(q)], .013); } }
  /* painted on the walls: a rainbow over hills on one side, a smiling sun on the other */
  const arc = (m, x, z, y, r0, r1, dir, a0 = 0, a1 = Math.PI) => sheet(m, (u, v) => { const a = lerp(a0, a1, u), r = lerp(r0, r1, v); return [x, y + r * Math.sin(a), z + dir * r * Math.cos(a)]; }, r1 * (a1 - a0), r1 - r0, { nu: 40, nv: 1, d: 16, two: true });
  { const x = x0 + .006, z = 3.2; ['coral', 'sun', 'leafp', 'sky'].forEach((k, i) => arc(k, x, z, 1.02, 1.5 - i * .17 - .165, 1.5 - i * .17, 1)); for (const [q, w, y] of [[1.75, .42, 1.12], [4.65, .42, 1.12]]) for (const [a, b, r] of [[-.24, 0, .2], [0, .1, .27], [.26, .01, .19]]) sheet('paper', (u, v) => [x + .004 + Math.abs(a) * .004, y + .06 + b + r * v * Math.sin(u * TAU), q + a + r * v * Math.cos(u * TAU)], 1.2, .25, { nu: 26, nv: 1, d: 14, two: true }); }
  { const x = x1 - .006, z = 1.9, y = 2.12; arc('sun', x, z, y, 0, .36, -1, 0, TAU); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; arc('sun', x, z, y, .43, .6, -1, a - .07, a + .07); } for (const q of [-.12, .12]) sheet('dark', (u, v) => [x - .004, y + .07 + .036 * v * Math.sin(u * TAU), z + q + .026 * v * Math.cos(u * TAU)], .2, .04, { nu: 16, nv: 1, d: 20, two: true }); arc('dark', x - .004, z, y - .02, .15, .175, -1, Math.PI + .5, TAU - .5); }
  /* paper garlands and lamps like balls */
  for (const [za, m] of [[2.6, 0], [4.7, 2]]) { const y = t => H - .16 - .42 * (1 - (2 * t - 1) ** 2); sheet('paper', (u, v) => { const q = u * TAU; return [lerp(x0, x1, v), y(v) + .005 * Math.sin(q), za + .005 * Math.cos(q)]; }, .1, W, { nu: 4, nv: 24, d: 6 }); for (let i = 0; i < 17; i++) { const t = (i + .5) / 17, x = lerp(x0, x1, t); sheet(['coral', 'sun', 'sky', 'leafp'][(i + m) % 4], (u, v) => [x + (u - .5) * .24 * (1 - v), y(t) - v * .26, za], .24, .26, { d: 12, two: true }); } }
  for (const l of LAMPS) if (!l.wall) { pole('black', [l.p[0], H, l.p[2]], [l.p[0], 3.05, l.p[2]], .006, { nu: 5 }); turn('trim', l.p[0], 2.9, l.p[2], v => [.13 * Math.sqrt(1 - v * v * .96) , v * .15], 26, 9, { w: .8, h: .25, d: 14, two: true }); ball('paper', l.p[0], 2.885, l.p[2], .055); } else pole('black', [l.p[0] - l.d[0] * .3, l.p[1] - l.d[1] * .3, l.p[2]], [l.p[0], l.p[1], l.p[2]], .034, { nu: 14 });
  return S;
}
