/* ═══════════════════════════════════════════════════════════════════════════
   THE MOVES

   The student names the move; we do the mechanics. Nothing here has to work
   out what a drag meant, which is the single biggest source of both difficulty
   and wrongness in a drag-driven tool — and the reason this one is not.

   Every move returns { eq, from, note }:

     eq   the new equation, sharing every node object it did not have to touch
     from newNodeId -> [oldNodeId, ...] for nodes that are the OLD node in a new
          shape, so the picture can move them rather than replace them
     note what to write in the working, in words

   `from` is only needed where a node could not keep its own id. Anywhere a
   subtree came through untouched it is literally the same object, so its id
   carries and the animation is automatic. That is the whole reason ast.js
   insists on structural sharing.
   ═══════════════════════════════════════════════════════════════════════════ */

import * as A from "./ast.js";
import { solveSigns } from "./sign-chart.js";
import * as R from "./rational.js";
import * as MM from "./matrix-moves.js";
import { augOf, rowOffers, matrixRoutes, augmentOffer } from "./row-moves.js";
import { det as detOf, hasMatrix as hasMatrixNode } from "./matrix-eval.js";
import { plain } from "./layout.js";
import { preservesSolutions, numericValue } from "./verify.js";
import { angleNode, anglesInTurn, substVar, copy, diffStep, intStep, subStep, partsStep, limitStep, exactTrig, exactInverse, tanAsRatio, pythagoreanPair } from "./calculus.js";

/** Where a node sits, if it is one of the terms of SOME container — a true
    side of the line, or the numerator/denominator of a fraction anywhere in
    it (see A.containersOf). `topSide` is "l"/"r"/"e" only when the container
    IS a true side, which is what the balance-rule moves (across, divide,
    times, flip, swap) need and the tidying ones (combine, expand, drop a
    zero) do not — those rebuild whichever container actually owns the term,
    with A.replace, wherever in the tree it happens to be. */
function locate(eq, id) {
  const sides = A.SIDES(eq);
  for (const container of A.containersOf(eq)) {
    const terms = A.termsOf(container);
    const index = terms.findIndex((t) => t.id === id);
    if (index < 0) continue;
    const topSide = sides.find((s) => eq[s] === container) ?? null;
    return {
      container, topSide,
      other: topSide ? (topSide === "l" ? "r" : "l") : null,
      index, terms, term: terms[index],
    };
  }
  return null;
}

/** Put a container's rebuilt terms back wherever it actually sits in the
    tree — the top of a side, same as always, or buried in a fraction. */
const setContainer = (eq, loc, nextTerms) =>
  A.replace(eq, loc.container.id, A.sideFromTerms(nextTerms, loc.container));

const isPlainZero = (node) => node.kind === "num" && R.isZero(node.v);

/** Numbers written in prose use the same minus sign the equation does. */
const say = (r) => R.toText(r).replace(/-/g, "−");

/** The same number as it goes in a MARGIN, where a minus needs holding. */
const mul = (r) => (R.isNegative(r) ? `(${say(r)})` : say(r));

/* ── Take a term from both sides ────────────────────────────────────────────
   The move everyone means when they say "move it across". We do not model it
   as movement: we subtract the term from both sides, it cancels on one and
   lands negated on the other. The picture happens to look like movement, which
   is the point — but the maths underneath is the balance rule. */

/* The four moves below act on BOTH sides, so a one-sided line has nothing for
   them to do. They are never offered on an expression; the guard is here as
   well because ops.js is a public surface — the HTTP API reaches these by name. */
const TWO_SIDED = "There is only one side here — that is an expression, not an equation.";

export function takeAcross(eq, id) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  const loc = locate(eq, id);
  if (!loc || !loc.topSide) return { error: "That is not one of the terms." };
  const { topSide: side, other, index, terms, term } = loc;

  // −5 taken from both sides means +5 arrives; the 5 keeps its own id and slides,
  // and the minus sign it used to wear is what dies.
  const moved = term.kind === "neg" && !term.paren ? term.k : A.neg(term);

  const rest = terms.filter((_, i) => i !== index);
  const nextSide = A.sideFromTerms(rest, eq[side]);

  // 1 < x + 3 < 7: what is taken from one part is taken from all three
  if (A.isChain(eq)) {
    let next = A.setSide(eq, side, nextSide);
    A.SIDES(eq).filter((s) => s !== side).forEach((s, n) => {
      const there = A.termsOf(next[s]);
      const piece = n === 0 ? moved : freshCopy(moved);
      next = A.setSide(next, s, there.length === 1 && isPlainZero(there[0]) ? piece : A.sideFromTerms([...there, piece], next[s]));
    });
    const gone = term.kind === "neg" && !term.paren;
    const said = plain(gone ? term.k : term);
    return { eq: next, from: new Map(), note: gone ? `Add ${said} to all three parts` : `Take ${said} from all three parts` };
  }

  const otherTerms = A.termsOf(eq[other]);
  // A lone 0 on the far side is a placeholder, not a term worth keeping.
  const nextOther =
    otherTerms.length === 1 && isPlainZero(otherTerms[0])
      ? moved
      : A.sideFromTerms([...otherTerms, moved], eq[other]);

  const eqNext = A.setSide(A.setSide(eq, side, nextSide), other, nextOther);
  const adding = term.kind === "neg" && !term.paren;
  const what = plain(adding ? term.k : term);

  return {
    eq: eqNext,
    from: new Map(),
    note: adding ? `Add ${what} to both sides` : `Take ${what} from both sides`,
  };
}

/* ── Fold two like terms into one ───────────────────────────────────────────
   3x + 5x is 8x. Also 2 + 3 is 5, because two plain numbers are like terms
   with an empty variable part — one rule, not two. */

export function combine(eq, aId, bId) {
  const la = locate(eq, aId);
  const lb = locate(eq, bId);
  if (!la || !lb || la.container.id !== lb.container.id) return { error: "Those two are not on the same side." };
  if (la.index === lb.index) return { error: "That is the same term twice." };

  const [first, second] = la.index < lb.index ? [la, lb] : [lb, la];
  const ra = A.readTerm(first.term);
  const rb = A.readTerm(second.term);
  if (!ra || !rb) return { error: "I cannot read one of those as a term." };
  if (ra.sig !== rb.sig) return { error: "Those are not like terms." };

  const total = R.add(ra.c, rb.c);
  // Reuse the FIRST term's own variable nodes, so the x stays exactly where it
  // is and only the number in front of it changes.
  const combined = A.termFrom(total, ra.vars.length ? A.varNodesOf(first.term) : []);

  const nextTerms = first.terms
    .map((t, i) => (i === first.index ? combined : t))
    .filter((_, i) => i !== second.index);

  const eqNext = setContainer(eq, first, nextTerms);

  // Both old terms feed the new one, so both fly to it.
  const sources = [first.term.id, second.term.id].filter((x) => x !== combined.id);
  const from = new Map();
  if (sources.length) from.set(combined.id, sources);

  return {
    eq: eqNext,
    from,
    mark: plain(combined),
    note: `${plain(first.term)} and ${plain(second.term)} make ${plain(combined)}`,
  };
}

/* ── Divide both sides ──────────────────────────────────────────────────────
   Only ever by a NUMBER. Dividing by an expression is where a tool like this
   quietly loses a root or divides by zero, and refusing it outright costs the
   student nothing at this level while making a whole class of wrong answers
   impossible. */

export function divideBoth(eq, value) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  if (R.isZero(value)) return { error: "Nothing can be divided by zero." };
  if (R.isOne(value)) return { error: "Dividing by one changes nothing." };

  if (A.isChain(eq)) {
    const turns = R.isNegative(value);
    const over = (side) => A.frac(side, A.numberNode(value));
    const next = A.chain(over(eq.l), over(eq.m), over(eq.r), turns ? A.flipRel(eq.rel) : eq.rel, turns ? A.flipRel(eq.rel2) : eq.rel2, turns ? undefined : eq.id);
    return { eq: next, from: new Map(), note: `Divide all three parts by ${say(value)}${turns ? " — both signs turn round" : ""}` };
  }
  // Each side keeps its id, so both sides slide up into their numerators.
  const flips = A.isInequality(eq) && R.isNegative(value);     // dividing by a negative turns < into >
  const eqNext = A.eqn(
    A.frac(eq.l, A.numberNode(value)),
    A.frac(eq.r, A.numberNode(value)),
    flips ? undefined : eq.id,
    flips ? A.flipRel(eq.rel) : undefined
  );

  return { eq: eqNext, from: new Map(), note: `Divide both sides by ${say(value)}` };
}

/* ── Times both sides ───────────────────────────────────────────────────────
   The other half of dividing, and the only way past (3x + 5)/4 = 5: the top is
   a sum, so there is nothing to cancel it down to, and every other move leaves
   the fraction exactly where it was.

   Only by a NUMBER, and never by zero, for the same reason as dividing —
   multiplying an equation by something that might be zero turns it into one
   that every number solves. */

/** Brackets a numerator wore inside a fraction are not wanted once it is a
    side of its own. Same id, so the writing still travels. */
const unbracket = (node) => (node.paren ? { ...node, paren: false } : node);

export function timesBoth(eq, value) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  if (R.isZero(value)) return { error: "Multiplying by zero loses the equation." };
  if (R.isOne(value)) return { error: "Multiplying by one changes nothing." };

  const from = new Map();

  const grow = (side) => {
    // A fraction over exactly this number simply loses its bottom, and its top
    // comes up wearing its own id — so the numerator's writing does not move.
    if (side.kind === "frac") {
      const den = A.exactValue(side.b);
      if (den && R.same(den, value)) return unbracket(side.a);
    }
    const next = A.prod([A.numberNode(value), side]);
    from.set(next.id, [side.id]);
    return next;
  };

  if (A.isChain(eq)) {
    const turns = R.isNegative(value);
    const next = A.chain(grow(eq.l), grow(eq.m), grow(eq.r), turns ? A.flipRel(eq.rel) : eq.rel, turns ? A.flipRel(eq.rel2) : eq.rel2, turns ? undefined : eq.id);
    return { eq: next, from, note: `Multiply all three parts by ${say(value)}${turns ? " — both signs turn round" : ""}` };
  }
  const flips = A.isInequality(eq) && R.isNegative(value);     // multiplying by a negative turns < into >
  return {
    eq: A.eqn(grow(eq.l), grow(eq.r), flips ? undefined : eq.id, flips ? A.flipRel(eq.rel) : undefined),
    from,
    note: `Multiply both sides by ${say(value)}${flips ? " — the sign turns round" : ""}`,
  };
}

/* ── Times both sides by a letter ───────────────────────────────────
   d = m/V, find V. The unknown is underneath a bar, and no number moves it: the
   only way out is to multiply both sides by V itself.

   Multiplying an equation by something that might be zero normally turns it
   into one that every number solves, which is why this is refused everywhere
   else. It is safe HERE and only here: the letter is the bottom of a fraction
   in the equation being multiplied, so the equation already says nothing at all
   about the case where that letter is zero. Nothing is gained and nothing lost.

   The verifier is not asked to take that on trust. The move declares WHAT IT
   SCALED BY and the check becomes exact — every sample must satisfy
   next = prev × V — which is a stronger test than the constant-ratio one it
   replaces, not a weaker one. */

export function timesByTerm(eq, node) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  if (A.isInequality(eq)) return { error: "A letter might be negative, which turns the sign round, so I cannot multiply an inequality by one." };
  if (node.kind !== "var") return { error: "I only multiply both sides by a single letter." };

  const from = new Map();
  const grow = (side) => {
    if (side.kind === "frac" && side.b.kind === "var" && side.b.name === node.name) {
      return unbracket(side.a);
    }
    // A fresh letter each side: the same node object in two places would give
    // the tree one id standing in two spots, and every lookup after that is a
    // coin toss.
    const next = A.prod([side, A.vr(node.name)]);
    from.set(next.id, [side.id]);
    return next;
  };

  return {
    eq: A.eqn(grow(eq.l), grow(eq.r), eq.id),
    from,
    scaledBy: A.vr(node.name),
    note: `Multiply both sides by ${node.name}`,
  };
}

/* ── Cancel a fraction down ─────────────────────────────────────────────────
   What dividing both sides leaves behind: 3x/3. The numerator has to READ as a
   term and the denominator has to be a plain non-zero number, so there is no
   route here to cancelling something that might be zero. */

