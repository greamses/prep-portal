/* ============================================================================
   TWO OF PREPBOT'S LESSONS: a shop bill, and the box method for ratios
   ----------------------------------------------------------------------------
   Both play on the shared teacher's TV (mental-math/shared/prepbot-tv.js) and
   are built from the same kit as the division and algebra films (vedic
   explain.js `tile`, `art`, `acts`): a scene is written in hundredths of the
   screen, and every step first LAYS the screen as it stood before it and then
   plays only its own change, so stepping back or skipping lands exactly where
   it should.

   (There was a shop-bill film here too. It is gone: the Toy Shop teaches that
   one by PREPBOT WORKING THE REAL SHOP — pressing its buttons, opening its
   calculator, typing in its boxes — which teaches where things are as well as
   what order they come in. See toy-shop/js/guide.js.)

   THE BOX METHOD is the one picture that answers every sharing question. A
   ratio is not two numbers, it is a number of BOXES; count them, find what
   one box is worth, and multiply back up. Once the boxes are drawn, "how much
   does each get", "how much more does one get" and "what is the whole" are
   all the same drawing read three ways — which is why it is worth drawing.

   The strip and the TV plumbing live here once and serve both, rather than
   being copied per lesson the way the algebra films copy it.
   ========================================================================== */

import { tile, art, acts, PLAY } from "/prep-math/activity/vedic-maths-workbook/js/explain.js";
import { ICON_PREPBOT } from "/prep-math/mental-math/shared/icons.js";
import { needCss } from "./panels.js";
/* the card's own place tints and column headings, so the film and the card
   never disagree about what a place is worth */
import { placeFill, worthOf } from "./shift.js";
/* the workbook's own bar-model drawing, so the film and the paper cannot
   disagree about what one looks like (ch 9, and its brace rule) */
import { barSetup, barParts, barMissing, barMoney, barFractions } from "./bar-films.js";
import { fracLike, fracEqual, fracUnlike, fracMixed } from "./fraction-films.js";
import { ctxInference, ctxDefinition, ctxExample, ctxAntonym, ctxSynonym } from "./context-films.js";
import { loss25, score80, score90, profit20, ps4Loss, bikeProfit20, bikeProfit10, shoeDiscount, withdraw10, pagesLeft, hatProfit30, decrease15 } from "./cbt-films.js";
import { stairs24, sum200, odd29, odd21, stairRows37, series123 } from "./cbt-shapes.js";
import { share600Idowu, share600Kehinde, share4000, share45000, ratio45sum135, angles1234, boys34, girls35, ratio35small45 } from "./cbt-ratio.js";
import { ratioWhat, ratioParts, ratioCompound } from "./ratio-intro.js";
import { pctWhat, pctChange } from "./percent-intro.js";
import { quadFormula } from "./algebra-films.js";
import { simEq } from "./simeq-films.js";
import { tourStep } from "/tools/tour/tour.js";
import { pctKwPart, pctKwAdd, pctKwAway, pctKwOut, pctKwWhole } from "./pct-keywords.js";
import { geoTwoCircles } from "./geo-films.js";
import { classBoys } from "./class-films.js";
import { sorCount, sorPlace, sorSimple, sorFives, sorSmall, sorBig, sorMulti, sorAnzan, sorTimes1, sorTimes2 } from "./soroban-films.js";
import { seqRule, seqNth, seqSum, seqNext17, seqNext36, seqMissing, seqWrong, seqTimes2, seqSum10106, seqSumOdd33, seqAlternating, seqTwoSeries, seqLetters } from "./seq-films.js";
import { avgMean, avgMMR, avgTotals, avgThirteenth, avgSixth, avgGrandfather, avgSwap, avgGroups, avgMedianMode, avgMeanMedian, avgRangeMode } from "./average-films.js";
import { ratioSquareCube, ratioPerimeter, ratioArea, ratioVolume, ratioAges } from "./ratio-shapes.js";
import { discount35, alloy26 } from "./cbt-percent1.js";

/* The strip's dress. A page that is not a workbook does not link video.css,
   and an unstyled strip is not merely plain — it is invisible, which is how
   the Toy Shop first shipped it. The module brings its own. */
needCss("/utils/components/workbook/video.css");

import { down, num, esc, INK, BOTTOM } from "./video-kit.js";

/** What opens a lesson: PrepBot and a play button; the name is the tooltip. */
export const lessonStrip = (kind, label) =>
  `<div class="vm-video vm-video--icon has-video" data-tvlesson="${esc(kind)}" data-title="${esc(label)}" tabindex="0" `
  + `aria-label="Watch PrepBot explain: ${esc(label)}" title="Watch PrepBot explain: ${esc(label)}">`
  + `<span class="vm-video__bot">${ICON_PREPBOT}</span>`
  + `<span class="vm-video__go">${PLAY}</span></div>`;

/* the screen's own measures, shared with the other films (./video-kit.js) */


const money = (n) => n.toFixed(2);

/* ═══ the box method for ratios ════════════════════════════════════════════*/

const BOX = (fill, label) =>
  `<svg viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" fill="${fill}" stroke="${INK}" stroke-width="5"/>`
  + (label ? `<text x="50" y="54" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace"`
    + ` font-size="38" font-weight="800" fill="${INK}">${label}</text>` : "")
  + `</svg>`;

const BRACE = (w) =>
  `<svg viewBox="0 0 ${w} 20" preserveAspectRatio="none">`
  + `<path d="M2 2v7a5 5 0 0 0 5 5h${w / 2 - 14}a5 5 0 0 1 5 5a5 5 0 0 1 5-5h${w / 2 - 14}a5 5 0 0 0 5-5V2"`
  + ` fill="none" stroke="${INK}" stroke-width="3"/></svg>`;

