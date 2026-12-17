/* ═══════════════════════════════════════════════════════════════════════════
   COMBINE EQUATIONS

   Elimination, as something to tap rather than something to know how to type.
   The = of an equation, or the wire between two, opens this panel: pick the
   other equation (by what it SAYS, never by its E-number), choose Add or Take
   away, put a number in front of either one if the letters do not match yet,
   and the line it makes is drawn before anything is done. Combine puts it on a
   card of its own, directly under the two it came from.

   It builds exactly what a student could have typed — 2E_1 − E_2 — and hands
   that to the page's own combine, so the typed route and this one cannot
   disagree about what a combination means.
   ═══════════════════════════════════════════════════════════════════════════ */

import { buildRow, paintRow } from "./render.js";

const SIZE = 20;

/** An equation drawn by the canvas's own typesetter, small, not interactive. */
function drawn(eq, size = SIZE) {
  try {
    const svg = paintRow(buildRow(eq, size), { live: false });
    svg.classList.add("am-comb__ink");
    return svg;
  } catch {
    const s = document.createElement("span");
    s.textContent = "(cannot draw this one)";
    return s;
  }
}

const button = (cls, text, tip) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = text;
  if (tip) { b.dataset.tip = tip; b.setAttribute("aria-label", tip); }
  return b;
};

/**
 * @param host     the frame the panel floats in
 * @param preview  (src) => { next } | { refused } — what src would make, without making it
 * @param apply    (first, src) => result — make it (first: the card it is done from)
 * @param eqText   (card) => plain text of a card's equation, for screen readers
 */
