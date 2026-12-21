/* ═══════════════════════════════════════════════════════════════════════════
   ALGEBRA MOVES

   Tap a term and the line writes its next one. Three kinds of thing go on the
   canvas: an equation to solve, an expression to tidy up, and a formula with a
   set of values pinned to it — which is the first two with substitution in
   front of them.

   The student names the move rather than dragging one term onto another. That
   is the design decision the whole thing rests on: naming it removes the
   guesswork about what a drag meant, which is where a drag-driven tool spends
   most of its difficulty and produces most of its wrong answers. It is also
   what an exam asks a student to be able to say.

   Nothing reaches the canvas unchecked. Every move is applied to a copy and run
   past the numeric verifier first — see verify.js — so a rewrite that cannot be
   proved to keep the same solutions is refused out loud instead of drawn.
   ═══════════════════════════════════════════════════════════════════════════ */

import { parse, setRefs } from "./parse.js";
import * as R from "./rational.js";
import { valueAt, preservesSolutions } from "./verify.js";
import { copy as copyNode } from "./calculus.js";
import { plain, fontReady, timesSign, setTimesSign } from "./layout.js";
import { createCanvas } from "./canvas.js";
import { createCard } from "./card.js";
import { createMenu } from "./menu.js";
import { createKeypad } from "./keypad.js";
import { createFormulaPicker } from "./formula-picker.js";
import { solve, bestOffers, nextMove, setAutoFactor } from "./solve.js";
import { augOf, matrixRoutes, gridView } from "./row-moves.js";
import { createTablePanel } from "./table-panel.js";
import { openMatrixGrid } from "./rail-open.js";
import { offers as offersOn, atomOffers, applyToBoth, everyOffer, asNumbers, flattenSums, isEqualsKey, atomTerm } from "./ops.js";
import { createCombinePanel } from "./combine-panel.js";
import { createCoach } from "./coach.js";
import { flyInto, flyLabel, inkOf, assemble } from "./fly.js";
import { byId as formulaById } from "./formulas.js";
import { ruleFits } from "./rules.js";
import { noteFace, noteWriter, newNote, loadNotes, shrink } from "./notes.js";
import { createLive } from "./live.js";
import { createWires } from "./wires.js";
import { texToLinear, looksLikeTeX } from "./tex.js";
import { systemMatrix, linearForm } from "./system-matrix.js";
import { readValue } from "./formulas.js";
import * as A from "./ast.js";
import { shellHTML } from "./shell.js";
import { createCanvasShelf } from "/utils/components/canvas-shelf.js";
import { mountTooltips, setTip } from "/utils/components/tooltip.js";
import { heroPaint } from "/utils/components/nav-icons.js";
const SUBS = "₀₁₂₃₄₅₆₇₈₉";
/** E_12 → E₁₂: a card's name as it is read, not as it is typed. */
const pretty = (t) => String(t).replace(/\b([A-Za-z])_(\d+)\b/g, (_, l, d) => l + [...d].map((c) => SUBS[c]).join(""));

/* Where this workspace is mounted. Its own page hands over the whole frame
   under the nav; the workbooks' sidebar hands over a floating panel. Everything
   below looks things up inside it rather than in the document, so the two can
   stand side by side without either finding the other's buttons. */
let root = document;
let frameEl = null;

const $ = (sel) => root.querySelector(sel);


let canvas = null;
let menu = null;
let keypad = null;
let tablePanel = null;
let cards = [];
let active = null;
let combinePanel = null;
let coach = null;
/* The free demo (?demo=1 for a visitor without a plan — the guard says so on
   <html>): the walk-through, then this many problems of their own. */
const DEMO_PROBLEMS = 3;
let demoTyped = 0;
const isDemo = () => document.documentElement.hasAttribute("data-pp-demo-on");

/* ── Saying things ──────────────────────────────────────────────────────── */
let sayTimer = null;
function say(text, tone = "") {
  const el = $("#am-say");
  el.textContent = pretty(text || "");
  el.className = `am-say${tone ? ` is-${tone}` : ""}`;
  clearTimeout(sayTimer);
  if (text) sayTimer = setTimeout(() => { el.textContent = ""; el.className = "am-say"; }, 4200);
}

function countUp() {
  $("#am-count").textContent =
    cards.length === 0 ? "nothing on the canvas yet"
    : `${cards.length} ${cards.length === 1 ? "problem" : "problems"}`;
}

/* Letter -> the other card that finished there, x = 5, for "use what you
   solved over there" offers. Never the card doing the asking — and never
   assumed onto it either; this only ever builds a chip to tap, on purpose,
   because two different problems can share a letter name by coincidence. */
function solvedElsewhere(asking) {
  const pool = new Map();
  for (const other of cards) {
    if (other === asking) continue;
    const sv = other.solvedValue;
    if (sv && !pool.has(sv.name)) pool.set(sv.name, { ...sv, card: other });
  }
  return pool;
}

/* ── Which two moves lead ───────────────────────────────────────────────────
   A tap can have six legal moves; a child needs two sensible ones. The rest
   wait behind an arrow (menu.js). The two that lead:
     · the move the solver would make on this term (solve.js, bestOffers) —
       real progress on THIS line, never ÷x before −x;
     · the plain balance move for what was tapped (take it away, divide by it),
       the step a teacher would write even when it is not the quickest.
   They look alike and swap places from line to line, so the first chip is
   never simply "the answer". Calculus, base changes and turning the line
   round sink to the end: legal, rarely what is wanted. */
const BALANCE = new Set(["across", "divide", "times"]);
const LEAN = {
  elsewhere: 0, substitute: 0, combinewith: 0, fx: 1, branches: 0, angles: 0, zeroproduct: 1, quadfactor: 1, quadsplit: 1,
  combine: 1, workout: 1, cancel: 2, addfrac: 2, dropzero: 2, root: 2, rootswap: 2, logswap: 2, invert: 2,
  expand: 3, split: 3, multiply: 3, factor: 3, divide: 4, across: 4, times: 4, both: 5, square: 5, poshenloh: 5,
  swapterms: 7, grouplike: 7, reorder: 7, swapfactors: 8, swap: 8, flip: 8, degrees: 8,
  differentiate: 9, integrateit: 9, diffpicked: 9, intpicked: 9, diff: 9, integrate: 9, usub: 9, parts: 9,
};
const lean = (o) => o.lean ?? (o.key === "divide" && /÷\s*[A-Za-z]/.test(o.mark || "") ? 7 : LEAN[o.key] ?? 6);   // ÷x: legal, rarely wanted
const sameMove = (a, b) => a.key === b.key && (a.mark || a.label) === (b.mark || b.label);
/** A small, steady hash: the same line and tap always order its two the same way. */
const coin = (text) => { let h = 7; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0; return (h >>> 3) & 1; };

/** The likeliest moves for a whole line, wherever on it they are made: what the
    solver would do next, then the best move on another term. With two letters
    and no number for either, that is getting one letter on its own. */
function lineMoves(card) {
  const eq = card.equation, given = card.given;
  if (augOf(eq) || matrixRoutes(eq).length) return [];
  const found = [];
  const add = (o) => {
    if (!o || o.cards || o.needsInput || found.some((f) => sameMove(f, o) || f.label === o.label)) return;
    const res = o.run();
    if (res && !res.error) found.push(o);
  };
  try {
    const free = A.varsIn(eq).filter((v) => !(given && v in given));
    if (card.solved) {
      // y = 3x + 2 is finished, but it can be turned round for x: −2, then −3x
      if (eq.kind === "eq" && free.length > 1) A.termsOf(eq.r).slice().sort((a, b) => A.varsIn(a).length - A.varsIn(b).length)
        .forEach((t) => add(offersOn(eq, t.id, { given }).find((o) => o.key === "across")));
      return found.slice(0, 2).map((o, i) => ({ ...o, lean: -5 + i }));
    }
    // a quadratic that is 0 on one side: into its factors, or by Po-Shen Loh;
    // x² = 5x − 6: everything to one side first; x² = 49: the root, or 49 across
    const quad = quadraticOf(card);
    if (quad) {
      const other = [eq.l, eq.r].find((s) => !A.termsOf(s).some((t) => /\^2/.test(plain(t))));
      const zero = other && A.exactValue(other);
      if (Math.abs(quad.b) < 1e-12) add(nextMove(eq, { given })?.offer);
      if (other && !(zero && R.isZero(zero))) A.termsOf(other).forEach((t) => add(offersOn(eq, t.id, { given }).find((o) => o.key === "across")));
      const all = everyOffer(eq, [], { given });
      for (const k of ["zeroproduct", "quadfactor", "quadsplit", "factor", "poshenloh"]) all.filter((o) => o.key === k).slice(0, 1).forEach(add);
    }
    if (eq.kind === "eq" && free.length > 1 && !card.waiting) {
      // x + y = 7: the letter standing alone is the one to leave, so the others move first
      const alone = (t) => t.kind === "var" || (t.kind === "neg" && t.k.kind === "var");
      A.allTerms(eq).filter((t) => A.varsIn(t).length).sort((a, b) => alone(a) - alone(b))
        .forEach((t) => add(offersOn(eq, t.id, { given }).find((o) => o.key === "across")));
    }
    add(nextMove(eq, { given })?.offer);
    // 2x + 3 = 11: the other way in is the number in front of the letter, ÷2
    if (eq.kind === "eq" && free.length === 1 && !quadraticOf(card)) {
      A.allTerms(eq).filter((t) => A.varsIn(t).length).forEach((t) => A.walk(t, (n) => {
        if (n.kind === "num") add(atomOffers(eq, `${n.id}#t`, { given }).find((o) => (o.key === "divide" || o.key === "times") && o.mark !== "÷1"));
      }));
    }
    A.allTerms(eq).flatMap((t) => bestOffers(eq, t.id, { given })).sort((a, b) => lean(a) - lean(b)).slice(0, 8).forEach(add);
  } catch { /* a line it cannot read gets the ordinary moves */ }
  return found.slice(0, 2).map((o, i) => ({ ...o, lean: -5 + i }));
}

