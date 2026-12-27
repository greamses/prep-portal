/* ============================================================================
   Radial menu: one key in a corner that opens a ring, and rings inside it
   ----------------------------------------------------------------------------
   Press the key: the main menus fan out round it. Press one: its own things
   open on a second ring, in that menu's colour. It lives in the top right
   corner of its parent, so the fan is a quarter turn: left round to down.

   radialMenu(host, {
     label,                    what the key is called
     groups: [{ label, icon, items: [button, …] }, { label, icon, run }]
   }) → { open(i), close(), show(button), mark(i) }

   A group with `run` in place of `items` has no ring of its own: pressing it
   does the thing and closes the menu. mark(i) shows which group is in force.

   The items are REAL buttons the page already has, with their own ids and
   handlers: the ring only moves them in. One that is `hidden` takes no place
   (and gets one when it is shown). Pressing an item closes the menu, unless it
   carries data-stay (a zoom key, a switch).
   ========================================================================== */
import { hideTip, setTip } from "/utils/components/tooltip.js";

const FROM = -8, TO = 98;                    // degrees: 0 is left of the key, 90 is under it
const SIZE = 180;
/** Both rings move out when there are more than four menus, so that their keys never touch. */
const rings = (count) => {
  const out = count > 4 ? 24 : 0;
  return { MAIN: { r: 92 + out, in: 66 + out, out: 117 + out }, SUB: { r: 146 + out, in: 121 + out, out: 173 + out, step: (17.6 * 146) / (146 + out) }, out };
};
const HUB = `<svg class="pp-ring__open" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.6" r="3" fill="var(--accent-secondary)"/><circle cx="19.4" cy="12" r="3" fill="var(--accent-danger)"/><circle cx="12" cy="19.4" r="3" fill="var(--accent-success)"/><circle cx="4.6" cy="12" r="3" fill="var(--accent-primary)"/><circle cx="12" cy="12" r="2.2" fill="var(--ink)"/></svg>
<svg class="pp-ring__shut" viewBox="0 0 24 24" aria-hidden="true"><g fill="var(--ink)" transform="rotate(45 12 12)"><rect x="10.6" y="3.6" width="2.8" height="16.8"/><rect x="3.6" y="10.6" width="16.8" height="2.8"/></g></svg>`;

const at = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [-r * Math.cos(a), r * Math.sin(a)];
};
/** A slice of a ring, from one angle to another. */
function slice(a, b, r0, r1) {
  const p = (deg, r) => at(deg, r).map((v) => v.toFixed(1)).join(" ");
  return `M${p(a, r1)}A${r1} ${r1} 0 0 0 ${p(b, r1)}L${p(b, r0)}A${r0} ${r0} 0 0 1 ${p(a, r0)}Z`;
}

