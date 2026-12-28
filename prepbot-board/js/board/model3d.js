/* ============================================================================
   PrepBoard — a real 3D model on the board
   ----------------------------------------------------------------------------
   The library of the 3D graph (cartesian-art/js/space), standing in a section's
   figure panel: it can be turned, opened, walked into, and PrepBot points at its
   parts by name. What the library has not got is put together from clues
   (build3d.js) and shown by the same viewer.

   ONE viewer serves the whole canvas (a second would be more than a small laptop
   can carry). It stands over the section in view; the models of the other
   sections are their pictures, drawn on the paper, until the reader is there.
   ========================================================================== */
import { buildModel } from "./build3d.js";
import { partsOf } from "./parts.js";
import { modelNamed, titleOf } from "./model-names.js";

const SPACE = "/prep-math/activity/cartesian-art/";
let library = null; // the module of the models, once it is here
const loadLibrary = async () => (library ||= await import(`${SPACE}js/space/lessons.js`));
export const useLibrary = (m) => { library = m; }; // for the tests, which have no pages to load it from

export const isModel = (o) => o && (o.op === "model" || o.op === "build");
/** Have what these ops ask for at hand, so that the board can build at once. */
export async function ensureModels(ops) {
  if ((ops || []).some((o) => o?.op === "model")) await loadLibrary().catch(() => null);
}

/** The model behind an op: { title, doc, picture, on } or null. `on` says which of its equations are
    switched on: those of the parts asked for; else those spoken of; else what is seen from outside.
    An animal or a flower, whose inside the library does not name, is there whole. */
export function modelFor(op, said = "") {
  const m = find(op);
  if (!m) return null;
  m.on = partsOf(m.doc);
  if (!(op.show && m.on.only(op.show)) && op.op === "model" && m.on.named && !(op.show || []).some((w) => /^(all|whole|everything)$/i.test(w)) && !m.on.only(m.on.said(said))) m.on.first();
  if (op.op === "build" && !op.show && m.doc.nodes.some((n) => n.moves)) { m.on.first(); m.on.add(m.on.said(said)); m.auto = true; } // what moves in it comes on when it is spoken of
  return m;
}
function find(op) {
  if (op.op === "build") { const doc = buildModel(op.parts); return { title: op.title, doc, picture: null, runs: op.parts.some((p) => p.form === "stream" || p.orbit) }; }
  const key = modelNamed(op.name);
  if (!key || !library?.lessons[key]) return null;
  const doc = library.lesson(key);
  doc.view.detail ||= "3";
  return { key, title: op.title || titleOf(key), doc, picture: `${SPACE}img/${key}.webp` };
}

/* the viewer, and the order in which it is asked things */
export function modelLayer(stageEl) {
  const host = document.createElement("div");
  host.className = "pb-model3d";
  host.hidden = true;
  const wrap = stageEl.querySelector(".pb-boardwrap");
  wrap.after(host);
  let stage = null, coming = null, shown = null, wanted = null, queue = Promise.resolve();

  const viewer = () => (coming ||= import(`${SPACE}js/space/stage.js`).then((m) => m.spaceStage(host)).then((s) => (stage = s)).catch((e) => { console.warn("[board] no 3D here", e); return null; }));
  const poster = (item, on) => { if (item) item.node.classList.toggle("is-live", !on); };

  /** This item is the one in view (or none is): put the viewer over it. */
  async function bring(item) {
    if (wanted === item) return;
    wanted = item;
    if (!item) { host.hidden = true; poster(shown, true); shown = null; stage?.pause(); return; }
    host.hidden = false;
    host.style.opacity = 0;
    const s = await viewer();
    if (!s || wanted !== item) return;
    poster(shown, true);
    s.resume();
    s.show(item.model.doc, [...item.model.named]);
    shown = item;
    // the picture on the paper gives way when the model is really there
    const since = performance.now();
    while (wanted === item && !s.ready && performance.now() - since < 60000) await new Promise((r) => setTimeout(r, 80));
    if (wanted !== item) return;
    poster(item, false);
    host.style.opacity = 1;
    if (item.model.runs) s.run(true); // what flows is seen flowing
    if (!item.model.on.whole) s.grow(new Set(item.model.on.on), item.model.on.on);
  }
  return {
    /** Where the item in view is on the screen: { x, y, w, h } at the usual size, and k, how much larger it is now. */
    place(item, r) {
      if (item && r) {
        const home = host.offsetParent?.getBoundingClientRect() || { left: 0, top: 0 };
        host.style.width = `${Math.round(r.w)}px`;
        host.style.height = `${Math.round(r.h)}px`;
        host.style.transform = `translate(${(r.x - home.left).toFixed(1)}px, ${(r.y - home.top).toFixed(1)}px) scale(${r.k.toFixed(4)})`;
      }
      bring(item && item.node.isConnected ? item : null);
    },
    /** Ask something of a model, after what was asked before. Only the model in view is moved. */
    ask(item, what) {
      queue = queue.then(async () => {
        const since = performance.now();
        // the view may still be gliding to it (3 s); a model that is new to this machine takes longer to get ready
        while (item.node.isConnected && !(shown === item && stage?.ready) && performance.now() - since < (wanted === item ? 20000 : 3000)) await new Promise((r) => setTimeout(r, 60));
        if (shown === item && stage) await Promise.race([what(stage), new Promise((r) => setTimeout(r, 9000))]);
      }).catch((e) => console.warn("[board] 3D", e));
      return queue;
    },
    get stage() { return stage; },
    get shown() { return shown; },
  };
}
