// The building, its fittings and the street, all from formulas.
// Every surface is a sheet f(u, v), so the same description is drawn in the
// browser and measured by the light calculation in tools/bake.
import * as THREE from 'three';
import { TAU, lerp, clamp, rng } from './cloth.js';
import { plants } from './plants.js';

export const ROOM = { x: 5.5, z: 7, h: 3.4 };
export const RAIL = { y: 1.74, off: .44, bays: 9, step: 1.0, z0: 5.25 }; // rails along both side walls
export const COUNTER = { x: [2.05, 2.75], z: [3.0, 4.8], y: .98 };
export const PLINTH = { x: 2.05, z: -2.5, y: .16 };
export const MIRROR = { x: 0, z: -6.93, w: 1.5, h: 2.25 };
// the dressing room behind the back wall: a doorway from the shop, a window on the sunny side, a wide mirror at the end
export const FIT = { x0: .9, x1: 5.4, z0: -7.2, z1: -12, h: 3, door: [1.5, 2.9, 2.42], win: [-10.75, -8.15, .55, 2.6], stand: { x: 3.2, z: -9.95, w: 2.3, d: .8, y: .1 } };
export const MIRROR2 = { x: 3.2, z: -11.95, w: 2.3, h: 2.25 };

// name: [colour, roughness, metal, texture, metres per repeat]
export const MATS = {
  floor: ['#ad9579', .42, 0, 'oak', 1.2], plaster: ['#d9cfc2', .95, 0, 'plaster', 2], ceiling: ['#e4ded4', .97, 0, null, 1], trim: ['#cfc4b5', .6, 0, null, 1],
  wood: ['#96785a', .5, 0, 'grain', 1], dark: ['#3a2a20', .45, 0, 'grain', 1], stone: ['#c9bba6', .4, 0, 'stone', 1.1], brass: ['#b98d4a', .3, 1, null, 1], velvet: ['#5b1424', .95, 0, null, 1],
  lacquer: ['#4a1418', .28, 0, null, 1], stucco: ['#cdb79a', .95, 0, 'plaster', 2.2], paving: ['#8f8a82', .9, 0, 'paving', 1.6], black: ['#1c1a1a', .4, 0, null, 1], paper: ['#e6dfd2', .9, 0, null, 1], rug: ['#7a3a30', 1, 0, 'weave', .5], leaf: ['#3c5a34', .7, 0, null, 1], clay: ['#a4593c', .9, 0, null, 1], linen: ['#b9a88f', .95, 0, 'weave', .3], bark: ['#9a8d7c', .95, 0, 'grain', .4], foliage: ['#4e6038', .55, 0, null, 1], glow: ['#fff1dc', 1, 0, null, 1],
};

