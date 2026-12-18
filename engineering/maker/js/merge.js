/* PUTTING SHAPES TOGETHER, as Word and PowerPoint's Merge Shapes do, and one more for card:
   join them and fold where they overlap. Each closed shape is taken by its outline; what
   comes back is plain straight-sided shapes (and, for the folds, fold lines). Nothing here
   knows about the screen. */
import pc from "../../shared/vendor/polygon-clipping.js";
import { closed, dist, outline, r3 } from "./cad.js";

export const WAYS = [
  ["union", "Union: one shape, the outline of them all"],
  ["combine", "Combine: where they overlap is cut away"],
  ["fragment", "Fragment: every piece they make, each its own shape"],
  ["intersect", "Intersect: only where they all overlap"],
  ["subtract", "Subtract: the first one chosen, less the others"],
  ["fold", "Join, and fold where they overlap"],
];
const EPS = 1e-4;
const ring = (s) => { const p = outline(s).map(([x, z]) => [x, z]); if (dist(p[0], p[p.length - 1]) > EPS) p.push([...p[0]]); return [p]; };
const area = (r) => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/* a ring as a shape: no repeated end, no point in the middle of a straight side */
function tidy(r) {
  let p = r.slice(0, -1).map((q) => [r3(q[0]), r3(q[1])]);
  for (let again = true; again && p.length > 3; ) {
    again = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
      if (dist(a, b) < EPS || Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6) { p.splice(i, 1); again = true; break; }
    }
  }
  return p.length >= 3 && area(p) > 0.005 ? { t: "poly", ring: true, p } : null;
}
const shapesOf = (multi) => multi.flatMap((poly) => poly.map(tidy)).filter(Boolean); // each ring, holes too: they are cut as well
/* the edges of a set of rings that lie inside the joined outline, and not along it */
function inner(rings, all) {
  const edges = all.flatMap((poly) => poly.flatMap((r) => r.slice(0, -1).map((p, i) => [p, r[i + 1]])));
  const onEdge = (p) => edges.some(([a, b]) => { const L = dist(a, b), t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L || 1); if (t < -EPS || t > 1 + EPS) return false; return dist(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) < 1e-3; });
  const corners = all.flatMap((poly) => poly.flatMap((r) => r.slice(0, -1)));
  const out = [];
  for (const r of rings) for (let i = 0; i < r.length - 1; i++) {
    const a = r[i], b = r[i + 1], L = dist(a, b);
    if (L < 1e-3) continue;
    // split it where a corner of the outline lies on it, then keep the bits that are inside
    const cuts = [0, 1, ...corners.map((p) => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L)).filter((t, k) => t > EPS && t < 1 - EPS && onEdge(corners[k]) && dist(corners[k], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) < 1e-3)].sort((x, y) => x - y);
    for (let k = 0; k < cuts.length - 1; k++) {
      const p = [a[0] + (b[0] - a[0]) * cuts[k], a[1] + (b[1] - a[1]) * cuts[k]], q = [a[0] + (b[0] - a[0]) * cuts[k + 1], a[1] + (b[1] - a[1]) * cuts[k + 1]], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (dist(p, q) > 1e-3 && !onEdge(m)) out.push({ t: "line", p: [p, q].map((v) => [r3(v[0]), r3(v[1])]), fold: true });
    }
  }
  return out;
}

/** shapes: the chosen ones, in the order they were chosen. → { made: [shape], why } */
export function merge(way, shapes) {
  const use = shapes.filter((s) => closed(s) && !s.fold);
  if (use.length < 2) return { made: [], why: "Choose two or more closed shapes: rectangles, circles, or lines that come back to where they began." };
  const g = use.map(ring);
  let made = [];
  if (way === "union") made = shapesOf(pc.union(...g));
  else if (way === "combine") made = shapesOf(pc.xor(...g));
  else if (way === "intersect") made = shapesOf(pc.intersection(...g));
  else if (way === "subtract") made = shapesOf(pc.difference(...g));
  else if (way === "fragment") {
    let bits = pc.union(g[0]); // a list of polygons, each a list of rings
    for (const s of g.slice(1)) {
      const rest = pc.difference(s, bits);
      bits = bits.flatMap((b) => [...pc.intersection(b, s), ...pc.difference(b, s)]).concat(rest);
    }
    made = bits.flatMap((poly) => poly.map(tidy)).filter(Boolean);
  } else if (way === "fold") {
    const all = pc.union(...g), over = [];
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) over.push(...pc.intersection(g[i], g[j]));
    made = [...shapesOf(all), ...inner(over.flatMap((poly) => poly), all)];
  }
  const why = !made.length ? (way === "intersect" ? "They do not all overlap, so nothing is left." : way === "subtract" ? "The others cover all of the first one, so nothing is left." : "Nothing is left.") : null;
  return { made, why };
}
