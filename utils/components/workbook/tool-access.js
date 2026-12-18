/* ============================================================================
   WHICH TOOLS STUDENTS SEE — every rail carries EVERY tool; the admin decides
   ----------------------------------------------------------------------------
   Every side rail on the site (the shared tools rail, toolbar.js, and the
   workbook's rail, interactive.js) is built with the complete set of tools.
   The admin sees them all, always. Students see:

     - on a page the admin has chosen for: exactly the tools ticked for it;
     - on any other page: the tools that page was made with (its own list),
     - and never a tool the admin has switched off on EVERY page.

   One Firestore doc, config/tools:
     { hidden: [id…],                 // off on every page
       pages:  { "<page>": [id…] } }  // the tools students see on that page

   Each rail shows that starting set; anyone can tick more tools on (or take
   some off) from the gear at the rail's foot, kept on their own machine. The
   admin's gear also sets what students start with on the page.
   ========================================================================== */

import { getDoc, saveDoc, invalidateDoc } from "/utils/data-service.js";
import { auth } from "/firebase-init.js";
import { isAdminUser } from "/utils/features.js";

const PATH = "config/tools";

/** The page's key in the list: its path, without the slashes Firestore dislikes in a field name. */
export const pageKey = (path = location.pathname) => String(path || "/").replace(/index\.html$/, "").replace(/\//g, "|") || "|";

/** Is the signed-in user the admin, if it can be told at once (for building a rail synchronously)? */
export const adminNow = () => isAdminUser({ email: auth?.currentUser?.email || null });

/** { admin, cfg: { hidden:Set, pages:{} } } */
export async function toolAccess() {
  try { if (auth?.authStateReady) await Promise.race([auth.authStateReady(), new Promise((r) => setTimeout(r, 3000))]); } catch { /* signed out */ }
  const admin = isAdminUser({ email: auth?.currentUser?.email || null });
  let doc = null;
  try { doc = await getDoc(PATH, { ttl: 5 * 60 * 1000 }); } catch { /* nothing chosen yet */ }
  return { admin, cfg: { hidden: new Set(doc?.hidden || []), pages: { ...(doc?.pages || {}) } } };
}

/** Does a student see this tool on this page? */
export function studentSees(cfg, id, { page = pageKey(), pageDefault = [] } = {}) {
  if (cfg.hidden.has(id)) return false;
  const chosen = cfg.pages[page];
  return Array.isArray(chosen) ? chosen.includes(id) : pageDefault.includes(id);
}

async function save(cfg) {
  await saveDoc(PATH, { hidden: [...cfg.hidden].sort(), pages: cfg.pages, updatedAt: Date.now() }, { merge: false });
  invalidateDoc(PATH);
}

const GEAR = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M10.4 2.6h3.2l.5 2.6 1.8.8 2.2-1.5 2.3 2.3-1.5 2.2.8 1.8 2.6.5v3.2l-2.6.5-.8 1.8 1.5 2.2-2.3 2.3-2.2-1.5-1.8.8-.5 2.6h-3.2l-.5-2.6-1.8-.8-2.2 1.5-2.3-2.3 1.5-2.2-.8-1.8-2.6-.5v-3.2l2.6-.5.8-1.8-1.5-2.2 2.3-2.3 2.2 1.5 1.8-.8z" fill="var(--accent-secondary, #6fb7e8)"/><circle cx="12" cy="12" r="3" fill="#fff"/></svg>`;

/* ── EACH PERSON'S OWN RAIL ────────────────────────────────────────────────
   A rail starts with a few tools on: the page's own set, or the admin's for
   it. The rest are not shown until the person opens the rail's settings and
   ticks them on. What they tick is kept on this machine, per page. */
const MINE = (page) => `pp-rail:${page}`;
/** The tools this person has ticked on for this page, or null for the page's own set. */
export function myRail(page = pageKey()) {
  try { const v = JSON.parse(localStorage.getItem(MINE(page)) || "null"); return Array.isArray(v) ? v : null; } catch { return null; }
}
function keepMyRail(ids, page = pageKey()) {
  try { if (ids) localStorage.setItem(MINE(page), JSON.stringify(ids)); else localStorage.removeItem(MINE(page)); } catch { /* not kept */ }
}
/** May this person tick this tool on? (A tool the admin has switched off everywhere stays off for students.) */
export const mayHave = (cfg, id, admin) => admin || !cfg.hidden.has(id);
/** The page's starting set: what the admin chose for students here, or the page's own. */
const startSet = (cfg, id, { page, pageDefault, admin }) => {
  const chosen = cfg.pages[page];
  return (Array.isArray(chosen) ? chosen.includes(id) : pageDefault.includes(id)) && mayHave(cfg, id, admin);
};
/** Is this tool on this person's rail? */
export function shows(cfg, id, { page = pageKey(), pageDefault = [], admin = false } = {}) {
  const mine = myRail(page);
  if (mine) return mine.includes(id) && mayHave(cfg, id, admin);
  return startSet(cfg, id, { page, pageDefault, admin });
}

const RESET = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M19.6 12a7.6 7.6 0 1 1-2.3-5.4" fill="none" stroke="#e5934c" stroke-width="3" stroke-linecap="round"/><path d="M20.6 3.4v6h-6z" fill="#e5934c"/></svg>`;
const ME = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="8" r="4.4" fill="#6fb7e8"/><path d="M3.6 21.4a8.4 8.4 0 0 1 16.8 0z" fill="#6fb7e8"/></svg>`;
const CLASS = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="7.4" cy="8.4" r="3.4" fill="#8fd07a"/><circle cx="16.6" cy="8.4" r="3.4" fill="#f4c95d"/><path d="M1 20.6a6.4 6.4 0 0 1 12.8 0zM10.2 20.6a6.4 6.4 0 0 1 12.8 0z" fill="#8fd07a"/></svg>`;

/**
 * THE RAIL'S SETTINGS. A gear at the foot of the rail opens a receipt with
 * every tool the rail can carry; tapping one ticks it on or off. The admin
 * gets a second list behind a switch: the tools STUDENTS start with on this
 * page (saved in config/tools).
 *   items()  → [{ id, label, icon }] — every tool this rail can carry, in rail order
 *   onChange() — the rail shows and hides its keys again
 */
export function railSettings(paper, { items, cfg, admin = false, pageDefault = [], onChange = () => {}, side = "right" }) {
  dressAccess();
  const page = pageKey();
  const key = document.createElement("button");
  key.type = "button";
  key.className = "pp-tool-admin";
  key.innerHTML = GEAR;
  key.setAttribute("aria-expanded", "false");
  key.setAttribute("aria-label", "Choose the tools on this rail");
  key.dataset.tip = "Choose the tools on this rail";
  key.dataset.tipSide = side;
  paper.appendChild(key);

  const box = document.createElement("div");
  box.className = "pp-tool-access pp-receipt";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Tools on this rail");
  document.body.appendChild(box);
  let scope = "me";
  let timer = null;

  const list = () => items().filter((t) => scope === "class" || mayHave(cfg, t.id, admin));
  const onFor = (id) => (scope === "me" ? shows(cfg, id, { page, pageDefault, admin }) : startSet(cfg, id, { page, pageDefault, admin: false }));
  const draw = () => {
    box.innerHTML = `<div class="pp-tool-access__paper pp-receipt__paper">`
      + `<p class="pp-tool-access__title">${scope === "me" ? "Tools on my rail" : "Tools students start with here"}</p>`
      + (admin ? `<div class="pp-tool-access__scope">`
        + `<button type="button" class="pp-btn${scope === "me" ? " is-picked" : ""}" data-scope="me" aria-label="My rail" data-tip="My rail">${ME}</button>`
        + `<button type="button" class="pp-btn${scope === "class" ? " is-picked" : ""}" data-scope="class" aria-label="What students start with on this page" data-tip="What students start with on this page">${CLASS}</button></div>` : "")
      + `<p class="pp-tool-access__note">Tap a tool to put it on the rail or take it off.</p>`
      + `<div class="pp-tool-access__grid">${list().map((t) => `<button type="button" class="pp-tool-access__ico${onFor(t.id) ? " is-on" : ""}" data-id="${t.id}" aria-pressed="${onFor(t.id)}" aria-label="${t.label}" data-tip="${t.label}">${t.icon}</button>`).join("")}</div>`
      + `<div class="pp-tool-access__acts"><button type="button" class="pp-btn" data-reset aria-label="${scope === "me" ? "Back to this page's tools" : "Back to the page's own tools"}" data-tip="${scope === "me" ? "Back to this page's tools" : "Back to the page's own tools"}">${RESET}</button></div>`
      + `<p class="pp-tool-access__said" aria-live="polite"></p></div>`;
  };
  const place = () => {
    const r = key.getBoundingClientRect();
    box.style.top = `${Math.max(8, Math.min(window.innerHeight - box.offsetHeight - 8, r.bottom - box.offsetHeight))}px`;
    if (side === "right") { box.style.left = `${Math.min(window.innerWidth - box.offsetWidth - 8, r.right + 12)}px`; box.style.right = ""; }
    else { box.style.right = `${Math.max(8, window.innerWidth - r.left + 12)}px`; box.style.left = ""; }
  };
  const show = (on) => {
    box.hidden = !on;
    key.setAttribute("aria-expanded", String(on));
    if (on) { draw(); place(); }
  };
  const said = (t) => { const p = box.querySelector(".pp-tool-access__said"); if (p) p.textContent = t; };
  const saveClass = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await save(cfg); said("Saved for students on this page."); }
      catch (err) { said("Couldn't save: " + (err?.message || "try again")); }
    }, 500);
  };
  key.addEventListener("click", () => show(box.hidden));
  document.addEventListener("pointerdown", (e) => {
    if (box.hidden || box.contains(e.target) || key.contains(e.target)) return;
    show(false);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) show(false); });
  box.addEventListener("click", (e) => {
    const sc = e.target.closest("[data-scope]");
    if (sc) { scope = sc.dataset.scope; draw(); place(); return; }
    if (e.target.closest("[data-reset]")) {
      if (scope === "me") keepMyRail(null, page);
      else { delete cfg.pages[page]; saveClass(); }
      draw(); place(); onChange();
      return;
    }
    const ico = e.target.closest("[data-id]");
    if (!ico) return;
    const id = ico.dataset.id;
    const now = new Set(list().map((t) => t.id).filter(onFor));
    if (now.has(id)) now.delete(id); else now.add(id);
    if (scope === "me") keepMyRail([...now], page);
    else { cfg.hidden.delete(id); cfg.pages[page] = [...now]; saveClass(); }
    const on = now.has(id);
    ico.classList.toggle("is-on", on);
    ico.setAttribute("aria-pressed", String(on));
    onChange();
  });
  return key;
}

