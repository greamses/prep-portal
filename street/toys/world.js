// The toy shop: building, shelves, tables and street, all from formulas.
import * as THREE from 'three';
import { TAU, lerp, clamp, rng } from './util.js';

export const ROOM = { x: 4.5, z: 5, h: 3.3 };
export const SHELF = { d: .36, z0: 2.6, bays: 7, w: 1, tops: [.14, .62, 1.1, 1.58] };
export const TABLE = { x: 0, z: -.9, w: 2.1, d: 1.3, y: .52 }, COUNTER = { x: [2.35, 3], z: [2.95, 4.35], y: .9 }, MUSIC = { x: -2.9, z: 3.5, w: 1.3, d: .55, y: .6 };
export const RUG = { x: 0, z: 2.05, r: 1.15 }, STEPS = [[-3.95, .3, 1.4], [-4.3, .6, 1.4], [-4.65, .9, 1.4]], CRATE = { x: -2.6, z: -4.1, w: .95, d: .8, h: .42 };
export const TRACK = { a: .5, r: .42 }; // straight half length and bend radius
export function rail(s) { // a point on the oval line, s in metres; returns x, z, heading
  const { a, r } = TRACK, A = 2 * a, B = Math.PI * r, L = 2 * (A + B); s = ((s % L) + L) % L;
  if (s < A) return [-a + s, r, Math.PI / 2]; s -= A; if (s < B) { const q = s / r; return [a + r * Math.sin(q), r * Math.cos(q), Math.PI / 2 + q]; } s -= B; if (s < A) return [a - s, -r, -Math.PI / 2]; s -= A; const q = s / r; return [-a - r * Math.sin(q), -r * Math.cos(q), -Math.PI / 2 + q];
}
export const LOOP = 2 * (2 * TRACK.a + Math.PI * TRACK.r);

// solid things: centre, size, and whether you walk round them
export const SOLID = []; const solid = (x, y, z, w, h, d, walk = 1) => SOLID.push({ x, y, z, w, h, d, walk });
solid(0, -.5, 4, 40, 1, 40, 0); for (const s of [-1, 1]) { solid(s * 4.75, 2, 0, .5, 4, 10.6); const z = SHELF.z0 - SHELF.bays / 2, x = s * (4.5 - .18); for (const t of SHELF.tops) solid(x, t - .015, z, .36, .03, 7); solid(x, 2.04, z, .36, .03, 7); for (let i = 0; i <= 7; i++) solid(x, 1.03, SHELF.z0 - i, .36, 2.06, .03); solid(s * 2.65, .24, 4.55, 2.9, .48, .85); solid(s * 2.75, 1.7, 5.2, 3.9, 3.4, .4); }
solid(0, 2, -5.25, 10, 4, .5); solid(TABLE.x, TABLE.y - .03, TABLE.z, TABLE.w, .06, TABLE.d); solid((COUNTER.x[0] + COUNTER.x[1]) / 2, COUNTER.y / 2, (COUNTER.z[0] + COUNTER.z[1]) / 2, .65, COUNTER.y, 1.4); solid(MUSIC.x, MUSIC.y / 2, MUSIC.z, MUSIC.w, MUSIC.y, MUSIC.d);
STEPS.forEach(([z, h, w], i) => solid(0, h / 2, z - .01 * i, 2 * w, h, .36)); { const { x, z, w, d, h } = CRATE; solid(x, .02, z, w, .04, d); for (const s of [-1, 1]) { solid(x + s * w / 2, h / 2, z, .03, h, d); solid(x, h / 2, z + s * d / 2, w, h, .03); } }

