/* ============================================================================
   Cartesian Art: the panels (Graph, Position, Shapes, Points, Paint, Transform)
   ----------------------------------------------------------------------------
   Each has a key in the menu ring (ring.js). One panel is open at a time; its
   key again, or the panel's own arrow, puts it away.
   ========================================================================== */

import { makeDraggable } from "./draggable.js";

const OPEN_KEY = "ca-rail-open-v1";

export function initToolRail(scope = document) {
  const btns = [...scope.querySelectorAll(".ca-toolrail-btn[data-panel]")];

  // only docks that have a key of their own are part of the accordion (the steering
  // pad is extracted and toggled separately — see main.js initSteer)
  const docks = {};
  btns.forEach((b) => {
    const d = scope.querySelector(`.ca-dock[data-dock="${b.dataset.panel}"]`);
    if (d) docks[b.dataset.panel] = d;
  });

  let open = "shapes"; // first visit: show a useful panel
  try {
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved !== null) open = saved || null; // "" = deliberately all-closed
  } catch {}
  if (open && !docks[open]) open = null;

  const apply = () => {
    for (const k in docks) docks[k].classList.toggle("is-open", k === open);
    btns.forEach((b) => b.classList.toggle("is-active", b.dataset.panel === open));
    try { localStorage.setItem(OPEN_KEY, open || ""); } catch {}
  };

  btns.forEach((b) => {
    b.addEventListener("click", () => {
      open = open === b.dataset.panel ? null : b.dataset.panel;
      apply();
    });
  });

  // the panel's chevron closes it; each panel is draggable by its header
  for (const k in docks) {
    docks[k].querySelector(".ca-dock-toggle")?.addEventListener("click", (e) => {
      e.stopPropagation();
      open = null;
      apply();
    });
    makeDraggable(docks[k], docks[k].querySelector(".ca-dock-head"), `ca-dockpos-${k}`);
  }

  apply();
}
