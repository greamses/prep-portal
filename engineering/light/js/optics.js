/* The light on the Light Bench. No DOM and no drawing, so node can test it.

   The bench is a flat board, x to the right and y up, in centimetres. A part is
   { id, type, x, y, a, ...its settings }: a is the way it faces, in degrees.
   For every part, u = (cos a, sin a) is the way it faces (a mirror's shiny side,
   a lens's axis, where a ray box shines) and v = (-sin a, cos a) runs along it.

   Light is traced as rays, exactly: a mirror reflects (angle in = angle out), a
   glass face refracts by Snell's law (and reflects a little, as glass does, and
   totally past the critical angle), the index depends on the colour (so a prism
   spreads white light), a lens is an ideal thin lens. Images are FOUND, not
   worked out from a formula: rays from the tip and the foot of the object are
   traced and the place they meet (or seem to come from) is the image. The
   formulas are then the child's to check against it. Slits, whose light is a
   wave too fine to trace, give the pattern on the screen from the wave sums. */

export const BOARD = { w: 180, h: 110 }; // the optics board

/* ── colour ──────────────────────────────────────────────────── */
export const WHITE = [410, 450, 480, 520, 570, 600, 650]; // violet ... red, the seven of the spectrum
export const COLOURS = { white: null, red: 650, green: 532, blue: 450 };
export const NAMES = (nm) => (nm < 440 ? "violet" : nm < 470 ? "indigo" : nm < 495 ? "blue" : nm < 560 ? "green" : nm < 585 ? "yellow" : nm < 620 ? "orange" : "red");

/** The colour of light of a wavelength, as [r, g, b] 0..1. */
export function rgbOf(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else r = 1;
  const edge = nm < 420 ? 0.4 + 0.6 * (nm - 380) / 40 : nm > 680 ? 0.4 + 0.6 * (750 - nm) / 70 : 1;
  return [r * edge, g * edge, b * edge];
}
/* the seven of white, toned so that together they add up to white again */
const SUM = WHITE.map(rgbOf).reduce((s, c) => s.map((v, i) => v + c[i]), [0, 0, 0]);
export function rayColour(nm, white) {
  if (!nm) return [1, 1, 1];
  const c = rgbOf(nm);
  return white ? c.map((v, i) => Math.min(1, v * WHITE.length / SUM[i])) : c;
}

/* ── what things are made of ─────────────────────────────────── */
export const MATERIALS = {
  water: { name: "water", n: 1.333 },
  perspex: { name: "Perspex", n: 1.49 },
  glass: { name: "glass", n: 1.52 },
  diamond: { name: "diamond", n: 2.42 },
};
/** The refractive index for a colour: bigger for violet than red (Cauchy). */
export function nOf(mat, nm) {
  const n = MATERIALS[mat]?.n ?? 1.52;
  if (!nm) return n;
  const B = 11000 * (n - 1) / 0.52; // nm²: as much as the dense flint glass of a school prism
  return n + B * (1 / (nm * nm) - 1 / (589 * 589));
}

/* ── the parts, and their settings ───────────────────────────── */
export const TYPES = {
  raybox: { rays: 1, colour: "white" },
  laser: { nm: 650 },
  lamp: { size: "small" },
  candle: { h: 4, rays: "principal" },
  mirror: { len: 14 },
  concave: { f: 15 },
  convex: { f: 15 },
  converging: { f: 15 },
  diverging: { f: 15 },
  block: { mat: "glass", w: 14, h: 9 },
  semi: { mat: "glass", r: 7 },
  prism: { mat: "glass", s: 12 },
  screen: { len: 30 },
  card: { len: 6 },
  pinhole: { len: 24, hole: 0.3 },
  filter: { colour: "red" },
  slits: { kind: "double", slit: 0.08, d: 0.25, lines: 300 },
};
export const make = (type, x, y, a = 0, id = "") => ({ id, type, x, y, a, ...TYPES[type] });

const RAD = Math.PI / 180;
const dirOf = (deg) => ({ x: Math.cos(deg * RAD), y: Math.sin(deg * RAD) });
const add = (p, d, t = 1) => ({ x: p.x + d.x * t, y: p.y + d.y * t });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const unit = (d) => { const l = Math.hypot(d.x, d.y) || 1; return { x: d.x / l, y: d.y / l }; };
export const axes = (p) => { const u = dirOf(p.a); return { u, v: { x: -u.y, y: u.x } }; };
export const at = (p, s, t = 0) => { const { u, v } = axes(p); return { x: p.x + u.x * t + v.x * s, y: p.y + u.y * t + v.y * s }; };

