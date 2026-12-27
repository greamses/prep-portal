/* ============================================================================
   PRINTABLE WORKBOOK — every number and expression, set by MathJax
   ----------------------------------------------------------------------------
   The questions are written as plain sentences ("3x + 4 = 19", "180 − 110",
   "a 60° angle"), which is how they read in the code and how they are marked.
   On the PAPER the mathematics in them is typeset: a real minus, italic x, a
   raised ², fractions stacked — so the workbook reads like a textbook and not
   like a form.

   This finds the mathematics in the text of a finished block and swaps each
   run of it for MathJax's own drawing of it. Words stay words.

   WHAT COUNTS AS MATHEMATICS. A run of: numbers (3, 4.5, 1,000, 3 407),
   operators (+ − × ÷ = ≈ < > ≤ ≥ · : / %), brackets, √, π, ², ³, ^n, °,
   and single-letter unknowns — but a lone letter only when it is plainly one
   (next to a number or an operator: 3x, x + 4, a : b), or one of x, y, z, n on
   its own. "a triangle" and "corner A" are left alone.

   AT AN ANSWER BOX. "x² + ▢x + ▢" is three pieces of text with boxes between
   them, and each piece is set on its own. An operator at the edge of a piece
   — the "+" before a box, the "=" after one — is told it carries on ({} on
   that side), so it keeps the space an operator has in the middle of a sum.
   A lone operator between two boxes is set too.

   RAISED AND LOWERED FIGURES written as characters — x⁴, 1011₂, ⁵C₂, xⁿ⁻ʳ —
   are read as powers and subscripts, however many figures long.

   SAYING IT OUTRIGHT. What the scanner cannot guess is written with its TeX
   beside it: <span data-tex="D_{x}">Dx</span>, <span data-tex="p \\land q">p ∧ q</span>.
   The words inside are what is shown until MathJax arrives, and what a screen
   reader and the marker read afterwards. It is set even inside `.wb-nomath`.

   WHERE IT DOES NOT LOOK. Inside drawings (the figures set their own labels),
   answer boxes, the question numbers and section letters, and anything marked
   `.wb-nomath` / `[data-nomath]` — a written board or a place-value chart
   whose digits must stay in their columns.

   WHEN. After a block is built and BEFORE the pages are cut: typesetting
   changes how tall a line is, and pagination measures. MathJax's tex2svg is
   synchronous once MathJax has started, so this is too, and every formula is
   cached by its TeX — a page of "= 12"s is typeset once.

   MathJax is a large script (ours, in utils/vendor) and may be late or never come. The paper is
   plain text until it arrives, and whoever renders the paper is told once it
   has (whenMath) so it can render again. Nothing here throws.
   ========================================================================== */

const SRC = "/utils/vendor/mathjax-3.2.2/tex-svg.js";
const SKIP = "svg, input, textarea, script, style, code, [contenteditable], .wb-answer, .wb-cell, .wb-line, " +
  ".wb-item__no, .wb-sec__letter, .wb-answers__no, .wb-tab__n, .wb-nomath, [data-nomath], .wb-m";

/** Is MathJax up and able to set a formula this instant? */
export const mathReady = () => typeof window !== "undefined" && typeof window.MathJax?.tex2svg === "function";

let loading = null;
const waiting = new Set();

/* MONEY SIGNS. MathJax's SVG font has no ₦ (or €, or the other currency signs), and a formula
   holding one does not just miss the glyph: it throws "Math input error" for the whole formula
   ("$₦5,250.00$" in a competition paper). Wrapped as \text{₦} it is drawn from the page's own
   font and sets fine. So every formula is filtered before TeX reads it: a currency sign that is
   not already inside \text{…} is wrapped. Added once, to whichever MathJax the page has. */
const CURRENCY = /[₠-⃏]/;
export function guardCurrency() {
  const mj = typeof window !== "undefined" ? window.MathJax : null;
  const doc = mj && mj.startup && mj.startup.document;
  if (!doc || mj.__ppCurrency) return;
  const jax = [].concat(doc.inputJax || []).find((j) => j && j.name === "TeX");
  if (!jax || !jax.preFilters) return;
  jax.preFilters.add(({ math }) => {
    if (!CURRENCY.test(math.math)) return;
    math.math = math.math.replace(/\\text\{[^{}]*\}|[₠-⃏]/g, (m) => (m.length === 1 ? `\\text{${m}}` : m));
  }, -10);
  mj.__ppCurrency = true;
}

