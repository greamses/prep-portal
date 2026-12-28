/* ============================================================================
   PrepBoard — where things go
   ----------------------------------------------------------------------------
   The model never chooses a coordinate. The board is a page with two regions:
   MAIN, the column a teacher writes down line after line, and FIGURE, the
   panel the graph or diagram is drawn in. A cursor walks down MAIN; a line
   that is too wide is shrunk a little, then broken at an "=", and when MAIN is
   full the board turns a page. So two things placed here can never overlap.

   Logical units only (the SVG viewBox); the page scales the whole board.
   Pure: no DOM — node-testable.
   ========================================================================== */

export const CANVAS = {
  landscape: {
    w: 1600, h: 900,
    main: { x: 70, y: 64, w: 780, h: 790 },
    figure: { x: 920, y: 96, w: 610, h: 610 },
  },
  portrait: {
    w: 900, h: 1600,
    figure: { x: 110, y: 70, w: 680, h: 680 },
    main: { x: 64, y: 820, w: 772, h: 730 },
  },
};

/* The writing sizes, in logical units: what a marker on a real board looks like
   from a desk at the back. */
export const SIZES = {
  title: { font: 38, gap: 20 },
  step: { font: 29, gap: 12 },
  note: { font: 25, gap: 10 },
  date: { font: 25, gap: 10 },
};

/* THE RULING: the paper is ruled like an exercise book, and writing sits on the
   lines (its baseline on a line, never between two). */
export const RULE = 52;
const FIRST_LINE = 100;

/**
 * A canvas the SHAPE of the space the board is shown in, so the paper fills
 * it edge to edge (a panel, a phone, a wide screen) instead of sitting in it
 * letterboxed. The height (landscape) stays 900 units, or the width (portrait) 730, so
 * writing is the same size everywhere; the other side grows with the space.
 * `cover`: how much of the top (of the height, 0 to 1) the menu's key takes, on the right.
 * `foot`: how much of the bottom the teacher and the keys take: writing stops above it.
 */
export function makeCanvas(aspect = 16 / 9, cover = 0, foot = 0) {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const rule = { y: FIRST_LINE, step: RULE };
  const under = Math.round(Math.min(0.28, cover) * (a >= 1.05 ? 900 : 730 / a) + 14); // clear of the key
  if (a >= 1.05) {
    const h = 900;
    const w = Math.round(Math.min(2400, Math.max(1000, h * a)));
    const top = FIRST_LINE - 40;
    const fy = Math.max(FIRST_LINE, under);
    const s = Math.round(Math.min(h - 140 - fy, w * 0.4));
    const figure = { x: w - s - 60, y: fy, w: s, h: s };
    /* the writing starts right of the margin and stops above the bottom line of keys */
    return { w, h, rule, main: { x: 120, y: top, w: figure.x - 120 - 50, h: Math.min(800, Math.round(h * (1 - Math.min(0.3, foot)))) - top }, figure };
  }
  const w = 730, left = 92; // narrower than a wide board is tall, so that the writing is a quarter larger on a phone
  const h = Math.round(Math.min(2400, Math.max(1000, w / a)));
  /* a tall board: the date and the title at the top, the drawing under them, the lesson under that */
  const rows = h < 1400 ? 3 : 4;
  const head = { rows, w: w - left - 128 };
  const s = Math.round(Math.min(600, h * 0.34));
  /* to the right, leaving room on the left for the names of its parts */
  const figure = { x: w - s - 40, y: FIRST_LINE + (rows - 1) * RULE + 34, w: s, h: s };
  const top = figure.y + s + 30;
  return { w, h, rule, head, figure, main: { x: left, y: top, w: w - left - 26, h: h - top - Math.max(120, Math.round(h * Math.min(0.3, foot))) } };
}

/** The smallest a line may be shrunk to fit before it is broken instead. */
export const MIN_SCALE = 0.7;

