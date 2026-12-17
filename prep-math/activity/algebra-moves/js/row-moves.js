/* ═══════════════════════════════════════════════════════════════════════════
   SOLVING WITH A MATRIX

   Equations written as a matrix are only half a method: the other half is the
   way back to x = 5 and y = 2. This is that half, three ways.

   ROWS (Gauss). The augmented matrix is the equations with the letters left
   out, so what may be done to a row is what may be done to an equation: swap
   two, divide one by a number, take a multiple of one from another. Tap a
   number and the row move that makes it the 1 or the 0 it should be is there.
   When the left is 1s down the slope and 0s elsewhere, each row IS an answer.

   CRAMER. x = (the determinant with the x column swapped for the answers) over
   (the determinant): one card for each letter.

   THE INVERSE. AX = B, so X = A⁻¹B.

   Everything is exact (fractions, never decimals), and a row move is allowed
   only when the reduced form before and after is the same — that is, when the
   two matrices have exactly the same answers.
   ═══════════════════════════════════════════════════════════════════════════ */

import * as A from "./ast.js";
import * as R from "./rational.js";
import { plain } from "./layout.js";
import { copy } from "./calculus.js";
import { detNumber, isSquare, numbersOf } from "./matrix-moves.js";

const SUBS = "₀₁₂₃₄₅₆₇₈₉";
export const rowName = (i) => `R${[...String(i + 1)].map((d) => SUBS[d]).join("")}`;
const txt = (r) => R.toText(r).replace(/-/g, "−");
const front = (r) => (R.isOne(r) ? "" : R.isInt(r) ? txt(r) : `(${txt(r)})`);
const held = (r) => (R.isNegative(r) || !R.isInt(r) ? `(${txt(r)})` : txt(r));

/** The augmented matrix a line is, as { mat, g, letters } — or null. */
export function augOf(eq) {
  const mat = eq?.kind === "expr" ? eq.e : null;
  if (mat?.kind !== "mat" || !mat.aug) return null;
  const g = numbersOf(mat);
  return g ? { mat, g, letters: mat.aug } : null;
}

/** Fully reduced: 1 at the head of each row, 0 above and below it. */
function reduced(g) {
  const w = g.map((r) => [...r]);
  const cols = w[0].length;
  const heads = [];
  let r = 0;
  for (let c = 0; c < cols && r < w.length; c++) {
    const p = w.findIndex((row, i) => i >= r && !R.isZero(row[c]));
    if (p < 0) continue;
    [w[r], w[p]] = [w[p], w[r]];
    const v = w[r][c];
    w[r] = w[r].map((x) => R.div(x, v));
    w.forEach((row, i) => {
      if (i === r || R.isZero(row[c])) return;
      const f = row[c];
      w[i] = row.map((x, k) => R.sub(x, R.mul(f, w[r][k])));
    });
    heads.push(c);
    r++;
  }
  return { w, heads };
}
const sameGrid = (a, b) => a.length === b.length && a.every((row, i) => row.length === b[i].length && row.every((x, j) => R.same(x, b[i][j])));

/** The check on a row move: exactly the same answers before and after. Null when
    the two lines are not this sort of thing, so the ordinary check is used. */
export function rowCheck(prev, next) {
  const a = augOf(prev), b = augOf(next);
  if (!b) return a ? { ok: false, why: "that stops it being a set of equations" } : null;
  if (!a) {
    const plainGrid = prev.kind === "expr" && prev.e.kind === "mat" ? numbersOf(prev.e) : null;
    return plainGrid && sameGrid(plainGrid, b.g) ? { ok: true, why: "" } : { ok: false, why: "those are not the same numbers" };
  }
  return a.letters.join() === b.letters.join() && sameGrid(reduced(a.g).w, reduced(b.g).w)
    ? { ok: true, why: "" } : { ok: false, why: "that changes the answers" };
}

/** What the rows say once reduced: { kind: "one", values } | "none" | "many". */
function outcome(g) {
  const n = g[0].length - 1;
  const { w, heads } = reduced(g);
  if (heads.includes(n)) return { kind: "none" };
  if (heads.length < n) return { kind: "many" };
  return { kind: "one", values: w.slice(0, n).map((r) => r[n]) };
}

/** The row move that comes next, in the order it is taught: a 1 at the top of
    the column (swapping one up if there is one to swap), then 0s under and over
    it. Null when there is nothing left to do. */
