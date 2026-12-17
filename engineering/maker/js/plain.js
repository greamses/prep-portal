/* THINGS WITHOUT A MOTOR: something that stands and carries, a cart that is pushed, and a lamp.
   What each is, the tests it has to get through, and what to say when one fails. Nothing here
   knows about the screen. Lengths are centimetres, masses kilograms, forces newtons. */
import { CARD } from "./cut.js";
import { area, within } from "./cuts.js";
import { KINDS, add, dot, extent, facesOf, inside, into, lowest, massOf, nameOf, out, sub, touch, turn, unit } from "./world.js";
import { holds, kept, peelAdvice, peeled } from "./tapes.js";

const G = 9.8, of = (w, id) => w.items.find((t) => t.id === id);
const cm = (v) => `${Math.round(v * 10) / 10} cm`;
export const names = (l) => { const n = [...new Set(l.map((t) => nameOf(t)))]; return n.length > 1 ? `${n.slice(0, -1).join(", the ")} and the ${n[n.length - 1]}` : n[0]; };

export const STANDS = [
  { id: "stands", name: "It stands", tests: "a wide enough foot", say: "Press the weight key to begin." },
  { id: "light", name: "Holds 100 g", tests: "a flat place on top", kg: 0.1 },
  { id: "heavy", name: "Holds 500 g", tests: "card that does not sag", kg: 0.5 },
  { id: "shaken", name: "Shake test", tests: "strong joints" },
];
export const CARTS = [
  { id: "rolls", name: "It rolls", tests: "axles that turn freely", say: "Press the push key." },
  { id: "straight", name: "Rolls straight", tests: "wheels of one size on each axle" },
  { id: "step", name: "Over the doorstep", tests: "wheels that climb, strong joints" },
  { id: "carries", name: "Carries 300 g", tests: "sides that keep the load in", kg: 0.3 },
];
export const LAMPS = [
  { id: "lights", name: "It lights", tests: "a circuit with no gaps", say: "Turn the key." },
  { id: "every", name: "Every bulb lights", tests: "a way round for each bulb" },
  { id: "off", name: "It goes out", tests: "a switch that works" },
  { id: "shaken", name: "Shake test", tests: "strong joints" },
];
export const HOISTS = [
  { id: "lift", name: "First lift", tests: "a motor and a string", blocks: 1, want: "up", say: "Lift the crate clear of the table." },
  { id: "gentle", name: "Gently down", tests: "a switch that turns both ways", blocks: 2, want: "off", say: "Lift 200 g, put it down again and let go." },
  { id: "again", name: "Up once more", tests: "a frame that does not tip", blocks: 2, want: "up", say: "Lift 200 g clear of the table again." },
];
export const EXTRA = 1; // kilograms a structure may be given for gold
export const STEP = { high: 0.5 }; // the doorstep a cart is pushed over

/* ── everything that belongs together: joined, or leaning on one another ── */
function heap(w, boxed) {
  const things = w.items.filter((t) => t.p), left = new Set(things), heaps = [];
  while (left.size) {
    const set = [left.values().next().value];
    left.delete(set[0]);
    for (let i = 0; i < set.length; i++) for (const o of [...left]) if (w.joints.some((j) => (j.a === set[i].id && j.b === o.id) || (j.b === set[i].id && j.a === o.id)) || touch(set[i], o).length) { left.delete(o); set.push(o); }
    heaps.push(set);
  }
  const mass = (s) => s.reduce((m, t) => m + massOf(t), 0), set = heaps.sort((a, b) => mass(b) - mass(a))[0] || [];
  // what is fixed to its biggest joined part; the rest only lies there
  const groups = set.map((t) => kept(w, t.id)), main = groups.sort((a, b) => [...b].reduce((m, id) => m + massOf(of(w, id)), 0) - [...a].reduce((m, id) => m + massOf(of(w, id)), 0))[0] || new Set();
  const loose = set.filter((t) => !main.has(t.id) && !boxed(t));
  return { set, loose, peel: peeled(w, loose), mass: mass(set), com: set.reduce((c, t) => add(c, t.p, massOf(t) / mass(set)), [0, 0, 0]), low: lowest(set) };
}