export function cancel(eq, id) {
  const node = A.findById(eq, id);
  if (!node || node.kind !== "frac") return { error: "That is not a fraction." };

  const den = A.exactValue(node.b);
  if (!den) return { error: "The bottom is not a plain number." };
  if (R.isZero(den)) return { error: "The bottom is zero." };

  const top = A.readTerm(node.a);
  if (!top) return { error: "I cannot read the top as a term." };

  /* Cancelling has to leave a WHOLE number in front, because that is what the
     word means to a student. Without this, x/3 "cancels" to 1/3x and 2x/5 to
     2/5x — the bar goes away and a worse fraction takes its place, and the
     working that follows is unreadable. Those are the fractions you clear by
     multiplying both sides instead. */
  const c = R.div(top.c, den);
  if (!R.isInt(c)) return { error: "The bottom does not divide into the top." };

  // Reuse the numerator's own variable nodes: the x never moves, the 3s go.
  const next = A.termFrom(c, top.vars.length ? A.varNodesOf(node.a) : []);
  if (plain(next) === plain(node)) return { error: "That will not cancel." };

  const from = next.id === node.id ? new Map() : new Map([[next.id, [node.id]]]);
  return { eq: A.replace(eq, id, next), from, mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
}

/* ── Change every sign ──────────────────────────────────────────────────────
   Multiplying both sides by −1, which is what you actually want at −x = −3.
   Every term keeps its own id: the signs are the only thing that appears and
   disappears, so the writing sits still while the minuses flicker on and off. */

export function flipSigns(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  if (A.isChain(eq)) {
    const flipAll = (side) => A.sideFromTerms(A.termsOf(side).map((t) => (t.kind === "neg" && !t.paren ? t.k : A.neg(t))), side);
    return { eq: A.chain(flipAll(eq.l), flipAll(eq.m), flipAll(eq.r), A.flipRel(eq.rel), A.flipRel(eq.rel2)), from: new Map(), note: "Change every sign — and both inequality signs turn round" };
  }
  const flip = (side) =>
    A.sideFromTerms(
      A.termsOf(side).map((t) => (t.kind === "neg" && !t.paren ? t.k : A.neg(t))),
      side
    );
  const turned = A.isInequality(eq);                         // times −1 turns < into > as well
  return { eq: A.eqn(flip(eq.l), flip(eq.r), turned ? undefined : eq.id, turned ? A.flipRel(eq.rel) : undefined), from: new Map(),
           note: turned ? "Change every sign — and the inequality turns round" : "Change every sign" };
}

/* ── Open the brackets ──────────────────────────────────────────────────────
   3(x + 1) becomes 3x + 3. Only a NUMBER may be multiplied in, which keeps
   this to the case a student meets and away from the ones where distributing
   is where the wrong answers live.

   The result is spliced into the side rather than nested inside it, or the
   line would read 3x + 3 + 2 while the tree still thought the first two were
   one lump and no further move could touch them separately. */

export function expand(eq, id) {
  const loc = locate(eq, id);
  if (!loc) return { error: "That is not one of the terms." };

  // −3(x + 1) is the same job with the sign folded into the multiplier.
  const flipped = loc.term.kind === "neg" && !loc.term.paren;
  const body = flipped ? loc.term.k : loc.term;

  /* A bracket with nothing in front of it still has something to open. −(3 − x)
     is a minus times a bracket, and it is most of what "simplify this" asks for
     in the year brackets first appear; (x + 1) + 2 is the same move with nothing
     to multiply by, and taking the brackets off is a line a student writes down.
     Both are this rule with a factor of ∓1. */
  let inner;
  let others;
  if (body.kind === "sum") {
    inner = A.termsOf(body);
    others = [];
    // A bare sum that was never bracketed is already written out.
    if (!flipped && !body.paren) return { error: "There are no brackets to open there." };
  } else if (body.kind === "prod") {
    const at = body.kids.findIndex((k) => k.kind === "sum");
    if (at < 0) return { error: "There are no brackets to open there." };
    others = body.kids.filter((_, i) => i !== at);
    if (!others.length || !others.every(A.isNumeric)) {
      return { error: "I only multiply a number into a bracket." };
    }
    inner = A.termsOf(body.kids[at]);
  } else {
    return { error: "There are no brackets to open there." };
  }

  let factor = flipped ? R.neg(R.ONE) : R.ONE;
  for (const k of others) {
    const v = A.exactValue(k);
    if (!v) return { error: "I cannot work out what is multiplying the bracket." };
    factor = R.mul(factor, v);
  }

  const grown = inner.map((t) => {
    const read = A.readTerm(t);
    // A term we can read gets its number changed; one we cannot keeps its
    // shape and simply gains a multiplier out in front.
    return read
      ? A.termFrom(R.mul(read.c, factor), read.vars.length ? A.varNodesOf(t) : [])
      : A.prod([A.numberNode(factor), t]);
  });

  const nextTerms = [...loc.terms.slice(0, loc.index), ...grown, ...loc.terms.slice(loc.index + 1)];
  const eqNext = setContainer(eq, loc, nextTerms);

  // Each new term came out of the bracket, so they all fly from the old one.
  const from = new Map();
  for (const g of grown) if (g.id !== loc.term.id) from.set(g.id, [loc.term.id]);

  const opened = grown.map((g) => plain(g)).join(" + ").replace(/\+ −/g, "− ");
  return { eq: eqNext, from, mark: opened, note: `${plain(loc.term)} opens up to ${opened}` };
}

/* ── Brackets times brackets ────────────────────────────────────────────────
   (x + h)² is first written out as (x + h)(x + h); then every term of one
   bracket times every term of the other, x(x + 1) included — the step that
   first principles cannot do without. Like terms are left for the next tap. */
export function multiplyBrackets(eq, id) {
  const loc = locate(eq, id);
  if (!loc) return { error: "That is not one of the terms." };
  const flipped = loc.term.kind === "neg" && !loc.term.paren;
  const body = flipped ? loc.term.k : loc.term;
  let factors;
  if (body.kind === "pow" && body.b.kind === "sum") {
    const e = A.exactValue(body.e);
    if (!e || !R.isInt(e) || e.n < 2n || e.n > 4n) return { error: "I only write out small whole powers of a bracket." };
    const copies = Array.from({ length: Number(e.n) }, (_, i) => ({ ...(i ? freshCopy(body.b) : body.b), paren: true }));
    const next = flipped ? A.neg(A.prod(copies)) : A.prod(copies);
    const nextTerms = loc.terms.map((t, i) => (i === loc.index ? next : t));
    return { eq: setContainer(eq, loc, nextTerms), from: flyFrom(eq, next, loc.term.id), mark: plain(next),
             note: `${plain(body)} is ${plain(next)}` };
  }
  if (body.kind !== "prod" || !body.kids.some((k) => k.kind === "sum")) return { error: "There are no brackets to multiply out there." };
  factors = body.kids;
  if (factors.filter((k) => k.kind !== "sum").every(A.isNumeric) && factors.filter((k) => k.kind === "sum").length === 1) {
    return { error: "That is a number times a bracket — open it up." };
  }
  // Every choice of one term from each factor, multiplied together.
  let rows = [[]];
  for (const f of factors) {
    const pieces = f.kind === "sum" ? f.kids : [f];
    rows = rows.flatMap((r) => pieces.map((p) => [...r, p]));
  }
  const grown = rows.map((r) => {
    let sign = flipped ? -1 : 1;
    const parts = r.map((p) => { if (p.kind === "neg" && !p.paren) { sign = -sign; return p.k; } return p; });
    const m = parts.reduce((acc, p) => { const q = acc && mono(p); return q ? mulMono(acc, q) : null; }, { c: R.ONE, pows: new Map() });
    if (m) return monoNode(sign < 0 ? { ...m, c: R.neg(m.c) } : m);
    const pr = A.prod(parts.map(freshCopy));
    return sign < 0 ? A.neg(pr) : pr;
  });
  const nextTerms = [...loc.terms.slice(0, loc.index), ...grown, ...loc.terms.slice(loc.index + 1)];
  const opened = grown.map((g) => plain(g)).join(" + ").replace(/\+ −/g, "− ");
  return { eq: setContainer(eq, loc, nextTerms), from: new Map(grown.map((g) => [g.id, [loc.term.id]])), mark: opened,
           note: `Every term times every term: ${opened}` };
}

/** One bracket multiplied into the next, and no further: click the first bracket of
    (a + b)(c + d) and a goes over the whole of (c + d), then b does — a(c + d) + b(c + d).
    Click the second and each of c and d goes over the whole of (a + b) instead. */
export function distributeBracket(eq, bracketId) {
  const bracket = A.findById(eq, bracketId);
  const prod = bracket && A.parentOf(eq, bracketId);
  if (!bracket || bracket.kind !== "sum" || !prod || prod.kind !== "prod") return { error: "That bracket is not multiplied by another bracket." };
  const at = prod.kids.findIndex((k) => k.id === bracketId);
  const sums = prod.kids.map((k, i) => (k.kind === "sum" ? i : -1)).filter((i) => i >= 0);
  if (sums.length < 2) return { error: "There is no second bracket to multiply into." };
  const right = sums.find((i) => i > at);
  const intoRight = right !== undefined;
  const partnerAt = intoRight ? right : [...sums].reverse().find((i) => i < at);
  const partner = prod.kids[partnerAt];
  const flat = (x) => (x.kind === "prod" && !x.paren ? x.kids : [x]);
  const grown = A.termsOf(bracket).flatMap((t) => {
    const neg = t.kind === "neg" && !t.paren;
    const body = neg ? t.k : t;
    const bracketed = { ...freshCopy(partner), paren: true };
    // 1 times a bracket is just the bracket's own terms
    const one = A.exactValue(body);
    if (one && R.isOne(one) && !neg) return A.termsOf(freshCopy(partner));
    const pr = A.prod(intoRight ? [...flat(body), bracketed] : [bracketed, ...flat(body)]);
    return [neg ? A.neg(pr) : pr];
  });
  const lo = Math.min(at, partnerAt), hi = Math.max(at, partnerAt);
  const sumNode = { ...A.sum(grown), paren: true };
  const rest = prod.kids.filter((_, i) => i !== at && i !== partnerAt);
  const opened = grown.map((g) => plain(g)).join(" + ").replace(/\+ −/g, "− ");
  const note = intoRight ? `The first bracket goes into the second: ${opened}` : `The second bracket goes into the first: ${opened}`;
  // Nothing else in the product, and it is a whole term: the pieces join the side.
  const loc = locate(eq, prod.id);
  if (!rest.length && loc) {
    const nextTerms = [...loc.terms.slice(0, loc.index), ...grown, ...loc.terms.slice(loc.index + 1)];
    return { eq: setContainer(eq, loc, nextTerms), from: new Map(grown.map((g) => [g.id, [prod.id]])), mark: opened, note };
  }
  const kids = rest.length ? [...prod.kids.slice(0, lo).filter((k) => k.id !== prod.kids[at].id && k.id !== partner.id), sumNode, ...prod.kids.slice(hi + 1).filter((k) => k.id !== prod.kids[at].id && k.id !== partner.id)] : [sumNode];
  const next = kids.length === 1 ? { ...kids[0], paren: false } : A.prod(kids);
  return { eq: A.replace(eq, prod.id, next), from: new Map(), mark: opened, note };
}

/* ── Split a fraction over its top ──────────────────────────────────────────
   (3x + 5)/4 is 3x/4 + 5/4. It is the move that lets anything written on top
   of a bar be reached at all: until the fraction is split, the 5 in the
   numerator cannot cross the equals sign on its own; afterwards 5/4 can.

   The bottom is written again under every piece, and each copy is a FRESH
   node — one node object standing in two places would give the tree one id
   in two spots (see ast.js). A minus on top comes out in front of its piece,
   so (3x − 5)/4 reads 3x/4 − 5/4 rather than 3x/4 + (−5)/4. */

const freshCopy = (n) => {
  switch (n.kind) {
    case "num":  return A.num(n.v, n.text);
    case "var":  return A.vr(n.name);
    case "neg":  return A.neg(freshCopy(n.k));
    case "sum":  return A.sum(n.kids.map(freshCopy));
    case "prod": return A.prod(n.kids.map(freshCopy));
    case "frac": return A.frac(freshCopy(n.a), freshCopy(n.b));
    case "pow":  return A.pow(freshCopy(n.b), freshCopy(n.e));
    case "root": return A.root(freshCopy(n.k));
    default:     return copy(n);
  }
};

export function splitFraction(eq, id) {
  const loc = locate(eq, id);
  if (!loc) return { error: "That is not one of the terms." };
  const flipped = loc.term.kind === "neg" && !loc.term.paren;
  const fr = flipped ? loc.term.k : loc.term;
  if (fr.kind !== "frac") return { error: "That is not a fraction." };
  const tops = A.termsOf(fr.a);
  if (tops.length < 2) return { error: "There is only one thing on top, so there is nothing to split." };

  const pieces = tops.map((t, i) => {
    const den = i === 0 ? fr.b : freshCopy(fr.b);
    const isNeg = t.kind === "neg" && !t.paren;
    let piece = isNeg ? A.neg(A.frac(t.k, den)) : A.frac(t, den);
    if (flipped) piece = piece.kind === "neg" ? piece.k : A.neg(piece);
    return piece;
  });

  const nextTerms = [...loc.terms.slice(0, loc.index), ...pieces, ...loc.terms.slice(loc.index + 1)];
  const eqNext = setContainer(eq, loc, nextTerms);

  // Every piece of new writing comes out of the old fraction.
  const from = new Map();
  for (const p of pieces) A.walk(p, (n) => { if (!A.findById(eq, n.id)) from.set(n.id, [fr.id]); });

  const opened = pieces.map((p) => plain(p)).join(" + ").replace(/\+ −/g, "− ");
  return { eq: eqNext, from, mark: opened, note: `${plain(loc.term)} splits into ${opened}` };
}

/* ── The laws of indices ────────────────────────────────────────────────────
   Same base: add the powers when multiplying, take them away when dividing,
   multiply them for a power of a power. A power of 0 is 1, a power of 1 is the
   thing itself, a negative power is one over the positive one, and a power of
   a product or a fraction goes onto every piece of it.

   A factor counts as a power of its base when it can be read as one: x is x¹,
   x³ is itself, 2⁵ is base 2. Plain numbers are only gathered when one of them
   is written as a power already — 2 × 2³ is 2⁴, but 2 × 3 is just arithmetic,
   and "work it out" is the move for that. Every exponent here is exact; a
   power we cannot read exactly is left alone, never guessed at. */

// the same bracket repeated is a base too: (x + 1)(x + 1) is (x + 1)²
const baseKey = (b) => (b.kind === "var" ? `v:${b.name}` : b.kind === "num" ? `n:${R.toText(b.v)}` : b.kind === "sum" ? `s:${A.shapeKey({ ...b, paren: false })}` : null);

function asPower(f) {
  if (f.kind === "pow") {
    const e = A.exactValue(f.e);
    const key = baseKey(f.b);
    return e && key ? { key, base: f.b, e, isPow: true } : null;
  }
  const key = baseKey(f);
  return key ? { key, base: f, e: R.ONE, isPow: false } : null;
}

const powerOf = (base, e) => (R.isZero(e) ? A.num(R.ONE) : R.isOne(e) ? base : A.pow(base, A.numberNode(e)));
const gatherable = (members) => members[0].p.key.startsWith("v:") || members[0].p.key.startsWith("s:") || members.some((m) => m.p.isPow);
const packFactors = (fs) => (fs.length === 0 ? A.num(R.ONE) : fs.length === 1 ? fs[0] : A.prod(fs));

function productLaw(node) {
  const groups = new Map();
  node.kids.forEach((f, i) => {
    const p = asPower(f);
    if (!p) return;
    if (!groups.has(p.key)) groups.set(p.key, []);
    groups.get(p.key).push({ i, p });
  });
  const merged = new Map();
  const drop = new Set();
  for (const ms of groups.values()) {
    if (ms.length < 2 || !gatherable(ms)) continue;
    const total = ms.reduce((s, m) => R.add(s, m.p.e), R.ZERO);
    merged.set(ms[0].i, powerOf(ms[0].p.base, total));
    for (const m of ms.slice(1)) drop.add(m.i);
  }
  if (!merged.size) return null;
  const kids = [];
  node.kids.forEach((f, i) => {
    if (drop.has(i)) return;
    const r = merged.has(i) ? merged.get(i) : f;
    if (merged.has(i) && r.kind === "num" && R.isOne(r.v)) return;   // x⁰ goes
    kids.push(r);
  });
  return packFactors(kids);
}

function quotientLaw(node) {
  const top = node.a.kind === "prod" && !node.a.paren ? [...node.a.kids] : [node.a];
  const bot = node.b.kind === "prod" && !node.b.paren ? [...node.b.kids] : [node.b];
  let changed = false;
  for (let i = 0; i < top.length; i++) {
    const p = top[i] && asPower(top[i]);
    if (!p) continue;
    const j = bot.findIndex((f) => f && asPower(f)?.key === p.key);
    if (j < 0) continue;
    const q = asPower(bot[j]);
    if (!gatherable([{ p }, { p: q }])) continue;
    const d = R.sub(p.e, q.e);
    changed = true;
    if (R.isNegative(d)) { top[i] = null; bot[j] = powerOf(q.base, R.neg(d)); }
    else { top[i] = R.isZero(d) ? null : powerOf(p.base, d); bot[j] = null; }
  }
  if (!changed) return null;
  const a = packFactors(top.filter(Boolean));
  const b = packFactors(bot.filter(Boolean));
  return b.kind === "num" && R.isOne(b.v) ? a : A.frac(a, b);
}

function powerLaw(node) {
  const e = A.exactValue(node.e);
  if (!e) return null;
  const b = node.b;
  if (R.isZero(e)) return { next: A.num(R.ONE), why: "Anything to the power 0 is 1" };
  if (R.isOne(e)) return { next: b, why: "To the power 1 is the thing itself" };
  if (b.kind === "pow") {
    const m = A.exactValue(b.e);
    if (m) return { next: powerOf(b.b, R.mul(m, e)), why: "A power of a power: multiply the powers" };
  }
  if (R.isNegative(e)) {
    return { next: A.frac(A.num(R.ONE), powerOf(b, R.neg(e))), why: "A negative power is one over the positive power" };
  }
  if (b.kind === "root" && R.same(e, R.rat(2n))) return { next: b.k, why: "A square root squared is what was under it" };
  if (R.isInt(e) && b.kind === "prod") {
    return { next: A.prod(b.kids.map((k) => A.pow(k, A.numberNode(e)))), why: "A power of a product: every factor takes the power" };
  }
  if (R.isInt(e) && b.kind === "frac") {
    return { next: A.frac(A.pow(b.a, A.numberNode(e)), A.pow(b.b, A.numberNode(e))), why: "A power of a fraction: top and bottom both take it" };
  }
  return null;
}

/** Everything new in `next` came out of the node it replaced. */
const flyFrom = (eq, next, id) => {
  const from = new Map();
  A.walk(next, (n) => { if (!A.findById(eq, n.id)) from.set(n.id, [id]); });
  return from;
};

export function indexLaw(eq, id) {
  const node = A.findById(eq, id);
  if (!node) return { error: "I have lost track of that." };
  let next = null;
  let why = "";
  if (MM.holdsMatrix(node)) return { error: "That is a matrix, not a number." };     // A⁻¹ is not 1/A
  if (node.kind === "pow") ({ next = null, why = "" } = powerLaw(node) || {});
  else if (node.kind === "prod") { next = productLaw(node); why = "Same base: add the powers"; }
  else if (node.kind === "frac") { next = quotientLaw(node); why = "Same base: take the powers away"; }
  if (!next) return { error: "No law of indices applies there." };
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${why}: ${plain(node)} is ${plain(next)}` };
}

/* ── Surds ──────────────────────────────────────────────────────────────────
   Take the square factor out (√12 = 2√3), multiply and divide roots (√a × √b
   = √(ab)), and clear a root off the bottom of a fraction. Like surds already
   fold the way like terms do — 2√3 + 5√3 is 7√3 — because readTerm counts a
   surd as part of a term's "letter" part. Only a number under a root is ever
   simplified: √(x²) is |x|, not x, and the verifier would rightly refuse x. */

export function simplifySurd(eq, id) {
  const node = A.findById(eq, id);
  if (!node || node.kind !== "root") return { error: "That is not a square root." };
  const v = A.exactValue(node.k);
  if (!v) return simplifyLetterSurd(eq, id, node);
  if (R.isNegative(v)) return { error: "I only simplify the square root of a number that is not negative." };
  // √(p/q) is √(pq)/q, so a fraction under the root comes out rationalised.
  const { out, inside } = R.squareSplit(v.n * v.d);
  // Judged on the number, not the writing — (√3) typed in brackets is √3 already.
  if (out === 1n && v.d === 1n && inside !== 1n) return { error: "That surd is as simple as it goes." };
  const core = inside === 1n ? A.num(R.rat(out))
    : out === 1n ? A.root(A.num(R.rat(inside)))
    : A.prod([A.num(R.rat(out)), A.root(A.num(R.rat(inside)))]);
  const next = v.d === 1n ? core : A.frac(core, A.num(R.rat(v.d)));
  if (plain(next) === plain(node)) return { error: "That surd is as simple as it goes." };
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
}

/* √(4a²) is 2a and √(12b³) is 2b√(3b) — the square part of a monomial comes
   out. Whether that is TRUE depends on signs (√(a²) is |a|), so this offers
   it and leaves the verifier to say yes only where it holds: under a ±, where
   either sign is fine, it does; on its own it does not. */
function simplifyLetterSurd(eq, id, node) {
  const m = mono(node.k);
  if (!m || !R.isInt(m.c) || R.isNegative(m.c)) return { error: "I only simplify the root of a number or a simple term." };
  const { out, inside } = R.squareSplit(m.c.n);
  const outPows = new Map(), inPows = new Map();
  for (const [n, p] of m.pows) {
    if (p >= 2) outPows.set(n, Math.floor(p / 2));
    if (p % 2) inPows.set(n, 1);
  }
  if (out === 1n && outPows.size === 0) return { error: "There is no square to take out of that root." };
  const outside = monoNode({ c: R.rat(out), pows: outPows });
  const under = { c: R.rat(inside), pows: inPows };
  const next = isMonoOne(under) ? outside : A.prod([...(outside.kind === "prod" ? outside.kids : [outside]), A.root(monoNode(under))]);
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
}

export function multiplySurds(eq, id) {
  const node = A.findById(eq, id);
  if (!node || node.kind !== "prod") return { error: "That is not a product." };
  const at = node.kids.flatMap((k, i) => (k.kind === "root" ? [i] : []));
  if (at.length < 2) return { error: "There are not two roots there to multiply." };
  const radicands = at.map((i) => node.kids[i].k);
  const values = radicands.map((k) => A.exactValue(k));
  const under = values.every(Boolean) ? A.numberNode(values.reduce((s, v) => R.mul(s, v), R.ONE)) : A.prod(radicands);
  const merged = A.root(under);
  const kids = node.kids.flatMap((k, i) => (i === at[0] ? [merged] : at.includes(i) ? [] : [k]));
  const next = packFactors(kids);
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `Roots multiply under one root: ${plain(node)} is ${plain(next)}` };
}

export function divideSurds(eq, id) {
  const node = A.findById(eq, id);
  if (!node || node.kind !== "frac" || node.a.kind !== "root" || node.b.kind !== "root") {
    return { error: "That is not one root over another." };
  }
  const a = A.exactValue(node.a.k), b = A.exactValue(node.b.k);
  const under = a && b && !R.isZero(b) ? A.numberNode(R.div(a, b)) : A.frac(node.a.k, node.b.k);
  const next = A.root(under);
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `Roots divide under one root: ${plain(node)} is ${plain(next)}` };
}

export function rationalise(eq, id) {
  const node = A.findById(eq, id);
  if (!node || node.kind !== "frac") return { error: "That is not a fraction." };
  const den = node.b;
  let r = null;
  let rest = [];
  if (den.kind === "root") r = den;
  else if (den.kind === "prod") {
    const roots = den.kids.filter((k) => k.kind === "root");
    if (roots.length === 1 && den.kids.every((k) => k.kind === "root" || A.isNumeric(k))) {
      r = roots[0];
      rest = den.kids.filter((k) => k !== r);
    }
  }
  if (!r) return { error: "There is no root on the bottom to clear." };
  // Times top and bottom by the root: the bottom's root squares away.
  const extra = A.root(freshCopy(r.k));
  const top = node.a.kind === "num" && R.isOne(node.a.v) ? extra : A.prod([node.a, extra]);
  const bottomTree = rest.length ? A.prod([...rest, r.k]) : r.k;
  const bv = A.exactValue(bottomTree);
  const next = A.frac(top, bv ? A.numberNode(bv) : bottomTree);
  return {
    eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next),
    note: `Multiply top and bottom by ${plain(r)}: ${plain(node)} is ${plain(next)}`,
  };
}

/** The tidy-ups that act on one node in place — the laws of indices and the
    surd rules. Offered from the term (so the solver and "is this tidy?" see
    them) and from any glyph sitting inside the node they act on. */
/* ── Quadratic and rational inequalities ────────────────────────────────────
   x² − 5x + 6 < 0, (x − 1)/(x + 2) ≥ 0: find where each side changes sign, test between, keep what
   fits (sign-chart.js). One stretch is one line on the same card; several are one card each. */
export function signChartOffers(eq) {
  if (!A.isInequality(eq) || A.isChain(eq)) return [];
  const s = solveSigns(eq.l, eq.r, eq.rel);
  const say1 = (label, why, mark) => [{ key: "signchart", label, hint: why, mark, run: () => ({ error: label }) }];
  if (s.error) return say1(s.error, "not possible here", "?");
  if (s.none) return say1("No number makes that true", "nothing works", "∅");
  if (s.all) return say1("Every number makes that true", "everything works", "ℝ");
  // a place it is zero: a number, or p ± g√m for a quadratic that does not factor
  const num = (c) => {
    if (c.rat) return A.numberNode(c.rat);
    const { p, g, m, sign } = c.surd;
    const root = A.root(A.numberNode(R.rat(m)));
    let term = R.isOne(g) ? root : A.prod([A.numberNode(g), root]);
    if (sign < 0) term = A.neg(term);
    return R.isZero(p) ? term : A.sum([A.numberNode(p), term]);
  };
  const node = (p) => {
    const x = A.vr(s.v);
    if (p.lo !== null && p.lo === p.hi) return A.eqn(x, num(p.lo));
    if (p.lo === null) return A.eqn(x, num(p.hi), undefined, p.hiIn ? "≤" : "<");
    if (p.hi === null) return A.eqn(x, num(p.lo), undefined, p.loIn ? "≥" : ">");
    return A.chain(num(p.lo), x, num(p.hi), p.loIn ? "≤" : "<", p.hiIn ? "≤" : "<");
  };
  const label = `Test the stretches: ${s.note}`;
  const single = s.pieces.length === 1 && !(s.pieces[0].lo !== null && s.pieces[0].lo === s.pieces[0].hi);
  if (single) {
    const next = node(s.pieces[0]);
    return [{ key: "signchart", label, hint: "where each part changes sign, and the stretches between", mark: plain(next), run: () => ({ eq: next, from: new Map(), mark: plain(next), note: label + " — " + plain(next) }) }];
  }
  return [{
    key: "signchart", label: label + " — more than one stretch", hint: "one card for each stretch", mark: "or: " + s.pieces.map((p) => plain(node(p))).join("  or  "),
    cards: s.pieces.map((p) => ({ eq: node(p), title: "one stretch" })),
  }];
}

/* ── Exponential and logarithmic inequalities ───────────────────────────────
   2^x > 8 is x > 3: a power with a base over 1 only gets bigger, so taking the log keeps the sign. With a base
   between 0 and 1 (1/2)^x < 1/4 it gets smaller, so the sign turns round. log_2 x < 3 is 0 < x < 8: the log only
   exists for positive numbers, so the answer is a stretch, not just x < 8. */
export function expLogOffers(eq) {
  if (!A.isInequality(eq) || A.isChain(eq)) return [];
  const letterFree = (n) => !A.varsIn(n).length;
  // base of a power or a log: a positive number other than 1, or e — { value (rational or null for e), more: is it over 1 }
  const baseOf = (n) => {
    if (n.kind === "const" && n.name === "e") return { e: true, more: true };
    const v = A.exactValue(n);
    if (!v || R.isNegative(v) || R.isZero(v) || R.isOne(v) || !letterFree(n)) return null;
    return { v, more: R.toNumber(v) > 1 };
  };
  const out = [];
  const say1 = (label, why) => out.push({ key: "explog", label, hint: why, mark: "log(?)", run: () => ({ error: label }) });
  const unb = (n) => (n.paren ? { ...n, paren: false } : n);
  const sides = [[eq.l, eq.r, eq.rel], [eq.r, eq.l, A.flipRel(eq.rel)]];      // always E rel c, with the power or log on the left
  for (const [E, other, rel] of sides) {
    const c = A.exactValue(other);
    // ── a power: b^f
    if (E.kind === "pow" && A.varsIn(E.e).length && letterFree(E.b)) {
      const base = baseOf(E.b);
      if (!base) continue;
      const both = other.kind === "pow" && A.varsIn(other.e).length && letterFree(other.b) && baseOf(other.b)
        && (base.e ? baseOf(other.b).e : baseOf(other.b).v && R.same(baseOf(other.b).v, base.v));
      const turned = base.more ? rel : A.flipRel(rel);
      if (both) {
        const next = A.eqn(copy(unb(E.e)), copy(unb(other.e)), undefined, turned);
        out.push({ key: "explog", label: base.more ? "Same base on both sides: compare the powers" : "Same base, below 1: compare the powers, and the sign turns round",
          hint: "the same base, so the powers compare", mark: plain(next), run: () => ({ eq: next, from: new Map(), mark: plain(next), note: "Compare the powers" }) });
        return out;
      }
      if (!c) continue;
      if (!R.isNegative(c) && !R.isZero(c)) {
        // the power that gives c: a whole-number exponent when there is one, else the log
        let target = null;
        if (!base.e) for (let n = -12; n <= 12 && !target; n++) if (R.same(R.ipow(base.v, n), c)) target = A.numberNode(R.rat(BigInt(n)));
        if (!target && base.e) { if (R.isOne(c)) target = A.numberNode(R.ZERO); }
        if (!target) target = base.e ? A.fn("ln", A.numberNode(c)) : A.logb(A.numberNode(base.v), A.numberNode(c));
        const next = A.eqn(copy(unb(E.e)), target, undefined, turned);
        out.push({ key: "explog", label: base.more ? "Take the log of both sides" : "Take the log of both sides: the base is below 1, so the sign turns round",
          hint: "a power is the log undone", mark: plain(next), run: () => ({ eq: next, from: new Map(), mark: plain(next), note: "Take the log of both sides" }) });
        return out;
      }
      // a power is never zero or negative
      const bigger = rel === ">" || rel === "≥";
      say1(bigger ? "A power is always positive, so every number works" : "A power is always positive, so no number works", "nothing to solve");
      return out;
    }
    // ── a log: log_b f, ln f, log f
    let lbase = null, f = null;
    if (E.kind === "logb") { lbase = baseOf(E.b); f = E.k; }
    else if (E.kind === "fn" && E.name === "ln") { lbase = { e: true, more: true }; f = E.k; }
    else if (E.kind === "fn" && E.name === "log") { lbase = { v: R.rat(10n), more: true }; f = E.k; }
    if (!lbase || !f || !A.varsIn(f).length || !c) continue;
    const bound = (() => {
      if (lbase.e) return R.isZero(c) ? A.numberNode(R.ONE) : R.isOne(c) ? A.cnst("e") : A.pow(A.cnst("e"), A.numberNode(c));
      const val = R.isInt(c) && Math.abs(Number(c.n)) <= 12 ? R.ipow(lbase.v, Number(c.n)) : null;
      return val ? A.numberNode(val) : A.pow(A.numberNode(lbase.v), A.numberNode(c));
    })();
    const lessType = rel === "<" || rel === "≤";
    const inner = copy(unb(f));
    let next;
    if (lbase.more) next = lessType ? A.chain(A.numberNode(R.ZERO), inner, bound, "<", rel) : A.eqn(inner, bound, undefined, rel);
    else next = lessType ? A.eqn(inner, bound, undefined, A.flipRel(rel)) : A.chain(A.numberNode(R.ZERO), inner, bound, "<", A.flipRel(rel));
    out.push({ key: "explog", label: lbase.more ? "Undo the log: the number it is of is between 0 and the power" : "Undo the log (base below 1): the sign turns round",
      hint: "a log only exists for positive numbers", mark: plain(next), run: () => ({ eq: next, from: new Map(), mark: plain(next), note: "Undo the log, keeping the number it is of positive" }) });
    return out;
  }
  return out;
}

/* ── The zero product ──────────────────────────────────────────────────────
   If a product is zero, one of its factors is: (x + 5)(x − 5) = 0 means x + 5 = 0 or x − 5 = 0. One card for
   each factor — the two answers are worked down separately. Plain numbers in front are not factors to set
   to zero (2(x + 1) = 0 only has x + 1), and a power (x − 2)² = 0 has the one factor x − 2. */
export function zeroProductOffers(eq) {
  if (!A.isEquation(eq) || A.isChain(eq) || A.isInequality(eq)) return [];
  const isZero = (n) => { const v = A.exactValue(n); return !!v && R.isZero(v); };
  const side = isZero(eq.r) ? eq.l : isZero(eq.l) ? eq.r : null;
  if (!side) return [];
  const body = side.kind === "neg" && !side.paren ? side.k : side;
  if (body.kind !== "prod") return [];
  const factors = [];
  for (const k of body.kids) {
    if (A.isNumeric(k)) continue;                              // a number in front is just a multiplier
    let f = k;
    if (f.kind === "pow") {
      const e = A.exactValue(f.e);
      if (e && R.isInt(e) && e.n >= 1n && !A.isNumeric(f.b)) f = f.b;
    }
    if (!factors.some((g) => plain({ ...g, paren: false }) === plain({ ...f, paren: false }))) factors.push(f);
  }
  if (factors.length < 2) return [];
  const cards = factors.map((f) => ({ eq: A.eqn(copy(unbracket(f)), A.numberNode(R.ZERO)), title: "this factor is zero" }));
  return [{
    key: "zeroproduct", label: "Zero product: one of the factors is zero", hint: "one card for each factor",
    mark: factors.map((f) => `${plain({ ...f, paren: false })} = 0`).join("  or  "), cards,
  }];
}

/* ── Absolute value ─────────────────────────────────────────────────────────
   |E| = 5 is two equations, E = 5 and E = −5 — one card each. |E| < 5 is the one line −5 < E < 5.
   |E| > 5 is two lines again: E < −5 or E > 5. The bars must be a whole side with a number on the
   other, which is why the other terms are carried across first. */
export function absOffers(eq, node) {
  if (!node || node.kind !== "abs" || !A.isEquation(eq) || A.isChain(eq)) return [];
  const onLeft = eq.l.id === node.id, onRight = eq.r.id === node.id;
  if (!onLeft && !onRight) return [];
  const c = A.exactValue(onLeft ? eq.r : eq.l);
  if (!c) return [];
  let rel = A.relOf(eq);
  if (onRight) rel = A.flipRel(rel);                       // c < |E| reads |E| > c
  const inner = () => copy(unbracket(node.k));
  const num = (v) => A.numberNode(v);
  const minus = R.neg(c);
  const out = [];
  const one = (key, label, hint, next, mark) => out.push({ key, label, hint, mark, run: () => ({ eq: next, from: new Map(), mark, note: label }) });
  const cards = (label, mark, list) => out.push({ key: "abssplit", label, hint: "one card each", mark, cards: list });
  const none = (why) => out.push({ key: "abssplit", label: why, hint: "nothing to solve", mark: "∅", run: () => ({ error: why }) });
  if (rel === "=") {
    if (R.isNegative(c)) return [{ key: "abssplit", label: "An absolute value is never negative", hint: "no answer", mark: "∅", run: () => ({ error: "An absolute value is never negative, so no number works." }) }];
    if (R.isZero(c)) { one("abssplit", "Only zero has an absolute value of zero", "the inside is zero", A.eqn(inner(), num(R.ZERO), undefined, "="), "= 0"); return out; }
    cards("Two answers: the inside is the number or its opposite", "± two cards", [
      { eq: A.eqn(inner(), num(c)), title: "the inside is positive" },
      { eq: A.eqn(inner(), num(minus)), title: "the inside is negative" },
    ]);
    return out;
  }
  const less = rel === "<" || rel === "≤";
  const strict = rel === "<" || rel === ">";
  if (less) {
    if (R.isNegative(c) || (R.isZero(c) && strict)) { none("An absolute value is never that small, so no number works"); return out; }
    if (R.isZero(c)) { one("abssplit", "Only zero has an absolute value of zero", "the inside is zero", A.eqn(inner(), num(R.ZERO), undefined, "="), "= 0"); return out; }
    one("abssplit", "Between the opposite and the number", "|E| < c is −c < E < c", A.chain(num(minus), inner(), num(c), rel, rel), `−${plain(num(c))} ${rel} ? ${rel} ${plain(num(c))}`);
    return out;
  }
  if (R.isNegative(c) || (R.isZero(c) && !strict)) { none("An absolute value is never negative, so every number works"); return out; }
  if (R.isZero(c)) { none("Every number works except where the inside is zero"); return out; }
  const lo = strict ? "<" : "≤", hi = strict ? ">" : "≥";
  cards("Two ranges: below the opposite, or above the number", "or: two cards", [
    { eq: A.eqn(inner(), num(minus), undefined, lo), title: "the inside is very low" },
    { eq: A.eqn(inner(), num(c), undefined, hi), title: "the inside is very high" },
  ]);
  return out;
}

/** |3x| is 3|x|: a number multiplied inside the bars can come out. */
export function absOut(eq, node) {
  if (!node || node.kind !== "abs" || node.k.kind !== "prod") return { error: "There is nothing to take out of the bars." };
  const nums = node.k.kids.filter((k) => A.isNumeric(k) && A.exactValue(k));
  const rest = node.k.kids.filter((k) => !(A.isNumeric(k) && A.exactValue(k)));
  if (!nums.length || !rest.length) return { error: "There is no number multiplying what is inside the bars." };
  const c = nums.reduce((m, k) => R.mul(m, A.exactValue(k)), R.ONE);
  const next = A.prod([A.numberNode(R.abs(c)), A.abs(rest.length === 1 ? rest[0] : A.prod(rest))]);
  return { eq: A.replace(eq, node.id, next), from: flyFrom(eq, next, node.id), mark: plain(next), note: `The number comes out of the bars: ${plain(next)}` };
}

/** Fractions multiplied together: (100I/T)(1/R) is 100I/(TR) — the tops multiply and the bottoms multiply. */
export function multiplyFractions(eq, node) {
  if (!node || node.kind !== "prod" || A.isNumeric(node)) return { error: "That is not fractions being multiplied." };
  // a plain number like 2/3 in front of a letter is a coefficient, not a fraction to collapse
  if (!node.kids.some((k) => k.kind === "frac" && !A.isNumeric(k))) return { error: "There is no fraction with a letter in that product." };
  const flat = (x) => (x.kind === "prod" && !x.paren ? x.kids : [x]);
  const isOne = (x) => { const v = A.exactValue(x); return !!v && R.isOne(v); };
  const tops = [], bottoms = [];
  for (const k of node.kids) {
    if (k.kind === "frac") { tops.push(...flat(k.a)); bottoms.push(...flat(k.b)); }
    else tops.push(...flat(k));
  }
  const keep = (xs) => xs.filter((x) => !isOne(x));
  const make = (xs) => { const ys = keep(xs); return ys.length === 0 ? A.num(R.ONE) : ys.length === 1 ? ys[0] : A.prod(ys); };
  const top = make(tops), bottom = make(bottoms);
  const next = isOne(bottom) ? top : A.frac(top, bottom);
  return { eq: A.replace(eq, node.id, next), from: flyFrom(eq, next, node.id), mark: plain(next), note: `Multiply the tops and multiply the bottoms: ${plain(next)}` };
}

/* ── Fractions stacked on fractions ─────────────────────────────────────────
   (a/b) over (c/d) is a DIVISION: a/b ÷ c/d. Say so, and then dividing by a
   fraction is multiplying by its reciprocal: a/b × d/c. */
export function fracToDiv(eq, node) {
  if (!node || node.kind !== "frac" || (node.a.kind !== "frac" && node.b.kind !== "frac")) return { error: "That is not a fraction over a fraction." };
  const next = A.div(node.a, node.b);
  return { eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: `A fraction over a fraction is a division: ${plain(next)}` };
}

export function divFlip(eq, node) {
  if (!node || node.kind !== "div") return { error: "That is not a division." };
  const v = A.exactValue(node.b);
  if (v && R.isZero(v)) return { error: "Nothing can be divided by zero." };
  const recip = node.b.kind === "frac" ? A.frac(freshCopy(node.b.b), freshCopy(node.b.a)) : A.frac(A.num(R.ONE), freshCopy(node.b));
  const next = A.prod([node.a, recip]);
  return { eq: A.replace(eq, node.id, next), from: flyFrom(eq, next, node.id), mark: plain(next), note: `Dividing is multiplying by the flipped fraction: ${plain(next)}` };
}

function nodeTidies(eq, node) {
  const out = [];
  const t = (key, label, hint, trial) => {
    if (trial && !trial.error) out.push({ key, label, hint, mark: trial.mark, run: () => trial });
  };
  if (node.kind === "pow" || node.kind === "prod" || node.kind === "frac") {
    t("indices", "Use the laws of indices", "same base", indexLaw(eq, node.id));
  }
  if (node.kind === "root") {
    t("surd", "Simplify the surd", "take out the square factor", simplifySurd(eq, node.id));
    t("surd", "Root the top and the bottom", "√(a/b) = √a/√b", rootOfFraction(eq, node.id));
  }
  if (node.kind === "prod") t("surd", "Multiply the roots", "√a × √b = √(ab)", multiplySurds(eq, node.id));
  if (node.kind === "frac") {
    t("surd", "Divide the roots", "√a ÷ √b = √(a/b)", divideSurds(eq, node.id));
    t("surd", "Clear the root off the bottom", "multiply top and bottom by it", rationalise(eq, node.id));
  }
  if (node.kind === "prod" || node.kind === "frac") t("multiply", multiplyLabel(node), "numbers together, letters together", multiplyOut(eq, node.id));
  if (node.kind === "base" && (node.v || node.dv)) t("expandletter", node.v ? `Write it out: each digit times a power of ${plain({ ...node.v, paren: false })}` : "Write it out: each digit times its place value", "digit × place value", expandBase(eq, node.id));
  // From any sum / product / fraction, but over the WHOLE of the outermost one it sits in, so every power goes in one step
  if (node.kind === "sum" || node.kind === "prod" || node.kind === "frac") {
    let scope = node;
    for (let up = A.parentOf(eq, scope.id); up && ["sum", "prod", "frac"].includes(up.kind); up = A.parentOf(eq, scope.id)) scope = up;
    t("resolvepowers", "Work out the powers first", "indices before products", resolvePowers(eq, scope));
  }
  if (node.kind === "abs") {
    for (const o of absOffers(eq, node)) out.push(o);
    t("absout", "Take the number out of the bars", "|ax| = |a||x|", absOut(eq, node));
  }
  if (node.kind === "prod") t("multiplyfrac", "Multiply the tops and multiply the bottoms", "(a/b)(c/d) = ac/(bd)", multiplyFractions(eq, node));
  if (node.kind === "frac") t("fracdiv", "Write it as a division", "the top ÷ the bottom", fracToDiv(eq, node));
  if (node.kind === "div") t("divflip", "Multiply by the flipped fraction", "÷ a/b is × b/a", divFlip(eq, node));
  if (node.kind === "frac") t("cancelbracket", "Cancel what is the same on the top and the bottom", "the same bracket above and below", cancelBrackets(eq, node));
  if (node.kind === "frac") t("factorfrac", "Factor the top and the bottom", "a common factor, then two brackets", factorFraction(eq, node));
  if (node.kind === "fact") t("factorial", "Write the factorial out", "n × (n − 1) × … × 1", factorialOut(eq, node));
  if (node.kind === "logb") for (const o of logMoves(eq, node)) out.push(o);
  if (node.kind === "nroot") for (const o of nrootMoves(eq, node)) out.push(o);
  if (node.kind === "tet") t("tetexpand", "Write the tower out as powers", "a^(a^(a…))", tetOut(eq, node));
  if (node.kind === "sigma") t("sigma", "Write out the terms", "one term for each whole number counted", sigmaOut(eq, node));
  if (node.kind === "fn" && node.k.kind === "list") {
    if (node.name === "mean") t("mean", "Add them up and divide by how many", "mean = sum ÷ how many", meanOut(eq, node));
    if (node.name === "median") t("sortlist", "Put the numbers in order", "smallest to largest", sortListOut(eq, node));
  }
  if (node.kind === "choose") {
    t("choose", node.perm ? "Write the arrangements as factorials" : "Write the choices as factorials",
      node.perm ? "nPr = n! ÷ (n − r)!" : "nCr = n! ÷ (r! (n − r)!)", chooseOut(eq, node));
  }
  for (const o of calcMoves(eq, node)) out.push(o);
  for (const o of matrixMoves(eq, node)) out.push(o);
  return out;
}

/* ── Factor the fraction ─────────────────────────────────────────────────────
   Every bracket and side of the top and bottom of a fraction, one step at a
   time: a common factor comes out first (3x² − 12 is 3(x² − 4)), then a
   quadratic is split into its two brackets (x² − 4 is (x − 2)(x + 2)). Once
   the same bracket stands on the top and the bottom it cancels. */
export function factorFraction(eq, node) {
  if (node.kind !== "frac") return { error: "That is not a fraction." };
  const sums = [];
  for (const part of [node.a, node.b]) A.walk(part, (n) => { if (n.kind === "sum") sums.push(n); });
  for (const sum of sums) {
    const ids = sum.kids.map((k) => k.id);
    const common = factorPicked(eq, ids);
    if (!common.error) return common;
    // A bracket inside a product (the 3(x² − 4) a common factor just left) is a container too.
    const loc = locate(eq, ids[0]) || { container: sum, terms: sum.kids, index: 0, term: sum.kids[0], topSide: null, other: null };
    const whole = factorQuadratic(eq, loc, sum.kids.map((_, i) => i));
    if (!whole.error) return whole;
  }
  return { error: "There is nothing left to factor on the top or the bottom." };
}

/** The same bracket standing on the top and the bottom of a fraction cancels:
    3(x − 2)(x + 2)/((x − 2)(x + 1)) is 3(x + 2)/(x + 1). */
export function cancelBrackets(eq, node) {
  if (node.kind !== "frac") return { error: "That is not a fraction." };
  const factors = (n) => (n.kind === "prod" ? n.kids.flatMap(factors) : [n]);   // 3·((x − 2)(x + 2)) is three factors
  const face = (k) => plain({ ...k, paren: false });
  const top = [...factors(node.a)], bottom = [...factors(node.b)];
  const gone = [];
  for (let i = top.length - 1; i >= 0; i--) {
    // numbers are cancelled by their own move: it is the shared BRACKETS (and letters) that go here
    if (A.exactValue(top[i])) continue;
    const j = bottom.findIndex((b) => face(b) === face(top[i]));
    if (j < 0) continue;
    gone.push(face(top[i]));
    top.splice(i, 1);
    bottom.splice(j, 1);
  }
  if (!gone.length) return { error: "There is nothing the same on the top and the bottom." };
  const build = (list) => (!list.length ? A.num(R.ONE) : list.length === 1 ? { ...list[0], paren: false } : A.prod(list));
  const next = bottom.length ? A.frac(build(top), build(bottom)) : build(top);
  const shared = gone.reverse().map((g) => `(${g})`).join("");
  return {
    eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next),
    note: `${shared} is on the top and the bottom, so it cancels`,
  };
}

/* ── Powers first ─────────────────────────────────────────────────────────────
   Indices come before products: 3·y^1 + 5·y^0 first becomes 3·y + 5·1 (each
   power on its own), and 1·2^3 + 0·2^2 becomes 1·8 + 0·4 — only then are the
   products shown and worked. One step, so each step does one kind of thing. */
function resolvePowers(eq, node) {
  const hits = [];
  A.walk(node, (n) => { if (n !== node && n.kind === "pow") hits.push(n); });
  const outer = hits.filter((h) => !hits.some((o) => o !== h && A.findById(o, h.id)));
  const plainNumber = (n) => n.kind === "num" || (n.kind === "neg" && n.k.kind === "num");
  const swaps = [];
  for (const h of outer) {
    const e = A.exactValue(h.e);
    if (!e || !R.isInt(e) || !plainNumber(h.e)) continue;
    let put = null;
    if (A.isNumeric(h) && A.exactValue(h)) put = A.numberNode(A.exactValue(h));
    else if (h.b.kind === "var" && (R.isZero(e) || R.isOne(e))) put = R.isOne(e) ? A.vr(h.b.name) : A.num(R.ONE);
    if (put && plain(put) !== plain(h)) swaps.push({ h, put });
  }
  if (!swaps.length) return { error: "There is no power to work out." };
  let next = eq;
  const from = new Map();
  for (const { h, put } of swaps) {
    A.walk(put, (n) => from.set(n.id, [h.id]));
    next = A.replace(next, h.id, put);
  }
  const note = swaps.map(({ h, put }) => `${plain(h)} is ${plain(put)}`).join(", ");
  return { eq: next, from, mark: swaps.map(({ put }) => plain(put)).join(" "), note: `Powers first: ${note}` };
}

/* ── nth roots and towers ────────────────────────────────────────────────────
   ∛54 is 3∛2: the biggest perfect nth power in the radicand comes out. An nth
   root is a power 1/n; x³ = 8 is x = ∛8. A power tower is written out as the
   powers it is, which the arithmetic then works from the top down. */
function factorBig(m) {
  const out = new Map();
  let x = m;
  for (let p = 2n; p * p <= x && p < 1000000n; p++) {
    while (x % p === 0n) { out.set(p, (out.get(p) || 0n) + 1n); x /= p; }
  }
  if (x > 1n) out.set(x, (out.get(x) || 0n) + 1n);
  return out;
}
function simplifyNRoot(eq, node) {
  const nv = A.exactValue(node.n), x = A.exactValue(node.k);
  if (!nv || !x || !R.isInt(nv) || !R.isInt(x) || nv.n < 2n || x.n === 0n) return { error: "That root has nothing to take out." };
  const n = nv.n, neg = x.n < 0n;
  if (neg && n % 2n === 0n) return { error: "An even root of a negative number is not a real number." };
  if (A.exactValue(node)) return { error: "That root works out exactly." };
  let outside = 1n, inside = 1n;
  for (const [p, e] of factorBig(neg ? -x.n : x.n)) {
    outside *= p ** (e / n);
    inside *= p ** (e % n);
  }
  if (outside === 1n) return { error: "No whole nth power divides that, so it is as simple as it goes." };
  let next = inside === 1n ? A.num(R.rat(outside)) : A.prod([A.num(R.rat(outside)), A.nroot(copy(node.n), A.num(R.rat(inside)))]);
  if (neg) next = A.neg(next);
  return { eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: `${plain(node)} is ${plain(next)}: ${outside}^${n} goes in the front` };
}
function nrootMoves(eq, node) {
  const out = [];
  const go = (key, label, hint, next, note) => out.push({ key, label, hint, mark: plain(next), run: () => ({ eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: note || `${label}: ${plain(next)}` }) });
  const s = simplifyNRoot(eq, node);
  if (!s.error) out.push({ key: "surd", label: `Take the whole ${plain(node.n)}th powers out`, hint: "the biggest perfect power in it", mark: s.mark, run: () => s });
  // an nth root is a power of 1/n
  go("rootpower", "Write it as a power", "ⁿ√x = x^(1/n)", A.pow({ ...copy(node.k), paren: false }, A.frac(A.num(R.ONE), copy(node.n))), "An nth root is the power one over n");
  return out;
}
function tetOut(eq, node) {
  const nv = A.exactValue(node.n);
  if (!nv || !R.isInt(nv) || nv.n < 2n || nv.n > 6n) return { error: "That tower is as plain as it goes." };
  let t = copy(node.b);
  for (let i = 1; i < Number(nv.n); i++) t = A.pow(copy(node.b), t);
  return { eq: A.replace(eq, node.id, t), from: new Map(), mark: plain(t), note: `${plain(node)} is ${plain(t)}` };
}
const ordinalRoot = (n) => {
  const k = Number(n);
  if (k === 3) return "cube root";
  const suffix = k % 100 >= 11 && k % 100 <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[k % 10] || "th";
  return `${k}${suffix} root`;
};
/** x^n = c is x = ⁿ√c for odd n, and ⁿ√u = c is u = c^n. */
export function nrootSwap(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  for (const side of ["l", "r"]) {
    const f = eq[side], other = eq[side === "l" ? "r" : "l"];
    if (f.kind === "pow") {
      const e = A.exactValue(f.e);
      if (e && R.isInt(e) && e.n >= 3n && e.n % 2n === 1n) {
        const root = A.nroot(A.num(e), copy(other));
        const u = { ...f.b, paren: false };
        return { eq: side === "l" ? A.eqn(u, root, eq.id) : A.eqn(root, u, eq.id), from: new Map(), mark: plain(root), dir: "both", inverse: { fn: "nroot", n: Number(e.n) }, note: `Take the ${ordinalRoot(e.n)} of both sides` };
      }
    }
    if (f.kind === "nroot") {
      const nv = A.exactValue(f.n);
      if (nv && R.isInt(nv) && nv.n >= 2n && nv.n <= 12n) {
        const u = { ...f.k, paren: false };
        const power = A.pow(copy(other), A.num(nv));
        return { eq: side === "l" ? A.eqn(u, power, eq.id) : A.eqn(power, u, eq.id), from: new Map(), mark: plain(power), dir: "both", inverse: { fn: "pownth", n: Number(nv.n) }, note: `Raise both sides to the power ${nv.n}` };
      }
    }
  }
  return { error: "There is no power or root standing alone on a side." };
}

/* ── Logarithms to any base ──────────────────────────────────────────────────
   log_b x is the power b is raised to to make x. Worked out when it comes out
   whole; otherwise the laws — a product splits into a sum, a quotient into a
   difference, a power comes out in front — and the change of base to ln. */
function logMoves(eq, node) {
  const out = [];
  const add = (key, label, hint, next, note) => {
    out.push({ key, label, hint, mark: plain(next), run: () => ({ eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: note || `${label}: ${plain(next)}` }) });
  };
  const same = (a, b) => plain({ ...a, paren: false }) === plain({ ...b, paren: false });
  const k = { ...node.k, paren: false };
  const mk = (arg) => A.logb(copy(node.b), arg);
  // log_b b is 1, log_b 1 is 0, log_b (b^n) is n
  if (!A.exactValue(node)) {
    if (same(k, node.b)) add("logown", "A base's own logarithm is 1", "log_b b = 1", A.num(R.ONE), `log of b to the base b is 1`);
    else if (k.kind === "pow" && same(k.b, node.b)) add("logown", "The power comes out: log_b(b^n) = n", "log_b(b^n) = n", copy(k.e), `log_b(b^n) is n`);
  }
  if (k.kind === "prod" && k.kids.length > 1 && !A.exactValue(k)) {
    const parts = k.kids.map((p) => mk(copy(p)));
    add("loglaw", "A product's log is a sum of logs", "log_b(xy) = log_b x + log_b y", A.sum(parts), "The log of a product is the sum of the logs");
  }
  if (k.kind === "frac") {
    add("loglaw", "A quotient's log is a difference of logs", "log_b(x/y) = log_b x − log_b y", A.sum([mk(copy(k.a)), A.neg({ ...mk(copy(k.b)), paren: false })]), "The log of a quotient is the difference of the logs");
  }
  if (k.kind === "pow" && !same(k.b, node.b)) {
    add("loglaw", "The power comes out in front", "log_b(x^n) = n·log_b x", A.prod([copy(k.e), mk(copy(k.b))]), "The log of a power is the power times the log");
  }
  add("logchange", "Change of base: ln over ln", "log_b x = ln x / ln b", A.frac(A.fn("ln", copy(k)), A.fn("ln", copy(node.b))), "Change of base: log_b x is ln x over ln b");
  return out;
}

/** log_b u = c is u = b^c; b^x = c is x = log_b c. The base is whatever the log carries, or the number raised. */
export function logSwap(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  for (const side of ["l", "r"]) {
    const f = eq[side], other = eq[side === "l" ? "r" : "l"];
    if (f.kind === "logb" && !A.varsIn(other).some((v) => A.varsIn(f.b).includes(v))) {
      const u = { ...f.k, paren: false };
      const power = A.pow(copy(f.b), copy(other));
      return {
        eq: side === "l" ? A.eqn(u, power, eq.id) : A.eqn(power, u, eq.id), from: new Map(), mark: plain(power), dir: "both",
        inverse: { fn: "exp", base: copy(f.b) }, note: `log_${plain({ ...f.b, paren: false })} u = c means u = ${plain({ ...f.b, paren: false })}^c`,
      };
    }
    if (f.kind === "pow" && A.isNumeric(f.b) && A.exactValue(f.b) && !A.isNumeric(f.e) && A.isNumeric(other)) {
      const log = A.logb(copy(f.b), copy(other));
      const e = { ...f.e, paren: false };
      return {
        eq: side === "l" ? A.eqn(e, log, eq.id) : A.eqn(log, e, eq.id), from: new Map(), mark: plain(log), dir: "both",
        inverse: { fn: "logb", base: copy(f.b) }, note: `${plain(f.b)}^x = c means x = log_${plain(f.b)} c`,
      };
    }
  }
  return { error: "There is no logarithm or power standing alone on a side." };
}

/* ── Σ and lists of numbers ──────────────────────────────────────────────────
   Σ is written out term by term (the numbers then work out like any sum); a
   mean as the sum over the count; a median is read off once the list is in order. */
function sigmaOut(eq, node) {
  const lo = A.exactValue(node.lo), hi = A.exactValue(node.hi);
  if (!lo || !hi || !R.isInt(lo) || !R.isInt(hi)) return { error: "Both ends of the sum need to be whole numbers to write it out." };
  const count = Number(hi.n - lo.n) + 1;
  if (count < 1) return { error: "The sum stops before it starts." };
  if (count > 12) return { error: "That is more than twelve terms — too many to write out." };
  const terms = Array.from({ length: count }, (_, i) => {
    const t = substVar(node.k, node.x, A.numberNode(R.rat(lo.n + BigInt(i))));
    return t.kind === "sum" && !t.paren ? { ...t, paren: true } : t;
  });
  const next = terms.length === 1 ? terms[0] : A.sum(terms);
  if (node.paren && terms.length > 1) next.paren = true;
  return { eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: `Σ written out: ${plain(next)}` };
}
function meanOut(eq, node) {
  const items = node.k.items;
  if (items.length < 2) return { error: "There is nothing to add." };
  const top = A.sum(items.map((it) => copy(it)));
  const next = A.frac(top, A.numberNode(R.rat(BigInt(items.length))));
  return { eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: `The mean is the sum over how many: ${plain(next)}` };
}
function sortListOut(eq, node) {
  const vals = node.k.items.map((it) => A.exactValue(it));
  if (vals.some((v) => !v)) return { error: "I can only put numbers in order." };
  const order = vals.map((v, i) => i).sort((a, b) => { const d = R.sub(vals[a], vals[b]); return d.n < 0n ? -1 : d.n > 0n ? 1 : 0; });
  if (order.every((v, i) => v === i)) return { error: "They are in order already." };
  const sorted = A.list(order.map((i) => copy(node.k.items[i])));
  const next = A.fn("median", sorted);
  return { eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(sorted), note: `In order: ${plain(sorted)}` };
}

/* ── Counting: n!, nPr, nCr ──────────────────────────────────────────────────
   The factorial written as the product it is, and the two counts written as the
   factorials they are made of. "Work out" then does the numbers. */
function factorialOut(eq, node) {
  const v = A.exactValue(node.k);
  // Only a known whole number is written out: n! with a letter in it has no end to write to.
  if (!v || !R.isInt(v) || v.n < 2n || v.n > 12n) return { error: "That one is as plain as it goes." };
  const k = Number(v.n);
  const next = A.prod(Array.from({ length: k }, (_, i) => A.numberNode(R.rat(BigInt(k - i)))));
  next.paren = !!node.paren;
  return { eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
}
function chooseOut(eq, node) {
  const gap = () => {
    const a = A.exactValue(node.n), b = A.exactValue(node.r);
    return a && b ? A.numberNode(R.sub(a, b)) : { ...A.sum([copy(node.n), A.neg(copy(node.r))]), paren: true };
  };
  const top = A.fact(copy(node.n));
  const bottom = node.perm ? A.fact(gap()) : A.prod([A.fact(copy(node.r)), A.fact(gap())]);
  const next = A.frac(top, bottom);
  return { eq: A.replace(eq, node.id, next), from: new Map(), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
}

/* ── Matrices ───────────────────────────────────────────────────────────────
   Each rule is one tap and writes the working with the entries NOT yet done —
   adding writes 1 + 5 in a cell, multiplying writes 1·5 + 2·7 — so the
   entry-by-entry method is on the page, and "Work it out" then does the sums.
   The builders are in matrix-moves.js; what is here is where each is offered. */
function matrixMoves(eq, node) {
  const out = [];
  const isMat = (n) => n && n.kind === "mat";
  const go = (key, label, hint, next, note) => {
    out.push({
      key, label, hint, mark: plain(next),
      run: () => ({ eq: putFlat(eq, node.id, next), from: flyFrom(eq, next, node.id), mark: plain(next), note: note || `${label}: ${plain(next)}` }),
    });
  };
  switch (node.kind) {
    case "fn": {
      if (node.name === "det" && isMat(node.k)) {
        const d = MM.detExpr(node.k);
        if (d) go("det", "Work out the determinant", "ad − bc", d, `The determinant, ad − bc: ${plain(d)}`);
        else if (MM.isSquare(node.k)) {
          // past 4 × 4 the cofactor sum is too long to write: row-reduce numbers instead
          const v = MM.detNumber(node.k);
          if (v) go("det", "Work out the determinant", "row reduction", v, `The determinant by row reduction: ${plain(v)}`);
          else out.push({ key: "det", label: "Work out the determinant", hint: "too big to write out", mark: plain(node),
            run: () => ({ error: "A matrix bigger than 4 × 4 can only be reduced when its entries are numbers." }) });
        }
      }
      if (node.name === "transpose" && isMat(node.k)) {
        go("transpose", "Turn it on its side", "rows become columns", MM.transposeMat(node.k), "Rows become columns");
      }
      break;
    }
    case "pow": {
      if (!isMat(node.b)) break;
      const e = A.exactValue(node.e);
      if (e && R.same(e, R.rat(-1n))) {
        // A matrix of numbers whose determinant is 0 has no inverse: say so,
        // rather than offering a move that can never be checked.
        const cells = node.b.rows.flat();
        if (cells.every((c) => A.exactValue(c))) {
          const d = detOf({ m: node.b.rows.map((r) => r.map((c) => R.toNumber(A.exactValue(c)))) });
          if (Number.isFinite(d) && Math.abs(d) < 1e-9) {
            out.push({ key: "inverse", label: "Find the inverse", hint: "its determinant is 0", mark: plain(node),
              run: () => ({ error: "The determinant of that matrix is 0, so it has no inverse." }) });
            break;
          }
        }
        const inv = MM.inverseMat(node.b) || (MM.isSquare(node.b) ? MM.inverseNumbers(node.b) : null);
        if (!inv && MM.isSquare(node.b)) {
          out.push({ key: "inverse", label: "Find the inverse", hint: "too big to write out", mark: plain(node),
            run: () => ({ error: "A matrix bigger than 4 × 4 can only be inverted when its entries are numbers." }) });
        }
        if (inv) go("inverse", "Find the inverse", "1 over the determinant, times the swapped matrix", inv, `The inverse: one over the determinant, times the matrix with its entries swapped: ${plain(inv)}`);
      } else if (e && R.isInt(e) && e.n >= 2n && e.n <= 4n) {
        go("matpow", "Write the power out as a product", "A·A", MM.powerOut(node.b, Number(e.n)), "A power is the matrix times itself");
      }
      break;
    }
    case "neg": {
      if (isMat(node.k)) go("matscale", "Take the minus into the matrix", "every entry changes sign", MM.negateMat(node.k), "The minus goes into every entry");
      break;
    }
    case "frac": {
      if (isMat(node.a) && !isMat(node.b)) go("matscale", "Divide every entry", "each entry over the number", MM.divideMat(node.a, node.b), "Every entry is divided");
      break;
    }
    case "prod": {
      const kids = node.kids;
      /* A⁻¹A is the identity, and the identity changes nothing. Multiplying A into
         the letters first would only hide that, so it waits. */
      const pair = kids.findIndex((k, i) => MM.undoes(k, kids[i + 1]));
      const swapIn = (i, n, ...put) => { const rest = [...kids.slice(0, i), ...put, ...kids.slice(i + n)]; return rest.length === 1 ? rest[0] : A.prod(rest); };
      if (pair >= 0) {
        const M = isMat(kids[pair]) ? kids[pair] : kids[pair + 1];
        const I = MM.identity(M.rows.length);
        out.push({ key: "invpair", label: "A⁻¹A is the identity matrix", hint: "a matrix and its inverse undo each other", mark: `A^(-1)A = ${plain(I)}`,
          run: () => { const next = swapIn(pair, 2, I); return { eq: putFlat(eq, node.id, next), from: new Map(), mark: plain(I), note: "A matrix times its inverse is the identity: 1s down the slope, 0s everywhere else" }; } });
        break;
      }
      const ones = kids.findIndex((k, i) => { const s = MM.sameDown(k); return s?.done && R.isOne(s.by) && [kids[i - 1], kids[i + 1]].some((n) => n && MM.holdsMatrix(n)); });
      if (ones >= 0) {
        const left = swapIn(ones, 1);
        go("identity", "The identity changes nothing", "like multiplying by 1", left, "Multiplying by the identity matrix changes nothing, so it can go");
        break;
      }
      const at = kids.findIndex((k, i) => isMat(k) && isMat(kids[i + 1]));
      const same = at >= 0 && kids.some((k) => A.exactValue(k)) ? MM.sameDown(kids[at]) : null;
      if (same) {
        // 1/19 of [[19, 0], [0, 19]]: the number goes in and leaves the identity
        const k = kids.filter((n) => A.exactValue(n));
        if (same.done) go("matscale", "Multiply every entry", "the number goes into each entry",
          A.prod(kids.flatMap((n, i) => (i === at ? [MM.scaleMat(k.length === 1 ? k[0] : A.prod(k.map(freshCopy)), n)] : k.includes(n) ? [] : [n]))), "Every entry is multiplied by it");
      } else if (at >= 0) {
        const m = MM.multiplyMats(kids[at], kids[at + 1]);
        if (m) {
          const rest = kids.flatMap((k, i) => (i === at ? [m] : i === at + 1 ? [] : [k]));
          go("matmul", "Multiply the matrices", "each row against each column", rest.length === 1 ? m : A.prod(rest),
            "Row by column: each entry is a row of the first times a column of the second, added up");
        }
      } else {
        const mats = kids.filter(isMat);
        const others = kids.filter((k) => !isMat(k));
        if (mats.length === 1 && others.length && !others.some(MM.holdsMatrix)) {       // A⁻¹ is not a number
          const k = others.length === 1 ? others[0] : A.prod(others.map(freshCopy));
          go("matscale", "Multiply every entry", "the number goes into each entry", MM.scaleMat(k, mats[0]), "Every entry is multiplied by it");
        }
      }
      break;
    }
    default: break;
  }
  return out;
}

/** Two matrices of one size, on one side: A + B written entry by entry. */
export function addMatrices(eq, aId, bId) {
  const la = locate(eq, aId), lb = locate(eq, bId);
  if (!la || !lb || la.container.id !== lb.container.id || la.index === lb.index) return { error: "Those two are not on the same side." };
  const signed = (t) => (t.kind === "mat" ? { m: t, s: 1 } : t.kind === "neg" && !t.paren && t.k.kind === "mat" ? { m: t.k, s: -1 } : null);
  const [first, second] = la.index < lb.index ? [la, lb] : [lb, la];
  const a = signed(first.term), b = signed(second.term);
  if (!a || !b) return { error: "Those are not both matrices." };
  if (!MM.sameSize(a.m, b.m)) return { error: "Matrices can only be added if they are the same size." };
  // −A + B is B − A; −A − B is the minus of A + B.
  let result;
  if (a.s === 1) result = MM.addMats(a.m, b.m, b.s);
  else if (b.s === 1) result = MM.addMats(b.m, a.m, -1);
  else result = A.neg(MM.addMats(a.m, b.m, 1));
  const nextTerms = first.terms.map((t, i) => (i === first.index ? result : t)).filter((_, i) => i !== second.index);
  return {
    eq: setContainer(eq, first, nextTerms), from: flyFrom(eq, result, first.term.id), mark: plain(result),
    note: `Add them entry by entry — each entry with the one in the same place: ${plain(result)}`,
  };
}

/** Multiplying written out for what it is: 3·3 is 9, said with the numbers. */
function multiplyLabel(node) {
  const nums = node.kind === "prod" ? node.kids.filter((k) => A.exactValue(k) && k.kind !== "frac") : [];
  return nums.length > 1 ? `Multiply ${nums.map((k) => plain(k)).join("·")}` : "Multiply it out";
}

/* ── Calculus and trig as moves ─────────────────────────────────────────────
   calculus.js says what one rule turns a node into; this puts it back in the
   line. A node that lands inside a product or a sum of the same kind is
   spliced into it, so 5 × (4x³) is written 5·4x³ with one dot rather than as
   a product inside a product (which would draw as 54x³). */

function putFlat(eq, id, node) {
  const parent = A.parentOf(eq, id);
  let next = A.replace(eq, id, node);
  if (parent && !node.paren && ((parent.kind === "prod" && node.kind === "prod") || (parent.kind === "sum" && node.kind === "sum"))) {
    const p2 = A.findById(next, parent.id);
    next = A.replace(next, parent.id, { ...p2, kids: p2.kids.flatMap((k) => (k.id === node.id ? k.kids : [k])) });
  }
  return next;
}

/** The letter for a constant of integration: C, unless C is already in use. */
const constantName = (eq) => ["C", "K", "D"].find((c) => !A.varsIn(eq).includes(c)) || "C";

function calcMoves(eq, node) {
  const out = [];
  const step = (key, hint, s, extra = {}) => {
    if (!s) return;
    const next = putFlat(eq, node.id, s.node);
    out.push({ key, label: s.rule, hint, mark: plain(s.node), run: () => ({
      eq: next, from: flyFrom(eq, s.node, node.id), mark: plain(s.node), note: s.rule, ...extra,
    }) });
  };
  switch (node.kind) {
    case "deriv": step("diff", "differentiate", diffStep(node)); break;
    case "lim":   step("limit", "let it go there", limitStep(node)); break;
    case "fn":
      step("trig", "exact value", exactTrig(node) || exactInverse(node, hasDegrees(eq)));
      step("trigid", "tan = sin/cos", tanAsRatio(node));
      break;
    case "int": {
      // The two that need spotting: an inside with its slope beside it, and a
      // product that comes apart by parts.
      for (const [key, hint, t] of [["usub", "substitution", subStep(node)], ["parts", "by parts", partsStep(node)]]) {
        if (!t) continue;
        const res = { eq: putFlat(eq, node.id, t.node), from: flyFrom(eq, t.node, node.id), mark: plain(t.node), note: t.rule,
                      ...(node.lo ? {} : { upToConstant: node.x }) };
        out.push({ key, label: t.rule, hint, mark: plain(t.node), run: () => res });
      }
      const s = intStep(node);
      if (!s) break;
      let next = putFlat(eq, node.id, s.node);
      let note = s.rule;
      // The last ∫ to go leaves its + C behind on that side.
      let open = false;
      A.walk(next, (n) => { if (n.kind === "int" && !n.lo) open = true; });
      if (s.done && !open) {
        const side = A.SIDES(next).find((sd) => A.findById(next[sd], s.node.id));
        if (side) {
          const C = constantName(next);
          next = A.setSide(next, side, A.sideFromTerms([...A.termsOf(next[side]), A.vr(C)], next[side]));
          note = `${s.rule}, plus a constant ${C}`;
        }
      }
      const shown = s.done && !open ? `${plain(s.node)} + ${constantName(eq)}` : plain(s.node);
      out.push({ key: "integrate", label: note, hint: "integrate", mark: shown, run: () => ({
        eq: next, from: flyFrom(eq, s.node, node.id), mark: shown, note,
        ...(s.done ? { upToConstant: s.upTo || node.x } : {}),
      }) });
      break;
    }
    case "pow": {
      // A square standing alone on a side: the root of both sides, from the ² itself.
      if (A.isEquation(eq) && (eq.l === node || eq.r === node)) {
        const r = rootBoth(eq);
        if (!r.error) out.push({ key: "root", label: "Square root of both sides (±)", hint: "a square on one side", mark: "±√", run: () => r });
      }
      break;
    }
    default: break;
  }
  return out;
}

const hasDegrees = (eq) => { let yes = false; A.walk(eq, (n) => { if (n.kind === "deg") yes = true; }); return yes; };

/** 5·4x³ is 20x³, a·4a is 4a², 3·1 is 3: a product of plain numbers and
    letters written as the one term it is. */
export function multiplyOut(eq, id) {
  const node = A.findById(eq, id);
  // (x²/2)/2 is x²/4: one bar, the bottoms multiplied.
  if (node && node.kind === "frac" && unbracket(node.a).kind === "frac") {
    const inner = unbracket(node.a), b1 = A.exactValue(inner.b), b2 = A.exactValue(node.b);
    if (!b1 || !b2) return { error: "Those bottoms are not numbers." };
    const next = A.frac(inner.a, A.numberNode(R.mul(b1, b2)));
    return { eq: putFlat(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
  }
  if (!node || node.kind !== "prod") return { error: "That is not a product." };
  // ½ × (x² + 1)⁴/4 is (x² + 1)⁴/8: the number goes onto the fraction.
  if (node.kids.length === 2 && A.exactValue(node.kids[0]) && unbracket(node.kids[1]).kind === "frac" && A.exactValue(unbracket(node.kids[1]).b)
      && !A.isNumeric(node.kids[1])) {
    const c = A.exactValue(node.kids[0]), fr = unbracket(node.kids[1]);
    const v = R.div(c, A.exactValue(fr.b));
    const a = R.abs(v);
    const top = a.n === 1n ? fr.a : A.prod([A.num(R.rat(a.n)), fr.a]);
    let next = a.d === 1n ? top : A.frac(top, A.num(R.rat(a.d)));
    if (R.isNegative(v)) next = A.neg(next);
    return { eq: putFlat(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
  }
  const m = mono(node);
  if (m) {
    const next = monoNode(m);
    if (plain(next) === plain(unbracket(node))) return { error: "That is already multiplied out." };
    return { eq: putFlat(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
  }
  // Not a monomial (a sin, a bracket): just bring the numbers to the front as one.
  const nums = node.kids.filter((k) => A.exactValue(k));
  if (!nums.length || (nums.length === 1 && node.kids[0] === nums[0] && !R.isOne(A.exactValue(nums[0])))) {
    return { error: "There are no numbers to gather." };
  }
  const c = nums.reduce((acc, k) => R.mul(acc, A.exactValue(k)), R.ONE);
  const rest = node.kids.filter((k) => !A.exactValue(k));
  let next;
  if (R.isZero(c)) next = A.num(R.ZERO);
  // Nothing but numbers: the product IS the number (a fraction times a minus, say).
  else if (!rest.length) next = A.numberNode(c);
  else {
    const body = rest.length === 1 ? rest[0] : A.prod(rest);
    if (R.isOne(c)) next = body;
    else if (R.isOne(R.neg(c))) next = A.neg(body);
    else next = A.prod([A.numberNode(c), ...rest]);
  }
  return { eq: putFlat(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(node)} is ${plain(next)}` };
}