function nextStep(g) {
  const n = g[0].length - 1;
  // A row of 0s with a number after the bar has already said "no answer".
  if (g.some((row) => row.slice(0, n).every(R.isZero) && !R.isZero(row[n]))) return null;
  const isUnit = (v) => R.isOne(R.abs(v));
  let r = 0;
  for (let c = 0; c < n && r < g.length; c++) {
    const below = g.map((row, i) => i).filter((i) => i >= r && !R.isZero(g[i][c]));
    if (!below.length) continue;
    if (!isUnit(g[r][c])) {
      const k = below.find((i) => i !== r && R.isOne(g[i][c])) ?? below.find((i) => i !== r && isUnit(g[i][c]))
        ?? (R.isZero(g[r][c]) ? below[0] : undefined);
      if (k !== undefined) return { op: "swap", i: r, k, at: [r, c] };
    }
    if (!R.isOne(g[r][c])) return { op: "divide", i: r, f: g[r][c], at: [r, c] };
    const i = g.findIndex((row, q) => q !== r && !R.isZero(row[c]));
    if (i >= 0) return { op: "take", i, k: r, f: g[i][c], at: [i, c] };
    r++;
  }
  return null;
}

/** A row move as an offer on the menu. */
function rowOffer(eq, aug, step) {
  const { mat, g } = aug;
  const { op, i, k, f, at } = step;
  const becomes = at ? (op === "take" ? "so this becomes 0" : op === "divide" ? "so this becomes 1" : "") : "";
  let mark, label, why, rowsNow, sums = "";
  const from = new Map();
  const written = (vals) => vals.map((v, j) => {
    const cell = A.numberNode(v);
    A.walk(cell, (m) => from.set(m.id, [mat.rows[i][j].id]));
    return cell;
  });
  if (op === "swap") {
    mark = `${rowName(i)} ⇄ ${rowName(k)}`;
    label = `Swap rows ${Math.min(i, k) + 1} and ${Math.max(i, k) + 1}`;
    why = `A 1 here makes the rest easy, and row ${k + 1} can give a better number to start from`;
    rowsNow = () => mat.rows.map((row, q) => (q === i ? mat.rows[k] : q === k ? mat.rows[i] : row));
  } else if (op === "times") {
    mark = `${txt(f)}${rowName(i)}`;
    label = `Multiply row ${i + 1} by ${txt(f)}, to clear the fractions`;
    rowsNow = () => mat.rows.map((row, q) => (q === i ? written(g[i].map((v) => R.mul(v, f))) : row));
  } else if (op === "divide") {
    mark = `${rowName(i)} ÷ ${held(f)}`;
    label = `Divide row ${i + 1} by ${txt(f)}${becomes ? `, ${becomes}` : ""}`;
    why = "This should be a 1";
    rowsNow = () => mat.rows.map((row, q) => (q === i ? written(g[i].map((v) => R.div(v, f))) : row));
  } else {
    const minus = !R.isNegative(f), size = R.abs(f);
    mark = `${rowName(i)} ${minus ? "−" : "+"} ${front(size)}${rowName(k)}`;
    const many = R.isOne(size) ? `row ${k + 1}` : `${txt(size)} × row ${k + 1}`;
    label = `${minus ? `Take ${many} from` : `Add ${many} to`} row ${i + 1}${becomes ? `, ${becomes}` : ""}`;
    why = "This should be a 0";
    const vals = g[i].map((v, j) => R.sub(v, R.mul(f, g[k][j])));
    sums = `: ${vals.map((v, j) => `${txt(g[i][j])} ${minus ? "−" : "+"} ${R.isOne(size) ? "" : `${held(size)}·`}${held(g[k][j])} = ${txt(v)}`).join(", ")}`;
    rowsNow = () => mat.rows.map((row, q) => (q === i ? written(vals) : row));
  }
  return {
    key: "rowop", mark, words: mark, label, hint: "a row move", why,
    run: () => ({ eq: A.expression({ ...mat, rows: rowsNow() }, eq.id), from, mark, note: `${mark}${sums}` }),
  };
}

const rowEquation = (row, letters) => {
  const terms = [];
  letters.forEach((name, j) => {
    const c = row[j];
    if (R.isZero(c)) return;
    const size = R.abs(c);
    const t = R.isOne(size) ? A.vr(name) : A.prod([A.numberNode(size), A.vr(name)]);
    terms.push(R.isNegative(c) ? A.neg(t) : t);
  });
  if (!terms.length) return null;
  return A.eqn(terms.length === 1 ? terms[0] : A.sum(terms), A.numberNode(row[letters.length]));
};

/** Cards a move makes, and the move's face: the very lines it will write, one under the other. */
const lines = (cards) => ({ cards, stack: true, faces: cards.map((c) => ({ src: plain(c.eq) })) });

/** The way back to equations: the answers once they are there, or the rows as
    they stand (to finish by putting one into another). */
