/* THE THINGS ON THE TABLE, without their looks: what shape each has, what touches what, what
   goes on what, what moves along with what. Nothing here knows about the screen.

   A thing is { id, kind, p: [x, y, z], q: [x, y, z, w] } and, for card, { piece, up: [fold
   done or not], tyre }. p is its middle, in centimetres; y = 0 is the top of the mat.
   A joint is { a, b, k: "glue" | "screw" | "bolt" | "mask" | "clear", at: [places in a's own frame] }
   (the last two are tape: tapes.js says how a strip lies and how much it holds).
   Everything else (an axle in a straw, a wheel on an axle, gears that meet) is read from
   where the things are, so it can never disagree with the picture. */
import { CARD, STUFF } from "./cut.js";
import { area, ringDist, within } from "./cuts.js";

/* ── vectors and turning ── */
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(...a);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const turn = ([x, y, z, w], v) => { const t = cross([x, y, z], v).map((c) => c * 2); return add(add(v, t, w), cross([x, y, z], t)); };
export const times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const back = ([x, y, z, w]) => [-x, -y, -z, w];
export const about = (axis, a) => { const u = unit(axis), s = Math.sin(a / 2); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)]; };
export const STILL = [0, 0, 0, 1];
/** the smallest turn that takes direction a to direction b */
export function swing(a, b) { const c = dot(a, b); if (c > 0.99999) return STILL; if (c < -0.99999) return about(Math.abs(a[1]) < 0.9 ? cross(a, [0, 1, 0]) : [1, 0, 0], Math.PI); return about(cross(a, b), Math.acos(c)); }
const tidy = (q) => { const l = Math.hypot(...q); return q.map((v) => { const r = v / l; return Math.abs(r) < 1e-6 ? 0 : r; }); };
export const out = (t, v) => add(t.p, turn(t.q, v)); // its own place → on the table
export const into = (t, v) => turn(back(t.q), sub(v, t.p));

/* ── what there is to build with ──
   prims: box { c, h (half sizes) }, rod { c, r, l (half), along z }. mass in kilograms. `hole`: it goes on a rod; `rod`: things go on it.
   A thing stands on its -y side. */
