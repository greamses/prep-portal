/* DRAWING ON CARD: what the maker's own pencil lines add up to. Nothing here knows about the
   screen. Lengths are centimetres; a sheet is SHEET.w along x and SHEET.d along z, with
   (0, 0) in its middle.

   A pencil mark is one of
     { t: "line", p: [[x, z], [x, z]] }        along a straight edge
     { t: "path", p: [[x, z], …], curve }      freehand, or (curve) along a French curve
     { t: "circle", c: [x, z], r }             with the compass
     { t: "dot", c: [x, z] }                   a mark to measure from */
import { outlinesOf, foldsOf } from "./cut.js";

export const SHEET = { w: 21, d: 17.4 };
export const TOL = 0.24; // how far a line may be from where the plan puts it
const hyp = Math.hypot, round = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;

export function samples(s, gap = 0.08) {
  if (s.t === "dot") return [];
  if (s.t === "circle") { const n = Math.max(12, Math.ceil((s.r * 2 * Math.PI) / gap)); return Array.from({ length: n }, (_, i) => [s.c[0] + Math.cos((i / n) * 2 * Math.PI) * s.r, s.c[1] + Math.sin((i / n) * 2 * Math.PI) * s.r]); }
  const out = [];
  for (let i = 1; i < s.p.length; i++) {
    const [a, b] = [s.p[i - 1], s.p[i]], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / gap));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
