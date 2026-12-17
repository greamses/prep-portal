/* ═══════════════════════════════════════════════════════════════════════════
   A TABLE OF VALUES FROM AN EQUATION

   Pure: no DOM. Each equation becomes a column (or two) that can say what it
   comes to at any x:

     y = 3x + 2, 2x + y = 12     one column, y worked out for each x
     x² + y² = 25                one column, two values of y where there are two
     2x + 3 = 11                 a column for each SIDE: where they agree is the answer
     x² − 5x + 6                 one column, what the expression comes to
     z = 2x + y                  a letter more than a table has room for: it is HELD
                                 at a number, and the table is a slice

   Values are exact (fractions) wherever the algebra is; a root or a sine that
   is not a fraction is a decimal, and says so (`exact: false`). `graph` is the
   same column as the Graph tool reads it, in x and y whatever its letters were.
   ═══════════════════════════════════════════════════════════════════════════ */

import * as A from "./ast.js";
import * as R from "./rational.js";
import { copy } from "./calculus.js";
import { plain } from "./layout.js";
import { substituteAll } from "./ops.js";
import { valueAt } from "./verify.js";
import { hasMatrix } from "./matrix-eval.js";

const put = (root, name, r) => { const s = substituteAll(root, name, r); return s.error ? root : s.eq; };
const exactOf = (node) => { try { return A.exactValue(node); } catch { return null; } };
const real = (r) => ({ r, n: R.toNumber(r), exact: true });
const float = (n) => ({ n, exact: false });
export const textOf = (v) => (v.exact ? R.toText(v.r).replace(/-/g, "−") : String(+v.n.toFixed(3)).replace(/-/g, "−"));

/** What one side comes to with these letters put in: a value, or null where it has none (1/0, √−1). */
function sideAt(side, env) {
  let root = A.expression(side);
  for (const [k, r] of Object.entries(env)) root = put(root, k, r);
  const r = exactOf(root.e);
  if (r) return real(r);
  let n = NaN;
  try { n = valueAt(side, Object.fromEntries(Object.entries(env).map(([k, v]) => [k, R.toNumber(v)]))); } catch { n = NaN; }
  return Number.isFinite(n) && Math.abs(n) < 1e12 ? float(Math.abs(n) < 1e-12 ? 0 : n) : null;
}

const rootOf = (r) => {                       // an exact square root, or null
  const part = (k) => { const s = BigInt(Math.round(Math.sqrt(Number(k)))); return s * s === k ? s : null; };
  if (R.isNegative(r)) return null;
  const n = part(r.n), d = part(r.d);
  return n === null || d === null ? null : R.rat(n, d);
};

/** l = r with everything but `out` put in: every value `out` can have, or null when it cannot be read off. */
function solveFor(eq, out, env) {
  const gap = (y) => {
    const e = { ...env, [out]: R.rat(BigInt(y)) };
    const l = sideAt(eq.l, e), r = sideAt(eq.r, e);
    if (!l || !r) return null;
    return l.exact && r.exact ? real(R.sub(l.r, r.r)) : float(l.n - r.n);
  };
  const g = [0, 1, 2, 3, 5].map(gap);
  if (g.some((v) => !v)) return null;
  const near = (p, q) => Math.abs(p - q) < 1e-7 * Math.max(1, Math.abs(p), Math.abs(q));
  const a = (g[2].n - 2 * g[1].n + g[0].n) / 2, b = g[1].n - g[0].n - a, c = g[0].n;
  if (![3, 5].every((y, i) => near(g[3 + i].n, a * y * y + b * y + c))) return null;       // not a first or second power
  const exact = g.every((v) => v.exact);
  const half = R.rat(1n, 2n);
  const ea = exact && R.mul(half, R.add(R.sub(g[2].r, R.add(g[1].r, g[1].r)), g[0].r));
  const eb = exact && R.sub(R.sub(g[1].r, g[0].r), ea);
  if (exact ? R.isZero(ea) : near(a, 0)) {
    if (exact ? R.isZero(eb) : near(b, 0)) return [];                                        // no out left in it here
    return [exact ? real(R.div(R.neg(g[0].r), eb)) : float(-c / b)];
  }
  if (exact) {
    const disc = R.sub(R.mul(eb, eb), R.mul(R.rat(4n), R.mul(ea, g[0].r)));
    if (R.isNegative(disc)) return [];
    const s = rootOf(disc);
    const two = R.add(ea, ea);
    if (s) return (R.isZero(s) ? [s] : [R.neg(s), s]).map((q) => real(R.div(R.add(R.neg(eb), q), two))).sort((p, q) => p.n - q.n);
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return [];
  return [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)].sort((p, q) => p - q).map(float);
}

/** The same maths with its letters called x and y, as the Graph tool wants them. */
function renamed(node, names) {
  const n = copy(node);
  A.walk(n, (k) => { if (k.kind === "var" && names[k.name]) k.name = names[k.name]; });
  return n;
}

