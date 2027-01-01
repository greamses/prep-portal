// The fairground after dark: lamp posts along the paths, bulbs on strings between them, and round the rides.
import * as THREE from 'three';
import { Kit, sunny, lathe, ball, wire, at } from './things.js';
import { ROUND, WHEEL, DODGE } from './world.js';
import { lampAt, lampPost, bulbs, WARM, WHITE } from '../shared/night.js';
const POSTS = [[-9.5, -18], [.5, -18], [8, -19.5], [2, -11], [-11.5, -10.5], [5, -4.5], [-10, -1.5], [10, 0], [-8.5, 6], [.5, 7.5], [8, 9]], H = 3.4, LINKS = [[0, 1], [1, 2], [1, 3], [3, 5], [0, 4], [4, 6], [5, 7], [6, 8], [5, 9], [9, 10], [8, 9]], GAY = [[1, .62, .28], [1, .3, .2], [.35, .8, .4], [.35, .6, 1], [1, .5, .75]];
for (const [x, z] of POSTS) lampAt(x, H, z, 11, WARM, 1.05, .8); lampAt(ROUND.x, 3.2, ROUND.z, 9.5, WARM, 1.5, 0); lampAt(WHEEL.x, 6, WHEEL.z - 3, 17, [1, .75, .6], 1, 0); for (const x of [DODGE.x0 + 2.5, DODGE.x1 - 2.5]) lampAt(x, 3, (DODGE.z0 + DODGE.z1) / 2, 8, WHITE, 1.3, 0);
export const LIGHTPOLES = POSTS.map(([x, z]) => [x - .07, x + .07, z - .07, z + .07]);
export function lights(root) { const G = new THREE.Group(), k = new Kit(), post = lampPost(H), L = []; for (const [x, z] of POSTS) post(k, x, 0, z);
  for (const [a, b] of LINKS) { const p = POSTS[a], q = POSTS[b], l = Math.hypot(p[0] - q[0], p[1] - q[1]), n = Math.round(l / .62), y = t => H + .02 - 4 * t * (1 - t) * Math.min(.55, l * .05), P = t => [p[0] + (q[0] - p[0]) * t, y(t), p[1] + (q[1] - p[1]) * t]; k.add(wire([0, .2, .4, .6, .8, 1].map(P), .006, 20, 4), '#1b1d1f', { rough: .7 }); for (let i = 1; i < n; i++) { const e = P(i / n); L.push([e[0], e[1] - .05, e[2], ...GAY[0]]); k.add(ball(.022, 8), '#efe3c6', { rough: .3 }, at(e[0], e[1] - .045, e[2])); } }
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; L.push([ROUND.x + Math.sin(a) * (ROUND.r + .06), ROUND.roof - .06, ROUND.z + Math.cos(a) * (ROUND.r + .06), ...GAY[i % 2 ? 0 : 1]]); }
  for (let i = 0; i < 84; i++) { const a = i / 84 * Math.PI * 2; for (const s of [-1, 1]) L.push([WHEEL.x + Math.sin(a) * WHEEL.r, WHEEL.y + Math.cos(a) * WHEEL.r, WHEEL.z + s * (WHEEL.half + .05), ...GAY[(i / 6 | 0) % 5]]); }
  for (let i = 0; i < 48; i++) { const t = i / 48 * 4, s = t | 0, f = t - s, w = [[f, 0], [1, f], [1 - f, 1], [0, 1 - f]][s]; L.push([DODGE.x0 + (DODGE.x1 - DODGE.x0) * w[0], DODGE.roof - .05, DODGE.z0 + (DODGE.z1 - DODGE.z0) * w[1], ...GAY[3]]); }
  const m = new THREE.Mesh(k.geo(), sunny()); m.name = 'lampposts'; G.add(m, bulbs(L, .06)); root.add(G); return G; }