function rankOffers(card, picked, offers) {
  const eq = card.equation;
  let best = [];
  try {
    const T = !isEqualsKey(picked) && atomTerm(eq, picked);
    if (T) best = bestOffers(eq, T.id, { given: card.given });
  } catch { best = []; }
  const isBest = (o) => best.some((b) => sameMove(b, o));
  const order = offers.map((o, i) => ({ o, i, s: (isBest(o) ? 0 : 10) + lean(o) }))
    .sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.o);
  if (order.length < 3) return order;
  // Make sure one of the two is the balance move, when there is one.
  let [first, second] = order;
  if (lean(second) >= 0 && !BALANCE.has(first.key) && !BALANCE.has(second.key)) {
    const bal = order.find((o) => BALANCE.has(o.key));
    if (bal && lean(bal) < 6) second = bal;
  }
  const lead = coin(plain(eq) + picked) && BALANCE.has(first.key) !== BALANCE.has(second.key) ? [second, first] : [first, second];
  return [...lead, ...order.filter((o) => o !== first && o !== second)];
}

/* ── The menu that follows the picked glyph ─────────────────────────────── */
function openMenuFor(card) {
  const picked = card.picked;
  if (!picked) return menu.close();

  const moves = card.movesForPicked();

  const pool = solvedElsewhere(card);
  const reach = card.freeLettersInPick
    .map((name) => pool.get(name))
    .filter(Boolean)
    .map((hit) => ({
      key: "elsewhere",
      label: `Use ${hit.name} = ${hit.text}, solved on "${hit.card.title}"`,
      hint: "from another card",
      mark: `${hit.name} = ${hit.text}`,
      letter: hit.name,
      value: hit.value,
      fromCard: hit.card,
      expr: hit.expr || null,
      // Every letter solved on any other card, for the check (matrices are letters too).
      others: Object.fromEntries([...pool].map(([n, h]) => [n, h.expr || A.numberNode(h.value)])),
      // Leads only from a card this one goes with (another letter shared): an
      // x = 4 from some other problem is a different x.
      lean: A.varsIn(hit.card.first).some((v) => v !== hit.name && A.varsIn(card.first).includes(v)) ? 0 : 6,
    }));

  let offers = [...moves, ...reach];
  // The = (or the line itself, tapped) is the whole line: its two likeliest moves
  // lead. So do they for a term that has no move of its own.
  if (isEqualsKey(picked) || (!offers.length && !card.waiting && !card.solved)) {
    const line = lineMoves(card);
    offers = [...line, ...offers.filter((o) => !line.some((l) => sameMove(l, o) || l.label === o.label))];
  }
  // f(x) is behind the arrow for every equation, whichever part of it is tapped.
  const fx = offers.length && card.equation.kind === "eq" ? formulasFor(card) : [];
  if (isEqualsKey(picked) && card.equation.kind === "eq" && cards.some((c) => c !== card && c.equation.kind === "eq")) {
    // Leads only when another equation shares a letter with this one — the
    // pair that goes together; otherwise it waits behind the arrow.
    const mine = new Set(A.varsIn(card.equation));
    const goes = (c) => A.varsIn(c.equation).some((v) => mine.has(v));
    const others = cards.filter((c) => c !== card && c.equation.kind === "eq");
    const partner = others.find(goes) || others[0];
    offers.unshift({ key: "combinewith", label: "Combine with another equation: add it or take it away", hint: "elimination", mark: `${card.name} ± ${partner.name}`, faces: [{ src: card.name }, { op: "±", src: partner.name }], lean: goes(partner) ? -4.5 : 9 });
  }
  const grid = gridView(card.equation);
  if (grid) offers.push({ key: "gridview", label: "See what this matrix does to the grid", hint: "the moving grid", mark: "see it move", icon: "movingGrid", lean: 5 });
  if (!offers.length) {
    menu.close();
    // While a formula still has numbers to go into it, nothing else is offered
    // anywhere — so a term with no move is a term with no letter of its own to
    // fill in, and saying it belongs where it is would be the wrong answer.
    if (card.waiting) return say("Put the numbers in first — tap a letter that has been given a value.");
    return say(card.solved ? "That one is finished." : "Nothing to do with that one — try its sign, or the = .");
  }

  const ranked = rankOffers(card, picked, offers);
  const lead = Math.min(2, ranked.length);
  if (fx.length) ranked.splice(lead, 0, { key: "fx", label: fx.length > 1 ? "Formulas that fit this equation" : "Look in the formula book", hint: "use a formula", mark: "f(x)" });
  menu.open(ranked, () => card.rectFor(picked), (offer) => {
    if (offer.key === "combinewith") return openCombine(card);
    if (offer.key === "gridview") { menu.close(); return openMatrixGrid(grid); }
    if (offer.key === "fx") {
      const use = (f) => {
        if (f.key === "book") { menu.close(); return openBook(); }
        return f.cards ? splitInto(card, f) : useFormula(card, f);
      };
      return fx.length > 1 ? menu.open(fx, () => card.rectFor(picked), use) : use(fx[0]);
    }
    if (offer.letter && offer.fromCard) return carryAcross(card, picked, offer);
    if (offer.needsInput) return offer.op === "eq" ? startOperate(card) : startBothSides(card, offer.op);
    if (offer.cards) return splitInto(card, offer);
    const result = offer.letter ? card.useFromElsewhere(offer.letter, offer.value, offer.expr, offer.others) : card.apply(offer);
    menu.close();
    if (result.refused) return say(`I will not do that — ${result.refused}.`, "no");
    say(result.note, "ok");
    revealCard(card.el);
  }, { lead });
}

/* A ± is two answers written as one, and sin x = ½ is two angles: each goes on
   a card of its own, beside this one, to be worked down separately. */
function splitInto(card, offer) {
  menu.close();
  if (!coach?.touring) coach?.hide();      // whatever was being pointed at has been done
  card.clearPick();
  /* The answers of one equation are siblings: side by side under it ("x = 3
     or x = 2"), not stacked like more steps — stacked only when the window
     has no room across. */
  let prev = null;
  for (const { eq, title } of offer.cards) prev = addCard(eq, { given: card.given, title, from: [card], beside: prev });
  if (offer.said) {
    say(offer.said, "ok");
    if (offer.key === "torows") coach?.onMatrix(prev);
    if (offer.key === "readrows") coach?.answered(prev);
    return;
  }
  say(offer.key === "branches" ? "Two cards, one for each answer — work each one down."
    : offer.cards.length > 1 ? `${offer.label} — one card each.` : `${offer.label} — on a new card.`, "ok");
}

/* The second way to make a move, said once and then never again: the chip is
   the obvious one, and this one has to be mentioned or nobody finds it. */
let hinted = false;
function hintOnce() {
  if (hinted) return;
  hinted = true;
  setTimeout(() => {
    if (!active?.picked) return;
    say("Or tap the = to send it across. Shift-click, or hold, to pick more than one.");
  }, 1400);
}

/* ── Something to both sides ──────────────────────────────────────────────
   The = offers + ▢, − ▢, × ▢ and ÷ ▢. Picking one opens the keypad in
   "both sides" mode: whatever is typed — 5, a, (b/(2a))² — is applied to both
   sides of THIS card when Enter is pressed, through the verifier like every
   other move. Closing the drawer abandons it. */
const BOTH_WORDS = {
  "+": "Add to both sides", "−": "Take away from both sides",
  "×": "Multiply both sides by", "÷": "Divide both sides by",
};
function startBothSides(card, op) {
  menu.close();
  showPane("type");
  openDrawer();
  keypad.setMode({
    label: `${BOTH_WORDS[op]} of ${plain(card.equation)}`,
    accept: (node) => {
      const trial = applyToBoth(card.equation, op, node);
      if (trial.error) return { refused: trial.error };
      const key = op === "+" || op === "−" ? "across" : op === "×" ? "times" : "divide";
      const result = card.apply({ key, mark: trial.mark, label: trial.note, run: () => trial });
      if (result.refused) return result;
      keypad.setMode(null);
      closeDrawer();
      say(result.note, "ok");
      revealCard(card.el);
      return result;
    },
  });
}

/* ── Double-click to write it yourself ──────────────────────────────────────
   A letter: put a number in it, everywhere it is written. A number: write it
   another way — 9 as 3², 0.5 as 1/2. The =: the whole line, typed as you would
   write it, for the step no single move makes. Each is checked before it lands. */
function startEdit(card, key) {
  menu.close();
  const nodeId = key.slice(0, key.indexOf("#"));
  const slot = key.slice(key.indexOf("#") + 1);
  const node = A.findById(card.equation, nodeId);
  let label, accept, start = "", whole = false;
  if (slot === "eq" || (card.equation.kind === "expr" && !node)) {
    whole = true;
    label = "Write the line your own way — it is kept if it says the same thing";
    start = plain(card.equation);
    accept = (root) => card.rewrite(root);
  } else if (node?.kind === "var") {
    label = `Put a number in for ${node.name}`;
    accept = (n) => card.editAt(key, n);
  } else if (node?.kind === "num") {
    label = `Write ${plain(node)} another way — the same number`;
    start = plain(node);
    accept = (n) => card.editAt(key, n);
  } else {
    return say("Double-click a letter, a number or the = to write it yourself.");
  }
  showPane("type");
  openDrawer();
  keypad.setMode({
    label, whole,
    accept: (what) => {
      const result = accept(what);
      if (result.refused) return result;
      keypad.setMode(null);
      closeDrawer();
      say(result.note, "ok");
      revealCard(card.el);
      return result;
    },
  });
  if (start) keypad.set(start);
}

/* ── Notes anywhere on the canvas ───────────────────────────────────────────
   The rail's pin: every press sticks a new note in the middle of what is in
   view, ready to write on — as many as are wanted. Drag one anywhere, tap it
   to write, × to take it off; a note left blank is not kept. */