export function buildSheets() {
  const S = []; // { m, f, nu, nv, w, h, d }
  const sheet = (m, f, w, h, o = {}) => S.push({ m, f, w, h, nu: o.nu || 1, nv: o.nv || 1, d: o.d || 40, street: !!o.street, two: !!o.two, leaves: o.leaves });
  const quad = (m, a, b, c, o) => sheet(m, (u, v) => [a[0] + b[0] * u + c[0] * v, a[1] + b[1] * u + c[1] * v, a[2] + b[2] * u + c[2] * v], Math.hypot(...b), Math.hypot(...c), o);
  // box by centre; skip lists faces nobody sees: l r t b f k
  const box = (m, x, y, z, w, h, d, skip = 'b', o) => {
    const X = x - w / 2, Y = y - h / 2, Z = z - d / 2, q = (k, a, b, c) => skip.includes(k) || quad(m, a, b, c, o);
    q('f', [X, Y, Z + d], [w, 0, 0], [0, h, 0]); q('k', [X + w, Y, Z], [-w, 0, 0], [0, h, 0]); q('r', [X + w, Y, Z + d], [0, 0, -d], [0, h, 0]); q('l', [X, Y, Z], [0, 0, d], [0, h, 0]); q('t', [X, Y + h, Z + d], [w, 0, 0], [0, 0, -d]); q('b', [X, Y, Z], [w, 0, 0], [0, 0, d]);
  };
  const turn = (m, x, y, z, prof, nu, nv, o) => sheet(m, (u, v) => { const [r, h] = prof(v), a = u * TAU; return [x + r * Math.sin(a), y + h, z + r * Math.cos(a)]; }, o.w, o.h, { ...o, nu, nv }); // lathe
  const pole = (m, a, b, r, o = {}) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), T = D.clone().normalize(), N = new THREE.Vector3(Math.abs(T.y) > .9 ? 1 : 0, Math.abs(T.y) > .9 ? 0 : 1, 0).cross(T).normalize(), M = T.clone().cross(N); sheet(m, (u, v) => { const q = u * TAU, c = Math.cos(q) * r, s = Math.sin(q) * r; return [A.x + N.x * c + M.x * s + D.x * v, A.y + N.y * c + M.y * s + D.y * v, A.z + N.z * c + M.z * s + D.z * v]; }, .1, L, { nu: 10, nv: 1, d: 12, ...o }); };
  const { x: X, z: Z, h: H } = ROOM, cell = (a, b, n) => Array.from({ length: n }, (_, i) => lerp(a, b, (i + .5) / n));

  /* room */
  quad('floor', [-X, 0, Z], [2 * X, 0, 0], [0, 0, -2 * Z], { d: 62 });
  quad('ceiling', [-X, H, -Z], [2 * X, 0, 0], [0, 0, 2 * Z], { d: 34 });
  quad('plaster', [-X, 0, Z], [0, 0, -2 * Z], [0, H, 0], { d: 60 }); quad('plaster', [X, 0, -Z], [0, 0, 2 * Z], [0, H, 0], { d: 60 }); { const [a, b, t] = FIT.door; quad('plaster', [-X, 0, -Z], [a + X, 0, 0], [0, H, 0], { d: 60 }); quad('plaster', [b, 0, -Z], [X - b, 0, 0], [0, H, 0], { d: 60 }); quad('plaster', [a, t, -Z], [b - a, 0, 0], [0, H - t, 0], { d: 60 }); }
  for (const s of [-1, 1]) { box('trim', s * (X - .01), .06, 0, .02, .12, 2 * Z, 'bfk' + (s > 0 ? 'r' : 'l')); box('trim', s * (X - .05), H - .05, 0, .1, .1, 2 * Z, 'tfk' + (s > 0 ? 'r' : 'l')); }
  { const [a, b] = FIT.door; box('trim', (a - X) / 2, .06, -Z + .01, a + X, .12, .02, 'bkl'); box('trim', (b + X) / 2, .06, -Z + .01, X - b, .12, .02, 'bkr'); } box('trim', 0, H - .05, -Z + .05, 2 * X, .1, .1, 'tklr');
  /* shopfront: inside skin, frame, outside skin */
  const gx = .8, wx0 = 1.2, wx1 = 5.05, wy0 = .5, wy1 = 2.72, zi = Z, zo = Z + .32, top = H + .5;
  const face = (m, z, out, d, st) => { const q = (x0, x1, y0, y1) => out ? quad(m, [x0, y0, z], [x1 - x0, 0, 0], [0, y1 - y0, 0], { d, street: st }) : quad(m, [x1, y0, z], [x0 - x1, 0, 0], [0, y1 - y0, 0], { d, street: st }); const e = out ? 5.9 : X; q(-e, e, wy1, out ? top : H); for (const s of [-1, 1]) { const a = (p, r2) => s > 0 ? [p, r2] : [-r2, -p]; q(...a(wx0, wx1), 0, wy0); q(...a(wx1, e), 0, wy1); q(...a(gx, wx0), 0, wy1); } };
  face('plaster', zi, false, 40); face('lacquer', zo, true, 40, true);
  const reveal = (x0, x1, y0, y1, door) => { const d = zo - zi, o = { d: 40 }; quad('lacquer', [x0, y0, zo], [0, 0, -d], [0, y1 - y0, 0], o); quad('lacquer', [x1, y0, zi], [0, 0, d], [0, y1 - y0, 0], o); quad('lacquer', [x0, y1, zi], [x1 - x0, 0, 0], [0, 0, d], o); quad(door ? 'stone' : 'lacquer', [x0, y0 + (door ? .004 : 0), zo], [x1 - x0, 0, 0], [0, 0, -d], o); };
  reveal(-gx, gx, 0, wy1, 1); for (const s of [-1, 1]) reveal(s > 0 ? wx0 : -wx1, s > 0 ? wx1 : -wx0, wy0, wy1);
  // mouldings, cornice, pilasters, transom
  const so = { street: true, d: 30 };
  box('lacquer', 0, 2.98, zo + .03, 11.8, .05, .06, 'k', so); box('lacquer', 0, 3.86, zo + .11, 12, .1, .22, 'k', so); box('lacquer', 0, 3.77, zo + .06, 11.9, .08, .12, 'kt', so); box('brass', 0, wy1 + .03, zo + .015, 2 * wx1, .025, .03, 'k', so);
  for (const x of [-5.45, -1, 1, 5.45]) { const w = Math.abs(x) > 2 ? .6 : .22; box('lacquer', x, 1.35, zo + .025, w, 2.7, .05, 'kb', so); box('lacquer', x, .16, zo + .045, w + .06, .32, .09, 'kb', so); box('lacquer', x, 2.62, zo + .05, w + .07, .1, .1, 'k', so); box('black', x, 1.45, zo + .053, w * .55, 1.9, .006, 'k', so); }
  for (const s of [-1, 1]) { const cx = s * (wx0 + wx1) / 2, w = wx1 - wx0; box('black', cx, .3, zo + .008, w - .3, .22, .016, 'k', so); for (const x of [s * wx0 + s * .02, s * wx1 - s * .02]) box('brass', x, (wy0 + wy1) / 2, zo - .16, .035, wy1 - wy0, .05, '', { d: 14 }); for (const y of [wy0 + .02, wy1 - .02]) box('brass', cx, y, zo - .16, w, .035, .05, '', { d: 14 }); box('stone', cx, wy0 / 2 - .02, Z - .52, w + .5, wy0 - .04, .98, 'bf', { d: 50 }); }
  box('brass', 0, 2.36, zo - .16, 2 * gx, .04, .06, '', { d: 14 });
  /* wall bays: rail, shelf above, end panels */
  const { y: ry, off, bays, step, z0 } = RAIL, zA = z0 + step / 2, zB = zA - bays * step;
  for (const s of [-1, 1]) {
    const w = s * X, xi = s * (X - off);
    for (let i = 0; i <= bays; i += 3) box('wood', s * (X - .27), 1.15, zA - i * step, .54, 2.3, .03, 'b' + (s > 0 ? 'r' : 'l'), { d: 46 });
    box('wood', s * (X - .25), 2.12, (zA + zB) / 2, .5, .035, bays * step, (s > 0 ? 'r' : 'l') + 'fk', { d: 50 });
    pole('brass', [xi, ry, zA], [xi, ry, zB], .0125); for (let i = 0; i <= bays; i += 1.5) pole('brass', [xi, 2.1, zA - Math.min(i, bays - .001) * step + (i % 3 ? 0 : i ? .06 : -.06)], [xi, ry, zA - Math.min(i, bays - .001) * step + (i % 3 ? 0 : i ? .06 : -.06)], .007);
    // boxes and folded clothes on the top shelf
    const R = rng(s > 0 ? 41 : 97); for (let z = zA - .35; z > zB + .3; z -= .44 + R() * .2) { const k = R(); if (k < .4) { let y = 2.1375; for (let q = 0; q < 1 + R() * 2; q++) { const h = .12 + R() * .05, ww = .34 - q * .03; box(['paper', 'dark', 'linen'][R() * 3 | 0], s * (X - .25), y + h / 2, z, .3, h, ww, 'b', { d: 24 }); y += h; } } else if (k < .85) fold(sheet, ['linen', 'rug', 'paper', 'dark'][R() * 4 | 0], s * (X - .25), 2.1375, z, 2 + R() * 4 | 0, Math.PI / 2, R); }
    /* back corner shelving: shoes left, bags and hats right */
    for (const y of [.55, 1.02, 1.49, 1.96]) box('wood', s * (X - .2), y, -5.45, .4, .03, 2.1, (s > 0 ? 'r' : 'l'), { d: 60 });
    for (const z of [-4.4, -6.5]) box('wood', s * (X - .2), 1.02, z, .4, 2.04, .03, 'b' + (s > 0 ? 'r' : 'l'), { d: 46 }); box('wood', s * (X - .012), 1.02, -5.45, .02, 1.98, 2.07, (s > 0 ? 'r' : 'l') + 'tbfk', { d: 60 });
  }
  /* fitting corner: curtains each side of the mirror */
  // left: a drawn curtain. right: two curtains tied back on either side of the way into the dressing room
  const drape = (x0, w, full, tie) => sheet('velvet', (u, v) => { const q = u * full, a = q * 21, n = tie ? 1 - .42 * Math.exp(-(((v - .42) / .2) ** 2)) : 1, d = .055 * (1 + .25 * Math.sin(q * 3 + v)) * lerp(1.1, .72, v), c = tie < 0 ? x0 : tie > 0 ? x0 + w : x0 + w / 2; return [c + (x0 + u * w - c) * n + .018 * w / full * Math.sin(a * 2 + 1) * (1 - v), .02 + v * 2.58, -Z + .2 + d * Math.sin(a + .7 * Math.sin(q * 5))]; }, w, 2.6, { nu: Math.round(full * 100), nv: 14, d: 74, two: true });
  drape(-3.65, 2.6, 2.6, 0); drape(1.0, .5, 1.3, -1); drape(2.92, .72, 1.6, 1); for (const s of [-1, 1]) pole('brass', [s * .98, 2.66, -Z + .2], [s * 3.75, 2.66, -Z + .2], .014);
  dressingRoom(sheet, quad, box, pole, turn);
  { const { w, h } = MIRROR, y = .12, f = .05; box('brass', 0, y + h / 2, -Z + .03, w + .02, h + .02, .03, 'k'); for (const s of [-1, 1]) box('dark', s * (w / 2 + f / 2), y + h / 2, -Z + .045, f, h + 2 * f, .06, 'k', { d: 40 }); box('dark', 0, y - f / 2, -Z + .045, w, f, .06, 'klr', { d: 40 }); box('dark', 0, y + h + f / 2, -Z + .045, w, f, .06, 'klr', { d: 40 }); }
  /* plinth, rug, table, counter, bench */
  box('stone', 0, PLINTH.y / 2, PLINTH.z, 2 * PLINTH.x, PLINTH.y, .95, 'b', { d: 64 });
  box('rug', 0, .006, -5.1, 2.6, .012, 1.9, 'b', { d: 56 });
  box('wood', 0, .76, 2.1, 1.7, .05, .85, '', { d: 64 }); for (const a of [-1, 1]) for (const b of [-1, 1]) box('wood', a * .78, .37, 2.1 + b * .36, .06, .735, .06, 'bt', { d: 30 }); box('wood', 0, .22, 2.1, 1.5, .03, .7, '', { d: 50 });
  { const R = rng(12); for (const [x, z, m] of [[-.6, 2.28, 'linen'], [-.6, 1.92, 'rug'], [-.2, 2.28, 'paper'], [-.2, 1.92, 'dark'], [.6, 1.92, 'linen'], [.6, 2.28, 'velvet']]) fold(sheet, m, x, .785, z, 3 + R() * 4 | 0, 0, R); for (const x of [-.45, 0, .45]) fold(sheet, ['paper', 'linen', 'rug'][x * 2 + 1 | 0], x, .235, 2.1, 4, 0, R); }
  { const [a, b] = COUNTER.x, [c, d] = COUNTER.z, cx = (a + b) / 2, cz = (c + d) / 2, y = COUNTER.y; box('dark', cx, (y - .04) / 2 + .03, cz, b - a - .06, y - .1, d - c - .06, 'bt', { d: 50 }); box('stone', cx, y - .02, cz, b - a, .04, d - c, '', { d: 70 }); box('black', cx, .03, cz, b - a - .12, .06, d - c - .12, 'bt'); for (let i = 0; i < 24; i++) box('dark', a + .018, y / 2, lerp(c + .06, d - .06, i / 23), .024, y - .12, .036, 'rtb', { d: 26 }); }
  { const x = -1.9, z = -5.2; box('linen', x, .43, z, .5, .1, 1.1, '', { d: 60 }); box('wood', x, .365, z, .46, .03, 1.06, 't', { d: 40 }); for (const a of [-1, 1]) for (const b of [-1, 1]) box('wood', x + a * .19, .175, z + b * .48, .04, .35, .04, 'bt', { d: 24 }); }
  /* vase of branches on the table, olive trees by the door */
  turn('clay', .2, .785, 2.1, v => [.075 * Math.pow(Math.sin(.35 + v * 2.35), .8) + .012, v * .24], 30, 18, { w: .45, h: .26, d: 90 });
  const grow = plants(sheet);
  grow.stems(.2, .98, 2.1, .6, 9, 5, .27);
  for (const s of [-1, 1]) { turn('clay', s * 1.75, 0, zo + .55, v => v < .9 ? [lerp(.17, .25, v / .9), v / .9 * .5] : [lerp(.25, .21, (v - .9) / .1), .5 - (v - .9) * .6], 36, 10, { w: 1.4, h: .6, d: 40, street: true }); turn('dark', s * 1.75, .44, zo + .55, v => [.22 * (1 - v) + .001, .02 * Math.sin(v * 3)], 24, 3, { w: .4, h: .3, d: 24, street: true }); grow.olive(s * 1.75, .44, zo + .55, 1.6, .9, 20 + s, 1900); }
  /* ceiling track lights */
  for (const x of [-3.1, 0, 3.1]) { box('black', x, H - .02, 0, .035, .035, 11.5, 't'); for (const z of cell(-5.6, 5.6, 7)) { const a = x ? Math.sign(x) * .75 : 0; pole('black', [x, H - .05, z], [x + Math.sin(a) * .17, H - .06 - Math.cos(a) * .17, z], .036, { nu: 18 }); } }
  courtyard(sheet, quad, box, so, grow, turn);
  street(sheet, quad, box, so);
  return S;
}
export const LAMPS = []; for (const x of [-3.1, 0, 3.1]) for (let i = 0; i < 7; i++) { const z = lerp(-5.6, 5.6, (i + .5) / 7), a = x ? Math.sign(x) * .75 : 0; LAMPS.push({ p: [x + Math.sin(a) * .18, 3.4 - .06 - Math.cos(a) * .18, z], d: [Math.sin(a), -Math.cos(a), 0], wall: !!x }); } for (const x of [2.45, 3.95]) for (const z of [-8.7, -10.9]) LAMPS.push({ p: [x, FIT.h - .16, z], d: [0, -1, 0], wall: false });

