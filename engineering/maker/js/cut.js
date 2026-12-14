/* CARDBOARD: the shapes that are cut out of it and where they fold. Shared by everything made in the workshop. Lengths are centimetres.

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

/** How many blobs of glue a joint needs before it can be trusted. */
export const holds = (blobs, all) => blobs >= Math.ceil(all * 0.6);