let canvasWriter = null;
const freeNotes = [];     // { n, holder }
export function pinNote() {
  if (!canvas) return;
  const at = canvas.centre();
  // Each new one lands a little below and right of the last, not on top of it.
  const step = (freeNotes.length % 6) * 22;
  const n = { ...newNote(freeNotes.length % 6), x: at.x - 110 + step, y: at.y - 30 + step };
  placeFreeNote(n, { write: true });
  say("A note on the canvas — write on it, then drag it wherever it helps.", "ok");
}

/* ── PrepBot and the canvas ─────────────────────────────────────────────────
   What PrepBot is told about the board (every equation with its working, the
   one in hand, the notes), and what it can put on it: a question it set,
   pinned as a note — with its drawing, when it drew one, stuck on as a picture. */
export function describeBoard() {
  if (!canvas) return "";
  const out = [`The student is on Algebra Moves: a canvas of equations they solve one move at a time. ${cards.length} equation${cards.length === 1 ? "" : "s"} on it.`];
  for (const c of cards) {
    const snap = c.snapshot();
    const head = `${c.name}${snap.title ? ` (${snap.title})` : ""}${c === active ? " — the one they are working on" : ""}${c.solved ? " — solved" : ""}`;
    const lines = snap.rows.map((r, i) => `  line ${i + 1}: ${r.eq}${r.note ? `   [${r.note}]` : ""}${r.folded ? " (folded)" : ""}`);
    out.push(`${head}\n${lines.join("\n")}`);
  }
  const notes = freeNotes.map(({ n }) => (n.runs || []).map((r) => r.text).join("").trim()).filter(Boolean);
  if (notes.length) out.push(`Notes on the canvas:\n${notes.map((t) => `  - ${t}`).join("\n")}`);
  if (active?.picked) out.push("They have a symbol picked up, ready to move.");
  return out.join("\n");
}

/** A reply's words as the runs of a note: \(..\), \[..\] and $..$ become equations. */
async function runsFromText(text) {
  const K = await loadNotes();
  const runs = [];
  const pattern = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\$([^$\n]+)\$/g;
  let last = 0, m;
  const words = (t) => { if (t) runs.push(K.blankRun({ text: t })); };
  while ((m = pattern.exec(text))) {
    words(text.slice(last, m.index));
    runs.push(K.mathRun(m[1] ?? m[2] ?? m[3]));
    last = m.index + m[0].length;
  }
  words(text.slice(last));
  return runs;
}

/** PrepBot's drawing as a small picture for a note. */
async function figureImage(svg) {
  const box = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number) || [0, 0, 320, 220];
  const w = 640, h = Math.round((640 * box[3]) / box[2]);
  let sized = svg.replace(/^<svg\b/, `<svg width="${w}" height="${h}"`);
  // a picture needs its namespace
  if (!/xmlns\s*=/.test(sized)) sized = sized.replace(/^<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
  const blob = new Blob([sized], { type: "image/svg+xml" });
  return shrink(blob);
}

export async function pinQuestion({ text, svg }) {
  if (!canvas) return;
  const at = canvas.centre();
  const step = (freeNotes.length % 6) * 22;
  const n = { ...newNote(freeNotes.length % 6), x: at.x - 130 + step, y: at.y - 90 + step };
  n.runs = await runsFromText(String(text || "").trim() || "A question from PrepBot");
  if (svg) {
    try {
      const pic = await figureImage(svg);
      // under the words: a rough guess at how tall they stand (about 28 characters to a line)
      const lines = Math.ceil(String(text || "").length / 28) + 1;
      const k = 220 / pic.w;
      n.images = [{ id: `img${Date.now().toString(36)}`, src: pic.src, w: 220, h: Math.round(pic.h * k), x: 10, y: Math.min(260, 24 + lines * 24) }];
    } catch { say("The question is pinned, but its drawing could not be put on the note.", "no"); }
  }
  placeFreeNote(n);
  say("PrepBot's question is pinned on the canvas — drag it where it helps, tap it to write on it.", "ok");
}

/* ── Equations out of a note ─────────────────────────────────────────────────
   A note can carry an equation as set mathematics or as plain words
   ("solve 3x + 5 = 20 for x"). This finds each one — an equation run as it was
   written, and in the words the longest stretch that reads as maths — and puts
   every one on a card of its own. */
const MATHY = /[=+\-*/^]/;
const MATH_WORDS = new Set([...A.FUNCS, "sqrt", "nCr", "nPr", "lim", "pi", "dx", "dy"]);
const STOP = new Set(["is", "to", "of", "in", "if", "as", "at", "or", "an", "so", "by", "be", "it", "on", "we", "do", "no", "go", "he", "me", "my", "up", "us", "and", "the", "for", "then", "find", "solve", "when", "with"]);
/** Words are not algebra: "solve" would parse as s·o·l·v·e, so a run of letters
    is only maths if it is a function the page knows or a couple of variables. */
function hasWords(t) {
  for (const w of t.match(/[A-Za-z]{2,}/g) || []) {
    if (MATH_WORDS.has(w)) continue;
    if (w.length >= 3 || STOP.has(w.toLowerCase())) return true;
  }
  return false;
}
function readable(text) {
  const t = text.trim();
  if (!t || !MATHY.test(t) || !/[0-9a-zA-Z]/.test(t) || hasWords(t)) return null;
  try { parse(t); return t; } catch { return null; }
}
/** The maths in a run of ordinary words: the longest stretches of it that parse, left to right. */
function mathInWords(text) {
  const found = [];
  for (const line of text.split(/\n|(?<=[.;?!])\s+/)) {
    const words = line.trim().split(/\s+/).filter(Boolean);
    let start = 0;
    while (start < words.length) {
      let hit = null;
      for (let end = words.length; end > start && !hit; end--) {
        const cand = words.slice(start, end).join(" ").replace(/[.,;:?!]+$/, "");
        if (readable(cand)) hit = { text: cand, end };
      }
      if (hit) { found.push(hit.text); start = hit.end; } else start++;
    }
  }
  return found;
}
function extractFromNote(n) {
  const found = [];
  let words = "";
  const flush = () => { if (words.trim()) found.push(...mathInWords(words)); words = ""; };
  for (const run of n.runs || []) {
    if (run.tex) {
      flush();
      // what was typed, when it was not TeX; otherwise the TeX turned into the page's own line
      const src = run.src && !looksLikeTeX(run.src) ? run.src : texToLinear(run.tex);
      if (readable(src)) found.push(src.trim());
    } else {
      words += run.text;
    }
  }
  flush();
  const unique = [...new Set(found)];
  if (!unique.length) return say("I could not find an equation in that note.", "no");
  for (const src of unique) addCard(parse(src), { title: "from a note" });
  say(`Took ${unique.length === 1 ? "an equation" : `${unique.length} equations`} off the note: ${unique.join("   ·   ")}`, "ok");
}

/** A note on the canvas, from its data — made here, or arriving from a live room. */
function placeFreeNote(n, { write: open = false } = {}) {
  canvasWriter ||= noteWriter(canvas.world);
  const holder = document.createElement("div");
  holder.className = "am-free-note";
  holder.style.left = `${n.x}px`;
  holder.style.top = `${n.y}px`;
  const entry = { n, holder };
  const takeOff = () => {
    canvasWriter.drop(n);
    holder.remove();
    const i = freeNotes.indexOf(entry);
    if (i >= 0) freeNotes.splice(i, 1);
  };
  // The face is drawn again whenever the writing changes, and each face
  // opens the editor over itself.
  const mount = () => {
    // Only a note on the canvas may carry pictures; one stuck to a line may not.
    const face = noteFace(n, { scaleOf: () => canvas.zoom, onTap: () => write(face), onDelete: takeOff, images: true, onExtract: extractFromNote });
    holder.replaceChildren(face);
    return face;
  };
  const write = (face) => canvasWriter.write(n, face, (note, { empty }) => (empty && !n.images?.length ? takeOff() : mount()));
  entry.takeOff = takeOff;
  entry.mount = mount;
  canvas.world.appendChild(holder);
  freeNotes.push(entry);
  const face = mount();
  if (open) write(face);
  return entry;
}

/* ── Live ───────────────────────────────────────────────────────────────────
   The board as data for live.js, and the board rebuilt from it. */
const liveCtx = () => ({
  frame: frameEl,
  say,
  activeUid: () => (active && cards.includes(active) && active.picked ? active.uid : null),
  items() {
    const out = {};
    for (const c of cards) out[`card_${c.uid}`] = c.snapshot();
    for (const { n } of freeNotes) if (n.runs || n.images?.length) out[`note_${n.id}`] = { ...n };
    // Last, so a receiver has the cards before the wires between them.
    for (const l of wires?.list() || []) out[`link_${l.from}_${l.to}`] = l;
    return out;
  },
  apply(key, data) {
    if (key.startsWith("link_")) {
      if (data) wires.set(data.from, data.to);
      else { const [from, to] = key.slice(5).split("_"); wires.drop(from, to); }
      return;
    }
    if (key.startsWith("card_")) {
      const uid = key.slice(5);
      const here = cards.find((c) => c.uid === uid);
      if (!data) { here?.remove(); return; }
      let card = here;
      if (!card) {
        const given = data.given ? Object.fromEntries(Object.entries(data.given).map(([k, v]) => [k, readValue(v)])) : null;
        card = addCard(parse(data.rows[0].eq), { given, title: data.title || "", find: data.find || "", name: data.name, uid });
      }
      const mine = card.snapshot();
      if (JSON.stringify(mine.rows) !== JSON.stringify(data.rows)) card.loadRows(data.rows, parse);
      if (mine.name !== data.name) { card.name = data.name; syncNames(); }
      if (mine.x !== data.x || mine.y !== data.y) { card.el.style.left = `${data.x}px`; card.el.style.top = `${data.y}px`; }
      return;
    }
    if (key.startsWith("note_")) {
      const id = key.slice(5);
      const here = freeNotes.find((f) => f.n.id === id);
      if (!data) { here?.takeOff(); return; }
      if (!here) { placeFreeNote({ ...data }); return; }
      Object.assign(here.n, data);
      here.holder.style.left = `${data.x}px`;
      here.holder.style.top = `${data.y}px`;
      here.mount();
    }
  },
  markWorkers(map) { for (const c of cards) c.markWorker(map[c.uid] || null); },
  setViewOnly(on) { frameEl.classList.toggle("am-viewonly", on); },
});
let live = null;
const liveNow = () => (live ||= createLive(liveCtx()));

