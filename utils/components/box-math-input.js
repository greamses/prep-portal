/* ═══════════════════════════════════════════════════════════════════════════
   A MATHS FIELD YOU TYPE INTO THE DRAWING OF — the Algebra Moves way

   What is typed is held by Algebra Moves' own box editor
   (/prep-math/activity/algebra-moves/js/editor.js): a fraction is a numerator
   box over a denominator box, a power is a small raised box, a bracket is a
   box. The field only ever SHOWS typeset maths with a caret drawn into it —
   never the line of syntax underneath. That line (editor.serialize().text, the
   site's linear maths: (a)/(b), x^(2), sin(x), {0 ≤ x ≤ 4}) is what onChange
   hands back, so a page keeps parsing exactly what it parsed before.

   Under the drawing sits a real <input>: it holds the keyboard focus (so Tab,
   a physical keyboard, a phone keyboard and screen readers all work) and its
   value is kept equal to the line, but nothing in it is ever shown.

   Every typeset piece is tagged \class{bx-<box>-<index>}{…}, so the caret is
   measured onto the drawing and moved without typesetting again — the same
   trick as the Drills answer box (exam-archive/national/drills/js/box-input.js).

     const f = createBoxMath({ host, relations: true, onChange(text) {…} });
     f.set("y = x^2"); f.focus(); f.value; f.input   // the focusable element
   ═══════════════════════════════════════════════════════════════════════════ */

import { createEditor } from "/prep-math/activity/algebra-moves/js/editor.js";

const GREEK = {
  theta: "θ", alpha: "α", beta: "β", gamma: "γ", delta: "δ", phi: "φ", lambda: "λ",
  mu: "μ", sigma: "σ", omega: "ω", tau: "τ", rho: "ρ", epsilon: "ε", pi: "π",
};
const GREEK_TEX = {
  "π": "\\pi ", "θ": "\\theta ", "α": "\\alpha ", "β": "\\beta ", "γ": "\\gamma ", "δ": "\\delta ",
  "φ": "\\phi ", "λ": "\\lambda ", "μ": "\\mu ", "σ": "\\sigma ", "ω": "\\omega ", "τ": "\\tau ",
  "ρ": "\\rho ", "ε": "\\epsilon ", "Δ": "\\Delta ", "Σ": "\\Sigma ", "Ω": "\\Omega ",
};
/* names drawn upright, the way a textbook prints sin x rather than s·i·n·x */
const FUNCS = ["arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "sin", "cos", "tan", "sec", "csc", "cot",
  "log", "ln", "exp", "abs", "sqrt", "floor", "ceil", "round", "min", "max", "mod", "sign"];

const BIN = new Set(["+", "-", "*", "±", "×", "÷"]);
const REL = { "=": "=", "<": "<", ">": ">", "≤": "\\le ", "≥": "\\ge " };

/** What a learner typed (or a line saved before) in the editor's own spelling:
    <= is ≤, and a Greek word is its letter. The graph parser reads both. */
export function normalizeLine(src) {
  let s = String(src || "").replace(/<=/g, "≤").replace(/>=/g, "≥");
  s = s.replace(/[A-Za-z]+/g, (w) => {
    if (GREEK[w]) return GREEK[w];
    // pi glued to a function or a letter run ("2pix" stays; "3pi" → 3π)
    return w.replace(/pi(?![a-z])/g, (m, at) => (at === 0 || !/[a-z]/i.test(w[at - 1]) || FUNCS.some((f) => w.slice(0, at).endsWith(f)) ? "π" : m));
  });
  return s;
}

/** Which characters of a box are part of a function name (drawn upright). */
function uprightIn(items) {
  const up = new Set();
  let k = 0;
  while (k < items.length) {
    const it = items[k];
    if (it.t !== "c" || !/[a-z]/i.test(it.c)) { k++; continue; }
    let e = k;
    while (e < items.length && items[e].t === "c" && /[a-z]/i.test(items[e].c)) e++;
    const word = items.slice(k, e).map((x) => x.c).join("");
    for (let i = 0; i < word.length;) {
      const f = FUNCS.find((n) => word.startsWith(n, i));
      if (f) { for (let j = 0; j < f.length; j++) up.add(k + i + j); i += f.length; } else i++;
    }
    k = e;
  }
  return up;
}