/* sizes a mirror or lens is made, from its focal length */
export const aperture = (p) => (p.type === "concave" || p.type === "convex" ? Math.min(16, 1.3 * p.f) : 16);
export const radiusOf = (p) => 2 * p.f;
const SLIT_WINDOW = 0.6; // the slits are in a window this wide (each side) in the middle of their plate

/** The surfaces of a part, each a segment or an arc, with what it does. */
export function pieces(p) {
  const { u, v } = axes(p);
  const seg = (a, b, role, extra) => ({ kind: "seg", a, b, role, part: p, ...extra });
  const line = (len, role, extra) => seg(at(p, -len / 2), at(p, len / 2), role, extra);
  switch (p.type) {
    case "mirror": return [line(p.len, "mirror")];
    case "concave": case "convex": {
      const R = radiusOf(p), half = aperture(p) / 2;
      const cave = p.type === "concave";
      const c = add(p, u, cave ? R : -R); // its centre of curvature
      return [{ kind: "arc", c, r: R, axis: cave ? { x: -u.x, y: -u.y } : u, cosMax: Math.sqrt(1 - (half / R) ** 2), role: "curved", part: p, inward: cave }];
    }
    case "converging": case "diverging": return [line(aperture(p), "lens")];
    case "block": {
      const hw = p.w / 2, hh = p.h / 2;
      const c = [at(p, -hh, -hw), at(p, -hh, hw), at(p, hh, hw), at(p, hh, -hw)];
      const out = [{ x: v.x * -1, y: v.y * -1 }, u, v, { x: -u.x, y: -u.y }];
      return [0, 1, 2, 3].map((i) => seg(c[i], c[(i + 1) % 4], "glass", { out: out[i] }));
    }
    case "semi": {
      // the flat face along v through its middle; the round side towards u
      return [
        seg(at(p, -p.r), at(p, p.r), "glass", { out: { x: -u.x, y: -u.y } }),
        { kind: "arc", c: { x: p.x, y: p.y }, r: p.r, axis: u, cosMax: 0, role: "glass", part: p, inward: false },
      ];
    }
    case "prism": {
      const h = p.s * Math.sqrt(3) / 2;
      const c = [at(p, (2 * h) / 3), at(p, -h / 3, p.s / 2), at(p, -h / 3, -p.s / 2)]; // the point towards v
      return [0, 1, 2].map((i) => {
        const a = c[i], b = c[(i + 1) % 3], mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        return seg(a, b, "glass", { out: unit(sub(mid, p)) });
      });
    }
    case "screen": return [line(p.len, "screen")];
    case "card": return [line(p.len, "card")];
    case "pinhole": return [line(p.len, "pinhole")];
    case "filter": return [line(5, "filter")];
    case "slits": return [line(6, "slits")];
    case "raybox": return box(p, 6, 4.4, -3.2);
    case "laser": return box(p, 8, 1.6, -4.2);
    default: return [];
  }
}
/* a source's own body: light that comes back to it stops there */
function box(p, len, wide, back) {
  const c = [at(p, -wide / 2, back), at(p, -wide / 2, back + len), at(p, wide / 2, back + len), at(p, wide / 2, back)];
  return [0, 1, 2, 3].map((i) => ({ kind: "seg", a: c[i], b: c[(i + 1) % 4], role: "body", part: p }));
}

/* where a ray o + t d first meets a surface, t > tiny */
const TINY = 1e-6;
function meet(o, d, s) {
  if (s.kind === "seg") {
    const e = sub(s.b, s.a), den = d.x * e.y - d.y * e.x;
    if (Math.abs(den) < 1e-12) return null;
    const w = sub(s.a, o);
    const t = (w.x * e.y - w.y * e.x) / den, k = (w.x * d.y - w.y * d.x) / den;
    if (t <= TINY || k < 0 || k > 1) return null;
    return { t, k };
  }
  // an arc of a circle: the nearer crossing that lies on the arc
  const w = sub(o, s.c), b = dot(w, d), cc = dot(w, w) - s.r * s.r, disc = b * b - cc;
  if (disc < 0) return null;
  const q = Math.sqrt(disc);
  for (const t of [-b - q, -b + q]) {
    if (t <= TINY) continue;
    const p = add(o, d, t);
    if (dot(sub(p, s.c), s.axis) / s.r >= s.cosMax - 1e-9) return { t };
  }
  return null;
}