export function radialMenu(host, { label = "Menu", groups }) {
  const { MAIN, SUB, out } = rings(groups.length);
  host.classList.add("pp-ring");
  host.style.setProperty("--ring-out", out + "px");
  host.innerHTML = `
    <svg class="pp-ring__paper" viewBox="${-SIZE} ${-SIZE} ${SIZE * 2} ${SIZE * 2}" aria-hidden="true"><g></g><g></g></svg>
    <div class="pp-ring__fan" role="group"></div>
    <span class="pp-ring__name" aria-hidden="true"></span>
    <button type="button" class="pp-ring__hub pp-plain" aria-expanded="false">${HUB}</button>`;
  const hub = host.querySelector(".pp-ring__hub"), fan = host.querySelector(".pp-ring__fan");
  const [mainPaper, subPaper] = host.querySelectorAll(".pp-ring__paper g");
  const name = host.querySelector(".pp-ring__name");
  fan.setAttribute("aria-label", label);
  hub.setAttribute("aria-label", label);
  setTip(hub, label, "left");
  let isOpen = false, chosen = -1, marked = -1;
  // the paper under the fan says what the key in hand is, or else which menu is open
  const say = (key) => { name.textContent = !isOpen ? "" : key?.dataset.tip || menus[chosen]?.label || label; };

  const wedge = (TO - FROM) / groups.length;
  const seat = (el, deg, r) => {
    const [x, y] = at(deg, r);
    el.style.setProperty("--x", x.toFixed(1) + "px");
    el.style.setProperty("--y", y.toFixed(1) + "px");
  };
  const menus = groups.map((g, i) => {
    const key = document.createElement("button");
    key.type = "button";
    key.className = "pp-ring__key pp-ring__group pp-plain";
    key.innerHTML = g.icon;
    key.setAttribute("aria-label", g.label);
    if (!g.run) key.setAttribute("aria-expanded", "false");
    setTip(key, g.label, "left");
    key.onclick = () => {
      if (g.run) { close(); hub.focus({ preventScroll: true, focusVisible: false }); return g.run(); }
      chosen = chosen === i ? -1 : i;
      draw();
    };
    const deg = FROM + wedge * (i + 0.5);
    seat(key, deg, MAIN.r);
    if (g.run) { fan.append(key); return { ...g, items: [], key, deg }; }
    const ring = document.createElement("div");
    ring.className = "pp-ring__sub";
    ring.setAttribute("role", "group");
    ring.setAttribute("aria-label", g.label);
    for (const b of g.items) {
      b.classList.add("pp-ring__key", "pp-ring__item", "pp-plain");
      ring.append(b);
    }
    fan.append(key, ring);
    return { ...g, key, ring, deg };
  });

  const shown = (m) => m.items.filter((b) => !b.hidden);

  function draw() {
    host.classList.toggle("is-open", isOpen);
    hub.setAttribute("aria-expanded", String(isOpen));
    mainPaper.innerHTML = isOpen ? menus.map((m, i) =>
      `<path class="pp-ring__slice${i === chosen || (chosen < 0 && i === marked) ? " is-on" : ""}" data-c="${i % 4}" d="${slice(FROM + wedge * i + 0.6, FROM + wedge * (i + 1) - 0.6, MAIN.in, MAIN.out)}"/>`).join("") : "";
    menus.forEach((m, i) => {
      const on = isOpen && i === chosen;
      if (marked >= 0) m.key.setAttribute("aria-current", String(i === marked));
      if (!m.ring) return;
      m.ring.classList.toggle("is-on", on);
      m.key.setAttribute("aria-expanded", String(on));
    });
    const m = isOpen && menus[chosen];
    say(fan.querySelector(".pp-ring__key:is(:hover, :focus-visible)"));
    if (!m) { subPaper.innerHTML = ""; return; }
    const items = shown(m), span = items.length * SUB.step;
    const start = Math.max(FROM, Math.min(TO - span, m.deg - span / 2)); // under its menu, inside the quarter
    subPaper.innerHTML = `<path class="pp-ring__slice is-on" data-c="${chosen % 4}" d="${slice(start, start + span, SUB.in, SUB.out)}"/>`;
    items.forEach((b, i) => seat(b, start + SUB.step * (i + 0.5), SUB.r));
  }

  const open = (i = -1) => { isOpen = true; chosen = i; hideTip(); draw(); };
  const close = () => { if (isOpen) { isOpen = false; chosen = -1; draw(); } };

  for (const [on, off] of [["pointerover", "pointerout"], ["focusin", "focusout"]]) {
    fan.addEventListener(on, (e) => say(e.target.closest(".pp-ring__key")));
    fan.addEventListener(off, () => say());
  }
  hub.onclick = () => (isOpen ? close() : open());
  fan.addEventListener("click", (e) => {
    const b = e.target.closest(".pp-ring__item");
    if (b && !b.hasAttribute("data-stay")) close();
  });
  document.addEventListener("pointerdown", (e) => { if (isOpen && !host.contains(e.target)) close(); }, true);
  host.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen) {
      const m = menus[chosen];
      if (m) { chosen = -1; draw(); m.key.focus(); } else { close(); hub.focus(); }
    } else if (/^Arrow/.test(e.key) && isOpen) {
      const m = menus[chosen], keys = menus.map((x) => x.key), me = document.activeElement;
      const row = m && shown(m).includes(me) ? shown(m) : keys;
      const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? -1 : 1; // the fan runs left, then down
      row[(row.indexOf(me) + step + row.length) % row.length]?.focus();
    } else {
      if (e.key === "Enter" || e.key === " ") e.stopPropagation(); // a press of the key in hand, not the page's shortcut
      return;
    }
    e.preventDefault();
    e.stopPropagation(); // the arrows are the page's own keys too
  });
  // a key that appears or goes while its ring is open: the ring closes up round it
  new MutationObserver(() => { if (isOpen) draw(); }).observe(fan, { subtree: true, attributes: true, attributeFilter: ["hidden", "data-tip"] });

  draw();
  return { open, close, mark: (i) => { marked = i; draw(); }, show: (button) => open(menus.findIndex((m) => m.items.includes(button))) };
}
