/* ============================================================================
   Cartesian Art: what is on the menu ring, on the flat graph and on the 3D one
   ----------------------------------------------------------------------------
   Four menus each, and a ring of tools inside every one
   (utils/components/radial-menu.js). The site's own tool strip stays outside.
   ========================================================================== */
import { radialMenu } from "/utils/components/radial-menu.js";

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const BLUE = "var(--accent-secondary)", RED = "var(--accent-danger)", GOLD = "var(--accent-primary)", GREEN = "var(--accent-success)", GREY = "var(--text-tertiary)";
const ICON = {
  draw: svg(`<path d="M14.6 6.2 17.8 9.4 8.4 18.8 5.2 15.6z" fill="${GOLD}"/><path d="M16 4.8a2.2 2.2 0 0 1 3.2 3.2l-1.4 1.4-3.2-3.2z" fill="${RED}"/><path d="M5.2 15.6 8.4 18.8 3.6 20.4z" fill="${BLUE}"/>`),
  view: svg(`<path d="M1.6 12C4.2 7.4 7.8 5 12 5s7.8 2.4 10.4 7c-2.6 4.6-6.2 7-10.4 7S4.2 16.6 1.6 12z" fill="${BLUE}"/><circle cx="12" cy="12" r="4.8" fill="#fff"/><circle cx="12" cy="12" r="2.6" fill="${RED}"/>`),
  pictures: svg(`<path d="M2.6 5h7l2 2.4h9.8V20H2.6z" fill="${GOLD}"/><path d="M5.4 9.6h13.2v7.8H5.4z" fill="#fff"/><path d="M6.4 16.4l3.4-4.2 2.6 2.8 1.8-1.6 3.2 3z" fill="${GREEN}"/>`),
  bot: svg(`<rect x="3.4" y="8" width="17.2" height="12" rx="3" fill="${BLUE}"/><circle cx="9" cy="13.4" r="1.8" fill="#fff"/><circle cx="15" cy="13.4" r="1.8" fill="#fff"/><rect x="9" y="16.6" width="6" height="1.6" rx="0.8" fill="#fff"/><rect x="10.9" y="3.4" width="2.2" height="5.2" fill="${GREY}"/><circle cx="12" cy="3" r="1.8" fill="${RED}"/>`),
  marks: svg(`<path d="M10.8 3h2.4v10.8h-2.4z" fill="${GREEN}"/><path d="M12 12.4 21.6 17l-1 2.1L12 15z" fill="${RED}"/><path d="M12 12.4 2.4 17l1 2.1L12 15z" fill="${BLUE}"/><circle cx="12" cy="13.6" r="2.4" fill="${GOLD}"/>`),
  model: svg(`<circle cx="12" cy="12" r="9.4" fill="${BLUE}"/><path d="M12 2.6a9.4 9.4 0 0 1 0 18.8c4.4-4.8 4.4-14 0-18.8z" fill="${GOLD}"/><ellipse cx="8.4" cy="8" rx="2.6" ry="1.8" fill="#fff" transform="rotate(-35 8.4 8)"/>`),
  screen: svg(`<rect x="2.4" y="4" width="19.2" height="13" fill="${BLUE}"/><rect x="4.8" y="6.4" width="14.4" height="8.2" fill="#fff"/><path d="M10 17h4v2.6h3V21.6H7V19.6h3z" fill="${GREY}"/>`),
};

/** The flat graph. The keys wait in #ca-ring-items, with their own ids and handlers. */
export function initRing() {
  const host = document.querySelector("#ca-ring"), box = document.querySelector("#ca-ring-items");
  if (!host || !box) return;
  const keys = (...ids) => ids.map((id) => box.querySelector(id));
  const panel = (name) => `[data-panel="${name}"]`;
  radialMenu(host, {
    groups: [
      { label: "Draw", icon: ICON.draw, items: keys(panel("shapes"), panel("actions"), panel("paint"), panel("transform"), "#ca-steer-toggle") },
      { label: "Graph and view", icon: ICON.view, items: keys(panel("graph"), panel("readout"), "#ca-quadrant-btn", "#ca-pan-btn", "#ca-fullscreen-btn") },
      { label: "Pictures", icon: ICON.pictures, items: keys("#ca-puzzles-btn", "#rail-task", "#ca-gallery-btn", "#ca-export-btn", "#ca-author-btn") },
      { label: "PrepBot", icon: ICON.bot, items: keys("#ca-prepbot-btn", "#ca-prepbot-settings-btn", "#ca-ai-btn") },
    ],
  });
}

/** The 3D graph. `key(id)` makes one of its keys. */
export function spaceRing(host, key) {
  const keys = (...ids) => ids.map(key);
  return radialMenu(host, {
    groups: [
      { label: "Look", icon: ICON.view, items: keys("in", "out", "home") },
      { label: "Axes and labels", icon: ICON.marks, items: keys("grid", "tags") },
      { label: "Model", icon: ICON.model, items: keys("models", "quality", "time") },
      { label: "Screen", icon: ICON.screen, items: keys("video", "full", "present") },
    ],
  });
}
