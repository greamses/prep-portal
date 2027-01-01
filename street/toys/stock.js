// What stands where when the shop opens.
import { KINDS, RED, YEL, BLU, GRN, ORA, PUR } from './toys.js';
import { SHELF, ROOM, STEPS, CRATE, RUG } from './world.js';
import { rng } from './util.js';
const TINTS = { beach: [RED, BLU, GRN, PUR], block: [RED, BLU, GRN, ORA, PUR, YEL], car: [RED, BLU, GRN, ORA], robot: ['#c94b3a', '#3d7fb0', '#5d9c72', '#d9a23a'], top: [RED, BLU, GRN, PUR], duck: ['#f6bd22', '#f6bd22', '#f29bb0', '#7cc4d8'], teddy: ['#b57a45', '#7b4a2c', '#d9b382', '#a8805c'], drum: [RED, BLU, GRN], plane: [RED, BLU, GRN, YEL], rings: ['#ffffff'], danfo: ['#ffffff'], foot: ['#ffffff'] };
export function openingStock() {
  const L = [], n = {}, R = rng(12), put = (k, x, y, z, ry = 0, o = {}) => { const i = n[k] = (n[k] || 0) + 1, K = KINDS[k], h = K.box ? K.box[1] / 2 : K.r; L.push({ k, x, y: y + h + .001, z, ry, tint: TINTS[k][(i * 7 + (i >> 2)) % TINTS[k].length], cell: k === 'block' ? o.cell ?? (i * 5) % 26 : 0, ...o }); };
  const rows = [['beach', 'foot', 'drum', 'beach', 'danfo', 'foot', 'drum'], ['robot', 'car', 'danfo', 'plane', 'robot', 'car', 'danfo'], ['duck', 'block', 'top', 'car', 'duck', 'block', 'top'], ['rings', 'duck', 'plane', 'top', 'rings', 'duck', 'plane']], many = { beach: 2, foot: 3, drum: 3, danfo: 3, car: 3, plane: 2, robot: 4, duck: 5, top: 5, rings: 4 };
  for (const s of [-1, 1]) for (let i = 0; i < SHELF.bays; i++) rows.forEach((row, t) => { const k = row[(i + (s > 0 ? 3 : 0)) % 7], y = SHELF.tops[t], cz = SHELF.z0 - i - .5, x = s * (ROOM.x - .2), face = -s * Math.PI / 2;
    if (k === 'block') { const w = s > 0 ? 'PLAY' : 'TOYS'; [...w].forEach((c, j) => put('block', x - s * .03, y, cz + s * (j - 1.5) * .115, face, { cell: c.charCodeAt(0) - 65 })); return; }
    const m = many[k]; for (let j = 0; j < m; j++) put(k, x - s * (k === 'duck' || k === 'top' ? (j % 2) * .07 : .02), y, cz + (j - (m - 1) / 2) * (.88 / m), face + (k === 'danfo' || k === 'car' ? s * .75 : k === 'plane' ? s * .3 : (R() - .5) * .3)); });
  STEPS.forEach(([z, h]) => { for (let i = 0; i < 4; i++) put('teddy', (i - 1.5) * .62, h, z + .05, (R() - .5) * .25); });
  for (const [k, x, y, z] of [['foot', -.2, .04, -.15], ['beach', .22, .04, -.15], ['foot', .2, .04, .22], ['foot', -.24, .04, .2], ['beach', 0, .3, .02]]) put(k, CRATE.x + x, y, CRATE.z + z);
  for (const [k, x, r] of [['danfo', -3.4, .6], ['teddy', -2.75, .15], ['robot', -2.1, .2], ['plane', 2.05, -.5], ['teddy', 2.8, -.1], ['rings', 3.5, 0]]) put(k, x, .48, 4.62, r);
  // things already out to play with
  let c = 0; for (const [r, m] of [[0, 3], [1, 2], [2, 1]]) for (let j = 0; j < m; j++) put('block', RUG.x + .45 + (j - (m - 1) / 2) * .1, .009 + r * .0905, RUG.z - .35, 0, { cell: [0, 1, 2, 3, 4, 5][c++] });
  put('foot', RUG.x - .5, .009, RUG.z - .1); put('danfo', RUG.x - .1, .009, RUG.z + .4, .9); return L; }