function fold(sheet, m, x, y, z, n, turn, R) { for (let k = 0; k < n; k++) { const w = .135 + .008 * R(), d = .165 + .008 * R(), h = .034 + .008 * R(), a0 = turn + (R() - .5) * .09, c = Math.cos(a0), s = Math.sin(a0), Y = y, r = q => Math.sign(q) * Math.abs(q) ** .28; sheet(m, (u, v) => { const a = u * TAU, t = v * 2 - 1, e = Math.pow(Math.max(0, 1 - Math.abs(t) ** 5), .5) * .1 + .9 * Math.min(1, (1 - Math.abs(t)) * 9), px = w * r(Math.sin(a)) * e, pz = d * r(Math.cos(a)) * e; return [x + px * c + pz * s, Y + (v < .12 ? 0 : v > .88 ? 1 : (v - .12) / .76) * h + .002 * Math.sin(a * 3 + k) * e, z - px * s + pz * c]; }, 1, .16, { nu: 28, nv: 10, d: 34 }); y += h * .96; } }

/* A quiet old street across from the shop. */
function street(sheet, quad, box, so) {
  const Z = 7.32, far = 19.5;
  quad('paving', [-30, -.02, 27], [60, 0, 0], [0, 0, -(27 - Z)], { d: 14, street: true });
  box('stucco', 0, 9, 5.6, 12.4, 10.2, 3.4, 'bk', { street: true, d: 10 }); // floors above the shop
  const win = (x, y, z, w, h, face, sh) => { const b = (m, X, Y, W, H2, D) => box(m, X, Y, z + face * D / 2, W, H2, D, face > 0 ? 'k' : 'f', so); b('stone', x, y - h / 2 - .06, w + .3, .1, .14); b('stone', x, y + h / 2 + .08, w + .26, .14, .09); for (const s of [-1, 1]) { b('stone', x + s * (w / 2 + .05), y, .1, h, .07); if (sh) b(sh, x + s * (w / 2 + .1 + w * .26), y, w * .5, h, .05); b('trim', x + s * w * .25, y, .05, h, .05); } b('black', x, y, w, h, .012); b('trim', x, y + h * .12, w, .05, .05); b('trim', x, y, .06, h, .05); };
  for (const y of [5.6, 8.7, 11.8]) for (const x of [-4.4, -1.5, 1.5, 4.4]) win(x, y, 7.3, 1.1, 1.8, 1, 'leaf');
  const R = rng(63), cols = ['stucco', 'clay', 'paper', 'linen', 'stucco', 'trim', 'clay'];
  let x = -25; for (let i = 0; x < 25; i++) {
    const w = 6 + R() * 2.5, h = 9 + R() * 4.5, c = x + w / 2, fz = far + (R() - .5) * .3, n = w > 7.2 ? 3 : 2; quad(cols[i % 7], [x + w, 0, fz], [-w, 0, 0], [0, h, 0], { d: 12, street: true }); box('stone', c, h + .05, fz + .05, w + .1, .25, .7, 'k', so); box('clay', c, h + .35, fz + .5, w, .35, 1.2, 'k', so); box('stone', c, 3.45, fz - .04, w, .14, .1, 'k', so);
    for (let f = 0; f < Math.floor((h - 4.2) / 2.9) + 1; f++) for (let k = 0; k < n; k++) win(x + w * (k + .5) / n, 5 + f * 2.9, fz, 1, 1.75, -1, i % 3 ? ['leaf', 'dark', 'lacquer'][i % 3] : null);
    // ground floor: a door and a shop window with an awning
    box('dark', x + w * .18, 1.2, fz - .04, 1, 2.4, .08, 'bk', so); box('stone', x + w * .18, 2.5, fz - .06, 1.3, .16, .14, 'k', so); box('black', x + w * .62, 1.55, fz - .02, w * .5, 1.9, .04, 'k', so); box('trim', x + w * .62, 1.55, fz - .05, .07, 1.9, .07, 'k', so); box('trim', x + w * .62, .5, fz - .05, w * .52, .2, .1, 'k', so);
    if (i % 2) { const aw = w * .54, ax = x + w * .62; sheet(i % 4 === 1 ? 'velvet' : 'linen', (u, v) => [ax + aw / 2 - aw * u, 2.6 + .5 * v, fz - 1.1 * (1 - v)], aw, 1.2, { d: 12, street: true, two: true }); sheet(i % 4 === 1 ? 'velvet' : 'linen', (u, v) => [ax + aw / 2 - aw * u, 2.42 + .18 * v - .04 * Math.abs(Math.sin(u * 22)) * (1 - v), fz - 1.1], aw, .2, { d: 12, nu: 90, street: true, two: true }); }
    x += w;
  }
}

