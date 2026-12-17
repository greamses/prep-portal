/* ═══════════════════════════════════════════════════════════════════════════
   THINGS IN FLIGHT

   When maths moves from one card to another — two equations combined into a
   third, an answer split into two cards, a value carried over from another
   card, a, b and c lifted out of an equation into the quadratic formula — the
   student should SEE it travel. A card that simply appears asks them to take
   on trust where it came from; one that is visibly built out of the others
   does not.

   Everything here is a ghost: a copy of the ink (or a little label) laid over
   the page at the place it starts, slid and scaled to where it lands, then
   thrown away. The real cards are never moved, so nothing here can leave the
   canvas in a wrong state — at worst a ghost is skipped.
   ═══════════════════════════════════════════════════════════════════════════ */

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* Where a ghost has to live to be seen: the page's frame is put in the
   browser's top layer (a popover), which paints over everything left on the
   body — so a ghost goes inside the frame, or into whatever is full screen. */
let layer = null;
const layerFor = (ref) => (ref?.closest?.(".am-frame")) || document.fullscreenElement || layer || document.body;

/** A copy of `el` (usually a row's SVG) sitting exactly over it, fixed to the window. */
function ghostOf(el, r = el.getBoundingClientRect(), host = layerFor(el)) {
  const g = el.cloneNode(true);
  g.removeAttribute("id");
  g.classList.add("am-ghost");
  Object.assign(g.style, {
    position: "fixed", left: `${r.left}px`, top: `${r.top}px`,
    width: `${r.width}px`, height: `${r.height}px`, margin: "0",
    transformOrigin: "0 0", pointerEvents: "none", zIndex: "10050",
  });
  host.appendChild(g);
  return g;
}

/** A small label — "a = 1", "x = 3" — centred on a point. */
function labelAt(text, r, host = layerFor(null)) {
  const g = document.createElement("span");
  g.className = "am-ghost am-ghost--label";
  g.textContent = text;
  host.appendChild(g);
  const w = g.offsetWidth, h = g.offsetHeight;
  Object.assign(g.style, { left: `${r.left + r.width / 2 - w / 2}px`, top: `${r.top + r.height / 2 - h / 2}px` });
  return g;
}

/** Slide-and-scale `g` (laid at `from`) onto the box `to`, then remove it. */
function travel(g, from, to, { duration = 620, delay = 0, keepRatio = false, fade = true } = {}) {
  let sx = to.width / Math.max(1, from.width);
  let sy = to.height / Math.max(1, from.height);
  if (keepRatio) sx = sy = Math.min(sx, sy) || 1;
  // land on the target's centre when the ratio is kept
  const dx = to.left + (to.width - from.width * sx) / 2 - from.left;
  const dy = to.top + (to.height - from.height * sy) / 2 - from.top;
  const anim = g.animate([
    { transform: "translate(0, 0) scale(1)", opacity: 0.95 },
    { offset: 0.15, transform: "translate(0, -6px) scale(1.04)", opacity: 1 },
    { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: fade ? 0.35 : 1 },
  ], { duration, delay, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "both" });
  return anim.finished.catch(() => {}).then(() => g.remove());
}

/** The ink of a card's working line (the live one, else the last). */
export const inkOf = (cardEl) =>
  cardEl.querySelector(".am-work.is-live svg") || [...cardEl.querySelectorAll(".am-work svg")].pop() || null;

/**
 * Build a new card out of others: a ghost of each source's working line flies
 * into the new card's first line, and the new card fades up as they arrive.
 * Its value chips (a formula's "a = 1") are held back for `labels`, if given.
 *
 * @param target   the new card's element (already on the canvas, in place)
 * @param sources  the elements of the cards it was made from
 * @param labels   [{ text, from: DOMRect, toEl }] small labels to fly too
 */