/* the fraction a glass face reflects (unpolarised light) */
function fresnel(n1, n2, ci, ct) {
  const rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), rp = (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct);
  return (rs * rs + rp * rp) / 2;
}

const between = (deg) => Math.round(deg * 10) / 10;
const angleOf = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / RAD;

/* a colour filter lets its own band through */
const PASS = { red: [590, 720], green: [495, 575], blue: [400, 495] };
const passes = (colour, nm) => !nm || (nm >= PASS[colour][0] && nm <= PASS[colour][1]);

/* ── tracing ─────────────────────────────────────────────────── */
const MAX_BOUNCES = 40, DIM = 0.025;

/**
 * Trace one ray and all the light it splits into.
 * ray: { o, d, nm, I, white, src, tag }
 * Returns paths [{ pts, nm, I, white, src, tag, diff }], events, deposits on screens, slit patterns.
 * opts.main: keep to the one main path (no weak reflections), as the image finder needs.
 */
export function traceRay(all, ray, opts = {}, out = { paths: [], events: [], deposits: [], patterns: [] }) {
  const queue = [{ ...ray, n: 1, depth: 0, seq: ray.seq || [] }];
  while (queue.length) {
    const r = queue.shift();
    let { o, d } = r;
    const pts = [o];
    const path = { pts, nm: r.nm, I: r.I, white: r.white, src: r.src, tag: r.tag, diff: r.diff, weak: r.weak, seq: r.seq, end: null };
    out.paths.push(path);
    let n = r.n, I = r.I, seq = r.seq;
    for (let bounce = r.depth; bounce < MAX_BOUNCES; bounce++) {
      let best = null;
      for (const s of all) {
        if (s.part.id === r.skip && s.role === "body") continue;
        const m = meet(o, d, s);
        if (m && (!best || m.t < best.t)) best = { ...m, s };
      }
      const edge = toEdge(o, d);
      if (!best || best.t > edge) { pts.push(add(o, d, edge)); path.end = { o, d, n }; break; }
      const p = add(o, d, best.t), s = best.s, part = s.part;
      pts.push(p);
      const last = { o: p, d };
      path.end = { o: p, d, n };
      if (s.role === "body" || s.role === "card") { out.events.push({ kind: "stop", part, p, src: r.src }); break; }
      if (s.role === "screen") {
        const { u } = axes(part);
        const front = dot(d, u) < 0;
        if (front && !r.diff) out.deposits.push({ screen: part.id, s: dot(sub(p, part), axes(part).v), nm: r.nm, I, white: r.white, src: r.src, tag: r.tag });
        out.events.push({ kind: "screen", part, p, front, src: r.src, nm: r.nm, I, tag: r.tag });
        break;
      }
      if (s.role === "pinhole") {
        if (Math.abs(dot(sub(p, part), axes(part).v)) <= part.hole / 2) { o = add(p, d, 1e-4); pts.pop(); continue; }
        out.events.push({ kind: "stop", part, p, src: r.src }); break;
      }
      if (s.role === "filter") {
        if (!passes(part.colour, r.nm)) { out.events.push({ kind: "stop", part, p, src: r.src, nm: r.nm }); break; }
        out.events.push({ kind: "filter", part, p, src: r.src, nm: r.nm });
        I *= 0.85; o = add(p, d, 1e-4); continue;
      }
      if (s.role === "slits") {
        const { u, v } = axes(part), off = dot(sub(p, part), v);
        if (Math.abs(off) > SLIT_WINDOW || !r.nm || r.diff) { out.events.push({ kind: "stop", part, p, src: r.src }); break; }
        const fwd = dot(d, u) > 0 ? u : { x: -u.x, y: -u.y };
        const side = { x: -fwd.y, y: fwd.x };
        const s0 = dot(d, side);
        out.events.push({ kind: "diffract", part, p, src: r.src, nm: r.nm });
        out.patterns.push({ part, p, fwd, side, s0, nm: r.nm, I, white: r.white });
        for (const { m, w } of orders(part, r.nm)) {
          const sn = s0 + m * r.nm / gapNm(part);
          if (Math.abs(sn) >= 1) continue;
          const nd = add({ x: fwd.x * Math.sqrt(1 - sn * sn), y: fwd.y * Math.sqrt(1 - sn * sn) }, side, sn);
          queue.push({ o: add(p, nd, 1e-4), d: nd, nm: r.nm, I: I * w, white: r.white, src: r.src, tag: r.tag, n, depth: bounce + 1, seq: [...seq, part.id], diff: m !== 0 || part.kind === "double" || part.kind === "single" });
        }
        break;
      }
      if (s.role === "mirror") {
        const { u } = axes(part);
        if (dot(d, u) >= 0) { out.events.push({ kind: "stop", part, p, src: r.src }); break; } // its painted back
        const nd = { x: d.x - 2 * dot(d, u) * u.x, y: d.y - 2 * dot(d, u) * u.y };
        out.events.push({ weak: r.weak, kind: "reflect", part, p, normal: u, i: between(angleOf({ x: -d.x, y: -d.y }, u)), r: between(angleOf(nd, u)), din: d, dout: nd, src: r.src, nm: r.nm, tag: r.tag });
        d = nd; o = p; seq = [...seq, part.id]; continue;
      }
      if (s.role === "curved") {
        const N0 = unit(sub(p, s.c));
        const front = s.inward ? { x: -N0.x, y: -N0.y } : N0; // the shiny side faces out of the bowl or the bulge
        if (dot(d, front) >= 0) { out.events.push({ kind: "stop", part, p, src: r.src }); break; }
        // an ideal mirror, as the formula has it: it turns a ray by its height above the axis,
        // just as a lens does, so every ray from a point meets again at its image
        const { u, v } = axes(part), h = dot(sub(p, part), v), fs = part.type === "concave" ? part.f : -part.f;
        const slope = dot(d, v) / Math.abs(dot(d, u)) - h / fs;
        const nd = unit({ x: u.x + slope * v.x, y: u.y + slope * v.y });
        // the normal that turns d into nd, for the angles shown
        const bis = unit(sub(nd, d));
        out.events.push({ weak: r.weak, kind: "reflect", part, p, normal: bis, i: between(angleOf({ x: -d.x, y: -d.y }, bis)), r: between(angleOf(nd, bis)), din: d, dout: nd, src: r.src, nm: r.nm, tag: r.tag });
        d = nd; o = p; seq = [...seq, part.id]; continue;
      }
      if (s.role === "lens") {
        const { u, v } = axes(part);
        const h = dot(sub(p, part), v), a = dot(d, u), b = dot(d, v);
        const f = part.type === "diverging" ? -part.f : part.f;
        const slope = b / Math.abs(a) - h / f;
        const nd = unit({ x: Math.sign(a) * u.x + slope * v.x, y: Math.sign(a) * u.y + slope * v.y });
        out.events.push({ kind: "lens", part, p, din: d, dout: nd, src: r.src, nm: r.nm, tag: r.tag });
        d = nd; o = p; seq = [...seq, part.id]; continue;
      }
      if (s.role === "glass") {
        const N = s.kind === "arc" ? unit(sub(p, s.c)) : s.out;
        const entering = dot(d, N) < 0;
        const ng = nOf(part.mat, r.nm);
        const n1 = entering ? n : ng, n2 = entering ? 1 : 1;
        const n2r = entering ? ng : 1;
        const face = entering ? N : { x: -N.x, y: -N.y }; // the normal on the side the light comes from
        const ci = -dot(d, face), eta = n1 / n2r, k = 1 - eta * eta * (1 - ci * ci);
        const refl = { x: d.x + 2 * ci * face.x, y: d.y + 2 * ci * face.y };
        const iDeg = between(Math.acos(Math.min(1, ci)) / RAD);
        if (k < 0) {
          out.events.push({ weak: r.weak, kind: "tir", part, p, normal: face, i: iDeg, r: iDeg, n1, n2: n2r, din: d, dout: refl, src: r.src, nm: r.nm, tag: r.tag, crit: between(Math.asin(n2r / n1) / RAD) });
          d = refl; o = p; seq = [...seq, part.id + ":t"]; continue;
        }
        const ct = Math.sqrt(k);
        const nd = unit({ x: eta * d.x + (eta * ci - ct) * face.x, y: eta * d.y + (eta * ci - ct) * face.y });
        const R = fresnel(n1, n2r, ci, ct);
        out.events.push({ weak: r.weak, kind: "refract", part, p, normal: face, i: iDeg, r: between(Math.acos(Math.min(1, ct)) / RAD), n1, n2: n2r, din: d, dout: nd, src: r.src, nm: r.nm, tag: r.tag, entering, crit: n1 > n2r ? between(Math.asin(n2r / n1) / RAD) : null });
        if (!opts.main && I * R > DIM) queue.push({ o: p, d: refl, nm: r.nm, I: I * R, white: r.white, src: r.src, tag: r.tag, n, depth: bounce + 1, seq: [...seq, part.id + ":r"], weak: true });
        I *= 1 - R; d = nd; o = p; n = n2r; void n2; seq = [...seq, part.id]; continue;
      }
      void last;
      break;
    }
    path.seq = seq;
    path.Iend = I;
  }
  return out;
}