const box = (c, h) => ({ t: "box", c, h }), rod = (c, r, l) => ({ t: "rod", c, r, l });
export const toothR = (n) => n * 0.05;
const gear = (n) => ({ name: `gear with ${n} teeth`, mass: 0.001 * n * 0.2, teeth: n, prims: [rod([0, 0, 0], toothR(n) + 0.08, 0.15)], hole: { c: [0, 0, 0], l: 0.2, grip: true }, up: "lie" });
export const KINDS = {
  card: { name: "piece of card" },
  skewer: { name: "wooden skewer", mass: 0.003, prims: [rod([0, 0, 0], 0.17, 4.5)], rod: { c: [0, 0, 0], l: 4.5 } },
  straw: { name: "straw", mass: 0.001, prims: [rod([0, 0, 0], 0.3, 2.9)], bore: { c: [0, 0, 0], l: 2.9 } },
  gear8: gear(8), gear16: gear(16), gear24: gear(24), gear40: gear(40),
  motor: { name: "motor", mass: 0.03, prims: [rod([0, 0, -0.1], 0.98, 1.6), box([0, -0.97, -0.175], [0.75, 0.05, 2.12])], rod: { c: [0, 0, 1.95], l: 0.6, turns: true }, terms: { r: ["its red tag", [0.4, 0.15, -1.85]], k: ["its black tag", [-0.4, 0.15, -1.85]] }, screws: [[0, -0.9, 1.72], [0, -0.9, -2.07]] },
  battery: { name: "battery", mass: 0.046, prims: [box([0.15, 0, 0], [2.4, 0.78, 1.24])], terms: { p: ["its +", [-2.75, -0.1, -0.5]], n: ["its −", [-2.75, -0.1, 0.5]] } },
  switch: { name: "switch", mass: 0.004, prims: [box([0, 0, 0], [0.95, 0.28, 0.45])], terms: { a: ["one leg", [0.6, 0.75, 0]], b: ["its other leg", [-0.6, 0.75, 0]] }, screws: [[0.82, 0.28, -0.3], [-0.82, 0.28, -0.3]] },
  rocker: { name: "up-and-down switch", mass: 0.006, prims: [box([0, 0, 0], [1.1, 0.3, 0.65])], terms: { a: ["its + tag", [-0.6, 0.1, -0.95]], b: ["its − tag", [0.6, 0.1, -0.95]], c: ["its red motor tag", [-0.6, 0.1, 0.95]], d: ["its black motor tag", [0.6, 0.1, 0.95]] }, screws: [[0.95, 0.3, 0], [-0.95, 0.3, 0]] },
  bulb: { name: "bulb", mass: 0.004, prims: [box([0, 0, 0], [0.8, 0.2, 0.6]), rod([0, 0.75, 0], 0.5, 0.45)], terms: { a: ["one side", [-0.95, 0, 0]], b: ["its other side", [0.95, 0, 0]] }, screws: [[0.6, 0.2, 0.45], [-0.6, 0.2, 0.45]] },
  pulley: { name: "pulley", mass: 0.008, prims: [box([-0.5, 0, 0], [0.9, 0.15, 0.6]), box([0.55, 0.5, 0], [0.5, 0.5, 0.3]), rod([1.4, 0.95, 0], 0.85, 0.2)], wheel: { c: [1.4, 0.95, 0], r: 0.75 }, screws: [[-1.1, 0.15, 0.3], [-1.1, 0.15, -0.3]] },
  spool: { name: "spool", mass: 0.004, prims: [rod([0, 0, 0], 0.95, 0.52)], hole: { c: [0, 0, 0], l: 0.5, grip: true }, up: "lie" },
  hook: { name: "hook", mass: 0.01, prims: [box([0, 0.5, 0], [0.5, 1.1, 0.3])], falls: 1, up: "flat" },
  hook2: { name: "hook with a pulley", mass: 0.015, prims: [box([0, 0.9, 0], [0.65, 1.9, 0.35])], falls: 2, up: "flat" },
  geared: { name: "geared motor", mass: 0.03, prims: [box([0, 0, 0], [2.6, 0.9, 1.1])], rod: { c: [-1.7, 0, 1.65], l: 0.55, turns: true }, terms: { r: ["its red tag", [2.75, 0.15, -0.45]], k: ["its black tag", [2.75, 0.15, 0.45]] } },
  caster: { name: "caster", mass: 0.006, prims: [box([0, -1.85, 0], [0.9, 0.1, 0.9]), box([0, -0.2, 0], [0.4, 1.6, 0.4]), rod([0, 1.3, 0], 0.65, 0.5)] },
  driver: { name: "robot board", mass: 0.008, prims: [box([0, 0, 0], [1.6, 0.15, 1.9])], terms: { p: ["its +", [-1.35, 0.3, 0.5]], n: ["its −", [-1.35, 0.3, -0.5]], l1: ["its left side, +", [0.1, 0.3, 1.6]], l2: ["its left side, −", [1.1, 0.3, 1.6]], r1: ["its right side, +", [0.1, 0.3, -1.6]], r2: ["its right side, −", [1.1, 0.3, -1.6]], s6: ["its pin 6, for a sensor", [1.35, 0.3, 0.75]] } },
  eye: { name: "distance sensor", mass: 0.009, prims: [box([0, 0, 0], [0.08, 1, 2.2]), box([0.5, 0, 0], [0.45, 0.75, 2])], terms: { p: ["its +", [-0.3, 0.7, 0.6]], s: ["its signal", [-0.3, 0.7, 0]], n: ["its −", [-0.3, 0.7, -0.6]] } },
  mini: { name: "drone motor", mass: 0.005, prims: [rod([0, 0, 0], 0.5, 1)], rod: { c: [0, 0, 1.35], l: 0.4, turns: true }, terms: { j: ["its plug", [0, 0.55, -0.7]] } },
  prop: { name: "orange propeller", mass: 0.001, prims: [rod([0, 0, 0], 3.1, 0.12)], hole: { c: [0, 0, 0], l: 0.25, grip: true } },
  prop2: { name: "black propeller", mass: 0.001, prims: [rod([0, 0, 0], 3.1, 0.12)], hole: { c: [0, 0, 0], l: 0.25, grip: true } },
  pilot: { name: "flight board", mass: 0.006, prims: [box([0, 0, 0], [1.3, 0.15, 1.3])], terms: { p: ["its +", [-1.1, 0.3, 0.35]], n: ["its −", [-1.1, 0.3, -0.35]], a: ["socket A, front left", [0.95, 0.3, 1.05]], b: ["socket B, front right", [0.95, 0.3, -1.05]], c: ["socket C, back right", [-0.95, 0.3, -1.05]], d: ["socket D, back left", [-0.95, 0.3, 1.05]] } },
  block: { name: "block, 100 g", mass: 0.1, prims: [box([0, 0, 0], [0.85, 0.85, 0.85])], load: true },
  coin: { name: "weight, 50 g", mass: 0.05, prims: [{ t: "box", c: [0, 0, 0], h: [0.85, 0.15, 0.85] }], load: true },
};
export const nameOf = (t) => (t.kind === "card" ? (t.tyre ? "wheel" : roundOf(t) ? "round card" : "piece of card") : KINDS[t.kind].name);

