/* THE PLAN: exact shapes the maker draws before any card is touched. Nothing here knows about
   the screen. Lengths are centimetres; points are [x, z], z away from you, as on the card.

   A shape is one of
     { t: "line", p: [a, b] }
     { t: "poly", p: [[x, z, r?], …], ring }     corners, each rounded by r if it has one
     { t: "ngon", c, r, n, a }                   equal sides, a the way of its first corner
     { t: "circle", c, r }
     { t: "arc", c, r, a, s }                    from the angle a, round by s
     { t: "curve", p, ring }                     smooth, through its points
     { t: "free", p, ring }                      drawn by hand
     { t: "bez", p, hd, ring }                   drawn with the pen: its points, and where each one's
                                                 handle points out to (null for a corner); the handle
                                                 in is the same, turned round
     { t: "dot", c }                             a mark, for the middle of a hole
     { t: "dim", p: [a, b], o }                  a size written on the plan, o to the side
   and fold: true on one that is to be folded along and not cut. */
import { lengthOf, thin } from "./draft.js";
import { nearest, within } from "./cuts.js";

const hyp = Math.hypot, TAU = Math.PI * 2;
export const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const R = (p) => p.map(r3), sub = (a, b) => [a[0] - b[0], a[1] - b[1]], plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
export const dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
const at = (c, r, a) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const norm = (a) => ((a % TAU) + TAU) % TAU;
export const ngonPoints = (s) => Array.from({ length: s.n }, (_, i) => at(s.c, s.r, s.a + (i * TAU) / s.n));

/** The simple lines a shape is made of: lines, arcs, circles, curves. */
export function explode(s) {
  const f = s.fold ? { fold: true } : {}, line = (a, b) => ({ t: "line", p: [R(a.slice(0, 2)), R(b.slice(0, 2))], ...f });
  if (s.t === "ngon") { const p = ngonPoints(s); return p.map((a, i) => line(a, p[(i + 1) % p.length])); }
  if (s.t !== "poly") return s.t === "dim" ? [] : [s];
  const n = s.p.length, last = s.ring ? n : n - 1, side = (i) => dist(s.p[i % n], s.p[(i + 1) % n]), ends = [], out = [];
  for (let i = 0; i < n; i++) { // where each corner's rounding begins and ends
    const b = s.p[i], open = !s.ring && (i === 0 || i === n - 1);
    if (!b[2] || open) { ends.push([b, b]); continue; }
    const a = s.p[(i + n - 1) % n], c = s.p[(i + 1) % n], u = sub(a, b), v = sub(c, b), la = hyp(...u), lc = hyp(...v), turn = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (la * lc || 1))));
    if (turn < 0.05 || turn > Math.PI - 0.02) { ends.push([b, b]); continue; }
    // a corner may use half of each side it stands on, or the whole of it if the other end is square
    const room = (len, other) => (s.p[other][2] && (s.ring || (other > 0 && other < n - 1)) ? len / 2 : len), t = Math.min(b[2] / Math.tan(turn / 2), room(la, (i + n - 1) % n), room(lc, (i + 1) % n)), r = t * Math.tan(turn / 2);
    const p = plus(b, u, t / la), q = plus(b, v, t / lc), m = plus(plus([0, 0], u, 1 / la), v, 1 / lc), M = hyp(...m), o = plus(b, m, r / Math.sin(turn / 2) / M), a0 = angle(o, p);
    let sw = norm(angle(o, q) - a0); if (sw > Math.PI) sw -= TAU;
    ends.push([p, q, { t: "arc", c: R(o), r: r3(r), a: a0, s: sw, ...f }]);
  }
  for (let i = 0; i < n; i++) {
    if (ends[i][2]) out.push(ends[i][2]);
    if (i < last && side(i) > 1e-6) { const a = ends[i][1], b = ends[(i + 1) % n][0]; if (dist(a, b) > 0.004) out.push(line(a, b)); }
  }
  return out;
}
/** A smooth line through its points. */
function smooth(p, ring) {
  if (p.length < 3) return p.map((q) => q.slice(0, 2));
  const n = p.length, get = (i) => (ring ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]), out = [];
  for (let i = 0; i < (ring ? n : n - 1); i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < 14; k++) { const t = k / 14, u = t * t, w = u * t; out.push([0, 1].map((x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * u + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * w))); }
  }
  out.push(ring ? p[0].slice(0, 2) : p[n - 1].slice(0, 2));
  return out;
}
/* the pen's line: straight from corner to corner, bent where a point has a handle */
const handleIn = (s, i) => (s.hd?.[i] ? [2 * s.p[i][0] - s.hd[i][0], 2 * s.p[i][1] - s.hd[i][1]] : s.p[i]);
function bezier(s) {
  const n = s.p.length, out = [];
  for (let i = 0; i < (s.ring ? n : n - 1); i++) {
    const j = (i + 1) % n, a = s.p[i], b = s.p[j], p1 = s.hd?.[i] || a, p2 = handleIn(s, j), k = s.hd?.[i] || s.hd?.[j] ? 24 : 1;
    for (let m = 0; m < k; m++) { const t = m / k, u = 1 - t; out.push([0, 1].map((x) => u * u * u * a[x] + 3 * u * u * t * p1[x] + 3 * u * t * t * p2[x] + t * t * t * b[x])); }
  }
  out.push((s.ring ? s.p[0] : s.p[n - 1]).slice(0, 2));
  return out;
}
/** Points along a shape; a closed one ends where it began. */
export function outline(s) {
  if (s.t === "dot" || s.t === "dim") return s.t === "dot" ? [s.c] : s.p;
  if (s.t === "line") return s.p;
  if (s.t === "circle") return Array.from({ length: 97 }, (_, i) => at(s.c, s.r, (i / 96) * TAU));
  if (s.t === "arc") { const n = Math.max(6, Math.ceil(Math.abs(s.s) / 0.065)); return Array.from({ length: n + 1 }, (_, i) => at(s.c, s.r, s.a + (s.s * i) / n)); }
  if (s.t === "curve") return smooth(s.p, s.ring);
  if (s.t === "free") return s.ring ? [...s.p, s.p[0]] : s.p;
  if (s.t === "bez") return bezier(s);
  if (s.t === "ngon") { const p = ngonPoints(s); return [...p, p[0]]; }
  const out = [];
  for (const q of explode(s)) for (const p of outline(q)) if (!out.length || dist(p, out[out.length - 1]) > 1e-4) out.push(p);
  return out;
}
export const closed = (s) => s.t === "circle" || s.t === "ngon" || !!s.ring;
export function bounds(list) {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const s of list) for (const [x, z] of outline(s)) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
  return list.length ? { x0: a, x1: b, z0: c, z1: d, w: b - a, d: d - c, x: (a + b) / 2, z: (c + d) / 2 } : null;
}