export const lengthOf = (p) => p.reduce((sum, q, i) => (i ? sum + hyp(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/** Points worth lining things up with: dots, ends, centres, and where lines cross. */
export function anchors(strokes) {
  const out = [], lines = strokes.filter((s) => s.t === "line");
  for (const s of strokes) { if (s.c) out.push(s.c); else out.push(s.p[0], s.p[s.p.length - 1]); }
  lines.forEach((s, i) => lines.slice(i + 1).forEach((q) => {
    const [a, b] = s.p, [c, d] = q.p, r = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], x = r[0] * v[1] - r[1] * v[0];
    if (Math.abs(x) < 1e-6) return;
    const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / x, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / x;
    if (t > -0.01 && t < 1.01 && u > -0.01 && u < 1.01) out.push([a[0] + r[0] * t, a[1] + r[1] * t]);
  }));
  return out;
}

/* ── what the lines close in ─────────────────────────────────────
   The sheet as a fine grid: the lines are walls, and what water poured on the table cannot
   reach is inside. Little gaps (about a millimetre) do not let it through. */
const N = 16, PAD = 1, W = Math.round((SHEET.w + 2 * PAD) * N), H = Math.round((SHEET.d + 2 * PAD) * N);
const gx = (x) => Math.round((x + SHEET.w / 2 + PAD) * N), gz = (z) => Math.round((z + SHEET.d / 2 + PAD) * N);
const back = (i) => [(i % W) / N - SHEET.w / 2 - PAD, Math.floor(i / W) / N - SHEET.d / 2 - PAD];
export function shapesIn(strokes) {
  const g = new Uint8Array(W * H); // 1 a line, 2 outside
  for (const s of strokes) for (const [x, z] of samples(s, 0.04)) { const a = gx(x), b = gz(z); if (a < 1 || b < 1 || a >= W - 1 || b >= H - 1) continue; for (const d of [0, 1, -1, W, -W]) g[b * W + a + d] = 1; }
  const queue = [0];
  g[0] = 2;
  while (queue.length) {
    const i = queue.pop(), x = i % W;
    for (const [d, ok] of [[1, x < W - 1], [-1, x > 0], [W, i < W * (H - 1)], [-W, i >= W]]) if (ok && !g[i + d]) { g[i + d] = 2; queue.push(i + d); }
  }
  // the insides, grown back over the lines between them: tails of lines that run on past a corner are left out
  let m = new Uint8Array(W * H);
  for (let i = 0; i < g.length; i++) if (!g[i]) m[i] = 1;
  for (let k = 0; k < 2; k++) { const next = m.slice(); for (let i = W; i < m.length - W; i++) if (m[i]) for (const d of [1, -1, W, -W]) next[i + d] = 1; m = next; }
  const out = [];
  for (let i = 0; i < m.length; i++) {
    if (m[i] !== 1) continue;
    const cells = [], stack = [i];
    m[i] = 2;
    while (stack.length) { const c = stack.pop(); cells.push(c); for (const d of [1, -1, W, -W]) if (m[c + d] === 1) { m[c + d] = 2; stack.push(c + d); } }
    if (cells.length < N * N) continue; // under a square centimetre
    const set = new Set(cells), rim = cells.filter((c) => [1, -1, W, -W].some((d) => !set.has(c + d)));
    out.push({ area: cells.length / N / N, rim: rim.map(back), set });
  }
  return out.sort((a, b) => b.area - a.area);
}
const spin = ([x, z], a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
export const posed = (pts, pose) => pts.map((p) => { const [x, z] = spin(p, pose.a); return [x + pose.x, z + pose.z]; });
const bounds = (pts) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of pts) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return { w: b - a, d: d - c, x: (a + b) / 2, z: (c + d) / 2 }; };
const closed = (pts) => [...pts, pts[0]];

/* how far each point of the plan's lines is from the nearest pencil line */
function compare(lines, pose, marks) {
  let sum = 0, n = 0;
  const bad = [];
  for (const line of lines) for (const q of posed(samples({ t: "path", p: line }, 0.22), pose)) {
    let best = 9;
    for (const m of marks) { const d = hyp(m[0] - q[0], m[1] - q[1]); if (d < best) best = d; }
    sum += Math.min(best, 1);
    n++;
    if (best > TOL) bad.push(q);
  }
  return { mean: sum / n, bad };
}
const cm = (v) => `${round(v)} cm`;

/**
 * Do these lines make the piece? → { ok, poses, neat (0..1), why, bad: [points where a line is missing or out of place], any }
 * poses: where each outline of the piece lies on the sheet: { x, z, a }
 */
export function check(strokes, piece) {
  const real = strokes.filter((s) => s.t !== "dot");
  if (!real.length) return { why: "There is nothing on the card yet." };
  const shapes = shapesIn(real);
  if (!shapes.length) return { why: "The lines do not close round a shape yet: there is a gap somewhere." };
  if (piece.free) return free(shapes[0], real, piece);
  const marks = real.flatMap((s) => samples(s));
  if (piece.two) {
    const round_ = shapes.map((s) => ({ ...bounds(s.rim), s })).filter((b) => Math.abs(b.w - b.d) < 0.3 && Math.abs(b.s.area / ((Math.PI * b.w * b.w) / 4) - 1) < 0.12), fit = round_.filter((b) => Math.abs(b.w / 2 - piece.r) <= TOL);
    if (fit.length >= (piece.one ? 1 : 2)) return { ok: true, any: true, poses: fit.slice(0, piece.one ? 1 : 2).map((b) => ({ x: b.x, z: b.z, a: 0, r: b.w / 2 })), neat: 1 - Math.max(...fit.slice(0, 2).map((b) => Math.abs(b.w / 2 - piece.r))) / TOL / 2, bad: [] };
    if (fit.length) return { any: true, why: round_.length > 1 ? `One circle is right. The other has a radius of ${cm((round_.find((b) => !fit.includes(b)).w) / 2)}; the plan says ${cm(piece.r)}.` : "One circle is right. Now draw the other beside it, not touching." };
    return { any: true, why: round_.length ? `That circle's radius is ${cm(round_[0].w / 2)}. The plan says ${cm(piece.r)}.` : piece.one ? "The plan wants a circle. Use the compass." : "The plan wants two circles that do not touch. Use the compass." };
  }
  const loop = outlinesOf(piece)[0], lines = [closed(loop), ...foldsOf(piece)], want = bounds(loop);
  // which way round is it lying? a long line says
  const turns = [0];
  for (const s of real.filter((q) => q.t === "line").sort((p, q) => lengthOf(q.p) - lengthOf(p.p)).slice(0, 6)) {
    const a = Math.atan2(s.p[1][1] - s.p[0][1], s.p[1][0] - s.p[0][0]), b = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), c = b > Math.PI / 4 ? b - Math.PI / 2 : b;
    if (turns.every((q) => Math.abs(q - c) > 0.01)) turns.push(c);
  }
  let best = null, tight = null;
  for (const s of shapes.slice(0, 3)) for (const t of turns) for (const a of Math.abs(want.w - want.d) < 0.05 && !piece.net ? [t] : [t, t + Math.PI / 2]) {
    const b = bounds(s.rim.map((q) => spin(q, -a))), mid = spin([b.x, b.z], a), pose = { x: mid[0], z: mid[1], a };
    const off = Math.abs(b.w - want.w) + Math.abs(b.d - want.d), c = off < 3 ? compare(lines, pose, marks) : { mean: 1 + off, bad: [] };
    if (!best || c.mean < best.mean - 1e-6) best = { ...c, pose, b, off };
    // how big it is, measured square to its own sides: the way round that boxes it in closest
    const box = b.w * b.d;
    if (!tight || box < tight.box * 0.99 || (box < tight.box * 1.01 && off < tight.off)) tight = { box: Math.min(box, tight?.box ?? box), b, off };
  }
  if (!best.bad.length && best.off < 3) return { ok: true, any: true, poses: [best.pose], neat: Math.max(0, 1 - best.mean / TOL), bad: [] };
  const all = piece.net ? " from end to end" : "", { b } = best.bad.length && best.off < 0.4 ? best : tight;
  if (Math.abs(b.w - want.w) > 0.2) return { any: true, bad: [], why: `It measures ${cm(b.w)} one way${all}. The plan says ${cm(want.w)}.` };
  if (Math.abs(b.d - want.d) > 0.2) return { any: true, bad: [], why: `It measures ${cm(b.d)} the other way${all}. The plan says ${cm(want.d)}.` };
  return { any: true, bad: best.bad, why: "The outside size is right, but a line is missing or out of place. The red marks show where." };
}