/* ── card ──
   Each face has its place once the folds are made: { q, o } takes a point of the flat sheet to
   its place in the piece's own frame. */
const faceCache = new WeakMap();
export function facesOf(t) {
  const key = t.up?.map(Number).join("") || "", was = faceCache.get(t.piece);
  if (was?.key === key) return was.out;
  const { faces, folds } = t.piece, list = [];
  faces.forEach((f, i) => {
    if (f.up < 0) return void list.push({ i, q: STILL, o: [0, 0, 0], poly: f.poly });
    const on = list[f.up], { a, b } = folds[f.fold], A = [a[0], 0, a[1]], u = unit([b[0] - a[0], 0, b[1] - a[1]]);
    const m = f.poly.reduce((s, q) => [s[0] + q[0] / f.poly.length, s[1] + q[1] / f.poly.length], [0, 0]), side = cross(u, sub([m[0], 0, m[1]], A))[1];
    const q = t.up?.[f.fold] ? about(u, ((side > 0 ? 1 : -1) * Math.PI * Number(t.up[f.fold])) / 2) : STILL; // folded toward the side you look down on
    list.push({ i, q: times(on.q, q), o: add(on.o, turn(on.q, sub(A, turn(q, A)))), poly: f.poly });
  });
  faceCache.set(t.piece, { key, out: list });
  return list;
}
const sizeOf = (poly) => { const x = poly.map((q) => q[0]), z = poly.map((q) => q[1]); return [Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)]; };
export const sizes = (piece) => sizeOf(piece.faces[0].poly);
const areaOf = (piece) => piece.faces.reduce((s, f) => s + Math.abs(area(f.poly)), 0);
/** A round piece: { r, c, rough } (rough: how much the radius changes on the way round), or null. Measured from its hole if it has one. */
export function roundOf(t) {
  if (t.kind !== "card" || t.piece.faces.length > 1) return null;
  const { poly } = t.piece.faces[0], h = t.piece.holes[0], [w, d] = sizeOf(poly), full = Math.abs(area(poly));
  if (poly.length < 10 || Math.abs(w / d - 1) > 0.2 || Math.abs(full / ((Math.PI * w * d) / 4) - 1) > 0.12) return null;
  const c = h ? [h.x, h.z] : [0, 0], far = poly.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1]));
  return { r: far.reduce((a, b) => a + b, 0) / far.length, c, rough: (Math.max(...far) - Math.min(...far)) / 2 };
}
export const massOf = (t) => (t.kind === "card" ? areaOf(t.piece) * (STUFF[t.piece.stuff] || STUFF.carton).weight + (t.tyre ? 0.002 : 0) : KINDS[t.kind]?.mass || 0);