/* ── Split a ± into its two answers ─────────────────────────────────────────
   x = −b/(2a) ± √(…) is two answers written as one. Tapping the ± writes each
   on a card of its own, where it is worked to a number separately. */
export function splitPm(eq) {
  let has = false;
  A.walk(eq, (n) => { if (n.kind === "pm") has = true; });
  if (!has) return { error: "There is no ± here to split." };
  const branch = (sign) => {
    const visit = (n) => {
      if (n.kind === "pm") { const k = visit(n.k); return sign > 0 ? { ...k, paren: n.paren || k.paren } : A.neg(k); }
      const o = { ...n };
      for (const key of ["k", "a", "b", "e", "l", "r", "lo", "hi", "to"]) if (n[key]) o[key] = visit(n[key]);
      if (n.kids) {
        // + then a −(…) in a sum reads as a minus, so a −branch inside a sum is spliced as its own term.
        o.kids = n.kids.map(visit);
      }
      return o;
    };
    return copy(visit(eq));
  };
  const plus = branch(1), minus = branch(-1);
  return { cards: [{ eq: plus, title: "the + answer" }, { eq: minus, title: "the − answer" }],
           mark: "±", note: "Two answers: one with +, one with −" };
}

/* ── Undo a trig function on both sides ─────────────────────────────────────
   sin u = k becomes u = sin⁻¹ k — the angle a calculator gives. */