function charTex(c, upright) {
  if (upright) return `\\mathrm{${c}}`;
  if (c === "*") return "\\cdot ";
  if (c === ".") return "\\text{.}";       // on its own TeX reads a point as punctuation: "2. 5"
  if (c === "%") return "\\%";
  if (c === "{" || c === "}") return "\\" + c;
  if (c === "|") return "\\vert ";
  if (c === " ") return "\\,";
  if (c === "°") return "^{\\circ}";
  if (c === "?") return "\\square ";
  if (GREEK_TEX[c]) return GREEK_TEX[c];
  return c;
}

/** abs(…) is drawn as |…|: is the bracket at k one of those, or the letter at k part of its name? */
const isAbs = (items, k) => items[k]?.kind === "br" && items.slice(Math.max(0, k - 3), k).map((x) => x.c).join("") === "abs"
  && !(items[k - 4]?.t === "c" && /[a-z]/i.test(items[k - 4].c));
const inAbs = (items, k) => items[k].t === "c" && [1, 2, 3].some((n) => isAbs(items, k + n));

/** The boxes as TeX, each piece tagged with the box it sits in and its index there. */
function texOf(root) {
  const ids = new Map();
  let next = 0;
  const idOf = (b) => { if (!ids.has(b)) ids.set(b, next++); return ids.get(b); };
  const tag = (b, k, tex) => `\\class{bx-${idOf(b)}-${k}}{${tex}}`;

  function blk(b) {
    if (!b.items.length) return tag(b, "e", "\\square ");
    const up = uprightIn(b.items);
    return b.items.map((it, k) => {
      if (inAbs(b.items, k)) return "";
      if (isAbs(b.items, k)) return tag(b, k, `{\\left|${blk(it.blocks[0])}\\right|}`);
      const t = tag(b, k, item(it, b, k, up.has(k)));
      if (it.t !== "c") return t;
      if (REL[it.c]) return `\\mathrel{${t}}`;
      // a sign with nothing to its left is a sign, not a subtraction: = −x, (−2, 5)
      const before = b.items[k - 1];
      if (BIN.has(it.c) && (!before || (before.t === "c" && (REL[before.c] || BIN.has(before.c) || before.c === ",")))) return `{${t}}`;
      if (BIN.has(it.c)) return `\\mathbin{${t}}`;
      if (it.c === ",") return `\\mathpunct{${t}}`;
      return t;
    }).join("");
  }
  function item(it, b, k, upright) {
    if (it.t === "c") return REL[it.c] || charTex(it.c, upright);
    const B = it.blocks;
    switch (it.kind) {
      case "frac": return `\\frac{${blk(B[0])}}{${blk(B[1])}}`;
      case "pow": return `${b.items[k - 1] ? "{}" : "\\square "}^{${blk(B[0])}}`;
      case "sqrt": return `\\sqrt{${blk(B[0])}}`;
      case "nroot": return `\\sqrt[${blk(B[0])}]{${blk(B[1])}}`;
      case "br": return `{\\left(${blk(B[0])}\\right)}`;
      case "list": return `\\left\\{${blk(B[0])}\\right\\}`;
      case "fn": return it.name === "abs" ? `{\\left|${blk(B[0])}\\right|}` : `\\mathrm{${it.name}}{\\left(${blk(B[0])}\\right)}`;
      case "base": return `${blk(B[0])}_{${blk(B[1])}}`;
      case "logb": return `\\log_{${blk(B[0])}}\\left(${blk(B[1])}\\right)`;
      default: return B.map(blk).join(",");
    }
  }
  return { tex: root.items.length ? blk(root) : "", ids };
}

/* \class lives in MathJax's html extension, which loads itself on first use — and a first
   use inside the synchronous tex2svg would fail. Ask for it once, the asynchronous way. */
