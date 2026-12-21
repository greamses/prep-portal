/* ═══════════════════════════════════════════════════════════════════════════
   CANVASES — several saved canvases on one page, like pages in a notebook

   A page that has ONE working canvas (Cartesian Art's graph, Algebra Moves, Graph
   Predictor) keeps saving it the way it always did. This adds a shelf beside it:
   a button that lists the learner's canvases, starts a New one, renames and
   deletes them. Switching puts the open canvas away (capture) and brings the
   other out (restore); New puts it away and starts clean (blank).

   The page only supplies three functions, so the shelf never needs to know what
   is on a canvas:

     const shelf = createCanvasShelf({
       button,            // the page's own button (it keeps the page's look)
       key,               // where this page's canvases are kept ("ca-graph", …)
       capture()          // → what is on the canvas now (anything JSON can hold)
       restore(data)      // put a canvas back
       blank()            // start a clean one
       canSwitch()        // optional: false while switching would lose something (a live lesson)
     });

   Kept in this browser (localStorage): the list at  pp-canvases:<key>,  and each
   canvas that is put away at  pp-canvas:<key>:<id>. The open canvas lives in the
   page's own storage, so a reload still opens it.
   ═══════════════════════════════════════════════════════════════════════════ */

const CSS = `
.pp-shelf { position: fixed; z-index: 9000; width: min(280px, 92vw); max-height: min(420px, 70vh); display: flex; flex-direction: column;
  background: var(--surface-primary, #fffdf8); color: var(--ink, #2b2620); box-shadow: 0 10px 30px rgba(0,0,0,.2);
  font-family: var(--font-mono, monospace); font-size: 0.86rem; }
.pp-shelf[hidden] { display: none; }
.pp-shelf__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px 8px; border-bottom: var(--border-subtle, 1px solid rgba(0,0,0,.1)); }
.pp-shelf__title { font-weight: 700; font-size: 0.78rem; letter-spacing: .06em; text-transform: uppercase; color: var(--text-secondary, #6b6358); }
.pp-shelf__list { list-style: none; margin: 0; padding: 4px 0; overflow-y: auto; }
.pp-shelf__row { display: flex; align-items: center; gap: 4px; padding: 2px 8px; }
.pp-shelf__row.is-current { background: color-mix(in srgb, var(--accent-secondary, #6aa5d8) 14%, transparent); }
.pp-shelf__name { flex: 1; min-width: 0; text-align: left; padding: 7px 6px; background: transparent; border: 0; box-shadow: none; color: inherit;
  font: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.pp-shelf__row.is-current .pp-shelf__name { font-weight: 700; cursor: default; }
.pp-shelf__when { font-size: 0.7rem; color: var(--text-tertiary, #9a9186); white-space: nowrap; }
.pp-shelf__icon { width: 28px; height: 28px; display: grid; place-items: center; padding: 0; background: transparent; border: 0; box-shadow: none; cursor: pointer; color: inherit; opacity: .7; }
.pp-shelf__icon:hover, .pp-shelf__icon:focus-visible { opacity: 1; }
.pp-shelf__icon svg { width: 16px; height: 16px; }
.pp-shelf__rename { flex: 1; min-width: 0; font: inherit; padding: 6px; border: 1px solid var(--accent-secondary, #6aa5d8); background: var(--surface-primary, #fff); color: inherit; }
.pp-shelf__ask { display: flex; align-items: center; gap: 6px; flex: 1; font-size: 0.8rem; }
.pp-shelf__ask span { flex: 1; }
.pp-shelf__new { display: grid; place-items: center; width: 34px; height: 30px; padding: 0; }
.pp-shelf__new svg { width: 18px; height: 18px; }
.pp-shelf__note { margin: 0; padding: 6px 12px 10px; font-size: 0.72rem; color: var(--text-secondary, #6b6358); }`;