export async function flyInto(target, sources, { labels = [] } = {}) {
  if (reduced() || !target) return;
  layer = target.closest(".am-frame") || layer;
  const ink = inkOf(target);
  const to = (ink || target).getBoundingClientRect();
  const parts = sources.map((s) => inkOf(s)).filter(Boolean);
  if (!parts.length && !labels.length) return;

  target.classList.add("is-arriving");
  const held = labels.map((l) => l.toEl).filter(Boolean);
  held.forEach((el) => el.classList.add("is-held"));

  const trips = parts.map((p, i) => {
    const from = p.getBoundingClientRect();
    return travel(ghostOf(p, from), from, to, { delay: i * 110, keepRatio: true });
  });
  const flights = labels.map((l, i) => {
    const g = labelAt(l.text, l.from, layerFor(target));
    const from = g.getBoundingClientRect();
    const dest = (l.toEl || target).getBoundingClientRect();
    return travel(g, from, dest, { delay: 260 + i * 140, duration: 700, keepRatio: true, fade: false });
  });

  await wait(Math.max(0, parts.length * 110 + 380));
  target.classList.remove("is-arriving");
  target.classList.add("has-arrived");
  await Promise.all([...trips, ...flights]);
  held.forEach((el) => el.classList.remove("is-held"));
  setTimeout(() => target.classList.remove("has-arrived"), 400);
}

/* ── A combination, put together piece by piece ─────────────────────────────
   2·E_1 − E_2 is built in the order it is thought: 2(E_1's left side), then the
   sign, then E_2's left side; and only when the left is whole, the = and the
   right sides the same way. However many equations, every left side lands
   before any right side sets off. */

const SVGNS = "http://www.w3.org/2000/svg";
const centreX = (e) => { const b = e.getBBox(); return b.x + b.width / 2; };
/** The box round some ink, in its own drawing's units. */
function inkBox(els) {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const e of els) {
    const k = e.getBBox();
    l = Math.min(l, k.x); t = Math.min(t, k.y); r = Math.max(r, k.x + k.width); b = Math.max(b, k.y + k.height);
  }
  return { x: l, y: t, width: r - l, height: b - t };
}
const matrixOf = (svg) => { const m = svg.getScreenCTM(); return new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]); };
const isEq = (e) => (e.dataset.key || "").endsWith("#eq");

/** A line's ink, split at its = into left and right, each in reading order. */
function sidesOf(svg) {
  const all = [...svg.querySelectorAll(".am-ink > *")];
  const eq = all.find(isEq);
  if (!eq) return null;
  const at = centreX(eq);
  const rest = all.filter((e) => e !== eq).sort((a, b) => centreX(a) - centreX(b));
  return { eq, l: rest.filter((e) => centreX(e) < at), r: rest.filter((e) => centreX(e) > at) };
}

/** Which pieces of one side came from which equation. A factor or a bracket
    belongs to the equation it is wrapped round; the + or − between is its own. */
function shareOut(ink, owners) {
  const own = ink.map((e) => owners.findIndex((ids) => ids.has(e.dataset.node)));
  const groups = owners.map(() => ({ all: [], own: [] }));
  const signs = owners.map(() => []);
  const order = [...new Set(own.filter((i) => i >= 0))];
  if (order.length !== owners.length) return null;
  const first = (i) => own.indexOf(i), last = (i) => own.lastIndexOf(i);
  ink.forEach((e, at) => {
    let i = own[at];
    if (i >= 0) groups[i].own.push(e);
    else {
      const inside = order.find((g) => at > first(g) && at < last(g));
      const next = order.find((g) => first(g) > at);
      const before = order.filter((g) => last(g) < at).pop();
      if (inside !== undefined) i = inside;
      else if (before === undefined) i = next;
      else if (next === undefined) i = before;
      else {
        const sign = signs[next];
        if (!sign.length && /^[+−-]$/.test(e.textContent.trim())) { sign.push(e); return; }
        i = sign.length ? next : before;
      }
    }
    groups[i].all.push(e);
  });
  return { groups, signs };
}

/**
 * @param target  the new card's element, in place on the canvas
 * @param parts   [{ el, l: Set, r: Set }] each equation's card, and the ids of
 *                the nodes it gave to the new line's left and right
 * @param signs   boxes the signs start from (the panel's sign buttons), if any
 * @returns false when the line cannot be shared out, so the caller can fly it whole
 */
