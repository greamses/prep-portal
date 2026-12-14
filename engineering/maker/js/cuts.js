/* CUTTING ANYTHING OUT OF CARD. The maker's pencil lines are broken where they cross; the
   blade goes along one such bit at a time; and whatever the cuts close in comes free as a
   piece. Any pencil line left running right across a piece is a line it can be folded along.
   Nothing here knows about the screen. Lengths are centimetres; points are [x, z]. */
import { SHEET, samples, thin } from "./draft.js";

const hyp = Math.hypot, NEAR = 0.2;
const dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
export const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
export const within = (poly, [x, z]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < ((poly[j][0] - poly[i][0]) * (z - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
/** The nearest place on a line of points: { d, s (how far along), q } */
export function nearest(pts, q) {
  let best = { d: 1e9 }, s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = dist(a, b);
    if (L < 1e-9) continue;
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (L * L))), at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = dist(at, q);
    if (d < best.d) best = { d, s: s + t * L, q: at };
    s += L;
  }
  return best;
}
export const ringDist = (poly, q) => nearest([...poly, poly[0]], q).d;
const long = (p) => p.reduce((s, q, i) => (i ? s + dist(q, p[i - 1]) : 0), 0);
function between(pts, s0, s1) { // the part of a line from s0 to s1
  const out = [], at = (s) => { let w = 0; for (let i = 1; i < pts.length; i++) { const L = dist(pts[i], pts[i - 1]); if (s <= w + L || i === pts.length - 1) { const t = L ? Math.max(0, Math.min(1, (s - w) / L)) : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; } w += L; } return pts[0]; };
  out.push(at(s0));
  let w = 0;
  for (let i = 1; i < pts.length; i++) { w += dist(pts[i], pts[i - 1]); if (w > s0 + 1e-6 && w < s1 - 1e-6) out.push(pts[i]); }
  out.push(at(s1));
  return out;
}
const lineOf = (s) => (s.t === "circle" ? (() => { const p = samples(s, 0.2); return [...p, p[0]]; })() : s.p);

/** Lines broken where they meet → [{ p, a, b (its ends' numbers), ring }] */
export function split(strokes) {
  const lines = strokes.filter((s) => s.t !== "dot").map((s) => ({ p: lineOf(s), ring: s.t === "circle" || (s.p?.length > 3 && dist(s.p[0], s.p[s.p.length - 1]) < NEAR), cuts: [] }));
  const boxes = lines.map(({ p }) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]);
  lines.forEach((l, i) => lines.forEach((m, j) => {
    const A = boxes[i], Z = boxes[j];
    if (i === j || A[0] > Z[1] + NEAR || Z[0] > A[1] + NEAR || A[2] > Z[3] + NEAR || Z[2] > A[3] + NEAR) return;
    if (i < j) { // where they cross
      let s = 0;
      for (let x = 1; x < l.p.length; x++) {
        const a = l.p[x - 1], b = l.p[x], r = [b[0] - a[0], b[1] - a[1]], L = hyp(...r);
        let w = 0;
        for (let y = 1; y < m.p.length; y++) {
          const c = m.p[y - 1], d = m.p[y], v = [d[0] - c[0], d[1] - c[1]], M = hyp(...v), det = r[0] * v[1] - r[1] * v[0];
          if (Math.abs(det) > 1e-9 * L * M) { const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / det, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / det; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && Math.abs(det) > 0.02 * L * M) { l.cuts.push(s + t * L); m.cuts.push(w + u * M); } }
          w += M;
        }
        s += L;
      }
    }
    if (!m.ring) for (const end of [m.p[0], m.p[m.p.length - 1]]) { const n = nearest(l.p, end); if (n.d < NEAR) l.cuts.push(n.s); } // where one stops at the other
  }));
  const nodes = [], node = (q) => { let k = nodes.findIndex((n) => dist(n, q) < NEAR); if (k < 0) { nodes.push(q); k = nodes.length - 1; } return k; };
  const out = [];
  for (const l of lines) {
    const L = long(l.p), at = [...l.cuts].sort((a, b) => a - b).filter((s, i, v) => !i || s - v[i - 1] > NEAR);
    if (l.ring) {
      if (!at.length) { out.push({ p: l.p, ring: true, a: -1, b: -1 }); continue; }
      for (let i = 0; i < at.length; i++) { const s = at[i], e = at[(i + 1) % at.length]; out.push({ p: e > s ? between(l.p, s, e) : [...between(l.p, s, L), ...between(l.p, 0, e).slice(1)] }); }
    } else {
      const stops = [0, ...at.filter((s) => s > NEAR && s < L - NEAR), L];
      for (let i = 1; i < stops.length; i++) out.push({ p: between(l.p, stops[i - 1], stops[i]) });
    }
  }
  const kept = [];
  for (const s of out) {
    if (s.ring) { if (!kept.some((k) => k.ring && long(k.p) > 0 && nearest(k.p, s.p[0]).d < 0.1 && nearest(k.p, s.p[Math.floor(s.p.length / 2)]).d < 0.1)) kept.push(s); continue; }
    s.a = node(s.p[0]); s.b = node(s.p[s.p.length - 1]);
    if (s.a === s.b && long(s.p) < 1) continue;
    const mid = between(s.p, 0, long(s.p) / 2).pop();
    if (kept.some((k) => !k.ring && ((k.a === s.a && k.b === s.b) || (k.a === s.b && k.b === s.a)) && nearest(k.p, mid).d < 0.15)) continue; // the same line drawn twice
    kept.push({ ...s, p: [nodes[s.a], ...s.p.slice(1, -1), nodes[s.b]] });
  }
  return kept;
}

