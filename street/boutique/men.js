// The men's shop at the end of the lane: dark wood, brass and deep green, with its own till, rails and shelves, all from formulas.
import { shapes } from '../shared/shape.js';
import { layout } from '../shared/street.js';
import { rack, frame, COUNTER, MEN as J } from './world.js';
export { layout };
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
export const MATS = {
  floor: ['#8d6f50', .4, 0, 'oak', 1.2], wall: ['#c9c2b2', .95, 0, 'plaster', 2], panel: ['#33463f', .5, 0, 'paint', 1], ceiling: ['#e4ded4', .97, 0, 'plaster', 2], trim: ['#2a3a34', .5, 0, 'paint', 1],
  wood: ['#7b5638', .45, 0, 'grain', 1], dark: ['#35241a', .45, 0, 'grain', 1], top: ['#d2c6b2', .35, 0, 'stone', 1.1], brass: ['#b98d4a', .3, 1, 'steel', .6], black: ['#1c1a1a', .4, 0, null, 1], paper: ['#ddd5c4', .9, 0, null, 1], linen: ['#9c8a70', .95, 0, 'weave', .3],
  rug: ['#5a2b26', 1, 0, 'weave', .5], rugb: ['#c3ab7f', 1, 0, 'weave', .5], leather: ['#6b3b20', .42, 0, 'paint', .6], front: ['#1d3a31', .28, 0, 'paint', 1.1], fbrass: ['#b98d4a', .3, 1, 'steel', .6], fstone: ['#c9bba6', .5, 0, 'stone', 1.1], fblack: ['#16201c', .3, 0, null, 1],
};
export const LAMPS = []; for (const x of [15.6, 17.9, 20.3, 22.6]) for (const z of [1.3, 3.4, 5.6]) LAMPS.push({ p: [x, 3.02, z], d: [0, -1, 0], wall: false }); for (const z of [1.8, 3.8]) LAMPS.push({ p: [15.4, 3.0, z], d: [-.55, -.83, 0], wall: true }); LAMPS.push({ p: [22.8, 3.0, 1.9], d: [.55, -.83, 0], wall: true });
export function buildSheets() {
  const { S, sheet, quad, box, turn, pole } = shapes(), { x0, x1, z0, z1, h: H, cx, gx } = J, W = x1 - x0, L = z1 - z0, zi = z1, zo = z1 + .32, o = { d: 24 }, wy0 = .5, wy1 = 2.72, top = 3.9, D = 1.05;
  quad('floor', [x0, 0, z1], [W, 0, 0], [0, 0, -L], { d: 32 }); quad('ceiling', [x0, H, z0], [W, 0, 0], [0, 0, L], { d: 16 });
  /* panelled walls: a dark dado with raised frames, plaster above */
  const wall = (a, b, n) => { quad('panel', a, b, [0, D, 0], o); quad('wall', [a[0], D, a[2]], b, [0, H - D, 0], o); const l = Math.hypot(b[0], b[2]), k = Math.round(l / 1.15); for (let i = 0; i < k; i++) { const t = (i + .5) / k, x = a[0] + b[0] * t + n[0] * .008, z = a[2] + b[2] * t + n[1] * .008, w = l / k - .22, s = n[0] ? [.016, w] : [w, .016], bar = (dx, dy, ww, hh) => box('trim', x + (n[0] ? 0 : dx), .54 + dy, z + (n[0] ? dx : 0), n[0] ? .016 : ww, hh, n[0] ? ww : .016, '', { d: 10 }); bar(0, .32, w, .025); bar(0, -.32, w, .025); bar(-w / 2, 0, .025, .64); bar(w / 2, 0, .025, .64); } };
  wall([x0, 0, z1], [0, 0, -L], [1, 0]); wall([x1, 0, z0], [0, 0, L], [-1, 0]); wall([x0, 0, z0], [W, 0, 0], [0, 1]);
  for (const [y, h, d] of [[D, .06, .045], [.06, .12, .03]]) { box('trim', x0 + d / 2, y, (z0 + z1) / 2, d, h, L, 'lfk', o); box('trim', x1 - d / 2, y, (z0 + z1) / 2, d, h, L, 'rfk', o); box('trim', (x0 + x1) / 2, y, z0 + d / 2, W, h, d, 'klr', o); }
  box('trim', x0 + .05, H - .05, (z0 + z1) / 2, .1, .1, L, 'ltfk', o); box('trim', x1 - .05, H - .05, (z0 + z1) / 2, .1, .1, L, 'rtfk', o); box('trim', (x0 + x1) / 2, H - .05, z0 + .05, W, .1, .1, 'ktlr', o);
  /* the front */
  const win = [[x0 + .6, cx - gx - .5], [cx + gx + .5, x1 - .6]], A = 13.92, B = 24.28, face = (m, z, out, d) => { const q = (a, b, y0, y1) => out ? quad(m, [a, y0, z], [b - a, 0, 0], [0, y1 - y0, 0], { d }) : quad(m, [b, y0, z], [a - b, 0, 0], [0, y1 - y0, 0], { d }); const a = out ? A : x0, b = out ? B : x1; q(a, b, wy1, out ? top : H); q(a, win[0][0], 0, wy1); q(win[0][1], cx - gx, 0, wy1); q(cx + gx, win[1][0], 0, wy1); q(win[1][1], b, 0, wy1); for (const [p, r] of win) q(p, r, 0, wy0); };
  face('panel', zi, false, 16); face('front', zo, true, 16);
  const reveal = (a, b, y0, y1, door) => { const d = zo - zi, e = { d: 20 }; quad('front', [a, y0, zo], [0, 0, -d], [0, y1 - y0, 0], e); quad('front', [b, y0, zi], [0, 0, d], [0, y1 - y0, 0], e); quad('front', [a, y1, zi], [b - a, 0, 0], [0, 0, d], e); quad(door ? 'fstone' : 'front', [a, y0 + (door ? .004 : 0), zo], [b - a, 0, 0], [0, 0, -d], e); };
  reveal(cx - gx, cx + gx, 0, wy1, 1); for (const [a, b] of win) reveal(a, b, wy0, wy1);
  const s = { d: 14 }, w = B - A; box('front', cx, 2.98, zo + .03, w, .05, .06, 'k', s); box('front', cx, 3.86, zo + .11, w + .1, .1, .22, 'k', s); box('fbrass', cx, 3.77, zo + .06, w + .04, .04, .12, 'k', s);
  for (const x of [A + .24, cx - gx - .22, cx + gx + .22, B - .24]) { const q = Math.abs(x - cx) > 2 ? .44 : .26; box('front', x, 1.35, zo + .025, q, 2.7, .05, 'kb', s); box('front', x, .16, zo + .045, q + .06, .32, .09, 'kb', s); box('fbrass', x, 2.62, zo + .05, q + .05, .05, .09, 'k', s); box('fblack', x, 1.45, zo + .053, q * .5, 1.9, .006, 'k', s); }
  win.forEach(([a, b]) => { const c = (a + b) / 2, q = b - a; for (const x of [a + .02, b - .02]) box('fbrass', x, (wy0 + wy1) / 2, zo - .16, .035, wy1 - wy0, .05, '', s); for (const y of [wy0 + .02, wy1 - .02]) box('fbrass', c, y, zo - .16, q, .035, .05, '', s); box('fblack', c, .28, zo + .008, q - .3, .22, .016, 'k', s); box('dark', c, wy0 / 2 - .02, z1 - .5, q + .4, wy0 - .04, .96, 'bf', { d: 22 }); });
  box('fbrass', cx, 2.36, zo - .16, 2 * gx, .04, .06, '', s);
  /* the till */
  { const X = v => v + J.till, [a, b] = COUNTER.x.map(X), [c, d] = COUNTER.z, m = (a + b) / 2, n = (c + d) / 2, y = COUNTER.y; box('panel', m, (y - .04) / 2 + .03, n, b - a - .06, y - .1, d - c - .06, 'bt', { d: 24 }); box('top', m, y - .02, n, b - a, .04, d - c, '', { d: 32 }); box('black', m, .03, n, b - a - .12, .06, d - c - .12, 'bt', s); for (let i = 0; i < 3; i++) { const z = lerp(c, d, (i + .5) / 3); for (const [dy, dz, h, l] of [[.3, 0, .022, .46], [-.3, 0, .022, .46], [0, -.23, .62, .022], [0, .23, .62, .022]]) box('brass', a + .024, .5 + dy, z + dz, .014, h, l, 'r', { d: 14 }); } }
  for (const r of J.racks) rack(box, r, 'men'); frame(box, J.mirror);
  /* a striped rug, a leather armchair and a bench to try shoes on */
  box('rug', 19.1, .006, 3.4, 2.6, .012, 2.0, 'b', { d: 22 }); for (const z of [2.55, 4.25]) box('rugb', 19.1, .0125, z, 2.6, .002, .09, 'b', { d: 18 });
  { const [x, z] = J.stools[0]; box('leather', x, .42, z, .5, .13, 1.15, '', { d: 30 }); for (const a of [-1, 1]) for (const b of [-1, 1]) pole('dark', [x + a * .2, .36, z + b * .5], [x + a * .22, 0, z + b * .53], .017, { nu: 8 }); for (let i = 0; i < 3; i++) for (const a of [-1, 1]) turn('dark', x + a * .12, .486, z + (i - 1) * .36, v => [.012 * (1 - v) + .0005, .003], 8, 1, { w: .1, h: .03 }); }
  /* framed cloth samples over the rail, brass picture lights */
  for (const [z, m] of [[1.7, 'rug'], [3.05, 'linen'], [4.4, 'panel']]) { box('dark', x0 + .02, 2.45, z, .04, .62, .82, 'l', { d: 18 }); box('paper', x0 + .043, 2.45, z, .006, .52, .72, 'l', { d: 18 }); box(m, x0 + .049, 2.45, z, .006, .34, .5, 'l', { d: 22 }); pole('brass', [x0 + .02, 2.84, z], [x0 + .16, 2.86, z], .008, { nu: 6 }); pole('brass', [x0 + .16, 2.86, z - .16], [x0 + .16, 2.86, z + .16], .016, { nu: 10 }); }
  for (const l of LAMPS) pole('black', [l.p[0] - l.d[0] * .3, l.p[1] - l.d[1] * .28, l.p[2]], l.p.slice(), .036, { nu: 14 });
  return S;
}
