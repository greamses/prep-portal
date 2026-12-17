/* ═══════════════════════════════════════════════════════════════════════════
   COMBINE EQUATIONS

   Elimination laid out the way it is written on paper: one equation to a row,
   like letters under like letters, a sign in front of every row but the first
   and a multiplier at the end of each.

            | 2x + y = 12 |  × 1
      ( − ) |  x + y =  7 |  × 1
      ─────────────────────────
        2x + y − (x + y) = 12 − 7

   Tap the sign to turn it over. Every equation wears the paper of its own card,
   so which row is which needs no label. Two equations or ten: each is a row.

   It builds exactly what a student could have typed — 2·E_1 − E_2 — and hands
   that to the page's own combine, so the typed route and this one cannot
   disagree about what a combination means.
   ═══════════════════════════════════════════════════════════════════════════ */

import { buildRow, paintRow } from "./render.js";
import { parse } from "./parse.js";
import { plain } from "./layout.js";
import * as A from "./ast.js";
import { UI } from "/utils/components/ui-icons.js";

const SIZE = 22;
const MOST = 999;             // a multiplier longer than this is a slip of the finger

/** Maths drawn by the canvas's own typesetter, not interactive. */
function drawn(node, size = SIZE) {
  const svg = paintRow(buildRow(node, size), { live: false });
  svg.classList.add("am-comb__ink");
  return svg;
}
const make = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
};
const button = (cls, tip, ...kids) => {
  const b = make("button", cls, ...kids);
  b.type = "button";
  if (tip) { b.dataset.tip = tip; b.setAttribute("aria-label", tip); }
  return b;
};
const icon = (cls, tip, svg) => { const b = button(`am-comb__icon ${cls}`, tip); b.innerHTML = svg; return b; };

/** A card's own paper, so a row (or a note) is the colour of what it stands for. */
export const paperOf = (card) => getComputedStyle(card.el).getPropertyValue("--pp-note-bg").trim() || "#fff3a8";

/** A card's name, small, for the corner of whatever stands for it: E with a 1 below. */
function nameTag(card) {
  const [letter, ...rest] = card.name.split("_");
  const tag = make("span", "am-comb__tag", letter);
  if (rest.length) tag.append(make("sub", "", rest.join("_")));
  tag.setAttribute("aria-hidden", "true");          // said in the label beside it
  return tag;
}

/** The left side as signed terms, one per letter: [{ sig, minus, src }] — or
    null when it is not that sort of line (a bracket, two x's, an x on the right). */
function termsByLetter(eq) {
  const out = [];
  for (const t of A.termsOf(eq.l)) {
    const r = A.readTerm(t);
    if (!r || out.some((o) => o.sig === r.sig)) return null;
    const text = plain(t);
    const minus = /^[−-]/.test(text);
    out.push({ sig: r.sig, minus, src: minus ? text.slice(1) : text });
  }
  return out;
}

/**
 * @param host     the frame the panel floats in
 * @param preview  (src) => { next } | { refused } — what src would make, without making it
 * @param apply    (first, src, signs) => result — make it; `signs` are the boxes
 *                 of the sign buttons, so each sign can fly from where it was set
 * @param eqText   (card) => plain text of a card's equation, for screen readers
 */