/* the dress, once per page */
let dressed = false;
export function dressAccess() {
  if (dressed) return;
  dressed = true;
  const css = document.createElement("style");
  css.textContent = `
.pp-tool-admin { display: grid; place-items: center; width: 2.3rem; height: 2.3rem; padding: 0; margin-top: 0.4rem;
  border: 1px dashed rgba(42,39,35,0.35); background: #fffdf8; cursor: pointer; }
.pp-tool-access { position: fixed; z-index: 10066; width: min(19.5rem, calc(100vw - 24px)); }
.pp-tool-access[hidden] { display: none; }
.pp-tool-access__paper { padding: 1rem 1.1rem 1.2rem; }
.pp-tool-access__title { margin: 0; font-family: var(--font-display, Unbounded, sans-serif); font-size: 0.95rem; color: #2a2723; }
.pp-tool-access__scope { display: flex; gap: 0.5rem; margin: 0.6rem 0 0.2rem; }
.pp-tool-access__scope .is-picked { outline: 2px solid #2a2723; outline-offset: 2px; }
.pp-tool-access__scope .pp-btn, .pp-tool-access__acts .pp-btn { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; padding: 0; }
.pp-tool-access__ico svg { width: 20px; height: 20px; }
.pp-tool-admin[aria-expanded="true"] { border-style: solid; border-color: #2a2723; background: #fff3a8; }
.pp-tool-access__note { margin: 0.3rem 0 0.6rem; font-size: 0.75rem; color: #6b655c; }
.pp-tool-access__grid { max-height: min(48vh, 22rem); overflow-y: auto; display: grid; grid-template-columns: repeat(5, 2.4rem); gap: 0.55rem; padding: 8px 6px; }
.pp-tool-access__ico { position: relative; display: grid; place-items: center; width: 2.4rem; height: 2.4rem; padding: 0; cursor: pointer;
  background: #fffdf8; border: 1px dashed rgba(42,39,35,0.3); }
.pp-tool-access__ico.is-on { border: 1px solid #2f8f4e; background: #f1f8ee; }
.pp-tool-access__ico.is-off-everywhere { outline: 1px dashed rgba(194,84,84,0.8); outline-offset: 2px; }
.pp-tool-access__ico.is-on::after { content: ""; position: absolute; right: -6px; top: -6px; width: 14px; height: 14px; border-radius: 50%;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%232f8f4e'/%3E%3Cpath d='M4.4 8.3l2.4 2.4 4.8-5' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 100% 100% no-repeat; }
.pp-tool-access__acts { display: flex; gap: 0.6rem; margin-top: 0.7rem; }
.pp-tool-access__said { margin: 0.5rem 0 0; font-size: 0.75rem; color: #2f8f4e; min-height: 1em; }
/* the checkboxes, ON the icons while the admin is choosing */
.pp-choose { position: relative; opacity: 1 !important; outline: none !important; }
.pp-choose::before { content: "" !important; display: block !important; position: absolute !important; right: 2px !important; top: 2px !important; left: auto !important; bottom: auto !important;
  width: 11px !important; height: 11px !important; z-index: 2; transform: none !important; rotate: none !important;
  border-radius: 50% !important; background: #fff !important; border: 1.5px solid #2a2723 !important; box-sizing: border-box; box-shadow: none !important; }
.pp-choose.pp-choose--on::before { background: #2f8f4e !important; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.4l2.9 2.9 6-6.3' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") !important; background-position: center !important; background-size: 100% 100% !important; background-repeat: no-repeat !important; border-color: #2f8f4e !important; }
.pp-choose::after { display: none !important; } /* the open-tool tick steps aside for the checkbox */
.pp-tool-admin[aria-pressed="true"] { border-style: solid; border-color: #2a2723; background: #fff3a8; }
/* the admin sees a tool students do not, faded with a dashed outline, so it can still be tried */
.is-off-for-students { opacity: 0.4; outline: 1px dashed rgba(194,84,84,0.7); outline-offset: 2px; }`;
  document.head.appendChild(css);
}