/* how far a ray goes before it leaves the board */
function toEdge(o, d) {
  let t = Infinity;
  if (d.x > 1e-12) t = Math.min(t, (BOARD.w - o.x) / d.x); else if (d.x < -1e-12) t = Math.min(t, -o.x / d.x);
  if (d.y > 1e-12) t = Math.min(t, (BOARD.h - o.y) / d.y); else if (d.y < -1e-12) t = Math.min(t, -o.y / d.y);
  return Math.max(0, t);
}

/* ── slits: the wave sums ────────────────────────────────────── */
const gapNm = (s) => (s.kind === "grating" ? 1e6 / s.lines : s.kind === "double" ? s.d * 1e6 : s.slit * 1e6);
/* the bright directions a slit plate sends a ray out along, and how bright */
function orders(s, nm) {
  if (s.kind === "single") return [{ m: 0, w: 0.9 }];
  if (s.kind === "double") {
    const list = [];
    for (let m = -4; m <= 4; m++) list.push({ m, w: 0.9 * envelope(s, Math.abs(m * nm / gapNm(s)), nm) / 9 * 3 });
    return list;
  }
  const list = [];
  for (let m = -6; m <= 6; m++) if (Math.abs(m * nm / gapNm(s)) < 1) list.push({ m, w: m === 0 ? 0.4 : 0.6 / 4 });
  return list;
}
function envelope(s, sn, nm) {
  const a = (s.kind === "single" ? s.slit : Math.min(s.slit, s.d / 2)) * 1e6;
  const beta = Math.PI * a * sn / nm;
  return Math.abs(beta) < 1e-9 ? 1 : (Math.sin(beta) / beta) ** 2;
}
/** How bright light from slits is, at sin(angle) sn from straight on (0..1). */
export function slitIntensity(s, sn, nm) {
  const env = envelope(s, sn, nm);
  if (s.kind === "single") return env;
  const g = Math.PI * gapNm(s) * sn / nm;
  if (s.kind === "double") return env * Math.cos(g) ** 2;
  const N = 24, top = Math.sin(N * g), bot = Math.sin(g);
  return Math.abs(bot) < 1e-9 ? 1 : (top / (N * bot)) ** 2;
}