export function createLayout(shape = "landscape") {
  /* a named shape, or a canvas made by makeCanvas() */
  const C = typeof shape === "object" && shape ? shape : CANVAS[shape] || CANVAS.landscape;
  let y = C.main.y;
  const placed = [];
  const blocked = [];
  let afterWords = false; // the thing above is a line of words, so its tails may share the space
  let headRow = 0; // lines used at the top of a tall board
  /* the top of a line whose baseline (`up` below its top) sits on the first ruled line at or below */
  const onRule = (top, up) => (C.rule && up ? C.rule.y + Math.ceil((top + up - C.rule.y - 0.5) / C.rule.step) * C.rule.step - up : top);

  return {
    canvas: C,
    orient: C.h > C.w ? "portrait" : "landscape",

    /** A new page: the cursor goes back to the top. */
    reset() {
      y = C.main.y;
      placed.length = 0;
      blocked.length = 0;
      headRow = 0;
    },

    /** Where the next thing in the column would start. */
    cursor(kind = "step") {
      const gap = (SIZES[kind] || SIZES.step).gap;
      return placed.length ? y + gap : y;
    },

    /** Take a box of the column for something that is not a line (a sticky note). */
    reserve(box) {
      placed.push(box);
      afterWords = false;
      y = Math.max(y, box.y + box.h);
    },

    /** Something written outside the flow: the column goes round it. */
    block(box) { if (box) blocked.push(box); },

    /** How a line of this width would have to be drawn: its scale, and whether
        it would still not fit (and so wants breaking). */
    fit(w) {
      if (w <= C.main.w) return { scale: 1, tooWide: false };
      const s = C.main.w / w;
      return s >= MIN_SCALE ? { scale: s, tooWide: false } : { scale: MIN_SCALE, tooWide: true };
    },

    /**
     * Place one line of writing of size {w, h} (unscaled). Returns where it
     * goes, or { turn: true } when MAIN has no room left and the board must turn
     * a page first (then call again). size.up is how far its baseline is below its
     * top: on ruled paper the baseline is put on a line. size.words: only words, so
     * tails and tall letters may share the space between two lines. On a tall
     * board the date and a title (all size.lines of it, from its first) go to the top.
     */
    place(kind, size, { force = false } = {}) {
      const ruled = C.rule && size.up > 0;
      const gap = ruled ? (size.words && afterWords ? -8 : 4) : (SIZES[kind] || SIZES.step).gap;
      const up = (size.up || 0);
      if (ruled && C.head && (kind === "date" || kind === "title")) {
        const scale = Math.min(1, C.head.w / size.w);
        const left = size.lines - (size.line || 0);
        if (scale >= MIN_SCALE && headRow + left <= C.head.rows) {
          const box = { x: C.main.x, y: C.rule.y + headRow++ * C.rule.step - up * scale, w: size.w * scale, h: size.h * scale, scale };
          return box;
        }
      }
      const { scale } = this.fit(size.w);
      const h = size.h * scale;
      let top = onRule(placed.length ? y + gap : y, up * scale);
      /* step past anything written freely across the column */
      for (const b of blocked) {
        if (b.x < C.main.x + size.w * scale && C.main.x < b.x + b.w && top < b.y + b.h && b.y < top + h) top = onRule(b.y + b.h + Math.max(gap, 0), up * scale);
      }
      if (!force && placed.length && top + h > C.main.y + C.main.h) return { turn: true };
      const box = { x: C.main.x, y: top, w: size.w * scale, h, scale };
      placed.push(box);
      afterWords = !!size.words;
      y = top + h;
      return box;
    },

    /** Room left in MAIN, in logical units. */
    room() {
      return C.main.y + C.main.h - y;
    },

    placed,
  };
}

/** Greedy word wrap with a measuring function — words never split. */
export function wrapWords(words, measure, maxW) {
  const lines = [];
  let cur = [];
  for (const w of words) {
    const next = cur.length ? [...cur, w] : [w];
    if (cur.length && measure(next.join(" ")) > maxW) {
      lines.push(cur.join(" "));
      cur = [w];
    } else cur = next;
  }
  if (cur.length) lines.push(cur.join(" "));
  return lines;
}

/**
 * Break a line of linear maths at its top-level "=" signs (not inside brackets),
 * keeping the "=" at the start of each continuation: "y = a = b" → ["y", "= a", "= b"].
 */
export function splitAtEquals(src) {
  const out = [];
  let depth = 0, cur = "";
  for (const ch of String(src)) {
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === "=" && depth === 0 && cur.trim()) {
      out.push(cur.trim());
      cur = "=";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Do two boxes overlap (touching edges do not count)? */
export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