/* ── Kept on this machine ───────────────────────────────────────────────────
   The board — cards, notes on the canvas, the wires between them — is written
   to this browser as it changes and put back on load, in the same shape the live
   room uses. A live lesson's board is the room's, so it is not kept. */
const BOARD_KEY = () => `am-board:${location.pathname}`;
let boardJson = "";
function restoreBoard() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(BOARD_KEY()) || "null"); } catch { /* unreadable: start clean */ }
  if (!saved || typeof saved !== "object") return;
  const ctx = liveCtx();
  for (const [key, data] of Object.entries(saved)) {
    try { ctx.apply(key, data); } catch { /* one bad entry does not lose the rest */ }
  }
  boardJson = JSON.stringify(liveCtx().items());
  wires?.retrack();
}
/** Put a whole board on the canvas in place of the one there (a canvas from the shelf). */
function loadBoard(saved) {
  const ctx = liveCtx();
  const now = Object.keys(ctx.items());
  // wires first, then cards; empty notes are not items, so they go by hand
  for (const k of now.filter((k) => k.startsWith("link_"))) { try { ctx.apply(k, null); } catch { /* already gone */ } }
  for (const k of now.filter((k) => !k.startsWith("link_"))) { try { ctx.apply(k, null); } catch { /* already gone */ } }
  for (const f of [...freeNotes]) { try { f.takeOff(); } catch { /* already gone */ } }
  if (saved && typeof saved === "object") {
    for (const [k, d] of Object.entries(saved)) { try { ctx.apply(k, d); } catch { /* one bad entry does not lose the rest */ } }
  }
  boardJson = JSON.stringify(liveCtx().items());
  try { localStorage.setItem(BOARD_KEY(), boardJson); } catch { /* storage off or full */ }
  wires?.retrack();
}
function keepBoard() {
  setInterval(() => {
    if (live?.live) return;
    const json = JSON.stringify(liveCtx().items());
    if (json === boardJson) return;
    boardJson = json;
    try { localStorage.setItem(BOARD_KEY(), json); } catch { /* storage off or full */ }
  }, 1500);
}

/* ── Wires ──────────────────────────────────────────────────────────────────
   What the menu on a wire does. The linked equations come in the order the
   wires run, first to last, and that is the order of the rows. */
let wires = null;
function wireAction(act, group, link) {
  if (act === "remove") return wires.unlink(link.id);
  if (act === "combine") return openCombine(group[0], group.slice(1), group);
  if (act === "reverse") return wires.reverse(link.id);
  const lines = group.map((c) => c.equation);
  const made = systemMatrix(lines);
  if (made.error) return say(made.error, "no");
  const names = group.map((c) => c.name).join(", ");
  if (act === "augmented") {
    const card = addCard(A.expression(made.augmented), { title: `augmented matrix of ${names}`, from: group });
    say(`${pretty(names)} without the letters: the numbers in front of ${made.letters.join(", ")}, then the answers after the bar.`, "ok");
    coach?.onMatrix(card);
  } else {
    const card = addCard(made.equation, { title: `matrix form of ${names}`, from: group });
    say(`${pretty(names)} as a matrix equation: the numbers in front × the letters = the answers.`, "ok");
    coach?.onMatrix(card);
  }
}

/* ── Named equations ────────────────────────────────────────────────────────
   Every card is an equation with a name — E_1, E_2 — and the names are what
   is typed to work on it: E_1 + 3, E_1·2, E_1^2, or E_1 − E_2 to take one
   equation from another. Whatever is typed is done to the LEFT sides and to
   the RIGHT sides alike: f(E_1, E_2) is f(left₁, left₂) = f(right₁, right₂),
   which is true wherever the equations are. */
const nameTaken = (want, but = null) => cards.some((c) => c !== but && c.name === want);
function nextName() {
  for (let k = 1; ; k++) if (!nameTaken(`E_${k}`)) return `E_${k}`;
}
function syncNames() { setRefs(cards.map((c) => c.name)); }

function rename(card, want) {
  if (!/^[A-Za-z][A-Za-z0-9_]*\d$/.test(want) && !/^[A-Za-z]+_\w+$/.test(want)) {
    say("A name needs a number in it, like E_3 or A2 — a lone letter would be read as a letter.", "no");
    return false;
  }
  if (nameTaken(want, card)) { say(`${want} is already the name of another equation.`, "no"); return false; }
  card.name = want;
  syncNames();
  say(`That equation is ${want} now.`, "ok");
  return true;
}

function startOperate(card) {
  menu.close();
  syncNames();
  showPane("type");
  openDrawer();
  keypad.setMode({
    label: `Type what to do to ${card.name}: ${card.name} + 3, ${card.name}^2 — or another equation: ${card.name} − E_2`,
    whole: true,
    // Starting with an operation means "do it to this equation".
    translate: (s) => (/^\s*[-+−×*÷/^]/.test(s) ? `${card.name} ${s}` : s),
    accept: (root, src) => {
      const result = root.kind === "eq" ? card.rewrite(root) : combine(card, root.e, src);
      if (result.refused) return result;
      keypad.setMode(null);
      closeDrawer();
      say(result.note, "ok");
      return result;
    },
  });
  keypad.set(`${card.name} `);
}

/** The equation f(E_1, E_2, …) stands for, built side by side and checked —
    without putting it anywhere, so the Combine panel can show it first. */
function combinedEquation(f) {
  const used = [];
  A.walk(f, (n) => { if (n.kind === "ref" && !used.includes(n.name)) used.push(n.name); });
  if (!used.length) return { refused: "start with an equation's name" };
  const from = used.map((nm) => cards.find((c) => c.name === nm));
  if (from.some((c) => !c || c.equation.kind !== "eq")) return { refused: "that names something that is not an equation on the canvas" };
  // What each equation gave to the new line, piece by piece, so it can be seen
  // travelling there (fly.js assemble): one entry for every time one is named.
  const parts = [];
  const side = (s) => {
    let at = 0;
    const build = (n) => {
      if (n.kind === "ref") {
        const card = cards.find((c) => c.name === n.name);
        const part = (parts[at++] ||= { el: card.el, l: new Set(), r: new Set() });
        const made = copyNode(card.equation[s]);
        A.walk(made, (m) => part[s].add(m.id));
        return made;
      }
      const o = { ...n, id: A.freshId() };
      for (const k of ["k", "a", "b", "e", "lo", "hi", "to"]) if (n[k]) o[k] = build(n[k]);
      if (n.kids) o.kids = n.kids.map(build);
      return o;
    };
    return flattenSums(build(f));
  };
  const next = A.eqn(side("l"), side("r"));

  // A line that says nothing (×0, or E_1 − E_1) is refused.
  const letters = A.varsIn(next);
  let live = 0, zero = 0;
  for (let i = 0; i < 24; i++) {
    const env = Object.fromEntries(letters.map((v, k) => [v, 0.37 + ((i * (3 + 2 * k) + 5 * k) % 13) / 3]));
    const d = valueAt(next.l, env) - valueAt(next.r, env);
    if (!Number.isFinite(d)) continue;
    live++;
    if (Math.abs(d) < 1e-9) zero++;
  }
  if (live < 6) return { refused: "I could not check what that gives" };
  if (zero === live) return { refused: "that leaves 0 = 0, which says nothing" };
  return { next, used, from, parts };
}

function combine(card, f, src, signs = []) {
  const made = combinedEquation(f);
  if (made.refused) return made.refused === "start with an equation's name" ? { refused: `start with the equation's name — ${card.name}` } : made;
  const { next, used, from, parts } = made;
  const said = src.trim();

  // One equation, worked on: the next line of its own card.
  if (used.length === 1 && from[0] === card) {
    const same = preservesSolutions(card.equation, next, { given: card.given ? asNumbers(card.given) : null }).ok;
    const r = card.follow(next, same ? said : `${said} (may add an answer: check it)`);
    return r.refused ? r : { ok: true, note: same ? `${said}: ${plain(next)}` : `${said}: ${plain(next)} — squaring or multiplying by a letter can bring in an answer that is not one, so check yours in ${card.name}` };
  }
  // Equations combined: a new equation, on a card of its own.
  const given = Object.assign({}, ...from.map((c) => c.given || {}));
  const nm = nextName();
  addCard(next, { given: Object.keys(given).length ? given : null, title: said, name: nm, from, build: { parts, signs } });
  return { ok: true, note: `${said} is ${nm}: ${plain(next)}` };
}

/** Open the Combine panel from `card`: with `others` already in the sum (a
    card, or every card on a wire), or a choice of those in `among` (default: all). */
function openCombine(card, others = [], among = null) {
  menu.close();
  card.clearPick();
  const all = (among || cards).filter((c) => c !== card && cards.includes(c) && c.equation.kind === "eq");
  const rows = [].concat(others || []).filter((c) => all.includes(c));
  // Likeliest first: the ones wired to this, in the wires' order; then lines still
  // being worked; then answers (x = 5), which are put in rather than combined.
  const wired = wires.ordered(card);
  const rank = (c) => (wired.includes(c) ? wired.indexOf(c) - wired.length : c.solved ? 1 : 0);
  // A line that says the same as one already there is offered once (the likelier
  // copy), and never this card's own line again: that could only make 0 = 0.
  const said = new Set([card, ...rows].map((c) => plain(c.equation)));
  const pool = all.sort((a, b) => rank(a) - rank(b)).filter((c) => {
    if (rows.includes(c)) return true;
    const line = plain(c.equation);
    return !said.has(line) && !!said.add(line);
  });
  if (!pool.length) return say("Put a different equation on the canvas to combine this one with.", "no");
  combinePanel.open({ a: card, rows, pool });
}

/* ── The rule book ──────────────────────────────────────────────────────────
   Tap a rule and it is looked for among the moves on offer — on the glyphs
   that are picked, or anywhere on the card's last line when nothing is. A rule
   that does not fit there says so; it is never forced. */