function readOffer(aug) {
  const { g, letters } = aug;
  const done = !nextStep(g);
  const end = outcome(g);
  if (done && end.kind === "one") {
    return {
      key: "readrows", mark: "read the answers", label: "Read the answers off the rows", hint: "one card each",
      said: "Each row has one letter left, so each row is an answer.",
      ...lines(letters.map((name, j) => ({ eq: A.eqn(A.vr(name), A.numberNode(end.values[j])), title: "read off the matrix" }))),
    };
  }
  const cards = g.map((row) => rowEquation(row, letters)).filter(Boolean).map((e) => ({ eq: e, title: "a row of the matrix" }));
  return cards.length ? {
    key: "readrows", mark: "rows as equations", label: "Write the rows back as equations", hint: "one card each",
    said: "Each row is an equation again: the letters go back in front of the bar.", ...lines(cards),
  } : null;
}

/** Where an augmented matrix has got to: its next row move, or how it ended. */
export function rowsState(eq) {
  const aug = augOf(eq);
  if (!aug) return null;
  const step = nextStep(aug.g);
  return {
    letters: aug.letters,
    next: step && { offer: rowOffer(eq, aug, step), nodeId: aug.mat.rows[step.at[0]][step.at[1]].id },
    end: step ? null : outcome(aug.g).kind,
    read: readOffer(aug),
  };
}

/** Every row move the tapped glyph could mean, the one that helps first. */
export function rowOffers(eq, nodeId) {
  const aug = augOf(eq);
  if (!aug) return [];
  const { mat, g } = aug;
  const n = g[0].length - 1;
  const step = nextStep(g);
  const read = readOffer(aug);
  let at = null;
  mat.rows.forEach((row, i) => row.forEach((cell, j) => { if (A.findById(cell, nodeId)) at = [i, j]; }));
  const steps = [];
  if (at && at[1] < n) {
    const [i, j] = at, v = g[i][j];
    const others = g.map((_, k) => k).filter((k) => k !== i);
    if (step && step.at[0] === i && step.at[1] === j) steps.push(step);
    if (i !== j && !R.isZero(v)) {
      // the row whose job this column is, first; then any other that has a number there
      for (const k of [...others].sort((a, b) => (b === j) - (a === j))) if (!R.isZero(g[k][j])) steps.push({ op: "take", i, k, f: R.div(v, g[k][j]), at });
    }
    if (!R.isZero(v) && !R.isOne(v)) steps.push({ op: "divide", i, f: v, at });
    if (i === j) for (const k of others) if (!R.isZero(g[k][j])) steps.push({ op: "swap", i, k, at });
    if (!g[i].every(R.isInt)) {
      const gcd = (a, b) => (b ? gcd(b, a % b) : a);
      const all = g[i].reduce((m, x) => (m * x.d) / gcd(m, x.d), 1n);
      steps.push({ op: "times", i, f: R.rat(all) });
    }
  }
  if (!steps.length && step) steps.push(step);
  const seen = new Set();
  const out = steps.map((s) => rowOffer(eq, aug, s)).filter((o) => !seen.has(o.mark) && seen.add(o.mark));
  return read ? (step ? [...out, read] : [read, ...out]) : out;
}

/* ── AX = B ─────────────────────────────────────────────────────────────── */
const isColumn = (m) => m?.kind === "mat" && m.rows[0].length === 1;
/** A number already worked out (−7, 5/2), not a sum still to be done. */
const isOneNumber = (n) => {
  const part = (k) => k.kind === "num";
  const bare = n.kind === "neg" ? n.k : n;
  return part(bare) || (bare.kind === "frac" && part(bare.a) && part(bare.b));
};

/** A matrix of numbers × a column of letters = a column of numbers. */
export function systemOf(eq) {
  if (eq?.kind !== "eq" || eq.m || (eq.rel && eq.rel !== "=") || eq.l.kind !== "prod" || eq.l.kids.length !== 2) return null;
  const [M, X] = eq.l.kids;
  if (M.kind !== "mat" || M.aug || !isColumn(X) || !isColumn(eq.r) || !numbersOf(M) || !numbersOf(eq.r)) return null;
  const letters = X.rows.map((r) => (r[0].kind === "var" ? r[0].name : null));
  if (letters.includes(null) || new Set(letters).size !== letters.length || M.rows[0].length !== letters.length || M.rows.length !== eq.r.rows.length) return null;
  return { M, X, B: eq.r, letters };
}

const asAugmented = ({ M, B, letters }) => ({ ...A.mat(M.rows.map((row, i) => [...row.map(copy), copy(B.rows[i][0])])), aug: letters });