/* ── its solid parts, and places all over its outside ── */
export const primsOf = (t) => (t.kind === "card" ? facesOf(t).map((f) => ({ t: "card", ...f })) : KINDS[t.kind]?.prims || []);
const spots = (p) => {
  const l = [];
  if (p.t === "box") { const n = p.h.map((h) => Math.max(1, Math.ceil((h * 2) / 1.2))); for (let i = 0; i <= n[0]; i++) for (let j = 0; j <= n[1]; j++) for (let k = 0; k <= n[2]; k++) if (!i || !j || !k || i === n[0] || j === n[1] || k === n[2]) l.push([p.c[0] + p.h[0] * (2 * i / n[0] - 1), p.c[1] + p.h[1] * (2 * j / n[1] - 1), p.c[2] + p.h[2] * (2 * k / n[2] - 1)]); }
  if (p.t === "rod") { const n = Math.max(1, Math.ceil((p.l * 2) / 0.8)); for (let k = 0; k <= n; k++) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; l.push([p.c[0] + Math.cos(a) * p.r, p.c[1] + Math.sin(a) * p.r, p.c[2] + p.l * (2 * k / n - 1)]); } }
  if (p.t === "card") {
    const flat = [], n = p.poly.length;
    p.poly.forEach((a, i) => { const b = p.poly[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / 1)); for (let k = 0; k < m; k++) flat.push([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m]); });
    const xs = p.poly.map((q) => q[0]), zs = p.poly.map((q) => q[1]);
    for (let x = Math.ceil(Math.min(...xs)); x < Math.max(...xs); x += 1) for (let z = Math.ceil(Math.min(...zs)); z < Math.max(...zs); z += 1) if (within(p.poly, [x, z])) flat.push([x, z]);
    for (const [x, z] of flat) for (const y of [-CARD / 2, 0, CARD / 2]) l.push(add(p.o, turn(p.q, [x, y, z])));
  }
  return l;
};
const spotCache = new WeakMap();
const spotsOf = (t) => { const ps = primsOf(t), was = spotCache.get(ps); if (was) return was; const l = ps.flatMap(spots); spotCache.set(ps, l); return l; };
/** Is this place (in the thing's own frame) in it, or within `e` of it? */
export function inside(t, v, e = 0) {
  return primsOf(t).some((p) => {
    if (p.t === "box") return Math.abs(v[0] - p.c[0]) <= p.h[0] + e && Math.abs(v[1] - p.c[1]) <= p.h[1] + e && Math.abs(v[2] - p.c[2]) <= p.h[2] + e;
    if (p.t === "rod") return Math.hypot(v[0] - p.c[0], v[1] - p.c[1]) <= p.r + e && Math.abs(v[2] - p.c[2]) <= p.l + e;
    const f = turn(back(p.q), sub(v, p.o)), q = [f[0], f[2]];
    if (Math.abs(f[1]) > CARD / 2 + e) return false;
    return within(p.poly, q) ? e >= 0 || ringDist(p.poly, q) > -e : e > 0 && ringDist(p.poly, q) <= e;
  });
}
export const reach = (t) => spotsOf(t).reduce((m, s) => Math.max(m, len(s)), 0);
/** Where two things touch: [places on the table], empty if they do not. */
export function touch(a, b, e = 0.09) {
  if (len(sub(a.p, b.p)) > reach(a) + reach(b) + e) return [];
  const l = [];
  for (const [x, y] of [[a, b], [b, a]]) for (const s of spotsOf(x)) { const w = out(x, s); if (inside(y, into(y, w), e)) l.push(w); }
  return l;
}
/* the middle of the card just inside its edges: where one thin wall goes through another, its faces and corners can all miss */
const coreCache = new WeakMap();
const coreOf = (t) => {
  if (t.kind !== "card") return [];
  const ps = primsOf(t), was = coreCache.get(ps);
  if (was) return was;
  const l = ps.flatMap((p) => p.poly.flatMap((a, i) => {
    const b = p.poly[(i + 1) % p.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L)), n = [-(b[1] - a[1]) / (L || 1), (b[0] - a[0]) / (L || 1)], got = [];
    for (let k = 0; k < m; k++) { const f = (k + 0.5) / m, at = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], v = [1, -1].map((s) => [at[0] + (n[0] * s * CARD) / 2, at[1] + (n[1] * s * CARD) / 2]).find((q) => within(p.poly, q)); if (v) got.push(add(p.o, turn(p.q, [v[0], 0, v[1]]))); }
    return got;
  }));
  coreCache.set(ps, l);
  return l;
};
/* two gears side by side: their teeth go between each other's, and that is no bump */
const geared = (a, b) => {
  const [m, n] = [KINDS[a.kind].teeth, KINDS[b.kind].teeth];
  if (!m || !n) return false;
  const d = turn(a.q, [0, 0, 1]), v = sub(b.p, a.p);
  return Math.abs(dot(d, turn(b.q, [0, 0, 1]))) > 0.985 && len(add(v, d, -dot(v, d))) > (toothR(m) + toothR(n)) * 0.8;
};
const deep = (a, b, e = 0.1) => { if (len(sub(a.p, b.p)) > reach(a) + reach(b) || geared(a, b)) return false; for (const [x, y] of [[a, b], [b, a]]) for (const l of [spotsOf(x), coreOf(x)]) for (const s of l) if (inside(y, into(y, out(x, s)), -e)) return true; return false; };
/** How far a set of things goes in a direction. */
export const extent = (set, n) => { let m = -1e9; for (const t of set) for (const s of spotsOf(t)) { const d = dot(out(t, s), n); if (d > m) m = d; } return m; };
export const lowest = (set) => -extent(set, [0, -1, 0]);