/** Load MathJax (once), configured the way the rest of the site configures it. */
export function loadMath() {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const started = () => {
      const p = window.MathJax?.startup?.promise;
      if (p) p.then(() => resolve(true), () => resolve(false));
      else resolve(mathReady());
    };
    if (mathReady()) return resolve(true);
    if (!window.MathJax) {
      window.MathJax = {
        tex: { inlineMath: [["\\(", "\\)"]], displayMath: [["\\[", "\\]"]] },
        svg: { fontCache: "global", scale: 1.0 },
        startup: { typeset: false },
      };
    }
    let tag = document.querySelector(`script[src*="mathjax"]`);
    if (!tag) {
      tag = document.createElement("script");
      tag.src = SRC;
      tag.async = true;
      document.head.appendChild(tag);
    }
    if (window.MathJax?.startup?.promise) started();
    else {
      tag.addEventListener("load", started, { once: true });
      tag.addEventListener("error", () => resolve(false), { once: true });
    }
  }).then((ok) => {
    if (ok) {
      try { guardCurrency(); } catch { /* an older MathJax: the signs stay as they were */ }
      const all = [...waiting];
      waiting.clear();
      all.forEach((fn) => { try { fn(); } catch { /* a host that has gone is not our business */ } });
    }
    return ok;
  });
  return loading;
}

/** Be told once, when MathJax has arrived — to render the paper again, set. */
export function whenMath(fn) {
  if (mathReady()) return;
  waiting.add(fn);
  loadMath();
}

/* ── finding the mathematics ───────────────────────────────────────────── */

const OPS = { "+": "+", "−": "-", "–": "-", "×": "\\times ", "÷": "\\div ", "=": "=", "≈": "\\approx ", "<": "<", ">": ">",
  "≤": "\\le ", "≥": "\\ge ", ":": ":", "≠": "\\ne ",
  "±": "\\pm ",
  /* logic: not, and, or, if-then, if-and-only-if */
  "~": "{\\sim}", "∧": "\\land ", "∨": "\\lor ", "⇒": "\\Rightarrow ", "⇔": "\\Leftrightarrow " };
/* not "·": on this paper it is the separator between phrases ("6 sides · π as
   22/7"), and multiplication is always written × */
/* figures and letters written raised or lowered, as characters */
const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "ⁿ": "n", "ʳ": "r", "ᵖ": "p", "⁻": "-", "⁺": "+" };
const SUB = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "ᵣ": "r", "ₙ": "n" };
/** A run of such characters from j: [the plain figures, where it ends]. */
function runOf(map, s, j) {
  let k = j, out = "";
  while (k < s.length && s[k] in map) { out += map[s[k]]; k++; }
  return [out, k];
}
const VULGAR = { "½": "\\tfrac{1}{2}", "¼": "\\tfrac{1}{4}", "¾": "\\tfrac{3}{4}", "⅓": "\\tfrac{1}{3}", "⅔": "\\tfrac{2}{3}" };
const LONE = new Set(["x", "y", "z", "n"]);
/* letters after a number that are an ending or a unit, never a product */
const NOT_ALGEBRA = new Set(["st", "nd", "rd", "th", "cm", "mm", "km", "kg", "mg", "ml", "cl", "am", "pm", "hr", "min", "sec", "kph", "mph"]);
/* a raised or lowered letter (ⁿ, ᵣ) is a power or a subscript, not part of a word */
const isLetter = (c) => !!c && /\p{L}/u.test(c) && !(c in SUP) && !(c in SUB);
const isDigit = (c) => !!c && c >= "0" && c <= "9";

/**
 * Break a string into runs: [{ math: false, text }, { math: true, text, tex }].
 * A scanner rather than one regular expression, because what a letter IS
 * depends on what is next to it.
 */
