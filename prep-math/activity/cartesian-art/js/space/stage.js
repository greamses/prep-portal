/* A 3D model on any page of the site: the graph's own viewer with nothing round it but a few keys.
   PrepBoard teaches on it (prepbot-board/js/board/model3d.js). The models, the rooms, the labels and the
   cross sections are the ones of the 3D graph, so whatever is added there is here too.

     const stage = await spaceStage(host);
     stage.show(doc)          a lesson of lessons.js, or any document of the same shape
     await stage.go(id)       take the reader to a label, inside the model when that is where it is
     stage.find("aorta")      the label for a word; a part without one is given one */
import { createModel, cutter, isCut, point, sample } from "./model.js";
import { viewport } from "./viewport.js";
import { VIEW } from "./icons.js";
import { setTip } from "/utils/components/tooltip.js";

const css = () => new Promise((resolve, reject) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./space.css", import.meta.url);
  link.onload = resolve;
  link.onerror = reject;
  document.head.append(link);
});
const key = (id, words) => `<button type="button" id="space-${id}" class="space-key" aria-label="${words}" data-tip="${words}">${VIEW[{ time: "play", tags: "tag" }[id] || id] || ""}</button>`;

/** The same word however it is written: "The Mitochondria" is "mitochondrion". */
export const plain = (s) => String(s || "").toLowerCase().replace(/^(the|a|an) /, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim()
  .split(" ").map((w) => ({ mitochondria: "mitochondrion", nuclei: "nucleus", atria: "atrium", teeth: "tooth", feet: "foot", alveoli: "alveolus", bronchi: "bronchus", villi: "villus", vertebrae: "vertebra" })[w] || (w.length > 3 ? w.replace(/(?<=[^su])s$/, "") : w)).join(" ");
/* names from other books for what the labels call something else */
const ALSO = {
  "windpipe": "trachea", "voice box": "larynx", "air sac": "alveolus", "gullet": "oesophagus|esophagus", "outer ear": "pinna|auricle", "eardrum": "tympanic membrane",
  "hammer": "malleus", "anvil": "incus", "stirrup": "stapes", "tube to the throat": "eustachian tube", "balance canal": "semicircular canal", "hearing nerve": "auditory nerve|cochlear nerve",
  "yellow spot": "fovea|macula", "vitreous humour": "vitreous humor", "aqueous humour": "aqueous humor", "sclera": "white of the eye", "golgi body": "golgi apparatus|golgi",
  "rough er": "rough endoplasmic reticulum|endoplasmic reticulum", "smooth er": "smooth endoplasmic reticulum", "grana": "thylakoid|granum", "filter": "glomerulus", "calyx": "calyce",
  "tricuspid valve": "right atrioventricular valve", "mitral valve": "bicuspid valve|left atrioventricular valve", "heart string": "tendon|chordae tendineae", "pacemaker": "sinoatrial node|sa node",
  "vena cava": "vena cavae", "canine": "canine tooth", "dentine": "dentin", "tusk": "ivory", "trunk": "proboscis", "chromatin": "chromosome", "centriole": "centrosome",
};
const names = (text) => { const p = plain(text); return [p, ...(ALSO[p] || "").split("|").filter(Boolean)]; };

export async function spaceStage(host, { onPick } = {}) {
  await css();
  const root = document.createElement("section");
  root.id = "ca-space";
  root.className = "is-bare";
  root.setAttribute("aria-label", "3D model");
  root.innerHTML = `
    <div class="space-stage">
      <div class="space-view">
        <p class="space-learning">Getting the model ready</p>
        <canvas class="space-paper" aria-hidden="true"></canvas>
        <canvas class="space-scene" tabindex="0" role="img" aria-label="3D model. Drag or use the arrow keys to turn it. Pinch or scroll to zoom."></canvas>
      </div>
      <p class="space-curtain" id="space-curtain" role="status"></p>
    </div>
    <div class="space-strip">${key("door", "Go inside")}${key("cut", "Cross section")}${key("home", "The whole model")}${key("tags", "Name every part")}${key("time", "Run time")}</div>
    <div hidden><button id="space-quality"></button><button id="space-grid"></button><button id="space-in"></button><button id="space-out"></button><p id="space-status"></p></div>`;
  host.append(root);
  const get = (s) => root.querySelector(s);
  const prepare = createModel();
  let doc = null, model = null, all = false, shown = new Set(), cutting = 0, told = "";

  const viewer = await viewport(root, performance.now(), () => {}, {
    onEnter: () => cut(false, 1),
    onArrive: (first) => { const l = (doc.labels || []).find((x) => x.id === first) || (doc.labels || []).find((x) => x.stand); if (l) go(l.id); },
    onLeave: () => { told = ""; },
    onPick: (id) => { go(id); onPick?.(doc.labels.find((l) => l.id === id)); },
    onMove() {},
  });
  get("#space-grid").click(); // no axes here: a model is what it is about
  get("#space-grid").click();

  /* the tag key is this page's own: it names every part, not only those spoken of */
  const tags = get("#space-tags"), cutKey = get("#space-cut");
  tags.onclick = () => { all = !all; update(); };
  cutKey.onclick = async () => { if (viewer.inside) await viewer.leave(); cut(!isCut(doc)); };
  get("#space-home").onclick = () => whole();

  function update() {
    if (!doc) return;
    for (const l of doc.labels || []) l.hidden = !(all || shown.has(l.id));
    const next = prepare(doc);
    if (next.error) return void console.warn("[3D stage]", next.id, next.error);
    model = next;
    viewer.set(model, doc, "");
    cutKey.hidden = !cutter(doc);
    cutKey.classList.toggle("is-active", isCut(doc));
    setTip(cutKey, isCut(doc) ? "Close it" : "Cross section", "top");
    tags.hidden = !(doc.labels || []).length;
    tags.classList.toggle("is-active", all);
    mark();
    setTimeout(mark, 150); // a new label is on the page after the next picture
  }
  function mark() { for (const el of root.querySelectorAll(".space-label")) el.classList.toggle("is-told", el.dataset.label === told); }
  /** Open or close the cross section. */
  function cut(on, time = 700) {
    const k = cutter(doc), was = doc;
    cancelAnimationFrame(cutting);
    if (!k) return Promise.resolve();
    const slider = doc.vars[k], from = slider[0], to = on ? slider[2] : slider[1], begun = performance.now();
    if (from === to) return Promise.resolve();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) time = 1;
    return new Promise((done) => {
      const tick = () => {
        if (doc !== was) return done();
        const p = time < 20 ? 1 : Math.min(1, (performance.now() - begun) / time);
        slider[0] = p < 1 ? Number((from + (to - from) * p * p * (3 - 2 * p)).toFixed(3)) : to;
        update();
        if (p < 1) cutting = requestAnimationFrame(tick); else done();
      };
      tick();
    });
  }
  async function whole() {
    told = "";
    if (viewer.inside) await viewer.leave(); else viewer.whole();
    await cut(false);
    update();
  }

  /** A point on a part, on the side the reader is on, near its middle. */
  function spotOf(node) {
    const family = new Set([node.id]);
    for (const n of doc.nodes) if (family.has(n.parent)) family.add(n.id);
    const eye = [Math.sin(doc.view.yaw * Math.PI / 180), -Math.cos(doc.view.yaw * Math.PI / 180), 0.25], places = [];
    for (const p of model.patches) {
      if (!family.has(p.id) || !p.visible) continue;
      // the first copy: of a herd that is the one in front
      for (const a of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const b of [0.2, 0.5, 0.8]) {
        const [x, y, z] = sample(p, model.vars, p.range[0] + a * (p.range[1] - p.range[0]), p.range[2] + b * (p.range[3] - p.range[2]), 0, 0);
        places.push(point(p.matrices[0], x, y, z));
      }
      if (places.length > 600) break;
    }
    if (!places.length) return null;
    const mid = [0, 1, 2].map((k) => places.reduce((s, q) => s + q[k], 0) / places.length);
    const worth = (q) => q.reduce((s, c, k) => s + c * eye[k], 0) - 0.8 * Math.hypot(...q.map((c, k) => c - mid[k]));
    return places.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  }
  /** The label for a word, or undefined. `inside` prefers the one met on the way through. */
  function find(word, inside = viewer.inside) {
    const want = plain(word);
    if (!want || !doc) return undefined;
    const fits = (test) => (doc.labels || []).filter((l) => names(l.text).some((n) => test(n)));
    const found = [fits((n) => n === want), fits((n) => n.includes(want) || want.includes(n))].find((f) => f.length);
    if (found) return found.find((l) => (l.room === "only") === !!inside) || found[0];
    const parts = doc.nodes.filter((n) => !n.hidden);
    const node = parts.find((n) => plain(n.name) === want) || parts.find((n) => plain(n.name).includes(want) || want.includes(plain(n.name)));
    const at = node && spotOf(node);
    if (!at) return undefined;
    const l = { id: "found" + (doc.labels || []).length, text: node.name, at: at.map((c) => c.toFixed(3)).join(", "), dx: at[0] < 0 ? -70 : 70, dy: -40, size: "s", color: "#2d70b3", near: 1.35 };
    doc.labels = [...(doc.labels || []), l];
    return l;
  }
  /** Name a part, without going there. */
  function name(id) { shown.add(id); update(); }
  /** Go and look at a part, and name it. */
  async function go(id) {
    const l = doc.labels.find((x) => x.id === id), was = doc, room = !!doc.room && viewer.gpu;
    if (!l) return;
    shown.add(id);
    told = id;
    const within = room && (l.room === true || l.room === "only");
    if (within) await cut(false, 300);
    else {
      if (viewer.inside && !(await viewer.leave())) return;
      if (l.room) await cut(true); else if (l.shut) await cut(false);
    }
    if (doc !== was) return;
    update();
    const { at, look, stand } = model.labels.find((x) => x.id === id) || {};
    if (!at) return;
    if (within) await viewer.face(look || at, l.off, doc.room.crowded && l.from, stand);
    else if (!l.still) viewer.visit(at, l.near || 2, l.from); // a small model is seen whole: its part is named where it is
    update();
  }
  return {
    show(next, named = []) {
      if (doc === next) return;
      cancelAnimationFrame(cutting);
      doc = next;
      shown = new Set(named);
      told = "";
      all = false;
      update();
    },
    find, go, name, whole, cut,
    enter: async () => { if (!viewer.canEnter()) return cut(true); get("#space-door").click(); },
    run(on) { const b = get("#space-time"); if (!b.hidden && (b.getAttribute("aria-pressed") === "true") !== on) b.click(); },
    pause: () => viewer.pause(),
    resume: () => viewer.resume(),
    /** Parts were added to the document, or its view was changed. */
    refresh: update,
    get doc() { return doc; },
    get inside() { return viewer.inside; },
    get ready() { const s = get(".space-stage"); return !!s.dataset.frames && !s.classList.contains("is-learning"); },
    root,
  };
}