const x1 = SHEET.w / 2, z1 = SHEET.d / 2;
export const EDGE = [[-x1, -z1], [x1, -z1], [x1, z1], [-x1, z1], [-x1, -z1]];
/** Has the blade been along this bit already? */
export const isCut = (p, cuts) => { const L = long(p); return [0.12, 0.5, 0.88].every((k) => { const q = between(p, 0, L * k).pop(); return cuts.some((c) => nearest(c, q).d < 0.13); }); };
/** The bits of pencil line a blade could go along now. */
export const toCut = (sheet) => split(sheet.strokes).filter((s) => long(s.p) > 0.3 && !isCut(s.p, [...sheet.cuts, EDGE]) && !sheet.gone.some((g) => { const q = between(s.p, 0, long(s.p) / 2).pop(); return within(g, q) && ringDist(g, q) > 0.12; }));

/** Everything the cuts close in: polygons, biggest first. */
export function faces(cuts) {
  let segs = split([{ t: "path", p: EDGE }, ...cuts.map((p) => ({ t: "path", p }))]);
  const out = segs.filter((s) => s.ring).map((s) => { const p = s.p.slice(0, -1); return area(p) > 0 ? p : p.reverse(); });
  segs = segs.filter((s) => !s.ring);
  for (let more = true; more;) { // ends that lead nowhere close nothing in
    const n = new Map();
    for (const s of segs) for (const k of [s.a, s.b]) n.set(k, (n.get(k) || 0) + 1);
    const left = segs.filter((s) => n.get(s.a) > 1 && n.get(s.b) > 1);
    more = left.length < segs.length;
    segs = left;
  }
  const half = segs.flatMap((s) => [{ p: s.p, a: s.a, b: s.b }, { p: [...s.p].reverse(), a: s.b, b: s.a }]);
  half.forEach((h, i) => { const ahead = between(h.p, 0, Math.min(0.5, long(h.p) / 2)).pop(); h.way = Math.atan2(ahead[1] - h.p[0][1], ahead[0] - h.p[0][0]); h.twin = half[i ^ 1]; });
  for (const h of half) {
    if (h.seen) continue;
    const loop = [];
    for (let e = h; !e.seen;) {
      e.seen = true;
      loop.push(...e.p.slice(0, -1));
      // at its end, the next one round clockwise from where we came
      let best = null;
      for (const o of half) if (o.a === e.b) { let turn = e.twin.way - o.way; while (turn <= 1e-9) turn += Math.PI * 2; if (!best || turn < best.turn) best = { o, turn }; }
      e = best.o;
    }
    if (loop.length > 2 && area(loop) > 0) out.push(loop);
  }
  return out.sort((a, b) => area(b) - area(a));
}
const inside = (p) => { // a point that is surely in it
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs);
  let best = null;
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const q = [a + ((b - a) * i) / 12, c + ((d - c) * j) / 12]; if (within(p, q)) { const r = ringDist(p, q); if (!best || r > best.r) best = { q, r }; } }
  return best || { q: p[0], r: 0 };
};
/** The pieces that have just come free: → [polygon]. What is left of the sheet is not one of them. */
export function freed(sheet) {
  const all = faces(sheet.cuts), rest = all.find((f) => f.some((q) => ringDist(EDGE.slice(0, 4), q) < 0.05)) || all[0];
  return all.filter((f) => f !== rest && area(f) > 0.8 && inside(f).r > 0.15 && !sheet.gone.some((g) => Math.abs(area(g)) > area(f) * 0.98 && within(g, inside(f).q))); // (a hole in the middle of it is not all of it)
}