/* ── a shape of the maker's own: any outline with a straight side to stand on ── */
export function contour({ set }) {
  // round the edge of the cells, keeping the shape on the left
  let at = Math.min(...set), dir = 0;
  const start = at, steps = [1, W, -1, -W], pts = [];
  const inside = (c) => set.has(c);
  // corners of cells: walk along the boundary between in and out
  let x = at % W, y = Math.floor(at / W);
  const x0 = x, y0 = y;
  const cell = (cx, cy) => inside(cy * W + cx);
  dir = 0; // heading +x along the top side of the first cell, the shape on the right hand
  do {
    pts.push([x, y]);
    if (dir === 0) { x++; if (cell(x, y - 1)) dir = 3; else if (!cell(x, y)) dir = 1; }
    else if (dir === 1) { y++; if (cell(x, y)) dir = 0; else if (!cell(x - 1, y)) dir = 2; }
    else if (dir === 2) { x--; if (cell(x - 1, y)) dir = 1; else if (!cell(x - 1, y - 1)) dir = 3; }
    else { y--; if (cell(x - 1, y - 1)) dir = 2; else if (!cell(x, y - 1)) dir = 0; }
  } while ((x !== x0 || y !== y0) && pts.length < 20000);
  void start; void steps;
  const raw = pts.map(([a, b]) => [(a - 0.5) / N - SHEET.w / 2 - PAD, (b - 0.5) / N - SHEET.d / 2 - PAD]);
  // smooth off the stairs, then keep only the points that matter
  const n = raw.length, soft = raw.map((_, i) => { let sx = 0, sz = 0; for (let k = -3; k <= 3; k++) { const q = raw[(i + k + n) % n]; sx += q[0]; sz += q[1]; } return [sx / 7, sz / 7]; });
  const half = Math.floor(n / 2);
  return [...thin(soft.slice(0, half + 1), 0.045).slice(0, -1), ...thin([...soft.slice(half), soft[0]], 0.045).slice(0, -1)];
}
/** Fewer points for the same line. */
export function thin(p, e) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]], L = hyp(b[0] - a[0], b[1] - a[1]);
  let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L < 1e-9 ? hyp(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (d > far) { far = d; at = i; } }
  return far <= e ? [a, b] : [...thin(p.slice(0, at + 1), e).slice(0, -1), ...thin(p.slice(at), e)];
}
function free(shape, strokes, piece) {
  const loop = contour(shape), n = loop.length;
  if (!strokes.some((s) => s.curve || s.t === "circle" || (s.t === "path" && s.p.length > 5))) return { any: true, why: "It is all straight lines. Lay the French curve on the card and run the pencil round part of it." };
  let base = null;
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % n], L = hyp(b[0] - a[0], b[1] - a[1]);
    if (L < 2.6 || (base && L <= base.L)) return;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], side = loop.map((q) => (q[0] - a[0]) * -u[1] + (q[1] - a[1]) * u[0]), lo = Math.min(...side), hi = Math.max(...side);
    if (lo < -0.2 && hi > 0.2) return;
    base = { L, a, u: hi > 0.2 ? u : [-u[0], -u[1]], tall: Math.max(hi, -lo), from: hi > 0.2 ? a : b };
  });
  if (!base || base.L < piece.foot) return { any: true, why: `It needs one straight side at least ${cm(piece.foot)} long, with the rest on one side of it: that is the edge you will glue.` };
  if (base.tall > piece.h) return { any: true, why: `It stands ${cm(base.tall)} high. The plan allows ${cm(piece.h)} at the most.` };
  if (base.tall < 1) return { any: true, why: "It is hardly 1 cm high. Make it taller, so that it shows." };
  // standing on its straight side, the middle of that at (0, 0)
  const pts = loop.map((q) => { const x = (q[0] - base.from[0]) * base.u[0] + (q[1] - base.from[1]) * base.u[1], y = (q[0] - base.from[0]) * -base.u[1] + (q[1] - base.from[1]) * base.u[0]; return [round(x - base.L / 2, 2), round(Math.max(0, y), 2)]; }), b = bounds(pts);
  if (b.w > piece.w) return { any: true, why: `It is ${cm(b.w)} long. The plan allows ${cm(piece.w)} at the most.` };
  return { ok: true, any: true, poses: [{ x: 0, z: 0, a: 0 }], neat: 1, bad: [], loop, shape: pts };
}

