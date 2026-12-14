/* CARDBOARD: the shapes that are cut out of it, where they fold, and following a pencil
   line with a blade. Shared by everything made in the workshop. Lengths are centimetres.

   A piece is one of
     { w, d }                 a flat sheet, w along, d across
     { w, d, h, net: true }   a box cut flat: its middle and four sides (h) to fold up
     { w, h, tube: true }     a square tube cut flat: four panels side by side, each w wide
     { r, two: true }         two circles */

export const CARD = 0.3; // how thick the cardboard is

const ring = (cx, cz, r, n = 72) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
const rect = (x, z) => [[-x, -z], [x, -z], [x, z], [-x, z]];

/** The lines to cut for a piece, each a closed loop of points on the sheet. */
export function outlinesOf(p) {
  if (p.two) { const gap = Math.max(3.4, p.r + 0.7); return [ring(-gap, 0, p.r), ring(gap, 0, p.r)]; }
  if (p.tube) return [rect(p.w * 2, p.h / 2)];
  if (!p.net) return [rect(p.w / 2, p.d / 2)];
  const x = p.w / 2, z = p.d / 2, h = p.h;
  return [[[-x, -z - h], [x, -z - h], [x, -z], [x + h, -z], [x + h, z], [x, z], [x, z + h], [-x, z + h], [-x, z], [-x - h, z], [-x - h, -z], [-x, -z]]];
}
/** Where a piece is to be folded: [from, to]. */
export function foldsOf(p) {
  if (p.tube) return [-1, 0, 1].map((k) => [[k * p.w, -p.h / 2], [k * p.w, p.h / 2]]);
  if (!p.net) return [];
  const x = p.w / 2, z = p.d / 2;
  return [[[-x, -z], [x, -z]], [[x, -z], [x, z]], [[x, z], [-x, z]], [[-x, z], [-x, -z]]];
}

/* The line is a row of little marks. The blade cuts the marks it passes over while it keeps
   near the line; how far it strays is remembered, and makes a rougher edge. */
export function cutLine(points, gap = 0.2) {
  const at = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / gap));
    for (let k = 0; k < n; k++) at.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
  });
  return { at, cut: new Uint8Array(at.length), last: -1, strayed: 0, marks: 0 };
}
export const cutShare = (l) => l.cut.reduce((a, b) => a + b, 0) / l.cut.length;
/** The blade is at (x, z). reach: how far from the line it may wander. → true if it cut something. */
export function cutTo(l, x, z, reach) {
  let best = -1, far = reach;
  l.at.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < far) { far = d; best = i; } });
  if (best < 0) { l.last = -1; return false; }
  const n = l.at.length, was = l.last;
  l.strayed += far;
  l.marks++;
  l.last = best;
  let did = false;
  const mark = (i) => { const k = (i + n) % n; if (!l.cut[k]) { l.cut[k] = 1; did = true; } };
  mark(best);
  if (was >= 0) {
    // a quick stroke leaves gaps between two looks at the blade: all it passed is cut, the short way round
    const on = (best - was + n) % n, back = (was - best + n) % n, most = 20;
    if (on <= back && on <= most) for (let k = 1; k < on; k++) mark(was + k);
    else if (back < on && back <= most) for (let k = 1; k < back; k++) mark(was - k);
  }
  return did;
}
/** 0 (ragged) to 1 (dead on the line). */
export const neatness = (l, reach) => Math.max(0, Math.min(1, 1 - (l.marks ? l.strayed / l.marks : 0) / reach));

/** How many blobs of glue a joint needs before it can be trusted. */
export const holds = (blobs, all) => blobs >= Math.ceil(all * 0.6);