function ratioScene() {
  const p = 4, q = 5;                       // the ratio
  const shares = p + q;                     // 9
  const one = 50;                           // what one box is worth
  const whole = shares * one;               // 450
  const A = "Ada", B = "Bola";

  const W = 7.2;                            // a box, across the screen
  const GAP = 0.9;
  const ROW_A = down(15), ROW_B = down(29);
  const X0 = 10;
  const boxAt = (i) => X0 + W / 2 + i * (W + GAP);

  const aIds = Array.from({ length: p }, (_, i) => `a${i}`);
  const bIds = Array.from({ length: q }, (_, i) => `b${i}`);
  const aFill = Array.from({ length: p }, (_, i) => `af${i}`);
  const bFill = Array.from({ length: q }, (_, i) => `bf${i}`);
  const ALL = ["q", "la", "lb", "count", "brace", "whole", "one", "ta", "tb", "check", "diff",
    ...aIds, ...bIds, ...aFill, ...bFill];

  const build = (stage) => {
    stage.innerHTML = `<div class="vm-tv"></div>`;
    /* the step sticker sits top-left, so the question is set to its right */
    num(stage, "q", `Share ${whole} in the ratio ${p} : ${q}`, 56, down(2.6), 0, 2.6);

    num(stage, "la", A, X0 - 5, ROW_A, 3, 2.6);
    num(stage, "lb", B, X0 - 5, ROW_B, 4, 2.6);
    aIds.forEach((id, i) => art(stage, id, boxAt(i), ROW_A, W, BOX("#bfe3ff", "")));
    bIds.forEach((id, i) => art(stage, id, boxAt(i), ROW_B, W, BOX("#c8f0c0", "")));
    aFill.forEach((id, i) => art(stage, id, boxAt(i), ROW_A, W, BOX("#bfe3ff", String(one))));
    bFill.forEach((id, i) => art(stage, id, boxAt(i), ROW_B, W, BOX("#c8f0c0", String(one))));

    const mid = X0 + (q * (W + GAP)) / 2 - GAP / 2;
    num(stage, "count", `${p} + ${q} = ${shares} boxes`, 74, down(13), 0, 2.9);
    art(stage, "brace", mid, down(39), q * (W + GAP), BRACE(300));
    num(stage, "whole", String(whole), mid, down(46), 2, 3.4);
    num(stage, "one", `${whole} ÷ ${shares} = ${one} a box`, 74, down(21), 1, 2.9);
    num(stage, "ta", `${A}: ${p} × ${one} = ${p * one}`, 74, down(29), 3, 2.9);
    num(stage, "tb", `${B}: ${q} × ${one} = ${q * one}`, 74, down(36), 4, 2.9);
    num(stage, "check", `${p * one} + ${q * one} = ${whole} ✓`, 74, down(43), 2, 2.7);
    /* bottom-right is PrepBot's corner; this goes under the brace instead */
    num(stage, "diff", `one box more = ${one}`, mid, down(52), 1, 2.7);
  };

  const events = [];
  let on = new Set();
  const push = (say, { show = [], off: gone = [], play = () => {} } = {}) => {
    const before = new Set(on);
    show.forEach((id) => on.add(id));
    gone.forEach((id) => on.delete(id));
    events.push({ say, before, show, play });
  };

  push(`${A} and ${B} are to share ${whole} in the ratio ${p} to ${q}. `
    + `Here is the thing to understand first: the ratio does NOT say ${A} gets ${p}. It says ${A} gets ${p} BOXES.`,
    { show: ["q"] });
  push(`So draw them. ${p} boxes for ${A} — all exactly the same size, because every box is worth the same.`,
    { show: ["la", ...aIds], play: (S) => aIds.forEach((id, i) => S.pop(id, 0.3 + i * 0.16)) });
  push(`And ${q} boxes for ${B}. Same size again. The picture is the ratio.`,
    { show: ["lb", ...bIds], play: (S) => bIds.forEach((id, i) => S.pop(id, 0.3 + i * 0.16)) });
  push(`Now count every box on the page: ${p} and ${q} is ${shares}. Nine boxes between them.`,
    { show: ["count"], play: (S) => [...aIds, ...bIds].forEach((id, i) => S.pulse(id, 0.2 + i * 0.1)) });
  push(`And all ${shares} of those boxes TOGETHER are the whole ${whole}. That is the sentence the picture gives you, and it is the one worth writing down.`,
    { show: ["brace", "whole"] });
  push(`So one box is ${whole} shared into ${shares}: ${whole} ÷ ${shares} = ${one}. `
    + "Finding one box is the whole method — everything else is multiplying.",
    { show: ["one"], play: (S) => S.pulse("one", 0.4) });
  push(`Write ${one} in every box, so you can see it.`,
    { show: [...aFill, ...bFill], off: [...aIds, ...bIds],
      play: (S) => [...aFill, ...bFill].forEach((id, i) => S.pop(id, 0.2 + i * 0.12)) });
  push(`${A} has ${p} boxes, and each is ${one}: ${p} × ${one} = ${p * one}.`,
    { show: ["ta"], play: (S) => aFill.forEach((id, i) => S.pulse(id, 0.2 + i * 0.12)) });
  push(`${B} has ${q}: ${q} × ${one} = ${q * one}.`,
    { show: ["tb"], play: (S) => bFill.forEach((id, i) => S.pulse(id, 0.2 + i * 0.12)) });
  push(`Check it, every time: ${p * one} and ${q * one} is ${whole} — the amount you started with. If it does not come back, one box was wrong.`,
    { show: ["check"], play: (S) => S.pulse("check", 0.4) });
  push(`And now the picture answers questions it was not asked. "How much MORE does ${B} get?" `
    + `Look: ${B} has one box more than ${A}. One box is ${one}. You do not work it out again.`,
    { show: ["diff"], play: (S) => { S.pulse(bFill[q - 1], 0.3); S.pulse("diff", 0.6); } });
  push("That is the box method, and it is the same three moves every time. "
    + "Turn the ratio into boxes. Find what ONE box is worth. Multiply back up — and check.",
    { play: (S) => { S.pulse("count", 0.2); S.pulse("one", 0.5); S.pulse("check", 0.8); } });

  const lay = (S, set) => ALL.forEach((id) => S.put(id, { on: set.has(id) ? 1 : 0 }));
  const steps = events.map((ev) => ({
    say: ev.say,
    show(stage, how) {
      const S = acts(stage, how.gsap, how.instant);
      lay(S, ev.before);
      ev.show.forEach((id, j) => { if (!ev.before.has(id)) S.pop(id, 0.3 + j * 0.14); });
      ev.play(S);
    },
  }));
  return { build, steps };
}

/* ═══ the digit shift: × and ÷ by a power of ten ═══════════════════════════
   The card's own lesson (utils/components/workbook/shift.js), moving. The one
   thing it is for is that THE POINT DOES NOT MOVE. "Move the point two
   places" is how most of us were taught and it is the wrong way round: the
   point belongs to the paper, not to the number. A figure is worth ten times
   more one place to the left because that is what a place IS — so the figures
   are what travel, and the film shows them travelling.
   ------------------------------------------------------------------------*/

