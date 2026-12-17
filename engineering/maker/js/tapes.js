/* STICKY TAPE: how much a strip holds, which joints are too weak for what hangs on them, and the
   way a strip lies over a join. Nothing here knows about the screen.
   A taped joint is like a glued one, with k: "mask" or "clear", and for each strip
   strips: [{ p: [places], w: [the way its width runs] }] in the frame of the joint's a. */
import { CARD } from "./cut.js";
import { add, along, cross, dot, facesOf, inside, into, massOf, nameOf, out, primsOf, sub, turn, unit, whole } from "./world.js";
import { ringDist, within } from "./cuts.js";

/* holds: the kilograms one strip keeps in place when everything is shaken */
export const TAPES = { mask: { name: "masking tape", holds: 0.012 }, clear: { name: "cellotape", holds: 0.02 } };
export const isTape = (k) => k in TAPES;
export const WIDE = 1.7; // a strip, across
const of = (w, id) => w.items.find((t) => t.id === id);
/* every strip between the same two things, of either tape */
const strips = (w, j) => w.joints.filter((x) => isTape(x.k) && ((x.a === j.a && x.b === j.b) || (x.a === j.b && x.b === j.a)));
const lighter = (w, j) => Math.min(massOf(of(w, j.a)), massOf(of(w, j.b)));
/** How much the tape on this joint keeps in place, in kilograms. */
export const bears = (w, j) => strips(w, j).reduce((s, x) => s + x.at.length * TAPES[x.k].holds, 0);
/** Can this joint keep the lighter of its two things from coming off? Glue, screws and bolts always can. */
export const holds = (w, j) => !isTape(j.k) || lighter(w, j) <= bears(w, j) + 1e-6;
const firm = (w) => ({ ...w, joints: w.joints.filter((j) => holds(w, j)) });
/** The ids of all that stays on `id` when it is shaken. */
export const kept = (w, id) => new Set(whole(firm(w), id).map((t) => t.id));
/** Of these loose things, the ones that were taped: [{ t, k, n: strips, bore, need: more strips }] */
export const peeled = (w, loose) => loose.flatMap((t) => { const j = w.joints.find((x) => (x.a === t.id || x.b === t.id) && !holds(w, x)); return j ? [{ t, k: j.k, n: strips(w, j).reduce((s, x) => s + x.at.length, 0), mixed: new Set(strips(w, j).map((x) => x.k)).size > 1, bore: bears(w, j), more: Math.ceil((lighter(w, j) - bears(w, j)) / TAPES[j.k].holds - 1e-6) }] : []; });
/** What to say when tape let go → { title, why, fix }, or null if it was not tape. */
export function peelAdvice(peel = [], place = "") {
  const [p] = peel;
  if (!p) return null;
  const g = (kg) => Math.round(kg * 1000), name = nameOf(p.t), { more } = p;
  return {
    title: "The tape let go",
    why: `${p.n === 1 ? "One strip" : `${p.n} strips`} of ${p.mixed ? "tape" : TAPES[p.k].name} ${p.n === 1 ? "holds" : "hold"} about ${g(p.bore)} g when it is shaken${place ? ` ${place}` : ""}, and the ${name} weighs ${g(massOf(p.t))} g.`,
    fix: [`Put ${more === 1 ? "one more strip" : `${more} more strips`} on it.`, ...(p.k === "mask" ? ["Cellotape holds more than masking tape."] : []), "Or glue it. Tape is quick, and glue is strong."],
  };
}