/* ── worth lining up with ── */
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** [{ p, n: what it is }] */
export function catches(s) {
  if (s.t === "dot") return [{ p: s.c, n: "mark" }];
  if (s.t === "dim") return [];
  if (s.t === "circle") return [{ p: s.c, n: "middle of the circle" }, ...[0, 1, 2, 3].map((k) => ({ p: at(s.c, s.r, (k * Math.PI) / 2), n: "edge of the circle" }))];
  if (s.t === "arc") return [{ p: at(s.c, s.r, s.a), n: "end" }, { p: at(s.c, s.r, s.a + s.s), n: "end" }, { p: s.c, n: "middle of the arc" }];
  if (s.t === "bez") return s.p.map((p) => ({ p: p.slice(0, 2), n: "point" }));
  if (s.t === "curve" || s.t === "free") return s.ring ? [] : [{ p: s.p[0], n: "end" }, { p: s.p[s.p.length - 1], n: "end" }];
  const q = s.t === "ngon" ? ngonPoints(s) : s.p, ring = closed(s), out = q.map((p) => ({ p: p.slice(0, 2), n: s.t === "line" ? "end" : "corner" }));
  q.forEach((p, i) => { if (i < q.length - 1 || ring) out.push({ p: mid(p, q[(i + 1) % q.length]), n: "halfway" }); });
  if (s.t === "ngon") out.push({ p: s.c, n: "middle" });
  else if (boxOf(s)) out.push({ p: mid(q[0], q[2]), n: "middle" });
  return out;
}
function meet(a, b, c, d) { // where ab and cd cross → how far along ab, or null
  const r = sub(b, a), v = sub(d, c), x = r[0] * v[1] - r[1] * v[0];
  if (Math.abs(x) < 1e-9) return null;
  const w = sub(c, a), t = (w[0] * v[1] - w[1] * v[0]) / x, u = (w[0] * r[1] - w[1] * r[0]) / x, e = 1e-6;
  return t >= -e && t <= 1 + e && u >= -e && u <= 1 + e ? t : null;
}
const apart = (a, b) => a.x1 < b.x0 - 0.01 || b.x1 < a.x0 - 0.01 || a.z1 < b.z0 - 0.01 || b.z1 < a.z0 - 0.01;
/** Where one line of points crosses another: [{ s: how far along the first, p }] */
export function crossings(A, B) {
  const out = [];
  let w = 0;
  for (let i = 1; i < A.length; i++) {
    const L = dist(A[i], A[i - 1]);
    for (let k = 1; k < B.length; k++) { const t = meet(A[i - 1], A[i], B[k - 1], B[k]); if (t !== null) { const s = w + t * L; if (!out.some((o) => Math.abs(o.s - s) < 0.01)) out.push({ s, p: plus(A[i - 1], sub(A[i], A[i - 1]), t) }); } }
    w += L;
  }
  return out;
}
/** Every place in the drawing where two shapes cross. */
export function crossed(shapes) {
  const l = shapes.filter((s) => s.t !== "dot" && s.t !== "dim").map((s) => ({ o: outline(s), b: bounds([s]) })), out = [];
  l.forEach((a, i) => l.slice(i + 1).forEach((b) => { if (!apart(a.b, b.b) && out.length < 400) for (const x of crossings(a.o, b.o)) out.push({ p: x.p, n: "crossing" }); }));
  return out;
}
export const away = (s, p) => nearest(outline(s), p); // { d, s, q }; a mark is one point
const farFrom = (s, p) => (s.t === "dot" ? dist(s.c, p) : s.t === "dim" ? nearest(dimLine(s).line, p).d : away(s, p).d);
/** The shape that was pressed: the nearest line, or the smallest closed shape round the place. */
export function hit(shapes, p, near, not = null) {
  let best = null;
  shapes.forEach((s, i) => { if (not?.(s)) return; const d = farFrom(s, p); if (d < near && (!best || d < best.d - 1e-6)) best = { i, d }; });
  if (best) return best.i;
  const round = shapes.map((s, i) => ({ s, i })).filter(({ s }) => closed(s) && !not?.(s) && within(outline(s), p)).map((q) => { const b = bounds([q.s]); return { ...q, a: b.w * b.d }; }).sort((a, b) => a.a - b.a)[0];
  return round ? round.i : -1;
}