/* ── the place a weight goes, and what holds that place up ── */
const STRONG = 110; // the pull card can take before it sags for good (N for each square cm)
const level = (t) => facesOf(t).map((f) => ({ t, f, n: turn(t.q, turn(f.q, [0, 1, 0])) })).filter((x) => Math.abs(x.n[1]) > 0.97 && Math.abs(area(x.f.poly)) > 5);
/** → { at, how: "solid" | "span", span, kg, wide, deep, layers, card, hangs } */
export function shelf(set, no = () => false) { // no: cards that cannot be it (wheels)
  const cards = set.filter((t) => t.kind === "card" && !no(t)), top = extent(set, [0, 1, 0]), low = lowest(set);
  const flats = cards.flatMap(level).map((x) => {
    const poly = x.f.poly, c = poly.reduce((s, q) => [s[0] + q[0] / poly.length, s[1] + q[1] / poly.length], [0, 0]), mid = out(x.t, add(x.f.o, turn(x.f.q, [c[0], 0, c[1]])));
    return { ...x, at: [mid[0], mid[1] + CARD / 2, mid[2]] };
  }).filter((x) => !set.some((o) => [1.2, 2, 2.8].some((h) => inside(o, into(o, add(x.at, [0, h, 0])), 0.05)))).sort((a, b) => (Math.abs(b.at[1] - a.at[1]) > 0.1 ? b.at[1] - a.at[1] : Math.abs(area(b.f.poly)) - Math.abs(area(a.f.poly)))); // the highest, and of those the biggest
  const tube = cards.find((t) => t.piece.faces.length > 3 && !level(t).length && extent([t], [0, 1, 0]) > top - 0.1), x = flats[0];
  if (!x || (tube && top > x.at[1] + 3)) { const c = tube ? [0, 0, 0].map((_, i) => (extent([tube], [0, 1, 2].map((k) => +(k === i))) - extent([tube], [0, 1, 2].map((k) => -(k === i)))) / 2) : null; return c ? { at: [c[0], top, c[2]], how: "solid", kg: 9 } : null; }
  const at = x.at, t = x.t, side = (a, b) => Math.hypot(a[0] - at[0], a[2] - at[2]) < b;
  if (at[1] - CARD - low < 0.1) return { at, how: "solid", kg: 9, card: t };
  // whatever it rests on: the table under its own folded sides, or other things it touches from above
  const feet = set.filter((o) => o !== t).flatMap((o) => touch(t, o)).filter((p) => p[1] < at[1] - 0.12);
  for (const f of facesOf(t)) if (f !== x.f) for (const q of f.poly) { const p = out(t, add(f.o, turn(f.q, [q[0], 0, q[1]]))); if (p[1] < low + 0.1) feet.push(p); }
  if (feet.some((p) => side(p, 1.1))) return { at, how: "solid", kg: 9, card: t };
  const axis = (d) => { const s = feet.map((p) => dot(sub(p, at), d)), l = s.filter((v) => v < -0.2), r = s.filter((v) => v > 0.2); return l.length && r.length ? Math.min(...r) - Math.max(...l) : 0; };
  const P = x.f.poly, dirs = P.map((a, i) => { const b = P[(i + 1) % P.length]; return { l: Math.hypot(b[0] - a[0], b[1] - a[1]), d: unit(turn(t.q, turn(x.f.q, [b[0] - a[0], 0, b[1] - a[1]]))) }; }).sort((a, b) => b.l - a.l), u = dirs[0].d, v = [-u[2], 0, u[0]], half = (d) => Math.max(...P.map((q) => Math.abs(dot(sub(out(t, add(x.f.o, turn(x.f.q, [q[0], 0, q[1]]))), at), d))));
  const near = Math.min(...feet.map((p) => Math.hypot(p[0] - at[0], p[2] - at[2]))) * 1.4;
  const ways = [[u, v], [v, u]].map(([d, e]) => ({ d, span: axis(d), wide: half(e) * 2 }));
  if (ways.some((q) => !q.span)) return { at, how: "hangs", kg: 0, card: t };
  const layers = [1, 2, 3, 4].findIndex((n) => !cards.some((o) => o !== t && level(o).some((y) => { const p = into(o, add(at, [0, -CARD / 2 - n * CARD, 0])), g = turn([-y.f.q[0], -y.f.q[1], -y.f.q[2], y.f.q[3]], sub(p, y.f.o)); return Math.abs(g[1]) < 0.12 && within(y.f.poly, [g[0], g[2]]); }))) + 1 || 5;
  const z = ways.map((q) => {
    let web = 0, deep = 0;
    t.piece.folds.forEach((f, i) => { const a = dirOf(t, x, f); if (Number(t.up?.[i]) > 0.8 && Math.abs(dot(a, q.d)) > 0.95) { const face = facesOf(t).find((g) => g !== x.f && t.piece.faces[g.i].fold === i); if (!face) return; const h = Math.max(...face.poly.map((p) => Math.abs(distTo(p, f)))); web += (CARD * h * h) / 4; deep = Math.max(deep, h); } });
    const Z = (q.wide * (layers * CARD) ** 2) / 6 + web;
    const span = Math.max(q.span, near);
    return { ...q, span, deep, kg: (4 * STRONG * Z) / G / span };
  }).sort((a, b) => b.span - a.span)[0]; // it bends across its widest gap
  return { at, how: "span", span: z.span, wide: z.wide, deep: z.deep, layers, kg: z.kg, card: t };
}
const dirOf = (t, x, f) => unit(turn(t.q, turn(x.f.q, [f.b[0] - f.a[0], 0, f.b[1] - f.a[1]])));
const distTo = (p, { a, b }) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L; };

