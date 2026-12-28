// Where everything is kept in the shop.
import { ITEMS, LOOKS, SIZES, byId } from './catalog.js';
import { ROOM, RAIL, KIDRAIL, PLINTH, FIT, NOOKS } from './world.js';
export const lift = it => it.slot === 'bottom' ? .60 : it.id === 'gown' ? .32 : it.cut === 'cami' || it.id === 'slip' ? .265 : .245; // how high each cut hangs
export function railSlots() {
  const S = [], side = (list, s) => list.forEach((item, b) => {
    const z = RAIL.z0 - b * RAIL.step; let n = 0;
    item.cols.forEach((c, ci) => ['S', 'M', 'L'].forEach((size, k) => { const first = n === 0; S.push({ item, ci, size, s, x: s * (ROOM.x - RAIL.off), y: lift(item), z: z + .33 - n * .078, ry: (s > 0 ? Math.PI : 0) + (first ? -.42 * s * 1 : (Math.sin(n * 7.1 + b * 3) * .07)), bay: b }); n++; }));
  });
  const KR = KIDRAIL; let k = 0; const kids = ITEMS.filter(i => i.who === 'kids'), all = kids.reduce((n, i) => n + i.cols.length, 0) * 2 - 1; for (const item of kids) item.cols.forEach((c, ci) => ['6-7', '10-11'].forEach(size => { S.push({ item, ci, size, s: 1, kid: true, x: KR.x, y: 0, z: KR.z1 - .1 - (KR.z1 - KR.z0 - .2) * k / all, ry: Math.sin(k * 7.1) * .06, bay: 0 }); k++; }));
  const own = i => i.who !== 'kids'; side([...ITEMS.filter(i => i.slot === 'top'), ...ITEMS.filter(i => i.slot === 'outer')].filter(own), -1); side([...ITEMS.filter(i => i.slot === 'bottom'), ...ITEMS.filter(i => i.slot === 'dress')].filter(own), 1); return S;
}
export function shelfSlots() { // the rooms off the hall: a column for each thing, a row for each colour
  const S = [];
  for (const k in NOOKS) for (const r of NOOKS[k].racks) r.items.forEach((id, i) => { const item = byId[id], u = r.from + (r.to - r.from) * (i + .5) / r.items.length; item.cols.forEach((c, ci) => { const p = r.at + r.dir * (r.depth * .52), y = r.rows[r.rows.length - 1 - ci] + .001; S.push({ item, ci, room: k, y, ...(r.axis === 'z' ? { x: u, z: p, ry: r.dir > 0 ? 0 : Math.PI } : { x: p, z: u, ry: r.dir * Math.PI / 2 }) }); }); });
  return S;
}
const look = (k, x, y, z, ry, style) => ({ ...LOOKS[k], x, y, z, ry, style });
export const figures = [
  look('windowL', -3.1, .48, 6.5, .12, 1), look('windowR', 3.1, .48, 6.5, -.12, 2),
  look('kidA', -2.15, .48, 6.45, .3, 1), look('kidB', 2.2, .48, 6.45, -.3, 2),
  look('centreA', -1.75, 0, 1.0, .35, 1), look('centreB', 1.75, 0, .9, -.35, 0), look('centreC', -2.6, 0, -.9, .5, 1),
  ...['slim', 'mid', 'curvy', 'broad'].map((b, i) => ({ body: b, skin: [0, 1, 4, 2][i], style: [1, 0, 2, 0][i], wear: [], x: -1.5 + i, y: PLINTH.y, z: PLINTH.z, ry: 0, free: true })),
  // the pair in the dressing room, turned a little to the window
  { ...look('her', FIT.stand.x - .58, FIT.stand.y, FIT.stand.z, -.16, 0), free: true, fits: 'women' }, { ...look('him', FIT.stand.x + .58, FIT.stand.y, FIT.stand.z, -.2, 2), free: true, fits: 'men' },
];