function shiftScene() {
  const COLS = 7;                          // 1000 down to 0.001
  const W = 10.6;
  const X0 = 14;
  const colX = (i) => X0 + i * W;
  const placeOf = (i) => 3 - i;            // column 3 is the units
  const colOfPlace = (p) => 3 - p;
  const ROW = down(22);

  /* the point is nailed between the units and the tenths, for ever */
  const POINT_X = (colX(3) + colX(4)) / 2;

  /* 3.45 — the figure, and the place it starts in */
  const FIGS = [["f3", "3", 0], ["f4", "4", -1], ["f5", "5", -2]];
  const headIds = Array.from({ length: COLS }, (_, i) => `h${i}`);
  const cellIds = Array.from({ length: COLS }, (_, i) => `c${i}`);
  const ALL = ["q", "point", "read", "say", "say2", "hold",
    ...headIds, ...cellIds, ...FIGS.map((f) => f[0])];

  const CELL = (fill) =>
    `<svg viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" fill="${fill}"`
    + ` stroke="${INK}" stroke-width="3" opacity="0.5"/></svg>`;
  const POINT = `<svg viewBox="0 0 20 100"><circle cx="10" cy="76" r="7" fill="#c0453f"/>`
    + `<path d="M10 6v54" stroke="#c0453f" stroke-width="3" stroke-dasharray="6 6"/></svg>`;

  const build = (stage) => {
    stage.innerHTML = `<div class="vm-tv"></div>`;
    num(stage, "q", "3.45 × 100", 50, down(3), 0, 3.4);

    headIds.forEach((id, i) => num(stage, id, worthOf(placeOf(i)), colX(i), down(11), 0, 2.2));
    cellIds.forEach((id, i) => art(stage, id, colX(i), ROW, W, CELL(placeFill(placeOf(i)))));
    FIGS.forEach(([id, d, p]) => num(stage, id, d, colX(colOfPlace(p)), ROW, 0, 5));
    /* the nought that holds an empty place: drawn faint, because it is holding
       the place rather than counting anything */
    num(stage, "hold", "0", colX(3), ROW, 0, 5);

    art(stage, "point", POINT_X, ROW, 1.8, POINT);
    num(stage, "read", "3.45", 50, down(34), 2, 4);
    num(stage, "say", "", 50, down(43), 1, 2.6);
    num(stage, "say2", "", 50, down(50), 3, 2.6);
  };

  const events = [];
  let on = new Set();
  /* where each figure is STANDING at this point in the film, and what the two
     lines under the board say */
  let shift = 0;
  let readText = "3.45";
  let line1 = "";
  let line2 = "";
  let sumText = "3.45 × 100";
  const push = (say, { show = [], off: gone = [], at = shift, read = readText, l1 = line1, l2 = line2,
    q = sumText, play = () => {} } = {}) => {
    const before = new Set(on);
    const beforeShift = shift;
    show.forEach((id) => on.add(id));
    gone.forEach((id) => on.delete(id));
    shift = at; readText = read; line1 = l1; line2 = l2; sumText = q;
    events.push({ say, before, show, play, shift: at, beforeShift, read, l1, l2, q });
  };

  push("Here is a board of places, and a number standing in them: three point four five.",
    { show: [...headIds, ...cellIds, "f3", "f4", "f5", "point", "read"] });
  push("Look at the point. It is part of the BOARD, not part of the number — it is nailed between "
    + "the units and the tenths, and it is not going to move once in this whole film.",
    { play: (S) => S.pulse("point", 0.3) });
  push("We want three point four five times a hundred.", { show: ["q"], play: (S) => S.pulse("q", 0.3) });
  push("A hundred is ten squared — two tens multiplied together. So this is a slide of TWO places.",
    { l1: "100 = 10², so two places", show: ["say"] });
  push("Times means every figure is worth ten times MORE, and worth-ten-times-more is one place to the LEFT. "
    + "So the whole number slides left. One place.",
    { at: 1, read: "34.5", play: (S) => S.pulse("read", 0.9) });
  push("And again. That is two.", { at: 2, read: "345", play: (S) => S.pulse("read", 0.9) });
  push("Read it off the board: three hundred and forty-five. The three is in the hundreds now — "
    + "not because we did anything to it, but because that is where it is STANDING.",
    { l1: "3.45 × 100 = 345", play: (S) => { S.pulse("f3", 0.3); S.pulse("read", 0.7); } });
  push("Nothing was added and nothing was taken away. The figures are the same three figures. "
    + "This is the whole of multiplying by ten, and it is why the answer is never 3.400.",
    { l2: "same figures, different places", show: ["say2"] });

  /* and the other way */
  push("Now the other way. Put it back, and divide by ten instead.",
    { at: 0, read: "3.45", q: "3.45 ÷ 10", l1: "", l2: "",
      play: (S) => S.pulse("q", 0.3) });
  push("Dividing makes every figure worth ten times LESS — so this time they slide to the RIGHT. One place.",
    { at: -1, read: "0.345" });
  push("And look at the units column. It is empty now, and an empty place between the figures and the point "
    + "has to be held — so a nought comes in to hold it.",
    { show: ["hold"], play: (S) => { S.pulse("hold", 0.4); S.dim("hold", 0.55, 1.2); } });
  push("That nought is not a number we invented. It is the place-holder, and it is the one everybody forgets. "
    + "Three point four five divided by ten is nought point three four five.",
    { l1: "3.45 ÷ 10 = 0.345", play: (S) => S.pulse("read", 0.5) });
  push("One last thing. A NEGATIVE power turns the whole thing round: times ten to the minus two is the same "
    + "as divided by a hundred, and it goes right, not left.",
    { l2: "× 10⁻² is ÷ 100 — the other way", play: (S) => S.pulse("say2", 0.4) });
  push("So there are only two things to remember. Times goes LEFT, divide goes RIGHT, and as many places as "
    + "the power says. The point never moves — you do.",
    { play: (S) => { S.pulse("point", 0.3); S.pulse("say", 0.6); } });

  const lay = (S, ev) => {
    ALL.forEach((id) => S.put(id, { on: ev.before.has(id) ? 1 : 0 }));
    /* every figure is PUT in the column it stood in before this step, so a
       step played out of order still starts from the right board */
    FIGS.forEach(([id, , p]) => S.put(id, { x: colX(colOfPlace(p + ev.beforeShift)), y: ROW }));
  };
  const steps = events.map((ev) => ({
    say: ev.say,
    show(stage, how) {
      const S = acts(stage, how.gsap, how.instant);
      lay(S, ev);
      S.put("q", { text: ev.q, on: ev.before.has("q") ? 1 : 0 });
      S.put("read", { text: ev.read });
      S.put("say", { text: ev.l1 });
      S.put("say2", { text: ev.l2 });
      /* the holder nought is drawn FAINT: it is holding the place, not
         counting anything, which is the whole point of it */
      if (ev.before.has("hold")) S.put("hold", { on: 0.5 });
      ev.show.forEach((id, j) => { if (!ev.before.has(id)) S.pop(id, 0.3 + j * 0.06); });
      /* the slide itself: the figures travel, the point does not */
      if (ev.shift !== ev.beforeShift) {
        FIGS.forEach(([id, , p], i) => S.move(id, colX(colOfPlace(p + ev.shift)), ROW, 0.3 + i * 0.1));
      }
      ev.play(S);
    },
  }));
  return { build, steps };
}