/* ── a piece ─────────────────────────────────────────────────────
   { faces: [{ poly, up: parent's number, fold: its number }], folds: [{ a, b, on }], cutouts: [polygon], holes: [{ x, z, f }], marks: [[x, z]] }
   all flat, round its own middle (the middle of face 0). Face 0 is the one the others fold up from. */
const onLine = (poly, q) => ringDist(poly, q) < 0.16;
function sever(poly, a, b) { // in two, from a to b
  const put = (pts, q) => { const near = pts.findIndex((v) => dist(v, q) < 0.2); if (near >= 0) return [pts, near]; let best = null; pts.forEach((v, i) => { const n = nearest([v, pts[(i + 1) % pts.length]], q); if (!best || n.d < best.d) best = { d: n.d, i }; }); return [[...pts.slice(0, best.i + 1), q, ...pts.slice(best.i + 1)], best.i + 1]; };
  let [pts] = put(poly, a);
  [pts] = put(pts, b);
  const i = pts.findIndex((v) => dist(v, a) < 0.2), j = pts.findIndex((v) => dist(v, b) < 0.2), [lo, hi] = i < j ? [i, j] : [j, i];
  return [pts.slice(lo, hi + 1), [...pts.slice(hi), ...pts.slice(0, lo + 1)]].filter((p) => p.length > 2 && Math.abs(area(p)) > 0.3);
}
export function pieceFrom(poly, sheet) {
  poly = thin([...poly, poly[0]], 0.02).slice(0, -1);
  const r = (v) => Math.round(v * 1000) / 1000, chords = [];
  for (const s of sheet.strokes) if (s.t === "line") {
    const [a, b] = s.p, L = dist(a, b), n = Math.ceil(L / 0.05), at = (k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    let from = -1;
    for (let k = 0; k <= n + 1; k++) {
      const q = at(Math.min(k, n)), ok = k <= n && within(poly, q) && ringDist(poly, q) > 0.12;
      if (ok && from < 0) from = k;
      if (!ok && from >= 0) {
        const [P, Q] = [at(from), at(k - 1)].map((e) => { const v = poly.find((w) => dist(w, e) < 0.3); return v || nearest([...poly, poly[0]], e).q; });
        if (ringDist(poly, at(from)) < 0.25 && ringDist(poly, at(k - 1)) < 0.25 && dist(P, Q) > 0.6 && !chords.some((c) => dist(c[0], P) + dist(c[1], Q) < 0.4 || dist(c[0], Q) + dist(c[1], P) < 0.4)) chords.push([P, Q]);
        from = -1;
      }
    }
  }
  let parts = [poly];
  const folds = [];
  for (const [a, b] of chords) {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = parts.findIndex((p) => onLine(p, a) && onLine(p, b) && within(p, m));
    if (k < 0) continue;
    const two = sever(parts[k], a, b);
    if (two.length < 2) continue;
    parts.splice(k, 1, ...two);
    folds.push({ a, b, m, on: 0 });
  }
  parts.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  // the biggest face with the most folds round it is the one that stays flat
  const touching = (p) => folds.filter((f) => ringDist(p, f.m) < 0.05).length;
  const root = parts.reduce((x, p) => (touching(p) > touching(x) || (touching(p) === touching(x) && Math.abs(area(p)) > Math.abs(area(x)) * 1.01) ? p : x), parts[0]);
  const list = [{ poly: root, up: -1, fold: -1 }], left = parts.filter((p) => p !== root);
  for (let i = 0; i < list.length; i++) folds.forEach((f, n) => { if (ringDist(list[i].poly, f.m) > 0.05) return; const k = left.findIndex((p) => ringDist(p, f.m) < 0.05); if (k >= 0) list.push({ poly: left.splice(k, 1)[0], up: i, fold: n }); });
  const xs = root.map((q) => q[0]), zs = root.map((q) => q[1]), c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2], to = (q) => [r(q[0] - c[0]), r(q[1] - c[1])];
  return {
    at: c,
    piece: {
      faces: list.map((f) => ({ ...f, poly: (area(f.poly) > 0 ? f.poly : [...f.poly].reverse()).map(to) })), folds: folds.map((f) => ({ a: to(f.a), b: to(f.b), on: 0 })),
      cutouts: sheet.gone.filter((g) => within(poly, inside(g).q)).map((g) => g.map(to)), holes: [],
      marks: sheet.strokes.filter((s) => s.c && within(poly, s.c)).map((s) => to(s.c)),
    },
  };
}
