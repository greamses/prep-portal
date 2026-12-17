/* ═══════════════════════════════════════════════════════════════════════════
   THE MENU OF MOVES

   A chip that opens beside whatever term was tapped, saying what would be done
   to it: +5, ÷3, 20. On a canvas it has to follow the term rather than live in
   a side panel, or you lose your place every time you look away from what you
   are working on.

   One chip, not a menu. The choosing is done by picking the TERM — the tool
   already knows which move it would play on it (solve.js, bestOffers), and a
   list of sentences to read is slower than the algebra it is there to do.

   It sits in SCREEN coordinates, above the zoom transform, so the type stays
   readable however far out the canvas is zoomed.
   ═══════════════════════════════════════════════════════════════════════════ */

import { parse } from "./parse.js";
import { buildRow, paintRow, el } from "./render.js";
import { UI } from "/utils/components/ui-icons.js";

/** The moves that carry something over the equals sign. */
const MOVES = new Set(["across", "divide", "times"]);
const OPS = "+−÷×";
const FACE_SIZE = 16;

/** A curved arrow, drawn rather than typed so it can point either way. */
function arrow(dir) {
  const svg = el("svg", { class: `am-move__arrow am-move__arrow--${dir}`, viewBox: "0 0 28 9", "aria-hidden": "true" });
  svg.append(
    el("path", { d: "M3 8 Q14 -2 25 7", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" }),
    el("path", { d: "M20.5 6.2 L25 7 L24 2.6", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" }),
  );
  if (dir === "both") {
    svg.append(el("path", { d: "M7.5 6.2 L3 8 L3.6 3.4", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" }));
  }
  return svg;
}

/** Two arrows, one each way: two things changing places. */
function swapArrow() {
  const svg = el("svg", { class: "am-move__swap", viewBox: "0 0 24 14", "aria-hidden": "true" });
  const line = (d) => el("path", { d, fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round" });
  svg.append(
    line("M2 4.2 H21"), line("M17.2 1 L21 4.2 L17.2 7.4"),
    line("M22 9.8 H3"), line("M6.8 6.6 L3 9.8 L6.8 13"),
  );
  return svg;
}

/** One piece of a mark, typeset: an operator in front (−, +, ÷, ×) stays a
    glyph, and what follows is drawn by the canvas's own typesetter. Anything
    that will not parse (⇄, ⌫) is shown as it is written. */
function setPiece(holder, op, src) {
  if (op) {
    const o = document.createElement("span");
    o.className = "am-move__op";
    o.textContent = op;
    holder.appendChild(o);
  }
  try {
    const svg = paintRow(buildRow(parse(src), FACE_SIZE), { live: false });
    svg.classList.add("am-move__ink");
    holder.appendChild(svg);
  } catch {
    holder.appendChild(document.createTextNode(src));
  }
}

/** What a move looks like: the maths it writes, or an icon. Never a sentence:
    that is on the tooltip and the label a screen reader reads. */
export function face(offer) {
  const holder = document.createElement("span");
  holder.className = "am-move__face";
  holder.setAttribute("aria-hidden", "true");
  if (offer.icon) { holder.innerHTML = UI[offer.icon](24); return holder; }
  if (offer.faces) {
    holder.classList.toggle("am-move__face--stack", !!offer.stack);
    for (const f of offer.faces) {
      if (f.swap) holder.appendChild(swapArrow());          // the arrows of a swap, between the two things swapped
      else setPiece(holder, f.op, f.src);
    }
    return holder;
  }
  // A move named in words (a formula's name) is written, not typeset: maths
  // setting would run the words together into one long italic product.
  const mark = offer.mark || offer.label;
  // A mark that is English ("both sides", "combine with…") is words too.
  const words = offer.words || (/[A-Za-z]{2,}[ …]/.test(mark) && !/[=+^/*()]/.test(mark) ? mark : null);
  if (words) {
    holder.classList.add("am-move__face--words");
    holder.textContent = words;
    return holder;
  }
  if (OPS.includes(mark[0]) && mark.length > 1) setPiece(holder, mark[0], mark.slice(1));
  else setPiece(holder, "", mark);
  return holder;
}

export function createMenu(host) {
  const box = document.createElement("div");
  box.className = "am-menu";
  box.hidden = true;
  host.appendChild(box);

  let anchor = null;     // () => DOMRect | null

  function place() {
    if (box.hidden || !anchor) return;
    const rect = anchor();
    if (!rect) return hide();

    const frame = host.getBoundingClientRect();
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    const gap = 10;

    // Under the term by preference, above it when there is no room below.
    let top = rect.bottom - frame.top + gap;
    if (top + h > frame.height - 8) top = rect.top - frame.top - h - gap;
    top = Math.max(8, Math.min(frame.height - h - 8, top));

    let left = rect.left + rect.width / 2 - frame.left - w / 2;
    left = Math.max(8, Math.min(frame.width - w - 8, left));

    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  // Escape puts the menu away (the page clears the pick that opened it).
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || box.hidden) return;
    hide();
    box.dispatchEvent(new CustomEvent("am-menu-dismiss", { bubbles: true }));
  });

  function hide() {
    box.hidden = true;
    box.textContent = "";
    anchor = null;
  }

  return {
    el: box,

    /**
     * @param offers  what ops.js is offering for the tapped term
     * @param getRect where that term is, asked again whenever the canvas moves
     * @param onPick  called with the chosen offer
     */
    open(offers, getRect, onPick, { lead = 0 } = {}) {
      box.textContent = "";
      if (!offers.length) return hide();

      anchor = getRect;
      /* `lead`: show only the first few — the likeliest moves for this line —
         and keep the rest behind an arrow. The arrow is there whenever there is
         anything more at all, so it is always in the same place to look. */
      const folded = lead > 0 && offers.length > lead;
      const shown = folded ? offers.slice(0, lead) : offers;
      box.classList.toggle("is-folded", folded);
      for (const offer of shown) {
        const btn = document.createElement("button");
        btn.type = "button";
        // a move is written on a note, each on a paper of its own
        btn.className = offer.icon ? "am-move am-move--icon" : `am-move pp-sticky--c${box.children.length % 6}`;
        // A move that carries something over the = wears an arrow over it,
        // pointing the way it goes.
        if (MOVES.has(offer.key)) {
          btn.classList.add("am-move--across");
          btn.appendChild(arrow(offer.dir || "r"));
        }
        // The button says the move, in the two or three characters a person
        // would write, SET the way the canvas sets it — a fraction stacked, a
        // root with its bar. The sentence goes on the tooltip and on the label
        // a screen reader reads, so nothing is lost by not printing it.
        btn.appendChild(face(offer));
        btn.title = offer.label.replace(/arc(sin|cos|tan)/g, "$1⁻¹");
        btn.setAttribute("aria-label", offer.label);
        btn.addEventListener("click", (e) => { e.stopPropagation(); onPick(offer); });
        box.appendChild(btn);
      }
      if (folded) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "am-move am-move--more";
        more.innerHTML = UI.chevronRight(22);       // an icon, so flat: no paper
        const n = offers.length - lead;
        more.title = `${n} more move${n === 1 ? "" : "s"}`;
        more.setAttribute("aria-label", more.title);
        more.addEventListener("click", (e) => {
          e.stopPropagation();
          this.open(offers, getRect, onPick, { lead: 0 });
          box.querySelectorAll(".am-move")[lead]?.focus({ preventScroll: true });
        });
        box.appendChild(more);
      }

      box.hidden = false;
      place();
    },

    close: hide,
    reposition: place,
    get open$() { return !box.hidden; },
  };
}
