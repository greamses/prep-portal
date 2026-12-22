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