/* ── moving them about ── */
/* every point through f; turned: by how much an angle turns; flip: seen in a mirror */
function through(s, f, turned = 0, flip = false) {
  const q = { ...s }, g = (p) => [...R(f(p)), ...(p[2] ? [p[2]] : [])];
  if (s.p) q.p = s.p.map(g);
  if (s.c) q.c = g(s.c);
  if (s.hd) q.hd = s.hd.map((h) => h && R(f(h)));
  if (s.a !== undefined) { q.a = flip ? turned - s.a : s.a + turned; if (flip && s.s !== undefined) q.s = -s.s; }
  if (flip && s.o !== undefined) q.o = -s.o;
  return q;
}
export const moved = (s, [x, z]) => through(s, (p) => [p[0] + x, p[1] + z]);
export const turned = (s, c, a) => through(s, (p) => { const [x, z] = sub(p, c); return [c[0] + x * Math.cos(a) - z * Math.sin(a), c[1] + x * Math.sin(a) + z * Math.cos(a)]; }, a);
/** In a mirror standing through c: left for right, or (up) near for far. */
export const mirrored = (s, c, up = false) => through(s, (p) => (up ? [p[0], 2 * c[1] - p[1]] : [2 * c[0] - p[0], p[1]]), up ? 0 : Math.PI, true);