/* ── the light the sources send out ──────────────────────────── */
export function emit(p, opts = {}) {
  const { u, v } = axes(p);
  const rays = [];
  const send = (o, d, nm, I, white, tag) => rays.push({ o, d, nm, I, white, src: p.id, tag, skip: p.id });
  if (p.type === "raybox") {
    const front = at(p, 0, 3);
    const n = p.rays, gap = 1.3;
    for (let k = 0; k < n; k++) {
      const s = (k - (n - 1) / 2) * gap, o = add(front, v, s);
      if (COLOURS[p.colour]) send(o, u, COLOURS[p.colour], 1, false, k);
      else for (const nm of WHITE) send(o, u, nm, 1, true, k);
    }
  } else if (p.type === "laser") {
    send(at(p, 0, 3.9), u, p.nm, 1, false, 0);
  } else if (p.type === "lamp") {
    const big = p.size === "large";
    const spots = big ? 9 : 1, each = opts.dense ? (big ? 160 : 720) : (big ? 90 : 360);
    for (let k = 0; k < spots; k++) {
      const s = big ? (k - (spots - 1) / 2) * (3 / (spots - 1)) : 0;
      const o = add(p, v, s);
      for (let j = 0; j < each; j++) {
        const t = (j + 0.5) / each * 2 * Math.PI;
        send(o, { x: Math.cos(t), y: Math.sin(t) }, 0, big ? 1 / spots * 3 : 1, false, k);
      }
    }
  }
  return rays;
}

/* ── the whole bench ─────────────────────────────────────────── */
export function surfaces(parts) { return parts.flatMap(pieces); }

