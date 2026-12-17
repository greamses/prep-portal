/* What the picture maps are put together from: a piece of card cut to a plan, a part, a wire.
   Used by projects.js and shelf.js. Nothing here knows about the screen. */
import { outlinesOf } from "./cut.js";
import { perfect } from "./draft.js";
import { pieceFrom } from "./cuts.js";
import { STILL, about } from "./world.js";

export const HALF = Math.PI / 2;
/** The piece of card a plan would give if it were drawn and cut without a mistake. hole: true (in the middle) or [x, z] */
export function made(plan, hole = false) {
  const { piece } = pieceFrom(outlinesOf(plan)[0], { strokes: plan.two ? [] : perfect(plan), gone: [] });
  if (hole) piece.holes.push({ x: hole[0] || 0, z: hole[1] || 0, f: 0 });
  return piece;
}
export const card = (id, plan, p, q = STILL, more = {}) => { const piece = made(plan, more.hole); if (more.stuff) piece.stuff = more.stuff; return { id, kind: "card", piece, up: piece.folds.map(() => true), p, q, ...(more.tyre ? { tyre: true } : {}) }; };
export const part = (id, kind, p, q = STILL) => ({ id, kind, p, q });
export const wire = (id, hex, a, b) => ({ id, kind: "wire", hex, ends: [{ t: a }, { t: b }], bare: [true, true] });
export const FLIP = about([0, 0, 1], Math.PI);