/* ── sizes that can be typed ── */
const boxOf = (s) => s.t === "poly" && s.ring && s.p.length === 4 && [0, 1, 2].every((i) => { const u = sub(s.p[i + 1], s.p[i]), v = sub(s.p[(i + 2) % 4], s.p[i + 1]); return Math.abs(u[0] * v[0] + u[1] * v[1]) < 0.004 * (hyp(...u) * hyp(...v) + 0.01); });
const deg = (a) => { const d = Math.round((norm(a) * 1800) / Math.PI) / 10; return d >= 360 ? 0 : d; }, rad = (d) => (d * Math.PI) / 180;
/** [{ k, name, v, u: "cm" | "°" | "" }] */
export function sizes(s) {
  const cm = (k, name, v) => ({ k, name, v: Math.round(v * 100) / 100, u: "cm" });
  if (s.t === "line") return [cm("l", "Length", dist(...s.p)), { k: "a", name: "Angle", v: deg(angle(...s.p)), u: "°" }];
  if (s.t === "circle") return [cm("r", "Radius", s.r)];
  if (s.t === "arc") return [cm("r", "Radius", s.r), { k: "s", name: "Sweep", v: Math.round((Math.abs(s.s) * 1800) / Math.PI) / 10, u: "°" }];
  if (s.t === "ngon") return [{ k: "n", name: "Sides", v: s.n, u: "" }, cm("r", "Radius", s.r)];
  if (boxOf(s)) { const flat = Math.abs(s.p[1][0] - s.p[0][0]) >= Math.abs(s.p[1][1] - s.p[0][1]), a = dist(s.p[0], s.p[1]), b = dist(s.p[1], s.p[2]); return [cm("w", "Width", flat ? a : b), cm("d", "Height", flat ? b : a)]; }
  return [];
}
/** The same shape with one size changed, or null if that cannot be. */
export function resized(s, k, v) {
  if (!Number.isFinite(v) || (k !== "a" && v <= 0) || (u(k) && v > 60)) return null;
  if (s.t === "line") { const [a, b] = s.p, w = k === "a" ? rad(v) : angle(a, b), l = k === "l" ? v : dist(a, b); return { ...s, p: [a, R(at(a, l, w))] }; }
  if (k === "r") return { ...s, r: r3(v) };
  if (k === "s") return v >= 360 ? null : { ...s, s: Math.sign(s.s) * rad(v) };
  if (k === "n") return v < 3 || v > 20 ? null : { ...s, n: Math.round(v) };
  if (!boxOf(s)) return null;
  const flat = Math.abs(s.p[1][0] - s.p[0][0]) >= Math.abs(s.p[1][1] - s.p[0][1]), first = (k === "w") === flat, p = s.p, [a, b] = first ? [p[0], p[1]] : [p[0], p[3]], L = dist(a, b), w = [((b[0] - a[0]) / L) * (v - L), ((b[1] - a[1]) / L) * (v - L)], go = first ? [1, 2] : [2, 3];
  return { ...s, p: p.map((q, i) => (go.includes(i) ? [...R(plus(q, w)), ...q.slice(2)] : q)) };
}
const u = (k) => ["l", "w", "d", "r"].includes(k);

/* ── points to take hold of ── */
export function grips(s) {
  if (s.t === "circle") return [at(s.c, s.r, 0), at(s.c, s.r, Math.PI / 2), at(s.c, s.r, Math.PI), at(s.c, s.r, -Math.PI / 2)];
  if (s.t === "arc") return [at(s.c, s.r, s.a), at(s.c, s.r, s.a + s.s / 2), at(s.c, s.r, s.a + s.s)];
  if (s.t === "ngon") return ngonPoints(s);
  if (s.t === "dim") return [...s.p, mid(...dimLine(s).line)];
  if (s.t === "bez") return [...s.p.map((p) => p.slice(0, 2)), ...handlesOf(s).map(([i, out]) => (out ? s.hd[i] : handleIn(s, i)))];
  return s.t === "dot" || s.t === "free" ? [] : s.p.map((p) => p.slice(0, 2));
}
/** The pen's handles, in the order grips() gives them after its points: [point, out (or in)] */
export const handlesOf = (s) => s.p.flatMap((_, i) => (s.hd?.[i] ? [[i, true], [i, false]] : []));
/** loose: one point moves on its own, as the direct selection tool moves it: a rectangle's corner
    goes where it is taken, and equal sides become a shape of their own */