let primed = null;
let classReady = false;          // true only once \class is really defined
function prime() {
  if (primed) return primed;
  const MJ = window.MathJax;
  if (!MJ?.tex2svgPromise) return Promise.resolve(false);
  primed = (MJ.startup?.promise || Promise.resolve())
    .then(() => MJ.tex2svgPromise("\\class{a}{x}"))
    .then(() => { classReady = true; return true; }, () => false);
  return primed;
}
const waiting = new Set();
function whenTypeset(fn) {
  const ready = () => typeof window.MathJax?.tex2svg === "function";
  if (ready()) { prime().then(() => { if (classReady) fn(); }); return; }
  waiting.add(fn);
  if (waiting.size > 1) return;
  const t = setInterval(() => {
    if (!ready()) return;
    clearInterval(t);
    prime().then(() => { const all = [...waiting]; waiting.clear(); if (classReady) all.forEach((f) => f()); });
  }, 200);
}

function typeset(tex) {
  const MJ = window.MathJax;
  const out = MJ.startup?.output;
  const was = out?.options?.fontCache;
  if (out?.options) out.options.fontCache = "local";      // a self-contained picture: safe to move about
  try {
    const svg = MJ.tex2svg(tex, { display: false }).querySelector("svg");
    if (!svg || svg.querySelector("[data-mjx-error], merror")) return null;
    // an undefined command is not an error to MathJax: it is drawn as red text
    if ([...svg.querySelectorAll("[fill='red'], [stroke='red'], [color='red']")].length) return null;
    return svg;
  } finally {
    if (out?.options && was !== undefined) out.options.fontCache = was;
  }
}

/**
 * Build a field inside `host`.
 *   relations   keep < > ≤ ≥ | (a page that graphs inequalities)
 *   onChange(text)   the line, after every edit
 *   placeholder      shown while it is empty
 *   label            what a screen reader calls it
 */