/* ── rods and what goes on them ── */
export const rodOf = (t) => { const r = KINDS[t.kind]?.rod; return r ? { c: out(t, r.c), d: turn(t.q, [0, 0, 1]), l: r.l } : null; };
export function holesOf(t) { // holes a rod can go through
  const k = KINDS[t.kind];
  if (k?.hole) return [{ c: out(t, k.hole.c), d: turn(t.q, [0, 0, 1]), l: k.hole.l, grip: true }];
  if (k?.bore) return [{ c: out(t, k.bore.c), d: turn(t.q, [0, 0, 1]), l: k.bore.l, bore: true }];
  if (t.kind !== "card") return [];
  const faces = facesOf(t);
  return t.piece.holes.map((h) => { const f = faces[h.f || 0]; return { c: out(t, add(f.o, turn(f.q, [h.x, 0, h.z]))), d: turn(t.q, turn(f.q, [0, 1, 0])), l: CARD / 2 + (t.tyre ? 0.12 : 0), card: true }; });
}
const onRod = (r, h) => { const v = sub(h.c, r.c), s = dot(v, r.d); return Math.abs(dot(r.d, h.d)) > 0.985 && len(sub(v, r.d.map((x) => x * s))) < 0.16 && Math.abs(s) < r.l + h.l - 0.12 ? s : null; };
const fixed = (w, id) => w.joints.some((j) => (j.a === id || j.b === id) && j.k !== "bolt");
/** Rods in holes: [{ rod, on, s, how }] how: "grip" (turns with the rod) or "free" (the rod turns in it) */
export function threaded(w) {
  const l = [], things = w.items.filter((t) => t.p);
  for (const a of things) { const r = rodOf(a); if (r) for (const b of things) if (b !== a) for (const h of holesOf(b)) { const s = onRod(r, h); if (s !== null) l.push({ rod: a.id, on: b.id, s, how: h.grip || (h.card && !fixedElsewhere(w, b.id, a.id)) ? "grip" : "free" }); } }
  return l;
}
/* a round of card with only the rod through it grips it and turns with it; the side of a box stays where it is */
function fixedElsewhere(w, id, rod) {
  const seen = new Set([id]), todo = [id], own = w.items.find((q) => q.id === id);
  while (todo.length) { const x = todo.pop(); for (const j of w.joints) if (j.a === x || j.b === x) { const o = j.a === x ? j.b : j.a; if (o === rod || j.k === "bolt") continue; if (!seen.has(o)) { seen.add(o); todo.push(o); } } }
  // seats and the like glued to a round go round with it, as long as none of them is held by anything else
  if (seen.size > 1 && own && roundOf(own)) { const g = [...seen].map((x) => w.items.find((q) => q.id === x)); if (g.every((t) => t?.p && (t.kind === "card" || KINDS[t.kind].load || KINDS[t.kind].hole)) && !g.some((t) => t !== own && t.kind === "card" && t.piece.holes.length && !roundOf(t)) && lowest(g) > 0.1) return false; }
  return [...seen].some((x) => { const t = w.items.find((q) => q.id === x); return x !== id && !(t && (KINDS[t.kind]?.hole || roundOf(t))); }) || !!(w.items.find((q) => q.id === id)?.piece?.faces.length > 1);
}
/** Gears whose teeth meet: [{ a, b }]; and near misses: { a, b, gap } */
export function meshes(w) {
  const g = w.items.filter((t) => t.p && KINDS[t.kind].teeth), l = [];
  g.forEach((a, i) => g.slice(i + 1).forEach((b) => {
    const d = turn(a.q, [0, 0, 1]), e = turn(b.q, [0, 0, 1]), v = sub(b.p, a.p), s = dot(v, d);
    if (Math.abs(dot(d, e)) < 0.985 || Math.abs(s) > 0.3) return;
    const gap = len(sub(v, d.map((x) => x * s))) - toothR(KINDS[a.kind].teeth) - toothR(KINDS[b.kind].teeth);
    if (gap < 1.2) l.push({ a: a.id, b: b.id, gap });
  }));
  return l;
}