const INVERSE = { sin: "arcsin", cos: "arccos", tan: "arctan" };
export function invertTrig(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  for (const side of ["l", "r"]) {
    const f = eq[side];
    const other = side === "l" ? "r" : "l";
    if (f.kind !== "fn" || !INVERSE[f.name] || !A.isNumeric(eq[other])) continue;
    const inv = INVERSE[f.name];
    const u = { ...f.k, paren: false };
    const next = side === "l" ? A.eqn(u, A.fn(inv, eq.r), eq.id) : A.eqn(A.fn(inv, eq.l), u, eq.id);
    const face = { arcsin: "sin⁻¹", arccos: "cos⁻¹", arctan: "tan⁻¹" }[inv];
    return { eq: next, from: new Map(), mark: face, dir: "both", inverse: { fn: inv, side }, note: `Take ${face} of both sides` };
  }
  return { error: "There is no sin, cos or tan standing alone on a side." };
}

/** sin x° = ½ for every x from 0 to 360: one card per angle. */
export function allAngles(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  for (const side of ["l", "r"]) {
    const f = eq[side], other = eq[side === "l" ? "r" : "l"];
    if (f.kind !== "fn" || !INVERSE[f.name] || !A.isNumeric(other)) continue;
    const u = unbracket(f.k);
    const degrees = u.kind === "deg";
    const angles = anglesInTurn(f.name, numericValue(other));
    if (!angles || !angles.length) return { error: "That value is not one the special triangles give." };
    const left = degrees ? unbracket(u.k) : u;
    const write = (t) => (degrees ? A.numberNode(R.rat(BigInt(t))) : angleNode(t, false));
    return {
      cards: angles.map((t, i) => ({ eq: A.eqn(copy(left), write(t)), title: `angle ${i + 1} of ${angles.length}` })),
      mark: angles.map((t) => `${t}°`).join(", "),
      note: `Every angle from 0° to 360°: ${angles.map((t) => `${t}°`).join(" and ")}`,
    };
  }
  return { error: "There is no sin, cos or tan standing alone on a side." };
}

/* ── Differentiate or integrate a whole expression ──────────────────────────
   x³ + 2x can be asked for its slope or its area, but the answer is a NEW
   thing, not the next line of the same working — so it goes on a card of its
   own, as d/dx(x³ + 2x), and the rules are then applied there a tap at a time.
   y = x³ + 2x asks the same of its right-hand side, as dy/dx and ∫ y dx. */
export function calculusCards(eq) {
  const busy = (n) => { let yes = false; A.walk(n, (m) => { if (m.kind === "deriv" || m.kind === "int" || m.kind === "lim") yes = true; }); return yes; };
  let body, named = null;
  if (eq.kind === "expr") body = eq.e;
  else if (A.isEquation(eq)) {
    const side = eq.l.kind === "var" ? "l" : eq.r.kind === "var" ? "r" : null;
    if (!side) return [];
    named = eq[side].name;
    body = eq[side === "l" ? "r" : "l"];
    if (A.varsIn(body).includes(named)) return [];
  }
  if (!body || busy(body)) return [];
  const letters = A.varsIn(body).filter((v) => v !== named && v !== "C").slice(0, 3);
  const out = [];
  for (const L of letters) {
    const said = named ? `d${named}/d${L}` : `d/d${L}`;
    out.push({
      key: "differentiate", label: named ? `Differentiate: find ${said}` : `Differentiate it with respect to ${L}`,
      hint: "a new card", mark: `d/d${L}(?)`,
      cards: [{ eq: A.expression(A.deriv(copy(unbracket(body)), L)), title: named ? said : `the slope, d/d${L}` }],
    });
    out.push({
      key: "integrateit", label: named ? `Integrate: find ∫${named} d${L}` : `Integrate it with respect to ${L}`,
      hint: "a new card", mark: `∫(?)d${L}`,
      cards: [{ eq: A.expression(A.integ(copy(unbracket(body)), L)), title: named ? `∫${named} d${L}` : `the integral, d${L}` }],
    });
  }
  return out;
}

/** C° = 30° says C = 30. */
export function dropDegrees(eq) {
  if (!A.isEquation(eq) || eq.l.kind !== "deg" || eq.r.kind !== "deg") return { error: "Both sides are not in degrees." };
  return { eq: A.eqn(unbracket(eq.l.k), unbracket(eq.r.k), eq.id), from: new Map(), mark: "°", note: "Both sides are in degrees, so the numbers of degrees are equal" };
}

/* ── Monomials ──────────────────────────────────────────────────────────────
   A term read as coefficient × letters-to-powers: 4a²c is {4, a:2, c:1}. What
   a lowest common denominator is made of — the LCD of a and 4a² is 4a², and a
   needs times 4a to get there. A surd is not a monomial here. */

const gcdBig = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };

function mono(node) {
  const r = A.readTerm(node);
  if (!r || r.vars.some((v) => v.startsWith("√") || v.startsWith("#") || v === "ℯ" || v === "π")) return null;
  const pows = new Map();
  for (const v of r.vars) pows.set(v, (pows.get(v) || 0) + 1);
  return { c: r.c, pows };
}
const isMonoOne = (m) => R.isOne(m.c) && m.pows.size === 0;
function monoNode(m) {
  const nodes = [...m.pows.keys()].sort().map((n) => {
    const p = m.pows.get(n);
    return p === 1 ? A.vr(n) : A.pow(A.vr(n), A.num(R.rat(BigInt(p))));
  });
  return A.termFrom(m.c, nodes);
}
function mulMono(a, b) {
  const pows = new Map(a.pows);
  for (const [n, p] of b.pows) pows.set(n, (pows.get(n) || 0) + p);
  return { c: R.mul(a.c, b.c), pows };
}
function lcmMono(a, b) {
  const ca = R.abs(a.c), cb = R.abs(b.c);
  const c = R.isInt(ca) && R.isInt(cb) ? R.rat((ca.n / gcdBig(ca.n, cb.n)) * cb.n) : R.mul(ca, cb);
  const pows = new Map(a.pows);
  for (const [n, p] of b.pows) pows.set(n, Math.max(pows.get(n) || 0, p));
  return { c, pows };
}
function divMono(a, b) {
  const pows = new Map(a.pows);
  for (const [n, p] of b.pows) {
    const left = (pows.get(n) || 0) - p;
    if (left < 0) return null;
    if (left === 0) pows.delete(n); else pows.set(n, left);
  }
  return { c: R.div(a.c, b.c), pows };
}

/* A term read as coefficient × letters × SURDS, for factoring: 3√2x is
   {3, x:1, √2:1}. A surd is a factor like any other when it is taken out —
   √2x + √2y is √2(x + y) — though it is not a "letter" for the lowest common
   denominator, which is why mono() keeps refusing them. Only whole-number and
   single-letter roots: √(1/2) is left alone, never guessed at. */
function monoS(node) {
  const r = A.readTerm(node);
  if (!r || r.vars.some((v) => v.startsWith("#") || v === "ℯ" || v === "π" || (v.startsWith("√") && !/^√(\d+|[A-Za-z])$/.test(v)))) return null;
  const pows = new Map();
  for (const v of r.vars) pows.set(v, (pows.get(v) || 0) + 1);
  return { c: r.c, pows };
}
const keyNode = (k) => (k.startsWith("√") ? A.root(/^\d+$/.test(k.slice(1)) ? A.num(R.rat(BigInt(k.slice(1)))) : A.vr(k.slice(1))) : A.vr(k));
function monoNodeS(m) {
  // Letters first, then surds: 3x√2, which cannot be read as √(2x).
  const keys = [...m.pows.keys()].sort((a, b) => (a.startsWith("√") - b.startsWith("√")) || (a < b ? -1 : 1));
  const nodes = keys.map((k) => {
    const p = m.pows.get(k);
    return p === 1 ? keyNode(k) : A.pow(keyNode(k), A.num(R.rat(BigInt(p))));
  });
  return A.termFrom(m.c, nodes);
}

/* ── Taking out a common factor ─────────────────────────────────────────────
   The other way round from opening a bracket: 6x² + 9x is 3x(2x + 3). Tap the
   x and the x comes out of every term that has one; tap the 6 and the number
   the coefficients share (3) comes out; either way the whole highest common
   factor is offered too. Pick some terms and only those are factorised —
   which is how grouping is done: ax + ay + bx + by, two at a time. Terms are
   read as monomials (a number times letters to whole powers); anything else
   is left out of the bracket, never guessed at. */

function hcfOf(monos) {
  let g = null;
  for (const m of monos) {
    if (!R.isInt(m.c)) { g = 1n; break; }
    const v = m.c.n < 0n ? -m.c.n : m.c.n;
    g = g === null ? v : gcdBig(g, v);
  }
  const pows = new Map();
  for (const [name, p] of monos[0].pows) {
    const least = Math.min(...monos.map((m) => m.pows.get(name) || 0));
    if (least > 0) pows.set(name, least);
  }
  return { c: R.rat(g || 1n), pows };
}

/** Take the monomial F out of the terms at `idxs` of a container. */
export function factorTerms(eq, loc, idxs, F) {
  if (idxs.length < 2) return { error: "A common factor needs two terms or more." };
  idxs = [...idxs].sort((a, b) => a - b);          // the bracket keeps the order the terms were written in, however they were picked
  if (isMonoOne(F)) return { error: "Those terms have nothing in common to take out." };
  const inner = [];
  for (const i of idxs) {
    const m = monoS(loc.terms[i]);
    const q = m && divMono(m, F);
    if (!q) return { error: "That does not go into every one of those terms." };
    inner.push(monoNodeS(q));
  }
  const bracket = { ...A.sum(inner), paren: true };
  const outside = monoNodeS(F);
  const product = outside.kind === "prod" ? A.prod([...outside.kids, bracket]) : A.prod([outside, bracket]);
  const first = Math.min(...idxs);
  const nextTerms = loc.terms
    .map((t, i) => (i === first ? product : t))
    .filter((_, i) => i === first || !idxs.includes(i));
  return {
    eq: setContainer(eq, loc, nextTerms), from: new Map(), mark: plain(product),
    note: `Take out ${plain(outside)}: ${plain(product)}`,
  };
}

/** What tapping this letter or number can take out of its side. */
function factorOffers(eq, leaf) {
  // The 2 of √2, or the √ itself, speaks for the whole surd.
  const par = A.parentOf(eq, leaf.id);
  const surd = leaf.kind === "root" ? leaf : par?.kind === "root" ? par : null;
  const T = termChain(eq, leaf.id)[0];
  const loc = T && locate(eq, T.id);
  if (!loc || loc.terms.length < 2) return [];
  const monos = loc.terms.map(monoS);
  const out = [];
  const offer = (idxs, F, hint) => {
    const r = factorTerms(eq, loc, idxs, F);
    if (!r.error) out.push({ key: "factor", label: r.note.split(":")[0], hint, mark: r.mark, run: () => r });
  };
  let idxs;
  if (surd) {
    // √2 in two terms or more: √2x + √2y is √2(x + y).
    const key = surd.k.kind === "num" && R.isInt(surd.k.v) ? `√${R.toText(surd.k.v)}` : surd.k.kind === "var" ? `√${surd.k.name}` : null;
    if (!key) return [];
    idxs = monos.map((m, i) => (m && m.pows.has(key) ? i : -1)).filter((i) => i >= 0);
    if (idxs.length < 2 || !idxs.includes(loc.index)) return [];
    const least = Math.min(...idxs.map((i) => monos[i].pows.get(key)));
    offer(idxs, { c: R.ONE, pows: new Map([[key, least]]) }, "a common surd");
  } else if (leaf.kind === "var") {
    idxs = monos.map((m, i) => (m && m.pows.has(leaf.name) ? i : -1)).filter((i) => i >= 0);
    if (idxs.length < 2 || !idxs.includes(loc.index)) return [];
    const least = Math.min(...idxs.map((i) => monos[i].pows.get(leaf.name)));
    offer(idxs, { c: R.ONE, pows: new Map([[leaf.name, least]]) }, "a common factor");
  } else if (leaf.kind === "num" && R.isInt(leaf.v) && !R.isZero(leaf.v)) {
    idxs = monos.map((m, i) => (m && R.isInt(m.c) && !R.isZero(m.c) ? i : -1)).filter((i) => i >= 0);
    if (idxs.length < 2 || !idxs.includes(loc.index)) return [];
    const k = leaf.v.n < 0n ? -leaf.v.n : leaf.v.n;
    const g = idxs.reduce((acc, i) => gcdBig(acc, monos[i].c.n < 0n ? -monos[i].c.n : monos[i].c.n), k);
    if (g > 1n) offer(idxs, { c: R.rat(g), pows: new Map() }, "a common factor");
  } else return [];
  // And the whole highest common factor of the same terms, when it is more.
  const H = hcfOf(idxs.map((i) => monos[i]));
  offer(idxs, H, "the highest common factor");
  return out;
}

/** A whole bracket shared by two terms or more — a(x + y) + b(x + y) — is a
    common factor too: (x + y)(a + b), the last step of grouping. */
export function factorBracket(eq, sumId, onlyTerms = null) {
  const S = A.findById(eq, sumId);
  const T = S && termChain(eq, sumId).find((t) => locate(eq, t.id));
  const loc = T && locate(eq, T.id);
  if (!S || !loc) return { error: "There is no bracket there." };
  const key = A.shapeKey(unbracket(S));
  const rest = [];
  const idxs = [];
  loc.terms.forEach((t, i) => {
    if (onlyTerms && !onlyTerms.has(t.id)) return;           // just the terms whose brackets were picked
    const flipped = t.kind === "neg" && !t.paren;
    const body = flipped ? t.k : t;
    const kids = body.kind === "prod" ? body.kids : [body];
    const at = kids.findIndex((k) => k.kind === "sum" && A.shapeKey(unbracket(k)) === key);
    if (at < 0) return;
    const others = kids.filter((_, j) => j !== at).map(freshCopy);
    let left = others.length === 0 ? A.num(R.ONE) : others.length === 1 ? others[0] : A.prod(others);
    if (flipped) left = A.neg(left);
    idxs.push(i);
    rest.push(left);
  });
  if (idxs.length < 2) return { error: "Only one term has that bracket." };
  const product = A.prod([{ ...A.sum(rest), paren: true }, { ...freshCopy(unbracket(S)), paren: true }]);
  const first = Math.min(...idxs);
  const nextTerms = loc.terms.map((t, i) => (i === first ? product : t)).filter((_, i) => i === first || !idxs.includes(i));
  return { eq: setContainer(eq, loc, nextTerms), from: new Map(), mark: plain(product), note: `Take out ${plain({ ...S, paren: true })}: ${plain(product)}` };
}

/* ── Quadratics ─────────────────────────────────────────────────────────────
   ax² + bx + c read off a list of terms — the x² term, the x term (or none:
   x² − 9), the number — with whole-number coefficients. The factoring method
   is offered a step at a time, the way it is taught: find two numbers that
   multiply to ac and add to b and SPLIT the middle term with them; the pairs
   then factorise by the moves that already exist (take out a common factor,
   then the common bracket). The whole answer in one step is offered beside
   it, for when the method is not the point. */
function readQuadratic(terms) {
  let a = null, b = null, c = null, name = null;
  const at = { a: -1, b: -1, c: -1 };
  for (let i = 0; i < terms.length; i++) {
    const m = monoS(terms[i]);
    if (!m || !R.isInt(m.c)) return null;
    if (m.pows.size === 0) { if (c) return null; c = m.c; at.c = i; continue; }
    if (m.pows.size !== 1) return null;
    const [v, p] = [...m.pows][0];
    if (name && v !== name) return null;
    name = v;
    if (p === 2 && !a) { a = m.c; at.a = i; } else if (p === 1 && !b) { b = m.c; at.b = i; } else return null;
  }
  // No number term (x² + 5x) is a common factor, not a quadratic to split.
  if (!a || !name || !c) return null;
  return { a: a.n, b: b ? b.n : 0n, c: c ? c.n : 0n, name, at };
}

/** Two whole numbers that multiply to `prod` and add to `sum`, or null. */
function pairFor(prod, sum) {
  const lim = prod < 0n ? -prod : prod;
  if (lim === 0n) return [0n, sum];
  for (let d = 1n; d * d <= lim; d++) {
    if (lim % d) continue;
    const e = lim / d;
    for (const [p, q] of [[d, prod / d], [-d, prod / -d], [e, prod / e], [-e, prod / -e]]) {
      if (p + q === sum) return [p, q];
    }
  }
  return null;
}

const term = (c, name, pow) => monoNodeS({ c: R.rat(c), pows: pow ? new Map([[name, pow]]) : new Map() });

/** Split bx into px + qx, with pq = ac and p + q = b. */
export function splitMiddle(eq, loc, idxs) {
  const terms = idxs.map((i) => loc.terms[i]);
  const Q = readQuadratic(terms);
  if (!Q) return { error: "Those are not the terms of a quadratic." };
  const pq = pairFor(Q.a * Q.c, Q.b);
  if (!pq) return { error: `No two whole numbers multiply to ${say(R.rat(Q.a * Q.c))} and add to ${say(R.rat(Q.b))}, so it does not factorise.` };
  const [p0, q0] = pq;
  // The pair that goes with ax² is the one sharing a factor with a.
  const [p, q] = gcdBig(p0 < 0n ? -p0 : p0, Q.a < 0n ? -Q.a : Q.a) >= gcdBig(q0 < 0n ? -q0 : q0, Q.a < 0n ? -Q.a : Q.a) ? [p0, q0] : [q0, p0];
  const pieces = [term(Q.a, Q.name, 2), ...(p ? [term(p, Q.name, 1)] : []), ...(q ? [term(q, Q.name, 1)] : []), ...(Q.c ? [term(Q.c, Q.name, 0)] : [])];
  const first = Math.min(...idxs);
  const nextTerms = [];
  loc.terms.forEach((t, i) => {
    if (i === first) nextTerms.push(...pieces);
    else if (!idxs.includes(i)) nextTerms.push(t);
  });
  const shown = A.sideFromTerms(pieces, loc.container);
  return {
    eq: setContainer(eq, loc, nextTerms), from: new Map(), mark: plain(shown),
    note: `Two numbers that multiply to ${say(R.rat(Q.a * Q.c))} and add to ${say(R.rat(Q.b))}: ${say(R.rat(p))} and ${say(R.rat(q))}. Split the middle: ${plain(shown)}`,
  };
}