/* ═══ opening one ══════════════════════════════════════════════════════════*/

/* The bar model is FIVE films, not one — chapter 9 is five ideas and a child
   after one of them should not have to sit through the other four
   (./bar-films.js). `bar` still answers, as the first of them, so anything
   that linked to the old single film still opens something sensible. */
/** A tour as a film: one step that drives the real site, in a bigger set (so the site shows at its own
    size), from the start so the screen does not change size when the tour begins. */
const tourFilm = (id) => ({
  build(stage) {
    stage.innerHTML = `<div class="vm-tv"></div>`;
    stage.closest(".mm-tv-overlay")?.classList.add("mm-tv-overlay--tour");
  },
  steps: [tourStep(id)],
});

const SCENES = {
  ratio: ratioScene,
  shift: shiftScene,
  "bar-setup": barSetup,
  "bar-parts": barParts,
  "bar-missing": barMissing,
  "bar-money": barMoney,
  "bar-fractions": barFractions,
  bar: barSetup,
  /* chapter 5 is four films of its own: adding fractions is the first place
     where the obvious move is the wrong one (./fraction-films.js) */
  "frac-like": fracLike,
  "frac-equal": fracEqual,
  "frac-unlike": fracUnlike,
  "frac-mixed": fracMixed,
  /* and English: the five ways a sentence tells you what a word means
     (./context-films.js, chapter 2 of the Comprehension Workbook) */
  "ctx-inference": ctxInference,
  "ctx-definition": ctxDefinition,
  "ctx-example": ctxExample,
  "ctx-antonym": ctxAntonym,
  "ctx-synonym": ctxSynonym,
  /* one CBT question each, worked with its own numbers (./cbt-films.js) */
  "loss-25": loss25,
  "score-80": score80,
  "score-90": score90,
  "profit-20": profit20,
  "ps4-loss-20": ps4Loss,
  "bike-profit-20": bikeProfit20,
  "bike-profit-10": bikeProfit10,
  "shoe-discount-20": shoeDiscount,
  "withdraw-10": withdraw10,
  "pages-left-80": pagesLeft,
  "hat-profit-30": hatProfit30,
  "decrease-15": decrease15,
  "stairs-24": stairs24,
  "sum-200": sum200,
  "odd-29": odd29,
  "odd-21": odd21,
  "stair-rows-37": stairRows37,
  "series-123": series123,
  "pct-what": pctWhat,
  "quad-formula": quadFormula,
  "sim-eq": simEq,
  /* A TOUR: PrepBot works the real site inside the TV's screen (tools/tour) — one step that drives
     the page, between the set's own title and practise cards */
  "tour-simeq": () => tourFilm("simeq"),
  "tour-farm": () => tourFilm("farm"),
  "tour-fruit": () => tourFilm("fruit"),
  "tour-graph": () => tourFilm("graph"),
  "seq-rule": seqRule, "seq-nth": seqNth, "seq-sum": seqSum,
  "geo-two-circles": geoTwoCircles,
  "pct-boys": classBoys, "pct-handed": classBoys,
  "sor-count": sorCount, "sor-place": sorPlace, "sor-simple": sorSimple, "sor-fives": sorFives, "sor-small": sorSmall,
  "sor-big": sorBig, "sor-multi": sorMulti, "sor-anzan": sorAnzan, "sor-times1": sorTimes1, "sor-times2": sorTimes2,
  "seq-next-17": seqNext17, "seq-next-36": seqNext36, "seq-missing": seqMissing, "seq-wrong": seqWrong, "seq-x2": seqTimes2,
  "seq-sum-10-106": seqSum10106, "seq-sum-odd-33": seqSumOdd33, "seq-alt": seqAlternating, "seq-two": seqTwoSeries, "seq-letters": seqLetters,
  "avg-mean": avgMean,
  "avg-mmr": avgMMR,
  "avg-totals": avgTotals,
  "avg-13th": avgThirteenth,
  "avg-sixth": avgSixth,
  "avg-grandfather": avgGrandfather,
  "avg-swap": avgSwap,
  "avg-groups": avgGroups,
  "avg-median-mode": avgMedianMode,
  "avg-mean-median": avgMeanMedian,
  "avg-range-mode": avgRangeMode,
  "pct-change": pctChange,
  /* the old single keywords film is five films now (./pct-keywords.js); its id opens the first */
  "pct-traps": pctKwPart,
  "pct-kw-part": pctKwPart, "pct-kw-add": pctKwAdd, "pct-kw-away": pctKwAway, "pct-kw-out": pctKwOut, "pct-kw-whole": pctKwWhole,
  "ratio-what": ratioWhat,
  "ratio-parts": ratioParts,
  "ratio-compound": ratioCompound,
  "ratio-square-cube": ratioSquareCube,
  "ratio-perimeter": ratioPerimeter,
  "ratio-area": ratioArea,
  "ratio-volume": ratioVolume,
  "ratio-ages": ratioAges,
  "ratio-600-idowu": share600Idowu,
  "ratio-600-kehinde": share600Kehinde,
  "ratio-4000": share4000,
  "ratio-45000": share45000,
  "ratio-sum-135": ratio45sum135,
  "ratio-angles-1234": angles1234,
  "ratio-boys-34": boys34,
  "ratio-girls-35": girls35,
  "ratio-small-45": ratio35small45,
  "discount-35": discount35,
  "alloy-26": alloy26,
};
/**
 * WHAT EVERY FILM IS CALLED, in one place.
 *
 * A film's name used to live only at the call site that opened it — the strip
 * under a workbook section passed it in — so nothing could list the films or
 * say what one was without first finding the page that plays it. The editor's
 * index needs exactly that (admin/films), and a name is a fact about the film,
 * not about the page it is linked from.
 *
 * `bar` is left out: it is an old alias for bar-setup, kept so that anything
 * still linking to the single bar film opens something sensible, and it would
 * list the same lesson twice.
 */
