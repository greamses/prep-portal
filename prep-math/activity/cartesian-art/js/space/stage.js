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
import { names, plain } from "./words.js";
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
  /** The space some parts take up: { low, high }, or null. */
  function bounds(ids) {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (const p of model.patches) {
      if (!ids.has(p.id) || !p.visible) continue;
      const every = Math.max(1, Math.ceil(p.matrices.length / 24));
      for (let c = 0; c < p.matrices.length; c += every) for (let a = 0; a <= 8; a++) for (let b = 0; b <= 6; b++) {
        const [x, y, z] = sample(p, model.vars, p.range[0] + (a / 8) * (p.range[1] - p.range[0]), p.range[2] + (b / 6) * (p.range[3] - p.range[2]), 0, 0);
        point(p.matrices[c], x, y, z).forEach((q, k) => { low[k] = Math.min(low[k], q); high[k] = Math.max(high[k], q); });
      }
    }
    return high[0] >= low[0] ? { low, high } : null;
  }
  /** Come as close as shows these parts whole. */
  function frame(ids) {
    const b = bounds(ids);
    if (!b || viewer.inside) return;
    const mid = b.low.map((c, k) => (c + b.high[k]) / 2), [w, d, h] = b.high.map((c, k) => c - b.low[k]);
    viewer.visit(mid, Math.max(0.7, Math.min(6, doc.view.size / (1.3 * Math.max(0.05, h + 0.3 * d, w, 0.8 * Math.hypot(w, d))))));
  }
  let sweep = 0;
  /** The equations of these parts were just switched on in the document: each traces its surface, from its
      first line to its last. `on`: all that is on now, to be seen whole. */
  async function grow(ids, on) {
    const was = doc, mark = ++sweep;
    update();
    if (on) frame(on);
    const fresh = model.patches.filter((p) => ids.has(p.id) && p.visible), ends = fresh.map((p) => p.range[3]);
    if (!fresh.length || !viewer.gpu || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const at = (k) => { fresh.forEach((p, n) => { p.range[3] = p.range[2] + (ends[n] - p.range[2]) * k; }); viewer.set(model, doc, ""); }, mine = model;
    const going = () => doc === was && mark === sweep && model === mine;
    at(0.02);
    // a part that is new to this machine is learned first, or it would be there before it was seen to grow
    const since = performance.now();
    await new Promise((r) => setTimeout(r, 120));
    while (going() && get(".space-stage").classList.contains("is-learning") && performance.now() - since < 5000) await new Promise((r) => setTimeout(r, 60));
    const begun = performance.now(), long = 1100;
    await new Promise((done) => {
      const tick = () => {
        const p = Math.min(1, (performance.now() - begun) / long);
        if (!going()) { fresh.forEach((q, n) => { q.range[3] = ends[n]; }); return done(); }
        at(p < 1 ? 0.02 + 0.98 * p * p * (3 - 2 * p) : 1);
        if (p < 1) requestAnimationFrame(tick); else done();
      };
      tick();
    });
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
  /** Is the place of this label inside another part that is on? */
  function hidden(l) {
    const { at } = model.labels.find((x) => x.id === l.id) || {};
    return !!at && model.patches.some((p) => {
      if (!p.visible || p.id === l.of || p.matrices.length > 1) return false;
      const b = bounds(new Set([p.id]));
      return b && at.every((c, k) => c > b.low[k] + 0.04 * (b.high[k] - b.low[k]) && c < b.high[k] - 0.04 * (b.high[k] - b.low[k]));
    });
  }
  /** Name a part, without going there. */
  function name(id) { shown.add(id); update(); }
  /** Go and look at a part, and name it. `alone`: only some parts are on, so there is no wall to walk
      through; a part that another one hides is met by opening the model. */
  async function go(id, alone) {
    const l = doc.labels.find((x) => x.id === id), was = doc, room = !alone && !!doc.room && viewer.gpu;
    if (!l) return;
    shown.add(id);
    told = id;
    const within = room && (l.room === true || l.room === "only");
    if (within) await cut(false, 300);
    else {
      if (viewer.inside && !(await viewer.leave())) return;
      if (l.room && (!alone || hidden(l))) await cut(true); else if (l.shut) await cut(false);
    }
    if (doc !== was) return;
    update();
    const { at, look, stand } = model.labels.find((x) => x.id === id) || {};
    if (!at) return;
    if (within) await viewer.face(look || at, l.off, doc.room.crowded && l.from, stand);
    else if (!l.still) viewer.visit(at, Math.max(l.near || 2, alone ? doc.view.zoom : 0), l.from); // a small model is seen whole: its part is named where it is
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
    find, go, name, whole, cut, grow,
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
