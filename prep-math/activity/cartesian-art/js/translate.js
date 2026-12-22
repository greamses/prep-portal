/* ============================================================================
   Cartesian Art — moving an equation by (Δx, Δy), and writing it down again
   ----------------------------------------------------------------------------
   A picture drawn with equations is moved by moving its EQUATIONS, so the copy
   stays as editable as the original. The rule is the textbook one:

     y = f(x)   →  y = f(x − Δx) + Δy          (and y < f(x), y ≥ f(x) …)
     x = g(y)   →  x = g(y − Δy) + Δx
     anything else F(x, y) = 0 / < 0 …  →  F(x − Δx, y − Δy)
     (a, b), (c, d)  and  (f(t), g(t))  →  each pair + (Δx, Δy)
     a restriction {−4 ≤ x ≤ 0}         →  its numbers shifted: {2.35 ≤ x ≤ 6.35}

   A line that defines a slider (a = 2) has no x or y in it and stays as it is;
   a polar line (r = …) cannot be moved this way and is reported.

   The letters are read the way expr.js reads them — a run of letters is split
   into the longest known names first — so the x in "exp" or "max" is never
   mistaken for the variable.
   ========================================================================== */

import { FN, CONST } from "./expr.js";

const GREEK_WORDS = ["theta", "alpha", "beta", "gamma", "delta", "phi", "lambda", "mu", "sigma", "omega", "tau", "rho", "epsilon", "pi"];
const NAMES = [...new Set([...Object.keys(FN), ...Object.keys(CONST), ...GREEK_WORDS])]
  .filter((n) => n.length > 1)
  .sort((a, b) => b.length - a.length);
const isLetter = (c) => /[A-Za-zα-ωΑ-Ω]/.test(c);

/** A number written tidily: no float noise, no trailing zeros. */
export const fmt = (v) => String(Number(Number(v).toFixed(10)));
/** "+ 3", "- 2.5", or nothing for 0 */
const plus = (v) => (v === 0 ? "" : v > 0 ? ` + ${fmt(v)}` : ` - ${fmt(-v)}`);
/** x → (x - 6.35277); y → (y + 2) */
const shifted = (name, v) => (v === 0 ? name : `(${name}${v > 0 ? " - " : " + "}${fmt(Math.abs(v))})`);

/** Put `map[name]` in place of each standalone variable `name`. */
export function substitute(src, map) {
  let out = "", i = 0;
  while (i < src.length) {
    const c = src[i];
    if (!isLetter(c)) { out += c; i++; continue; }
    let j = i;
    while (j < src.length && isLetter(src[j])) j++;
    const run = src.slice(i, j);
    let k = 0;
    while (k < run.length) {
      const rest = run.slice(k);
      const hit = NAMES.find((n) => rest.startsWith(n));
      const name = hit || rest[0];
      const last = k + name.length === run.length;
      // x_1 is a name of its own, not x
      const subscripted = last && src[j] === "_";
      out += !hit && map[name] != null && !subscripted ? map[name] : name;
      k += name.length;
    }
    i = j;
  }
  return out;
}

const hasVar = (src, v) => substitute(src, { [v]: "\u0001" }).includes("\u0001");