function applyRule(rule) {
  const card = active && cards.includes(active) ? active : cards[cards.length - 1];
  if (!card) return say("Put a problem on the canvas first.");
  const picked = card.picks;
  // With nothing picked, the moves the solver would choose come first — take
  // the 5 across, not the 3x.
  const preferred = picked.length ? []
    : A.allTerms(card.equation).flatMap((t) => bestOffers(card.equation, t.id, { given: card.given }));
  const pool = [...preferred, ...everyOffer(card.equation, picked, { given: card.given })];
  for (const o of pool) {
    if (o.needsInput || !rule.keys.includes(o.key)) continue;
    if (o.cards) {
      if (!ruleFits(rule, o, null)) continue;
      splitInto(card, o);
      return;
    }
    const res = o.run();
    if (!res || res.error || !ruleFits(rule, o, res)) continue;
    const result = card.apply({ ...o, run: () => res });
    if (result.refused) continue;
    say(result.note, "ok");
    revealCard(card.el);
    return;
  }
  say(picked.length
    ? `“${rule.name}” does not fit what is picked.`
    : `“${rule.name}” does not fit anywhere on that line.`, "no");
}

/** Is the workspace mounted, with a canvas to put things on? (the formula book on the workbook rail waits for it) */
export const algebraMovesReady = () => !!canvas && !!keypad && !!canvas.world?.isConnected;

/** The formula book, built into `host` — the rail's panel on this page. */
export function mountFormulaBook(host) {
  return createFormulaPicker(host, {
    onSubmit: ({ eq, given, find, title }) => {
      addCard(eq, { given, find, title });
      say(`${title} is on the canvas — tap a letter to put its number in.`, "ok");
    },
    onRule: applyRule,
    onExample: (rule) => {
      addCard(parse(rule.ex), { title: rule.name });
      say(`The example for “${rule.name}” is on the canvas: ${rule.how ? rule.how + ", then" : "now"} tap the rule.`, "ok");
    },
  });
}

/* ── Putting a problem on the paper ─────────────────────────────────────── */
/** Ticked lines of one card, written out as a new equation of their own:
    E_2 (Line 5-7). Cut takes them out of the source as well, margin notes and
    all; copy leaves the source alone and does not duplicate its pinned notes. */
function copyLines(src, list, numbers, what) {
  const runs = numbers.every((n, i) => !i || n === numbers[i - 1] + 1);
  const range = numbers.length === 1 ? `Line ${numbers[0]}`
    : runs ? `Line ${numbers[0]}-${numbers[numbers.length - 1]}` : `Lines ${numbers.join(", ")}`;
  const lines = list.map((l) => (what === "cut" ? l : { ...l, pins: [] }));
  const card = addCard(parse(lines[0].eq), { title: `${range} of ${src.name}`, from: [src] });
  card.loadRows(lines, parse);
  say(`${what === "cut" ? "Cut" : "Copied"} ${range} of ${src.name} onto a card of its own: ${card.name}.`, "ok");
}

/** How much of the canvas the tool bar along its bottom covers. */
/** How much of the canvas's right edge PrepBot's button covers. */
function botInset() {
  const fab = document.getElementById("chat-fab-wrap")?.getBoundingClientRect();
  const frame = $("#am-canvas")?.getBoundingClientRect();
  if (!fab || !frame || !fab.width) return 0;
  return Math.min(140, Math.max(0, frame.right - fab.left + 8));
}
/** How much of the left edge the tool rail covers while it is out. On a phone it
    is put away to work, and there is no width to spare it. */
function railInset() {
  const rail = document.querySelector(".wb-tools--left:not(.is-shut)")?.getBoundingClientRect();
  const frame = $("#am-canvas")?.getBoundingClientRect();
  return rail && frame && frame.width > 700 ? Math.max(0, rail.right - frame.left) : 0;
}
function barInset() {
  const bar = $(".am-rail")?.getBoundingClientRect();
  const frame = $("#am-canvas")?.getBoundingClientRect();
  return bar && frame ? Math.max(0, frame.bottom - bar.top) : 0;
}
/** How wide a line of maths can be and still fit across the window, on the
    sheet's own scale — only asked on a narrow screen. CARD_CHROME is the
    gutter, the padding and the link port either side of the ink. */
const CARD_CHROME = 140;
function inkRoom() {
  const w = $("#am-canvas")?.clientWidth || 0;
  if (!w || w >= 700) return 0;
  return Math.max(120, (w - 48) / (canvas.zoom || 1) - CARD_CHROME);
}
/** Bring a card into view, clear of the tool bar. */
const revealCard = (el) => canvas.revealCard(el, { bottomInset: barInset(), rightInset: botInset(), leftInset: railInset() });

/** Beside `other` on the same line, when there is room across the window for it. */
function spotBeside(other) {
  const b = boxOf(other);
  const GAP = 28;
  const view = $("#am-canvas").getBoundingClientRect();
  const r = other.el.getBoundingClientRect();
  const z = canvas.zoom || 1;
  // a sibling is about as wide as the card beside it
  if (r.right + GAP * z + r.width > view.right - 24) return null;
  const spot = { x: b.x + b.w + GAP, y: b.y };
  const clash = cards.some((c) => c !== other && (() => { const o = boxOf(c); return spot.x < o.x + o.w + GAP && spot.x + b.w + GAP > o.x && spot.y < o.y + o.h + GAP && spot.y + b.h + GAP > o.y; })());
  return clash ? null : spot;
}

/* ── Formulas that fit an equation ──────────────────────────────────────────
   f(x), behind the arrow on every equation. Four families are read off the
   equation as it stands, however it is written: a quadratic in one letter
   (6 = 5x − x² too), y = a quadratic, one letter to the first power, and a
   straight line in two letters, which with another line on the canvas offers
   Cramer's rule as well. a, b and c fly out of the equation onto the formula's
   card. Anything else opens the formula book, which is always the last choice. */

/** A float as an exact rational when it is a tidy fraction, else null. */
function exactly(v) {
  if (!Number.isFinite(v)) return null;
  for (let d = 1; d <= 1000; d++) {
    const n = Math.round(v * d);
    if (Math.abs(n / d - v) < 1e-9) return readValue(`${n}/${d}`);
  }
  return null;
}

/** a, b, c of a quadratic in one letter, or null. */
function quadraticOf(card) {
  const eq = card.equation;
  if (eq.kind !== "eq") return null;
  const letters = A.varsIn(eq).filter((v) => !(card.given && v in card.given));
  if (letters.length !== 1) return null;
  const L = letters[0];
  const g = card.given ? asNumbers(card.given) : {};
  const f = (x) => valueAt(eq.l, { ...g, [L]: x }) - valueAt(eq.r, { ...g, [L]: x });
  const c = f(0), p = f(1), m = f(-1);
  const a = (p + m) / 2 - c, b = (p - m) / 2;
  if (![a, b, c].every(Number.isFinite) || Math.abs(a) < 1e-12) return null;
  // it really is that quadratic everywhere, not just at -1, 0 and 1
  for (const x of [2, -3, 0.5, 7, -1.25]) {
    const want = a * x * x + b * x + c, got = f(x);
    if (!Number.isFinite(got) || Math.abs(got - want) > 1e-7 * Math.max(1, Math.abs(want))) return null;
  }
  const ex = { a: exactly(a), b: exactly(b), c: exactly(c) };
  if (!ex.a || !ex.b || !ex.c) return null;
  return { L, a, b, c, exact: ex };
}

/* [formula id, what its tip says] — the chip is the formula itself, typeset */
const QUAD_FORMULAS = [
  ["quadratic-formula", "both answers at once"],
  ["quadratic-psl", "both answers, when there is one x²"],
  ["quadratic-discriminant", "how many answers there are"],
  ["quadratic-root-sum", "−b/a, without finding them"],
  ["quadratic-root-product", "c/a, without finding them"],
  ["quadratic-vertex-x", "where the curve turns: −b/2a"],
  ["quadratic-vertex-y", "how high or low it turns"],
];

/* The first power: the book has no entry for these as the school writes them. */
const LINE_LETTERS = { a: "the number in front of the first letter", b: "the number in front of the second letter", c: "the number on its own" };
const ONE_LETTER = { name: "Solution of ax + b = 0", eq: "x = -b/a", find: "x", letters: { a: "the number in front of the letter", b: "the number on its own" } };
const LINE_FORMULAS = [
  [{ name: "Slope of ax + by + c = 0", eq: "m = -a/b", find: "m", letters: LINE_LETTERS }, "how steep the line is: −a/b"],
  [{ name: "Where ax + by + c = 0 crosses the upright axis", eq: "k = -c/b", find: "k", letters: LINE_LETTERS }, "its height there"],
  [{ name: "Where ax + by + c = 0 crosses the level axis", eq: "h = -c/a", find: "h", letters: LINE_LETTERS }, "how far along"],
];

/** The straight-line side of f(x): one letter, or two. */
function lineFormulas(card) {
  const eq = card.equation;
  if (card.given || eq.rel && eq.rel !== "=") return [];
  const form = linearForm(eq);
  if (form.error) return [];
  const letters = [...form.coef.keys()].filter((v) => !R.isZero(form.coef.get(v))).sort();
  const c = R.neg(form.constant);
  const chip = (f, quad, words) => ({ key: "formula", formula: f, quad, label: `${f.name}: ${words}`, hint: "the numbers come from this equation", mark: f.eq });
  if (letters.length === 1) return card.solved ? [] : [chip(ONE_LETTER, { L: letters[0], exact: { a: form.coef.get(letters[0]), b: c }, parts: {} }, "the answer in one go")];
  if (letters.length !== 2) return [];
  const exact = { a: form.coef.get(letters[0]), b: form.coef.get(letters[1]), c };
  const out = LINE_FORMULAS.map(([f, words]) => chip(f, { L: "", exact }, words));
  // Another line in the same letters: the two together have an answer.
  const wired = wires.ordered(card);
  const same = cards.filter((o) => {
    if (o === card || o.given || o.equation.kind !== "eq") return false;
    const g = linearForm(o.equation);
    return !g.error && [...g.coef.keys()].filter((v) => !R.isZero(g.coef.get(v))).sort().join() === letters.join();
  }).sort((p, q) => wired.includes(q) - wired.includes(p));
  for (const o of same) {
    const pair = cards.filter((k) => k === card || k === o);
    const made = systemMatrix(pair.map((k) => k.equation));
    const cramer = !made.error && matrixRoutes(made.equation).find((w) => w.key === "cramer" && w.cards);
    if (!cramer) continue;
    out.unshift({ ...cramer, words: null, mark: plain(cramer.cards[0].eq), label: `Cramer’s rule, with ${pretty(o.name)}: one card for each letter` });
    break;
  }
  return out;
}

