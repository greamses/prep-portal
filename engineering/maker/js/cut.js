/* CARDBOARD: the shapes that are cut out of it and where they fold. Shared by everything made in the workshop. Lengths are centimetres.

   A piece is one of
     { w, d }                 a flat sheet, w along, d across
     { w, d, h, net: true }   a box cut flat: its middle and four sides (h) to fold up
     { w, h, tube: true }     a square tube cut flat: four panels side by side, each w wide
     { r, two: true }         two circles ({ r, two: true, one: true }: just one) */

export const CARD = 0.3; // how thick the cardboard is

/* what a sheet can be made of. weight: kilograms for a square centimetre */
export const STUFF = {
  carton: { name: "Carton", say: "carton", weight: 0.0005, face: "#a9845c" },
  white: { name: "White", say: "white cardboard", weight: 0.00045, face: "#d9d4c8", core: "#b3aa98" },
  yellow: { name: "Yellow", say: "yellow art board", weight: 0.00045, face: "#d9a91f", core: "#f3e6bd" },
  red: { name: "Red", say: "red art board", weight: 0.00045, face: "#c4402f", core: "#f1d6cf" },
  blue: { name: "Blue", say: "blue art board", weight: 0.00045, face: "#4a8fd6", core: "#d5e2f0" },
  green: { name: "Green", say: "green art board", weight: 0.00045, face: "#55a868", core: "#d6ebd9" },
  foam: { name: "Foam", say: "foam board", weight: 0.00022, face: "#e3e5e6", core: "#c9ced2", foam: true },
};

const ring = (cx, cz, r, n = 72) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
const rect = (x, z) => [[-x, -z], [x, -z], [x, z], [-x, z]];

/** The lines to cut for a piece, each a closed loop of points on the sheet. */
export function outlinesOf(p) {
  if (p.one) return [ring(0, 0, p.r)];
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