export const FILMS = [
  { id: "ratio", name: "The box method for ratios", of: "Maths Workbook" },
  { id: "shift", name: "Multiplying and dividing by ten", of: "Maths Workbook" },
  { id: "bar-setup", name: "Setting up a bar model", of: "Maths Workbook ch 9" },
  { id: "bar-parts", name: "Part to part, and part to whole", of: "Maths Workbook ch 9" },
  { id: "bar-missing", name: "Completing the missing part", of: "Maths Workbook ch 9" },
  { id: "bar-money", name: "Bar models and money", of: "Maths Workbook ch 9" },
  { id: "bar-fractions", name: "Bars as fractions", of: "Maths Workbook ch 9" },
  { id: "frac-like", name: "Adding and taking away when the parts match", of: "Maths Workbook ch 5" },
  { id: "frac-equal", name: "The same fraction, another name", of: "Maths Workbook ch 5" },
  { id: "frac-unlike", name: "When the parts do not match", of: "Maths Workbook ch 5" },
  { id: "frac-mixed", name: "Mixed numbers, and the borrow", of: "Maths Workbook ch 5" },
  { id: "ctx-inference", name: "Inference clues", of: "Comprehension ch 2" },
  { id: "ctx-definition", name: "Definition clues", of: "Comprehension ch 2" },
  { id: "ctx-example", name: "Example clues", of: "Comprehension ch 2" },
  { id: "ctx-antonym", name: "Antonym clues", of: "Comprehension ch 2" },
  { id: "ctx-synonym", name: "Synonym clues", of: "Comprehension ch 2" },
  { id: "avg-mean", lesson: true, name: "What is the mean?", of: "Averages, lesson 1", topic: "averages" },
  { id: "avg-mmr", lesson: true, name: "Median, mode and range", of: "Averages, lesson 2", topic: "averages" },
  { id: "avg-totals", lesson: true, name: "Averages through totals, and a trap", of: "Averages, lesson 3", topic: "averages" },
  { id: "avg-13th", group: "One joins or leaves the group", name: "Mean 3, then 5: the thirteenth number (two ways)", of: "ANMC 23rd second round, Q33", topic: "averages" },
  { id: "avg-sixth", group: "One joins or leaves the group", name: "Mean of six is 60, of five is 50 (two ways)", of: "ANMC 23rd first round, Q31", topic: "averages" },
  { id: "avg-grandfather", group: "One joins or leaves the group", name: "The grandfather's age (two ways)", of: "ANMC 22nd first round, Q31", topic: "averages" },
  { id: "avg-swap", group: "One joins or leaves the group", name: "A boy leaves, a girl joins (two ways)", of: "ANMC 22nd second round, Q31", topic: "averages" },
  { id: "avg-groups", group: "Groups and totals", name: "30 boys, x girls, total 468 (two ways)", of: "ANMC 21st first round, Q31", topic: "averages" },
  { id: "avg-median-mode", group: "Mean, median, mode and range from a list", name: "Median and mode of 5, 9, 3, 5, 7, 8", of: "ANMC 19th first round, Q32", topic: "averages" },
  { id: "avg-mean-median", group: "Mean, median, mode and range from a list", name: "Mean plus median of eight marks", of: "ANMC 22nd second round, Q32", topic: "averages" },
  { id: "avg-range-mode", group: "Mean, median, mode and range from a list", name: "Range plus mode of twenty numbers", of: "ANMC 22nd first round, Q32", topic: "averages" },
  { id: "quad-formula", lesson: true, name: "Deriving the quadratic formula", of: "Algebra: derivations", topic: "algebra" },
  /* SITE TOURS: PrepBot works the real pages (tools/tour), all under one topic in the video list */
  { id: "tour-graph", group: "Cartesian Art", name: "Simultaneous equations from a table", of: "Cartesian Art, on the real site", topic: "tours" },
  { id: "tour-fruit", group: "Fruit Sums", name: "A fruit system of equations", of: "Fruit Sums, on the real site", topic: "tours" },
  { id: "tour-farm", group: "Algebra Moves", name: "Chickens and cows on Algebra Moves", of: "Algebra Moves, a word problem", topic: "tours" },
  { id: "tour-simeq", group: "Algebra Moves", name: "Simultaneous equations on Algebra Moves", of: "Algebra Moves, on the real site", topic: "tours" },
  { id: "sim-eq", lesson: true, name: "Simultaneous equations: three methods", of: "Algebra: simultaneous equations", topic: "algebra" },
  { id: "pct-what", lesson: true, name: "What is a percentage?", of: "Percentages, lesson 1", topic: "percent", thumb: { n: 5, k: 1 } },
  { id: "pct-change", lesson: true, name: "Percent of, increase and decrease", of: "Percentages, lesson 2", topic: "percent", thumb: { n: 5, k: 6 } },
  { id: "pct-kw-part", lesson: true, name: "Keywords: take a part (of)", of: "Percentages, lesson 3", topic: "percent", thumb: { n: 4, k: 3 } },
  { id: "pct-kw-add", lesson: true, name: "Keywords: add on (increase, profit)", of: "Percentages, lesson 4", topic: "percent", thumb: { n: 4, k: 7 } },
  { id: "pct-kw-away", lesson: true, name: "Keywords: take away (discount, off, loss)", of: "Percentages, lesson 5", topic: "percent", thumb: { n: 4, k: 3 } },
  { id: "pct-kw-out", lesson: true, name: "Keywords: out of (as a percentage)", of: "Percentages, lesson 6", topic: "percent", thumb: { n: 4, k: 3 } },
  { id: "pct-boys", group: "Traps: a per cent is a share", name: "99% boys: how many boys must leave? (two ways)", of: "Percentages, worked question", topic: "percent", thumb: { n: 50, k: 1 } },
  { id: "pct-kw-whole", lesson: true, name: "Keywords: find the whole (original, cost price)", of: "Percentages, lesson 7", topic: "percent", thumb: { n: 5, k: 4 } },
  { id: "loss-25", group: "Reverse: the price before the change", name: "A 25% loss: find the cost price (two ways)", of: "Scholastic 2022 first round, Q6", topic: "percent", thumb: { n: 4, k: 3 } },
  { id: "score-80", group: "A part is known: find the whole", name: "56 marks is 80%: find the full marks (two ways)", of: "Scholastic 2022 first round, Q8", topic: "percent", thumb: { n: 5, k: 4 } },
  { id: "score-90", group: "A part is known: find the whole", name: "72 marks is 90%: find the full marks (two ways)", of: "Scholastic 4th edition first round, Q10", topic: "percent", thumb: { n: 10, k: 9 } },
  { id: "profit-20", group: "Reverse: the price before the change", name: "Sold at a 20% profit: find the cost price (two ways)", of: "Scholastic 4th edition first round, Q15", topic: "percent", thumb: { n: 5, k: 6 } },
  { id: "ps4-loss-20", group: "Reverse: the price before the change", name: "Sold at a 20% loss: what was paid (two ways)", of: "Scholastic JS 2nd edition first round, Q40", topic: "percent", thumb: { n: 5, k: 4 } },
  { id: "bike-profit-20", group: "After a change: the new amount", name: "A 20% profit: the selling price (two ways)", of: "Scholastic JS 3rd edition first round, Q7", topic: "percent", thumb: { n: 5, k: 6 } },
  { id: "bike-profit-10", group: "After a change: the new amount", name: "A 10% profit: the selling price (two ways)", of: "Scholastic JS 5th edition first round, Q28", topic: "percent", thumb: { n: 10, k: 11 } },
  { id: "shoe-discount-20", group: "After a change: the new amount", name: "Reduced by 20%: the new price (two ways)", of: "Scholastic 2022 finals, Q45", topic: "percent", thumb: { n: 5, k: 4 } },
  { id: "withdraw-10", group: "After a change: the new amount", name: "Take out 10%: the new balance (two ways)", of: "Scholastic 2025 first round, Q29", topic: "percent", thumb: { n: 10, k: 9 } },
  { id: "pages-left-80", group: "A per cent of an amount", name: "Read 80%: the pages left (two ways)", of: "ANMC 15th first round, Q19", topic: "percent", thumb: { n: 5, k: 1 } },
  { id: "hat-profit-30", group: "After a change: the new amount", name: "A 30% profit on 55 kobo (two ways)", of: "Scholastic 2022 finals, Q37", topic: "percent", thumb: { n: 10, k: 13 } },
  { id: "decrease-15", group: "After a change: the new amount", name: "Decrease 1,500 kg by 15% (two ways)", of: "Scholastic JS 5th edition first round, Q7", topic: "percent", thumb: { n: 20, k: 17 } },
  { id: "discount-35", group: "After a change: the new amount", name: "A 35% discount on 195 (two ways)", of: "Scholastic 2022 first round, Q46", topic: "percent", thumb: { n: 20, k: 13 } },
  { id: "alloy-26", group: "A part is known: find the whole", name: "26% copper: how much alloy? (two ways)", of: "Scholastic 2025 finals, Q33", topic: "percent", thumb: { n: 50, k: 13 } },
  { id: "geo-two-circles", group: "Circles and tangents", name: "Two circles in an angle: find θ (two ways)", of: "Geometry, worked question", topic: "geometry" },
  { id: "sor-count", lesson: true, name: "Counting on a soroban", of: "Soroban, lesson 1", topic: "soroban" },
  { id: "sor-place", lesson: true, name: "Place value: reading a soroban", of: "Soroban, lesson 2", topic: "soroban" },
  { id: "sor-simple", lesson: true, name: "Simple adding and taking away", of: "Soroban, lesson 3", topic: "soroban" },
  { id: "sor-fives", lesson: true, name: "Adding and taking away with fives", of: "Soroban, lesson 4", topic: "soroban" },
  { id: "sor-small", lesson: true, name: "Small friends: adding and taking away", of: "Soroban, lesson 5", topic: "soroban" },
  { id: "sor-big", lesson: true, name: "Big friends: adding and taking away", of: "Soroban, lesson 6", topic: "soroban" },
  { id: "sor-multi", lesson: true, name: "Multidigit adding and taking away", of: "Soroban, lesson 7", topic: "soroban" },
  { id: "sor-anzan", lesson: true, name: "How to handle flash anzan", of: "Soroban, lesson 8", topic: "soroban" },
  { id: "sor-times1", lesson: true, name: "Multiplying 2 digits by 1 digit", of: "Soroban, lesson 9", topic: "soroban" },
  { id: "sor-times2", lesson: true, name: "Multiplying 2 digits by 2 digits", of: "Soroban, lesson 10", topic: "soroban" },
  { id: "seq-rule", lesson: true, name: "Sequences: find the rule", of: "Sequences, lesson 1", topic: "patterns" },
  { id: "seq-nth", lesson: true, name: "The nth term", of: "Sequences, lesson 2", topic: "patterns" },
  { id: "seq-sum", lesson: true, name: "Adding a series", of: "Sequences, lesson 3", topic: "patterns" },
  { id: "seq-next-17", group: "What comes next?", name: "2, 3, 5, 8, 12, 17: what next?", of: "Scholastic JS 2nd edition first round", topic: "patterns" },
  { id: "seq-next-36", group: "What comes next?", name: "5, 6, 8, 12, 20, 36: what next?", of: "ANMC 23rd second round, Q62", topic: "patterns" },
  { id: "seq-missing", group: "What comes next?", name: "1, 1, 2, 4, 7, ?: the missing term", of: "ANMC 23rd first round", topic: "patterns" },
  { id: "seq-wrong", group: "What comes next?", name: "3, 7, 15, 39 ...: the wrong number", of: "ANMC 21st first round", topic: "patterns" },
  { id: "seq-x2", group: "What comes next?", name: "Times 2, take 1: the 4th term", of: "ANMC 23rd second round, Q55", topic: "patterns" },
  { id: "seq-letters", group: "The nth term", name: "A = 1, B = 3 ...: J + K + L", of: "ANMC 22nd second round", topic: "patterns" },
  { id: "seq-sum-10-106", group: "Adding a series", name: "10 + 12 + ... + 106 (two ways)", of: "ANMC 21st first round", topic: "patterns" },
  { id: "seq-sum-odd-33", group: "Adding a series", name: "1 + 3 + 5 + ... + 33 (two ways)", of: "ANMC 23rd second round, Q16", topic: "patterns" },
  { id: "seq-alt", group: "Adding a series", name: "1 - 2 + 3 - ... + 73 (two ways)", of: "ANMC 22nd first round", topic: "patterns" },
  { id: "seq-two", group: "Adding a series", name: "5 + 10 + ... + 40 - 4 - ... - 32 (two ways)", of: "ANMC 22nd second round", topic: "patterns" },
  { id: "stairs-24", group: "Shapes that grow", name: "Blocks in a staircase (three ways)", of: "Scholastic 2022 first round, Q24", topic: "patterns" },
  { id: "sum-200", group: "Adding a series", name: "1 + 2 + ... + 200 (two ways)", of: "ANMC 13th first round, Q14", topic: "patterns" },
  { id: "odd-29", group: "Adding a series", name: "1 + 3 + 5 + ... + 29 (two ways)", of: "ANMC 13th finals, Q12", topic: "patterns" },
  { id: "odd-21", group: "Adding a series", name: "1 + 3 + 5 + ... + 21 (two ways)", of: "ANMC 14th main, Q68", topic: "patterns" },
  { id: "stair-rows-37", group: "The nth term", name: "Black squares in row 37 (two ways)", of: "Scholastic 2022 finals, Q27", topic: "patterns" },
  { id: "series-123", group: "The nth term", name: "The series 1, 2, 2, 3, 3, 3 (two ways)", of: "ANMC 12th main, Q55 and Q57", topic: "patterns" },
  { id: "ratio-what", lesson: true, name: "What is a ratio?", of: "Ratio, lesson 1", topic: "ratio", thumb: { n: 3, k: 2 } },
  { id: "ratio-parts", lesson: true, name: "Part to part, part to whole, part to difference", of: "Ratio, lesson 2", topic: "ratio", thumb: { n: 8, k: 3 } },
  { id: "ratio-compound", lesson: true, name: "Compound ratio", of: "Ratio, lesson 3", topic: "ratio", thumb: { n: 15, k: 8 } },
  { id: "ratio-square-cube", lesson: true, name: "Square and cube ratios", of: "Ratio, lesson 4", topic: "ratio", thumb: { n: 9, k: 4 } },
  { id: "ratio-600-idowu", group: "Sharing a total", name: "Share $600 in 3:2:1: Idowu's share (two ways)", of: "Scholastic 2025 R1 Q45, 4th ed Q20", topic: "ratio", thumb: { n: 6, k: 1 } },
  { id: "ratio-600-kehinde", group: "Sharing a total", name: "Share $600 in 3:2:1: Kehinde's share (two ways)", of: "Scholastic 5th ed Q23", topic: "ratio", thumb: { n: 6, k: 2 } },
  { id: "ratio-4000", group: "Sharing a total", name: "Share ₦4,000 in 1:3:4: the largest share (two ways)", of: "ANMC 12th main, Q27", topic: "ratio", thumb: { n: 8, k: 4 } },
  { id: "ratio-45000", group: "Sharing a total", name: "Share ₦45,000 in 5:4:3: the least share (two ways)", of: "Scholastic JS 5th ed Q8", topic: "ratio", thumb: { n: 12, k: 3 } },
  { id: "ratio-sum-135", group: "Sharing a total", name: "Two numbers in 4:5 that add to 135 (two ways)", of: "Scholastic 2025 finals, Q4", topic: "ratio", thumb: { n: 9, k: 4 } },
  { id: "ratio-angles-1234", group: "Sharing a total", name: "Angles in the ratio 1:2:3:4 (two ways)", of: "ANMC 12th main, Q47", topic: "ratio", thumb: { n: 10, k: 4 } },
  { id: "ratio-boys-34", group: "One share is known", name: "Boys to girls 3:4, 60 girls (two ways)", of: "Scholastic 2022 first round, Q1", topic: "ratio", thumb: { n: 4, k: 3 } },
  { id: "ratio-girls-35", group: "One share is known", name: "Boys to girls 3:5, 312 boys (two ways)", of: "Scholastic 2025 finals, Q41", topic: "ratio", thumb: { n: 3, k: 5 } },
  { id: "ratio-small-45", group: "One share is known", name: "Ratio 3:5, the smaller is 45 (two ways)", of: "ANMC 15th first round, Q31", topic: "ratio", thumb: { n: 3, k: 5 } },
  { id: "ratio-ages", group: "Ages", name: "Four times as old, then twice (two ways)", of: "Ratio in ages", topic: "ratio", thumb: { n: 4, k: 1 } },
  { id: "ratio-perimeter", group: "Perimeter, area and volume", name: "Sides 2:3: the larger perimeter (two ways)", of: "Ratio in perimeter", topic: "ratio", thumb: { n: 3, k: 2 } },
  { id: "ratio-area", group: "Perimeter, area and volume", name: "Sides 2:3: the larger area (two ways)", of: "Ratio in area", topic: "ratio", thumb: { n: 9, k: 4 } },
  { id: "ratio-volume", group: "Perimeter, area and volume", name: "Edges 2:3: the larger volume (two ways)", of: "Ratio in volume", topic: "ratio", thumb: { n: 27, k: 8 } },
];