/** The lines the blade follows: [{ p: [points], ring }], as they were really drawn. */
export function edgesToCut(strokes, piece, found) {
  if (piece.free) return [{ p: closed(found.loop), ring: true }];
  if (piece.two) return found.poses.map((q) => ({ p: closed(samples({ t: "circle", c: [q.x, q.z], r: q.r }, 0.2)), ring: true }));
  const real = strokes.filter((s) => s.t !== "dot").map((s) => samples(s)), loop = outlinesOf(piece)[0];
  return loop.map((a, i) => {
    const pts = posed(samples({ t: "line", p: [a, loop[(i + 1) % loop.length]] }, 0.5), found.poses[0]);
    // the whole side is cut along one pencil line: the one that runs nearest to all of it
    let best = null;
    for (const m of real) { const near = pts.map((q) => m.reduce((b, w) => (hyp(w[0] - q[0], w[1] - q[1]) < hyp(b[0] - q[0], b[1] - q[1]) ? w : b))), far = Math.max(...near.map((w, k) => hyp(w[0] - pts[k][0], w[1] - pts[k][1]))); if (!best || far < best.far) best = { far, near }; }
    return { p: best && best.far < TOL * 1.5 ? best.near : pts, ring: false };
  });
}
/** The plan, as marks on a clean sheet (what a perfect drawing would be). */
export function perfect(piece) {
  if (piece.free) return [{ t: "line", p: [[-2.6, -1.4], [2.6, -1.4]] }, { t: "path", curve: true, p: Array.from({ length: 25 }, (_, i) => { const k = i / 24; return [2.6 - k * 5.2, -1.4 + 2.8 * Math.sin(k * Math.PI) ** 0.8 * (0.45 + 0.75 * k)]; }) }];
  if (piece.one) return [{ t: "circle", c: [0, 0], r: piece.r }];
  if (piece.two) { const gap = Math.max(3.4, piece.r + 0.7); return [-gap, gap].map((x) => ({ t: "circle", c: [x, 0], r: piece.r })); }
  return [...outlinesOf(piece)[0].map((a, i, l) => ({ t: "line", p: [a, l[(i + 1) % l.length]] })), ...foldsOf(piece).map((p) => ({ t: "line", p }))];
}