/** y = a quadratic in x: the quadratic itself, for its turning point and the rest. */
function quadraticSide(card) {
  const eq = card.equation;
  const y = eq.kind === "eq" && (eq.l.kind === "var" ? [eq.l, eq.r] : eq.r.kind === "var" ? [eq.r, eq.l] : null);
  if (!y || card.given || A.varsIn(y[1]).includes(y[0].name)) return null;
  return quadraticOf({ equation: A.eqn(y[1], A.num(R.ZERO)), given: null });
}

/** The formula book, where this page keeps it: the side rail, or the canvas's own key. */
function openBook() {
  const key = $("#am-book:not([hidden])") || document.querySelector('.wb-tools [aria-label="Formula book"]');
  if (key) key.click(); else say("The formula book is on the tool bar at the side.", "ok");
}

/** The formulas that fit, as menu chips; the book itself always last. */
function formulasFor(card) {
  const book = { key: "book", label: "Every formula: open the formula book", hint: "search it", mark: "formula book", icon: "book" };
  if (augOf(card.equation) || card.waiting) return [];
  return [...quadFormulas(card), ...lineFormulas(card), book];
}
function quadFormulas(card) {
  const whole = quadraticOf(card);
  const q = whole || quadraticSide(card);
  if (!q) return [];
  const out = [];
  for (const [id, words] of QUAD_FORMULAS) {
    const f = formulaById(id);
    if (!f) continue;
    if (!whole && f.find === "x" && !id.startsWith("quadratic-vertex")) continue;    // y = … has no answer for x yet
    if (id === "quadratic-psl" && Math.abs(q.a - 1) > 1e-12) continue;   // x² + bx + c only
    out.push({ key: "formula", formula: f, quad: q, label: `${f.name}: ${words}`, hint: "a, b, c from this equation", mark: f.eq });
  }
  return out;
}

/** Which term of the equation holds a (x²), b (x) or c (no letter): where each
    sits on screen, as the box round every glyph inside that term. */
function termRects(card, L) {
  const found = {};
  const hits = [...card.el.querySelectorAll(".am-work.is-live .am-hit[data-key]")];
  for (const t of A.allTerms(card.equation)) {
    const ids = new Set();
    let sq = false;
    A.walk(t, (n) => {
      ids.add(n.id);
      if (n.kind === "pow" && n.b?.kind === "var" && n.b.name === L) sq = true;
    });
    const which = !A.varsIn(t).includes(L) ? "c" : sq ? "a" : "b";
    if (found[which]) continue;
    const boxes = hits.filter((h) => ids.has(h.dataset.key.split("#")[0])).map((h) => h.getBoundingClientRect());
    if (!boxes.length) continue;
    const left = Math.min(...boxes.map((b) => b.left)), top = Math.min(...boxes.map((b) => b.top));
    const right = Math.max(...boxes.map((b) => b.right)), bottom = Math.max(...boxes.map((b) => b.bottom));
    found[which] = { left, top, right, bottom, width: right - left, height: bottom - top };
  }
  return found;
}

/** Put the formula on a card of its own under the equation, a, b and c in. */
function useFormula(card, offer) {
  menu.close();
  const { formula, quad } = offer;
  const need = Object.keys(formula.letters || {}).filter((k) => k in quad.exact);
  const given = Object.fromEntries(need.map((k) => [k, quad.exact[k]]));
  // the answer is written in the equation's own letter, when that letter is free
  let src = formula.eq;
  if (formula.find === "x" && quad.L !== "x" && !["a", "b", "c"].includes(quad.L)) src = src.replace(/\bx\b/g, quad.L);
  let eq;
  try { eq = parse(src); } catch { return say("That formula could not be written out here.", "no"); }
  const rects = termRects(card, quad.L);
  const lineBox = inkOf(card.el)?.getBoundingClientRect();
  card.clearPick();
  addCard(eq, {
    given, find: formula.find === "x" ? quad.L : formula.find, title: `${formula.name} for ${card.name}`, from: [card],
    // each number leaves the term it belongs to and lands on its own chip
    labels: (made) => need.map((k) => ({
      text: `${k} = ${R.toText(quad.exact[k])}`,
      from: rects[k] || lineBox,
      toEl: [...made.el.querySelectorAll(".am-card__value")].find((v) => v.textContent.trim().startsWith(`${k} =`)) || null,
    })),
  });
  say(`${formula.name}: ${need.join(", ")} came from ${pretty(card.name)} — tap a letter to put its number in.`, "ok");
}

/** "Use x = 3 from E₂": the value is seen to leave the card that solved it first. */
async function carryAcross(card, picked, offer) {
  menu.close();
  const from = inkOf(offer.fromCard.el)?.getBoundingClientRect();
  const to = card.el.querySelector(`.am-work.is-live .am-hit[data-key="${picked}"]`)?.getBoundingClientRect() || card.rectFor(picked);
  await flyLabel(offer.mark, from, to, card.el);
  const result = card.useFromElsewhere(offer.letter, offer.value, offer.expr, offer.others);
  if (result.refused) return say(`I will not do that — ${result.refused}.`, "no");
  say(result.note, "ok");
  revealCard(card.el);
}

/** A card's box on the sheet. offsetWidth/Height are the card's own pixels,
    untouched by the canvas zoom — the same space its left/top are written in. */
const boxOf = (c) => ({
  x: parseFloat(c.el.style.left), y: parseFloat(c.el.style.top),
  w: c.el.offsetWidth, h: c.el.offsetHeight,
});

/** `from`: the cards this one was made from (E_1 − E_2, a matrix of linked
    equations). It goes directly under them, and they stay in view with it. */
function addCard(eq, { given = null, title = "", find = "", name = "", uid = null, from = null, beside = null, labels = null, fly = true, build = null } = {}) {
  const sources = (from || []).filter((c) => cards.includes(c));
  const spot = (beside && spotBeside(beside))
    || (sources.length ? canvas.spotBelow(sources.map(boxOf), cards.map(boxOf)) : canvas.freeSpot(cards.map(boxOf)));

  const card = createCard(eq, {
    x: spot.x, y: spot.y, given, title, find, name: name || nextName(), uid,
    fitInk: inkRoom(),
    onGiven: (self, letter, value, why) => {
      if (why) return say(why, "no");
      say(`${letter} is now ${R.toText(value)} — the working starts again from the formula.`, "ok");
    },
    onPick: (picked, self) => {
      // Only one card can hold the menu at a time.
      for (const other of cards) if (other !== self) other.clearPick();
      active = self;
      // The card being worked on is the one that stands out; the rest go quiet.
      for (const c of cards) c.el.classList.toggle("is-active", c === self);
      // Cards grow downward as the working piles up, so one will eventually
      // reach under its neighbour. Touching a card brings it to the top of the
      // pile, which is what stops that mattering.
      if (picked) canvas.raise(self.el);
      if (picked) { openMenuFor(self); if (!coach?.touring) hintOnce(); } else menu.close();
      coach?.onPick(self, picked);
    },
    onChange: (self) => { if (self.picked) openMenuFor(self); else menu.close(); },
    onEdit: (key, self) => startEdit(self, key),
    onLinkStart: (self, e) => wires.begin(self, e),
    onCopyLines: copyLines,
    onRename: (want, self) => rename(self, want),
    // Lines pile up under the one being worked: follow them down.
    onGrow: (self) => { requestAnimationFrame(() => { revealCard(self.el); menu.reposition(); }); coach?.onGrow(self); },
    onGesture: (offer, self) => {
      if (offer.cards) return splitInto(self, offer);
      if (offer.needsInput) return offer.op === "eq" ? startOperate(self) : startBothSides(self, offer.op);
      const result = self.apply(offer);
      menu.close();
      if (result.refused) return say(`I will not do that — ${result.refused}.`, "no");
      say(result.note, "ok");
      revealCard(self.el);
    },
    onRemove: (self) => {
      wires?.removeCard(self); queueMicrotask(() => tablePanel?.refresh());
      cards = cards.filter((c) => c !== self);
      if (active === self) { active = null; menu.close(); }
      countUp();
      syncNames();
    },
  });

  cards.push(card);
  // "These two go together" is for equations you put down, not one made from them.
  if (!sources.length) coach?.onCard(card);
  wires?.track(card);
  syncNames();
  tablePanel?.refresh();
  canvas.add(card.el);
  countUp();
  if (sources.length) {
    canvas.revealGroup(card.el, [...(beside ? [beside.el] : []), ...sources.map((c) => c.el)], { bottomInset: barInset(), rightInset: botInset(), leftInset: railInset() });
    // built out of the cards it came from, in sight: never just dropped there
    // — two equations combined, side by side and in order; anything else, whole
    if (fly && !(build && assemble(card.el, build.parts, build.signs))) flyInto(card.el, sources.map((c) => c.el), { labels: labels ? labels(card) : [] });
    // what was just made is what is worked on next
    active = card;
    for (const c of cards) c.el.classList.toggle("is-active", c === card);
  }
  // A new problem: everything in sight if that still reads; else just this one.
  else if (!(cards.length > 1 && canvas.fitAll(cards.map((c) => c.el), { bottomInset: barInset(), rightInset: botInset(), leftInset: railInset(), least: 0.6 }))) revealCard(card.el);
  return card;
}

