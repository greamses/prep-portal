/* ═══════════════════════════════════════════════════════════════════════════
   THE COACH — the guides that sit ON the canvas, beside the maths.

   The panel guide (guide.js) lists every gesture; nobody reads a list before
   they try something. These say one thing at a time, where it happens:

     · a first visit gets a note offering a 30-second walk-through: PrepBot
       puts 2x + 3 = 11 on the canvas and the student taps their way to x = 4,
       each step pointed at on the glyph itself;
     · the bulb on the tool bar points at the term the solver would work on
       next (press it again and it names the move) — help asked for, never
       pushed, so the thinking stays the student's;
     · two equations that share letters are said to go together, with the two
       ways of putting them together offered by name;
     · an answer is never just left there: one letter found is carried into the
       other card, and when every letter is known the answer is written out
       and checked in the equations it came from.

   Everything here only POINTS. Every move is still made by the student's own
   tap, through the same menu and the same verifier.
   ═══════════════════════════════════════════════════════════════════════════ */

import * as A from "./ast.js";
import * as R from "./rational.js";
import { plain } from "./layout.js";
import { nextMove } from "./solve.js";
import { atomOffers } from "./ops.js";
import { valueAt } from "./verify.js";
import { hasMatrix } from "./matrix-eval.js";
import { matrixRoutes, rowsState, systemOf } from "./row-moves.js";
import { tex } from "./to-tex.js";
import { face } from "./menu.js";
import { UI } from "/utils/components/ui-icons.js";
import { mathNode, mathReady, preloadMath, whenMathDrawn } from "/utils/components/sticky-math.js";

const SEEN = "am-coach-v1";
const SUBS = "₀₁₂₃₄₅₆₇₈₉";
const pretty = (t) => String(t).replace(/\b([A-Za-z])_(\d+)\b/g, (_, l, d) => l + [...d].map((c) => SUBS[c]).join(""));
const fmt = (v) => (v && typeof v === "object" && "n" in v ? R.toText(v) : String(v));

const seen = () => { try { return localStorage.getItem(SEEN) === "1"; } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(SEEN, "1"); } catch { /* not kept */ } };

/** A place for set maths in a note: the words until MathJax has drawn it, and
    always for a screen reader. Filled in by setMaths once it is on the page. */
const attr = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const maths = (source, words) => `<span class="am-coach__tex" role="img" aria-label="${attr(words)}" data-tex="${attr(`\\displaystyle ${source}`)}">${attr(words)}</span>`;
function setMaths(root) {
  const spots = [...root.querySelectorAll(".am-coach__tex[data-tex]")];
  if (!spots.length) return;
  if (!mathReady()) { preloadMath(); whenMathDrawn(() => { if (mathReady()) setMaths(root); }); return; }
  for (const s of spots) {
    const svg = mathNode(s.dataset.tex).querySelector("svg");
    if (svg) s.replaceChildren(svg);              // else the words stay
    s.removeAttribute("data-tex");
  }
}
const answerOf = (sv) => maths(`${tex(A.vr(sv.name))} = ${tex(sv.expr || A.numberNode(sv.value))}`, `${sv.name} = ${sv.text}`);

/** Same move, however it was reached: the same chip (what it does or what the
    term becomes) is the same next line, whatever the menu calls it. */
const sameMove = (a, b) => (a.mark && a.mark === b.mark) || (a.key === b.key && a.label === b.label);