export function createCombinePanel({ host, preview, apply, eqText }) {
  const box = make("section", "am-comb pp-receipt");
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Combine equations");
  host.appendChild(box);

  let state = null;     // { rows: [{ card, op, k }], pool, onClose }

  // 3·E_1, never 3E_1: a number run into E_1 reads as a number in a base (2E_2 is base 2)
  const times = (n) => (n === 1 ? "" : n === -1 ? "−" : `${String(n).replace("-", "−")}·`);
  const srcOf = () => state.rows.map((r, i) => `${i ? ` ${r.op} ` : ""}${times(r.k)}${r.card.name}`).join("");

  function close() {
    if (!state) return;
    const done = state.onClose;
    state = null;
    box.hidden = true;
    box.textContent = "";
    document.removeEventListener("keydown", onKey);
    done?.();
  }
  function onKey(e) { if (e.key === "Escape") close(); }

  /** ± on a row: one note, the sign it has now written large. */
  function signKey(row) {
    const b = button("pp-sticky pp-note-btn am-comb__sign");
    const show = () => {
      const plus = row.op === "+";
      b.textContent = row.op;
      b.classList.toggle("is-minus", !plus);
      const tip = plus ? "Added: tap to take it away" : "Taken away: tap to add it";
      b.setAttribute("aria-label", tip);       // no tooltip: it would cover the maths
    };
    b.addEventListener("click", () => { row.op = row.op === "+" ? "−" : "+"; show(); refresh(); });
    show();
    return b;
  }

  /** × [ 3 ] with its two steppers. Whole numbers, never 0. */
  function multiplier(row, i) {
    const input = make("input", "am-comb__n");
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.maxLength = 4;
    input.setAttribute("aria-label", `Multiply ${eqText(row.card)} by`);
    const wrap = make("span", "am-comb__k");
    const show = () => {
      input.value = String(row.k).replace("-", "−");
      wrap.classList.toggle("is-set", row.k !== 1);
    };
    const set = (v) => {
      // A row with a sign of its own carries the minus there: − (−2) is + 2.
      if (v < 0 && i > 0) { row.op = row.op === "+" ? "−" : "+"; row.k = -v; render(i); return; }
      row.k = v;
      refresh();
    };
    const step = (d) => {
      let v = row.k + d;
      if (v === 0) v = i > 0 ? 1 : d;
      if (Math.abs(v) <= MOST && v !== row.k) { set(v); show(); }
    };
    input.addEventListener("input", () => {
      const v = Number(input.value.replace("−", "-").trim());
      const ok = Number.isInteger(v) && v !== 0 && Math.abs(v) <= MOST;
      wrap.classList.toggle("is-wrong", !ok && !/^\s*[−-]?\s*$/.test(input.value));
      if (ok) { wrap.classList.toggle("is-set", v !== 1); set(v); }
    });
    input.addEventListener("focus", () => input.select());
    input.addEventListener("blur", () => { wrap.classList.remove("is-wrong"); show(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); step(e.key === "ArrowUp" ? 1 : -1); }
      else if (e.key === "Enter") { e.preventDefault(); box.querySelector(".am-comb__go")?.click(); }
    });
    const up = icon("am-comb__step", "One more", UI.chevronUp(11));
    const down = icon("am-comb__step", "One less", UI.chevronDown(11));
    for (const s of [up, down]) delete s.dataset.tip;
    up.addEventListener("click", () => step(1));
    down.addEventListener("click", () => step(-1));
    wrap.append(input, make("span", "am-comb__steps", up, down));
    show();
    return wrap;
  }

  /** The cells of every equation: like letters in one column when every line is
      that sort of line, else the whole left side — and always the = in a column. */
  function equationCells() {
    const read = state.rows.map((r) => termsByLetter(r.card.equation));
    const cell = (cls, ...kids) => make("td", `am-comb__eq ${cls}`, ...kids);
    const tail = (eq) => [cell("am-comb__is", "="), cell("am-comb__rhs", drawn(A.expression(eq.r)))];
    if (read.some((r) => !r)) return state.rows.map(({ card: { equation: eq } }) => [cell("am-comb__term", drawn(A.expression(eq.l))), ...tail(eq)]);
    const letters = [];
    for (const terms of read) for (const t of terms) if (!letters.includes(t.sig)) letters.push(t.sig);
    return state.rows.map(({ card }, i) => {
      let begun = false;
      const cells = letters.flatMap((sig, c) => {
        const t = read[i].find((o) => o.sig === sig);
        const sign = !t ? "" : t.minus ? "−" : begun ? "+" : "";
        if (t) begun = true;
        // the first column has no sign column before it: −x is written as one piece
        const term = cell("am-comb__term", ...(t ? [drawn(parse(!c && t.minus ? `-${t.src}` : t.src))] : []));
        return c ? [cell("am-comb__op", sign), term] : [term];
      });
      return [...cells, ...tail(card.equation)];
    });
  }

  function render(focusRow = -1) {
    box.textContent = "";
    const paper = make("div", "pp-receipt__paper am-comb__paper");
    const x = icon("am-comb__close", "Close", UI.close(14));
    x.addEventListener("click", close);
    paper.appendChild(x);

    const table = make("table", "am-comb__table");
    const cells = equationCells();
    state.rows.forEach((row, i) => {
      const tr = make("tr", "am-comb__row");
      tr.style.setProperty("--paper", paperOf(row.card));
      const eq = cells[i];
      eq[0].classList.add("is-first");
      eq[0].prepend(nameTag(row.card));
      eq[eq.length - 1].classList.add("is-last");
      const signCell = make("td", "am-comb__signcell", ...(i ? [signKey(row)] : []));
      const x = make("td", "am-comb__x", "×");
      tr.append(signCell, ...eq, x, make("td", "am-comb__kcell", multiplier(row, i)));
      tr.setAttribute("aria-label", `${row.card.name.replace("_", "")}: ${eqText(row.card)}`);
      const off = make("td", "am-comb__offcell");
      if (state.rows.length > 2 || (state.rows.length === 2 && state.pool.length > 1 && i)) {
        const b = icon("am-comb__off", `Leave ${eqText(row.card)} out`, UI.close(10));
        b.addEventListener("click", () => { state.rows.splice(i, 1); render(); });
        off.appendChild(b);
      }
      tr.appendChild(off);
      table.appendChild(tr);
    });
    paper.appendChild(make("div", "am-comb__roll", table));

    // Equations not in the sum yet: notes on their own cards' paper, tap to add.
    const spare = [state.first, ...state.pool].filter((c) => !state.rows.some((r) => r.card === c));
    if (spare.length) {
      const list = make("div", "am-comb__pick");
      for (const c of spare) {
        const b = button("pp-sticky pp-note-btn am-comb__choice", "", nameTag(c), make("span", "", drawn(c.equation, 18)));   // in a span: maths is writing, not an icon, so it stays a note
        b.setAttribute("aria-label", `Put ${c.name.replace("_", "")} in: ${eqText(c)}`);
        b.style.setProperty("--pp-note-bg", paperOf(c));
        b.addEventListener("click", () => { state.rows.push({ card: c, op: "−", k: 1 }); render(); });
        list.appendChild(b);
      }
      paper.appendChild(list);
    }

    if (state.rows.length > 1) {
      const out = make("div", "am-comb__result");
      out.setAttribute("aria-live", "polite");
      const go = button("pp-sticky pp-note-btn am-comb__go", "", "Combine");
      go.addEventListener("click", () => {
        const signs = [...box.querySelectorAll(".am-comb__sign")].map((s) => s.getBoundingClientRect());
        const r = apply(state.rows[0].card, srcOf(), signs);
        if (r && r.refused) { out.dataset.state = "no"; out.textContent = r.refused; return; }
        close();
      });
      paper.append(out, go);
    }
    box.appendChild(paper);
    refresh();
    if (focusRow >= 0) {
      const f = box.querySelectorAll(".am-comb__n")[focusRow];
      f?.focus({ preventScroll: true });
      f?.setSelectionRange(f.value.length, f.value.length);
    }
  }

  /** The line it would make, under the rule. */
  function refresh() {
    const out = box.querySelector(".am-comb__result");
    if (!out) return;
    const r = preview(srcOf());
    out.dataset.state = r.refused ? "no" : "ok";
    out.replaceChildren(r.refused || drawn(r.next, SIZE));
    box.querySelector(".am-comb__go").disabled = !!r.refused;
  }

  return {
    get isOpen() { return !!state; },
    /**
     * @param a     the card it is done from
     * @param rows  the other cards already in the sum (a wire's), in order
     * @param pool  every equation it may be combined with
     */
    open({ a, rows = [], pool, onClose = null }) {
      close();
      // With one other equation on the canvas there is nothing to choose.
      const others = rows.length ? rows : pool.length === 1 ? pool : [];
      state = { first: a, rows: [a, ...others].map((card) => ({ card, op: "−", k: 1 })), pool, onClose };
      box.hidden = false;
      render();
      document.addEventListener("keydown", onKey);
      box.querySelector(".am-comb__sign, .am-comb__choice")?.focus?.({ preventScroll: true });
    },
    close,
  };
}
