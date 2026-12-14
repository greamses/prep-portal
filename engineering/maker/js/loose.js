/* CUT-OUTS ON THE MAT: a piece that has been cut free lies where it was cut until it is pushed
   out. It can be slid about, turned, flipped, copied, piled up, and drawn round on to another
   sheet. Nothing here knows about the screen. One is { id, piece, x, z, a, home }: home means it
   has not been moved out of its hole yet. Lengths are centimetres. */
import { area, ringDist, within } from "./cuts.js";
import { CARD } from "./cut.js";
import { SHEET, posed, samples } from "./draft.js";
import { about, reach, room, roundOf, settle } from "./world.js";

const r3 = (v) => Math.round(v * 1000) / 1000, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** A clean sheet of something, with whatever was lying on the mat still there. */
export const page = (stuff = "carton", loose = []) => ({ strokes: [], cuts: [], gone: [], loose, stuff, off: false });
const local = (o, p) => posed([[p[0] - o.x, p[1] - o.z]], { x: 0, z: 0, a: -o.a })[0];
export const covers = (o, p, e = 0) => { const q = local(o, p); return o.piece.faces.some((f) => within(f.poly, q) || (e > 0 && ringDist(f.poly, q) < e)) && !o.piece.cutouts.some((c) => within(c, q)); };
/** The top one under the finger. */
export const topAt = (list, p, e = 0) => [...list].reverse().find((o) => covers(o, p)) || (e ? [...list].reverse().find((o) => covers(o, p, e)) : null) || null;

const kept = new WeakMap();
function spots(piece) { // places all over it, a hair in from its edge
  if (kept.has(piece)) return kept.get(piece);
  const l = [];
  for (const { poly } of piece.faces) {
    const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), c = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (const q of poly) l.push([c[0] + (q[0] - c[0]) * 0.97, c[1] + (q[1] - c[1]) * 0.97]);
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const q = [x0 + ((x1 - x0) * i) / 8, z0 + ((z1 - z0) * j) / 8]; if (within(poly, q) && ringDist(poly, q) > 0.05) l.push(q); }
  }
  kept.set(piece, l);
  return l;
}
/** Does one lie over the other? */
export const laps = (a, b) => [[a, b], [b, a]].some(([x, y]) => posed(spots(x.piece), x).some((p) => covers(y, p)));
/** How many are under each: one number for each in the list. */
export function levels(list) { const out = []; list.forEach((o, i) => { out[i] = 0; if (!o.home) for (let j = 0; j < i; j++) if (!list[j].home && laps(o, list[j])) out[i] = Math.max(out[i], out[j] + 1); }); return out; }
/** Is any of it over the sheet? */
export const onSheet = (o) => posed(spots(o.piece), o).some(([x, z]) => Math.abs(x) < SHEET.w / 2 && Math.abs(z) < SHEET.d / 2);
/** The same shape, whichever way it has been turned? */
export function alike(a, b) {
  const look = (p) => [p.faces.length, ...p.faces.map((f) => Math.abs(area(f.poly))).sort((x, y) => y - x)], [x, y] = [look(a), look(b)];
  return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) < 0.02 * Math.max(1, v));
}