/** The coded film behind an id, for the editor to trace and to take a script from. */
export const codedFilm = (kind) => (SCENES[kind] ? SCENES[kind]() : null);

let tvOpen = false;

/**
 * A FILM MAY BE WRITTEN DOWN RATHER THAN WRITTEN OUT.
 *
 * Every lesson here began as code. It can now also be a DOCUMENT, laid out in
 * the film editor and kept in Firestore (./filmdoc.js, ./film-store.js), and
 * when one exists it is what plays: the admin is served their own draft and
 * everybody else what has been published. With no document, the coded film
 * plays exactly as it always has — which is the only safe default, and means
 * a film can be worked on for as long as it takes without the lesson going
 * off the air.
 */
async function docFor(kind) {
  try {
    const { filmToPlay } = await import("./film-store.js");
    return await filmToPlay(kind);
  } catch { return null; }
}

/** Play a lesson by name, with or without a strip to light up while it runs. */
export async function playLesson(kind, title = "", strip = null) {
  if (tvOpen) return;
  const coded = (SCENES[kind] || ratioScene)();
  /* a film written in MathJax builds once MathJax is up */
  if (coded?.ready) { try { await coded.ready; } catch { /* plain text will do */ } }
  const saved = await docFor(kind);
  let made = coded;
  /* A SAVED FILM WITH NOTHING ON ITS STAGE (words only: saved before the editor kept the drawing) never plays
     as a blank screen: the coded film's drawing plays, with the saved words where there is one for the beat. */
  /* A SAVED FILM WITH THE CODED FILM'S OWN STEPS is the coded film with new words. The editor's trace
     reads tiles only; it cannot see a mark drawn INSIDE a picture (a cut line, a bar growing, a brace,
     a "?" turning over), so playing the trace lost them ("When I edited the audio, the cut and some
     other animations disappeared"). Same number of steps: the coded drawing plays, with the saved words.
     Only a film whose steps were added or taken away plays its own saved drawing. */
  const sameSteps = saved && coded && coded.steps && (saved.doc.steps || []).length === coded.steps.length;
  if (saved && coded && coded.steps && (sameSteps || !(saved.doc.els || []).length)) {
    const words = saved.doc.steps || [];
    made = { build: coded.build, steps: coded.steps.map((st, i) => (words[i] && words[i].say ? { ...st, say: words[i].say } : st)) };
  } else if (saved) {
    const { playable } = await import("./filmdoc.js");
    const film = playable(saved.doc, title);
    made = { build: film.build, steps: film.steps };
    if (film.title) title = film.title;
  }
  /* the stage is measured in hundredths of its own width, so --u is set when
     it is built and again whenever the window changes shape */
  const sized = (stage) => {
    made.build(stage);
    stage.querySelector(".vm-tv")?.style.setProperty("--u", `${stage.clientWidth / 100}px`);
  };
  tvOpen = true;
  strip?.classList.add("is-playing");
  try {
    const { openTv } = await import("/prep-math/mental-math/shared/prepbot-tv.js");
    /* VIDEO CARDS: the other films on the same topic, played in this same set, on this same page */
    const me = FILMS.find((f) => f.id === kind);
    /* every other film on the topic, in its category: the lessons first, then the worked questions */
    const related = me?.topic ? FILMS.filter((f) => f.topic === me.topic && f.id !== kind)
      /* the lessons first, then the questions BY TYPE (sharing a total, one share known, ages ...) in the order FILMS lists them */
      .map((f) => ({ ...f, group: f.lesson ? "Lessons" : (f.group || "Worked questions"), img: `/tools/film-thumbnail/png/${f.id}.png` }))
      .sort((a, b) => (a.lesson ? 0 : 1) - (b.lesson ? 0 : 1)) : [];
    const onPick = (id) => {
      const next = FILMS.find((f) => f.id === id);
      document.querySelector(".mm-tv-overlay [data-tv='close']")?.click();
      tvOpen = false;
      strip?.classList.remove("is-playing");
      setTimeout(() => playLesson(id, next?.name || ""), 120);
    };
    /* a soroban lesson has a soroban to practise on under it (../soroban-board.js) */
    const below = /^sor-/.test(kind)
      ? (host) => import("/utils/components/soroban-board.js").then((m) => m.mountSorobanBoard(host, { lesson: kind }))
      : null;
    await openTv({ title, build: sized, steps: made.steps, onEdit: await editorFor(kind, title, coded), related, onPick, filmId: kind,
      question: made.question || coded?.question || "", topic: me?.topic || "", below });
    const refit = () => {
      const st = document.querySelector(".mm-tv-overlay [data-tv='stage'] .vm-tv");
      if (st) st.style.setProperty("--u", `${st.parentElement.clientWidth / 100}px`);
    };
    window.addEventListener("resize", refit);
    document.addEventListener("fullscreenchange", refit);
    const watch = new MutationObserver(() => {
      if (document.querySelector(".mm-tv-overlay")) return;
      watch.disconnect();
      window.removeEventListener("resize", refit);
      document.removeEventListener("fullscreenchange", refit);
      tvOpen = false;
      strip?.classList.remove("is-playing");
    });
    watch.observe(document.body, { childList: true });
  } catch (err) {
    tvOpen = false;
    strip?.classList.remove("is-playing");
    console.error("PrepBot's TV could not be opened", err);
  }
}

