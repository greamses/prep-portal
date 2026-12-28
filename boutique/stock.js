// Where everything is kept in the shop.
import { ITEMS, LOOKS, SIZES } from './catalog.js';
import { ROOM, RAIL, PLINTH, FIT } from './world.js';
export const lift = it => it.slot === 'bottom' ? .60 : it.id === 'gown' ? .32 : it.cut === 'cami' || it.id === 'slip' ? .265 : .245; // how high each cut hangs
export function railSlots() {
  const S = [], side = (list, s) => list.forEach((item, b) => {
    const z = RAIL.z0 - b * RAIL.step; let n = 0;
    item.cols.forEach((c, ci) => ['S', 'M', 'L'].forEach((size, k) => { const first = n === 0; S.push({ item, ci, size, s, x: s * (ROOM.x - RAIL.off), y: lift(item), z: z + .33 - n * .078, ry: (s > 0 ? Math.PI : 0) + (first ? -.42 * s * 1 : (Math.sin(n * 7.1 + b * 3) * .07)), bay: b }); n++; }));
  });
  side([...ITEMS.filter(i => i.slot === 'top'), ...ITEMS.filter(i => i.slot === 'outer')], -1); side([...ITEMS.filter(i => i.slot === 'bottom'), ...ITEMS.filter(i => i.slot === 'dress')], 1); return S;
}
export function shelfSlots() { // shoes left, hats and bags right
  const S = [], ys = [1.505, 1.035, .565, 1.975].map(y => y + .001);
  const row = (it, s, y) => it.cols.forEach((c, ci) => S.push({ item: it, ci, s, x: s * (ROOM.x - .2), y, z: -4.8 - ci * .65, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }));
  ITEMS.filter(i => i.slot === 'shoes').forEach((it, i) => row(it, -1, [1.505, 1.035, .565, 1.975][i])); [...ITEMS.filter(i => i.slot === 'hat'), ...ITEMS.filter(i => i.slot === 'bag')].forEach((it, i) => row(it, 1, [1.505, 1.975, .565, 1.035][i])); return S;
}
const look = (k, x, y, z, ry, style) => ({ ...LOOKS[k], x, y, z, ry, style });
export const figures = [
  look('windowL', -3.1, .48, 6.5, .12, 1), look('windowR', 3.1, .48, 6.5, -.12, 2),
  look('centreA', -1.75, 0, 1.0, .35, 1), look('centreB', 1.75, 0, .9, -.35, 0), look('centreC', -2.6, 0, -.9, .5, 1),
  ...['slim', 'mid', 'curvy', 'broad'].map((b, i) => ({ body: b, skin: [0, 1, 4, 2][i], style: [1, 0, 2, 0][i], wear: [], x: -1.5 + i, y: PLINTH.y, z: PLINTH.z, ry: 0, free: true })),
  // the pair in the dressing room, turned a little to the window
  { ...look('her', FIT.stand.x - .58, FIT.stand.y, FIT.stand.z, -.16, 0), free: true, fits: 'women' }, { ...look('him', FIT.stand.x + .58, FIT.stand.y, FIT.stand.z, -.2, 2), free: true, fits: 'men' },
];