// name: [colour, roughness, metal, texture, metres per repeat]
export const MATS = {
  floor: ['#c39d6c', .42, 0, 'oak', 1.2], cream: ['#f0dfba', .9, 0, 'plaster', 2], boards: ['#3f8088', .55, 0, 'boards', 1], ceiling: ['#f0eadd', .97, 0, 'plaster', 2], trim: ['#efe6d4', .5, 0, 'paint', 1], mural: ['#9fc2b4', .9, 0, null, 1],
  wood: ['#b88a58', .5, 0, 'grain', 1], dark: ['#4a3324', .5, 0, 'grain', 1], coral: ['#d9624a', .5, 0, 'paint', 1], mustard: ['#e2a93a', .5, 0, 'paint', 1], sky: ['#4c8fbf', .5, 0, 'paint', 1], leafp: ['#5f9a5a', .5, 0, 'paint', 1], plum: ['#8a5a8f', .5, 0, 'paint', 1], white: ['#f2ebdd', .5, 0, 'paint', 1], steel: ['#a9a6a0', .35, 1, 'steel', 0.6], ballast: ['#8c8171', .95, 0, 'plaster', .4], grass: ['#7fa05a', 1, 0, 'pile', 0.4],
  shopfront: ['#1f5a5c', .3, 0, 'paint', 1], brass: ['#b98d4a', .3, 1, 'steel', 0.6], stone: ['#c9bba6', .5, 0, 'stone', 1.1], stucco: ['#cdb79a', .95, 0, 'render', 2.2], paving: ['#8f8a82', .9, 0, 'paving', 1.6], black: ['#1c1a1a', .4, 0, null, 1], paper: ['#e6dfd2', .9, 0, null, 1], leaf: ['#3c5a34', .7, 0, 'pile', 0.6], clay: ['#a4593c', .9, 0, 'render', 0.7], linen: ['#b9a88f', .95, 0, 'weave', 0.3], velvet: ['#5b1424', .95, 0, 'pile', 0.5], lacquer: ['#4a1418', .28, 0, 'paint', 1.1],
};
export const PAINT = ['coral', 'mustard', 'leafp', 'sky', 'plum'];
export const LAMPS = [], SHADES = []; for (const x of [-2.5, 0, 2.5]) for (const z of [-3.3, -.4, 2.6]) { SHADES.push([x, 2.55, z]); LAMPS.push({ p: [x, 2.52, z], d: [0, -1, 0], wall: false }); LAMPS.push({ p: [x + Math.sign(x) * .12, 2.52, z], d: [Math.sign(x) * .7, -.7, 0], wall: true }); }

