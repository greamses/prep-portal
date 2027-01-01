// Where everything is kept in the shop.
import { ITEMS, LOOKS, SIZES, byId, GROWN } from './catalog.js';
import { ROOM, RAIL, RAILS, PLINTH, FIT, NOOKS, NEXT } from './world.js';
export const lift = it => it.slot === 'bottom' ? .60 : it.id === 'gown' ? .32 : it.cut === 'cami' || it.id === 'slip' ? .265 : .245; // how high each cut hangs
const SWIM = i => i.cut === 'swimsuit' || i.cut === 'bikini';
export function railSlots() {
  const S = [], side = (list, s) => list.forEach((item, b) => {
    const z = RAIL.z0 + .5 - (b / 4 | 0) * 3 - .38 - (b % 4) * .745; let n = 0; // four kinds between two end panels
    item.cols.forEach((c, ci) => ['S', 'M', 'L'].forEach((size, k) => { const first = n === 0; S.push({ item, ci, size, s, x: s * (ROOM.x - RAIL.off), y: lift(item), z: z + .312 - n * .078, ry: (s > 0 ? Math.PI : 0) + (first ? -.42 * s * 1 : (Math.sin(n * 7.1 + b * 3) * .07)), bay: b }); n++; }));
  });
  for (const K of RAILS) { let k = 0; const list = K.items.map(id => byId[id]), z = K.men ? ['S', 'M', 'L'] : ['6-7', '10-11'], all = list.reduce((n, i) => n + i.cols.length, 0) * z.length - 1; for (const item of list) item.cols.forEach((c, ci) => z.forEach(size => { S.push({ item, ci, size, s: 1, rail: K, kid: !K.men, x: K.x, y: 0, z: K.z1 - .1 - (K.z1 - K.z0 - .2) * k / all, ry: (K.x === 14.5 ? 0 : Math.PI) * !!K.men + Math.sin(k * 7.1) * .06, bay: 0 }); k++; })); }
  const own = i => !i.kit && !i.home && i.who !== 'kids' && i.who !== 'men'; side([...ITEMS.filter(i => i.slot === 'top'), ...ITEMS.filter(i => i.slot === 'outer' || SWIM(i))].filter(own), -1); side([...ITEMS.filter(i => i.slot === 'bottom'), ...ITEMS.filter(i => i.slot === 'dress' && !SWIM(i))].filter(own), 1); return S;
}
export function shelfSlots() { // the rooms off the hall: a column for each thing, a row for each colour
  const S = [];
  const all = { ...NOOKS, ...NEXT }; for (const k in all) for (const r of all[k].racks) r.items.forEach((id, i) => { const item = byId[id], u = r.from + (r.to - r.from) * (i + .5) / r.items.length; if (item.slot === 'under' && !GROWN) return; item.cols.forEach((c, ci) => { const p = r.at + r.dir * (r.depth * .52), y = r.rows[r.rows.length - 1 - ci] + .001; S.push({ item, ci, room: k, y, ...(r.axis === 'z' ? { x: u, z: p, ry: r.dir > 0 ? 0 : Math.PI } : { x: p, z: u, ry: r.dir * Math.PI / 2 }) }); }); });
  return S;
}
const look = (k, x, y, z, ry, style) => ({ ...LOOKS[k], x, y, z, ry, style });
export const figures = [
  look('windowL', -3.1, .48, 6.5, .12, 1), look('windowR', 3.1, .48, 6.5, -.12, 2),
  look('kidA', 7.75, .46, 6.5, .2, 1), look('kidB', 12.05, .46, 6.5, -.2, 2),
  look('centreA', -1.75, 0, 1.0, .35, 1), look('centreB', 18.0, 0, 5.0, .35, 0), look('menA', 16.3, .46, 6.45, .15, 0), look('menC', 21.9, .46, 6.45, -.15, 2), look('centreD', 1.75, 0, .9, -.35, 0), look('centreC', -2.6, 0, -.9, .5, 1),
  ...['slim', 'mid', 'curvy', 'mid'].map((b, i) => ({ body: b, skin: [0, 1, 4, 2][i], style: [1, 0, 2, 0][i], wear: [], x: -1.5 + i, y: PLINTH.y, z: PLINTH.z, ry: 0, free: true })),
  // the pair in the dressing room, turned a little to the window
  { ...look('her', FIT.stand.x - .58, FIT.stand.y, FIT.stand.z, -.16, 0), free: true }, { ...look('her2', FIT.stand.x + .58, FIT.stand.y, FIT.stand.z, -.2, 2), free: true },
  { ...look('him', 20.7, 0, 1.75, -.2, 2), free: true },
];