/** How far inside its feet a place is; less than nothing: it tips. */
const within_ = (feet, at) => (feet.length < 3 ? -1 : Math.min(...feet.map((a, i) => { const b = feet[(i + 1) % feet.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return -((at[0] - a[0]) * (b[1] - a[1]) - (at[2] - a[1]) * (b[0] - a[0])) / L; })));

/* ── what it is ── k: { hull, isBoxed } from machine.js */
export function stand(w, k) {
  const h = heap(w, (t) => k.isBoxed(w, w.items.filter((x) => x.p), t)), cards = h.set.filter((t) => t.kind === "card");
  if (!cards.length || (h.set.length < 2 && !cards[0].up?.some(Boolean))) return null;
  const ground = h.set.flatMap((t) => k.spots(t)).filter((p) => p[1] < h.low + 0.06).map((p) => [p[0], p[2]]);
  return { type: "stand", why: [], ...h, feet: k.hull(ground), shelf: shelf(h.set) };
}
/** With this much on top → null, or what goes wrong: "tips" | "hangs" | "sags" | "none" */
export function bear(s, kg) {
  if (!kg) return within_(s.feet, s.com) < 0.15 ? "tips" : null;
  if (!s.shelf) return "none";
  if (s.shelf.how === "hangs") return "hangs";
  if (s.shelf.kg < kg) return "sags";
  const m = s.mass + kg, c = add(s.com.map((v) => (v * s.mass) / m), s.shelf.at, kg / m);
  return within_(s.feet, c) < 0.05 ? "tips" : null;
}
export function cart(w, t, k) { // t: what machine.js found out about it as a truck
  const loose = t.loose, set = t.set, walls = { id: "load", kind: "block", q: [0, 0, 0, 1] }, s = shelf(set, k.roundOf);
  const box = s && k.isBoxed(w, [...set, walls], Object.assign(walls, { p: add(s.at, [0, 0.9, 0]) }));
  return { ...t, type: "cart", loose, why: t.why.filter((x) => !/no motor/.test(x)), shelf: s, boxed: box };
}
export function push(s, id) {
  if (id === "rolls") return s.why.length ? "stuck" : null;
  if (id === "straight") return s.roll.some((a) => { const r = a.wheels.map((t) => s.round(t).r); return Math.max(...r) - Math.min(...r) > 0.12; }) ? "veers" : s.roll.some((a) => a.rough > 0.15) ? "wobbles" : null;
  if (id === "step") return Math.min(...s.roll.map((a) => a.r)) < STEP.high * 2 ? "small" : s.loose.length ? "loose" : null;
  return !s.shelf ? "none" : !s.boxed ? "open" : s.shelf.kg < 0.3 ? "sags" : null;
}
export function lamp(w, k) {
  const bulbs = w.items.filter((t) => t.kind === "bulb" && t.p);
  if (!bulbs.length) return null;
  const h = heap(w, (t) => k.isBoxed(w, w.items.filter((x) => x.p), t)), keys = w.items.filter((t) => t.kind === "switch"), set = [...new Set([...h.set, ...w.items.filter((t) => t.p && /bulb|battery|switch/.test(t.kind))])];
  return { type: "lamp", ...h, set, loose: [...new Set([...h.loose, ...set.filter((t) => !h.set.includes(t))])], why: [], bulbs, keys, on: (closed) => k.flow(w, closed) };
}
/** What is to be said of a lamp whose wires are wrong. */
export function dark(w, s) {
  const wires = w.items.filter((t) => t.kind === "wire"), all = Object.fromEntries(s.keys.map((t) => [t.id, true])), f = s.on(all);
  if (f.short) return { title: "Short circuit", why: "The battery's + runs straight to its −, with no bulb in between.", fix: ["Take that wire off. Every way round has to go through a bulb."] };
  if (!w.items.some((t) => t.kind === "battery")) return { title: "It stays dark", why: "There is no battery.", fix: ["Put one on, and run its two wires."] };
  if (wires.some((t) => t.ends.every((e) => e.t) && !t.bare.every(Boolean))) return { title: "It stays dark", why: "A wire still has plastic on its end.", fix: ["Strip both ends of every wire."] };
  const out_ = s.bulbs.filter((b) => !(f.bulbs[b.id] > 0.05));
  return { title: out_.length < s.bulbs.length ? "One bulb stays dark" : "It stays dark", why: wires.length ? "No current gets to it: there is a gap in the way round." : "Nothing is wired yet.", fix: ["Follow the wires from the battery's +, through the switch and the bulb, and back to its −.", ...(s.bulbs.length > 1 ? ["Give each bulb a way round of its own, from + back to −."] : [])] };
}

/** → { title, why, fix } */
export function plainAdvice(kind, s, kg = 0) {
  const g = Math.round(kg * 1000), q = s.shelf;
  switch (kind) {
    case "tips": return { title: kg ? "It tipped over" : "It falls over", why: kg ? `With ${g} g on it, its weight is no longer over its feet.` : "Its weight is not over its feet.", fix: ["Make the foot wider, and put the tall part over the middle of it.", "Keep the heavy parts low down."] };
    case "sags": return { title: "The card sagged", why: `The card goes ${cm(q.span)} with nothing under it. There it can hold about ${Math.round((q.kg * 1000) / 10) * 10} g, and this is ${g} g.`, fix: [...(q.deep < 1 ? ["Fold a side down along each long edge. Card on its edge is far stiffer than card lying flat."] : ["Make the folded sides deeper."]), "Move what holds it up closer together.", ...(q.layers < 2 ? ["Or glue a second layer under it."] : [])] };
    case "hangs": return { title: "The top bent down", why: "It is held up on one side only.", fix: ["Put something under it on the other side too, or move it so that its middle is over what holds it."] };
    case "none": return { title: "Nowhere to put the load", why: "There is no flat place on top.", fix: ["Glue a flat piece of card on top, at least 3 by 3 cm."] };
    case "open": return { title: "The load slid off", why: "The cart has no sides to keep the weights on.", fix: ["Fold up a side on all four edges, or glue a box on top."] };
    case "stuck": return { title: "It does not roll", why: s.why[0], fix: s.why.slice(1) };
    case "veers": return { title: "It runs in a curve", why: "Two wheels on one axle are not the same size, so the bigger one goes further with each turn.", fix: ["Set the compass once, and draw every wheel with it."] };
    case "wobbles": return { title: "It wobbles along", why: "A wheel is not round, or its hole is not in the middle.", fix: ["Draw it with the compass, and punch it where the point stood."] };
    case "small": return { title: "The doorstep stopped it", why: `The step is ${cm(STEP.high)} high, and the smallest wheel has a radius of ${cm(Math.min(...s.roll.map((a) => a.r)))}.`, fix: [`Cut wheels with a radius of ${cm(STEP.high * 2 + 0.2)} or more.`] };
    case "always": return { title: "It will not go out", why: "The current has a way round that misses the switch.", fix: ["Run the battery's + to the switch and to nowhere else, and go on from the switch to the bulb."] };
    default: return peelAdvice(s.peel) || { title: "It came apart", why: `The ${names(s.loose)} ${s.loose.length > 1 ? "were" : "was"} only lying there.`, fix: ["Glue, tape or screw every part to the next one."] };
  }
}