/** The whole factorisation in one step: k(mx + n)(rx + s). */
export function factorQuadratic(eq, loc, idxs) {
  const Q = readQuadratic(idxs.map((i) => loc.terms[i]));
  if (!Q) return { error: "Those are not the terms of a quadratic." };
  const abs = (v) => (v < 0n ? -v : v);
  // A number common to all three comes out first: 2x² + 10x + 12 is 2(x² + 5x + 6).
  let k = gcdBig(gcdBig(abs(Q.a), abs(Q.b)), abs(Q.c)) || 1n;
  if (Q.a < 0n) k = -k;
  const a = Q.a / k, b = Q.b / k, c = Q.c / k;
  const pq = pairFor(a * c, b);
  if (!pq) return { error: "It does not factorise with whole numbers." };
  const [p, q] = pq;
  // ax² + px + qx + c = (g x + h)(m x + n), g = gcd(a, p).
  const g = gcdBig(abs(a), abs(p)) || abs(a);
  const m = a / g, n = p / g;
  const h = n === 0n ? c / m : q / m;
  if ((n === 0n ? c % m : q % m) !== 0n) return { error: "It does not factorise with whole numbers." };
  const bracket = (x1, x0) => (x0 ? { ...A.sum([term(x1, Q.name, 1), term(x0, Q.name, 0)]), paren: true } : term(x1, Q.name, 1));
  const left = bracket(g, h), right = bracket(m, n);
  // The bracket with the smaller number first, the way it is usually written.
  const pair = (h > n && g === m) ? [right, left] : [left, right];
  const ak = k < 0n ? -k : k;
  let product = A.prod([...(ak !== 1n ? [A.numberNode(R.rat(ak))] : []), ...pair]);
  if (k < 0n) product = A.neg(product);
  const first = Math.min(...idxs);
  const nextTerms = loc.terms.map((t, i) => (i === first ? product : t)).filter((_, i) => i === first || !idxs.includes(i));
  return { eq: setContainer(eq, loc, nextTerms), from: new Map(), mark: plain(product), note: `It factorises: ${plain(product)}` };
}

/** Both quadratic offers for some terms of one container. */
function quadraticOffers(eq, loc, idxs) {
  const out = [];
  const split = splitMiddle(eq, loc, idxs);
  if (!split.error) out.push({ key: "quadsplit", label: "Split the middle term", hint: "two numbers: product ac, sum b", mark: split.mark, run: () => split });
  const whole = factorQuadratic(eq, loc, idxs);
  if (!whole.error) out.push({ key: "quadfactor", label: "Factorise the quadratic", hint: "into two brackets", mark: whole.mark, run: () => whole });
  return out;
}

/* ── Po-Shen Loh ────────────────────────────────────────────────────────────
   x² + bx + c = 0: the two roots add to −b, so they sit an equal distance u
   either side of their average −b/2, and multiply to c — (b/2)² − u² = c — so
   u² = (b/2)² − c. Divided through by a first when there is one. */
export function poShenLoh(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  const zero = (n) => { const v = A.exactValue(n); return v && R.isZero(v); };
  const side = zero(eq.r) ? "l" : zero(eq.l) ? "r" : null;
  if (!side) return { error: "Get everything on one side and 0 on the other first." };
  const Q = readQuadratic(A.termsOf(eq[side]));
  if (!Q) return { error: "That side is not a quadratic." };
  const a = R.rat(Q.a), b = R.div(R.rat(Q.b), a), c = R.div(R.rat(Q.c), a);
  const mid = R.neg(R.div(b, R.rat(2n)));
  const u2 = R.sub(R.mul(mid, mid), c);
  if (R.isNegative(u2)) return { error: "u² comes out negative, so there are no real roots." };
  let u = null;
  if (R.isInt(u2) || true) {
    const sq = (v) => { const r = BigInt(Math.round(Math.sqrt(Number(v)))); return r * r === v ? r : null; };
    const un = sq(u2.n), ud = sq(u2.d);
    if (un !== null && ud !== null) u = R.rat(un, ud);
  }
  const uNode = u ? A.numberNode(u) : A.root(A.numberNode(u2));
  const right = R.isZero(mid) ? A.pm(uNode) : A.sum([A.numberNode(mid), A.pm(uNode)]);
  const next = A.eqn(A.vr(Q.name), right, eq.id);
  return {
    eq: next, from: new Map(), mark: plain(right),
    note: `Po-Shen Loh: the roots average ${say(mid)}, so they are ${say(mid)} ± u; their product ${say(c)} = (${say(mid)})² − u², so u² = ${say(u2)}`,
  };
}

/* ── Fractions, decimals and percentages ────────────────────────────────────
   The same number written three ways, each a tap from the others: 3/4, 0.75,
   75%. A fraction of whole numbers becomes a decimal only when it ends (1/4 is
   0.25; 1/3 never ends, and is not pretended to); a decimal is first written
   over its power of ten (0.75 is 75/100) for "Work it out" to bring down to
   3/4; a percentage is written over a hundred (75% is 75/100). */
const numberKind = (n) => n && (n.kind === "pct" || n.kind === "frac" || n.kind === "num" || (n.kind === "neg" && !n.paren && numberKind(n.k)));

export function toDecimal(eq, id) {
  const n = A.findById(eq, id);
  if (!numberKind(n)) return { error: "That is not a number to write as a decimal." };
  const v = A.exactValue(n);
  if (!v) return { error: "I cannot work that one out exactly." };
  if (n.kind === "num" && n.text && n.text.includes(".")) return { error: "That is a decimal already." };
  const next = A.decimalNode(v);
  if (!next) return { error: `${plain(n)} never ends as a decimal — it goes on and on (a recurring decimal).` };
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(n)} as a decimal is ${plain(next)}` };
}

export function toFraction(eq, id) {
  const n = A.findById(eq, id);
  if (!n) return { error: "I have lost track of that." };
  let next, why;
  if (n.kind === "pct") {
    next = A.frac(freshCopy(n.k), A.num(R.rat(100n)));
    why = `${plain(n)} is ${plain(n.k)} out of 100`;
  } else if (n.kind === "num" && n.text && n.text.includes(".")) {
    const places = n.text.split(".")[1].length;
    const digits = BigInt(n.text.replace(".", ""));
    next = A.frac(A.num(R.rat(digits)), A.num(R.rat(10n ** BigInt(places))));
    why = `${n.text} has ${places} place${places === 1 ? "" : "s"} after the point, so it is ${digits} over ${10n ** BigInt(places)}`;
  } else return { error: "Only a decimal or a percentage turns into a fraction this way." };
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${why}: ${plain(next)}` };
}