const CSS = `
.bxm { position: relative; display: flex; align-items: center; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; }
.bxm-input { position: absolute; left: 0; top: 0; width: 1px; height: 1px; opacity: 0; border: 0; padding: 0; margin: 0; pointer-events: none; caret-color: transparent; }
.bxm-typed { display: inline-flex; align-items: center; white-space: nowrap; padding-right: 8px; }
.bxm-typed svg { overflow: visible; }
.bxm.is-all .bxm-typed { background: color-mix(in srgb, var(--accent-secondary, #6ab0e8) 30%, transparent); }
.bxm-hint { display: none; pointer-events: none; white-space: nowrap; }
.bxm.is-empty .bxm-hint { display: inline; }
.bxm-caret { position: absolute; width: 2px; background: currentColor; pointer-events: none; animation: bxm-blink 1s step-end infinite; }
.bxm-caret[hidden] { display: none; }
/* the line of syntax is never what a learner should meet: while MathJax is on its way the
   field stays quiet, and the plain line appears only if it has not come after 5 seconds */
.bxm-raw { font-family: "STIX Two Text", "Times New Roman", serif; animation: bxm-late 5s step-end both; }
@keyframes bxm-late { from { opacity: 0; } to { opacity: 1; } }
.bxm-still { display: inline-block; white-space: nowrap; }
.bxm-still svg { overflow: visible; }
@keyframes bxm-blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .bxm-caret { animation: none; } }`;
function addCss() {
  if (document.getElementById("bxm-css")) return;
  const st = document.createElement("style");
  st.id = "bxm-css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

/* Set mathematics that is only READ: a label, a value, a piece of a sentence. Written in the
   same linear maths as the fields and drawn by the same typesetter. */
const stills = new Map();       // line → its drawing (cloned for each use)
export function mathSpan(src) {
  addCss();
  const line = normalizeLine(src);
  const span = document.createElement("span");
  span.className = "bxm-still";
  span.setAttribute("role", "math");
  span.setAttribute("aria-label", line);
  const draw = () => {
    if (!stills.has(line)) {
      const ed = createEditor({ relations: true, calls: true });
      ed.setText(line);
      let svg = null;
      try { svg = typeset(texOf(ed.root).tex); } catch { svg = null; }
      if (stills.size > 600) stills.clear();
      stills.set(line, svg);
    }
    const svg = stills.get(line);
    span.classList.remove("bxm-raw");
    if (svg) span.replaceChildren(svg.cloneNode(true)); else span.textContent = line;
  };
  if (classReady && typeof window.MathJax?.tex2svg === "function") draw();
  else { span.textContent = line; span.classList.add("bxm-raw"); whenTypeset(draw); }
  return span;
}

/** Words with mathematics between $ signs: "the tip is at $v = 1$". Fills `host` and returns it. */
export function richMath(host, text) {
  host.replaceChildren(...String(text).split("$").map((part, i) => (i % 2 ? mathSpan(part) : document.createTextNode(part))));
  return host;
}

/** Every [data-math="…"] under `root`, drawn. */
export function setMath(root) {
  root.querySelectorAll("[data-math]").forEach((el) => el.replaceChildren(mathSpan(el.dataset.math)));
}

export function createBoxMath({ host, relations = false, onChange = () => {}, placeholder = "", label = "Equation" }) {
  addCss();
  const ed = createEditor({ relations, calls: true });
  host.classList.add("bxm");

  const input = document.createElement("input");
  input.type = "text";
  input.className = "bxm-input";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.autocapitalize = "off";
  input.setAttribute("autocorrect", "off");
  input.setAttribute("aria-label", label);
  for (const a of ["data-lpignore", "data-1p-ignore", "data-bwignore"]) input.setAttribute(a, "true");

  const typed = document.createElement("span");
  typed.className = "bxm-typed";
  typed.setAttribute("aria-hidden", "true");
  const hint = document.createElement("span");
  hint.className = "bxm-hint";
  richMath(hint, placeholder);
  const bar = document.createElement("span");
  bar.className = "bxm-caret";
  bar.hidden = true;
  host.append(input, typed, hint, bar);

  let ids = new Map();
  let drawn = null;

  /* where each box's pieces landed on the page */
  function pieces() {
    const box = host.getBoundingClientRect();
    const byId = new Map();
    for (const [b, id] of ids) byId.set(id, b);
    const out = [];
    typed.querySelectorAll('[class*="bx-"]').forEach((el) => {
      const m = /bx-(\d+)-(\d+|e)/.exec(el.getAttribute("class") || "");
      if (!m) return;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      out.push({ block: byId.get(+m[1]), k: m[2] === "e" ? "e" : +m[2], left: r.left - box.left, right: r.right - box.left, top: r.top - box.top, h: r.height });
    });
    return out;
  }
  /** Every place the caret can stand, with where it is drawn. */
  function spots(ps) {
    const line = new Map();
    for (const p of ps) {
      const it = p.k === "e" ? null : p.block?.items[p.k];
      if (it && it.t === "c" && !line.has(p.block)) line.set(p.block, { top: p.top, h: p.h });
    }
    const out = [];
    for (const p of ps) {
      if (!p.block) continue;
      const ln = line.get(p.block) || { top: p.top, h: p.h };
      if (p.k === "e") { out.push({ block: p.block, i: 0, x: (p.left + p.right) / 2, top: p.top, h: p.h }); continue; }
      if (p.k === 0 || isAbs(p.block.items, p.k)) out.push({ block: p.block, i: p.k === 0 ? 0 : p.k - 3, x: p.left, top: ln.top, h: ln.h });
      out.push({ block: p.block, i: p.k + 1, x: p.right, top: ln.top, h: ln.h });
    }
    return out;
  }
  function placeBar() {
    if (document.activeElement !== input) { bar.hidden = true; return; }
    const c = ed.caret;
    if (!ed.root.items.length) {            // nothing typed: the caret waits at the start
      bar.style.left = "6px"; bar.style.top = "50%"; bar.style.height = "1.3em";
      bar.style.transform = "translateY(-50%)";
      bar.hidden = false;
      return;
    }
    bar.style.transform = "";
    // inside a name that is not drawn (the abs of |x|) the caret stands at the next drawn place
    const at = spots(pieces()).filter((s) => s.block === c.block && s.i >= c.i).sort((p, q) => p.i - q.i)[0];
    if (!at) { bar.hidden = true; return; }
    const h = Math.max(at.h, 18);
    bar.style.left = `${at.x - 1}px`;
    bar.style.top = `${at.top + at.h / 2 - h / 2}px`;
    bar.style.height = `${h}px`;
    bar.hidden = false;
    // keep the caret in view when the line is wider than the field
    const over = at.x - (host.clientWidth - 12);
    if (over > host.scrollLeft) host.scrollLeft = over;
    else if (at.x < host.scrollLeft + 6) host.scrollLeft = Math.max(0, at.x - 6);
    bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
  }

  function render(changed) {
    const made = texOf(ed.root);
    ids = made.ids;
    const text = ed.serialize().text;
    input.value = text;
    host.classList.toggle("is-empty", !made.tex);
    typed.classList.remove("bxm-raw");
    if (!made.tex) { typed.textContent = ""; drawn = ""; }
    else if (made.tex !== drawn) {
      let svg = null;
      if (typeof window.MathJax?.tex2svg === "function" && classReady) {
        try { svg = typeset(made.tex); } catch { svg = null; }
      }
      if (svg) { typed.replaceChildren(svg); drawn = made.tex; }
      else { typed.textContent = text; typed.classList.toggle("bxm-raw", !classReady); drawn = null; if (!classReady) whenTypeset(() => render(false)); }
    }
    placeBar();
    if (changed) onChange(text);
  }

  /* typing: the site's own spellings become the signs they name */
  /* Typed in a line, x^2 + 1 and y/8 - 1 mean the power and the fraction stop at the 2 and
     the 8. So a sign typed at the END of a filled power or denominator steps out of it first
     (a space just steps out). Inside brackets, or to keep going, the arrow keys still work. */
  const LEAVE_POW = /[\s{}=<>≤≥,|+\-*/]/;
  const LEAVE_DEN = /[\s{}=<>≤≥,|+\-*]/;
  function leaveShort(ch) {
    let left = false;
    for (let n = 0; n < 8; n++) {
      const b = ed.caret.block, o = b.owner;
      if (!o || ed.caret.i !== b.items.length || !b.items.length) break;
      const pow = o.kind === "pow" && LEAVE_POW.test(ch);
      const den = o.kind === "frac" && o.blocks[1] === b && LEAVE_DEN.test(ch);
      if (!pow && !den) break;
      ed.move("right");
      left = true;
    }
    return left;
  }

  function type(ch) {
    if (leaveShort(ch) && ch === " ") return;
    const b = ed.caret.block, i = ed.caret.i;
    const before = (n) => b.items.slice(Math.max(0, i - n), i).map((x) => (x.t === "c" ? x.c : "\u0000")).join("");
    if (ch === "=" && (before(1) === "<" || before(1) === ">")) { const s = before(1) === "<" ? "≤" : "≥"; ed.backspace(); ed.insertChar(s); return; }
    if (ch === "(" && /sqrt$/i.test(before(4))) { for (let n = 0; n < 4; n++) ed.backspace(); ed.template("sqrt"); return; }
    if (ch === "√") { ed.template("sqrt"); return; }
    ed.insertChar(ch, { typed: true });
    // a Greek word just finished: its letter (theta → θ, pi → π)
    const after = ed.caret.block.items.slice(0, ed.caret.i).map((x) => (x.t === "c" ? x.c : "\u0000")).join("");
    const m = /([a-z]+)$/i.exec(after);
    if (!m) return;
    for (const w of Object.keys(GREEK)) {
      if (!m[1].endsWith(w)) continue;
      const head = m[1].slice(0, -w.length);
      if (w === "pi" && /[a-z]$/i.test(head) && !FUNCS.some((f) => head.endsWith(f))) continue;
      if (FUNCS.some((f) => m[1].endsWith(f))) continue;          // "sec" is not s·ε…
      for (let n = 0; n < w.length; n++) ed.backspace();
      ed.insertChar(GREEK[w]);
      return;
    }
  }

  /* Ctrl+A takes the whole line: the next key replaces it. Copy and cut take the line. */
  let all = false;
  const setAll = (on) => { all = on; host.classList.toggle("is-all", on); };
  const replaceAll = () => { if (all) { ed.clear(); setAll(false); return true; } return false; };
  input.addEventListener("keydown", (e) => {
    const cmd = e.ctrlKey || e.metaKey;
    if (cmd && e.key.toLowerCase() === "a") { e.preventDefault(); setAll(ed.root.items.length > 0); return; }
    if (!cmd && !["Shift", "Control", "Meta", "Alt"].includes(e.key) && e.key.length > 1 && !/^(Backspace|Delete)$/.test(e.key)) setAll(false);
  });
  for (const kind of ["copy", "cut"]) input.addEventListener(kind, (e) => {
    e.preventDefault();
    e.clipboardData?.setData("text/plain", ed.serialize().text);
    if (kind === "cut") { ed.clear(); setAll(false); render(true); }
  });
  input.addEventListener("beforeinput", (e) => {
    const t = e.inputType || "";
    e.preventDefault();
    if (/^(insert|delete)/.test(t) && replaceAll() && t.startsWith("delete")) { render(true); return; }
    if (t === "insertText" || t === "insertCompositionText" || t === "insertReplacementText") {
      const data = e.data || "";
      if ([...data].length > 1 && t !== "insertCompositionText") { ed.insertText(normalizeLine(data)); }
      else for (const ch of data) type(ch);
    } else if (t === "deleteContentBackward") ed.backspace();
    else if (t === "deleteContentForward") ed.del();
    else if (t.startsWith("insertFrom")) ed.insertText(normalizeLine(e.dataTransfer?.getData("text") || e.data || ""));
    else return;
    render(true);
  });
  input.addEventListener("paste", (e) => {
    e.preventDefault();
    replaceAll();
    ed.insertText(normalizeLine(e.clipboardData?.getData("text") || ""));
    render(true);
  });
  const MOVES = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Home: "home", End: "end" };
  input.addEventListener("keydown", (e) => {
    const mv = MOVES[e.key];
    if (!mv || e.ctrlKey || e.metaKey || e.altKey) return;
    const was = { b: ed.caret.block, i: ed.caret.i };
    ed.move(mv);
    const moved = was.b !== ed.caret.block || was.i !== ed.caret.i;
    // ↑ ↓ that had nowhere to go inside the maths are the page's (the next line, say)
    if (!moved && (mv === "up" || mv === "down")) return;
    e.preventDefault();
    e.stopPropagation();
    render(false);
  });
  for (const ev of ["focus", "blur"]) input.addEventListener(ev, () => {
    host.classList.toggle("is-focused", ev === "focus");
    setAll(false);
    if (ev === "blur") host.scrollLeft = 0;          // a long line, left alone, reads from its start
    placeBar();
  });

  // a tap puts the caret at the nearest place it can stand, measured on the
  // piece's own line first (a tap in a numerator stays in the numerator)
  host.addEventListener("pointerdown", (e) => {
    if (e.target === input) return;
    e.preventDefault();
    const box = host.getBoundingClientRect();
    const x = e.clientX - box.left + host.scrollLeft, y = e.clientY - box.top;
    input.focus({ preventScroll: true });
    setAll(false);
    let best = null;
    for (const s of spots(pieces())) {
      const sx = s.x + host.scrollLeft;
      const dy = Math.max(0, s.top - y, y - (s.top + s.h));
      const d = Math.hypot(sx - x, dy * 2.2);
      if (!best || d < best.d) best = { d, s };
    }
    if (best) {
      const hit = ed.serialize().spots.find((p) => p.block === best.s.block && p.i === best.s.i);
      if (hit) ed.setCaretAtOffset(hit.off);
    }
    render(false);
  });

  render(false);

  return {
    input,
    /** Replace the whole line (from a save, a slider, the keypad). Does not call onChange. */
    set(src) {
      const s = normalizeLine(src);
      if (s === ed.serialize().text) return;
      ed.setText(s);
      ed.move("end");
      render(false);
    },
    get value() { return ed.serialize().text; },
    focus(atEnd = true) {
      input.focus({ preventScroll: true });
      if (atEnd) ed.move("end");
      render(false);
    },
    redraw() { drawn = null; render(false); },
  };
}