export function gripped(s, i, p, loose = false) {
  if (loose && s.t === "ngon") s = { ...(s.fold ? { fold: true } : {}), t: "poly", ring: true, p: ngonPoints(s).map(R) };
  if (s.t === "bez") { // a point brings its handle with it; a handle turns, and its other half with it
    const n = s.p.length;
    if (i < n) { const d = sub(p, s.p[i]); return { ...s, p: s.p.map((q, k) => (k === i ? R(p) : q)), hd: s.hd.map((h, k) => (k === i && h ? R(plus(h, d)) : h)) }; }
    const [k, out] = handlesOf(s)[i - n], a = s.p[k];
    return { ...s, hd: s.hd.map((h, m) => (m === k ? R(out ? p : [2 * a[0] - p[0], 2 * a[1] - p[1]]) : h)) };
  }
  if (s.t === "circle") return { ...s, r: r3(Math.max(0.1, dist(s.c, p))) };
  if (s.t === "ngon") return { ...s, r: r3(Math.max(0.1, dist(s.c, p))), a: angle(s.c, p) - (i * TAU) / s.n };
  if (s.t === "arc") { const g = grips(s); g[i] = p; const q = arc3(g[0], g[2], g[1]); return q?.t === "arc" ? { ...s, ...q } : s; }
  if (s.t === "dim" && i === 2) return { ...s, o: dimSide(s.p, p) };
  if (boxOf(s) && !loose) { // a rectangle stays one: the far corner stays where it is
    const a = s.p[(i + 2) % 4], U = sub(s.p[(i + 3) % 4], a), V = sub(s.p[(i + 1) % 4], a), lu = hyp(...U) || 1, lv = hyp(...V) || 1, d = sub(p, a), x = (d[0] * U[0] + d[1] * U[1]) / lu, y = (d[0] * V[0] + d[1] * V[1]) / lv;
    if (Math.abs(x) < 0.1 || Math.abs(y) < 0.1) return s;
    const to = { [(i + 3) % 4]: plus(a, U, x / lu), [(i + 1) % 4]: plus(a, V, y / lv), [i]: plus(plus(a, U, x / lu), V, y / lv) };
    return { ...s, p: s.p.map((q, k) => (to[k] ? [...R(to[k]), ...q.slice(2)] : q)) };
  }
  return { ...s, p: s.p.map((q, k) => (k === i ? [...R(p), ...q.slice(2)] : q)) };
}

/* ── making them ── */
export const rect = (a, b) => ({ t: "poly", ring: true, p: [R(a), R([b[0], a[1]]), R(b), R([a[0], b[1]])] });
/** An arc from a to b that bulges through m; a line if they are in one. */
export function arc3(a, b, m) {
  const x = 2 * (a[0] * (b[1] - m[1]) + b[0] * (m[1] - a[1]) + m[0] * (a[1] - b[1]));
  if (Math.abs(x) < 1e-4) return { t: "line", p: [R(a), R(b)] };
  const q = (p) => p[0] ** 2 + p[1] ** 2, c = [(q(a) * (b[1] - m[1]) + q(b) * (m[1] - a[1]) + q(m) * (a[1] - b[1])) / x, (q(a) * (m[0] - b[0]) + q(b) * (a[0] - m[0]) + q(m) * (b[0] - a[0])) / x], a0 = angle(c, a), full = norm(angle(c, b) - a0), part = norm(angle(c, m) - a0);
  return { t: "arc", c: R(c), r: r3(dist(c, a)), a: a0, s: part <= full ? full : full - TAU };
}
/** What the hand drew, with fewer points; closed if it came back to where it began. */
export function freehand(p) {
  const L = lengthOf(p);
  if (L < 0.3) return null;
  const soft = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return [(a[0] + q[0] * 2 + b[0]) / 4, (a[1] + q[1] * 2 + b[1]) / 4]; }), ring = L > 3 && dist(p[0], p[p.length - 1]) < 0.5, half = Math.floor(soft.length / 2);
  const q = ring ? [...thin(soft.slice(0, half + 1), 0.025).slice(0, -1), ...thin([...soft.slice(half), soft[0]], 0.025).slice(0, -1)] : thin(soft, 0.025);
  return { t: "free", p: q.map(R), ...(ring ? { ring } : {}) };
}