/* ── where a strip lies ── */
/* the flat side of a thing that a place is on: which way it faces, and how far off the place is */
function side(t, at) {
  let best = { off: 9, n: [0, 1, 0] };
  const v = into(t, at);
  for (const p of primsOf(t)) {
    let off, n;
    if (p.t === "card") {
      const f = turn([-p.q[0], -p.q[1], -p.q[2], p.q[3]], sub(v, p.o)), q = [f[0], f[2]];
      if (!within(p.poly, q) && ringDist(p.poly, q) > 0.15) continue;
      off = Math.abs(Math.abs(f[1]) - CARD / 2); n = turn(p.q, [0, Math.sign(f[1]) || 1, 0]);
    } else if (p.t === "box") {
      const d = v.map((x, i) => x - p.c[i]), i = [0, 1, 2].sort((a, b) => Math.abs(Math.abs(d[a]) - p.h[a]) - Math.abs(Math.abs(d[b]) - p.h[b]))[0];
      if (d.some((x, k) => Math.abs(x) > p.h[k] + 0.2)) continue;
      off = Math.abs(Math.abs(d[i]) - p.h[i]); n = [0, 0, 0]; n[i] = Math.sign(d[i]) || 1;
    } else {
      const r = Math.hypot(v[0] - p.c[0], v[1] - p.c[1]) || 1e-6;
      off = Math.abs(r - p.r) + 0.05; n = [(v[0] - p.c[0]) / r, (v[1] - p.c[1]) / r, 0];
    }
    if (off < best.off) best = { off, n: turn(t.q, n), p };
  }
  return best;
}
const path = (p, u, n) => ({ p, w: unit(cross(u, n)) });
/* over a join in one flat surface: two pieces of card edge to edge */
function level(t, o, at) {
  if (t.kind !== "card" || o.kind !== "card") return null;
  for (const f of facesOf(t)) for (const g of facesOf(o)) {
    const n = turn(t.q, turn(f.q, [0, 1, 0])), m = turn(o.q, turn(g.q, [0, 1, 0])), a = out(t, f.o), b = out(o, g.o);
    if (Math.abs(dot(n, m)) < 0.99 || Math.abs(dot(sub(a, b), n)) > 0.12 || Math.abs(dot(sub(at, a), n)) > CARD) continue;
    const up = n[1] < -0.05 ? n.map((x) => -x) : n, back = (v) => turn([-g.q[0], -g.q[1], -g.q[2], g.q[3]], sub(into(o, v), g.o)), l = back(at), q = [l[0], l[2]];
    if (ringDist(g.poly, q) > 0.2) continue;
    let best = null;
    g.poly.forEach((c, i) => { const d = g.poly[(i + 1) % g.poly.length], e = [d[0] - c[0], d[1] - c[1]], L = Math.hypot(...e) || 1, off = Math.abs((q[0] - c[0]) * e[1] - (q[1] - c[1]) * e[0]) / L, s = ((q[0] - c[0]) * e[0] + (q[1] - c[1]) * e[1]) / L; if (s > -0.2 && s < L + 0.2 && (!best || off < best.off)) best = { off, e: [e[0] / L, e[1] / L] }; });
    if (!best) continue;
    const u = unit(cross(n, turn(o.q, turn(g.q, [best.e[0], 0, best.e[1]])))), mid = add(at, n, dot(sub(a, at), n)), top = add(mid, up, CARD / 2 + 0.03);
    return path([add(top, u, -1.7), top, add(top, u, 1.7)], u, up);
  }
  return null;
}
/* over something round that lies on something flat: a straw, a motor */
function round(c, b, n, at) {
  const p = primsOf(c)[0];
  if (p?.t !== "rod") return null;
  const d = turn(c.q, [0, 0, 1]);
  if (Math.abs(dot(d, n)) > 0.3) return null;
  const mid = out(c, p.c), s = dot(sub(at, mid), d), most = Math.max(0, p.l - WIDE / 2), C = add(mid, d, Math.max(-most, Math.min(most, s))), u = unit(cross(d, n)), r = p.r + 0.04, foot = add(C, n, -p.r + 0.04), l = [];
  const tail = (k) => (inside(b, into(b, add(add(foot, u, k * (r + 1.3)), n, -0.15)), 0.08) ? [add(foot, u, k * (r + 1.3)), add(foot, u, k * (r + 0.25))] : [add(foot, u, k * (r + 0.1))]);
  l.push(...tail(1));
  for (let a = 0; a <= 180; a += 15) l.push(add(add(C, u, Math.cos((a * Math.PI) / 180) * r), n, Math.sin((a * Math.PI) / 180) * r));
  l.push(...tail(-1).reverse());
  return path(l, u, n);
}
/* from the side (or the top, if it is thin) of one thing, over its edge, on to the flat side it stands on */
function corner(c, b, n, at, press) {
  let best = null;
  for (const a of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) for (const k of [1, -1]) {
    let u = turn(c.q, a).map((x) => x * k);
    if (Math.abs(dot(u, n)) > 0.3) continue;
    u = unit(add(u, n, -dot(u, n)));
    let s = 0;
    while (s < 8 && inside(c, into(c, add(add(at, n, 0.1), u, s)), 0.02)) s += 0.1;
    const w = unit(cross(u, n));
    let rim = add(at, u, s);
    // not hanging over the end of it
    for (const e of [1, -1]) for (let i = 0; i < 8 && !inside(c, into(c, add(add(add(rim, u, -0.15), n, 0.1), w, (e * WIDE) / 2)), 0.02) && inside(c, into(c, add(add(add(rim, u, -0.15), n, 0.1), w, -e * 0.1)), 0.02); i++) rim = add(rim, w, -e * 0.1);
    const lands = [1.4, 0.7].find((x) => inside(b, into(b, add(add(rim, u, x), n, -0.1)), 0.08));
    if (s >= 8 || !lands) continue;
    const score = s - dot(sub(press, at), u) * 0.4;
    if (!best || score < best.score) best = { score, u, rim, lands };
  }
  if (!best) return null;
  const { u, rim, lands } = best;
  let h = 0;
  while (h < 1.5 && inside(c, into(c, add(add(rim, u, -0.12), n, h + 0.1)), 0.02)) h += 0.1;
  const foot = add(add(rim, u, 0.05), n, 0.04), end = add(foot, u, lands);
  return h > 0.9 ? path([add(foot, n, Math.min(h, 1.4)), foot, end], u, n) : path([add(add(foot, n, h + 0.02), u, -1.4), add(foot, n, h + 0.02), foot, end], u, n);
}
/** A strip over the place where t and o touch, nearest to where it was pressed: { p, w } in t's frame, or null. */
export function strip(t, o, at, press = at) {
  const a = side(t, at), b = side(o, at);
  let s = level(t, o, at);
  for (const [c, base, n] of b.off <= a.off ? [[t, o, b.n], [o, t, a.n]] : [[o, t, a.n], [t, o, b.n]]) s ||= round(c, base, n, at) || corner(c, base, n, at, press);
  const r = (v) => v.map((x) => Math.round(x * 1000) / 1000);
  return s && { p: s.p.map((v) => r(into(t, v))), w: r(turn([-t.q[0], -t.q[1], -t.q[2], t.q[3]], s.w)) };
}
/** What something weighs with all that goes along with it: { set, g, n } grams and newtons. */
export const weigh = (w, id) => { const set = along(w, id), kg = set.reduce((s, t) => s + massOf(t), 0); return { set, g: Math.round(kg * 1000), n: Math.round(kg * 980) / 100 }; };