export function assemble(target, parts, signs = []) {
  const svg = target && inkOf(target);
  const to = svg && sidesOf(svg);
  if (!to) return false;
  if (reduced()) return true;
  const left = shareOut(to.l, parts.map((p) => p.l));
  const right = shareOut(to.r, parts.map((p) => p.r));
  if (!left || !right) return false;
  const host = layerFor(target);
  const ink = [to.eq, ...to.l, ...to.r];
  const veil = (els, on) => els.forEach((e) => { e.style.visibility = on ? "hidden" : ""; });
  veil(ink, true);

  /** A copy of some of the new line's ink, and the matrix that lays it home. */
  const lift = (els) => {
    const b = inkBox(els), pad = 3;
    const g = document.createElementNS(SVGNS, "svg");
    g.setAttribute("class", "am-ghost am-ghost--ink");
    g.setAttribute("viewBox", `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}`);
    g.setAttribute("width", b.width + 2 * pad);
    g.setAttribute("height", b.height + 2 * pad);
    for (const e of els) { const c = e.cloneNode(true); c.style.visibility = ""; g.appendChild(c); }
    host.appendChild(g);
    return { g, b, pad, home: () => matrixOf(svg).translate(b.x - pad, b.y - pad) };
  };
  const go = async (els, start, duration) => {
    if (!els.length) return;
    const { g, b, pad, home } = lift(els);
    try {
      const from = start(b, pad) || home(), end = home();
      const up = new DOMMatrix([1, 0, 0, 1, 0, -14]).multiply(from);
      await g.animate(
        [{ transform: `${from}` }, { offset: 0.22, transform: `${up}` }, { transform: `${end}` }],
        { duration, easing: "cubic-bezier(0.45, 0, 0.15, 1)", fill: "both" },
      ).finished;
    } catch { /* a ghost that cannot fly is skipped: the real ink is shown below */ }
    g.remove();
    veil(els, false);
  };

  /** From the equation's own card: its ink there laid exactly under its copy. */
  const fromCard = (part, side, own) => (b, pad) => {
    const there = part.el.isConnected && inkOf(part.el);
    const ends = there && sidesOf(there);
    if (!ends?.[side].length) return null;
    ends[side].forEach((e) => e.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 700, easing: "ease-in" }));
    const s = inkBox(ends[side]), o = inkBox(own);
    const k = s.width / Math.max(1, o.width);
    return matrixOf(there).translate(s.x, s.y).scale(k).translate(b.x - pad - o.x, b.y - pad - o.y);
  };
  /** From the button that set it, or from just above its place. */
  const fromSign = (r) => (b, pad) => {
    const end = matrixOf(svg);
    if (!r) return new DOMMatrix([1, 0, 0, 1, 0, -46]).multiply(end).translate(b.x - pad, b.y - pad);
    return new DOMMatrix([1, 0, 0, 1, r.left + r.width / 2, r.top + r.height / 2]).scale(Math.hypot(end.a, end.b)).translate(-b.width / 2 - pad, -b.height / 2 - pad);
  };

  (async () => {
    // Ten equations should not take five times as long as two.
    const pace = Math.max(0.5, Math.min(1, 3 / (parts.length + 1)));
    try {
      for (const [side, share] of [["l", left], ["r", right]]) {
        if (side === "r") {
          veil([to.eq], false);
          to.eq.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
        }
        for (let i = 0; i < parts.length; i++) {
          await go(share.signs[i], fromSign(signs[i - 1]), 420 * pace);
          await go(share.groups[i].all, fromCard(parts[i], side, share.groups[i].own), 760 * pace);
        }
      }
    } finally { veil(ink, false); }
  })();
  return true;
}

/**
 * Carry a label from one place to another before a move is made with it —
 * "x = 3" off the card that solved it onto the letter it is about to replace.
 */
export async function flyLabel(text, from, to, ref = null) {
  if (reduced() || !from || !to) return;
  const g = labelAt(text, from, layerFor(ref));
  await travel(g, g.getBoundingClientRect(), to, { duration: 560, keepRatio: true, fade: false });
}