/** The ways to finish a matrix equation. */
export function matrixRoutes(eq) {
  if (eq?.kind !== "eq" || eq.m) return [];
  // [[x],[y]] = [[5],[2]], or the two sides multiplied out: each row is an equation.
  if (isColumn(eq.l) && isColumn(eq.r) && eq.l.rows.length === eq.r.rows.length) {
    const answers = eq.l.rows.every((r) => r[0].kind === "var") && eq.r.rows.every((r) => isOneNumber(r[0]));
    return [{
      key: "readrows", mark: answers ? "read the answers" : "rows as equations", label: answers ? "Read the answers off the rows" : "Write each row as its own equation", hint: "one card each",
      said: "Two columns are equal when every row is, so each row is an equation.",
      ...lines(eq.l.rows.map((r, i) => ({ eq: A.eqn(copy(r[0]), copy(eq.r.rows[i][0])), title: "a row of the matrix" }))),
    }];
  }
  const s = systemOf(eq);
  if (!s) return [];
  const out = [];
  const aug = asAugmented(s);
  if (isSquare(s.M)) {
    const D = A.exactValue(detNumber(s.M));
    const none = "the determinant is 0, so there is no single answer: use rows to see whether there are none or many";
    const swapped = (j) => A.mat(s.M.rows.map((row, i) => row.map((c, q) => copy(q === j ? s.B.rows[i][0] : c))));
    const first = A.eqn(A.vr(s.letters[0]), A.frac(A.fn("det", swapped(0)), A.fn("det", copy(s.M))));
    const cramer = { key: "cramer", mark: plain(first), label: "Cramer’s rule", hint: "one card for each letter" };
    if (R.isZero(D)) out.push({ ...cramer, run: () => ({ error: none }) });
    else {
      // each answer by determinants must be the answer by rows, or it is not offered
      const { values } = outcome(numbersOf(aug));
      const right = s.letters.every((_, j) => R.same(R.div(A.exactValue(detNumber(swapped(j))), D), values[j]));
      if (right) {
        out.push({
          ...cramer,
          said: `Under the line: the determinant of the numbers in front. On top: the same, with that letter’s column swapped for the answers. Tap a determinant to work it out.`,
          cards: s.letters.map((name, j) => ({ eq: A.eqn(A.vr(name), A.frac(A.fn("det", swapped(j)), A.fn("det", copy(s.M)))), title: `Cramer’s rule for ${name}` })),
        });
      }
    }
    out.push({
      key: "inverseof", mark: "X = A^(-1)B", label: "Use the inverse: the letters are A⁻¹ times the answers", hint: "AX = B, so X = A⁻¹B",
      run: () => {
        if (R.isZero(D)) return { error: none };
        const inv = () => A.pow(copy(s.M), A.neg(A.num(R.ONE)));
        return { eq: A.eqn(s.X, A.prod([inv(), s.B])), from: new Map(), mark: "A⁻¹", premulBy: inv(), note: "AX = B, so X = A⁻¹B: the inverse goes in front of the answers" };
      },
    });
  }
  out.push({
    key: "torows", mark: plain(A.expression(aug)), label: "Solve it with row moves", hint: "the augmented matrix",
    said: "The same numbers with the answers after the bar. Tap a number to make it a 1 or a 0.",
    cards: [{ eq: A.expression(aug), title: "augmented matrix" }],
  });
  return out;
}

/** A 2 × 2 matrix of numbers in the line, as the moving grid shows it: for AX = B
    the point to land on and its letters come too. Null when there is none. */
export function gridView(eq) {
  const s = systemOf(eq);
  let mat = s?.M || null;
  if (!mat && eq) A.walk(eq, (n) => { if (!mat && n.kind === "mat" && !n.aug && n.rows.length === 2 && n.rows[0].length === 2 && numbersOf(n)) mat = n; });
  if (!mat || mat.rows.length !== 2 || mat.rows[0].length !== 2) return null;
  const read = (g) => g.map((r) => r.map(R.toNumber));
  return { m: read(numbersOf(mat)), ...(s ? { target: read(numbersOf(s.B)).map((r) => r[0]), letters: s.letters } : {}) };
}

/** A plain matrix of numbers, one column wider than it is tall: it can be read
    as equations, the last column being the answers. */
export function augmentOffer(eq) {
  const m = eq?.kind === "expr" ? eq.e : null;
  if (m?.kind !== "mat" || m.aug || !numbersOf(m)) return null;
  const n = m.rows[0].length - 1;
  if (n < 2 || n > 6 || m.rows.length < 2) return null;
  const letters = (n <= 3 ? ["x", "y", "z"] : ["a", "b", "c", "d", "e", "f"]).slice(0, n);
  return {
    key: "augment", mark: plain(A.expression({ ...m, aug: letters })), label: "Solve it by rows: the last column is the answers", hint: "an augmented matrix",
    run: () => ({ eq: A.expression({ ...m, aug: letters }, eq.id), from: new Map(), mark: "by rows", note: "The last column is the answers. Tap a number to make it a 1 or a 0" }),
  };
}
