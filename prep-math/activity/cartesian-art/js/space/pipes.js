/* Pipes and what flows in them, for models to walk through (heart.js, kidney.js). Points are [x, y, z]. */
export const n = (x) => String(+x.toFixed(3)), at = (p) => p.map(n).join(", ");
export const add = (p, d, k = 1) => p.map((c, i) => c + d[i] * k), long = (d) => Math.hypot(...d), unit = (d) => d.map((c) => c / long(d)), way = (a, b) => unit(add(b, a, -1));
/** The place at v, from 0 to 1, of a cubic curve through four points. */
export const on = ([a, b, c, d], v) => a.map((_, i) => (1 - v) ** 3 * a[i] + 3 * v * (1 - v) ** 2 * b[i] + 3 * v * v * (1 - v) * c[i] + v ** 3 * d[i]);
export const straight = ([a, b]) => [a, add(a, add(b, a, -1), 1 / 3), add(a, add(b, a, -1), 2 / 3), b];
/** The place on the wall of a pipe of radius r round the line f, at v, on the side `dir`. */
export const side = (f, v, dir, r) => { const t = unit(add(f(v + 0.01), f(v - 0.01), -1)), k = dir.reduce((s, c, i) => s + c * t[i], 0); return add(f(v), unit(add(dir, t, -k)), r); };
/** Says of each label which part it names: "id:part id:part …". The tests hold it to that. */
export const tie = (labels, text) => { const of = Object.fromEntries(text.trim().split(/\s+/).map((x) => x.split(":"))); return labels.map((l) => (of[l.id.slice(1)] ? { ...l, of: of[l.id.slice(1)] } : l)); };
/** What `pipe` needs among the functions of a model. */
export const RING = [
  "H(a,c) = sqrt(a^2+c^2)+.0001",
  "N(a,b,c) = sqrt(a^2+b^2+c^2)+.0001",
  "E(a,b,c,u) = (a b sin(u)/N(a,b,c)-c cos(u))/H(a,c)",
  "F(a,b,c,u) = (b c sin(u)/N(a,b,c)+a cos(u))/H(a,c)",
  "G(a,b,c,u) = -H(a,c)sin(u)/N(a,b,c)",
];
/** A cubic curve and its direction, as formulas of v (or of w). */
export function curve([a, b, c, d], v = "v") {
  const poly = (k) => `(${n(k[0])}+${v}*(${n(k[1])}+${v}*(${n(k[2])}+${v}*(${n(k[3] || 0)}))))`;
  const ks = a.map((_, i) => [a[i], 3 * (b[i] - a[i]), 3 * (a[i] - 2 * b[i] + c[i]), d[i] - a[i] + 3 * (b[i] - c[i])]);
  return { place: ks.map(poly), way: ks.map((k) => poly([k[1], 2 * k[2], 3 * k[3]])) };
}
/** A pipe of radius r along a curve. E, F and G put the ring round it square to its way. */
export function pipe(points, r) {
  const { place: [x, y, z], way: [a, b, c] } = curve(points), ring = `${a},${b},${c},u`;
  return `(${x}+${r}E(${ring}), ${y}+${r}G(${ring}), ${z}+${r}F(${ring}))`;
}
/** Red cells along a curve, tumbling, each a little to one side of it. */
/** It needs Q(i,t), how far a cell has come, and V(v), its outline. */
export function cells(points, wide = 0.13, big = 1) {
  const w = "Q(i,t)", { place } = curve(points, w), side = (k) => `${wide}sin(${k}i)`, r = n(0.036 * big), d = n(0.012 * big);
  return `(${place[0]}+${side("12.9")}+${r}V(v)cos(u)cos(i+2t)-${d}sin(2pi v)sin(i+2t), ${place[1]}+${side("7.7")}+${r}V(v)sin(u), ${place[2]}+${side("4.3")}+${r}V(v)cos(u)sin(i+2t)+${d}sin(2pi v)cos(i+2t))`;
}
/** Passages along f, which goes from 0 to 1, in so many pieces; and all passages of a model that stands `lift` high. */
export const along = (f, r, pieces, from = 0, to = 1) => Array.from({ length: pieces }, (_, k) => [f(from + (to - from) * k / pieces), f(from + (to - from) * (k + 1) / pieces), r]);
export const passages = (lift, ways) => ways.map(([a, b, r]) => [...[a, b].map(([x, y, z]) => [x, y, z + lift].map((c) => +c.toFixed(4))), r]); // ends that meet are the same to the last digit
/** Little balls of radius r along a curve. It needs Q(i,t) too. */
export const beads = (line, r = 0.012, wide = 0.03) => { const { place } = curve(line, "Q(i,t)"); return `(${place[0]}+${wide}sin(12.9i)+${r}sin(pi v)cos(u), ${place[1]}+${wide}sin(7.7i)+${r}sin(pi v)sin(u), ${place[2]}+${wide}sin(4.3i)+${r}cos(pi v))`; };