export function toPercent(eq, id) {
  const n = A.findById(eq, id);
  if (!numberKind(n) || n.kind === "pct") return { error: "That is not a number to write as a percentage." };
  const v = A.exactValue(n);
  if (!v) return { error: "I cannot work that one out exactly." };
  const times = R.mul(v, R.rat(100n));
  const k = A.decimalNode(times) || A.numberNode(times);
  const next = A.pct(k);
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(n)} times 100 is ${plain(k)}%` };
}

/** The three conversions on offer for a number node, as menu offers. */
function numberForms(eq, id) {
  const out = [];
  const one = (key, label, hint, trial) => { if (trial && !trial.error) out.push({ key, label, hint, mark: trial.mark, run: () => trial }); };
  const n = A.findById(eq, id);
  if (!numberKind(n)) return out;
  // 8/2 is a whole number: "work it out" says 4; "as a decimal" would too, wrongly named.
  if (n.kind === "frac") { const v = A.exactValue(n); if (v && R.isInt(v)) return out; }
  if (n.kind !== "num" || (n.text && n.text.includes("."))) one("tofraction", "Write it as a fraction", "over a power of ten", toFraction(eq, id));
  if (n.kind !== "num" || !n.text) one("todecimal", "Write it as a decimal", "divide it out", toDecimal(eq, id));
  if (n.kind === "frac" || (n.kind === "num" && n.text && n.text.includes("."))) one("topct", "Write it as a percentage", "times 100", toPercent(eq, id));
  return out;
}

/* ── Number bases ───────────────────────────────────────────────────────────
   1011₂ in base ten is each digit times its place value — 1·2³ + 0·2² +
   1·2¹ + 1·2⁰ — written out with every place showing, zeros too, for "work it
   out" to add up. A digit past 9 is written as its value: A is 10. */
export function expandBase(eq, id) {
  const n = A.findById(eq, id);
  if (!n || n.kind !== "base") return { error: "That is not a number in another base." };
  const digits = [...n.digits];
  // the base is a number, a letter, or a whole expression (bracketed when it has more than one piece)
  const baseNode = () => (n.v ? (n.v.kind === "var" ? A.vr(n.v.name) : { ...copy(n.v), paren: n.v.kind === "sum" || n.v.kind === "prod" }) : A.num(R.rat(BigInt(n.base))));
  const baseName = n.v ? plain({ ...n.v, paren: false }) : n.base;
  const places = digits.map((ch, i) => {
    const power = digits.length - 1 - i;
    // an unknown digit is its letter; a numeral digit is its number
    const digit = /[a-z]/.test(ch) ? A.vr(ch) : A.num(R.rat(BigInt(parseInt(ch, 36))));
    return A.prod([digit, A.pow(baseNode(), A.num(R.rat(BigInt(power))))]);
  });
  const next = places.length === 1 ? places[0] : { ...A.sum(places), paren: true };
  return {
    eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next),
    note: `Each digit times its place value in base ${baseName}: ${plain(next)}`,
  };
}

/** The same numeral nested, one digit at a time: 433_7 is (((4 × 7) + 3) × 7) + 3 — multiply by the base, add the next digit. */
export function expandNested(eq, id) {
  const n = A.findById(eq, id);
  if (!n || n.kind !== "base") return { error: "That is not a number in another base." };
  const digits = [...n.digits];
  if (digits.length < 2) return { error: "A single digit is just itself." };
  const baseNode = () => (n.v ? (n.v.kind === "var" ? A.vr(n.v.name) : { ...copy(n.v), paren: n.v.kind === "sum" || n.v.kind === "prod" }) : A.num(R.rat(BigInt(n.base))));
  const digitNode = (ch) => (/[a-z]/.test(ch) ? A.vr(ch) : A.num(R.rat(BigInt(parseInt(ch, 36)))));
  let acc = digitNode(digits[0]);
  for (let i = 1; i < digits.length; i++) {
    const step = { ...A.prod([acc, baseNode()]), paren: true };
    acc = { ...A.sum([step, digitNode(digits[i])]), paren: i < digits.length - 1 };
  }
  const baseName = n.v ? plain({ ...n.v, paren: false }) : n.base;
  return {
    eq: A.replace(eq, id, acc), from: flyFrom(eq, acc, id), mark: plain(acc),
    note: `Multiply by the base ${baseName} and add the next digit, each time: ${plain(acc)}`,
  };
}

/** The same number written in another base: 25_10 is 11001_2, 2A_16 is 42_10. */
export function toBase(eq, id, target) {
  const n = A.findById(eq, id);
  if (!n || n.kind !== "base") return { error: "That is not a number written with its base." };
  if (n.v || n.dv) return { error: "Write it out first: it still has a letter in it." };
  const v = A.baseValue(n.digits, n.base);
  if (v === null) return { error: `${n.digits} has a digit that base ${n.base} does not have.` };
  if (target === n.base) return { error: `That is in base ${target} already.` };
  const next = target === 10 ? A.num(R.rat(v)) : A.based(v.toString(target).toUpperCase(), target);
  return {
    eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next),
    note: target === 10 ? `${plain(n)} is ${v} in base ten`
      : `${plain(n)} is ${v} in base ten; divide by ${target} again and again and read the remainders upwards: ${plain(next)}`,
  };
}

export function toBaseTen(eq, id) {
  const n = A.findById(eq, id);
  if (!n || n.kind !== "base") return { error: "That is not a number in another base." };
  if (n.v || n.dv) return { error: "Write it out first: it still has a letter in it." };
  const v = A.baseValue(n.digits, n.base);
  if (v === null) return { error: `${n.digits} has a digit that base ${n.base} does not have.` };
  const next = A.num(R.rat(v));
  return { eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next), note: `${plain(n)} is ${v} in base ten` };
}

/* ── Mixed numbers ──────────────────────────────────────────────────────────
   2⅓ is 2 + ⅓: the whole number is 2 × 3 thirds, so 2⅓ is (2 × 3 + 1)/3 —
   written out with the multiplying showing, for "work it out" to finish. The
   other way: 7 ÷ 3 is 2 remainder 1, so 7/3 is 2⅓. */
export function mixedToImproper(eq, id) {
  const m = A.findById(eq, id);
  if (!m || m.kind !== "mixed") return { error: "That is not a mixed number." };
  const next = A.frac(A.sum([A.prod([freshCopy(m.w), freshCopy(m.f.b)]), freshCopy(m.f.a)]), freshCopy(m.f.b));
  return {
    eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next),
    note: `The whole number ${plain(m.w)} is ${plain(m.w)} × ${plain(m.f.b)} parts of ${plain(m.f.b)}, plus the ${plain(m.f.a)}: ${plain(next)}`,
  };
}

export function improperToMixed(eq, id) {
  const f = A.findById(eq, id);
  if (!f || f.kind !== "frac") return { error: "That is not a fraction." };
  if (A.parentOf(eq, id)?.kind === "mixed") return { error: "That is already part of a mixed number." };
  const a = A.exactValue(f.a), b = A.exactValue(f.b);
  if (!a || !b || !R.isInt(a) || !R.isInt(b) || b.n <= 1n) return { error: "Only a fraction of whole numbers turns into a mixed number." };
  const top = a.n < 0n ? -a.n : a.n;
  if (top < b.n) return { error: "That is a proper fraction already — less than one whole." };
  const q = top / b.n, r = top % b.n;
  if (r === 0n) return { error: `That is a whole number: ${q}.` };
  let next = A.mixed(A.num(R.rat(q)), A.frac(A.num(R.rat(r)), A.num(R.rat(b.n))));
  if (a.n < 0n) next = A.neg(next);
  return {
    eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next),
    note: `${top} ÷ ${b.n} = ${q} remainder ${r}, so ${plain(f)} is ${plain(next)}`,
  };
}

/* ── Cancelling across the bar ──────────────────────────────────────────────
   Pick an a on top and an a underneath and they go: (ab + a²)/(4a) is
   (b + a)/4. What goes is the most of that letter (or the biggest number) that
   is a factor of EVERY term on top and every term underneath — the only thing
   a fraction can be cancelled by. */
function fractionAround(eq, nodeId) {
  let child = A.findById(eq, nodeId);
  for (let p = A.parentOf(eq, nodeId); p; child = p, p = A.parentOf(eq, p.id)) {
    if (p.kind === "frac") return { frac: p, half: p.a === child ? "a" : "b" };
  }
  return null;
}

export function cancelAcross(eq, fracId, leaf) {
  const F = A.findById(eq, fracId);
  if (!F || F.kind !== "frac") return { error: "That is not a fraction." };
  const tops = A.termsOf(unbracket(F.a)), bottoms = A.termsOf(unbracket(F.b));
  const monos = [...tops, ...bottoms].map(mono);
  if (monos.some((m) => !m)) return { error: "I can only cancel across plain terms." };
  let factor;
  if (leaf.kind === "var") {
    const least = Math.min(...monos.map((m) => m.pows.get(leaf.name) || 0));
    if (least < 1) return { error: `${leaf.name} is not in every term on top and underneath.` };
    factor = { c: R.ONE, pows: new Map([[leaf.name, least]]) };
  } else if (leaf.kind === "num" && R.isInt(leaf.v)) {
    if (monos.some((m) => !R.isInt(m.c))) return { error: "Those are not whole numbers." };
    const g = monos.reduce((acc, m) => gcdBig(acc, m.c.n < 0n ? -m.c.n : m.c.n), 0n);
    if (g < 2n) return { error: "No number goes into every term on top and underneath." };
    factor = { c: R.rat(g), pows: new Map() };
  } else return { error: "Pick a letter or a number." };
  const cut = (list) => list.map((t) => monoNodeS(divMono(monoS(t), factor)));
  const top = cut(tops), bottom = cut(bottoms);
  const topNode = top.length === 1 ? top[0] : { ...A.sum(top), paren: false };
  const bottomNode = bottom.length === 1 ? bottom[0] : A.sum(bottom);
  const bv = A.exactValue(bottomNode);
  const next = bv && R.isOne(bv) ? topNode : A.frac(topNode, bottomNode);
  return {
    eq: A.replace(eq, fracId, next), from: flyFrom(eq, next, fracId), mark: plain(next),
    note: `Cancel ${plain(monoNodeS(factor))} top and bottom: ${plain(F)} is ${plain(next)}`,
  };
}

/** Cancel only the numbers picked: in (10000 × 50 × 8)/100, picking 50 and 100
    takes their common factor (50) out of those two and leaves 10000 and 8 alone. */
export function cancelPicked(eq, leaves) {
  let F = null;
  const picked = [];
  for (const leaf of leaves) {
    const at = fractionAround(eq, leaf.id);
    if (!at || leaf.kind !== "num" || !R.isInt(leaf.v) || leaf.v.n < 1n) return { error: "Pick whole numbers in a fraction." };
    const half = at.half === "a" ? at.frac.a : at.frac.b;
    const parent = A.parentOf(eq, leaf.id);
    const direct = half === leaf || (half.kind === "prod" && parent === half);
    if (!direct || (F && F.id !== at.frac.id)) return { error: "Pick whole numbers that are factors of the top or the bottom." };
    F = at.frac;
    picked.push({ leaf, half: at.half });
  }
  const side = (h) => picked.filter((p) => p.half === h);
  if (!side("a").length || !side("b").length) return { error: "Pick a number on top and one underneath." };
  const prodOf = (ps) => ps.reduce((m, p) => m * p.leaf.v.n, 1n);
  let g = gcdBig(prodOf(side("a")), prodOf(side("b")));
  if (g < 2n) return { error: "Those have no common factor." };
  const shrink = (h) => {
    const half = h === "a" ? F.a : F.b;
    let rest = g;
    const swap = new Map();
    for (const p of side(h)) {
      const d = gcdBig(p.leaf.v.n, rest);
      rest /= d;
      swap.set(p.leaf.id, p.leaf.v.n / d);
    }
    if (half.kind !== "prod") return A.num(R.rat(swap.get(half.id)));
    const kids = half.kids.flatMap((k) => (swap.has(k.id) ? (swap.get(k.id) === 1n ? [] : [A.num(R.rat(swap.get(k.id)))]) : [k]));
    return kids.length === 0 ? A.num(R.ONE) : kids.length === 1 ? kids[0] : { ...half, kids };
  };
  const top = shrink("a"), bottom = shrink("b");
  const bv = A.exactValue(bottom);
  const next = bv && R.isOne(bv) ? (top.kind === "prod" ? { ...top, paren: false } : top) : A.frac(top, bottom);
  return {
    eq: A.replace(eq, F.id, next), from: flyFrom(eq, next, F.id), mark: plain(next),
    note: `Cancel ${g} between the picked numbers: ${plain(F)} is ${plain(next)}`,
  };
}

/** Carry picked factors across the = together: P and T of I = PRT/100 divide both
    sides by PT at once (not by P and then by T); a picked bottom multiplies. */
export function factorsAcross(eq, leaves) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  let term = null, down = null;
  for (const leaf of leaves) {
    if (!leaf || (leaf.kind !== "var" && leaf.kind !== "num")) return { error: "Pick letters or numbers." };
    let under = false, n = leaf, ok = true;
    for (let p = A.parentOf(eq, n.id); p && ok; n = p, p = A.parentOf(eq, p.id)) {
      if (p.kind === "frac") { if (p.b === n) under = !under; }
      else if (p.kind !== "prod" && p.kind !== "neg") ok = false;
      if (locate(eq, p.id)?.topSide && locate(eq, p.id).term === p) { n = p; break; }
    }
    const top = ok && locate(eq, n.id);
    if (!top || !top.topSide || top.term !== n) return { error: "Pick factors of a whole term." };
    if ((term && term !== n) || (down !== null && down !== under)) return { error: "Pick factors of one term, all on top or all underneath." };
    term = n; down = under;
  }
  const piece = leaves.length === 1 ? freshCopy(leaves[0]) : A.prod(leaves.map((l) => freshCopy(l)));
  const r = applyToBoth(eq, down ? "×" : "÷", piece);
  return r.error ? r : { ...r, note: `${down ? "Multiply" : "Divide"} both sides by ${plain(piece)}` };
}

/** Multiply only the numbers picked: 10000 and 50 of 10000 × 50 × 8 become 500000. */
export function multiplyPicked(eq, leaves) {
  if (leaves.length < 2 || leaves.some((l) => !l || l.kind !== "num")) return { error: "Pick two or more numbers." };
  const prod = A.parentOf(eq, leaves[0].id);
  if (!prod || prod.kind !== "prod" || leaves.some((l) => A.parentOf(eq, l.id) !== prod)) return { error: "Pick numbers multiplied together." };
  const ids = new Set(leaves.map((l) => l.id));
  const total = prod.kids.filter((k) => ids.has(k.id)).reduce((m, k) => R.mul(m, k.v), R.ONE);
  let placed = false;
  const kids = prod.kids.flatMap((k) => {
    if (!ids.has(k.id)) return [k];
    if (placed) return [];
    placed = true;
    return [A.num(total)];
  });
  const next = kids.length === 1 ? kids[0] : { ...prod, kids };
  return {
    eq: A.replace(eq, prod.id, next), from: flyFrom(eq, next, prod.id), mark: plain(next),
    note: `Multiply ${leaves.map((l) => plain(l)).join(" × ")} to make ${plain(A.num(total))}: ${plain(next)}`,
  };
}

/** Several terms picked: their highest common factor, taken out of just those. */
export function factorPicked(eq, ids) {
  const locs = ids.map((id) => locate(eq, id));
  if (locs.some((l) => !l) || new Set(locs.map((l) => l.container.id)).size !== 1) {
    return { error: "Those are not all on the same side." };
  }
  const monos = locs.map((l) => monoS(l.term));
  if (monos.some((m) => !m)) return { error: "I can only take a factor out of plain terms." };
  return factorTerms(eq, locs[0], locs.map((l) => l.index), hcfOf(monos));
}

/* ── Adding fractions ───────────────────────────────────────────────────────
   Like: same bottom, add the tops. Unlike: over the lowest common bottom, each
   top multiplied by what its bottom was short of — −c/a + b²/(4a²) is
   (−4ac + b²)/(4a²). A whole term next to a fraction counts as over 1. When a
   bottom is not a monomial the common bottom is just the product. */

function asFraction(t) {
  if (t.kind === "frac") return { top: t.a, den: t.b };
  if ((t.kind === "neg" || t.kind === "pm") && !t.paren && t.k.kind === "frac") {
    return { top: t.kind === "neg" ? A.neg(t.k.a) : A.pm(t.k.a), den: t.k.b };
  }
  return { top: t, den: null };
}

function scaleTop(top, m) {
  if (!m || (m.mono && isMonoOne(m.mono))) return top;
  if (top.kind === "pm" && !top.paren) return A.pm(scaleTop(top.k, m));
  const read = m.mono && mono(top);
  if (read) return monoNode(mulMono(read, m.mono));
  // Written the way a person would: 1 × (x + 1) is just x + 1, and 2 × x is 2x.
  const factor = m.node || monoNode(m.mono);
  const v = A.exactValue(top);
  if (v && R.isOne(v)) return factor;
  if (v) return A.prod([top, factor]);
  return A.prod([factor, top]);
}

const packSum = (pieces) => {
  const flat = pieces.flatMap((p) => (p.kind === "sum" && !p.paren ? p.kids : [p]));
  return flat.length === 1 ? flat[0] : A.sum(flat);
};

export function addFractions(eq, aId, bId, { stepwise = true } = {}) {
  const la = locate(eq, aId), lb = locate(eq, bId);
  if (!la || !lb || la.container.id !== lb.container.id || la.index === lb.index) {
    return { error: "Those two are not on the same side." };
  }
  const [first, second] = la.index < lb.index ? [la, lb] : [lb, la];
  const fa = asFraction(first.term), fb = asFraction(second.term);
  if (!fa.den && !fb.den) return { error: "Neither of those is a fraction." };
  const da = fa.den || A.num(R.ONE), db = fb.den || A.num(R.ONE);

  let den, ma = null, mb = null, like = false;
  if (plain(unbracket(da)) === plain(unbracket(db))) { den = da; like = true; }
  else if (stepwise) {
    return commonBottoms(eq, first, second, fa, fb, da, db);
  } else {
    const xa = mono(da), xb = mono(db);
    if (xa && xb) {
      const L = lcmMono(xa, xb);
      den = monoNode(L);
      ma = { mono: divMono(L, xa) };
      mb = { mono: divMono(L, xb) };
    } else {
      // A single letter or number goes in front: x(x + 1), not (x + 1)x.
      den = xa && !xb ? A.prod([freshCopy(da), freshCopy(db)])
        : !xa && xb ? A.prod([freshCopy(db), freshCopy(da)])
        : A.prod([freshCopy(da), freshCopy(db)]);
      ma = { node: freshCopy(db) };
      mb = { node: freshCopy(da) };
    }
  }
  const result = A.frac(packSum([scaleTop(fa.top, ma), scaleTop(fb.top, mb)]), den);
  const nextTerms = first.terms.map((t, i) => (i === first.index ? result : t)).filter((_, i) => i !== second.index);
  return {
    eq: setContainer(eq, first, nextTerms), from: flyFrom(eq, result, first.term.id), mark: plain(result),
    note: like ? `Same bottom, so add the tops: ${plain(result)}` : `Over a common bottom, ${plain(den)}: ${plain(result)}`,
  };
}

/* Unlike bottoms are made alike FIRST, and the multiplying is left showing:
   −c/a beside b²/(4a²) becomes −(c·4a)/(a·4a), the next tap multiplies it out
   to −4ac/(4a²), and only then — bottoms the same — are the tops added. */
function commonBottoms(eq, first, second, fa, fb, da, db) {
  if (isPlainZero(first.term) || isPlainZero(second.term)) return { error: "Adding nothing needs no common bottom." };
  const xa = mono(da), xb = mono(db);
  let L, na, nb, shared = null;
  if (xa && xb) {
    L = lcmMono(xa, xb);
    const sameMono = (m, n) => R.same(m.c, n.c) && m.pows.size === n.pows.size && [...m.pows].every(([k, v]) => n.pows.get(k) === v);
    if (sameMono(xa, xb)) return { error: "The bottoms are the same once they are multiplied out — multiply them out first." };
    na = divMono(L, xa); nb = divMono(L, xb);
    na = isMonoOne(na) ? null : monoNode(na);
    nb = isMonoOne(nb) ? null : monoNode(nb);
  } else {
    // Not monomials: the common bottom is the two bottoms multiplied, written
    // in the SAME order under both, so the next tap sees them as the same.
    na = freshCopy(db); nb = freshCopy(da);
    shared = () => A.prod([freshCopy(da), freshCopy(db)]);
  }
  const grow = (term, f, d, m) => {
    if (!m) return term;
    const flipped = term.kind === "neg" && !term.paren;
    const top = flipped ? f.top.k : f.top;
    const times = (x) => {
      const v = A.exactValue(x);
      if (v && R.isOne(v)) return freshCopy(m);
      return A.prod([freshCopy(x), freshCopy(m)]);
    };
    const bottom = shared ? shared() : f.den ? A.prod([freshCopy(d), freshCopy(m)]) : freshCopy(m);
    const fr = A.frac(times(top), bottom);
    return flipped ? A.neg(fr) : fr;
  };
  const ga = grow(first.term, fa, da, na), gb = grow(second.term, fb, db, nb);
  const nextTerms = first.terms.map((t, i) => (i === first.index ? ga : i === second.index ? gb : t));
  const shown = [ga, gb].map((g) => plain(g)).join(" + ").replace(/\+ −/g, "− ");
  return {
    eq: setContainer(eq, first, nextTerms), from: new Map(), mark: shown,
    note: `Make the bottoms the same: ${shown}`,
  };
}

/** A term moved to another place on its side — the front, the end, one step. */
export function moveTerm(eq, id, to) {
  const loc = locate(eq, id);
  if (!loc) return { error: "That is not one of the terms." };
  const n = loc.terms.length;
  const at = to === "front" ? 0 : to === "end" ? n - 1 : to === "left" ? loc.index - 1 : loc.index + 1;
  if (at < 0 || at >= n || at === loc.index) return { error: "It is already there." };
  const terms = [...loc.terms];
  const [t] = terms.splice(loc.index, 1);
  terms.splice(at, 0, t);
  const next = A.sideFromTerms(terms, loc.container);
  return { eq: setContainer(eq, loc, terms), from: new Map(), mark: plain(next), note: `The same terms, in a different order: ${plain(next)}` };
}

/** The four ways a sign offers to move the term it introduces. */
function moveOffers(eq, termId) {
  /* A sign speaks for the two terms on either side of it: it offers to swap THOSE
     two — not four ways of moving its term about. (Picking several terms or signs
     is for swapping a few of them, and for the moves that need a few.) */
  const loc = locate(eq, termId);
  if (!loc) {
    // inside a bracket: (b − 5) is a sum that is not a whole side, and its two terms can still change places
    const sum = A.parentOf(eq, termId);
    const at = sum && sum.kind === "sum" ? sum.kids.findIndex((k) => k.id === termId) : -1;
    if (at < 1) return [];
    const kids = [...sum.kids];
    [kids[at - 1], kids[at]] = [kids[at], kids[at - 1]];
    const next = { ...sum, kids };
    const turned = { eq: A.replace(eq, sum.id, next), from: new Map(), mark: plain(next), note: "The same terms, the other way round" };
    return [{
      key: "reorder", label: `Swap ${plain(sum.kids[at - 1])} and ${plain(sum.kids[at])}`, hint: "the two terms either side of the sign", mark: turned.mark, run: () => turned,
      faces: [{ op: "", src: plain(sum.kids[at - 1]) }, { swap: true }, { op: "", src: plain(sum.kids[at]) }],
    }];
  }
  if (loc.index < 1) return [];
  const before = loc.terms[loc.index - 1], after = loc.term;
  const r = swapTerms(eq, before.id, after.id);
  if (r.error) return [];
  return [{
    key: "reorder", label: `Swap ${plain(before)} and ${plain(after)}`, hint: "the two terms either side of the sign", mark: r.mark, run: () => r,
    faces: [{ op: "", src: plain(before) }, { swap: true }, { op: "", src: plain(after) }],
  }];
}

/** Two neighbouring terms the other way round — b² − 4ac rather than −4ac + b². */
export function swapTerms(eq, aId, bId) {
  const la = locate(eq, aId), lb = locate(eq, bId);
  if (!la || !lb || la.container.id !== lb.container.id || Math.abs(la.index - lb.index) !== 1) {
    return { error: "Those two are not next to each other." };
  }
  const terms = [...la.terms];
  [terms[la.index], terms[lb.index]] = [terms[lb.index], terms[la.index]];
  const next = A.sideFromTerms(terms, la.container);
  return { eq: setContainer(eq, la, terms), from: new Map(), mark: plain(next), note: "The same terms, the other way round" };
}

/* ── Anything to both sides ─────────────────────────────────────────────────
   What the = is for: add, take away, multiply or divide BOTH sides by whatever
   the student types — a number, a letter, (b/(2a))². Multiplying or dividing
   by something with a letter in it says what it scaled by, so the verifier
   checks exactly that (and, as always, refuses a multiplier that is zero). */

export function applyToBoth(eq, op, node) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  if (A.isChain(eq)) {                                      // all three parts, the same thing each
    const value = A.exactValue(node);
    if (op === "×" || op === "÷") {
      if (!value) return { error: "I can only multiply or divide an inequality by a number: a letter might be negative, which turns the sign round" };
      const r = op === "×" ? timesBoth(eq, value) : divideBoth(eq, value);
      return r.error ? r : { ...r, mark: `${op}${mul(value)}`, dir: "both" };
    }
    const put = (side, n) => {
      let t = n === 0 ? node : freshCopy(node);
      if (op === "−") t = t.kind === "neg" && !t.paren ? t.k : A.neg(t);
      const there = A.termsOf(side);
      const extra = t.kind === "sum" && !t.paren ? t.kids : [t];
      return there.length === 1 && isPlainZero(there[0]) ? A.sideFromTerms(extra, side) : A.sideFromTerms([...there, ...extra], side);
    };
    const said = plain(node);
    return { eq: A.chain(put(eq.l, 0), put(eq.m, 1), put(eq.r, 2), eq.rel, eq.rel2, eq.id), from: new Map(), mark: `${op}${said}`, dir: "both",
             note: op === "+" ? `Add ${said} to all three parts` : `Take ${said} from all three parts` };
  }
  if (A.isInequality(eq) && (op === "×" || op === "÷") && !A.exactValue(node)) {
    return { error: "I can only multiply or divide an inequality by a number: a letter might be negative, which turns the sign round" };
  }
  const said = plain(node);
  const isZero = (side) => { const v = A.exactValue(side); return !!v && R.isZero(v); };
  const value = A.exactValue(node);
  const pieces = [node, freshCopy(node)];

  if (op === "+" || op === "−") {
    const put = (side, piece) => {
      let t = piece;
      if (op === "−") t = piece.kind === "neg" && !piece.paren ? piece.k : A.neg(piece);
      if (isZero(side)) return t;
      const extra = t.kind === "sum" && !t.paren ? t.kids : [t];
      return A.sideFromTerms([...A.termsOf(side), ...extra], side);
    };
    return {
      eq: A.eqn(put(eq.l, pieces[0]), put(eq.r, pieces[1]), eq.id), from: new Map(),
      mark: `${op}${said}`, dir: "both",
      note: op === "+" ? `Add ${said} to both sides` : `Take ${said} from both sides`,
    };
  }
  if (op === "×") {
    if (value) { const r = timesBoth(eq, value); return r.error ? r : { ...r, mark: `×${mul(value)}`, dir: "both" }; }
    const grow = (side, piece) => (isZero(side) ? side : A.prod([piece, ...(side.kind === "prod" && !side.paren ? side.kids : [side])]));
    // A matrix goes on the LEFT of each side, and is checked as that, not as a ratio.
    const byMatrix = hasMatrixNode(node);
    return {
      eq: A.eqn(grow(eq.l, pieces[0]), grow(eq.r, pieces[1]), eq.id), from: new Map(),
      ...(byMatrix ? { premulBy: freshCopy(node) } : { scaledBy: freshCopy(node) }), mark: `×${said}`, dir: "both", note: `Multiply both sides by ${said}`,
    };
  }
  if (op === "÷") {
    if (value) { const r = divideBoth(eq, value); return r.error ? r : { ...r, mark: `÷${mul(value)}`, dir: "both" }; }
    // Nothing divided by anything is still nothing — 0/a is written 0.
    const cut = (side, piece) => (isZero(side) ? side : A.frac(side, piece));
    return {
      eq: A.eqn(cut(eq.l, pieces[0]), cut(eq.r, pieces[1]), eq.id), from: new Map(),
      scaledBy: A.frac(A.num(R.ONE), freshCopy(node)), mark: `÷${said}`, dir: "both",
      note: `Divide both sides by ${said}`,
    };
  }
  return { error: "I do not know that operation." };
}

/** A² = B becomes A = ±√B. Two answers, written as one. */
export function rootBoth(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  const isSquare = (n) => n.kind === "pow" && R.same(A.exactValue(n.e) || R.ZERO, R.rat(2n));
  let next;
  if (isSquare(eq.l)) next = A.eqn(unbracket(eq.l.b), A.pm(A.root(eq.r)), eq.id);
  else if (isSquare(eq.r)) next = A.eqn(A.pm(A.root(eq.l)), unbracket(eq.r.b), eq.id);
  else return { error: "There is no square standing alone on a side to take the root of." };
  return { eq: next, from: new Map(), mark: "√", note: "Square root of both sides — a square root can be either sign, so ±" };
}

/* ── Completing the square ──────────────────────────────────────────────────
   x² + Px is (x + P/2)² − (P/2)². When the side already holds exactly that
   (P/2)² — the student added it to both sides — it is a perfect square and
   folds to (x + P/2)² outright. P can have letters in it: (b/a)x gives
   (x + b/(2a))². Whether the constant really IS (P/2)² is checked by value,
   never by how it happens to be written. */

/** The coefficient of a single factor of the letter `name` in a term, or null. */
function splitOff(t, name) {
  if (t.kind === "neg" && !t.paren) { const c = splitOff(t.k, name); return c && A.neg(c); }
  if (t.kind === "var" && t.name === name) return A.num(R.ONE);
  if (t.kind === "prod") {
    const hits = t.kids.filter((k) => k.kind === "var" && k.name === name);
    const rest = t.kids.filter((k) => !(k.kind === "var" && k.name === name));
    if (hits.length !== 1 || rest.some((k) => A.varsIn(k).includes(name))) return null;
    return packFactors(rest);
  }
  if (t.kind === "frac" && !A.varsIn(t.b).includes(name)) {
    const c = splitOff(t.a, name);
    return c && A.frac(c, t.b);
  }
  return null;
}

/** P/2, written the way a person would: b/a halves to b/(2a), 6 to 3. */
function half(P) {
  const v = A.exactValue(P);
  if (v) return A.numberNode(R.div(v, R.rat(2n)));
  if (P.kind === "neg" && !P.paren) return A.neg(half(P.k));
  if (P.kind === "frac") {
    const d = mono(P.b);
    return A.frac(P.a, d ? monoNode(mulMono(d, { c: R.rat(2n), pows: new Map() })) : A.prod([A.num(R.rat(2n)), P.b]));
  }
  return A.frac(P, A.num(R.rat(2n)));
}

const sameValue = (a, b) => preservesSolutions(A.expression(a), A.expression(b)).ok;

export function squareUp(eq, id) {
  const loc = locate(eq, id);
  if (!loc) return { error: "That is not one of the terms." };
  const isSq = (t) => t.kind === "pow" && !t.paren && t.b.kind === "var" && R.same(A.exactValue(t.e) || R.ZERO, R.rat(2n));
  const sqIndex = loc.terms.findIndex(isSq);
  if (sqIndex < 0) return { error: "There is no x² on that side to build a square from." };
  const sq = loc.terms[sqIndex];
  const name = sq.b.name;
  let linIndex = -1, P = null;
  loc.terms.forEach((t, i) => {
    if (i === sqIndex || P) return;
    const c = splitOff(t, name);
    if (c && !A.varsIn(c).includes(name)) { P = c; linIndex = i; }
  });
  if (!P) return { error: `There is no term in ${name} alone to pair with ${name}².` };
  const S = half(P);
  const squared = (s) => A.pow(A.sum([A.vr(name), s]), A.num(R.rat(2n)));
  const rest = loc.terms.filter((_, i) => i !== sqIndex && i !== linIndex);

  let terms, how;
  if (rest.length === 1 && sameValue(rest[0], A.pow(freshCopy(S), A.num(R.rat(2n))))) {
    terms = [squared(S)];
    how = "It is a perfect square";
  } else {
    terms = [squared(S), A.neg(A.pow(freshCopy(S), A.num(R.rat(2n)))), ...rest];
    how = "Complete the square";
  }
  const result = A.sideFromTerms(terms, loc.container);
  return {
    eq: setContainer(eq, loc, terms), from: flyFrom(eq, result, sq.id), mark: plain(result),
    note: `${how}: ${plain(result)}`,
  };
}

/** √(a/b) is √a/√b. */
export function rootOfFraction(eq, id) {
  const node = A.findById(eq, id);
  if (!node || node.kind !== "root" || node.k.kind !== "frac") return { error: "That is not the root of a fraction." };
  const next = A.frac(A.root(node.k.a), A.root(node.k.b));
  return {
    eq: A.replace(eq, id, next), from: flyFrom(eq, next, id), mark: plain(next),
    note: `The root of a fraction is the root of the top over the root of the bottom: ${plain(next)}`,
  };
}

/* ── More than one at once ──────────────────────────────────────────────────
   Pick 3x AND 5, and they cross the equals sign together in one line of
   working; pick 2x, 3x and −x and they fold into one term. Each is just the
   one-term move done in turn, so the verifier checks the whole line exactly
   as it checks any other. */

const listOf = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function takeManyAcross(eq, ids) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  let next = eq;
  const whats = [];
  const faces = [];
  const sides = new Set();
  for (const id of ids) {
    const loc = locate(next, id);
    if (!loc || !loc.topSide) return { error: "Only whole terms on a side can be carried over." };
    const r = takeAcross(next, id);
    if (r.error) return r;
    const adding = loc.term.kind === "neg" && !loc.term.paren;
    const what = plain(adding ? loc.term.k : loc.term);
    whats.push(what);
    faces.push({ op: adding ? "+" : "−", src: what });
    sides.add(loc.topSide);
    next = r.eq;
  }
  return {
    eq: next, from: new Map(), faces,
    mark: faces.map((f) => `${f.op}${f.src}`).join(" "),
    dir: sides.size === 1 ? (sides.has("l") ? "r" : "l") : "both",
    note: `Carry ${listOf(whats)} across`,
  };
}

export function combineMany(eq, ids) {
  const locs = ids.map((id) => locate(eq, id));
  if (locs.some((l) => !l) || new Set(locs.map((l) => l.container.id)).size !== 1) {
    return { error: "Those are not all on the same side." };
  }
  const reads = locs.map((l) => A.readTerm(l.term));
  if (reads.some((r) => !r) || new Set(reads.map((r) => r.sig)).size !== 1) return { error: "Those are not all like terms." };
  const order = locs.map((l, i) => ({ l, r: reads[i] })).sort((a, b) => a.l.index - b.l.index);
  const first = order[0];
  const total = order.reduce((s, o) => R.add(s, o.r.c), R.ZERO);
  const combined = A.termFrom(total, first.r.vars.length ? A.varNodesOf(first.l.term) : []);
  const drop = new Set(order.slice(1).map((o) => o.l.index));
  const nextTerms = first.l.terms.map((t, i) => (i === first.l.index ? combined : t)).filter((_, i) => !drop.has(i));
  const from = new Map([[combined.id, order.map((o) => o.l.term.id).filter((x) => x !== combined.id)]]);
  return {
    eq: setContainer(eq, first.l, nextTerms), from, mark: plain(combined),
    note: `${listOf(order.map((o) => plain(o.l.term)))} make ${plain(combined)}`,
  };
}

/* ── Turn it round ──────────────────────────────────────────────────────────
   5 = x is a finished answer, but it is not how anyone writes one down. Both
   sides keep their ids, so they slide past each other rather than blink. */

export function swapSides(eq) {
  if (!A.isEquation(eq)) return { error: TWO_SIDED };
  if (A.isChain(eq)) return { eq: A.chain(eq.r, eq.m, eq.l, A.flipRel(eq.rel2), A.flipRel(eq.rel)), from: new Map(), note: "Turn it round" };
  const turned = A.isInequality(eq);                         // 5 < x read the other way is x > 5
  return { eq: A.eqn(eq.r, eq.l, turned ? undefined : eq.id, turned ? A.flipRel(eq.rel) : undefined), from: new Map(), note: "Turn it round" };
}

/* ── Drop a zero ────────────────────────────────────────────────────────────
   Adding nothing is still written down until someone says to stop writing it.
   Without this the leftovers of a cancelled term sit there forever, and the
   tool cheerfully offers to shuffle them across the equals sign. */

export function dropZero(eq, id) {
  const loc = locate(eq, id);
  if (!loc) return { error: "That is not one of the terms." };
  if (!isPlainZero(loc.term)) return { error: "That is not a zero." };
  if (loc.terms.length < 2) return { error: "That is the only thing on that side." };

  const rest = loc.terms.filter((_, i) => i !== loc.index);
  const eqNext = setContainer(eq, loc, rest);
  return { eq: eqNext, from: new Map(), note: "Adding nothing changes nothing" };
}

/* ── Work out a number ──────────────────────────────────────────────────────
   Collapses a variable-free subtree to its exact value. 8/2 becomes 4; 2·5
   becomes 10; 1/3 stays 1/3 forever. */

export function workOut(eq, id) {
  const node = A.findById(eq, id);
  if (!node) return { error: "I have lost track of that." };

  if (A.isNumeric(node)) {
    const value = A.exactValue(node);
    if (!value) return { error: "I cannot work that one out exactly." };

    const next = A.numberNode(value);
    if (plain(next) === plain(node)) return { error: "That is already as simple as it goes." };

    return {
      eq: A.replace(eq, id, next),
      from: new Map([[next.id, [node.id]]]),
      mark: plain(next),
      note: `${plain(node)} is ${plain(next)}`,
    };
  }

  /* A term with a letter in it can still have arithmetic buried in it that has
     not been done: (6 + 10)h is 16h, and until somebody does that sum there is
     no coefficient to divide by and the working stops. So collapse the BIGGEST
     letter-free parts inside the term — biggest first, because 2(3 + 4) is 14
     rather than a 3 + 4 that becomes 7 and waits another turn. */
  const targets = [];
  const scan = (n) => {
    if (n !== node && A.isNumeric(n) && A.kidsOf(n).length) { targets.push(n); return; }
    for (const k of A.kidsOf(n)) scan(k);
  };
  scan(node);

  const from = new Map();
  let next = eq;
  let did = 0;
  for (const t of targets) {
    const v = A.exactValue(t);
    if (!v) continue;
    const put = A.numberNode(v);
    if (plain(put) === plain(t)) continue;
    A.walk(put, (n) => from.set(n.id, [t.id]));
    next = A.replace(next, t.id, put);
    did++;
  }
  if (!did) return { error: "There is no sum in there waiting to be done." };

  const grown = A.findById(next, id);
  return { eq: next, from, mark: plain(grown), note: `${plain(node)} is ${plain(grown)}` };
}

/* ── Put the numbers in ─────────────────────────────────────────────────────
   Substitution: the step that turns a formula into arithmetic. Given u = 5 and
   a = 2 and t = 3, tapping the `at` of v = u + at writes 2·3 in its place.

   It is done a TERM at a time rather than all at once, because a term is what
   the student taps and because seeing 5 arrive where the u was is the whole
   picture — every number flies into the letter it replaced.

   This is the one move that does not preserve the equation in general, and it
   is not meant to: v = u + at and v = 5 + at are different equations for every
   u but the one we were given. The verifier is told which letters are pinned
   (see verify.js, `given`), so the check is still a real check — a substitution
   that put 6 where the 5 belonged would be caught exactly like a sign slip. */

/** The letters of a term that have been given a value, in writing order. */
function givenVarsIn(node, given, eq = node) {
  const bound = boundVarIds(eq);
  const out = [];
  A.walk(node, (n) => { if (n.kind === "var" && given && given[n.name] && !bound.has(n.id)) out.push(n); });
  return out;
}

/** E_1 − E_2 drops one equation's side into a sum; the terms join the sum. */
export function flattenSums(n) {
  const kids = (m) => {
    const o = { ...m };
    for (const k of ["l", "r", "k", "a", "b", "e", "lo", "hi", "to"]) if (m[k]) o[k] = flattenSums(m[k]);
    if (m.kids) o.kids = m.kids.map(flattenSums);
    if (o.kind === "sum") o.kids = o.kids.flatMap((c) => (c.kind === "sum" && !c.paren ? c.kids : [c]));
    return o;
  };
  return kids(n);
}

/** Every free `name` in the line replaced by an expression — y = 2x + 1 from
    another equation, put into this one. The result says what it assumed
    (`defs`), so the verifier checks it with y worked out from x. */
export function substituteExpr(eq, name, node) {
  const bound = boundVarIds(eq);
  const hits = [];
  A.walk(eq, (n) => { if (n.kind === "var" && n.name === name && !bound.has(n.id)) hits.push(n.id); });
  if (!hits.length) return { error: `There is no ${name} here to put that into.` };
  if (A.varsIn(node).includes(name)) return { error: `${name} cannot be put in terms of itself.` };
  let next = eq;
  const from = new Map();
  for (const id of hits) {
    const put = copy(unbracket(node));
    A.walk(put, (m) => from.set(m.id, [id]));
    next = A.replace(next, id, put);
  }
  // 3x + (2x + 1) is 3x + 2x + 1: the new terms join the side's own.
  return { eq: flattenSums(next), from, defs: { [name]: node }, note: `Put ${name} = ${plain(node)} in` };
}

/** Every free `name` in the line, given the value `v` — a double-click on a
    letter is a substitution everywhere that letter is written. */
export function substituteAll(eq, name, v) {
  const bound = boundVarIds(eq);
  const hits = [];
  A.walk(eq, (n) => { if (n.kind === "var" && n.name === name && !bound.has(n.id)) hits.push(n.id); });
  if (!hits.length) return { error: `There is no ${name} here to put a number into.` };
  let next = eq;
  const from = new Map();
  for (const id of hits) {
    const put = A.numberNode(v);
    from.set(put.id, [id]);
    next = A.replace(next, id, put);
  }
  return { eq: next, from, note: `Put ${name} = ${say(v)} in` };
}

/* The x of d/dx(x³) is not a value waiting to go in: it is the letter the
   slope is taken in, and putting 2 there would make d/dx(8), which is 0. So a
   letter inside anything still differentiating, integrating or taking a limit
   IN that letter is bound, and goes in only once the calculus is done. */
function boundVarIds(eq) {
  const ids = new Set();
  const visit = (n, bound) => {
    if (n.kind === "var" && bound.has(n.name)) ids.add(n.id);
    const inner = n.kind === "deriv" || n.kind === "int" || n.kind === "lim" ? new Set([...bound, n.x]) : bound;
    for (const k of A.kidsOf(n)) {
      // An integral's limits and a limit's target are outside its letter.
      const outside = (n.kind === "int" && (k === n.lo || k === n.hi)) || (n.kind === "lim" && k === n.to);
      visit(k, outside ? bound : inner);
    }
  };
  visit(eq, new Set());
  return ids;
}

/** `only`: the id of the one letter that was tapped; without it, every letter in the term. */
export function substitute(eq, id, given = {}, only = null) {
  const loc = locate(eq, id);
  if (!loc) return { error: "That is not one of the terms." };

  const vars = givenVarsIn(loc.term, given, eq).filter((v) => !only || v.id === only);
  if (!vars.length) return { error: "There is no letter here that has been given a value." };

  const from = new Map();
  let next = eq;
  let grown = null;

  for (const v of vars) {
    const put = A.numberNode(given[v.name]);
    /* A negative number going in after a minus, into a product, under a power
       or after a + is written in brackets, the way it is on paper: −(−5), not
       − −5; 2(−3); (−5)². The arithmetic is the student's next move. */
    if (put.kind === "neg") {
      const up = A.parentOf(next, v.id);
      if (up && (up.kind === "neg" || up.kind === "prod" || up.kind === "pow" || (up.kind === "sum" && up.kids[0]?.id !== v.id))) put.paren = true;
    }
    // A negative value arrives as a minus over a number, so every piece of the
    // new writing has to know which letter it came out of or half of it fades
    // in from nowhere instead of flying.
    A.walk(put, (n) => from.set(n.id, [v.id]));
    if (v.id === id) grown = put;
    next = A.replace(next, v.id, put);
  }

  grown = grown || A.findById(next, id);
  const said = [...new Set(vars.map((v) => `${v.name} = ${say(given[v.name])}`))];
  return {
    eq: next,
    from,
    mark: plain(grown),
    note: said.length === 1 ? `Put ${said[0]} in` : `Put ${said.slice(0, -1).join(", ")} and ${said[said.length - 1]} in`,
  };
}

/** Rationals as plain numbers, which is all the verifier's sampler can use. */
export const asNumbers = (given) =>
  Object.fromEntries(Object.entries(given || {}).map(([k, v]) => [k, R.toNumber(v)]));

/** Is there still a number waiting to go into this line? */
export const hasSubstitutions = (eq, given) =>
  !!given && A.allTerms(eq).some((t) => givenVarsIn(t, given, eq).length > 0);

/* ── What can I do with this? ───────────────────────────────────────────────
   The moves available on a term. Everything offered here is legal by
   construction and then checked by the verifier before it is applied, so there
   is no path from a tap to a wrong line.

   Every offer carries a MARK: two or three characters for the button, because
   a button that has to be read is a button that slows the working down. Two
   kinds, and between them they cover everything:

     what is being DONE to both sides     +5   −3x   ÷3   ×4   ×(−1)
     what the term BECOMES                20   x     3x + 3   2·3

   The sentence is still there as `label`, for what the tool says out loud when
   the move lands and for the API. It is just not what you have to read to make
   a move.

   solve.js turns this list into the ONE move worth offering — see bestOffers.
*/

/* ── Where do you want it? ──────────────────────────────────────────
   Tap a term, then tap where it should end up. Two of the moves are ABOUT a
   destination and nothing else — carrying a term over the equals sign, and
   folding it into a like term — and for those two, saying where is saying which.

   It is a second way in, not a replacement for the chip: naming the move is
   still what the tool is for, and this is the same naming done by pointing.
   Nothing is loosened — the move it works out goes through the verifier like
   everything else, so pointing somewhere silly gets you a refusal, not a
   wrong line.

   ONLY TWO DESTINATIONS COUNT, and the restriction is the whole design:

     the equals sign      carry it across
     a LIKE term beside it   fold the two together

   Everything else is still just a tap that picks something up. That matters
   because a second tap already meant something — changing your mind — and a
   gesture that quietly eats it would make the tool feel possessed. Tapping the
   5 and then the 20 has to go on meaning "actually, the 20". The two cases
   above cannot mean that: the equals sign was never something you could pick
   up, and folding a term into its like neighbour is the same move the chip on
   either of them already offers.

   `toId` is another term's id, or "=" for the equals sign itself. */

export const EQUALS = "=";

/** What joining two like terms is called: two numbers are worked out, two
    letter terms are collected — "add it to 12" for 12 − 7 read wrongly. */
const joinLabel = (eq, a, b) => {
  if (!a || !b) return "Put them together";
  const order = A.allTerms(eq).map((t) => t.id);
  const [p, q] = order.indexOf(a.id) < order.indexOf(b.id) ? [a, b] : [b, a];
  return A.isNumeric(p) && A.isNumeric(q) ? `Work out ${plain(p)} and ${plain(q)} together` : `Collect ${plain(p)} and ${plain(q)}`;
};
export function offerTo(eq, fromId, toId) {
  const from = locate(eq, fromId);
  if (!from || fromId === toId) return null;

  const cross = () => {
    const trial = takeAcross(eq, fromId);
    if (trial.error) return null;
    const adding = from.term.kind === "neg" && !from.term.paren;
    const what = plain(adding ? from.term.k : from.term);
    return {
      key: "across",
      label: adding ? `Add ${what} to both sides` : `Take ${what} from both sides`,
      hint: "the balance rule",
      mark: adding ? `+${what}` : `−${what}`,
      run: () => trial,
    };
  };

  if (toId === EQUALS) return A.isEquation(eq) ? cross() : null;

  const to = locate(eq, toId);
  // A term in a different container is a term you might simply have meant to
  // pick up instead. Crossing is what the equals sign is for.
  if (!to || to.container.id !== from.container.id) return null;

  const trial = combine(eq, fromId, toId);
  if (trial.error) return null;
  return {
    key: "combine",
    label: joinLabel(eq, from.term, to.term),
    hint: "like terms",
    mark: trial.mark,
    run: () => trial,
  };
}

/* What only an EQUATION can do: roots, ± and the undoing of powers, logs and trig give more than
   one answer, or none, and a sign that turns round when a negative is involved. */
const NOT_FOR_INEQUALITIES = new Set(["root", "poshenloh", "branches", "angles", "degrees", "invert", "rootswap", "logswap"]);
const forRelation = (eq, list) => (A.isInequality(eq) ? list.filter((o) => !NOT_FOR_INEQUALITIES.has(o.key)) : list);

export function offers(eq, id, o) { return forRelation(eq, offersRaw(eq, id, o)); }
function offersRaw(eq, id, { given = null } = {}) {
  const loc = locate(eq, id);
  if (!loc) return [];
  const { terms, index, term } = loc;
  const out = [];

  const read = A.readTerm(term);
  const adding = term.kind === "neg" && !term.paren;
  // The balance-rule moves — across, divide, times, flip, swap — only mean
  // anything on a TRUE side of an equation: there is nothing on the other
  // side of a numerator to balance against. Everything else here (combine,
  // expand, drop a zero, cancel, work it out) is just as much at home inside
  // a fraction as it is at the top of the line, which is the whole of what
  // makes every part of a term targetable rather than only the outermost
  // layer of it.
  const twoSided = A.isEquation(eq) && !!loc.topSide;
  // Which way a move across the = goes, for the arrow drawn over its chip.
  const dir = loc.topSide === "r" ? "l" : "r";

  // Numbers waiting to go in come first: there is no sense reshaping a formula
  // that is one tap away from being arithmetic.
  if (given) {
    const trial = substitute(eq, id, given);
    if (!trial.error) {
      out.push({ key: "substitute", label: trial.note, hint: "substitution", mark: trial.mark, run: () => trial });
    }
  }

  // A written zero can be swept up, but there is no sense in walking it across
  // the equals sign — that is a move that changes the writing and nothing else.
  if (isPlainZero(term)) {
    if (terms.length > 1) {
      out.push({ key: "dropzero", label: "Rub out the 0", hint: "adding nothing", mark: "⌫", run: () => dropZero(eq, id) });
    }
    return out;
  }

  // Taking a whole matrix side across leaves 0 = B − X: no nearer, and not a step anyone writes.
  if (twoSided && !(terms.length === 1 && MM.holdsMatrix(term))) out.push({
    key: "across",
    label: adding ? `Add ${plain(term.k)} to both sides` : `Take ${plain(term)} from both sides`,
    hint: "the balance rule",
    // What gets written beside the line. Only the four moves that DO something
    // to both sides get one, because those are the four a person writing this
    // out by hand would annotate; the tidying steps speak for themselves and a
    // sentence beside every line only makes the card wide and the working hard
    // to read down.
    mark: adding ? `+${plain(term.k)}` : `−${plain(term)}`,
    dir,
    run: () => takeAcross(eq, id),
  });

  // The first like partner on this side, if there is one.
  if (read) {
    const partner = terms.find((t, i) => {
      if (i === index) return false;
      const r = A.readTerm(t);
      return r && r.sig === read.sig;
    });
    if (partner) {
      const trial = combine(eq, id, partner.id);
      if (!trial.error) {
        out.push({
          key: "combine",
          label: joinLabel(eq, A.findById(eq, id), partner),
          hint: "like terms",
          mark: trial.mark,
          run: () => trial,
        });
      }
    }
  }

  // Two matrices of one size on this side: add them, entry by entry.
  {
    const isM = (t) => t.kind === "mat" || (t.kind === "neg" && !t.paren && t.k.kind === "mat");
    if (isM(term)) {
      const other = terms.find((t, i) => i !== index && isM(t));
      if (other) {
        const trial = addMatrices(eq, id, other.id);
        if (!trial.error) out.push({ key: "matadd", label: `Add it to ${plain(other)}`, hint: "entry by entry", mark: trial.mark, run: () => trial });
      }
    }
  }

  /* A fraction with a letter in it that is the whole of its side: clear it by
     multiplying. This is the only way out of (3x + 5)/4 = 5 — the top is a sum,
     so there is nothing to cancel down and nothing else touches the bottom.

     A numeric fraction is deliberately left alone. x = 5/2 is a finished
     answer, and offering to multiply it away turns two lines of working into
     seven for nothing. */
  let clearsByTimes = false;
  if (twoSided && term.kind === "frac" && terms.length === 1 && !A.isNumeric(term)) {
    const den = A.exactValue(term.b);
    if (den && !R.isZero(den) && !R.isOne(den)) {
      clearsByTimes = true;
      out.push({
        key: "times",
        label: `Multiply both sides by ${say(den)}`,
        hint: "undo the dividing",
        mark: `×${mul(den)}`,
        dir,
        run: () => timesBoth(eq, den),
      });
    }
  }

  /* The unknown IS the bottom of the fraction — see timesByTerm. Same "whole of
     its side" gate as above, for the same reason. */
  if (twoSided && term.kind === "frac" && terms.length === 1 && term.b.kind === "var") {
    const trial = timesByTerm(eq, term.b);
    if (!trial.error) {
      clearsByTimes = true;
      out.push({
        key: "times",
        label: `Multiply both sides by ${term.b.name}`,
        hint: "get it out from under the bar",
        mark: `×${term.b.name}`,
        dir,
        run: () => trial,
      });
    }
  }

  /* The last step of a linear equation: one term left, with a number in front.
     Divide by the SIGNED coefficient, the way it is taught — dividing −4x by 4
     and then tidying the sign afterwards is two steps where one will do.

     Never offered as "divide both sides by 1/3", though: that is x/3 = 4 read
     inside out, nobody writes it, and the offer just above is the move
     everybody does write. */
  if (twoSided && read && terms.length === 1 && read.vars.length > 0 && !R.isOne(R.abs(read.c))
      && !(clearsByTimes && !R.isInt(read.c))) {
    out.push({
      key: "divide",
      label: `Divide both sides by ${say(read.c)}`,
      hint: "undo the multiplying",
      mark: `÷${mul(read.c)}`,
      dir,
      run: () => divideBoth(eq, read.c),
    });
  }

  // −x = −3 wants its signs changed, not a division by −1.
  if (twoSided && read && terms.length === 1 && read.vars.length > 0 && R.isNegative(read.c) && R.isOne(R.abs(read.c))) {
    out.push({ key: "flip", label: "Change every sign", hint: "times both sides by −1", mark: "×(−1)", run: () => flipSigns(eq) });
  }

  // The fraction that dividing both sides left behind.
  if (term.kind === "frac" && read && read.vars.length > 0) {
    const trial = cancel(eq, id);
    if (!trial.error) out.push({ key: "cancel", label: "Cancel it down", hint: "same number top and bottom", mark: trial.mark, run: () => trial });
  }

  // A bracket with a number in front of it — or brackets times brackets.
  {
    const trial = expand(eq, id);
    if (!trial.error) {
      out.push({ key: "expand", label: "Open the brackets", hint: "multiply it through", mark: trial.mark, run: () => trial });
    } else {
      const many = multiplyBrackets(eq, id);
      if (!many.error) out.push({ key: "expand", label: many.note.split(":")[0], hint: "multiply it out", mark: many.mark, run: () => many });
    }
  }

  // The letters have ended up on the right and the answer is written backwards.
  if (twoSided && A.isNumeric(eq.l) && !A.isNumeric(eq.r)) {
    out.push({ key: "swap", label: "Turn it round", hint: "same equation, read the other way", mark: "⇄", run: () => swapSides(eq) });
  }

  // A fraction beside another fraction on the same side: put them over one bottom.
  if (asFraction(term).den) {
    for (const other of terms) {
      if (other === term || !asFraction(other).den) continue;
      const trial = addFractions(eq, id, other.id);
      if (!trial.error) out.push({ key: "addfrac", label: `Add it to ${plain(other)}`, hint: "one bottom", mark: trial.mark, run: () => trial });
      break;
    }
  }

  // Under a lim, (6h + h²)/h is split so each piece can cancel its h.
  if (term.kind === "frac" && A.termsOf(term.a).length > 1 && ["lim", "deriv", "int"].includes(A.parentOf(eq, loc.container.id)?.kind)) {
    const trial = splitFraction(eq, id);
    if (!trial.error) out.push({ key: "split", label: "Split it over the bottom", hint: "one fraction for each piece on top", mark: trial.mark, run: () => trial });
  }

  // sin u alone on a side: undo it on both sides; C° = 30°: drop the degrees.
  if (twoSided && terms.length === 1 && term.kind === "fn") {
    const inv = invertTrig(eq);
    if (!inv.error) out.push({ key: "invert", label: inv.note, hint: "undo the trig function", mark: inv.mark, dir: "both", run: () => inv });
  }
  // x³ alone on a side: the cube root of both sides; ∛u alone: the cube of both sides.
  if (twoSided && terms.length === 1 && (term.kind === "pow" || term.kind === "nroot")) {
    const nr = nrootSwap(eq);
    if (!nr.error) out.push({ key: "rootswap", label: nr.note, hint: "undo the power or root", mark: nr.mark, dir: "both", run: () => nr });
  }
  // log_b u alone on a side, or b^x: write it the other way round (a log is a power).
  if (twoSided && terms.length === 1 && (term.kind === "logb" || term.kind === "pow")) {
    const lg = logSwap(eq);
    if (!lg.error) out.push({ key: "logswap", label: lg.note, hint: "a log is a power the other way round", mark: lg.mark, dir: "both", run: () => lg });
  }
  if (twoSided && terms.length === 1 && term.kind === "deg") {
    const d = dropDegrees(eq);
    if (!d.error) out.push({ key: "degrees", label: "Drop the degree signs", hint: "both sides in degrees", mark: d.mark, run: () => d });
  }

  // sin²u + cos²u on the same side is 1.
  {
    const pair = pythagoreanPair(terms);
    if (pair && pair.includes(index)) {
      const nextTerms = terms.map((t, i) => (i === pair[0] ? A.num(R.ONE) : t)).filter((_, i) => i !== pair[1]);
      const result = { eq: setContainer(eq, loc, nextTerms), from: new Map(), mark: "1", note: "sin² + cos² is 1" };
      out.push({ key: "pyth", label: result.note, hint: "Pythagoras", mark: "1", run: () => result });
    }
  }

  // x² with a term in x beside it: complete the square, or see it is one.
  if (term.kind === "pow" && term.b.kind === "var") {
    const trial = squareUp(eq, id);
    if (!trial.error) out.push({ key: "square", label: trial.note.split(":")[0], hint: "(x + p/2)²", mark: trial.mark, run: () => trial });
  }

  // The laws of indices and the surd rules, anywhere inside the term.
  {
    const marks = new Set(out.map((o) => o.mark));
    A.walk(term, (n) => {
      for (const o of nodeTidies(eq, n)) if (!marks.has(o.mark)) { marks.add(o.mark); out.push(o); }
    });
  }

  // A sum waiting to be done, whether it is the whole term or buried in it.
  {
    const trial = workOut(eq, id);
    if (!trial.error) {
      out.push({
        key: "workout",
        label: A.isNumeric(term) ? `Work out ${plain(term)}` : "Work out the numbers in it",
        hint: "arithmetic",
        mark: trial.mark,
        run: () => trial,
      });
    }
  }

  return out;
}

/* ── Every glyph is a handle ────────────────────────────────────────────────
   In 3x + 5 = 4 the student can put a finger on the 3, the x, the +, the 5,
   the = or the 4, and each one offers what it MEANS. A key is the layout's own
   atom key (nodeId#slot), so the thing tapped is exactly the thing drawn — a
   multi-digit number is one atom, never broken up.

     a number or a letter     transfers: the term it belongs to crosses the
                              equals sign; a coefficient crosses as a division;
                              a number under a bar crosses as a multiplication
     a + or − between terms   simplify or transfer what it links: fold the two
                              terms it joins, or carry the one it introduces
     a fraction bar           cancel it down, work it out, or clear it
     a dot or a bracket       work it out, or open it up
     the = itself             the both-sides moves: turn it round, change every
                              sign, divide or multiply the lone term through

   Nothing new is decided here: every offer is one the term-level engine
   already makes, or one of its own functions run on the exact node tapped,
   and every one still goes through the verifier before it is drawn. */

/** The glyphs that belong to a function or an operator of calculus. */
const CALC_SLOTS = new Set(["fn", "deg", "dtop", "dbot", "dbar", "int", "dx", "lim", "limto"]);

const keyParts = (key) => {
  const i = key.indexOf("#");
  return { nodeId: key.slice(0, i), slot: key.slice(i + 1) };
};

const nodeSize = (n) => { let c = 0; A.walk(n, () => { c += 1; }); return c; };

/** Every term, in any container, whose subtree holds `nodeId` — innermost first. */
function termChain(eq, nodeId) {
  const seen = new Set();
  const out = [];
  for (const c of A.containersOf(eq)) {
    for (const t of A.termsOf(c)) {
      if (seen.has(t.id) || !A.findById(t, nodeId)) continue;
      seen.add(t.id);
      out.push(t);
    }
  }
  return out.sort((a, b) => nodeSize(a) - nodeSize(b));
}

export const isEqualsKey = (key) => !!key && (keyParts(key).slot === "eq" || keyParts(key).slot === "eq2");

/** The term a glyph speaks for: its own innermost term, or — for a + between
    terms — the term that + introduces. The = speaks for no one term. */
export function atomTerm(eq, key) {
  if (!key) return null;
  const { nodeId, slot } = keyParts(key);
  if (slot === "eq" || slot === "eq2") return null;
  if (slot.startsWith("op")) {
    const kid = A.findById(eq, nodeId)?.kids?.[Number(slot.slice(2))];
    return kid ? termChain(eq, kid.id)[0] || null : null;
  }
  return termChain(eq, nodeId)[0] || null;
}

/** Is `leaf` one of the factors its term is written as — the 3 of 3x or −3x? */
function isFactorOf(term, leaf) {
  const body = term.kind === "neg" && !term.paren ? term.k : term;
  return body.kind === "prod" && body.kids.includes(leaf);
}

/** Is this node a whole side of the line on its own — the y of y = x³? */
const SIDES_HOLD = (eq, id) => A.isEquation(eq) && (eq.l.id === id || eq.r.id === id);

/* ── What a picked letter or number IS ───────────────────────────────────────
   Tap the x of 3x² and the page should offer what a LETTER can have done to it,
   not everything the whole term could. Tap the ² and it is a POWER's moves; tap
   the 3 and it is a COEFFICIENT's. Whole terms are for picking together: factoring,
   collecting, swapping and the rest are offered when several are picked. */
function glyphRole(eq, leaf) {
  const parent = A.parentOf(eq, leaf.id);
  if (parent?.kind === "pow") return parent.e.id === leaf.id ? "power" : "base";
  if (leaf.kind === "var") return "variable";
  if (leaf.kind === "num" && parent?.kind === "prod" && parent.kids.some((k) => k.id !== leaf.id && !A.isNumeric(k))) return "coefficient";
  return null;                      // a plain number: everything on offer stays on offer
}
const ROLE_KEYS = {
  variable: new Set(["substitute", "across", "divide", "times", "cancel", "split", "indices", "dropzero", "combine"]),
  coefficient: new Set(["substitute", "across", "divide", "times", "cancel", "split", "workout", "multiply", "dropzero", "combine"]),
  power: new Set(["substitute", "indices", "workout", "resolvepowers", "root", "expand", "surd", "rootswap", "logswap", "square", "diff", "integrate", "usub", "parts", "across"]),
  base: new Set(["substitute", "indices", "expand", "workout", "resolvepowers", "root", "square", "surd", "rootswap", "logswap", "across", "divide", "cancel", "split", "diff", "integrate", "usub", "parts"]),
};

export function atomOffers(eq, key, o) {
  // An augmented matrix has row moves and nothing else: it is equations, not a number.
  if (key && augOf(eq)) return rowOffers(eq, keyParts(key).nodeId);
  const raw = withMatrixAround(eq, key, forRelation(eq, atomOffersRaw(eq, key, o)));
  if (!key) return raw;
  /* A letter with a number waiting: the number goes into THAT letter. Everything
     under a root is one term, so filling the whole term in is the second choice. */
  const given = o?.given, { nodeId } = keyParts(key);
  const letter = given && A.findById(eq, nodeId);
  const term = letter?.kind === "var" && letter.name in given && atomTerm(eq, key);
  if (term) {
    const one = substitute(eq, term.id, given, nodeId), all = substitute(eq, term.id, given);
    if (!one.error) {
      const rest = raw.filter((r) => r.key !== "substitute");
      const put = { key: "substitute", label: one.note, hint: "this letter only", mark: `${letter.name} = ${say(given[letter.name])}`, lean: -40, run: () => one };
      return givenVarsIn(term, given, eq).length < 2 ? [put, ...rest]
        : [put, { key: "substitute", label: `${all.note}, everywhere in this term`, hint: "substitution", mark: all.mark, lean: -20, run: () => all }, ...rest];
    }
  }
  const whole = ["eq", "lb", "rb"].includes(keyParts(key).slot);
  const ways = [...matrixRoutes(eq), augmentOffer(eq)].filter(Boolean).map((r, i) => ({ ...r, lean: whole ? -9 + i : 8 }));
  return whole ? [...ways, ...raw] : [...raw, ...ways];
}
/** Any part of a matrix speaks for the matrix: tap a number in A⁻¹ and finding the
    inverse is on offer, not only from the brackets round it. Sums still to do in
    the entry itself come first. */
function withMatrixAround(eq, key, own) {
  const { nodeId, slot } = keyParts(key);
  if (slot.startsWith("eq")) return own;
  const around = [];
  let inside = false;
  for (let n = A.findById(eq, nodeId); n; n = A.parentOf(eq, n.id)) {
    if (n.kind === "mat") inside = true;
    if (inside || MM.holdsMatrix(n)) around.push(...forRelation(eq, matrixMoves(eq, n)));
    // the 12 beside an A⁻¹: what has to happen first is the matrix next to it
    if (inside && n.kind === "prod" && !around.length) for (const k of n.kids) around.push(...forRelation(eq, matrixMoves(eq, k)));
  }
  const more = around.filter((a) => !own.some((r) => r.key === a.key && r.label === a.label));
  if (!more.length) return own;
  return own.length ? [...own, ...more.map((r) => ({ ...r, lean: 3 }))] : more.map((r, i) => ({ ...r, lean: i - 30 }));
}
function atomOffersRaw(eq, key, { given = null } = {}) {
  if (!key) return [];
  const { nodeId, slot } = keyParts(key);
  const out = [];
  const marks = new Set();

  const add = (o) => {
    if (!o) return;
    const tag = o.mark || o.label;
    if (marks.has(tag)) return;      // two routes to the same line are one choice
    marks.add(tag);
    out.push(o);
  };
  const pool = (term) => (term ? offers(eq, term.id, { given }) : []);
  const pick = (list, ...keys) => { for (const k of keys) for (const o of list) if (o.key === k) add(o); };
  const direct = (k, label, hint, trial) =>
    trial && !trial.error ? { key: k, label, hint, mark: trial.mark, run: () => trial } : null;
  const workOffer = (id) => {
    const n = A.findById(eq, id);
    if (!n) return null;
    return direct("workout", A.isNumeric(n) ? `Work out ${plain(n)}` : "Work out the numbers in it", "arithmetic", workOut(eq, id));
  };
  // The fraction a term is (or the fraction under its minus).
  const fracOf = (T) => (T.kind === "frac" ? T : T.kind === "neg" && !T.paren && T.k.kind === "frac" ? T.k : null);
  // Anything written on top of a bar can be reached by splitting the fraction.
  const splitOffer = (fracTerm) =>
    direct("split", "Split it over the bottom", "one fraction for each piece on top", splitFraction(eq, fracTerm.id));
  // The laws of indices and the surd rules for every node from this glyph up to
  // its term — the exponent of x³ in x²·x³ reaches the product it sits in.
  const tidiesAbove = (id) => {
    const T = termChain(eq, id)[0];
    let n = A.findById(eq, id);
    while (n) {
      for (const o of nodeTidies(eq, n)) add(o);
      if (!T || n.id === T.id) break;
      n = A.parentOf(eq, n.id);
    }
  };

  if (slot === "eq" || slot === "eq2") {
    if (A.isEquation(eq)) {
      for (const o of zeroProductOffers(eq)) add(o);
      for (const o of signChartOffers(eq)) add(o);
      for (const o of expLogOffers(eq)) add(o);
      add({ key: "swap", label: "Turn it round", hint: "same equation, read the other way", mark: "⇄", run: () => swapSides(eq) });
      add({ key: "flip", label: "Change every sign", hint: "times both sides by −1", mark: "×(−1)", run: () => flipSigns(eq) });
      // AX = B: multiply both sides, on the left, by the inverse of A.
      const lead = eq.l.kind === "prod" ? eq.l.kids[0] : null;
      if (lead && lead.kind === "mat" && MM.isSquare(lead) && eq.l.kids.length > 1) {
        const trial = applyToBoth(eq, "×", A.pow(copy(lead), A.neg(A.num(R.ONE))));
        if (!trial.error) add({ key: "matinv", label: "Multiply both sides by the inverse of the matrix", hint: "A⁻¹ on the left of each side", mark: trial.mark, dir: "both", run: () => trial });
      }
      for (const side of ["l", "r"]) {
        const terms = A.termsOf(eq[side]);
        if (terms.length === 1) pick(pool(terms[0]), "divide", "times");
      }
      add(direct("root", "Square root of both sides (±)", "a square on one side", rootBoth(eq)));
      const psl = poShenLoh(eq);
      if (!psl.error) add({ key: "poshenloh", label: "Po-Shen Loh: the roots are −b/2 ± u", hint: "average and distance", mark: psl.mark, run: () => psl });
      const nr = nrootSwap(eq);
      if (!nr.error) add({ key: "rootswap", label: nr.note, hint: "undo the power or root", mark: nr.mark, dir: "both", run: () => nr });
      const lg = logSwap(eq);
      if (!lg.error) add({ key: "logswap", label: lg.note, hint: "a log is a power the other way round", mark: lg.mark, dir: "both", run: () => lg });
      const inv = invertTrig(eq);
      if (!inv.error) add({ key: "invert", label: inv.note, hint: "undo the trig function", mark: inv.mark, dir: "both", run: () => inv });
      add(direct("degrees", "Drop the degree signs", "both sides in degrees", dropDegrees(eq)));
      const split = splitPm(eq);
      if (!split.error) add({ key: "branches", label: "Split into the two answers", hint: "one card each", mark: "±", cards: split.cards });
      const turn = allAngles(eq);
      if (!turn.error) add({ key: "angles", label: turn.note, hint: "one card each", mark: turn.mark, cards: turn.cards });
      /* The four that need the student to say WHAT: they carry no run of their
         own — the page opens the keypad for them and builds the move from what
         is typed (see applyToBoth). */
      // Anything to both sides — +3, ×2, a power, or another equation added
      // or taken away — typed after the equation's own name (see workspace.js).
      out.push({ key: "both", op: "eq", needsInput: true, label: "Do something to both sides, or combine with another equation", hint: "type it after the name", mark: "both sides", icon: "balance" });
    }
  } else if (slot.startsWith("op")) {
    const sum = A.findById(eq, nodeId);
    const i = Number(slot.slice(2));
    const kid = sum?.kids?.[i];
    const prev = sum?.kids?.[i - 1];
    const isContainer = !!sum && A.containersOf(eq).some((c) => c.id === sum.id);
    if (isContainer && kid && prev) {
      add(direct("combine", `${plain(prev)} and ${plain(kid)} together`, "like terms", combine(eq, prev.id, kid.id)));
      add(direct("matadd", "Add the matrices", "entry by entry", addMatrices(eq, prev.id, kid.id)));
      if (asFraction(prev).den || asFraction(kid).den) {
        add(direct("addfrac", `${plain(prev)} and ${plain(kid)} over one bottom`, "add the fractions", addFractions(eq, prev.id, kid.id)));
      }
      {
        // Named for what it does here: a side that already IS a perfect square
        // says so, rather than offering to "complete" it.
        const sq = squareUp(eq, kid.id);
        if (!sq.error) add(direct("square", sq.note.split(":")[0], "(x + p/2)²", sq));
      }
    }
    pick(pool(atomTerm(eq, key)), "combine", "workout", "dropzero", "expand", "across", "pyth");
    // Where the term this sign introduces can go instead.
    if (kid) for (const o of moveOffers(eq, kid.id)) add(o);
    // A + on top of a bar: the fraction it sits in can be split at it.
    const parent = sum && A.parentOf(eq, sum.id);
    if (parent && parent.kind === "frac" && parent.a === sum) {
      const fracTerm = termChain(eq, parent.id)[0];
      if (fracTerm) add(splitOffer(fracTerm));
    }
  } else if (slot === "sign") {
    // The ± itself: two answers, one card each.
    if (A.findById(eq, nodeId)?.kind === "pm") {
      const split = splitPm(eq);
      if (!split.error) add({ key: "branches", label: "Split into the two answers", hint: "one card each", mark: "±", cards: split.cards });
    }
    pick(pool(atomTerm(eq, key)), "across", "flip", "expand", "combine", "addfrac", "workout");
    const owner = atomTerm(eq, key);
    const signed = A.findById(eq, nodeId);
    if (signed && !locate(eq, signed.id) && A.parentOf(eq, signed.id)?.kind === "sum") for (const o of moveOffers(eq, signed.id)) add(o);   // the − of a term inside a bracket
    else if (owner) for (const o of moveOffers(eq, owner.id)) add(o);
  } else if (CALC_SLOTS.has(slot)) {
    // The d/dx, the ∫, the lim, a sin: what that sign means comes first.
    tidiesAbove(nodeId);
    pick(pool(atomTerm(eq, key)), "invert", "degrees", "across", "combine", "pyth");
  } else if (slot === "bar") {
    const T = atomTerm(eq, key);
    {
      const f = A.findById(eq, nodeId);
      if (f?.kind === "frac" && A.isNumeric(f)) for (const o of numberForms(eq, nodeId)) add(o);
    }
    {
      const toMixed = improperToMixed(eq, nodeId);
      if (!toMixed.error) add(direct("tomixed", "Turn it into a mixed number", "divide, keep the remainder", toMixed));
      const host = A.parentOf(eq, nodeId);
      if (host?.kind === "mixed") add(direct("improper", "Turn it into an improper fraction", "whole × bottom + top", mixedToImproper(eq, host.id)));
    }
    add(direct("cancel", "Cancel it down", "same number top and bottom", cancel(eq, nodeId)));
    tidiesAbove(nodeId);
    add(workOffer(nodeId));
    if (T && fracOf(T)?.id === nodeId) add(splitOffer(T));
    if (T && T.id === nodeId) pick(pool(T), "times", "addfrac", "across");
    else if (T && fracOf(T)?.id === nodeId) pick(pool(T), "addfrac");
  } else if (slot === "lb" || slot === "rb") {
    // The brackets of a matrix speak for the whole of it.
    tidiesAbove(nodeId);
    pick(pool(atomTerm(eq, key)), "matadd", "combine", "across", "flip", "divide", "times");
  } else if (slot === "pct") {
    for (const o of [
      direct("tofraction", "Write it as a fraction", "out of 100", toFraction(eq, nodeId)),
      direct("todecimal", "Write it as a decimal", "divide by 100", toDecimal(eq, nodeId)),
    ]) add(o);
    tidiesAbove(nodeId);
    add(workOffer(nodeId));
  } else if (slot === "rad" || slot === "vinc") {
    // The √ itself, or the bar over what it roots.
    {
      const r = A.findById(eq, nodeId);
      if (r?.kind === "root") for (const o of factorOffers(eq, r)) add(o);
    }
    tidiesAbove(nodeId);
    add(workOffer(nodeId));
    pick(pool(atomTerm(eq, key)), "combine", "across");
  } else if (slot === "lbar" || slot === "rbar") {
    const bars = A.findById(eq, nodeId);
    for (const o of absOffers(eq, bars)) add(o);
    tidiesAbove(nodeId);
    add(workOffer(nodeId));
    pick(pool(atomTerm(eq, key)), "across");
  } else if (slot === "div") {
    tidiesAbove(nodeId);
    pick(pool(atomTerm(eq, key)), "across");
  } else if (slot.startsWith("dot") || slot === "log") {
    for (const o of zeroProductOffers(eq)) add(o);
    tidiesAbove(nodeId);
    add(workOffer(nodeId));
    pick(pool(atomTerm(eq, key)), "expand");
  } else if (slot === "lp" || slot === "rp") {
    for (const o of zeroProductOffers(eq)) add(o);
    // Brackets times brackets: the one tapped is multiplied into the other, and only that far.
    const dist = distributeBracket(eq, nodeId);
    if (!dist.error) add({ key: "expand", label: dist.note.split(":")[0], hint: "one bracket at a time", mark: dist.mark, run: () => dist });
    else pick(pool(atomTerm(eq, key)), "expand");
    const shared = factorBracket(eq, nodeId);
    if (!shared.error) add({ key: "factor", label: shared.note.split(":")[0], hint: "a common bracket", mark: shared.mark, run: () => shared });
    tidiesAbove(nodeId);
    add(workOffer(nodeId));
  } else {
    // A number or a letter. The ² of a square standing alone on a side says
    // "root both sides" before anything else.
    const above = A.parentOf(eq, nodeId);
    if (above?.kind === "pow" && above.e.id === nodeId) for (const o of calcMoves(eq, above)) add(o);
    const chain = termChain(eq, nodeId);
    const T = chain[0];
    const leaf = A.findById(eq, nodeId);
    const p = pool(T);
    pick(p, "substitute");
    if (leaf && leaf.kind === "num" && T && isFactorOf(T, leaf)) {
      pick(p, "divide");
      /* Move ONLY the coefficient: the 3 of 3x crosses as ÷3 even when other
         terms share the side — both sides are divided by it, and the line says
         so honestly as (3x + 5)/3 = 20/3, ready to be split and cancelled. */
      const at = locate(eq, T.id);
      if (A.isEquation(eq) && at?.topSide && !R.isZero(leaf.v) && !R.isOne(leaf.v)) {
        const d = divideBoth(eq, leaf.v);
        if (!d.error) {
          add({
            key: "divide", label: `Divide both sides by ${say(leaf.v)}`, hint: "move just the number in front",
            mark: `÷${mul(leaf.v)}`, dir: at.topSide === "r" ? "l" : "r", run: () => d,
          });
        }
      }
    }
    /* Move a LETTER: the a of at crosses as ÷a — the step that makes a letter
       the subject of a formula. Dividing by a letter assumes it is not zero,
       which is what every formula rearrangement assumes; the verifier checks
       the line is the old one divided by exactly that letter. */
    if (leaf && leaf.kind === "var" && T && (isFactorOf(T, leaf) || T === leaf || (T.kind === "neg" && T.k === leaf))) {
      const at = locate(eq, T.id);
      if (A.isEquation(eq) && at?.topSide) {
        const d = applyToBoth(eq, "÷", A.vr(leaf.name));
        if (!d.error) add({ key: "divide", label: `Divide both sides by ${leaf.name}`, hint: "move just the letter in front", mark: `÷${leaf.name}`, dir: at.topSide === "r" ? "l" : "r", run: () => d });
      }
    }
    if (leaf && (leaf.kind === "var" || leaf.kind === "num") && !out.some((o) => o.key === "divide" && o.mark === "÷" + (leaf.kind === "var" ? leaf.name : mul(leaf.v)))) {
      const fa = factorsAcross(eq, [leaf]);
      if (!fa.error && !R.isOne(A.exactValue(leaf) || R.ZERO)) add({ key: fa.mark.startsWith("×") ? "times" : "divide", label: fa.note, hint: "just the picked factor", mark: fa.mark, dir: "both", run: () => fa });
    }
    for (const F of chain) {
      if (F.kind === "frac" && A.findById(F.b, nodeId)) {
        pick(pool(F), "times");
        // Anything under the bar — a letter, 2a — multiplies the bottom through.
        const at = locate(eq, F.id);
        if (A.isEquation(eq) && at?.topSide && A.varsIn(F.b).length) {
          const m = applyToBoth(eq, "×", freshCopy(F.b));
          if (!m.error) add({ key: "times", label: `Multiply both sides by ${plain(F.b)}`, hint: "get it out from under the bar", mark: m.mark, dir: at.topSide === "r" ? "l" : "r", run: () => m });
        }
      }
      // Written on top of a bar: split the fraction so this piece is free.
      const f = fracOf(F);
      if (f && A.findById(f.a, nodeId)) add(splitOffer(F));
    }
    pick(p, "across", "combine", "square", "addfrac", "dropzero", "pyth");
    // A decimal written as a fraction or a percentage; a percentage as either.
    if (leaf?.kind === "num" && leaf.text && leaf.text.includes(".") && A.parentOf(eq, nodeId)?.kind !== "pct") {
      for (const o of numberForms(eq, nodeId)) add(o);
    }
    {
      const host = leaf && A.parentOf(eq, nodeId);
      if (host?.kind === "pct") for (const o of [
        direct("tofraction", "Write it as a fraction", "out of 100", toFraction(eq, host.id)),
        direct("todecimal", "Write it as a decimal", "divide by 100", toDecimal(eq, host.id)),
      ]) add(o);
    }
    // A number in another base: expand it in base ten, or just convert it.
    if (leaf?.kind === "base") {
      add(direct(leaf.v || leaf.dv ? "expandletter" : "expandbase", leaf.v ? `Write it out: each digit times a power of ${leaf.v.name}` : leaf.dv ? "Write it out: each digit times its place value" : "Expand it in base ten", "digit × place value", expandBase(eq, nodeId)));
      add(direct("expandnested", "Write it nested: multiply by the base, add the next digit", "((d₁ × b) + d₂) × b + d₃", expandNested(eq, nodeId)));
      add(direct("base10", "Write it in base ten", "the value", toBaseTen(eq, nodeId)));
      // ...or in another base: by repeated division, the remainders read upwards.
      for (const t of [2, 8, 16]) add(direct("tobase", `Write it in base ${t}`, "divide by the base, keep the remainders", toBase(eq, nodeId, t)));
    }
    // Any part of a mixed number: turn it into an improper fraction.
    {
      let m = A.parentOf(eq, nodeId);
      if (m?.kind === "frac") m = A.parentOf(eq, m.id);
      if (m?.kind === "mixed") add(direct("improper", "Turn it into an improper fraction", "whole × bottom + top", mixedToImproper(eq, m.id)));
    }
    // The same letter (or a shared number) on the other side of a bar: cancel it.
    if (leaf && (leaf.kind === "var" || leaf.kind === "num")) {
      const around = fractionAround(eq, nodeId);
      if (around) {
        const r = cancelAcross(eq, around.frac.id, leaf);
        if (!r.error) add({ key: "cancel", label: r.note.split(":")[0], hint: "same factor top and bottom", mark: r.mark, run: () => r });
      }
    }
    // A letter or a number shared by two terms or more: take it out.
    if (leaf && (leaf.kind === "var" || leaf.kind === "num")) for (const o of factorOffers(eq, leaf)) add(o);
    /* Inside a fraction, the innermost term is just the top (the c of c/a),
       which cannot cross the = on its own. The whole term it belongs to — c/a
       — can, so reach out to the first one standing on a side. */
    if (T && !locate(eq, T.id)?.topSide) {
      const whole = chain.find((F) => locate(eq, F.id)?.topSide);
      if (whole) pick(pool(whole), "across", "combine", "addfrac");
    }
    tidiesAbove(nodeId);
    // Arithmetic still waiting around it — an exponent, a bracketed sum.
    if (leaf && T) {
      let n = leaf;
      let numericAbove = null;
      while (n && n.id !== T.id) {
        const parent = A.parentOf(eq, n.id);
        if (!parent) break;
        if (A.isNumeric(parent) && A.kidsOf(parent).length) numericAbove = parent;
        n = parent;
      }
      if (numericAbove) add(workOffer(numericAbove.id));
    }
  }

  // A formula with a number still to go in has one move anywhere: putting it in.
  // Asking for the slope or the integral of the whole thing: from any glyph of
  // an expression, and from the = or the lone letter of y = … .
  if (eq.kind === "expr" || slot === "eq" || slot === "eq2" || A.findById(eq, nodeId)?.kind === "var" && SIDES_HOLD(eq, nodeId)) {
    for (const o of calculusCards(eq)) add(o);
  }
  // One letter, number, power or base picked: only what is normal for that.
  let shown = out;
  {
    const leaf = slot === "t" ? A.findById(eq, nodeId) : null;
    const role = leaf && (leaf.kind === "var" || leaf.kind === "num") ? glyphRole(eq, leaf) : null;
    if (role) {
      const oneTerm = eq.kind === "expr" && A.termsOf(eq.e).length === 1;     // a lone term: the slope and the integral of it are still its own
      shown = out.filter((o) => ROLE_KEYS[role].has(o.key) || (oneTerm && (o.key === "differentiate" || o.key === "integrateit")));
    }
  }
  return hasSubstitutions(eq, given) ? shown.filter((o) => o.key === "substitute") : shown;
}

/* ── Picked together: swap, and the calculus of a few terms ─────────────────── */

/** Exchange the places of the terms picked in one sum: 3x + 5 → 5 + 3x. Each term keeps its own sign. */
export function swapPicked(eq, ids) {
  const loc = locate(eq, ids[0]);
  if (!loc || loc.terms.length < 2) return { error: "There is only one term there." };
  const at = ids.map((id) => loc.terms.findIndex((t) => t.id === id));
  if (at.some((i) => i < 0) || new Set(at).size < 2) return { error: "Those are not terms of the same sum." };
  const order = [...at].sort((x, y) => x - y);
  const next = [...loc.terms];
  order.forEach((pos, k) => { next[pos] = loc.terms[order[order.length - 1 - k]]; });
  const shown = A.sideFromTerms(next, loc.container);
  return {
    eq: setContainer(eq, loc, next), from: new Map(), mark: `⇄ ${plain(shown)}`,
    faces: [{ op: "", src: plain(loc.terms[order[0]]) }, { swap: true }, { op: "", src: plain(loc.terms[order[order.length - 1]]) }],
    note: `${order.length === 2 ? "The two terms change places" : "The picked terms are turned round"}: ${plain(shown)}`,
  };
}

/** Bring the picked terms of one sum into order: like terms side by side, the
    highest powers first, plain numbers last — 3 + 2x + x² + 5x − 4 → x² + 2x + 5x + 3 − 4.
    They fill the places the picked terms held, so unpicked terms stay put. */
export function groupLike(eq, ids) {
  const loc = locate(eq, ids[0]);
  if (!loc || loc.terms.length < 3) return { error: "There are too few terms to arrange." };
  const at = [...new Set(ids.map((id) => loc.terms.findIndex((t) => t.id === id)))];
  if (at.length < 3 || at.some((i) => i < 0)) return { error: "Pick three or more terms of one sum." };
  const places = at.sort((x, y) => x - y);
  const picked = places.map((p, n) => {
    const r = A.readTerm(loc.terms[p]);
    return { term: loc.terms[p], n, sig: r ? r.sig : `?${n}`, deg: r ? r.vars.length : 0.5 };
  });
  const first = new Map();
  picked.forEach((p) => { if (!first.has(p.sig)) first.set(p.sig, p.n); });
  const order = [...picked].sort((a, b) => b.deg - a.deg || first.get(a.sig) - first.get(b.sig) || a.n - b.n);
  if (order.every((o, k) => o.n === k)) return { error: "Like terms are already side by side." };
  const next = [...loc.terms];
  places.forEach((p, k) => { next[p] = order[k].term; });
  const shown = A.sideFromTerms(next, loc.container);
  return { eq: setContainer(eq, loc, next), from: new Map(), mark: plain(shown), note: `Like terms side by side: ${plain(shown)}` };
}

/** Exchange picked factors of one product: 3·x → x·3. */
export function swapFactors(eq, nodeIds) {
  let prod = null;
  const picked = [];
  for (const id of nodeIds) {
    for (let n = A.findById(eq, id); n; n = A.parentOf(eq, n.id)) {
      const parent = A.parentOf(eq, n.id);
      if (parent?.kind === "prod") {
        if (prod && prod.id !== parent.id) return { error: "Those are not factors of the same product." };
        prod = parent;
        if (!picked.includes(n.id)) picked.push(n.id);
        break;
      }
    }
  }
  if (!prod || picked.length < 2) return { error: "Those are not factors of the same product." };
  const at = picked.map((id) => prod.kids.findIndex((k) => k.id === id)).sort((x, y) => x - y);
  const kids = [...prod.kids];
  at.forEach((pos, k) => { kids[pos] = prod.kids[at[at.length - 1 - k]]; });
  const next = { ...prod, kids };
  return {
    eq: A.replace(eq, prod.id, next), from: new Map(), mark: `⇄ ${plain(next)}`, note: `The factors change places: ${plain(next)}`,
    faces: [{ op: "", src: plain(prod.kids[at[0]]) }, { swap: true }, { op: "", src: plain(prod.kids[at[at.length - 1]]) }],
  };
}

/** The slope and the integral of just the terms picked, each on a card of its own. */
export function pickedCalculus(eq, terms) {
  const busy = (n) => { let yes = false; A.walk(n, (m) => { if (m.kind === "deriv" || m.kind === "int" || m.kind === "lim") yes = true; }); return yes; };
  if (terms.some(busy)) return [];
  const body = terms.length === 1 ? copy(unbracket(terms[0])) : A.sum(terms.map((t) => copy(t)));
  const said = plain(body);
  const out = [];
  for (const L of A.varsIn(body).filter((v) => v !== "C").slice(0, 3)) {
    out.push({
      key: "diffpicked", label: `Differentiate ${said} with respect to ${L}`, hint: "just the picked terms, on a new card", mark: `d/d${L}(?)`,
      cards: [{ eq: A.expression(A.deriv(copy(body), L)), title: `the slope of ${said}` }],
    });
    out.push({
      key: "intpicked", label: `Integrate ${said} with respect to ${L}`, hint: "just the picked terms, on a new card", mark: `∫(?)d${L}`,
      cards: [{ eq: A.expression(A.integ(copy(body), L)), title: `the integral of ${said}` }],
    });
  }
  return out;
}

/** What a SELECTION of glyphs means together: the terms they belong to cross
    the = as one move, or fold into one term when they are like. One glyph
    picked is just atomOffers. */
export function multiOffers(eq, keys, o) { return forRelation(eq, multiOffersRaw(eq, keys, o)); }
function multiOffersRaw(eq, keys, { given = null } = {}) {
  // Above and below the same bar: cancel what they share.
  if (keys.length >= 2) {
    const spots = keys.map((k) => ({ leaf: A.findById(eq, keyParts(k).nodeId), at: fractionAround(eq, keyParts(k).nodeId) }));
    const f = spots[0].at?.frac;
    if (f && spots.every((s) => s.at?.frac.id === f.id) && new Set(spots.map((s) => s.at.half)).size === 2) {
      // Numbers picked in a product: cancel just those, nothing else on the line.
      const only = cancelPicked(eq, spots.map((s) => s.leaf).filter(Boolean));
      if (!only.error) return [{ key: "cancel", label: only.note.split(":")[0], hint: "just the picked numbers", mark: only.mark, run: () => only }];
      // Whichever picked letter or number is shared by every term is the one that goes.
      for (const { leaf } of spots) {
        if (!leaf || (leaf.kind !== "var" && leaf.kind !== "num")) continue;
        const r = cancelAcross(eq, f.id, leaf);
        if (!r.error) return [{ key: "cancel", label: r.note.split(":")[0], hint: "same factor top and bottom", mark: r.mark, run: () => r }];
      }
    }
  }
  // Numbers picked in one product, and only those: multiply them together.
  if (keys.length >= 2) {
    const leaves = keys.map((k) => A.findById(eq, keyParts(k).nodeId));
    const m = multiplyPicked(eq, leaves);
    if (!m.error) return [{ key: "multiply", label: m.note.split(":")[0], hint: "just the picked numbers", mark: m.mark, run: () => m }];
  }
  // Factors of one term picked together: carry all of them across at once.
  if (keys.length >= 2) {
    const fa = factorsAcross(eq, keys.map((k) => A.findById(eq, keyParts(k).nodeId)));
    if (!fa.error) {
      const fw = swapFactors(eq, keys.map((k) => keyParts(k).nodeId));            // the same factors can also just change places
      return [{ key: fa.mark.startsWith("×") ? "times" : "divide", label: fa.note, hint: "the picked factors cross together", mark: fa.mark, dir: "both", run: () => fa },
        ...(fw.error ? [] : [{ key: "swapfactors", label: fw.note, hint: "the order of a product does not matter", mark: fw.mark, faces: fw.faces, run: () => fw }])];
    }
  }
  const terms = [];
  for (const k of keys) {
    const t = atomTerm(eq, k);
    if (t && !terms.some((x) => x.id === t.id)) terms.push(t);
  }
  // 3·x·5 with the 3 and the x picked: they are factors of ONE term, and change places
  if (terms.length === 1 && keys.length >= 2) {
    const fw = swapFactors(eq, keys.map((k) => keyParts(k).nodeId));
    if (!fw.error) return [{ key: "swapfactors", label: fw.note, hint: "the order of a product does not matter", mark: fw.mark, faces: fw.faces, run: () => fw }, ...atomOffers(eq, keys[keys.length - 1], { given })];
  }
  if (terms.length < 2) return atomOffers(eq, keys[keys.length - 1], { given });
  const ids = terms.map((t) => t.id);
  const out = [];
  // The surd and index rules for anything inside the picked terms.
  {
    const marks = new Set();
    for (const t of terms) A.walk(t, (n) => {
      for (const o of nodeTidies(eq, n)) if ((o.key === "surd" || o.key === "indices") && !marks.has(o.mark)) { marks.add(o.mark); out.push(o); }
    });
  }
  // The terms of a quadratic, picked: the factoring method — and, letters
  // and all, the perfect square (or completing it) when there is an x² in them.
  {
    /* A glyph picked inside a fraction (the b of bx/a) stands for the whole
       term on the side here: a quadratic is read off the side's own terms. */
    const sideIds = [...new Set(keys.map((k) => {
      const { nodeId } = keyParts(k);
      return (termChain(eq, nodeId).filter((t) => locate(eq, t.id)?.topSide).pop() || atomTerm(eq, k))?.id;
    }).filter(Boolean))];
    const locs = sideIds.map((id) => locate(eq, id));
    if (locs.length > 1 && locs.every(Boolean) && new Set(locs.map((l) => l.container.id)).size === 1) {
      const sqTerm = locs.find((l) => l.term.kind === "pow" && l.term.b.kind === "var");
      if (sqTerm) {
        const sq = squareUp(eq, sqTerm.term.id);
        if (!sq.error) out.push({ key: "square", label: sq.note.split(":")[0], hint: "(x + p/2)²", mark: sq.mark, run: () => sq });
      }
      out.push(...quadraticOffers(eq, locs[0], locs.map((l) => l.index)));
    }
  }
  // A bracket picked from each of several terms: if they are the same bracket, it comes out as a common factor.
  {
    const picked = keys.map((k) => {
      const { nodeId, slot } = keyParts(k);
      const n = (slot === "lp" || slot === "rp") ? A.findById(eq, nodeId) : null;
      return n && n.kind === "sum" ? n : null;
    });
    if (picked.length >= 2 && picked.every(Boolean)) {
      const shape = A.shapeKey(unbracket(picked[0]));
      if (picked.every((b) => A.shapeKey(unbracket(b)) === shape)) {
        const termIds = new Set(picked.map((b) => termChain(eq, b.id).find((t) => locate(eq, t.id))?.id).filter(Boolean));
        if (termIds.size >= 2) {
          const fb = factorBracket(eq, picked[0].id, termIds);
          if (!fb.error) out.push({ key: "factor", label: fb.note.split(":")[0], hint: "the same bracket in each term", mark: fb.mark, run: () => fb });
        }
      }
    }
  }
  // Several SIGNS picked (and nothing else): each one offers to swap the two terms either side of it.
  const signsOnly = keys.length >= 2 && keys.every((k) => /^(op|sign)/.test(keyParts(k).slot));
  if (signsOnly) {
    for (const k of keys) {
      const { nodeId, slot } = keyParts(k);
      const kid = slot === "sign" ? A.findById(eq, nodeId) : A.findById(eq, nodeId)?.kids?.[Number(slot.slice(2))];
      if (kid) for (const o of moveOffers(eq, kid.id)) out.push(o);
    }
  }
  // Terms picked together: change their places.
  if (!signsOnly) {
    const sw = swapPicked(eq, ids);
    if (!sw.error) out.push({ key: "swapterms", label: sw.note, hint: "the order of a sum does not matter", mark: sw.mark, faces: sw.faces, run: () => sw });
  }
  // Every sign (or every term) of a sum picked: set like terms side by side.
  {
    let all = ids;
    if (signsOnly) {                              // a sign also speaks for the term before it
      all = [...ids];
      for (const t of terms) {
        const loc = locate(eq, t.id);
        const prev = loc && loc.terms[loc.index - 1];
        if (prev && !all.includes(prev.id)) all.push(prev.id);
      }
    }
    const g = groupLike(eq, all);
    if (!g.error) out.push({ key: "grouplike", label: g.note.split(":")[0], hint: "like terms together, highest power first", mark: g.mark, run: () => g });
  }
  // Glyphs picked in different factors of one product: change those factors' places.
  {
    const fw = swapFactors(eq, keys.map((k) => keyParts(k).nodeId));
    if (!fw.error && !out.some((o) => o.key === "swapterms")) out.push({ key: "swapfactors", label: fw.note, hint: "the order of a product does not matter", mark: fw.mark, faces: fw.faces, run: () => fw });
  }
  // The slope or the integral of just these terms.
  for (const o of pickedCalculus(eq, terms)) out.push(o);
  // Like terms picked together are there to be collected: that comes first.
  const folded = combineMany(eq, ids);
  if (!folded.error) out.push({ key: "combine", label: folded.note, hint: "like terms", mark: folded.mark, run: () => folded });
  const fac = factorPicked(eq, ids);
  if (!fac.error) out.push({ key: "factor", label: fac.note.split(":")[0], hint: "the highest common factor", mark: fac.mark, run: () => fac });
  const many = takeManyAcross(eq, ids);
  if (!many.error) {
    out.push({ key: "across", label: many.note, hint: "the balance rule", mark: many.mark, faces: many.faces, dir: many.dir, run: () => many });
  }
  return hasSubstitutions(eq, given) ? [] : out;
}

/** The tidy-ups: moves that leave the same thing written more simply. A side
    with none of these left on any of its terms is as tidy as it goes. */
export const TIDY = new Set(["combine", "multiplyfrac", "workout", "cancel", "dropzero", "indices", "surd", "addfrac",
  "multiply", "trig", "pyth", "diff", "integrate", "limit", "base10",
  "matadd", "matmul", "invpair", "identity", "matscale", "matpow", "det", "transpose", "inverse", "factorial", "choose", "sigma", "mean", "sortlist", "expandletter", "resolvepowers", "cancelbracket", "logown", "tetexpand"]);

/** Every move on offer for a set of picked glyphs — what each one means, what
    its term can have done to it, and what they mean together — or, with
    nothing picked, everywhere on the line. The rule book searches this. */
export function everyOffer(eq, keys = [], o) { return forRelation(eq, everyOfferRaw(eq, keys, o)); }
function everyOfferRaw(eq, keys = [], { given = null } = {}) {
  const out = [];
  const seen = new Set();
  const add = (list) => {
    for (const o of list) {
      const tag = `${o.key}|${o.mark}|${o.label}`;
      if (!seen.has(tag)) { seen.add(tag); out.push(o); }
    }
  };
  if (keys.length) {
    if (keys.length > 1) add(multiOffers(eq, keys, { given }));
    for (const k of keys) {
      add(atomOffers(eq, k, { given }));
      const t = atomTerm(eq, k);
      if (t) add(offers(eq, t.id, { given }));
    }
    return out;
  }
  for (const t of A.allTerms(eq)) add(offers(eq, t.id, { given }));
  if (A.isEquation(eq)) add(atomOffers(eq, `${eq.id}#eq`, { given }));
  // Nothing picked: a side that is a quadratic, and Po-Shen Loh on the line.
  for (const c of A.containersOf(eq)) {
    const ts = A.termsOf(c);
    if (ts.length < 2) continue;
    const loc = locate(eq, ts[0].id);
    if (loc) add(quadraticOffers(eq, loc, ts.map((_, i) => i)));
  }
  if (A.isEquation(eq)) {
    const psl = poShenLoh(eq);
    if (!psl.error) add([{ key: "poshenloh", label: "Po-Shen Loh", hint: "average and distance", mark: psl.mark, run: () => psl }]);
  }
  // Nothing picked: the highest common factor of each whole side.
  for (const c of A.containersOf(eq)) {
    const ts = A.termsOf(c);
    if (ts.length < 2) continue;
    const r = factorPicked(eq, ts.map((t) => t.id));
    if (!r.error) add([{ key: "factor", label: r.note.split(":")[0], hint: "the highest common factor", mark: r.mark, run: () => r }]);
  }
  add(calculusCards(eq));
  return out;
}