/** The pencil lines that would cut this piece out again: its outside, its folds and its holes. */
export function outline(piece) {
  const round = piece.faces.length === 1 && roundOf({ kind: "card", piece: { ...piece, holes: [] } }), s = [];
  if (round && round.rough < 0.05) s.push({ t: "circle", c: round.c, r: r3(round.r) });
  else for (const { poly } of piece.faces) {
    const folded = (a, b) => piece.folds.some((f) => [a, b].every((q) => { const L = gap(f.a, f.b), t = ((q[0] - f.a[0]) * (f.b[0] - f.a[0]) + (q[1] - f.a[1]) * (f.b[1] - f.a[1])) / (L * L); return t > -0.05 && t < 1.05 && gap(q, [f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t]) < 0.1; }));
    const edges = poly.map((a, i) => { const b = poly[(i + 1) % poly.length]; return { a, b, k: folded(a, b) ? "fold" : gap(a, b) > 0.8 ? "line" : "bit" }; }), from = edges.findIndex((e) => e.k !== "bit");
    if (from < 0) { s.push({ t: "path", p: [...poly, poly[0]] }); continue; }
    let run = null;
    const end = () => { if (run) s.push({ t: "path", p: run }); run = null; };
    for (const e of [...edges.slice(from), ...edges.slice(0, from)]) {
      if (e.k === "bit") (run ||= [e.a]).push(e.b);
      else { end(); if (e.k === "line") s.push({ t: "line", p: [e.a, e.b] }); }
    }
    end();
  }
  for (const f of piece.folds) s.push({ t: "line", p: [f.a, f.b] });
  for (const c of piece.cutouts) s.push({ t: "path", p: [...c, c[0]] });
  for (const q of [...piece.holes.filter((h) => !h.f).map((h) => [h.x, h.z]), ...piece.marks]) s.push({ t: "dot", c: q });
  return s;
}
/** …as they fall on the sheet when the piece lies on it. */
export const drawnRound = (o) => outline(o.piece).map((s) => { const to = (l) => posed(l, o).map((q) => q.map(r3)); return s.c ? { ...s, c: to([s.c])[0] } : { ...s, p: to(s.p) }; });
/** Why it cannot be drawn round here, or null. */
export function noRoom(o, sheet) {
  if (sheet.off) return "There is no sheet under it. Take a new one first: press card.";
  const pts = drawnRound(o).flatMap((s) => (s.t === "dot" ? [s.c] : samples(s, 0.3)));
  if (pts.some(([x, z]) => Math.abs(x) > SHEET.w / 2 + 0.06 || Math.abs(z) > SHEET.d / 2 + 0.06)) return "It hangs over the edge of the sheet. Slide it right on to the card.";
  if (pts.some((p) => sheet.gone.some((g) => within(g, p) && ringDist(g, p) > 0.1))) return "There is a hole under it. Slide it on to clear card, or take a new sheet.";
  return null;
}
/** A piece just cut, its straightest side brought square to its own frame: → { piece, x, z, a } */
export function squared(piece, at) {
  const { poly } = piece.faces[0], sides = poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return { L: gap(p, q), a: Math.atan2(q[1] - p[1], q[0] - p[0]) }; }), best = sides.reduce((x, y) => (y.L > x.L ? y : x)), a = best.a - Math.round(best.a / (Math.PI / 2)) * (Math.PI / 2);
  if (best.L < 1 || Math.abs(a) < 0.008) return { piece, x: at[0], z: at[1], a: 0 };
  const back = (l) => posed(l, { x: 0, z: 0, a: -a }), root = back(poly), mid = [0, 1].map((i) => (Math.min(...root.map((q) => q[i])) + Math.max(...root.map((q) => q[i]))) / 2), to = (l) => back(l).map((q) => [r3(q[0] - mid[0]), r3(q[1] - mid[1])]), one = (q) => to([q])[0], [dx, dz] = posed([mid], { x: 0, z: 0, a })[0];
  return {
    x: at[0] + dx, z: at[1] + dz, a,
    piece: { ...piece, faces: piece.faces.map((f) => ({ ...f, poly: to(f.poly) })), folds: piece.folds.map((f) => ({ ...f, a: one(f.a), b: one(f.b) })), cutouts: piece.cutouts.map(to), marks: piece.marks.map(one) },
  };
}
/** Turned over, left for right. */
export function flipped(piece) {
  const m = ([x, z]) => [x ? -x : 0, z], loop = (l) => l.map(m).reverse();
  return { ...piece, faces: piece.faces.map((f) => ({ ...f, poly: loop(f.poly) })), folds: piece.folds.map((f) => ({ ...f, a: m(f.a), b: m(f.b) })), cutouts: piece.cutouts.map(loop), holes: piece.holes.map((h) => ({ ...h, x: h.x ? -h.x : 0 })), marks: piece.marks.map(m) };
}
/** Off the mat and on to the table, a pile staying a pile. */
export function toTable(state, ids) {
  const all = state.sheet.loose, list = all.filter((o) => ids.includes(o.id)), high = levels(list), left = new Set(list), out = [];
  while (left.size) {
    const pile = [[...left][0]];
    left.delete(pile[0]);
    for (const o of pile) for (const q of [...left]) if (!o.home && !q.home && laps(o, q)) { left.delete(q); pile.push(q); }
    const c = ["x", "z"].map((k) => pile.reduce((s, o) => s + o[k] / pile.length, 0));
    const things = pile.sort((a, b) => list.indexOf(a) - list.indexOf(b)).map((o) => ({ id: o.id, kind: "card", piece: o.piece, up: o.piece.folds.map(() => false), q: about([0, 1, 0], -o.a), p: [o.x - c[0], CARD / 2 + high[list.indexOf(o)] * (CARD + 0.01), o.z - c[1]] }));
    const [x, z] = room(state, Math.max(...things.map((t) => Math.hypot(t.p[0], t.p[2]) + reach(t)))), at = [x, z].map((v) => Math.round(v * 2) / 2);
    for (const t of things) { t.p = [t.p[0] + at[0], t.p[1], t.p[2] + at[1]]; state.items.push(t); settle(state, [t]); out.push(t); }
  }
  state.sheet.loose = all.filter((o) => !ids.includes(o.id));
  return out;
}