/* ── what comes along when a thing is picked up ── */
const of = (w, id) => w.items.find((t) => t.id === id);
export const touches = (w, t, among = w.items) => among.filter((o) => o !== t && o.p && touch(t, o).length);
export function along(w, id, loose = true) {
  const set = new Set([id]), todo = [id], rods = threaded(w);
  const take = (x) => { if (!set.has(x)) { set.add(x); todo.push(x); } };
  const pull = () => { while (todo.length) { const x = todo.pop(); for (const j of w.joints) { if (j.a === x) take(j.b); if (j.b === x) take(j.a); } for (const r of rods) { if (r.how === "grip" && r.rod === x) take(r.on); if (r.how === "free" && r.on === x) take(r.rod); } for (const s of w.items) if (s.kind === "string" && s.path[s.path.length - 2] === x) take(s.path[s.path.length - 1]); } };
  pull();
  const apart = new Set();
  if (loose) for (let more = true; more;) { // and what is lying on it
    more = false;
    for (const t of w.items) if (t.p && !set.has(t.id)) {
      let on = false; // (asked of the few that were picked up first: asking everything about everything is slow)
      for (const x of set) if (!apart.has(`${t.id} ${x}`)) { if (touch(t, of(w, x)).length) { on = true; break; } apart.add(`${t.id} ${x}`); }
      if (!on) continue;
      const under = touches(w, t);
      const mid = t.p[1], held = under.filter((o) => { const c = touch(t, o); return c.reduce((s, v) => s + v[1], 0) / c.length < mid - 0.02; });
      if (held.length && held.every((o) => set.has(o.id)) && lowest([t]) > 0.05 && !fixed(w, t.id)) { take(t.id); pull(); more = true; }
    }
  }
  return [...set].map((x) => of(w, x)).filter((t) => t?.p);
}
/** Move a set of things without changing how they stand to each other. */
export const shift = (set, v) => set.forEach((t) => { t.p = add(t.p, v); });
export const spin = (set, at, q) => set.forEach((t) => { t.p = add(at, turn(q, sub(t.p, at))); t.q = tidy(times(q, t.q)); });

/** Put a set down where it is, on whatever is there: the lowest place it fits. */
export function settle(w, set) {
  const ids = new Set(set.map((t) => t.id)), rest = w.items.filter((t) => t.p && !ids.has(t.id));
  shift(set, [0, -lowest(set), 0]);
  const near = rest.filter((o) => { const r = reach(o); return set.some((t) => Math.hypot(t.p[0] - o.p[0], t.p[2] - o.p[2]) < r + reach(t)); });
  for (let n = 0; n < 160 && set.some((t) => near.some((o) => deep(t, o, 0.06))); n++) shift(set, [0, 0.15, 0]);
  if (near.length) for (let n = 0; n < 6; n++) { shift(set, [0, -0.025, 0]); if (lowest(set) < -1e-3 || set.some((t) => near.some((o) => deep(t, o, 0.03)))) { shift(set, [0, 0.025, 0]); break; } }
}
/** Whatever has nothing under it comes down. → the things that fell */
export function drop(w) {
  const left = new Set(w.items.filter((t) => t.p && !(t.kind.startsWith("hook") && hung(w, t.id))).map((t) => t.id)), fell = [], groups = [];
  while (left.size) { const set = whole(w, [...left][0]); set.forEach((t) => left.delete(t.id)); groups.push(set); }
  groups.sort((a, b) => lowest(a) - lowest(b));
  for (const g of groups) { const low = lowest(g), ids = new Set(g.map((t) => t.id)); if (Math.abs(low) < 0.06) continue; if (low > 0 && w.items.some((o) => o.p && !ids.has(o.id) && g.some((t) => touch(t, o).length))) continue; settle(w, g); fell.push(...g); }
  return fell;
}
/** Everything one thing is joined to, in any way. */
export function whole(w, id) {
  const set = new Set([id]), todo = [id], rods = threaded(w);
  const take = (x) => { if (!set.has(x)) { set.add(x); todo.push(x); } };
  while (todo.length) { const x = todo.pop(); for (const j of w.joints) { if (j.a === x) take(j.b); if (j.b === x) take(j.a); } for (const r of rods) { if (r.rod === x) take(r.on); if (r.on === x) take(r.rod); } }
  return [...set].map((x) => of(w, x)).filter((t) => t?.p);
}
export const hung = (w, id) => w.items.find((s) => s.kind === "string" && s.path[s.path.length - 1] === id);
/** The hooks hang straight down from the last pulley of their strings. */
export function hang(w) {
  for (const s of w.items) if (s.kind === "string") {
    const p = of(w, s.path[s.path.length - 2]), h = of(w, s.path[s.path.length - 1]);
    if (!p || !h) continue;
    const at = overPulley(p);
    h.q = tidy(about([0, 1, 0], Math.atan2(-turn(p.q, [1, 0, 0])[2], turn(p.q, [1, 0, 0])[0])));
    h.p = [at[0], Math.max(0.7, at[1] - (s.drop ?? 5)), at[2]];
  }
}
/** Where the string leaves a pulley to hang down: the side that sticks out. */
export const overPulley = (p) => { const { c, r } = KINDS.pulley.wheel, o = out(p, c), d = turn(p.q, [1, 0, 0]), f = unit([d[0], 0, d[2]]); return [o[0] + f[0] * r, o[1], o[2] + f[2] * r]; };