/* Lightmap layout: every sheet gets its own rectangle in one square image. */
export function layout(sheets, size) {
  const list = sheets.map((s, i) => { if (s.leaves) { const n = s.leaves.dots.length, w = 96; return { i, w, h: Math.ceil(n / w), leaf: true }; } const d = s.street ? Math.min(s.d, 14 + 16 * (s.near ? 1 : 0)) : s.d; return { i, w: clamp(Math.round(s.w * d) + 1, 3, 1000), h: clamp(Math.round(s.h * d) + 1, 3, 1000) }; }), out = [];
  list.sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0; for (const r of list) { if (x + r.w > size) { x = 0; y += row; row = 0; } out[r.i] = { x, y, w: r.w, h: r.h, leaf: r.leaf }; x += r.w; row = Math.max(row, r.h); }
  out.used = y + row; return out;
}

function dressingRoom(sheet, quad, box, pole, turn) {
  const { x0, x1, z0, z1, h, door: [a, b, t], win: [w0, w1, y0, y1], stand: P } = FIT, W = x1 - x0, L = z0 - z1, o = { d: 54 };
  quad('floor', [x0, 0, z0], [W, 0, 0], [0, 0, -L], { d: 60 }); quad('ceiling', [x0, h, z1], [W, 0, 0], [0, 0, L], { d: 30 });
  quad('plaster', [x0, 0, z1], [W, 0, 0], [0, h, 0], o); quad('plaster', [x1, 0, z1], [0, 0, L], [0, h, 0], o);
  quad('plaster', [a, 0, z0], [x0 - a, 0, 0], [0, h, 0], o); quad('plaster', [x1, 0, z0], [b - x1, 0, 0], [0, h, 0], o); quad('plaster', [b, t, z0], [a - b, 0, 0], [0, h - t, 0], o);
  quad('plaster', [x0, 0, z0], [0, 0, w1 - z0], [0, h, 0], o); quad('plaster', [x0, 0, w0], [0, 0, z1 - w0], [0, h, 0], o); quad('plaster', [x0, 0, w1], [0, 0, w0 - w1], [0, y0, 0], o); quad('plaster', [x0, y1, w1], [0, 0, w0 - w1], [0, h - y1, 0], o);
  // the way through
  const D = -7 - z0; quad('wood', [a, 0, -7], [0, 0, -D], [0, t, 0], o); quad('wood', [b, 0, z0], [0, 0, D], [0, t, 0], o); quad('wood', [a, t, z0], [b - a, 0, 0], [0, 0, D], o); quad('wood', [a, .003, -7], [b - a, 0, 0], [0, 0, -D], o);
  // window: deep reveal, brass bars, a seat to sit and look out
  const R = .26; quad('trim', [x0 - R, y0, w0], [0, 0, w1 - w0], [R, 0, 0], o); quad('trim', [x0 - R, y1, w1], [0, 0, w0 - w1], [R, 0, 0], o); quad('trim', [x0 - R, y0, w0], [R, 0, 0], [0, y1 - y0, 0], o); quad('trim', [x0, y0, w1], [-R, 0, 0], [0, y1 - y0, 0], o);
  const g = x0 - .17, zc = (w0 + w1) / 2, wl = w1 - w0; for (let i = 0; i <= 3; i++) box('brass', g, (y0 + y1) / 2, w0 + .02 + (wl - .04) * i / 3, .04, y1 - y0, .035, '', { d: 14 }); for (const y of [y0 + .02, 2.02, y1 - .02]) box('brass', g, y, zc, .04, .035, wl, '', { d: 14 });
  box('wood', x0 + .21, .2, zc, .42, .4, wl, 'bl', { d: 56 }); box('linen', x0 + .21, .445, zc, .44, .09, wl - .04, 'bl', { d: 60 }); const cushion = (m, z, sz, lean) => sheet(m, (u, v) => { const a = u * TAU, b = v * Math.PI, f = (q, e) => Math.sign(q) * Math.abs(q) ** e, Y = f(Math.cos(b), .55) * sz, k = f(Math.sin(b), .55), Z = f(Math.sin(a), .5) * k * sz, pin = 1 - .75 * Math.max(Math.abs(Y), Math.abs(Z)) ** 3 / sz ** 3, X = f(Math.cos(a), 1) * k * .085 * pin; return [x0 + .16 + X - (Y) * lean, .49 + sz + Y * .97 + X * lean, z + Z]; }, .8, .5, { nu: 40, nv: 26, d: 44 });
  cushion('velvet', w0 + .3, .2, .3); cushion('rug', w0 + .72, .17, .38); cushion('paper', w1 - .32, .19, .3);
  // platform, rug, skirting, cornice, mirror frame, light fittings
  box('stone', P.x, P.y / 2, P.z, P.w, P.y, P.d, 'b', { d: 64 }); box('rug', 3.0, .006, -8.45, 2.3, .012, 1.3, 'b', { d: 56 });
  box('trim', x1 - .01, .06, (z0 + z1) / 2, .02, .12, L, 'bfkr'); box('trim', (x0 + x1) / 2, .06, z1 + .01, W, .12, .02, 'bklr'); box('trim', (b + x1) / 2, .06, z0 - .01, x1 - b, .12, .02, 'bflr');
  box('trim', x0 + .04, h - .04, (z0 + z1) / 2, .08, .08, L, 'tfkl'); box('trim', x1 - .04, h - .04, (z0 + z1) / 2, .08, .08, L, 'tfkr'); box('trim', (x0 + x1) / 2, h - .04, z1 + .04, W, .08, .08, 'tklr'); box('trim', (x0 + x1) / 2, h - .04, z0 - .04, W, .08, .08, 'tflr');
  { const { x, z, w, h: mh } = MIRROR2, y = .12, f = .05; box('brass', x, y + mh / 2, z - .02, w + .02, mh + .02, .03, 'k'); for (const s of [-1, 1]) box('dark', x + s * (w / 2 + f / 2), y + mh / 2, z - .005, f, mh + 2 * f, .06, 'k', { d: 40 }); box('dark', x, y - f / 2, z - .005, w, f, .06, 'klr', { d: 40 }); box('dark', x, y + mh + f / 2, z - .005, w, f, .06, 'klr', { d: 40 }); }
  for (const x of [2.45, 3.95]) for (const z of [-8.7, -10.9]) pole('black', [x, h, z], [x, h - .13, z], .045, { nu: 18 });
  // hooks and a side table with a bowl
  box('wood', x1 - .015, 1.72, -8.5, .03, .1, 1.5, 'r', { d: 46 }); for (let i = 0; i < 5; i++) pole('brass', [x1 - .03, 1.72, -9.1 + i * .3], [x1 - .11, 1.75, -9.1 + i * .3], .009);
  turn('wood', x1 - .42, 0, -11.5, v => v < .2 ? [.17 * (1 - v * 3.6), v * .1] : v < .8 ? [.03, .02 + (v - .2) * .9] : [.03 + (v - .8) * 1.1, .56], 30, 20, { w: 1, h: 1, d: 40 }); turn('wood', x1 - .42, .56, -11.5, v => [.25 * (1 - v) + .001, .02 * Math.min(1, v * 9)], 30, 9, { w: 1, h: .3, d: 40 }); turn('clay', x1 - .42, .58, -11.5, v => [.05 + .08 * Math.sin(v * 1.5), v * .09], 30, 8, { w: .6, h: .12, d: 60 });
}
function courtyard(sheet, quad, box, so, grow, turn) { // the garden you see from the window
  const o = { street: true, d: 14 }, xw = -4.8, zb = -14.2, e = FIT.x0 - .26, q = (...a) => quad(...a, o);
  q('paving', [xw, .001, -7.2], [e - xw, 0, 0], [0, 0, zb + 7.2]); q('stucco', [e, 0, -7.2], [xw - e, 0, 0], [0, 3.7, 0]); q('paper', [xw, 0, -7.2], [0, 0, zb + 7.2], [0, 2.7, 0]); q('paper', [xw, 0, zb], [e + .3 - xw, 0, 0], [0, 2.7, 0]);
  { const { win: [w0, w1, y0, y1], z1, h } = FIT, t = h + .3; q('stucco', [e, 0, zb], [0, 0, w0 - zb], [0, t, 0]); q('stucco', [e, 0, w1], [0, 0, -7.2 - w1], [0, t, 0]); q('stucco', [e, 0, w0], [0, 0, w1 - w0], [0, y0, 0]); q('stucco', [e, y1, w0], [0, 0, w1 - w0], [0, t - y1, 0]); q('stone', [e, y0 + .002, w1], [.1, 0, 0], [0, 0, w0 - w1]); }
  box('clay', xw - .05, 2.74, (zb - 7.2) / 2, .36, .09, 7.2, 'b', so); box('clay', (xw + e) / 2, 2.74, zb - .05, e - xw, .09, .36, 'b', so);
  // neighbours over the wall
  for (const [x, z, w, h, m] of [[-13, -4, 9, 8.4, 'paper'], [-13.6, -12.4, 7.6, 6.9, 'clay'], [-12.8, -20, 7.4, 9, 'stucco']]) { box(m, x, h / 2, z, 5, h, w, 'bl', so); box('clay', x, h + .15, z, 5.6, .3, w + .5, 'b', so); for (let y = 3.4; y < h - 1; y += 2.7) for (const k of [-.27, .27]) { const X = x + 2.5, Z = z + k * w; box('black', X, y, Z, .03, 1.6, .95, 'l', so); box('trim', X + .02, y, Z, .04, 1.6, .06, 'l', so); for (const s of [-1, 1]) box('leaf', X + .02, y, Z + s * .74, .05, 1.65, .46, 'l', so); box('stone', X + .04, y - .86, Z, .14, .09, 1.2, 'l', so); } }
  // beds along the wall, two olive trees, pots, ivy
  box('stone', xw + .5, .17, -10.2, 1, .38, 5.2, 'bl', so); quad('dark', [xw, .365, -7.6], [.92, 0, 0], [0, 0, -5.2], o);
  grow.olive(xw + .62, .36, -8.7, 2.75, 1.8, 51, 4600); grow.olive(xw + .66, .36, -11.5, 3.05, 1.95, 77, 5000);
  grow.box(xw + .5, .55, -7.95, .22, 3, 900); grow.box(xw + .62, .53, -10.05, .2, 4, 800); grow.box(xw + .5, .57, -12.45, .24, 6, 1000);
  for (const [i, z] of [-9.35, -10.45, -10.85, -12.05].entries()) grow.lavender(xw + .68 - .1 * (i % 2), .36, z, .46 + .05 * (i % 3), 300 + i); for (const [i, z] of [-8.3, -9.7, -11.05, -11.85].entries()) grow.grass(xw + .3 + .1 * (i % 2), .36, z, .62, 340 + i);
  for (const [x, z, s] of [[-.6, -12.6, 5], [-2.2, -13.3, 9]]) { turn('clay', x, 0, z, v => [lerp(.17, .26, v), v * .5], 30, 8, { w: 1.4, h: .6, d: 30, street: true }); turn('dark', x, .46, z, v => [.25 * (1 - v) + .001, 0], 20, 2, { w: .4, h: .3, d: 14, street: true }); s > 6 ? grow.olive(x, .46, z, 1.6, .9, s, 1900) : (grow.lavender(x, .46, z, .5, s), grow.grass(x - .05, .46, z + .05, .7, s + 1)); }
  grow.ivy(xw, -7.25, zb + .1, 2.78, 2600, 19);
  box('wood', -2.4, .43, -9.6, .4, .05, 1.5, '', so); for (const s of [-1, 1]) box('wood', -2.4, .2, -9.6 + s * .6, .34, .42, .06, 'b', so);
}