/* ── Mounting ─────────────────────────────────────────────────────────────── */
/**
 * Build the workspace into `frame` and wire it up.
 *
 * The frame is filled from the one shell template unless it is already built,
 * so a page may lay the markup out itself and still get the same wiring.
 */
/* ── One tooltip ────────────────────────────────────────────────────────────
   Everything on this page that explains itself does it in the site's own
   tooltip (utils/components/tooltip.js) — never the browser's. Cards, chips,
   keys, notes and the live panel are made all the time and many carry a
   `title`, so a watcher turns each one into the house tip as it appears. */
function oneTooltip() {
  mountTooltips();
  const convert = (node) => {
    if (!(node instanceof Element) || !node.hasAttribute("title") || node.closest("svg")) return;
    const words = node.getAttribute("title");
    if (words) setTip(node, words);
    else node.removeAttribute("title");
  };
  document.querySelectorAll("[title]").forEach(convert);
  new MutationObserver((changes) => {
    for (const c of changes) {
      if (c.type === "attributes") convert(c.target);
      else c.addedNodes.forEach((n) => { if (n instanceof Element) { convert(n); n.querySelectorAll?.("[title]").forEach(convert); } });
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["title"] });
}

export async function mountAlgebraMoves(frame, { drawer = true } = {}) {
  root = frame;
  frameEl = frame;
  oneTooltip();
  if (!frame.querySelector(".am-canvas")) frame.innerHTML = shellHTML();

  const paint = $(".am-paint");
  if (paint) paint.innerHTML = heroPaint();

  // The font landing after the page was built (it can be slow): measure again.
  window.addEventListener("am-font-ready", () => { for (const c of cards) c.relook(); keypad?.redraw?.(); });
  // Every width in the layout comes from measuring this font. Measure before it
  // has loaded and the whole equation is set to the fallback's metrics.
  await fontReady();

  canvas = createCanvas($("#am-canvas"));
  // The sheet pans by its own transform and nothing here scrolls; but focusing a
  // key in the drawer below the edge makes the browser scroll it anyway, which
  // left the top of the page (and the Combine panel) out of sight.
  for (const el of [frame, $("#am-canvas")]) el.addEventListener("scroll", () => { el.scrollTop = 0; el.scrollLeft = 0; });
  wires = createWires({ canvas, host: frame, cardsOf: () => cards, onAct: wireAction });
  combinePanel = createCombinePanel({
    host: frame,
    eqText: (c) => plain(c.equation),
    preview(src) {
      syncNames();
      try { const root = parse(src); return combinedEquation(root.e || root); }
      catch { return { refused: "that could not be read" }; }
    },
    apply(card, src, signs) {
      syncNames();
      const root = parse(src);
      const r = combine(card, root.e || root, src, signs);
      if (!r.refused) say(r.note, "ok");
      return r;
    },
  });
  menu = createMenu(frame);
  // Escape put the menu away: let go of the glyph that opened it, too.
  menu.el.addEventListener("am-menu-dismiss", () => { for (const c of cards) c.clearPick(); });
  canvas.onMove(() => menu.reposition());

  keypad = createKeypad($("#am-keypad"), {
    relations: "ineq",                // < > ≤ ≥ are real here: they make the line an inequality
    onSubmit: (eq, src, given, find) => {
      // The free demo: the walk-through and a few problems of your own.
      if (isDemo() && ++demoTyped > DEMO_PROBLEMS) {
        closeDrawer();
        coach?.demoOver();
        return;
      }
      addCard(eq, { given, find });
      say(
        given
          ? `${plain(eq)} is on the canvas — tap a letter to put its number in.`
          : `${plain(eq)} is on the canvas.`,
        "ok"
      );
      closeDrawer();
    },
  });

  // Inside a workbook there is no page rail to hang the book on, so the
  // canvas's own rail carries a key for it.
  if (!drawer) {
    const pinKey = $("#am-pinkey");
    pinKey.hidden = false;
    pinKey.addEventListener("click", () => pinNote());
    const key = $("#am-book");
    key.hidden = false;
    key.addEventListener("click", async () => {
      const { openPanel, needCss } = await import("/utils/components/workbook/panels.js");
      needCss("/utils/components/workbook.css");
      const panel = openPanel({ title: "Formula book", size: { w: 460, h: 560 } });
      mountFormulaBook(panel.body);
    });
  }

  wireTabs();


  // Tapping bare paper puts the menu away.
  $("#am-canvas").addEventListener("click", (e) => {
    if (e.target.closest(".am-card")) return;
    for (const c of cards) c.clearPick();
    menu.close();
  });

  $("#am-add").addEventListener("click", () => openDrawer());

  /* The guides on the canvas (coach.js): a first-visit walk-through, the bulb,
     "these two go together", and the checked answer at the end. */
  coach = createCoach({
    frame,
    api: {
      cards: () => cards,
      active: () => active,
      say,
      menuEl: menu.el,
      closeDrawer,
      openCombine,
      removeCard: (c) => c.el.querySelector('[data-act="close"]')?.click(),
      reveal: (el) => revealCard(el),
      /** Make an offered move, whichever sort it is, as the menu would. */
      play: (card, offer) => {
        if (offer.cards) return splitInto(card, offer);
        const r = card.apply(offer);
        menu.close();
        say(r.refused ? `I will not do that — ${r.refused}.` : r.note, r.refused ? "no" : "ok");
      },
      addProblem: (src) => {
        try { return addCard(parse(src), {}); } catch { return null; }
      },
    },
  });
  $("#am-hint")?.addEventListener("click", () => coach.hint());
  tablePanel = createTablePanel({ cards: () => cards, active: () => active, linked: (c) => wires.ordered(c), pretty, say });
  $("#am-table")?.addEventListener("click", () => tablePanel.open());
  $("#am-tour")?.addEventListener("click", () => coach.startTour());
  // A demo starts with the walk-through; a first visit is offered it.
  const demoStart = () => { if (!cards.length) coach.startTour(); };
  if (isDemo()) setTimeout(demoStart, 900);
  else {
    window.addEventListener("pp-demo", () => setTimeout(demoStart, 600), { once: true });
    setTimeout(() => { if (!isDemo()) coach.welcome(); }, 900);
  }
  $("#am-golive")?.addEventListener("click", () => liveNow().host());
  // · or × between factors: a choice kept on this machine, applied to every line.
  // Factor fractions automatically — off until it is switched on; kept on this machine.
  const factorBtn = $("#am-autofactor");
  if (factorBtn) {
    let on = false;
    try { on = localStorage.getItem("am-autofactor") === "1"; } catch { /* storage off */ }
    const showFactor = () => {
      setAutoFactor(on);
      factorBtn.setAttribute("aria-pressed", String(on));
      factorBtn.dataset.tip = `Factor fractions automatically: ${on ? "on" : "off"}`;
    };
    showFactor();
    factorBtn.addEventListener("click", () => {
      on = !on;
      try { localStorage.setItem("am-autofactor", on ? "1" : "0"); } catch { /* not kept */ }
      showFactor();
      say(on ? "Fractions are factored for you: top and bottom, then what matches cancels." : "Fractions are left as they are until you factor them.", "ok");
    });
  }
  const timesBtn = $("#am-times");
  const showTimes = () => {
    const sign = timesSign();
    timesBtn.querySelector(".am-times__sign").textContent = sign;
    timesBtn.setAttribute("aria-pressed", String(sign === "×"));
  };
  showTimes();
  timesBtn.addEventListener("click", () => {
    setTimesSign(timesSign() === "×" ? "·" : "×");
    showTimes();
    for (const c of cards) c.relook();
    keypad?.redraw?.();
    say(timesSign() === "×" ? "Multiplication is drawn with × now." : "Multiplication is drawn with a dot now.", "ok");
  });
  // Opened from a host's link: join their lesson. Otherwise the board comes
  // back as it was left.
  const joining = new URLSearchParams(location.search).get("live");
  if (joining) setTimeout(() => liveNow().joinAs(joining.toUpperCase()), 0);
  else restoreBoard();
  keepBoard();
  // Several canvases: the shelf puts this board away and brings another out.
  const shelfBtn = $("#am-canvases");
  if (shelfBtn) createCanvasShelf({
    button: shelfBtn,
    key: `am:${location.pathname}`,
    capture: () => liveCtx().items(),
    restore: (data) => { loadBoard(data); say("Back on this canvas.", "ok"); },
    blank: () => { loadBoard(null); say("A clean canvas. Your other one is kept: the canvases button brings it back.", "ok"); },
    canSwitch: () => !live?.live,
  });
  // PrepBot's corner: checked as the sheet moves, and a few times a second for
  // everything else that can grow into it (a card's new line, the keypad, a panel).
  canvas.onMove(dockBot);
  addEventListener("resize", dockBot);
  setInterval(dockBot, 400);
  $("#am-drawer-close").addEventListener("click", () => closeDrawer());
  $("#am-zoom-in").addEventListener("click", () => canvas.zoomBy(1.25));
  $("#am-zoom-out").addEventListener("click", () => canvas.zoomBy(0.8));
  $("#am-zoom-reset").addEventListener("click", () => canvas.fitAll(cards.map((c) => c.el), { bottomInset: barInset(), rightInset: botInset(), leftInset: railInset(), least: 0 }));
  wireFullScreen();

  $("#am-work").addEventListener("click", () => {
    if (!active) return say("Tap a problem first.");
    const worked = solve(active.equation, { given: active.given });
    if (!worked.solved) return say(worked.stuck || "I could not finish that one.", "no");
    const left = worked.steps.length - 1;
    if (left === 0) return say("That one is already finished.", "ok");
    const end = worked.steps[worked.steps.length - 1].equation;
    say(`${left} more ${left === 1 ? "step" : "steps"} to ${end}.`, "ok");
  });

  /* ── THE KEYBOARD ─────────────────────────────────────────────────────
     Taken while the workspace was the last thing pressed (it can sit in a panel
     beside other things). Not while typing — there the keys belong to the box.
       Tab / Shift+Tab   pick the next / previous term of the card being worked
                         (it opens that term's moves, as a tap does)
       1 – 9             do that move from the moves showing
       ← →               step between the moves showing (Enter does the one lit)
       N  a new problem  ·  W  how many steps are left  ·  + − 0  zoom in, out, back
       Ctrl+Z / Ctrl+Y   a step back / forward  ·  Esc  close the moves  ·  ?  the keys */
  let armed = !frame.closest(".wb-panel"); // on its own page the workspace is the page
  document.addEventListener("pointerdown", (e) => { armed = frame.contains(e.target) || (!frame.closest(".wb-panel") && !e.target.closest?.(".wb-panel, .wb-tools")); }, true);
  let termAt = -1;
  document.addEventListener("keydown", (e) => {
    if (!armed || !frame.isConnected) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const typing = e.target.closest?.("input, textarea, [contenteditable='true'], [contenteditable='']");
    if (typing) return;
    const k = e.key;
    const moves = [...(menu?.el?.querySelectorAll(".am-move") || [])].filter(() => !menu.el.hidden);
    const done = () => { e.preventDefault(); e.stopPropagation(); };
    if (k === "?") { done(); say("Keys: Tab pick a term · 1–9 do a move · ← → choose a move, Enter does it · N new problem · W steps left · + − 0 zoom · Ctrl+Z back · Ctrl+Y forward · Esc close"); return; }
    if (moves.length && /^[1-9]$/.test(k) && moves[Number(k) - 1]) { done(); moves[Number(k) - 1].click(); return; }
    if (moves.length && (k === "ArrowRight" || k === "ArrowLeft")) {
      done();
      const i = moves.indexOf(document.activeElement);
      const next = moves[(i + (k === "ArrowRight" ? 1 : -1) + moves.length) % moves.length];
      next.focus();
      return;
    }
    if (k === "Tab") {
      const card = active && cards.includes(active) ? active : cards[cards.length - 1];
      const hits = card ? [...card.el.querySelectorAll(".am-hit")] : [];
      if (!hits.length) return;
      done();
      termAt = (termAt + (e.shiftKey ? -1 : 1) + hits.length) % hits.length;
      const hit = hits[termAt];
      /* the same click a tap makes: it picks the term and offers its moves */
      hit.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      return;
    }
    const lower = k.toLowerCase();
    if (lower === "n") { done(); $("#am-add")?.click(); return; }
    if (lower === "w") { done(); $("#am-work")?.click(); return; }
    if (k === "+" || k === "=") { done(); $("#am-zoom-in")?.click(); return; }
    if (k === "-" || k === "_") { done(); $("#am-zoom-out")?.click(); return; }
    if (k === "0") { done(); $("#am-zoom-reset")?.click(); }
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { menu.close(); closeDrawer(); }
    /* Ctrl+Z steps the card being worked back a line, Ctrl+Y (or
       Ctrl+Shift+Z) puts it forward again — the card's own arrows. Not while
       typing: there, the keys belong to the box being typed in. */
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const typing = e.target.closest?.("input, textarea, [contenteditable='true'], [contenteditable='']");
    if (typing) return;
    const k = e.key.toLowerCase();
    const card = active && cards.includes(active) ? active : cards[cards.length - 1];
    if (!card) return;
    if (k === "z" && !e.shiftKey) { e.preventDefault(); menu.close(); card.stepBack(); say("A step back.", "ok"); }
    else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); menu.close(); card.stepForward(); say("A step forward again.", "ok"); }
  });

  // A clean slate: the canvas starts empty, and the first card is the
  // student's own.
  canvas.reset();
  countUp();
  /* On its own page the keypad is the first thing to do, so it opens with the
     page. In a panel the canvas is small and the drawer would fill it, so it
     waits to be asked for. */
  if (drawer) openDrawer();

  /* On its own page, this wants to fill the screen without being asked — but
     the Fullscreen API needs a user gesture almost everywhere, and loading a
     page is not one. Trying here catches the browsers that allow it anyway;
     the one-off listener catches everyone else on the very first tap, which
     IS the gesture the API was waiting for. Never fires twice, and never
     fires at all in the workbook sidebar's panel, which is not meant to take
     over the window. */
  if (drawer) {
    const tryFullscreen = () => {
      if (fullNow()) return;
      (frameEl.requestFullscreen?.() ?? frameEl.webkitRequestFullscreen?.())?.catch?.(() => {});
    };
    tryFullscreen();
    document.addEventListener("pointerdown", tryFullscreen, { once: true, capture: true });
  }
}