/* ── putting a thing somewhere ──
   hit: { at: place on the table, n: which way that surface faces, host: thing or null } */
const GRID = 0.5, snap = (v, g = GRID) => Math.round(v / g) * g;
export function lay(w, set, main, hit, off = [0, 0, 0]) {
  const n = hit.n, host = hit.host, flat = add(off, n, -dot(off, n));
  shift(set, sub(add(hit.at, flat), main.p));
  // to the half centimetre, measured from the middle of what it is put on
  const base = host && (host.kind === "card" || KINDS[host.kind].prims[0].t === "box") ? host : { p: [0, 0, 0], q: STILL };
  for (const a of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const d = turn(base.q, a); if (Math.abs(dot(d, n)) > 0.3) continue; const s = dot(sub(main.p, base.p), d); shift(set, d.map((x) => x * (snap(s) - s))); }
  if (n[1] > 0.7) { // down on it, and clear of anything else in the way
    shift(set, [0, dot(hit.at, n) + 0.001 - lowest(set), 0]);
    const ids = new Set(set.map((t) => t.id)), rest = w.items.filter((o) => o.p && !ids.has(o.id) && len(sub(o.p, main.p)) < reach(o) + 14);
    for (let k = 0; k < 120 && set.some((t) => rest.some((o) => deep(t, o, 0.08))); k++) shift(set, [0, 0.1, 0]);
  } else shift(set, n.map((x) => x * (dot(hit.at, n) + extent(set, n.map((v) => -v)) + 0.001)));
  // hole over hole
  const host_ = host && holesOf(host), mine = holesOf(main);
  if (host_) for (const a of mine) for (const b of host_) if (a.card && b.card && Math.abs(dot(a.d, b.d)) > 0.98) { const v = sub(b.c, a.c), t = add(v, n, -dot(v, n)); if (len(t) < 0.9) { shift(set, t); return { hole: host.id }; } }
  // gear to gear
  const ids = new Set(set.map((t) => t.id)), gears = set.filter((t) => KINDS[t.kind].teeth);
  for (const g of gears) for (const o of w.items) if (o.p && !ids.has(o.id) && KINDS[o.kind].teeth) {
    const d = turn(g.q, [0, 0, 1]), v = sub(g.p, o.p), s = dot(v, d), far = toothR(KINDS[g.kind].teeth) + toothR(KINDS[o.kind].teeth);
    if (Math.abs(dot(d, turn(o.q, [0, 0, 1]))) < 0.985 || Math.abs(s) > 0.45) continue;
    const up = dot(v, n), side = unit(cross(d, n)), x = dot(v, side), want = Math.sqrt(Math.max(0, far * far - up * up)) * (Math.sign(x) || 1);
    if (Math.abs(x - want) > 0.75 || Math.abs(up) > far) continue;
    shift(set, add(side.map((c) => c * (want - x)), d, -s));
    return { gears: o.id };
  }
  return {};
}
/** Would it go on a rod, or (a rod) into a hole, near this line of sight? → { p, q, with, s } for `main`, or null */
export function thread(w, set, main, ray) {
  const ids = new Set(set.map((t) => t.id)), mineR = rodOf(main), mineH = holesOf(main);
  let best = null;
  const closest = (a) => { // the line of sight and the axis: how near, and where along it
    const b = dot(ray.d, a.d), v = sub(ray.o, a.c), k = 1 - b * b, s = k < 1e-4 ? 0 : (dot(v, a.d) - b * dot(v, ray.d)) / k, c = Math.max(-a.l, Math.min(a.l, s)), q = add(a.c, a.d, c), t = dot(sub(q, ray.o), ray.d);
    return { s: c, far: len(sub(q, add(ray.o, ray.d, t))), t };
  };
  const round_ = main.kind !== "card" || !!roundOf(main) || main.piece.faces.length > 1 || mineH.length;
  for (const o of w.items) if (o.p && !ids.has(o.id)) {
    const r = rodOf(o);
    if (r && mineH.length && round_) { const c = closest(r); if (c.far < 1.1 && (!best || c.far < best.far - 0.15 || (Math.abs(c.far - best.far) < 0.15 && c.t < best.t))) best = { ...c, axis: r, hole: mineH[0], o }; }
    if (mineR && main.kind === "skewer") for (const h of holesOf(o)) { const c = closest({ ...h, l: h.card || h.grip ? 4 : h.l }); if (c.far < 0.9 && (!best || c.far < best.far)) best = { ...c, axis: h, o, rod: true }; }
  }
  if (!best) return null;
  if (best.rod) {
    const h = best.axis, d = dot(mineR.d, h.d) < 0 ? h.d.map((x) => -x) : h.d, q = tidy(times(swing(mineR.d, d), main.q));
    return { q, p: add(h.c, h.d, snap(best.s)), with: best.o.id };
  }
  const { axis, hole } = best, d = dot(hole.d, axis.d) < 0 ? axis.d.map((x) => -x) : axis.d, q = swing(hole.d, d), s = Math.max(-axis.l + 0.1, Math.min(axis.l - 0.1, Math.round(best.s / 0.25) * 0.25));
  return { q: tidy(times(q, main.q)), p: add(add(axis.c, axis.d, s), turn(q, sub(hole.c, main.p)), -1), with: best.o.id };
}
/** Take up a place found by `thread`, with everything that comes along. */
export function go(set, main, to) { const q = times(to.q, back(main.q)), at = main.p; spin(set, at, q); shift(set, sub(to.p, main.p)); }