/**
 * THE KEY THAT OPENS THE CUTTING ROOM, and only for the one account that may
 * use it. Everybody else is handed nothing, so the set has no such button and
 * the editor is never even fetched.
 */
async function editorFor(kind, title, coded) {
  try {
    const { isFilmAdmin } = await import("./film-store.js");
    if (!(await isFilmAdmin())) return null;
  } catch { return null; }
  return async () => {
    const { openFilmEditor } = await import("./film-editor.js");
    await openFilmEditor({
      id: kind,
      title,
      coded,
      /* WATCH IT is the real television, the real voice and the real 16:9 —
         the only honest way to judge words that are going to be read aloud */
      onPlay: async (doc) => {
        const { playable } = await import("./filmdoc.js");
        const { openTv } = await import("/prep-math/mental-math/shared/prepbot-tv.js");
        const film = playable(doc, title);
        const set = await openTv({
          title: film.title || title,
          build: (stage) => {
            film.build(stage);
            stage.querySelector(".vm-tv")?.style.setProperty("--u", `${stage.clientWidth / 100}px`);
          },
          steps: film.steps,
        });
        await set.done;
      },
    });
  };
}

if (typeof document !== "undefined" && !document.__tvLessons) {
  document.__tvLessons = true;
  const open = (e) => {
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    const strip = e.target.closest?.(".vm-video[data-tvlesson]");
    if (!strip) return;
    e.preventDefault();
    playLesson(strip.dataset.tvlesson, strip.dataset.title || "", strip);
  };
  document.addEventListener("click", open);
  document.addEventListener("keydown", open);
}