/* ── changing them ── */
const part = (p, a, b) => { // the bit of a line of points from a to b, measured along it
  const out = [];
  let w = 0;
  for (let i = 1; i < p.length; i++) { const L = dist(p[i], p[i - 1]), on = (s) => plus(p[i - 1], sub(p[i], p[i - 1]), L ? (s - w) / L : 0); if (w + L > a && !out.length) out.push(on(Math.max(a, w))); if (out.length) { if (w + L >= b) { out.push(on(b)); break; } out.push(p[i]); } w += L; }
  return out.filter((q, i) => !i || dist(q, out[i - 1]) > 1e-5);
};
/** The bit of a line between the places where others cross it: { i, cut: [points], rest: [shapes] }, or null. */
export function trimAt(shapes, p, near) {
  const i = hit(shapes, p, near, (s) => s.t === "dot" || s.t === "dim");
  if (i < 0 || farFrom(shapes[i], p) > near) return null;
  const bits = explode(shapes[i]), k = bits.reduce((b, q, n) => (away(q, p).d < away(bits[b], p).d ? n : b), 0), q = bits[k], o = outline(q), L = lengthOf(o), s = away(q, p).s, ring = closed(q);
  const others = [...shapes.filter((_, n) => n !== i), ...bits.filter((_, n) => n !== k && n !== (k + 1) % bits.length && n !== (k + bits.length - 1) % bits.length)].filter((x) => x.t !== "dot" && x.t !== "dim");
  const on = others.flatMap((x) => crossings(o, outline(x))).map((x) => x.s).sort((a, b) => a - b).filter((x, n, l) => (ring || (x > 0.02 && x < L - 0.02)) && (!n || x - l[n - 1] > 0.02));
  const f = q.fold ? { fold: true } : {}, left = bits.filter((_, n) => n !== k);
  if (!on.length || (ring && on.length < 2)) return bits.length > 1 && !ring ? { i, cut: o, rest: left } : null;
  const lo = [...on].reverse().find((x) => x <= s), hi = on.find((x) => x > s);
  const make = (a, b) => { // what is left, as the kind of line it was
    if (b - a < 0.02) return [];
    if (q.t === "line") { const w = part(o, a, b); return [{ t: "line", p: [R(w[0]), R(w[w.length - 1])], ...f }]; }
    if (q.t === "arc") return [{ ...q, a: q.a + (q.s * a) / L, s: (q.s * (b - a)) / L }];
    if (q.t === "circle") return [{ t: "arc", c: q.c, r: q.r, a: (a / L) * TAU, s: ((b - a) / L) * TAU, ...f }];
    const w = part(ring && b > L ? [...o, ...o.slice(1)] : o, a, b);
    return w.length > 1 ? [{ t: "free", p: thin(w, 0.01).map(R), ...f }] : [];
  };
  if (ring) { const a = lo ?? on[on.length - 1], b = hi ?? on[0]; return { i, cut: lo !== undefined && hi !== undefined ? part(o, a, b) : [...part(o, a, L), ...part(o, 0, b)], rest: [...left, ...(lo !== undefined && hi !== undefined ? make(b, a + L) : make(b, a))] }; }
  return { i, cut: part(o, lo ?? 0, hi ?? L), rest: [...left, ...(lo !== undefined ? make(0, lo) : []), ...(hi !== undefined ? make(hi, L) : [])] };
}
/** The same shape d further out or in, on the side p is. */
export function offset(s, d, p) {
  if (s.t === "circle" || s.t === "ngon" || s.t === "arc") { const out = s.t === "ngon" ? !within(ngonPoints(s), p) : dist(s.c, p) > s.r, k = s.t === "ngon" ? d / Math.cos(Math.PI / s.n) : d, r = r3(s.r + (out ? k : -k)); return r > 0.05 ? { ...s, r } : null; }
  if (s.t === "dot" || s.t === "dim") return null;
  const ring = closed(s), bent = s.t === "curve" || s.t === "bez", q = bent ? outline(s).slice(0, ring ? -1 : undefined) : s.p, n = q.length, near = nearest(ring ? [...q, q[0]] : q, p);
  // which side of the nearest bit it is on
  let w = 0, side = 1;
  for (let i = 1; i <= (ring ? n : n - 1); i++) { const a = q[i - 1], b = q[i % n], L = dist(a, b); if (near.s <= w + L + 1e-9) { side = Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) || 1; break; } w += L; }
  const way = (i) => { const a = q[(i + n) % n], b = q[(i + 1 + n) % n], L = dist(a, b) || 1; return [(-(b[1] - a[1]) / L) * side, ((b[0] - a[0]) / L) * side]; };
  const out = q.map((v, i) => {
    const a = ring || i > 0 ? way(i - 1) : way(i), b = ring || i < n - 1 ? way(i) : way(i - 1), m = [a[0] + b[0], a[1] + b[1]], k = Math.max(0.3, (m[0] ** 2 + m[1] ** 2) / 2), bend = v[2] ? Math.max(0, v[2] - d * Math.sign(a[0] * (q[(i + 1) % n][0] - v[0]) + a[1] * (q[(i + 1) % n][1] - v[1]))) : 0;
    return [...R(plus(v, m, d / k)), ...(bend > 0.02 ? [r3(bend)] : [])];
  });
  // a closed shape that has been turned inside out has nothing left in it
  if (ring) { const turn = (l) => l.reduce((a, v, i) => { const b = l[(i + 1) % n]; return a + v[0] * b[1] - b[0] * v[1]; }, 0); if (turn(out) * turn(q) <= 0 || out.some((v, i) => { const a = sub(q[(i + 1) % n], q[i]), b = sub(out[(i + 1) % n], v); return s.t !== "free" && !bent && a[0] * b[0] + a[1] * b[1] < 0; })) return null; }
  const { hd, ...rest } = s; void hd;
  return { ...rest, t: bent ? "free" : s.t, p: out };
}
/** Round the corner nearest p: the shapes with it done, or null. Two lines that meet there become one shape. */
export function cornered(shapes, p, r, near) {
  let best = null;
  const corner = (c, go) => { const d = dist(c, p); if (d < near && (!best || d < best.d)) best = { d, go, c }; };
  shapes.forEach((s, i) => {
    const q = s.t === "ngon" ? { ...(s.fold ? { fold: true } : {}), t: "poly", ring: true, p: ngonPoints(s).map(R) } : s;
    if (q.t === "poly") q.p.forEach((c, k) => { if (q.ring || (k && k < q.p.length - 1)) corner(c, () => shapes.map((x, n) => (n === i ? { ...q, p: q.p.map((v, m) => (m === k ? [v[0], v[1], ...(r > 0 ? [r3(r)] : [])] : v)) } : x))); });
    const open = (x) => x.t === "line" || (x.t === "poly" && !x.ring);
    if (open(s)) shapes.forEach((o, n) => { if (n <= i || !open(o) || !!o.fold !== !!s.fold) return; for (const a of [s.p, [...s.p].reverse()]) for (const b of [o.p, [...o.p].reverse()]) if (dist(a[a.length - 1], b[0]) < 0.05) corner(b[0], () => { const c = [...a.slice(0, -1), [b[0][0], b[0][1], ...(r > 0 ? [r3(r)] : [])], ...b.slice(1)], ring = dist(c[0], c[c.length - 1]) < 0.05; return [...shapes.filter((_, m) => m !== i && m !== n), { t: "poly", p: ring ? c.slice(0, -1) : c, ring, ...(s.fold ? { fold: true } : {}) }]; }); });
  });
  return best && { c: best.c, shapes: best.go() };
}

/* ── sizes written on the plan ── */
export const dimSide = ([a, b], p) => { const L = dist(a, b) || 1; return r3(((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L); };
/** { line: the arrowed line, legs: from the place to the line } */
export function dimLine({ p: [a, b], o }) { const L = dist(a, b) || 1, n = [(-(b[1] - a[1]) / L) * o, ((b[0] - a[0]) / L) * o], c = plus(a, n), d = plus(b, n); return { line: [c, d], legs: [[a, c], [b, d]] }; }

/* ── on to the card ── */
/** The plan as pencil marks (draft.js). */
export function strokes(shapes) {
  const out = [];
  for (const s of shapes) for (const q of explode(s)) {
    const f = q.fold ? { fold: true } : {};
    if (q.t === "dot") out.push({ t: "dot", c: R(q.c) });
    else if (q.t === "circle") out.push({ t: "circle", c: R(q.c), r: r3(q.r), ...f });
    else if (q.t === "line") { if (dist(...q.p) > 0.01) out.push({ t: "line", p: q.p.map(R), ...f }); } else out.push({ t: "path", curve: true, p: outline(q).map(R), ...f });
  }
  return out;
}