export function createCombinePanel({ host, preview, apply, eqText }) {
  const box = document.createElement("section");
  box.className = "am-comb pp-receipt";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Combine equations");
  host.appendChild(box);

  let state = null;     // { a, b, op, ka, kb, pool, onClose }

  // 3·E_1, never 3E_1: a number run into E_1 reads as a number in a base (2E_2 is base 2)
  const k = (n) => (n === 1 ? "" : n === -1 ? "−" : String(n) + "·");
  const srcOf = () => {
    const { a, b, op, ka, kb } = state;
    return `${k(ka)}${a.name} ${op} ${k(kb)}${b.name}`;
  };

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

  /** A number box for "multiply it first": whole numbers, never 0. */
  function multiplier(which) {
    const wrap = document.createElement("label");
    wrap.className = "am-comb__k";
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.step = "1";
    input.value = String(state[which]);
    input.setAttribute("aria-label", which === "ka" ? "Multiply the first equation by" : "Multiply the second equation by");
    input.addEventListener("input", () => {
      const v = Math.trunc(Number(input.value));
      if (Number.isFinite(v) && v !== 0) { state[which] = v; refresh(); }
    });
    const times = document.createElement("span");
    times.textContent = "×";
    times.setAttribute("aria-hidden", "true");
    wrap.append(input, times);
    return wrap;
  }

  function eqTile(card) {
    const t = document.createElement("span");
    t.className = "am-comb__eq";
    const nm = document.createElement("span");
    nm.className = "am-comb__name";
    nm.textContent = card.name.replace("_", "");
    t.append(nm, drawn(card.equation));
    t.setAttribute("aria-label", `${card.name}: ${eqText(card)}`);
    return t;
  }

  function render() {
    box.textContent = "";
    const paper = document.createElement("div");
    paper.className = "pp-receipt__paper am-comb__paper";

    const head = document.createElement("div");
    head.className = "am-comb__head";
    const h = document.createElement("h2");
    h.className = "am-comb__title";
    h.textContent = "Combine equations";
    const x = button("am-comb__close", "×", "Close");
    x.addEventListener("click", close);
    head.append(h, x);
    paper.appendChild(head);

    // No second equation yet: choose it from the others, by what they say.
    if (!state.b) {
      const p = document.createElement("p");
      p.className = "am-comb__say";
      p.textContent = "Which equation goes with it?";
      paper.appendChild(p);
      const first = document.createElement("div");
      first.className = "am-comb__row";
      first.appendChild(eqTile(state.a));
      paper.appendChild(first);
      const list = document.createElement("div");
      list.className = "am-comb__pick";
      for (const c of state.pool) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pp-sticky pp-note-btn am-comb__choice";
        b.appendChild(eqTile(c));
        b.addEventListener("click", () => { state.b = c; render(); });
        list.appendChild(b);
      }
      paper.appendChild(list);
      box.appendChild(paper);
      return;
    }

    const p = document.createElement("p");
    p.className = "am-comb__say";
    p.textContent = "Add them, or take the second away from the first. Put a number in front if a letter needs to match first.";
    paper.appendChild(p);

    const sum = document.createElement("div");
    sum.className = "am-comb__sum";
    const rowA = document.createElement("div");
    rowA.className = "am-comb__row";
    rowA.append(multiplier("ka"), eqTile(state.a));
    const ops = document.createElement("div");
    ops.className = "am-comb__ops";
    ops.setAttribute("role", "group");
    ops.setAttribute("aria-label", "Add or take away");
    for (const [op, words] of [["+", "Add"], ["−", "Take away"]]) {
      const b = button(`pp-sticky pp-note-btn am-comb__op${state.op === op ? " is-on" : ""}`, words);
      b.setAttribute("aria-pressed", String(state.op === op));
      b.addEventListener("click", () => { state.op = op; render(); });
      ops.appendChild(b);
    }
    const swap = button("pp-sticky pp-note-btn am-comb__swap", "⇅", "Swap which equation comes first");
    swap.addEventListener("click", () => {
      [state.a, state.b] = [state.b, state.a];
      [state.ka, state.kb] = [state.kb, state.ka];
      render();
    });
    ops.appendChild(swap);
    const rowB = document.createElement("div");
    rowB.className = "am-comb__row";
    rowB.append(multiplier("kb"), eqTile(state.b));
    sum.append(rowA, ops, rowB);
    paper.appendChild(sum);

    const out = document.createElement("div");
    out.className = "am-comb__result";
    out.setAttribute("aria-live", "polite");
    paper.appendChild(out);

    const act = document.createElement("div");
    act.className = "am-comb__actions";
    const go = button("pp-sticky pp-note-btn pp-sticky--c0 am-comb__go", "Combine");
    go.addEventListener("click", () => {
      const src = srcOf();
      const r = apply(state.a, src);
      if (r && r.refused) { out.dataset.state = "no"; out.textContent = `Not that one: ${r.refused}.`; return; }
      close();
    });
    const back = button("pp-sticky pp-note-btn am-comb__back", "Other equation");
    back.addEventListener("click", () => { state.b = null; state.ka = 1; state.kb = 1; render(); });
    act.append(go, back);
    if (state.pool.length < 2) back.hidden = true;
    paper.appendChild(act);
    box.appendChild(paper);
    refresh();
  }

  /** The line it would make, drawn under the two it comes from. */
  function refresh() {
    const out = box.querySelector(".am-comb__result");
    const go = box.querySelector(".am-comb__go");
    if (!out) return;
    out.textContent = "";
    const src = srcOf();
    const label = document.createElement("span");
    label.className = "am-comb__src";
    label.textContent = `${src.replace(/_/g, "")} gives`;
    const r = preview(src);
    if (r.refused) {
      out.dataset.state = "no";
      out.append(label, document.createTextNode(` nothing useful: ${r.refused}.`));
      go.disabled = true;
      return;
    }
    out.dataset.state = "ok";
    out.append(label, drawn(r.next, SIZE + 2));
    go.disabled = false;
  }

  return {
    get isOpen() { return !!state; },
    /**
     * @param a     the card it is done from
     * @param b     the other card, when it is already known (a wire); else chosen here
     * @param pool  the equations it may be combined with
     */
    open({ a, b = null, pool, onClose = null }) {
      close();
      state = { a, b, op: "−", ka: 1, kb: 1, pool, onClose };
      box.hidden = false;
      render();
      document.addEventListener("keydown", onKey);
      (box.querySelector(".am-comb__choice, .am-comb__go") || box).focus?.({ preventScroll: true });
    },
    close,
  };
}
