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
import { benchOf, between, dropper, fill } from "./glass3d.js";
import { LIQUIDS } from "./objects.js";
import { modelNamed, titleOf } from "./model-names.js";

const SPACE = "/prep-math/activity/cartesian-art/";
let library = null; // the module of the models, once it is here
const loadLibrary = async () => (library ||= await import(`${SPACE}js/space/lessons.js`));
export const useLibrary = (m) => { library = m; }; // for the tests, which have no pages to load it from

export const isModel = (o) => o && (o.op === "model" || o.op === "build" || o.op === "lab");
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
  if (op.op === "lab") return bench(op);
  if (op.op === "build") { const doc = buildModel(op.parts); return { title: op.title, doc, picture: null, runs: op.parts.some((p) => p.form === "stream" || p.orbit) }; }
  const key = modelNamed(op.name);
  if (!key || !library?.lessons[key]) return null;
  const doc = library.lesson(key);
  doc.view.detail ||= "3";
  return { key, title: op.title || titleOf(key), doc, picture: `${SPACE}img/${key}.webp` };
}

/* glass on the bench, with what is in it */
const TOP = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const madeFrom = (g) => g.made || { level: g.liquid || g.holds ? 0.6 : 0, rgb: TOP(LIQUIDS[g.liquid] || "#cfe6f0"), a: /^(clear|water)$/.test(g.liquid || "clear") ? 0.2 : 0.6, bed: 0, bits: 0 };
function bench(op) {
  const { doc, pieces } = benchOf(op.glass.map((g) => g.name));
  pieces.forEach((p, i) => { p.made = madeFrom(op.glass[i]); fill(doc, p, p.made); });
  const said = op.glass.map((g) => (g.holds || []).join(" + "));
  // each glass has the name of what is in it, or its own name when it is empty
  doc.labels = pieces.map((p, i) => ({ id: "n" + i, text: said[i] || p.name, parent: p.id, at: p.z ? "-.7, 0, 15" : "0, 0, -1.7", dx: p.z ? -Math.round(24 + 3.7 * (said[i] || p.name).length) : 0, dy: p.z ? -8 : 14, size: "s", color: "#2d70b3", still: true, leader: !!p.z, stage: 0 }));
  return { title: op.title || "", doc, picture: null, runs: true, lab: pieces, names: doc.labels.map((l) => l.id) };
}
/** Something is added: the dropper comes, lets it fall, and what the lab says is seen comes about. */
export async function pour(it, op, v) {
  const { doc, lab } = it.model, p = lab[op.to - 1], tap = op.left && lab[op.from - 1];
  if (!p || !op.made) return;
  const was = p.made, tapWas = tap?.made, mark = (p.turn = (p.turn || 0) + 1), solid = op.kind === "solid";
  p.made = op.made;
  if (tap) tap.made = op.left;
  const end = () => { fill(doc, p, op.made); if (tap) fill(doc, tap, op.left); dropper(doc, p, null); v?.refresh(); };
  if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) return end();
  v.run(true);
  const long = tap ? 6500 : solid ? 2600 : 4600, begun = performance.now();
  await new Promise((done) => {
    const tick = () => {
      if (p.turn !== mark || v.doc !== doc) return done();
      const k = Math.min(1, (performance.now() - begun) / long);
      if (k >= 1) { end(); return done(); }
      const go = solid ? k : Math.max(0, Math.min(1, (k - 0.12) / 0.88)); // the dropper is seen before it lets go
      const now = between(was, op.made, go);
      if (tap) { // the colour turns at the last drop, not on the way
        now.rgb = go > 0.93 ? op.made.rgb : was.rgb; now.a = go > 0.93 ? op.made.a : was.a;
        fill(doc, tap, between(tapWas, op.left, go));
      }
      fill(doc, p, now);
      if (tap) dropper(doc, p, go > 0.02 && go < 0.95 ? op.drop.rgb : null, 0.5, op.drop.a, tap);
      else dropper(doc, p, solid || k > 0.82 ? null : op.drop.rgb, 1 - Math.min(1, go / 0.72), op.drop.a);
      v.refresh();
      requestAnimationFrame(tick);
    };
    tick();
  });
}
/** What is in the first glass changes colour, because PrepBot says so. */
export function tint(it, op, v) {
  const p = it.model.lab.find((q) => q.made.level > 0.02) || it.model.lab[0], rgb = TOP(LIQUIDS[op.color]);
  return pour(it, { to: it.model.lab.indexOf(p) + 1, made: { ...p.made, level: Math.max(0.5, p.made.level), rgb, a: /^(clear|water)$/.test(op.color) ? 0.2 : 0.55 }, drop: { rgb, a: 0.3 }, kind: "solid" }, v);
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