export function createCoach({ frame, api }) {
  /* ── The pieces on screen ─────────────────────────────────────────────── */
  const ring = document.createElement("div");
  ring.className = "am-coach-ring";
  ring.hidden = true;
  const bubble = document.createElement("div");
  bubble.className = "am-coach pp-sticky";
  bubble.hidden = true;
  bubble.setAttribute("role", "status");
  frame.append(ring, bubble);

  let target = null;          // () => DOMRect | null — what the ring sits on
  let anchor = null;          // () => DOMRect | null — what the bubble sits beside
  let prefer = "above";
  let raf = 0;

  function place() {
    raf = 0;
    const f = frame.getBoundingClientRect();
    const t = target?.();
    if (t && t.width) {
      ring.hidden = false;
      const pad = 5;
      Object.assign(ring.style, {
        left: `${t.left - f.left - pad}px`, top: `${t.top - f.top - pad}px`,
        width: `${t.width + 2 * pad}px`, height: `${t.height + 2 * pad}px`,
      });
    } else ring.hidden = true;

    if (!bubble.hidden) {
      const a = anchor?.() || t;
      const w = bubble.offsetWidth, h = bubble.offsetHeight;
      let left, top;
      const floor = f.height - 72;                           // the tool bar along the bottom
      if (a && a.width) {
        left = a.left + a.width / 2 - f.left - w / 2;
        const above = a.top - f.top - h - 16, below = a.bottom - f.top + 16;
        // above what it talks about (below, for a chip: the card is above it)…
        top = prefer === "below" ? below : above;
        // …the other way when there is no room
        if (prefer === "below" ? top + h > floor : top < 10) top = prefer === "below" ? above : below;
        // still no room (a tall card): beside it
        if (top < 10 || top + h > floor) {
          top = a.top - f.top;
          left = a.right - f.left + 16 + w < f.width ? a.right - f.left + 16 : a.left - f.left - w - 16;
        }
      } else {
        left = (f.width - w) / 2;
        top = 22;                                            // at the top, clear of the keypad drawer
      }
      bubble.style.left = `${Math.max(10, Math.min(f.width - w - 10, left))}px`;
      bubble.style.top = `${Math.max(10, Math.min(floor - h, top))}px`;
    }
    if (!ring.hidden || !bubble.hidden) raf = requestAnimationFrame(place);
  }
  const follow = () => { if (!raf) raf = requestAnimationFrame(place); };

  /** Say something on the canvas. `buttons` is [{ text, go, primary }]. */
  function show(html, { at = null, on = null, buttons = [], below = false } = {}) {
    prefer = below ? "below" : "above";
    bubble.innerHTML = `<p class="am-coach__say">${html}</p>`;
    if (buttons.length) {
      const row = document.createElement("div");
      row.className = "am-coach__row";
      for (const b of buttons) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `pp-sticky pp-note-btn am-coach__btn pp-sticky--c${b.primary ? 3 : 2}`;
        // a move wears what it writes, as it does on the menu; the words are the tip
        if (b.offer) { btn.appendChild(face(b.offer)); btn.setAttribute("aria-label", b.offer.label); btn.dataset.tip = b.offer.label; } else btn.textContent = b.text;
        btn.addEventListener("click", (e) => { e.stopPropagation(); b.go(); });
        row.appendChild(btn);
      }
      bubble.appendChild(row);
    }
    const x = document.createElement("button");
    x.type = "button";
    x.className = "am-coach__x";
    x.setAttribute("aria-label", "Close");
    x.innerHTML = UI.close(12);
    x.addEventListener("click", (e) => { e.stopPropagation(); hide(); endTour(); });
    bubble.appendChild(x);
    setMaths(bubble);
    bubble.hidden = false;
    target = on;
    anchor = at;
    follow();
  }
  function hide() { bubble.hidden = true; ring.hidden = true; target = anchor = null; }
  function point(on) { target = on; follow(); }

  /* ── Where on a card a move is made ───────────────────────────────────── */
  /** The glyph to tap for the solver's next move on this card, and the label
      that move wears in the menu that glyph opens. */
  /** A letter this card holds that another card has found (a number, or in
      terms of the other letter): putting it in is the next step — it is how two
      equations become one. */
  function substTap(card) {
    const eq = card.equation;
    const own = card.solvedValue?.name;
    for (const other of api.cards()) {
      if (other === card) continue;
      const sv = other.solvedValue;
      if (!sv || sv.name === own || !A.varsIn(eq).includes(sv.name)) continue;
      // a number is always worth putting in; an expression only where it leaves fewer letters
      if (sv.expr && A.varsIn(sv.expr).some((v) => v !== own && !A.varsIn(eq).includes(v))) continue;
      const hit = [...card.el.querySelectorAll(".am-work.is-live .am-hit[data-key]")].find((h) => h.getAttribute("aria-label") === sv.name);
      if (hit) return { hit, key: hit.dataset.key, label: `Use ${sv.name} = ${sv.text}`, prefix: true, term: sv.name, why: `${sv.name} = ${sv.text} is known from ${pretty(other.name)}` };
    }
    return null;
  }

  /** Is there a card that has already found every one of these letters? */
  const allFound = (letters) => letters.every((l) => api.cards().some((c) => c.solvedValue?.name === l && !c.solvedValue.expr));
  const hitsOf = (card) => [...card.el.querySelectorAll(".am-work.is-live .am-hit[data-key]")];
  /** A matrix: the number the next row move is made on, or the way to finish. */
  function matrixTap(card) {
    const eq = card.equation;
    const rows = rowsState(eq);
    const tapOn = (hit, offer, why) => (hit ? { hit, key: hit.dataset.key, label: offer.label, term: "", move: offer, why, prefix: true } : null);
    if (rows?.next) {
      const inside = new Set();
      A.walk(A.findById(eq, rows.next.nodeId), (n) => inside.add(n.id));
      return tapOn(hitsOf(card).find((h) => inside.has(h.dataset.key.split("#")[0])), rows.next.offer, rows.next.offer.why);
    }
    if (rows) return rows.end === "one" && !allFound(rows.letters) ? tapOn(hitsOf(card).find((h) => h.dataset.key.endsWith("#lb")), rows.read, "Each row is an answer now") : null;
    const way = matrixRoutes(eq)[0];
    if (!way || allFound(A.varsIn(eq))) return null;
    if (!systemOf(eq) && !/answers/.test(way.label) && nextMove(eq, { given: card.given })) return null;     // still to be tidied
    return tapOn(hitsOf(card).find((h) => h.dataset.key.endsWith("#eq")), way, systemOf(eq) ? "This can be finished now" : "Each row is an equation");
  }

  function nextTap(card) {
    const eq = card.equation;
    const matrix = matrixTap(card);
    if (matrix || rowsState(eq)) return matrix;
    if (hasMatrix(eq) && allFound(A.varsIn(eq)) && A.varsIn(eq).length) return null;
    if (A.varsIn(eq).length >= 2 || card.solvedValue?.expr) {
      const s = substTap(card);
      if (s) return s;
    }
    if (card.solved) return null;
    let m = null;
    try { m = nextMove(eq, { given: card.given }); } catch { m = null; }
    if (!m) return twoLetters(card);
    const term = A.findById(eq, m.termId);
    const inside = new Set();
    if (term) A.walk(term, (n) => inside.add(n.id));
    const hits = [...card.el.querySelectorAll(".am-work.is-live .am-hit[data-key]")]
      .filter((h) => inside.has(h.dataset.key.split("#")[0]));
    // the glyph whose own menu really offers this move; a bracket only if nothing
    // else does (it is a sliver: a tap on it lands on what is beside it)
    const thin = (h) => /^#(lp|rp)/.test(h.dataset.key.slice(h.dataset.key.indexOf("#")));
    for (const h of [...hits].sort((a, b) => thin(a) - thin(b))) {
      let offers = [];
      try { offers = atomOffers(eq, h.dataset.key, { given: card.given }); } catch { offers = []; }
      const same = offers.find((o) => sameMove(o, m.offer));
      if (same) return { hit: h, key: h.dataset.key, label: same.label, term: plain(term), move: m.offer };
    }
    return hits[0] ? { hit: hits[0], key: hits[0].dataset.key, label: m.offer.label, term: plain(term), move: m.offer } : null;
  }
  /** Two letters and no number for either: the step is to get one letter on
      its own — the one standing alone (y in x + y = 7), by moving the rest of
      its side across. */
  function twoLetters(card) {
    const eq = card.equation;
    if (eq.kind !== "eq" || A.varsIn(eq).length < 2) return null;
    for (const side of ["l", "r"]) {
      const terms = A.termsOf(eq[side]);
      const alone = terms.find((t) => t.kind === "var" || (t.kind === "neg" && t.k?.kind === "var"));
      if (!alone || terms.length < 2) continue;
      const other = terms.find((t) => t !== alone);
      const inside = new Set();
      A.walk(other, (n) => inside.add(n.id));
      for (const h of card.el.querySelectorAll(".am-work.is-live .am-hit[data-key]")) {
        if (!inside.has(h.dataset.key.split("#")[0])) continue;
        let offers = [];
        try { offers = atomOffers(eq, h.dataset.key, { given: card.given }); } catch { offers = []; }
        const across = offers.find((o) => o.key === "across");
        if (across) {
          const L = alone.kind === "var" ? alone.name : alone.k.name;
          return { hit: h, key: h.dataset.key, label: across.label, term: plain(other), move: across, why: `to get ${L} on its own` };
        }
      }
    }
    return null;
  }

  const menuRect = () => (api.menuEl.hidden ? null : api.menuEl.getBoundingClientRect());
  const rectOf = (el) => () => (el?.isConnected ? el.getBoundingClientRect() : null);
  const chipFor = (label) => () => {
    const chip = [...api.menuEl.querySelectorAll(".am-move")].find((b) => (b.getAttribute("aria-label") || "").startsWith(label));
    return chip ? chip.getBoundingClientRect() : null;
  };
  /** "the 3", "the −", "the fraction bar": what a glyph is called in a sentence. */
  const glyphName = (hit) => {
    const t = (hit.getAttribute("aria-label") || "").trim();
    if (!t) return "the one ringed";
    const NAMES = { "(": "the bracket", ")": "the bracket", "−": "the minus sign", "-": "the minus sign", "+": "the plus sign", "=": "the equals sign", "×": "the times sign", "·": "the times sign", "±": "the ±" };
    if (NAMES[t]) return NAMES[t];
    return /^the /.test(t) ? t : `the ${t}`;
  };

  /* ── The walk-through ─────────────────────────────────────────────────── */
  let tour = null;             // { card, step, tap }
  function endTour() {
    if (!tour) return;
    // The walk-through's card goes with it: its x = 4 is not the student's x.
    const done = tour.card;
    tour = null;
    if (done?.el.isConnected) api.removeCard(done);
    markSeen();
    frame.classList.remove("am-touring");
  }

  async function startTour() {
    hide();
    markSeen();
    api.closeDrawer();
    const card = api.addProblem("2x+3=11");
    if (!card) return;
    tour = { card, step: 0, tap: null };
    frame.classList.add("am-touring");
    requestAnimationFrame(() => requestAnimationFrame(() => tourNext()));
  }

  function tourNext() {
    if (!tour) return;
    const { card } = tour;
    if (!card.el.isConnected) return endTour();
    if (card.solved) {
      const sv = card.solvedValue;
      show(`${sv ? `${answerOf(sv)}.` : "<b>Solved.</b>"} Every line was checked, so a move can never break the equation. Now your own: press <b>+</b> and type one in.${document.documentElement.hasAttribute("data-pp-demo-on") ? " The demo has room for three." : ""}`, {
        at: rectOf(card.el),
        buttons: [{ text: "Got it", primary: true, go: () => { hide(); endTour(); } }],
      });
      return;
    }
    const tap = nextTap(card);
    if (!tap) { hide(); return endTour(); }
    tour.tap = tap;
    api.reveal(card.el);
    const first = tour.step === 0;
    const what = glyphName(tap.hit);
    show(first
      ? `Every number, letter and sign can be tapped. <b>Tap ${what}.</b>`
      : `The new line goes under the old one, so nothing is lost. Next: <b>tap ${what}</b>.`,
      { on: rectOf(tap.hit), at: rectOf(card.el) });
  }

  /* ── The bulb ─────────────────────────────────────────────────────────── */
  let lastHint = null;          // { card, line } — a second press names the move
  function hint(only = null) {
    const all = api.cards();
    if (!all.length) return api.say("Put a problem on the canvas first: press +.");
    // The card being worked on first; then any other card that has a step left.
    const order = [only, api.active(), ...all.slice().reverse()].filter((c, i, a) => c && a.indexOf(c) === i);
    let card = null, tap = null;
    for (const c of order) { tap = nextTap(c); if (tap) { card = c; break; } }
    if (!tap) {
      const first = order[0];
      return api.say(first.solved ? `${pretty(first.name)} is finished.` : "I cannot see a move that gets closer from here. Try the = for moves on the whole line.", first.solved ? "ok" : "");
    }
    api.reveal(card.el);       // what is pointed at has to be in sight (a phone shows one card)
    const line = plain(card.equation);
    const again = lastHint && lastHint.card === card && lastHint.line === line;
    lastHint = { card, line };
    if (again && card.picked === tap.key) {
      show(`Pick <b>“${tap.label}”</b>.`, { on: chipFor(tap.label), at: menuRect, below: true });
    } else if (again) {
      show(`Tap <b>${glyphName(tap.hit)}</b>, then pick <b>“${tap.label}”</b>.`, { on: rectOf(tap.hit), at: rectOf(card.el) });
    } else {
      show(`${tap.why ? (tap.prefix ? `${tap.why}. ` : `Two letters here, so the first job is ${tap.why}. `) : ""}Look at <b>${glyphName(tap.hit)}</b>. What could you do to it? <span class="am-coach__more">(Press the bulb again for the move.)</span>`, { on: rectOf(tap.hit), at: rectOf(card.el) });
    }
  }

  /* ── Two equations that go together ───────────────────────────────────── */
  const paired = new Set();     // "uidA|uidB" already pointed out
  const lettersOf = (c) => A.varsIn(c.first).filter((v) => !(c.given && v in c.given));
  function pairFor(card) {
    if (card.equation.kind !== "eq") return null;
    const mine = lettersOf(card);
    if (mine.length < 2) return null;
    for (const other of api.cards()) {
      if (other === card || other.equation.kind !== "eq" || other.solved) continue;
      const shared = lettersOf(other).filter((v) => mine.includes(v));
      if (shared.length >= 2) return { other, shared };
    }
    return null;
  }
  function offerPair(card) {
    if (tour) return;
    const p = pairFor(card);
    if (!p) return;
    const id = [card.name, p.other.name].sort().join("|");
    if (paired.has(id)) return;
    paired.add(id);
    const [a, b] = [pretty(p.other.name), pretty(card.name)];
    show(`<b>${a}</b> and <b>${b}</b> share ${p.shared.join(" and ")}: they go together. Two ways in:`, {
      at: rectOf(card.el),
      buttons: [
        { text: "Combine them", primary: true, go: () => { hide(); api.openCombine(p.other, card); } },
        {
          text: "Substitute",
          go: () => show(`Get one letter on its own in either card (say <b>${p.shared[1]} = …</b>). Then tap that letter in the other card: its menu offers <b>Use ${p.shared[1]} = …</b>.`, { at: rectOf(card.el), buttons: [{ text: "OK", go: hide }] }),
        },
      ],
    });
  }

  /* ── An answer is never just left there ───────────────────────────────── */
  const announced = new Set();
  function afterSolve(card) {
    const sv = card.solvedValue;
    if (!sv || sv.expr) return;
    const known = {};
    for (const c of api.cards()) {
      const v = c.solvedValue;
      if (v && !v.expr && !(v.name in known)) known[v.name] = v;
    }
    // The cards this answer belongs to: every card holding its letter.
    const family = api.cards().filter((c) => c.equation.kind === "eq" && A.varsIn(c.first).includes(sv.name));
    // Checked in equations, not in a matrix made from them; and in the problem's own
    // lines rather than a line this letter was worked out on.
    const wide = family.filter((c) => A.varsIn(c.first).length > 1 && !hasMatrix(c.first));
    const originals = wide.length ? wide : [card];
    const letters = [...new Set(originals.flatMap((c) => A.varsIn(c.first)))];
    const missing = letters.filter((l) => !(l in known));

    if (missing.length) {
      // Somewhere the found letter can go next.
      const into = api.cards().find((c) => c !== card && !c.solved && A.varsIn(c.equation).includes(sv.name));
      if (!into) return;
      api.reveal(into.el);
      const hit = [...into.el.querySelectorAll(".am-work.is-live .am-hit[data-key]")]
        .find((h) => h.getAttribute("aria-label") === sv.name);
      show(`<b>${sv.name} = ${sv.text}</b>. Now find ${missing.join(" and ")}: tap the <b>${sv.name}</b> in ${pretty(into.name)} and choose <b>Use ${sv.name} = ${sv.text}</b>.`, {
        on: hit ? rectOf(hit) : rectOf(into.el), at: rectOf(into.el),
      });
      return;
    }

    // Everything is known: write it out and check it where it came from.
    const key = letters.sort().map((l) => `${l}=${known[l].text}`).join(",");
    if (announced.has(key) || tour) return;
    announced.add(key);
    const env = Object.fromEntries(letters.map((l) => [l, R.toNumber(known[l].value)]));
    const checks = originals
      .filter((c, i, all) => all.findIndex((d) => plain(d.first) === plain(c.first)) === i)
      .map((c) => {
        const f = c.first;
        let ok = false;
        try {
          ok = Math.abs(valueAt(f.l, env) - valueAt(f.r, env)) < 1e-9 * (1 + Math.abs(valueAt(f.r, env)));
        } catch { ok = false; }
        return `<li class="${ok ? "is-ok" : "is-no"}"><span class="am-coach__tick">${ok ? "✓" : "✗"}</span> ${maths(tex(f), plain(f))} <em>${ok ? "works" : "does not work"}</em></li>`;
      });
    const answer = letters.map((l) => answerOf(known[l])).join(", ");
    show(`<b>Answer:</b> ${answer}<br>Checked in the ${checks.length > 1 ? "equations" : "equation"} it came from:<ul class="am-coach__checks">${checks.join("")}</ul>`, {
      at: rectOf(card.el),
      buttons: [{ text: "Done", primary: true, go: hide }],
    });
  }

  /* ── What the workspace tells us ──────────────────────────────────────── */
  function onCard(card) {
    if (tour) return;
    setTimeout(() => offerPair(card), 700);
  }
  /** A matrix has just been made: what it is for, and the ways to finish. */
  function onMatrix(card) {
    if (tour || !card) return;
    if (rowsState(card.equation)) {
      return show("Each row is an equation with its letters left out. <b>The aim:</b> 1s down the slope and 0s everywhere else before the bar. Then each row is an answer. Tap any number and I offer the row move that fixes it.", {
        at: rectOf(card.el), buttons: [{ text: "Show me the first one", primary: true, go: () => { hint(card); hint(card); } }],
      });
    }
    const ways = matrixRoutes(card.equation);
    if (ways.length < 2) return;
    show("The numbers in front × the letters = the answers. Pick a way to finish:", {
      at: rectOf(card.el),
      buttons: ways.map((w, i) => ({ offer: w, primary: !i, go: () => { hide(); api.play(card, w); } })),
    });
  }
  /** The rows have nothing left to do: say what they say. */
  function rowsDone(card) {
    const rows = rowsState(card.equation);
    if (!rows || !card.el.isConnected) return;
    if (rows.end === "one") {
      show("Done: 1s down the slope, 0s everywhere else. Put the letters back and <b>each row is an answer</b>.", {
        at: rectOf(card.el), buttons: [{ offer: rows.read, primary: true, go: () => { hide(); api.play(card, rows.read); } }],
      });
    } else {
      show(rows.end === "none"
        ? "One row now says <b>0 = a number that is not 0</b>. That can never be true, so <b>no values fit every equation</b>."
        : "There are fewer useful rows than letters: one equation was another in disguise. So there are <b>endless answers</b>. Pick any value for one letter and the rows give the rest.", {
        at: rectOf(card.el), buttons: [{ text: "OK", primary: true, go: hide }],
      });
    }
  }
  const answered = (card) => setTimeout(() => card?.solved && afterSolve(card), 700);

  function onGrow(card) {
    if (tour && card === tour.card) { tour.step++; return setTimeout(tourNext, 450); }
    if (!bubble.hidden && !tour) hide();
    if (card.solved) setTimeout(() => (rowsState(card.equation) ? rowsDone(card) : afterSolve(card)), 500);
  }
  function onPick(card, picked) {
    if (!tour || card !== tour.card || !tour.tap) return;
    if (picked === tour.tap.key) {
      const label = tour.tap.label;
      setTimeout(() => show(`These are the moves that fit ${glyphName(tour.tap.hit)}. <b>Pick “${label}”.</b> <span class="am-coach__more">(The arrow › shows the rest.)</span>`,
        { on: chipFor(label), at: menuRect, below: true }), 60);
    } else if (picked) {
      show(`That works too, but for this walk-through <b>tap ${glyphName(tour.tap.hit)}</b>.`, { on: rectOf(tour.tap.hit), at: rectOf(card.el) });
    }
  }

  /** The canvas is empty and this is a first visit: offer the walk-through. */
  function welcome() {
    if (seen() || api.cards().length) return;
    show(`<b>Algebra Moves.</b> Type an equation, then solve it by tapping: tap a number, choose what to do with it, and the next line is written for you.`, {
      buttons: [
        { text: "Show me (30 s)", primary: true, go: startTour },
        { text: "I'll explore", go: () => { hide(); markSeen(); } },
      ],
    });
  }

  /** The free demo has run its course: say what a plan is, and where. */
  function demoOver() {
    show(`That's the demo. <b>Algebra Moves opens fully with a Prep Portal plan</b>: as many problems as you like, formulas, graphs and saved work.`, {
      buttons: [
        { text: "See plans", primary: true, go: () => { location.href = "/subscribe.html#plans"; } },
        { text: "Sign in", go: () => { location.href = "/?login=1&next=" + encodeURIComponent(location.pathname); } },
      ],
    });
  }

  return { welcome, startTour, hint, onMatrix, answered, onCard, onGrow, onPick, hide, demoOver, get touring() { return !!tour; } };
}