/* ── The two ways in ──────────────────────────────────────────────
   Type your own, or take a formula off the shelf. The panes are hidden rather
   than unbuilt, so the keypad keeps its caret and the formula form keeps what
   was typed into it while you look at the other one. */
let showPane = () => {};
function wireTabs() {
  const tabs = [...root.querySelectorAll(".am-tab")];
  const show = (which) => {
    for (const tab of tabs) {
      const on = tab.dataset.pane === which;
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-selected", String(on));
      $(`#am-pane-${tab.dataset.pane}`).hidden = !on;
    }
    if (which === "type") keypad?.focus();
  };
  for (const tab of tabs) tab.addEventListener("click", () => show(tab.dataset.pane));
  showPane = show;
}

/* ── Filling the screen ─────────────────────────────────────────────────────
   The FRAME goes fullscreen, not the document: the rail, the drawer and the
   menu of moves are all inside it, so they come along and keep working. The nav
   does not, which is the point — an endless sheet wants the whole window. */
const EXPAND = '<path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/>';
const SHRINK = '<path d="M9 4v4a1 1 0 0 1-1 1H4M15 4v4a1 1 0 0 0 1 1h4M9 20v-4a1 1 0 0 0-1-1H4M15 20v-4a1 1 0 0 1 1-1h4"/>';

const fullNow = () => document.fullscreenElement || document.webkitFullscreenElement;

function wireFullScreen() {
  const btn = $("#am-full");
  const frame = frameEl;
  if (!btn || !frame) return;

  // Nothing here can promise fullscreen: an iframe without `allowfullscreen`,
  // and iPhone Safari, both refuse it outright. Take the button away rather
  // than leave one that does nothing when pressed.
  if (!(frame.requestFullscreen || frame.webkitRequestFullscreen)) { btn.hidden = true; return; }

  btn.addEventListener("click", async () => {
    try {
      if (fullNow()) await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.());
      else await (frame.requestFullscreen?.() ?? frame.webkitRequestFullscreen?.());
    } catch {
      say("This browser will not let the page fill the screen.", "no");
    }
  });

  const sync = () => {
    const on = !!fullNow();
    btn.querySelector("svg").innerHTML = on ? SHRINK : EXPAND;
    btn.title = on ? "Back to the page" : "Fill the screen";
    btn.setAttribute("aria-label", btn.title);
    btn.setAttribute("aria-pressed", String(on));
    // Every position on the canvas is measured off the frame, and the frame
    // just changed size under everything. The menu FOLLOWS rather than closing:
    // the first tap on the page is also what fills the screen, and closing here
    // threw away the very menu that tap had just opened.
    canvas.reset();
    // Re-centring goes back to the origin, which can leave the card being
    // worked on off the edge — bring it back before the menu follows it.
    if (active) revealCard(active.el);
    menu.reposition();
    requestAnimationFrame(() => menu.reposition());
  };
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
}

/* ── PrepBot keeps clear ─────────────────────────────────────────────────────
   PrepBot's launcher sits fixed in the bottom-right corner, which is exactly
   where the keypad, a growing card and a new result land. While the student is
   busy — the keypad open, a move being chosen, two equations being combined —
   it does not pipe up (prepbot.js asks quiet()), and whenever its corner would
   cover any of that it tucks itself half off the edge, still there to tap. */
export function botQuiet() {
  if (!canvas) return false;
  return !!($("#am-drawer")?.classList.contains("is-open") || active?.picked || combinePanel?.isOpen || !menu?.el.hidden || frameEl?.querySelector(".am-coach:not([hidden])"));
}
let dockQueued = false;
function dockBot() {
  if (dockQueued) return;
  dockQueued = true;
  requestAnimationFrame(() => {
    dockQueued = false;
    if (!frameEl?.isConnected) return;
    // Where the launcher lives when it is NOT tucked away (prepbotcss.js): its
    // own rect would chase itself once it moves.
    const W = innerWidth, H = innerHeight, small = W <= 600;
    const zone = { left: W - (small ? 92 : 112), top: H - (small ? 96 : 118), right: W, bottom: H };
    const hits = (r) => r.width && r.height && r.left < zone.right && r.right > zone.left && r.top < zone.bottom && r.bottom > zone.top;
    const busy = [
      $("#am-drawer.is-open"), combinePanel?.isOpen && root.querySelector(".am-comb"),
      menu && !menu.el.hidden && menu.el, ...cards.map((c) => c.el),
    ].filter(Boolean);
    const cover = busy.some((e) => hits(e.getBoundingClientRect()));
    document.documentElement.classList.toggle("am-bot-docked", cover);
    document.documentElement.classList.toggle("am-bot-quiet", botQuiet());
    // the keypad or the Combine panel open: on a phone the tool rail slides off
    document.documentElement.classList.toggle("am-busy", !!($("#am-drawer.is-open") || combinePanel?.isOpen));
  });
}

/* ── The keypad drawer ──────────────────────────────────────────────────────
   A shut drawer is slid off the bottom of the frame rather than removed, so it
   can come back with an animation — which leaves the keys and the line still in
   the tab order, and tabbing lands you in a keypad nobody can see. `inert` takes
   the whole thing out of reach without touching the transform. */
function openDrawer() {
  queueMicrotask(dockBot);
  const drawer = $("#am-drawer");
  drawer.classList.add("is-open");
  drawer.inert = false;
  $("#am-add").setAttribute("aria-expanded", "true");
  if (!$("#am-pane-type").hidden) keypad?.focus();
}
function closeDrawer() {
  queueMicrotask(dockBot);
  // Walking away from a "both sides" keypad abandons it.
  if (keypad?.mode) keypad.setMode(null);
  const drawer = $("#am-drawer");
  drawer.classList.remove("is-open");
  drawer.inert = true;
  $("#am-add").setAttribute("aria-expanded", "false");
}