export function splitMath(s, { boxBefore = false, boxAfter = false } = {}) {
  const out = [];
  let plain = "";
  let i = 0;
  const n = s.length;

  /* one token at i, or null: [kind, text, tex, end] */
  function token(j) {
    const c = s[j];
    /* a number glued to letters is a name, not a number: A4, a code like K7Q2M */
    if (isDigit(c) && isLetter(s[j - 1])) return null;
    if (isDigit(c)) {
      let k = j;
      /* 1,000 and 3 407 are one number; 3, 4 is two */
      while (k < n) {
        if (isDigit(s[k])) { k++; continue; }
        if (s[k] === "." && isDigit(s[k + 1])) { k++; continue; }
        if (s[k] === "," && isDigit(s[k + 1]) && isDigit(s[k + 2]) && isDigit(s[k + 3]) && !isDigit(s[k + 4])) { k++; continue; }
        break;
      }
      const text = s.slice(j, k);
      return ["num", text, text.replace(/,/g, "{,}"), k];
    }
    /* two or three letters written together between operators are a product
       of letters — "ab − ac", "xy = yx" — but only with an operator (or a
       bracket, or the end) on BOTH sides, so "the answer is −2" keeps "is" */
    if (/[a-z]/.test(c) && !isLetter(s[j - 1]) && /[a-z]/.test(s[j + 1] || "")) {
      let k = j;
      while (k < n && /[a-z]/.test(s[k])) k++;
      if (k - j <= 3 && !isLetter(s[k]) && !isDigit(s[k])) {
        const before = s.slice(0, j).trimEnd();
        const after = s.slice(k).trimStart();
        /* …or a number hard against them (4ab), or a power straight after (ab³) */
        const realBefore = !before || /[=+−×(]$/.test(before);
        const realAfter = /^[=+−×)]/.test(after) || s[k] in SUP;
        /* letters leaning on a number need a REAL operator or power after
           them — "4ab + …", "4ab³" — or the end of the text, unless they
           spell an ending or a unit: never "3rd" or "5cm" */
        const word = s.slice(j, k);
        const opBefore = realBefore || (isDigit(s[j - 1]) && (realAfter || (!after && !NOT_ALGEBRA.has(word))));
        const opAfter = !after || realAfter;
        if (opBefore && opAfter && (before || after)) return ["var", s.slice(j, k), s.slice(j, k), k];
      }
    }
    if (isLetter(c) && !isLetter(s[j - 1]) && !isLetter(s[j + 1]) && !isDigit(s[j + 1]) && /[a-zA-Z]/.test(c)) return ["var", c, c, j + 1];
    if (c === "%") return ["post", c, "\\%", j + 1];
    /* a colon is a ratio only with room either side (3 : 4); straight after a
       word or a number it is punctuation ("In 3x + 7: x is …") */
    if (c === ":" && !(s[j - 1] === " " && s[j + 1] === " ")) return null;
    if (c in OPS) return ["op", c, OPS[c], j + 1];
    if (c === "-" && (isDigit(s[j + 1]) || s[j + 1] === " ") && (j === 0 || s[j - 1] === " " || isDigit(s[j - 1]))) return ["op", c, "-", j + 1];
    if (c === "/") return ["slash", c, "/", j + 1];
    if (c in SUP) {
      const [up, k] = runOf(SUP, s, j);
      /* ⁵C₂ — a raised figure BEFORE its letter: n choose r */
      if (s[k] === "C" && s[k + 1] in SUB) {
        const [down, e] = runOf(SUB, s, k + 1);
        return ["num", s.slice(j, e), `{}^{${up}}C_{${down}}`, e];
      }
      return ["sup", s.slice(j, k), `^{${up}}`, k];
    }
    if (c in SUB) { const [down, k] = runOf(SUB, s, j); return ["sup", s.slice(j, k), `_{${down}}`, k]; }
    if (c === "^" && isDigit(s[j + 1])) { let k = j + 1; while (isDigit(s[k])) k++; return ["sup", s.slice(j, k), `^{${s.slice(j + 1, k)}}`, k]; }
    if (c === "°") return ["deg", c, "^{\\circ}", j + 1];
    if (c === "(" ) return ["open", c, "(", j + 1];
    if (c === ")") return ["close", c, ")", j + 1];
    if (c === "√") return ["sqrt", c, "\\sqrt", j + 1];
    if (c === "π") return ["num", c, "\\pi ", j + 1];
    if (c in VULGAR) return ["num", c, VULGAR[c], j + 1];
    return null;
  }

  while (i < n) {
    const first = token(i);
    /* a run may open with ")" only where the text itself begins — straight
       after an answer box, as in "(x + ▢)(x − ▢)" */
    const atStart = !s.slice(0, i).trim();
    if (!first || (first[0] === "close" && !atStart) || first[0] === "sup" || first[0] === "deg" || first[0] === "slash" || first[0] === "post" ||
        (first[0] === "op" && !["−", "-", "=", "<", ">", "≈", "≤", "≥", "≠", "~"].includes(first[1]))) {
      plain += s[i];
      i++;
      continue;
    }
    /* grow a run: tokens, with at most one space between them */
    const toks = [];
    let j = i;
    let depth = 0;
    while (j < n) {
      let k = j;
      if (toks.length && s[k] === " ") k++;
      const t = token(k);
      if (!t) break;
      if (t[0] === "close" && depth === 0 && !atStart) break;
      /* a space then a letter that starts a WORD ends the run */
      if (t[0] === "var" && toks.length && k > j && !["op", "open", "slash"].includes(toks[toks.length - 1][0]) && !LONE.has(t[1])) break;
      /* two terms side by side with a space and nothing between them are two
         things, not one expression ("a 4-sided shape") — except the space that
         groups digits, 3 407 */
      const prev = toks[toks.length - 1];
      if (prev && k > j && ["var", "num", "close", "sup", "deg", "post"].includes(prev[0]) && ["var", "num", "open", "sqrt"].includes(t[0]) &&
          !(prev[0] === "num" && t[0] === "num" && /^\d{3}$/.test(t[1]))) break;
      if (t[0] === "open") depth++;
      if (t[0] === "close") depth--;
      toks.push([...t, k > j]);
      j = t[3];
    }
    /* never end on an operator, an open bracket or a colon of a sentence —
       unless the text ENDS there: "x =" then an answer box is an expression
       carrying on into the box, and is set whole */
    const intoBox = (t) => t && ["op", "slash"].includes(t[0]) && t[1] !== ":" && !s.slice(t[3]).trim();
    while (toks.length && ["op", "open", "slash", "sqrt"].includes(toks[toks.length - 1][0]) && !(toks.length > 1 && intoBox(toks[toks.length - 1]))) { toks.pop(); }
    while (toks.length && depth > 0 && toks[toks.length - 1][0] === "open") { toks.pop(); depth--; }
    const hasNum = toks.some((t) => t[0] === "num");
    const hasOp = toks.some((t) => t[0] === "op" || t[0] === "slash");
    const vars = toks.filter((t) => t[0] === "var");
    /* brackets must match — unless the run meets the edge of its text, where
       an answer box sits inside the bracket: "(x + ▢)" is "(x +", ▢, ")" */
    const runEnd = toks.length ? toks[toks.length - 1][3] : i;
    const atEnd = !s.slice(runEnd).trim();
    const opens = toks.filter((t) => t[0] === "open").length;
    const closes = toks.filter((t) => t[0] === "close").length;
    /* an unclosed ( only where the text stops (a box follows it); an unopened
       ) only where the text starts (a box came before it) */
    const balanced = opens === closes || (opens > closes && atEnd) || (closes > opens && atStart);
    const ok = toks.length && balanced && (hasNum || (vars.length && hasOp) || (toks.length === 1 && vars.length === 1 && LONE.has(vars[0][1])) ||
      (vars.length && toks.some((t) => t[0] === "sup")) ||
      (atStart && toks[0]?.[0] === "close" && toks.some((t) => t[0] === "sup")));
    if (!ok) {
      plain += s[i];
      i++;
      continue;
    }
    const end = toks[toks.length - 1][3];
    if (plain) { out.push({ math: false, text: plain }); plain = ""; }
    /* an operator at the edge of the text, with an answer box beyond it,
       carries on into the box: {} keeps its spacing */
    let tex = texOf(toks);
    if (boxAfter && atEnd && toks[toks.length - 1][0] === "op") tex += "{}";
    if (boxBefore && atStart && toks[0][0] === "op") tex = "{}" + tex;
    out.push({ math: true, text: s.slice(i, end), tex });
    i = end;
  }
  if (plain) out.push({ math: false, text: plain });
  return out;
}

