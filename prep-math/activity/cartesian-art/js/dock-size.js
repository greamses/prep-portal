/* The equations panel, as wide as its equations need. Its button opens it wide and back again, and its
   right edge can be dragged, or moved with the arrow keys, to any width between. Where the
   panel is a sheet across the foot of a phone, the button makes it tall instead. */
import { setTip } from "/utils/components/tooltip.js";

const LEAST = 280, WIDE = 560; // from WIDE on the keypad goes inside the panel: there is no room beside it
const ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.600 5.600v4.600h8.800V5.600L23 12l-6.600 6.400v-4.600H7.600v4.600L1 12z" fill="var(--accent-secondary)"/></svg>`;
const upright = matchMedia("(max-width: 640px) and (orientation: portrait)");

export function expandable(dock, key, changed = () => {}) {
  const studio = document.querySelector("#ca-studio"), head = dock.querySelector(".ca-dock-head"), fold = head.querySelector(".ca-eq-fold");
  const button = Object.assign(document.createElement("button"), { type: "button", className: "ca-dock-btn ca-dock-widen", innerHTML: ICON });
  const edge = Object.assign(document.createElement("div"), { className: "ca-dock-edge", tabIndex: 0 });
  edge.setAttribute("role", "separator");
  edge.setAttribute("aria-orientation", "vertical");
  edge.setAttribute("aria-label", "Width of the panel");
  fold.before(button);
  dock.append(edge);
  let width = 0; // 0: its own width
  const sheet = () => upright.matches && dock.classList.contains("space-dock");

  const room = () => studio.clientWidth - Math.max(0, dock.getBoundingClientRect().left - studio.getBoundingClientRect().left) - 24;
  function paint() {
    const now = width ? Math.round(Math.max(LEAST, Math.min(width, room()))) : 0;
    dock.classList.toggle("is-sized", !!now);
    const wide = now >= Math.min(WIDE, room() - 4) && now > 0;
    dock.classList.toggle("is-wide", wide);
    if (now) dock.style.setProperty("--dock-w", now + "px");
    const open = sheet() ? dock.classList.contains("is-tall") : wide;
    const words = sheet() ? (open ? "Make the panel shorter" : "Make the panel taller") : open ? "Make the panel narrow" : "Make the panel wide";
    setTip(button, words);
    button.setAttribute("aria-label", words);
    button.setAttribute("aria-pressed", String(open));
    edge.setAttribute("aria-valuemin", LEAST);
    edge.setAttribute("aria-valuemax", Math.round(Math.max(LEAST, room())));
    edge.setAttribute("aria-valuenow", now || dock.offsetWidth);
    changed();
  }
  function keep() {
    try { localStorage.setItem(key, String(width)); } catch {}
  }
  button.onclick = (e) => {
    e.stopPropagation();
    dock.classList.remove("is-folded");
    if (sheet()) dock.classList.toggle("is-tall");
    else width = dock.classList.contains("is-wide") ? 0 : Math.max(WIDE, Math.min(860, studio.clientWidth * 0.6));
    paint();
    keep();
  };
  edge.onpointerdown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    edge.setPointerCapture(e.pointerId);
    const from = dock.offsetWidth - e.clientX;
    edge.onpointermove = (m) => { width = Math.max(LEAST, from + m.clientX); paint(); };
  };
  edge.onlostpointercapture = () => { edge.onpointermove = null; keep(); };
  edge.onkeydown = (e) => {
    const by = { ArrowLeft: -30, ArrowRight: 30 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    width = Math.max(LEAST, Math.min(room(), dock.offsetWidth + by));
    paint();
    keep();
  };
  try { width = Number(localStorage.getItem(key)) || 0; } catch {}
  paint();
  // a panel that is still put away has no place to measure from: again when it opens or the window changes
  new ResizeObserver(() => { if (dock.offsetWidth) paint(); }).observe(studio);
  upright.addEventListener("change", paint);
}