/** Trace every source on the bench. */
export function simulate(parts) {
  const all = surfaces(parts);
  const out = { paths: [], events: [], deposits: [], patterns: [] };
  for (const p of parts) for (const ray of emit(p)) traceRay(all, ray, {}, out);
  for (const c of parts.filter((p) => p.type === "candle")) candleRays(c, parts, all, out);
  return out;
}

/* ── objects and their images ────────────────────────────────── */
export const tip = (c) => at(c, c.h);
const SPREAD = 2048;

/* the first mirror or lens the candle faces: what its ray diagram is drawn for */
export function target(c, parts) {
  const { u } = axes(c);
  let best = null;
  for (const p of parts) {
    if (!["concave", "convex", "converging", "diverging", "mirror", "block", "semi", "prism"].includes(p.type)) continue;
    const w = sub(p, c), ahead = dot(w, u);
    if (ahead <= 0.5) continue;
    const off = Math.abs(dot(w, axes(c).v));
    if (off > ahead * 1.2 + 6) continue;
    if (!best || ahead < best.ahead) best = { p, ahead };
  }
  return best?.p || null;
}

/* the rays drawn from the candle's tip: the three rules of a ray diagram, or a fan */
function candleRays(c, parts, all, out) {
  const t = tip(c), aim = target(c, parts);
  const dirs = [];
  if (aim && c.rays === "principal" && ["concave", "convex", "converging", "diverging"].includes(aim.type)) {
    const { u } = axes(aim), back = { x: -u.x, y: -u.y };
    const lens = aim.type === "converging" || aim.type === "diverging";
    const towards = dot(sub(aim, t), u) > 0 ? u : back; // along the axis, towards the lens or mirror
    dirs.push(towards); // parallel to the axis
    dirs.push(unit(sub(aim, t))); // to the middle of the lens, or the pole of the mirror
    const f = aim.f;
    let F;
    if (lens) F = add(aim, towards, aim.type === "converging" ? -f : f); // the near focus; the far one for a diverging lens
    else F = add(aim, u, aim.type === "concave" ? f : -f); // in front of a concave mirror, behind a convex one
    const toF = unit(sub(F, t));
    if (dot(toF, towards) > 0.05) dirs.push(toF);
    if (!lens) { const C = add(aim, u, aim.type === "concave" ? 2 * f : -2 * f), toC = unit(sub(C, t)); if (dot(toC, towards) > 0.05) dirs.push(toC); }
  } else if (aim) {
    const span = spanOf(t, aim);
    for (let k = 0; k < 7; k++) { const a = span[0] + (span[1] - span[0]) * (k + 0.5) / 7; dirs.push({ x: Math.cos(a), y: Math.sin(a) }); }
  } else {
    const { u } = axes(c);
    for (let k = -3; k <= 3; k++) dirs.push(dirOf(c.a + k * 8)), void u;
  }
  dirs.forEach((d, k) => traceRay(all, { o: t, d, nm: 0, I: 1, white: false, src: c.id, tag: `c${k}` }, { main: true }, out));
}
/* the angles from a point that just take in a part */
function spanOf(pt, p) {
  const { v } = axes(p), half = (p.type === "block" ? Math.max(p.w, p.h) : p.type === "semi" ? p.r * 2 : p.type === "prism" ? p.s : p.type === "mirror" ? p.len : aperture(p)) / 2 * 0.9;
  const a1 = Math.atan2(p.y + v.y * half - pt.y, p.x + v.x * half - pt.x), a2 = Math.atan2(p.y - v.y * half - pt.y, p.x - v.x * half - pt.x);
  let lo = Math.min(a1, a2), hi = Math.max(a1, a2);
  if (hi - lo > Math.PI) [lo, hi] = [hi, lo + 2 * Math.PI];
  return [lo, hi];
}

/** Where rays from one point end up meeting, for every way through the optics. */
export function imagesOf(pt, parts, all = surfaces(parts), skip = null, spread = SPREAD) {
  const groups = new Map();
  for (let k = 0; k < spread; k++) {
    const t = (k + 0.5) / spread * 2 * Math.PI;
    const out = traceRay(all, { o: pt, d: { x: Math.cos(t), y: Math.sin(t) }, nm: 0, I: 1, src: skip, skip }, { main: true });
    const path = out.paths[0];
    if (!path.seq.length || out.events.some((e) => e.kind === "diffract")) continue;
    const key = path.seq.join(">");
    // the last time the light was turned: where it set off on its final straight line
    const last = [...out.events].reverse().find((e) => e.dout);
    if (!last) continue;
    // how far from its middle the ray met the first mirror or lens: the formulas hold near the middle
    const first = out.events.find((e) => e.dout);
    const h = Math.abs(dot(sub(first.p, first.part), axes(first.part).v));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ k, h, o: last.p, d: last.dout });
  }
  const found = [];
  for (const [key, list] of groups) {
    if (list.length < 5) continue;
    // keep to the rays that pass near the middle: the mirror and lens formulas are for those
    const use = [...list].sort((a, b) => a.h - b.h).slice(0, Math.max(3, Math.ceil(list.length * 0.15)));
    const img = meetPoint(use);
    found.push({ key, seq: key.split(">"), count: list.length, ...img });
  }
  return found.sort((a, b) => b.count - a.count);
}