export function buildSheets() {
  const S = []; let shift = 0;
  const sheet = (m, f, w, h, o = {}) => { const z = shift; S.push({ m, f: z ? (u, v) => { const p = f(u, v); p[2] += z; return p; } : f, w, h, nu: o.nu || 1, nv: o.nv || 1, d: o.d || 36, street: !!o.street, two: !!o.two }); };
  const quad = (m, a, b, c, o) => sheet(m, (u, v) => [a[0] + b[0] * u + c[0] * v, a[1] + b[1] * u + c[1] * v, a[2] + b[2] * u + c[2] * v], Math.hypot(...b), Math.hypot(...c), o);
  // box by centre; skip lists faces nobody sees: l r t b f k
  const box = (m, x, y, z, w, h, d, skip = 'b', o) => {
    const X = x - w / 2, Y = y - h / 2, Z = z - d / 2, q = (k, a, b, c) => skip.includes(k) || quad(m, a, b, c, o);
    q('f', [X, Y, Z + d], [w, 0, 0], [0, h, 0]); q('k', [X + w, Y, Z], [-w, 0, 0], [0, h, 0]); q('r', [X + w, Y, Z + d], [0, 0, -d], [0, h, 0]); q('l', [X, Y, Z], [0, 0, d], [0, h, 0]); q('t', [X, Y + h, Z + d], [w, 0, 0], [0, 0, -d]); q('b', [X, Y, Z], [w, 0, 0], [0, 0, d]);
  };
  const turn = (m, x, y, z, prof, nu, nv, o) => sheet(m, (u, v) => { const [r, h] = prof(v), a = u * TAU; return [x + r * Math.sin(a), y + h, z + r * Math.cos(a)]; }, o.w, o.h, { ...o, nu, nv }); // lathe
  const pole = (m, a, b, r, o = {}) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), T = D.clone().normalize(), N = new THREE.Vector3(Math.abs(T.y) > .9 ? 1 : 0, Math.abs(T.y) > .9 ? 0 : 1, 0).cross(T).normalize(), M = T.clone().cross(N); sheet(m, (u, v) => { const q = u * TAU, c = Math.cos(q) * r, s = Math.sin(q) * r; return [A.x + N.x * c + M.x * s + D.x * v, A.y + N.y * c + M.y * s + D.y * v, A.z + N.z * c + M.z * s + D.z * v]; }, .1, L, { nu: 10, nv: 1, d: 12, ...o }); };
  const { x: X, z: Z, h: H } = ROOM;
  /* room: painted boards below, cream above, a mural at the back */
  const W = 1.05; quad('floor', [-X, 0, Z], [2 * X, 0, 0], [0, 0, -2 * Z], { d: 62 }); quad('ceiling', [-X, H, -Z], [2 * X, 0, 0], [0, 0, 2 * Z], { d: 30 });
  quad('cream', [-X, W, Z], [0, 0, -2 * Z], [0, H - W, 0], { d: 46 }); quad('cream', [X, W, -Z], [0, 0, 2 * Z], [0, H - W, 0], { d: 46 }); quad('boards', [-X, 0, Z], [0, 0, -2 * Z], [0, W, 0], { d: 46 }); quad('boards', [X, 0, -Z], [0, 0, 2 * Z], [0, W, 0], { d: 46 });
  quad('mural', [-X, W, -Z], [2 * X, 0, 0], [0, H - W, 0], { d: 50 }); quad('boards', [-X, 0, -Z], [2 * X, 0, 0], [0, W, 0], { d: 50 });
  box('trim', 0, W, -Z + .015, 2 * X, .06, .03, 'k'); box('trim', 0, .07, -Z + .012, 2 * X, .14, .024, 'bk'); box('trim', 0, H - .05, -Z + .04, 2 * X, .1, .08, 'tk'); for (const s of [-1, 1]) { const k = 'fk' + (s > 0 ? 'r' : 'l'); box('trim', s * (X - .015), W, 0, .03, .06, 2 * Z, k); box('trim', s * (X - .012), .07, 0, .024, .14, 2 * Z, 'b' + k); box('trim', s * (X - .04), H - .05, 0, .08, .1, 2 * Z, 't' + k); }
  for (let i = 0; i < 5; i++) box('wood', 0, H - .07, lerp(-4, 4, i / 4), 2 * X, .14, .16, 'tlr', { d: 30 });
  /* shopfront */
  const gx = .8, wx0 = 1.2, wx1 = 4.1, wy0 = .5, wy1 = 2.72, zi = Z, zo = Z + .32, top = H + .6;
  const face = (m, z, out, d, st) => { const q = (x0, x1, y0, y1) => out ? quad(m, [x0, y0, z], [x1 - x0, 0, 0], [0, y1 - y0, 0], { d, street: st }) : quad(m, [x1, y0, z], [x0 - x1, 0, 0], [0, y1 - y0, 0], { d, street: st }); const e = out ? 5 : X; q(-e, e, wy1, out ? top : H); for (const s of [-1, 1]) { const a = (p, r2) => s > 0 ? [p, r2] : [-r2, -p]; q(...a(wx0, wx1), 0, wy0); q(...a(wx1, e), 0, wy1); q(...a(gx, wx0), 0, wy1); } };
  face('cream', zi, false, 40); face('shopfront', zo, true, 40, true);
  const reveal = (x0, x1, y0, y1, door) => { const d = zo - zi, o = { d: 40 }; quad('shopfront', [x0, y0, zo], [0, 0, -d], [0, y1 - y0, 0], o); quad('shopfront', [x1, y0, zi], [0, 0, d], [0, y1 - y0, 0], o); quad('shopfront', [x0, y1, zi], [x1 - x0, 0, 0], [0, 0, d], o); quad(door ? 'stone' : 'shopfront', [x0, y0 + (door ? .004 : 0), zo], [x1 - x0, 0, 0], [0, 0, -d], o); };
  reveal(-gx, gx, 0, wy1, 1); for (const s of [-1, 1]) reveal(s > 0 ? wx0 : -wx1, s > 0 ? wx1 : -wx0, wy0, wy1);
  const so = { street: true, d: 30 };
  box('shopfront', 0, 3.0, zo + .03, 10, .05, .06, 'k', so); box('mustard', 0, 3.86, zo + .11, 10.2, .1, .22, 'k', so); box('brass', 0, wy1 + .03, zo + .015, 2 * wx1, .025, .03, 'k', so);
  for (const x of [-4.55, -1, 1, 4.55]) { const w = Math.abs(x) > 2 ? .6 : .22; box('shopfront', x, 1.35, zo + .025, w, 2.7, .05, 'kb', so); box('mustard', x, 1.45, zo + .053, w * .55, 1.9, .006, 'k', so); box('shopfront', x, .16, zo + .045, w + .06, .32, .09, 'kb', so); }
  for (const s of [-1, 1]) { const cx = s * (wx0 + wx1) / 2, w = wx1 - wx0; for (const x of [s * wx0 + s * .02, s * wx1 - s * .02]) box('brass', x, (wy0 + wy1) / 2, zo - .16, .035, wy1 - wy0, .05, '', { d: 14 }); for (const y of [wy0 + .02, wy1 - .02]) box('brass', cx, y, zo - .16, w, .035, .05, '', { d: 14 }); box('white', cx, .24, 4.55, w, .48, .85, 'bf', { d: 50 });
    // a striped awning over each window
    for (let i = 0; i < 10; i++) sheet(i % 2 ? 'white' : 'coral', (u, v) => [cx - w / 2 - .1 + (i + u) / 10 * (w + .2), 3.0 - .62 * v + (v > .86 ? .03 * Math.sin(u * Math.PI) : 0), zo + .06 + 1.05 * Math.min(v / .86, 1)], w / 10, 1.2, { nu: 4, nv: 7, d: 14, two: true, street: true }); }
  /* shelves along both walls, each bay with its own colour */
  const { d, z0, bays, tops } = SHELF, up = 2.06;
  for (const s of [-1, 1]) { const x = s * (X - d / 2), k = s > 0 ? 'r' : 'l';
    for (let i = 0; i <= bays; i++) box('white', x - s * .007, up / 2, z0 - i, d - .014, up, .03, 'b' + k, { d: 40 });
    for (let i = 0; i < bays; i++) { const z = z0 - i - .5, m = PAINT[(i + (s > 0 ? 2 : 0)) % 5]; s > 0 ? quad(m, [X - .012, 0, z - .485], [0, 0, .97], [0, up, 0], { d: 50 }) : quad(m, [-X + .012, 0, z + .485], [0, 0, -.97], [0, up, 0], { d: 50 }); for (const t of [...tops, up - .005]) box('white', x - s * .007, t - .015, z, d - .014, .03, .97, 'fk' + k, { d: 50 }); box('white', s * (X - d + .012), .055, z, .02, .11, .97, 'bfk' + k, { d: 30 }); }
    box(s > 0 ? 'mustard' : 'coral', s * (X - d + .01), up + .06, z0 - bays / 2, .03, .13, bays + .03, 'b', { d: 40 }); }
  /* wrapped presents on top */
  { const R = rng(8); for (const s of [-1, 1]) for (let z = z0 - .3; z > z0 - bays + .2; z -= .36 + R() * .3) { const h = .14 + R() * .16, w = .16 + R() * .12, m = PAINT[R() * 5 | 0], q = PAINT[R() * 5 | 0], x = s * (X - .17); box(m, x, up + h / 2, z, .22, h, w, 'b', { d: 24 }); box(q === m ? 'white' : q, x, up + h / 2, z, .224, h + .004, .03, 'b', { d: 14 }); } }
  /* train table: grass, track, a hill with a tunnel, little houses */
  { const { x, z, w, d: D, y } = TABLE; box('wood', x, y - .05, z, w, .1, D, '', { d: 60 }); quad('grass', [x - w / 2 + .04, y + .002, z + D / 2 - .04], [w - .08, 0, 0], [0, 0, -D + .08], { d: 80 }); for (const s of [-1, 1]) { box('wood', x, y + .015, z + s * (D / 2 - .02), w, .05, .04, 'b', { d: 40 }); box('wood', x + s * (w / 2 - .02), y + .015, z, .04, .05, D - .08, 'bfk', { d: 40 }); for (const t of [-1, 1]) box('wood', x + s * (w / 2 - .08), (y - .1) / 2, z + t * (D / 2 - .08), .08, y - .1, .08, 'tb', { d: 30 }); } box('wood', x, .16, z, w - .2, .03, D - .2, '', { d: 40 });
    sheet('ballast', (u, v) => { const [a, b, h] = rail(u * LOOP); const q = (.5 - v) * .115; return [x + a - Math.cos(h) * q, y + .006, z + b + Math.sin(h) * q]; }, LOOP, .115, { nu: 90, nv: 1, d: 60 });
    const n = 64; for (let i = 0; i < n; i++) { const [a, b, h] = rail(i / n * LOOP); sheet('dark', (u, v) => { const q = (u - .5) * .085, r = (.5 - v) * .018; return [x + a - Math.cos(h) * q + Math.sin(h) * -r, y + .012, z + b + Math.sin(h) * q - Math.cos(h) * r]; }, .085, .018, { d: 30 }); }
    for (const g of [-1, 1]) sheet('steel', (u, v) => { const [a, b, h] = rail(u * LOOP), q = g * .025 + (v < .34 ? -.0025 : v > .66 ? .0025 : v < .5 ? -.0025 : .0025); return [x + a - Math.cos(h) * q, y + (v < .2 || v > .8 ? .012 : .019), z + b + Math.sin(h) * q]; }, LOOP, .02, { nu: 90, nv: 3, d: 40 });
    // a grassy hill over the back straight, with a real tunnel through it
    { const cx = x - .12, cz = z - TRACK.r, L = .24, A = q => [Math.cos(q), Math.sin(q)], out = q => { const [c, h] = A(q); return [c * .15 * (1 + .05 * Math.sin(q * 5)), h * .185 * (1 + .04 * Math.sin(q * 7 + 1))]; }, inn = q => { const [c, h] = A(q); return [c * .052, h ** .7 * .1]; };
      sheet('grass', (u, v) => { const [c, h] = out((1 - v) * Math.PI), k = 1 - .12 * Math.abs(2 * u - 1) ** 3; return [cx + (2 * u - 1) * L * (1 - .12 * h * 5.4 * Math.abs(2 * u - 1)), y + Math.max(0, h) * k, cz - c * k]; }, .48, .5, { nu: 14, nv: 22, d: 60, two: true });
      sheet('black', (u, v) => { const [c, h] = inn(v * Math.PI); return [cx + (2 * u - 1) * L * .97, y + Math.max(0, h), cz - c]; }, .46, .26, { nu: 4, nv: 14, d: 40, two: true });
      for (const s of [-1, 1]) sheet('ballast', (u, v) => { const q = (s > 0 ? u : 1 - u) * Math.PI, [a, b] = inn(q), [c, h] = out(q); const H2 = lerp(Math.max(0, b), Math.max(0, h) * .9, v); return [cx + s * L * (1 - .12 * Math.max(0, lerp(b, h, v)) * 5.4), y + H2, cz + lerp(a, c * .9, v) * 1]; }, .5, .1, { nu: 24, nv: 3, d: 60, two: true }); }
    const R = rng(4); for (let i = 0; i < 6; i++) { const [X0, Z0] = [[-.42, .1], [-.16, -.06], [.08, .14], [.3, -.14], [.5, .1], [.62, -.1]][i].map((q, k) => q + [x, z][k]), h = .07 + .03 * R(), m = PAINT[i % 5]; box(m, X0, y + h / 2, Z0, .08, h, .07, 'b', { d: 40 }); for (const s of [-1, 1]) sheet('clay', (u, v) => [X0 + (u - .5) * .1 * s, y + h - .006 + .045 * v, Z0 + s * .046 * (1 - v)], .1, .06, { d: 40, two: true }); box('white', X0, y + h * .4, Z0 + .036, .02, .035, .002, 'k', { d: 30 }); }
    for (let i = 0; i < 16; i++) { const a = R() * TAU, X0 = x + (i < 9 ? Math.sign(R() - .5) * lerp(.93, .97, R()) : lerp(-.4, .6, R())), Z0 = z + (i < 9 ? lerp(-.55, .55, R()) : Math.sign(R() - .5) * .57), h = .07 + .05 * R(); turn('leafp', X0, y, Z0, v => v < .12 ? [.006, v / .12 * .02] : [.034 * (1 - (v - .12) / .88) * (1 + .2 * Math.sin(v * 26)) + .001, .02 + (v - .12) / .88 * h], 10, 12, { w: .16, h: .12, d: 40 }); } }
  /* rug */
  for (let i = 0; i < 6; i++) { const r0 = RUG.r * i / 6, r1 = RUG.r * (i + 1) / 6, m = ['mustard', 'white', 'coral', 'white', 'sky', 'leafp'][i]; sheet(m, (u, v) => { const a = u * TAU, r = lerp(r1, r0 + .0001, v); return [RUG.x + r * Math.sin(a), .008, RUG.z + r * Math.cos(a)]; }, TAU * r1, RUG.r / 6, { nu: 112, nv: 1, d: 44 }); } sheet('leafp', (u, v) => { const a = u * TAU; return [RUG.x + RUG.r * Math.sin(a), .008 * v, RUG.z + RUG.r * Math.cos(a)]; }, 7, .01, { nu: 112, d: 10 });
  /* counter, music bench, steps for the bears, ball crate */
  { const [a, b] = COUNTER.x, [c, e] = COUNTER.z, y = COUNTER.y, cx = (a + b) / 2, cz = (c + e) / 2; box('boards', cx, (y - .05) / 2, cz, b - a - .04, y - .05, e - c - .04, 'bt', { d: 46 }); box('wood', cx, y - .025, cz, b - a, .05, e - c, '', { d: 70 }); box('mustard', a + .012, y - .1, cz, .02, .06, e - c - .02, 'r', { d: 30 }); }
  { const { x, z, w, d: D, y } = MUSIC; box('wood', x, y - .025, z, w, .05, D, '', { d: 60 }); for (const s of [-1, 1]) box('sky', x + s * (w / 2 - .06), (y - .05) / 2, z, .06, y - .05, D - .08, 'bt', { d: 40 }); box('sky', x, y * .45, z - D / 2 + .06, w - .18, .2, .03, 'lr', { d: 40 }); }
  STEPS.forEach(([z, h, w], i) => box(['coral', 'mustard', 'sky'][i], 0, h / 2, z - .01 * i, 2 * w, h, .36, 'bk', { d: 54 }));
  { const { x, z, w, d: D, h } = CRATE; box('wood', x, .02, z, w, .04, D, 'b', { d: 40 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = .09 + i * .14; box('wood', x + s * w / 2, y, z, .025, .11, D, '', { d: 34 }); box('wood', x, y, z + s * D / 2, w, .11, .025, '', { d: 34 }); } for (const s of [-1, 1]) for (const t of [-1, 1]) box('dark', x + s * (w / 2 - .03), h / 2, z + t * (D / 2 - .03), .04, h, .04, 'b', { d: 24 }); }
  /* hanging lamps */
  SHADES.forEach(([x, y, z], i) => { turn(PAINT[i % 5], x, y, z, v => [.045 + .16 * Math.sin(v * 1.45) ** .8, .17 * Math.cos(v * 1.5)], 36, 10, { w: .9, h: .26, d: 30, two: true }); pole('black', [x, y + .16, z], [x, H, z], .005, { nu: 6 }); });
  return S;
}

export function layout(sheets, size) {
  const list = sheets.map((s, i) => { const d = s.street ? Math.min(s.d, 14 + 16 * (s.near ? 1 : 0)) : s.d; return { i, w: clamp(Math.round(s.w * d) + 1, 3, 1000), h: clamp(Math.round(s.h * d) + 1, 3, 1000) }; }), out = [];
  list.sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0; for (const r of list) { if (x + r.w > size) { x = 0; y += row; row = 0; } out[r.i] = { x, y, w: r.w, h: r.h, leaf: r.leaf }; x += r.w; row = Math.max(row, r.h); }
  out.used = y + row; return out;
}