/** The TeX for a run of tokens: fractions stacked, roots over what follows. */
function texOf(toks) {
  let tex = "";
  for (let k = 0; k < toks.length; k++) {
    const [kind, , t, , spaced] = toks[k];
    /* 3 407: a space between two numbers is a digit-group space */
    if (spaced && kind === "num" && toks[k - 1]?.[0] === "num") tex += "\\,";
    /* A fraction is written with a line ACROSS, not a slash: 22/7, x/5 and
       (x + 2)/3 all stack. Either side may be a number, a letter or a
       bracketed group; a slash with a space round it is left alone, and so
       is a unit like km/h (which never becomes a run of mathematics at all,
       since "km" is not a term). */
    if (kind === "slash" && !toks[k][4] && toks[k + 1] && !toks[k + 1][4]) {
      const prev = toks[k - 1];
      const next = toks[k + 1];
      const simple = (t) => t && (t[0] === "num" || t[0] === "var");
      let top = null;
      let took = 0;
      let group = false;
      if (prev && prev[0] === "close") {
        /* the bracketed group that ends just before the slash */
        let d = 0;
        let m = k - 1;
        for (; m >= 0; m--) {
          if (toks[m][0] === "close") d++;
          if (toks[m][0] === "open") d--;
          if (d === 0) break;
        }
        if (m >= 0) {
          const span = toks.slice(m, k);
          took = span.reduce((w, t) => w + t[2].length, 0);
          top = span.slice(1, -1).map((t) => t[2]).join("");
          group = true;
        }
      } else if (simple(prev)) {
        top = prev[2];
        took = prev[2].length;
      }
      let bottom = null;
      let skip = k + 1;
      if (next[0] === "open") {
        let d = 0;
        let m = k + 1;
        for (; m < toks.length; m++) {
          if (toks[m][0] === "open") d++;
          if (toks[m][0] === "close") d--;
          if (d === 0) break;
        }
        if (m < toks.length) {
          bottom = toks.slice(k + 2, m).map((t) => t[2]).join("");
          skip = m;
          group = true;
        }
      } else if (simple(next)) {
        bottom = next[2];
      }
      if (top !== null && bottom !== null && tex.length >= took) {
        tex = tex.slice(0, tex.length - took) + "\\" + (group ? "" : "t") + "frac{" + top + "}{" + bottom + "}";
        k = skip;
        continue;
      }
    }
    if (kind === "sqrt") {
      const next = toks[k + 1];
      if (next?.[0] === "open") {
        let d = 0; let m = k + 1; let inner = "";
        for (; m < toks.length; m++) {
          if (toks[m][0] === "open") d++;
          if (toks[m][0] === "close") d--;
          if (m > k + 1 && d === 0) break;
          if (m > k + 1) inner += toks[m][2];
        }
        tex += `\\sqrt{${inner}}`;
        k = m;
        continue;
      }
      if (next) { tex += `\\sqrt{${next[2]}}`; k++; continue; }
    }
    tex += t;
  }
  return tex;
}