/* the point nearest to a bundle of lines; whether the light really meets there */
function meetPoint(list) {
  let a = 0, b = 0, c = 0, px = 0, py = 0;
  for (const { o, d } of list) {
    const m11 = 1 - d.x * d.x, m12 = -d.x * d.y, m22 = 1 - d.y * d.y;
    a += m11; b += m12; c += m22;
    px += m11 * o.x + m12 * o.y; py += m12 * o.x + m22 * o.y;
  }
  const det = a * c - b * b;
  const spread = Math.max(...list.map((l) => angleOf(l.d, list[0].d)));
  if (det < 1e-9 * list.length * list.length || spread < 0.02) return { infinite: true, p: null, real: null };
  const p = { x: (c * px - b * py) / det, y: (a * py - b * px) / det };
  const ahead = list.reduce((n, { o, d }) => n + dot(sub(p, o), d), 0) / list.length;
  return { infinite: false, p, real: ahead > 0 };
}

/**
 * The image of a candle: its foot and its tip, through the way most of its light goes.
 * Every other way it can be seen (two mirrors make several) comes too.
 */
export function candleImages(c, parts, spread = SPREAD) {
  const all = surfaces(parts);
  const foot = imagesOf({ x: c.x, y: c.y }, parts, all, c.id, spread), top = imagesOf(tip(c), parts, all, c.id, spread);
  const list = [];
  for (const t of top) {
    const f = foot.find((g) => g.key === t.key);
    if (!f) continue;
    list.push({ key: t.key, seq: t.seq, count: t.count + f.count, foot: f.p, tip: t.p, real: t.real ?? f.real, infinite: t.infinite || f.infinite });
  }
  list.sort((a, b) => b.count - a.count);
  // two ways round can land on the same place (mirrors at 60 degrees): that is one image
  return list.filter((im, i) => !list.slice(0, i).some((o) => !o.infinite && !im.infinite && Math.hypot(o.foot.x - im.foot.x, o.foot.y - im.foot.y) < 0.4 && Math.hypot(o.tip.x - im.tip.x, o.tip.y - im.tip.y) < 0.4));
}

/**
 * The measurements of an image, real-is-positive as WAEC writes them:
 * u, v and f in cm (v < 0 for a virtual image), m the magnification (< 0 upside down).
 */
export function measure(c, img, parts) {
  const id = img.seq[img.seq.length - 1].split(":")[0];
  const el = parts.find((p) => p.id === id);
  if (!el || img.infinite) return { el, infinite: true };
  const { u: ax, v } = axes(el);
  const d = (p) => Math.abs(dot(sub(p, el), ax));
  const u = d(c), vv = d(img.foot) * (img.real ? 1 : -1);
  const hObj = dot(sub(tip(c), c), v), hImg = dot(sub(img.tip, img.foot), v);
  const flip = el.type === "mirror" ? 1 : 1;
  const m = Math.abs(hObj) < 1e-6 ? 0 : (hImg / hObj) * flip;
  const f = ["concave", "converging"].includes(el.type) ? el.f : ["convex", "diverging"].includes(el.type) ? -el.f : null;
  return { el, u, v: vv, m, f, real: img.real, upright: m > 0 };
}

/* ── screens ─────────────────────────────────────────────────── */
/** The light along a screen, in bins: [{ s, rgb:[r,g,b] }] from rays that land on it. */
export function screenLight(screen, deposits, bins = 240) {
  const half = screen.len / 2, row = Array.from({ length: bins }, () => [0, 0, 0]);
  for (const dp of deposits) {
    if (dp.screen !== screen.id) continue;
    const i = Math.floor((dp.s + half) / screen.len * bins);
    if (i < 0 || i >= bins) continue;
    const col = rayColour(dp.nm, dp.white);
    for (let k = 0; k < 3; k++) row[i][k] += col[k] * dp.I;
  }
  return row;
}