const ICON = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="10.5" y="4" width="3" height="16" rx="1.5" fill="var(--accent-success, #3a9a5b)"/><rect x="4" y="10.5" width="16" height="3" rx="1.5" fill="var(--accent-success, #3a9a5b)"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.3V21h3.7L17.8 9.9l-3.7-3.7z" fill="var(--accent-secondary, #6aa5d8)"/><path d="M20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z" fill="var(--accent-warning, #e8a838)"/></svg>',
  bin: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.6" y="2.4" width="6.8" height="2.6" rx="1.3" fill="var(--accent-danger, #d9534f)"/><rect x="3" y="5" width="18" height="3.2" rx="1.6" fill="var(--accent-danger, #d9534f)"/><path d="M5.4 9.4h13.2l-1.1 10.4a2 2 0 0 1-2 1.8H8.5a2 2 0 0 1-2-1.8z" fill="var(--accent-secondary, #6aa5d8)"/></svg>',
};

/** The icon a page can put on its Canvases button: three pages, stacked. */
export const CANVASES_ICON = (size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><rect x="7" y="2.5" width="13" height="15" fill="var(--accent-warning, #e8a838)"/><rect x="4.5" y="4.5" width="13" height="15" fill="var(--accent-secondary, #6aa5d8)"/><rect x="2" y="6.5" width="13" height="15" fill="var(--surface-primary, #fffdf8)" stroke="var(--ink, #2b2620)" stroke-width="1.3"/><rect x="4.5" y="10" width="8" height="1.6" fill="var(--ink, #2b2620)" opacity=".5"/><rect x="4.5" y="13.5" width="6" height="1.6" fill="var(--ink, #2b2620)" opacity=".5"/></svg>`;

function addCss() {
  if (document.getElementById("pp-shelf-css")) return;
  const st = document.createElement("style");
  st.id = "pp-shelf-css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ago = (t) => {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
};

export function createCanvasShelf({ button, key, capture, restore, blank, canSwitch = () => true, noun = "canvas" }) {
  addCss();
  const LIST = `pp-canvases:${key}`;
  const SLOT = (id) => `pp-canvas:${key}:${id}`;
  const Noun = noun[0].toUpperCase() + noun.slice(1);

  const read = () => {
    try {
      const o = JSON.parse(localStorage.getItem(LIST) || "null");
      if (o && Array.isArray(o.list) && o.list.length) return o;
    } catch { /* unreadable: start a fresh list */ }
    // the canvas the page already has becomes the first one on the shelf
    return { cur: "c1", next: 2, list: [{ id: "c1", name: `${Noun} 1`, at: Date.now() }] };
  };
  let shelf = read();
  const write = () => { try { localStorage.setItem(LIST, JSON.stringify(shelf)); } catch { /* storage full or off */ } };
  write();

  let lastSaved = null;            // what save() last wrote (pages that keep no storage of their own)
  const current = () => shelf.list.find((c) => c.id === shelf.cur) || shelf.list[0];
  const putAway = () => {
    const c = current();
    try { localStorage.setItem(SLOT(c.id), JSON.stringify(capture())); c.at = Date.now(); }
    catch { return false; }
    return true;
  };
  const bringOut = (id) => {
    lastSaved = null;              // the canvas now open is a different one
    let data = null;
    try { data = JSON.parse(localStorage.getItem(SLOT(id)) || "null"); } catch { data = null; }
    if (data == null) blank(); else restore(data);
  };

  const pop = document.createElement("div");
  pop.className = "pp-shelf";
  pop.hidden = true;
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", `Your ${noun === "canvas" ? "canvases" : noun + "s"}`);
  document.body.appendChild(pop);

  let editing = null, asking = null, note = "";
  function render() {
    const cur = current();
    pop.innerHTML = `
      <div class="pp-shelf__head">
        <span class="pp-shelf__title">Your ${noun === "canvas" ? "canvases" : noun + "s"}</span>
        <button type="button" class="pp-shelf__new" data-act="new" aria-label="New ${noun}" data-tip="New ${noun}: a clean one (this one is kept)">${ICON.plus}</button>
      </div>
      <ul class="pp-shelf__list">
        ${shelf.list.map((c) => {
          const here = c.id === cur.id;
          if (editing === c.id) return `<li class="pp-shelf__row${here ? " is-current" : ""}" data-id="${c.id}">
              <input class="pp-shelf__rename" value="${esc(c.name)}" maxlength="40" aria-label="Name of this ${noun}" /></li>`;
          if (asking === c.id) return `<li class="pp-shelf__row${here ? " is-current" : ""}" data-id="${c.id}">
              <div class="pp-shelf__ask" role="alertdialog"><span>Delete “${esc(c.name)}”?</span>
              <button type="button" data-act="yes">Delete</button><button type="button" data-act="no">Keep</button></div></li>`;
          return `<li class="pp-shelf__row${here ? " is-current" : ""}" data-id="${c.id}">
              <button type="button" class="pp-shelf__name" data-act="open" ${here ? 'aria-current="true"' : ""}>${esc(c.name)}</button>
              <span class="pp-shelf__when">${here ? "open" : ago(c.at)}</span>
              <button type="button" class="pp-shelf__icon" data-act="rename" aria-label="Rename" data-tip="Rename">${ICON.pencil}</button>
              <button type="button" class="pp-shelf__icon" data-act="del" aria-label="Delete" data-tip="Delete">${ICON.bin}</button>
            </li>`;
        }).join("")}
      </ul>
      ${note ? `<p class="pp-shelf__note" role="status">${esc(note)}</p>` : ""}`;
    const inp = pop.querySelector(".pp-shelf__rename");
    if (inp) { inp.focus(); inp.select(); }
    button.setAttribute("data-tip", `${Noun}: ${cur.name}`);
    button.setAttribute("aria-label", `Your ${noun === "canvas" ? "canvases" : noun + "s"} (open: ${cur.name})`);
  }

  function place() {
    const r = button.getBoundingClientRect();
    const w = pop.offsetWidth || 280, h = pop.offsetHeight || 200;
    let left = r.left, top = r.bottom + 6;
    if (left + w > innerWidth - 8) left = Math.max(8, innerWidth - w - 8);
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }
  const open = () => { note = ""; editing = asking = null; render(); pop.hidden = false; place(); button.setAttribute("aria-expanded", "true"); };
  const close = () => { pop.hidden = true; editing = asking = null; button.setAttribute("aria-expanded", "false"); };

  function blocked() {
    if (canSwitch()) return false;
    note = `You can’t change ${noun} during a live lesson.`;
    render();
    return true;
  }
  function switchTo(id) {
    if (id === shelf.cur || blocked()) return;
    if (!putAway()) { note = "This browser’s storage is full: delete a canvas to make room."; render(); return; }
    shelf.cur = id;
    write();
    bringOut(id);
    close();
  }
  function makeNew() {
    if (blocked()) return;
    if (!putAway()) { note = "This browser’s storage is full: delete a canvas to make room."; render(); return; }
    const id = `c${shelf.next++}`;
    let n = shelf.list.length + 1;
    while (shelf.list.some((c) => c.name === `${Noun} ${n}`)) n++;
    shelf.list.push({ id, name: `${Noun} ${n}`, at: Date.now() });
    shelf.cur = id;
    write();
    lastSaved = null;
    blank();
    close();
  }
  function remove(id) {
    if (id === shelf.cur) {
      if (blocked()) return;
      const other = shelf.list.find((c) => c.id !== id);
      if (other) { shelf.cur = other.id; bringOut(other.id); }
      else { blank(); shelf.list.push({ id: `c${shelf.next++}`, name: `${Noun} 1`, at: Date.now() }); shelf.cur = shelf.list.at(-1).id; }
    }
    shelf.list = shelf.list.filter((c) => c.id !== id);
    try { localStorage.removeItem(SLOT(id)); } catch { /* already gone */ }
    write();
    asking = null;
    render();
    place();
  }
  function rename(id, name) {
    const c = shelf.list.find((x) => x.id === id);
    const v = String(name || "").trim().slice(0, 40);
    if (c && v) c.name = v;
    editing = null;
    write();
    render();
  }

  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  button.addEventListener("click", (e) => { e.stopPropagation(); if (pop.hidden) open(); else close(); });
  pop.addEventListener("click", (e) => {
    e.stopPropagation();
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const id = b.closest("[data-id]")?.dataset.id;
    const act = b.dataset.act;
    if (act === "new") makeNew();
    else if (act === "open") switchTo(id);
    else if (act === "rename") { editing = id; asking = null; render(); }
    else if (act === "del") { asking = id; editing = null; render(); pop.querySelector('[data-act="no"]')?.focus(); }
    else if (act === "yes") remove(id);
    else if (act === "no") { asking = null; render(); }
  });
  pop.addEventListener("keydown", (e) => {
    const inp = e.target.closest(".pp-shelf__rename");
    if (inp && e.key === "Enter") { e.preventDefault(); rename(inp.closest("[data-id]").dataset.id, inp.value); }
    else if (e.key === "Escape") { e.preventDefault(); if (editing || asking) { editing = asking = null; render(); } else { close(); button.focus(); } }
  });
  pop.addEventListener("focusout", (e) => {
    const inp = e.target.closest?.(".pp-shelf__rename");
    if (inp && editing) setTimeout(() => { if (editing && !pop.contains(document.activeElement)) rename(editing, inp.value); }, 0);
  });
  document.addEventListener("pointerdown", (e) => { if (!pop.hidden && !pop.contains(e.target) && !button.contains(e.target)) close(); });
  addEventListener("resize", () => { if (!pop.hidden) place(); });

  /* For a page with no storage of its own (Graph Predictor): save() writes the open
     canvas into its slot whenever it has changed, and openCurrent() brings it back
     when the page starts. A page that keeps its own canvas needs neither. */
  function save() {
    const c = current();
    let json;
    try { json = JSON.stringify(capture()); } catch { return; }
    if (json === lastSaved) return;
    try { localStorage.setItem(SLOT(c.id), json); lastSaved = json; c.at = Date.now(); write(); } catch { /* storage full */ }
  }
  function openCurrent() {
    let raw = null;
    try { raw = localStorage.getItem(SLOT(current().id)); } catch { raw = null; }
    if (!raw) return false;
    try { restore(JSON.parse(raw)); lastSaved = raw; return true; } catch { return false; }
  }

  render();
  return {
    save,
    openCurrent,
    get current() { return { ...current() }; },
    get list() { return shelf.list.map((c) => ({ ...c })); },
    newCanvas: makeNew,
    switchTo,
    close,
  };
}