/** Which letter goes in, which comes out, and which have to be held still. */
export function lettersOf(eq, { swap = false } = {}) {
  const all = A.varsIn(eq).sort();
  const alone = eq.kind === "eq" && [eq.l, eq.r].find((s, i) => s.kind === "var" && !A.varsIn(i ? eq.l : eq.r).includes(s.name));
  if (all.length < 2) return { in: all[0] || "x", out: all[0] === "y" ? "x" : "y", held: [] };
  let out = alone ? alone.name : all.includes("y") ? "y" : all[all.length - 1];
  let inn = all.includes("x") && out !== "x" ? "x" : all.find((v) => v !== out);
  if (swap) [inn, out] = [out, inn];
  return { in: inn, out, held: all.filter((v) => v !== inn && v !== out) };
}

/**
 * The columns an equation makes.
 *   names  { in, out }  the table's letters (the first equation's)
 *   held   { z: rat }   letters kept at one number
 * → { columns: [{ side, label (a tree), graph, at(rat) → [values] | null }] } or { error }
 */
export function columnsFor(line, names, held = {}) {
  if (hasMatrix(line)) return { error: "A matrix has no table of values. Open it on the moving grid instead." };
  let eq = line;
  for (const [k, r] of Object.entries(held)) eq = put(eq, k, r);
  const graphNames = { [names.in]: "x", [names.out]: "y" };
  const letters = A.varsIn(eq);
  const oneSide = (side) => ({
    side: true, label: side, graph: `y = ${plain(renamed(side, graphNames))}`,
    at: (x) => { const v = sideAt(side, { [names.in]: x }); return v && [v]; },
  });
  if (eq.kind === "expr") {
    if (letters.length !== 1 || letters[0] !== names.in) return { error: letters.length ? "That has more than one letter, so it needs an = sign first." : "There is no letter in that to put values in for." };
    return { columns: [oneSide(eq.e)] };
  }
  if (eq.m || (eq.rel && eq.rel !== "=")) return { error: "An inequality is a region, not a list of values. The Graph tool can shade it." };
  if (letters.some((v) => v !== names.in && v !== names.out)) return { error: `It has a letter that is not ${names.in} or ${names.out}.` };
  if (!letters.length) return { error: "There is no letter in that to put values in for." };
  if (!letters.includes(names.out)) {
    // one letter: the two sides are two columns, and the answer is where they agree
    if ([eq.l, eq.r].some((s) => s.kind === "var") && [eq.l, eq.r].some((s) => !A.varsIn(s).length)) return { error: `${plain(eq)} is already the answer, so there is nothing to tabulate.` };
    return { columns: [oneSide(eq.l), oneSide(eq.r)] };
  }
  const own = [[eq.l, eq.r], [eq.r, eq.l]].find(([p, q]) => p.kind === "var" && p.name === names.out && !A.varsIn(q).includes(names.out));
  const at = own
    ? (x) => { const v = sideAt(own[1], { [names.in]: x }); return v && [v]; }
    : (x) => solveFor(eq, names.out, { [names.in]: x });
  if (!own && [0n, 1n, 2n, -1n, 7n].every((x) => at(R.rat(x)) === null)) return { error: `I cannot work out ${names.out} from that for each ${names.in}. Get ${names.out} on its own first.` };
  return { columns: [{ side: false, label: eq, graph: plain(renamed(eq, graphNames)), at }] };
}

/** x from … to … in steps, as exact numbers (never more than 60). */
export function steps(from, to, by) {
  if (R.isZero(by)) return { error: "The step cannot be 0." };
  const up = !R.isNegative(R.sub(to, from));
  const step = up ? R.abs(by) : R.neg(R.abs(by));
  const out = [];
  for (let x = from; (up ? !R.isNegative(R.sub(to, x)) : !R.isNegative(R.sub(x, to))); x = R.add(x, step)) {
    out.push(x);
    if (out.length > 60) return { error: "That is more than 60 rows. Use a bigger step." };
  }
  return { xs: out };
}

/** Where every column agrees, from the rows there are: the rows that do, and the gaps a crossing is hiding in. */
export function meetings(xs, cells) {
  const rows = [], between = [];
  if (!cells[0] || cells[0].length < 2) return { rows, between };
  const one = (r) => r.every((v) => v && v.length === 1);
  const same = (p, q) => (p.exact && q.exact ? R.same(p.r, q.r) : Math.abs(p.n - q.n) < 1e-9);
  cells.forEach((r, i) => { if (r.every((v) => v && v.length) && r[0].some((p) => r.every((v) => v.some((q) => same(p, q))))) rows.push(i); });
  if (cells[0].length === 2) for (let i = 1; i < cells.length; i++) {
    if (rows.includes(i) || rows.includes(i - 1) || !one(cells[i]) || !one(cells[i - 1])) continue;
    const d = (r) => r[0][0].n - r[1][0].n;
    if (d(cells[i - 1]) * d(cells[i]) < 0) between.push([xs[i - 1], xs[i]]);
  }
  return { rows, between };
}