/** The pattern slits throw on a screen: brightness [r,g,b] at points s (cm) along it. */
export function screenPattern(screen, patterns, from, to, steps = 600) {
  const { v } = axes(screen);
  const row = [];
  for (let k = 0; k <= steps; k++) {
    const s = from + (to - from) * k / steps, pt = add(screen, v, s);
    const rgb = [0, 0, 0];
    for (const pat of patterns) {
      const w = unit(sub(pt, pat.p));
      if (dot(w, pat.fwd) <= 0) continue;
      if (dot(pat.fwd, axes(screen).u) >= 0) continue; // the light comes at the screen's back
      const sn = dot(w, pat.side) - pat.s0;
      const I = slitIntensity(pat.part, sn, pat.nm) * pat.I;
      const col = rayColour(pat.nm, pat.white);
      for (let i = 0; i < 3; i++) rgb[i] += col[i] * I;
    }
    row.push({ s, rgb });
  }
  return row;
}

/** Where along the screen slits throw their light, if they do. */
export function patternCentre(screen, patterns) {
  const { u, v } = axes(screen);
  for (const pat of patterns) {
    const den = dot(pat.fwd, u);
    if (Math.abs(den) < 1e-6) continue;
    const t = dot(sub(screen, pat.p), u) / den;
    if (t <= 0) continue;
    const hit = add(pat.p, pat.fwd, t), s = dot(sub(hit, screen), v);
    if (Math.abs(s) <= screen.len / 2) return { s, D: t, pat };
  }
  return null;
}

/** Shadows: how much of a lamp each point of a screen can see, 0..1, in bins. */
export function shadowOf(screen, lamp, parts, bins = 160) {
  const block = surfaces(parts.filter((p) => p !== screen && p !== lamp && ["card", "mirror", "screen", "pinhole", "slits", "raybox", "laser"].includes(p.type)));
  const { v } = axes(screen), lv = axes(lamp).v;
  const spots = lamp.size === "large" ? 21 : 1;
  const row = [];
  for (let i = 0; i < bins; i++) {
    const s = -screen.len / 2 + (i + 0.5) / bins * screen.len, pt = add(screen, v, s);
    let seen = 0;
    for (let k = 0; k < spots; k++) {
      const o = add(lamp, lv, spots > 1 ? (k - (spots - 1) / 2) * (3 / (spots - 1)) : 0);
      const w = sub(pt, o), len = Math.hypot(w.x, w.y), d = { x: w.x / len, y: w.y / len };
      let clear = true;
      for (const s2 of block) {
        const m = meet(o, d, s2);
        if (!m || m.t >= len - 1e-6) continue;
        if (s2.role === "pinhole" && Math.abs(dot(sub(add(o, d, m.t), s2.part), axes(s2.part).v)) <= s2.part.hole / 2) continue;
        clear = false; break;
      }
      if (clear) seen++;
    }
    // the light must reach the front of the screen
    const facing = dot(sub(lamp, screen), axes(screen).u) > 0;
    row.push(facing ? seen / spots : 0);
  }
  return row;
}

/** The images two plane mirrors make of a candle, counted. */
export const planeImages = (imgs) => imgs.filter((i) => !i.infinite && i.seq.every((s) => s && !s.includes(":"))).length;

/**
 * A candle's light on a screen: rays from points all the way up it, each point
 * its own colour (flame at the top), so a focused image is the candle itself.
 * Returns [{ s, k }] where k is 0 at the foot and 1 at the flame.
 */
export function candleOnScreen(c, parts, screen, points = 12, fan = 360) {
  const all = surfaces(parts), { u, v } = axes(c), hits = [];
  for (let i = 0; i < points; i++) {
    const k = i / (points - 1), o = add(c, v, c.h * k);
    for (let j = 0; j < fan; j++) {
      const t = ((j + 0.5) / fan - 0.5) * Math.PI * 0.95;
      const d = { x: u.x * Math.cos(t) + v.x * Math.sin(t), y: u.y * Math.cos(t) + v.y * Math.sin(t) };
      const out = traceRay(all, { o, d, nm: 0, I: 1, src: c.id }, { main: true });
      const hit = out.events.find((e) => e.kind === "screen" && e.part === screen && e.front);
      if (hit) hits.push({ s: dot(sub(hit.p, screen), axes(screen).v), k });
    }
  }
  return hits;
}