/** Split "a, b" at its top-level commas. */
function splitTop(s, sep = ",") {
  const parts = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if ("({[".includes(ch)) depth++;
    else if (")}]".includes(ch)) depth--;
    if (ch === sep && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  parts.push(cur);
  return parts;
}

/** The trailing {…} restrictions of a line, and the line before them. */
function splitRestrictions(src) {
  const blocks = [];
  let s = src.trimEnd();
  while (s.endsWith("}")) {
    let depth = 0, k = s.length - 1;
    for (; k >= 0; k--) {
      if (s[k] === "}") depth++;
      else if (s[k] === "{") { depth--; if (depth === 0) break; }
    }
    if (k < 0) break;
    blocks.unshift(s.slice(k + 1, -1));
    s = s.slice(0, k).trimEnd();
  }
  return { main: s, blocks };
}

const NUM = String.raw`[-+]?\s*(?:\d+\.?\d*|\.\d+)`;
const REL = String.raw`<=|>=|≤|≥|<|>`;

/** One restriction moved: a chain on x or y has its numbers shifted, anything else is substituted. */
function moveRestriction(body, dx, dy, map) {
  return splitTop(body).map((part) => {
    const p = part.trim();
    const chain = new RegExp(`^(${NUM})\\s*(${REL})\\s*([xy])\\s*(${REL})\\s*(${NUM})$`).exec(p);
    if (chain) {
      const d = chain[3] === "x" ? dx : dy;
      return `${fmt(parseFloat(chain[1].replace(/\s/g, "")) + d)} ${chain[2]} ${chain[3]} ${chain[4]} ${fmt(parseFloat(chain[5].replace(/\s/g, "")) + d)}`;
    }
    const left = new RegExp(`^([xy])\\s*(${REL})\\s*(${NUM})$`).exec(p);
    if (left) return `${left[1]} ${left[2]} ${fmt(parseFloat(left[3].replace(/\s/g, "")) + (left[1] === "x" ? dx : dy))}`;
    const right = new RegExp(`^(${NUM})\\s*(${REL})\\s*([xy])$`).exec(p);
    if (right) return `${fmt(parseFloat(right[1].replace(/\s/g, "")) + (right[3] === "x" ? dx : dy))} ${right[2]} ${right[3]}`;
    return substitute(p, map);
  }).join(", ");
}

/** A pair "(a, b)" moved by (dx, dy); a pair of numbers stays numbers. */
function movePair(a, b, dx, dy) {
  const num = (t) => new RegExp(`^${NUM}$`).test(t.trim());
  const one = (t, d) => (num(t) ? fmt(parseFloat(t.replace(/\s/g, "")) + d) : d === 0 ? t.trim() : `${t.trim()}${plus(d)}`);
  return `(${one(a, dx)}, ${one(b, dy)})`;
}

/**
 * The line moved by (dx, dy).
 *   → { src } the moved line (the same text when it has nothing to move)
 *   → { src, skip: "polar" } a polar line, left as it was
 */
export function translateLine(src, dx, dy) {
  const text = String(src || "");
  if (!text.trim() || (dx === 0 && dy === 0)) return { src: text };
  const map = { x: shifted("x", dx), y: shifted("y", dy) };
  const { main, blocks } = splitRestrictions(text);
  const tail = blocks.length ? blocks.map((b) => ` {${moveRestriction(b, dx, dy, map)}}`).join("") : "";

  // r = f(θ): not something a shift of x and y can be written into
  if (/^\s*r\s*=/.test(main)) return { src: text, skip: "polar" };

  // a list of points, or a parametric pair: every top-level (a, b) moves
  if (/^\s*\(/.test(main) && !/[=<>≤≥]/.test(main)) {
    const tuples = splitTop(main);
    const moved = tuples.map((t) => {
      const m = /^\s*\((.*)\)\s*$/.exec(t);
      if (!m) return null;
      const ab = splitTop(m[1]);
      return ab.length === 2 ? movePair(ab[0], ab[1], dx, dy) : null;
    });
    if (moved.every(Boolean)) return { src: moved.join(", ") + tail };
  }

  // nothing to move (a slider, a constant): as it was
  if (!hasVar(main, "x") && !hasVar(main, "y") && !blocks.length) return { src: text };

  // y = f(x), y < f(x) …  and  x = g(y) …
  const solved = new RegExp(`^\\s*([xy])\\s*(=|${REL})(.*)$`).exec(main);
  if (solved && !hasVar(solved[3], solved[1])) {
    const v = solved[1], other = v === "y" ? "x" : "y";
    const rhs = substitute(solved[3].trim(), { [other]: map[other] });
    const d = v === "y" ? dy : dx;
    return { src: `${v} ${solved[2]} ${rhs}${plus(d)}${tail}` };
  }

  // anything else: F(x − Δx, y − Δy)
  return { src: substitute(main, map) + tail };
}

/* ── any affine move: rotate, reflect, dilate (and translate) ─────────────────
   A move is the map  (x, y) → (A·x + B·y + E,  C·x + D·y + F).  An equation is moved by
   putting the INVERSE map in place of x and y (a point is on the new curve when the point
   it came from was on the old one), so every kind of line — explicit, implicit, a region,
   and the {…} restrictions too, which are tested point by point — moves the same way.
   `t` (0 … 1) is how far along the move is, for the Play animation: at 0 nothing moves. */

const tidy = (v) => (Math.abs(v) < 1e-12 ? 0 : Math.abs(v - 1) < 1e-12 ? 1 : Math.abs(v + 1) < 1e-12 ? -1 : Number(v.toPrecision(9)));

/** The map for a move of `kind` with parameters `p`, a fraction `t` of the way along. */
export function affineOf(kind, p, t = 1) {
  const a = +p.cx || 0, b = +p.cy || 0;
  if (kind === "rotate" || (kind === "reflect" && p.mirror === "point")) {
    const deg = kind === "rotate" ? (+p.angle || 0) * t : 180 * t;
    const th = (deg * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
    return { A: c, B: -s, C: s, D: c, E: a - c * a + s * b, F: b - s * a - c * b };
  }
  if (kind === "dilate") {
    const k = 1 + ((p.k ?? 1) - 1) * t;
    return { A: k, B: 0, C: 0, D: k, E: a * (1 - k), F: b * (1 - k) };
  }
  if (kind === "reflect") {
    const f = 1 - 2 * t, c = +p.c || 0;                       // folds across the mirror as t runs 0 → 1
    if (p.mirror === "y=c") return { A: 1, B: 0, C: 0, D: f, E: 0, F: c * (1 - f) };
    if (p.mirror === "y=x") return { A: 1 - t, B: t, C: t, D: 1 - t, E: 0, F: 0 };
    if (p.mirror === "y=-x") return { A: 1 - t, B: -t, C: -t, D: 1 - t, E: 0, F: 0 };
    return { A: f, B: 0, C: 0, D: 1, E: c * (1 - f), F: 0 };   // x = c
  }
  return { A: 1, B: 0, C: 0, D: 1, E: (+p.dx || 0) * t, F: (+p.dy || 0) * t };
}

/** The map that undoes `m` (null when it squashes the plane flat). */
export function invertAffine(m) {
  const det = m.A * m.D - m.B * m.C;
  if (Math.abs(det) < 1e-12) return null;
  const A = m.D / det, B = -m.B / det, C = -m.C / det, D = m.A / det;
  return { A, B, C, D, E: -(A * m.E + B * m.F), F: -(C * m.E + D * m.F) };
}

/** a·x + b·y + e, written tidily ("x", "-y + 3", "0.866x + 0.5y - 1.2") */
function linear(a, b, e) {
  const terms = [];
  const term = (k, v) => {
    k = tidy(k);
    if (k === 0) return;
    const sign = k < 0 ? "-" : "+";
    const mag = Math.abs(k);
    terms.push([sign, v ? (mag === 1 ? v : `${fmt(mag)}${v}`) : fmt(mag)]);
  };
  term(a, "x"); term(b, "y"); term(e, "");
  if (!terms.length) return "0";
  return terms.map(([s, t], i) => (i === 0 ? (s === "-" ? `-${t}` : t) : ` ${s} ${t}`)).join("");
}

export const applyAffine = (m, x, y) => [m.A * x + m.B * y + m.E, m.C * x + m.D * y + m.F];
const isIdentity = (m) => [m.A - 1, m.B, m.C, m.D - 1, m.E, m.F].every((v) => Math.abs(v) < 1e-12);

/**
 * The line moved by the map `m`.
 *   → { src }                 the moved line
 *   → { src, skip: "polar" }  r = … cannot be written this way, left as it was
 *   → { src, skip: "flat" }   a move that squashes the plane (scale 0)
 */
export function transformLine(src, m) {
  const text = String(src || "");
  if (!text.trim() || isIdentity(m)) return { src: text };
  if (/^\s*r\s*=/.test(text)) return { src: text, skip: "polar" };
  const inv = invertAffine(m);
  if (!inv) return { src: text, skip: "flat" };

  // a list of points, or a parametric pair: each (a, b) is carried forward by the map
  const { main, blocks } = splitRestrictions(text);
  if (/^\s*\(/.test(main) && !/[=<>≤≥]/.test(main)) {
    const tuples = splitTop(main);
    const num = (t) => new RegExp(`^${NUM}$`).test(t.trim());
    const moved = tuples.map((tp) => {
      const mm = /^\s*\((.*)\)\s*$/.exec(tp);
      if (!mm) return null;
      const ab = splitTop(mm[1]);
      if (ab.length !== 2) return null;
      if (num(ab[0]) && num(ab[1])) {
        const [x, y] = applyAffine(m, parseFloat(ab[0].replace(/\s/g, "")), parseFloat(ab[1].replace(/\s/g, "")));
        return `(${fmt(tidy(x))}, ${fmt(tidy(y))})`;
      }
      const X = `(${ab[0].trim()})`, Y = `(${ab[1].trim()})`;
      const part = (a, b, e) => {
        const bits = [];
        if (tidy(a)) bits.push(tidy(a) === 1 ? X : tidy(a) === -1 ? `-${X}` : `${fmt(tidy(a))}${X}`);
        if (tidy(b)) bits.push(tidy(b) === 1 ? Y : tidy(b) === -1 ? `-${Y}` : `${fmt(tidy(b))}${Y}`);
        let s = bits.join(" + ").replace(/\+ -/g, "- ") || "0";
        if (tidy(e)) s += plus(tidy(e));
        return s;
      };
      return `(${part(m.A, m.B, m.E)}, ${part(m.C, m.D, m.F)})`;
    });
    if (moved.every(Boolean)) {
      const tail = blocks.length ? blocks.map((bk) => ` {${substitute(bk, { x: `(${linear(inv.A, inv.B, inv.E)})`, y: `(${linear(inv.C, inv.D, inv.F)})` })}}`).join("") : "";
      return { src: moved.join(", ") + tail };
    }
  }

  const X = linear(inv.A, inv.B, inv.E), Y = linear(inv.C, inv.D, inv.F);
  const map = {};
  if (X !== "x") map.x = /^-?[a-z]$/.test(X) ? X : `(${X})`;
  if (Y !== "y") map.y = /^-?[a-z]$/.test(Y) ? Y : `(${Y})`;
  // "-x" in place of x inside x^2 must stay bracketed
  for (const k of Object.keys(map)) if (map[k].startsWith("-")) map[k] = `(${map[k]})`;
  return { src: substitute(text, map) };
}

/* ── keeping moved lines EXACT ────────────────────────────────────────────────
   Substituting the inverse map into y = f(x) gives a correct equation, but one the grapher
   can only trace as an IMPLICIT curve: on a coarse grid, and broken up wherever a
   {restriction} cuts it. A drawing made of short restricted pieces (the letter R) then
   comes out gapped, and its fill floods out through the gaps (correction 2026-12-22).
   So a line that is solved for x or y stays solved:
     · a map that only scales or swaps the axes (reflections, dilations, quarter turns)
       is solved back into y = … or x = …, with its restriction worked out as numbers;
     · any other turn makes a restricted line a PARAMETRIC curve: the point (t, f(t)) carried
       through the map, for t over the restriction — exact and continuous at any angle.
   Everything else falls back to transformLine. */

const EPS = 1e-12;
const wrapIf = (s) => (/^[a-z]$/.test(s) ||   // "-x" keeps its brackets: (-x)^2 is not -x^2
   /^\(.*\)$/.test(s) && balanced(s.slice(1, -1)) ? s : `(${s})`);
function balanced(s) { let d = 0; for (const c of s) { if (c === "(") d++; else if (c === ")" && --d < 0) return false; } return d === 0; }

/** k·w + c tidily, e.g. "2x - 1", "-y", "0.5x" */
function lin1(k, w, c) {
  k = tidy(k); c = tidy(c);
  let s = k === 0 ? "" : k === 1 ? w : k === -1 ? `-${w}` : `${fmt(k)}${w}`;
  if (c) s = s ? `${s}${plus(c)}` : fmt(c);
  return s || "0";
}

/** "k(g) + c" tidily */
function scaleShift(g, k, c) {
  k = tidy(k); c = tidy(c);
  let s = k === 1 ? g : k === -1 ? `-${wrapIf(g)}` : `${fmt(k)}${wrapIf(g)}`;
  return c ? `${s}${plus(c)}` : s;
}

/** a single numeric chain  a ≤ v ≤ b  (or < ), else null */
function chainOf(body) {
  const m = new RegExp(`^\\s*(${NUM})\\s*(${REL})\\s*([xyt])\\s*(${REL})\\s*(${NUM})\\s*$`).exec(body);
  if (!m) return null;
  const a = parseFloat(m[1].replace(/\s/g, "")), b = parseFloat(m[5].replace(/\s/g, ""));
  return { lo: Math.min(a, b), hi: Math.max(a, b), v: m[3], op1: m[2], op2: m[4] };
}

/** A restriction re-written for new axes: each original variable is  k·w + c  in the new ones. */
function moveRestrictionLinear(body, O) {
  return splitTop(body).map((part) => {
    const ch = chainOf(part);
    if (ch && O[ch.v]) {
      const { k, w, c } = O[ch.v];
      const u1 = (ch.lo - c) / k, u2 = (ch.hi - c) / k;
      const op = ch.op1 === ch.op2 ? ch.op1 : "≤";
      return `${fmt(tidy(Math.min(u1, u2)))} ${op} ${w} ${op} ${fmt(tidy(Math.max(u1, u2)))}`;
    }
    const map = {};
    for (const v of ["x", "y"]) if (O[v]) map[v] = wrapIf(lin1(O[v].k, O[v].w, O[v].c));
    return substitute(part.trim(), map);
  }).join(", ");
}

/**
 * The line moved by the map `m`, kept exact where it can be.
 *   → { src }                  the moved line
 *   → { src, range }           a parametric line, t from range.min to range.max
 *   → { src, skip }            as transformLine
 */
export function moveExact(src, m) {
  const text = String(src || "");
  if (!text.trim()) return { src: text };
  const inv = invertAffine(m);
  if (!inv || /^\s*r\s*=/.test(text)) return transformLine(text, m);
  const { main, blocks } = splitRestrictions(text);
  const solved = /^\s*([xy])\s*=(.*)$/.exec(main);
  if (!solved || hasVar(solved[2], solved[1]) || /[<>≤≥=]/.test(solved[2])) return transformLine(text, m);
  const v = solved[1], u = v === "y" ? "x" : "y", rhs = solved[2].trim();

  const diag = Math.abs(inv.B) < EPS && Math.abs(inv.C) < EPS;
  const swap = Math.abs(inv.A) < EPS && Math.abs(inv.D) < EPS;
  if (diag || swap) {
    // each ORIGINAL variable as  k·(new variable) + c
    const O = diag
      ? { x: { k: inv.A, w: "x", c: inv.E }, y: { k: inv.D, w: "y", c: inv.F } }
      : { x: { k: inv.B, w: "y", c: inv.E }, y: { k: inv.C, w: "x", c: inv.F } };
    // O[v] = g(O[u])  →  w_v = (g(O[u]) − c_v) / k_v
    const g = substitute(rhs, { [u]: wrapIf(lin1(O[u].k, O[u].w, O[u].c)) });
    const body = scaleShift(g, 1 / O[v].k, -O[v].c / O[v].k);
    const tail = blocks.map((b) => ` {${moveRestrictionLinear(b, O)}}`).join("");
    return { src: `${O[v].w} = ${body}${tail}` };
  }

  // a real turn: a line restricted on its own variable becomes parametric
  if (blocks.length === 1) {
    const ch = chainOf(blocks[0]);
    if (ch && ch.v === u) {
      const g = wrapIf(substitute(rhs, { [u]: "t" }));
      const P = v === "y" ? ["t", g] : [g, "t"];
      const comb = (a, b, e) => {
        const bits = [];
        for (const [k, s] of [[tidy(a), P[0]], [tidy(b), P[1]]]) {
          if (!k) continue;
          bits.push(k === 1 ? s : k === -1 ? `-${s}` : `${fmt(k)}${s}`);
        }
        let out = bits.join(" + ").replace(/\+ -/g, "- ") || "0";
        if (tidy(e)) out += plus(tidy(e));
        return out;
      };
      return { src: `(${comb(m.A, m.B, m.E)}, ${comb(m.C, m.D, m.F)})`, range: { min: fmt(ch.lo), max: fmt(ch.hi) } };
    }
  }
  return transformLine(text, m);
}
