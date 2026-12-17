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

/**
 * Carry a label from one place to another before a move is made with it —
 * "x = 3" off the card that solved it onto the letter it is about to replace.
 */
export async function flyLabel(text, from, to, ref = null) {
  if (reduced() || !from || !to) return;
  const g = labelAt(text, from, layerFor(ref));
  await travel(g, g.getBoundingClientRect(), to, { duration: 560, keepRatio: true, fade: false });
}