/** A free place on the table for something this wide. */
export function room(w, r) {
  const busy = w.items.filter((t) => t.p).flatMap((t) => { const r = reach(t), up = t.p[1] + r * 0.4; return up > 1 ? [[t.p[0], t.p[2], r], [t.p[0], t.p[2] + up, r]] : [[t.p[0], t.p[2], r]]; }); // (what stands up hides what is behind it)
  let best = [0, 0, -1e9];
  for (let z = -8; z <= 7; z += 1.5) for (let x = -12; x <= 12; x += 1.5) { const free = Math.min(40, ...busy.map(([a, b, c]) => Math.hypot(a - x, b - z) - c)) - r, score = Math.min(free, 0.6) - Math.hypot(x, z) * 0.02 - Math.max(0, z) * 0.01; if (score > best[2]) best = [x, z, score]; }
  return best;
}

/* ── fixing ── */
/** The place nearest `at` where this thing touches another: { b, at } */
export function seam(w, t, at) {
  const bored = new Set(threaded(w).flatMap((r) => (r.rod === t.id ? [] : r.on === t.id ? [r.rod] : [])));
  let best = null;
  for (const o of w.items) if (o !== t && o.p) for (const c of touch(t, o)) { const d = len(sub(c, at)) + (bored.has(o.id) ? 1.2 : 0); if (!best || d < best.d) best = { d, b: o.id, at: c }; }
  return best;
}
export function join(w, a, b, k, at) {
  const t = of(w, a), was = w.joints.find((j) => j.k === k && ((j.a === a && j.b === b) || (j.a === b && j.b === a)));
  const spot = (j) => into(of(w, j.a), at).map((v) => Math.round(v * 100) / 100);
  if (was) { was.at.push(spot(was)); return was; }
  const j = { a: t.id, b, k, at: [] };
  j.at.push(spot(j));
  w.joints.push(j);
  return j;
}
/** Holes one over the other, for a bolt: the other thing, or null. */
export function under(w, t) { for (const h of holesOf(t)) if (h.card) for (const o of w.items) if (o !== t && o.p) for (const g of holesOf(o)) if (g.card && Math.abs(dot(h.d, g.d)) > 0.98) { const v = sub(g.c, h.c), s = dot(v, h.d); if (Math.abs(s) < 0.75 && len(add(v, h.d, -s)) < 0.2) return { b: o.id, at: add(h.c, g.c).map((x) => x / 2), d: h.d }; } return null; }