/* ── typesetting ───────────────────────────────────────────────────────── */

const cache = new Map();   // tex → an <svg> to clone, or null if MathJax refused it

/**
 * MathJax's drawing of one formula, with its glyphs INSIDE it. The site's
 * MathJax keeps one shared font cache for the page; a formula cloned about on
 * its own needs its own outlines or it is an empty box of the right size (the
 * same trap utils/components/sticky-math.js documents).
 */
export function svgFor(tex) {
  if (cache.has(tex)) return cache.get(tex);
  let svg = null;
  try {
    const out = window.MathJax.startup?.output;
    const was = out?.options?.fontCache;
    if (out?.options) out.options.fontCache = "local";
    try {
      svg = window.MathJax.tex2svg(tex, { display: false }).querySelector("svg");
    } finally {
      if (out?.options && was !== undefined) out.options.fontCache = was;
    }
    if (svg && svg.querySelector("[data-mjx-error], merror")) svg = null;
  } catch {
    svg = null;
  }
  cache.set(tex, svg);
  return svg;
}

/**
 * Typeset every piece of mathematics in the text under `root`. Returns how
 * many formulas were set. Does nothing (and returns 0) until MathJax is up.
 */
export function mathify(root) {
  if (!mathReady() || !root) return 0;
  let set = 0;
  /* what was said outright: [data-tex] */
  root.querySelectorAll("[data-tex]:not(.wb-m)").forEach((el) => {
    if (el.closest("svg")) return;
    const svg = svgFor(el.dataset.tex);
    if (!svg) return;
    const pic = svg.cloneNode(true);
    pic.setAttribute("aria-hidden", "true");
    const src = document.createElement("span");
    src.className = "wb-m__src";
    src.textContent = el.textContent;
    el.classList.add("wb-m");
    el.replaceChildren(pic, src);
    set++;
  });
  /* an answer box — or a block that stands where a number would (a matrix: .wb-mathbox) */
  const isBox = (n) => !!n && n.nodeType === 1 && (n.classList.contains("wb-answer") || n.classList.contains("wb-tick") || n.classList.contains("wb-mathbox"));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (t) => {
      if (!t.nodeValue || !/[0-9½¼¾⅓⅔πxyzn√=+−×÷±()⁰¹²³⁴-⁹~∧∨⇒⇔]/.test(t.nodeValue)) return NodeFilter.FILTER_REJECT;
      return t.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (const t of texts) {
    /* a bracket on its own between two answer boxes — "▢(▢x + ▢)" — is part of
       the expression either side of it, and is set like it */
    const lone = /^(\s*)([()]+)(\s*)$/.exec(t.nodeValue);
    const before = isBox(t.previousSibling), after = isBox(t.nextSibling);
    /* …and so is a lone operator between two boxes — "▢ + ▢", "▢ = ▢" — or
       between a formula already set and its box: "D =" then a box */
    const setBefore = t.previousSibling?.nodeType === 1 && t.previousSibling.classList.contains("wb-m");
    const setAfter = t.nextSibling?.nodeType === 1 && t.nextSibling.classList.contains("wb-m");
    const between = (before || setBefore) && (after || setAfter) ? /^(\s*)([+−×÷=])(\s*)$/.exec(t.nodeValue) : null;
    const parts = lone
      ? [lone[1] && { math: false, text: lone[1] }, { math: true, text: lone[2], tex: lone[2] }, lone[3] && { math: false, text: lone[3] }].filter(Boolean)
      : between ? [{ math: true, text: between[2], tex: `{}${OPS[between[2]]}{}` }, { math: false, text: "\u00A0" }]
        : splitMath(t.nodeValue, { boxBefore: before, boxAfter: after });
    if (!parts.some((p) => p.math)) continue;
    /* A LINE MAY WRAP, BUT NOT THERE. "x =" belongs with the box it runs into,
       and a box with the x it is the number in front of: the space between an
       operator and its box does not break, and a formula hard against a box is
       joined to it (a word joiner). So a long line breaks between its groups —
       "a = ▢" and "b = ▢" — never inside one. */
    const last = parts[parts.length - 1], prev2 = parts[parts.length - 2];
    if (after && !last.math && !last.text.trim() && prev2?.math && prev2.tex.endsWith("{}")) last.text = "\u00A0";
    else if (after && last.math) parts.push({ math: false, text: "\u2060" });
    if (before && parts[0].math) parts.unshift({ math: false, text: "\u2060" });
    const frag = document.createDocumentFragment();
    for (const p of parts) {
      if (!p.math) { frag.appendChild(document.createTextNode(p.text)); continue; }
      const svg = svgFor(p.tex);
      if (!svg) { frag.appendChild(document.createTextNode(p.text)); continue; }
      const span = document.createElement("span");
      span.className = "wb-m";
      span.dataset.tex = p.tex;
      const pic = svg.cloneNode(true);
      pic.setAttribute("aria-hidden", "true");
      span.appendChild(pic);
      /* What it said, kept as TEXT beside the picture and hidden from the eye:
         MathJax's drawing has no text in it, and a screen reader, a copy and
         paste, and the interactive layer (which reads a tick's words to say
         the right answer) all need the words. */
      const src = document.createElement("span");
      src.className = "wb-m__src";
      src.textContent = p.text;
      span.appendChild(src);
      frag.appendChild(span);
      set++;
    }
    t.replaceWith(frag);
  }
  return set;
}
