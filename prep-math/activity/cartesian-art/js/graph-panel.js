/* ============================================================================
   Cartesian Art — the graphing panel (type an equation, see it drawn)
   ----------------------------------------------------------------------------
   A Desmos-style list of lines in the "Graph" rail panel. Each line is typed
   as plain linear maths (y = x^2/4, r = 1 + cos(theta)); when it is not being
   edited it is shown typeset. A coloured dot opens the line's style strip
   (show/hide, colour, dash, thickness, "Make a shape" to paint it).

   A line like `a = 2` becomes a slider; any letter used but not defined
   offers a slider for it. The lines persist in localStorage and travel in the
   share link (export.js reads getGraphRows / setGraphRows).
   ========================================================================== */

import { analyze, fmtNum } from "./graph-model.js";
import { setItems, initGraph, initTrace, shapePoints } from "./graph.js";
import { addShape, setCursor, showAll } from "./state.js";
import { niceStep } from "./scale.js";
import { toTeX } from "/utils/components/math-linear.js";
import { mathNode, mathReady, whenMathDrawn, preloadMath } from "/utils/components/sticky-math.js";

const KEY = "ca-graph-v1";
const COLORS = ["#c74440", "#2d70b3", "#388c46", "#6042a6", "#fa7e19", "#1b8a8f", "#c2477e", "#5c4a3d"];

let rows = [];
let rid = 0;
let selectedId = null;
let deg = false;
let analysis = { results: new Map(), params: {} };
const anim = new Map(); // row id → { raf, dir, last }

const $ = (s, r = document) => r.querySelector(s);

/* ── model ───────────────────────────────────────────────────────────────── */

function newRow(src = "", extra = {}) {
  const used = new Set(rows.map((r) => r.color));
  const color = COLORS.find((c) => !used.has(c)) || COLORS[rows.length % COLORS.length];
  return { id: ++rid, src, color, style: "solid", width: "normal", hidden: false, label: false, ...extra };
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ rows: getGraphRows(), deg })); } catch {}
}

/* ── A TABLE OF VALUES ────────────────────────────────────────────────────
   *"graphing a simultaneous equation using a table"*: a row can be a table, x in one column and
   y in the other. Every filled pair is a point, drawn in the row's colour by the same points
   plotting as "(1, 2), (3, 4)" (the table writes that list as the row's src), so a table needs
   nothing new from the grapher. A blank pair is always waiting at the bottom. */
const tableOf = (o) => (Array.isArray(o.table) ? { table: [...o.table.map((c) => [String(c[0] ?? ""), String(c[1] ?? "")]), ["", ""]] } : {});
/* A region's fill opacity, 0–1. Absent = the translucent default (graph.js), so old
   graphs and links look exactly as they did. */
const REGION_OPACITY = 0.28;
const opacityOf = (o) => {
  const v = Number(o.opacity);
  return o.opacity != null && Number.isFinite(v) ? { opacity: Math.min(1, Math.max(0, v)) } : {};
};
const num = (t) => /^\s*-?(\d+\.?\d*|\.\d+)\s*$/.test(t);
function tableSrc(r) {
  return r.table.filter(([x, y]) => num(x) && num(y)).map(([x, y]) => `(${x.trim()}, ${y.trim()})`).join(", ");
}
function tableHtml(r) {
  const cell = (i, j, v) => `<td><input class="ca-tbl-in" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"`
    + ` data-i="${i}" data-j="${j}" value="${escape(v)}" aria-label="${j ? "y" : "x"}, row ${i + 1}" /></td>`;
  return `<table class="ca-tbl"><thead><tr><th><i>x</i></th><th><i>y</i></th></tr></thead><tbody>`
    + r.table.map(([x, y], i) => `<tr>${cell(i, 0, x)}${cell(i, 1, y)}</tr>`).join("") + `</tbody></table>`;
}

/** The rows as plain data (for saving and the share link). */
export function getGraphRows() {
  return rows
    .filter((r) => r.src.trim() || r.table)
    .map(({ src, color, style, width, hidden, label, slider, range, table, from, opacity }) => {
      const o = { src, color };
      if (opacity != null) o.opacity = opacity;
      if (table) o.table = table.filter((c) => c[0] !== "" || c[1] !== "");
      if (style !== "solid") o.style = style;
      if (width !== "normal") o.width = width;
      if (hidden) o.hidden = 1;
      if (label) o.label = 1;
      if (slider) o.slider = slider;
      if (range) o.range = range;
      if (from) o.from = from;
      return o;
    });
}

/** Replace the rows (from a share link). */
export function setGraphRows(list) {
  if (!Array.isArray(list)) return;
  stopAll();
  rows = list.map((o) => newRow(String(o.src || ""), {
    color: o.color || undefined, style: o.style || "solid", width: o.width || "normal",
    hidden: !!o.hidden, label: !!o.label, slider: o.slider, range: o.range, from: o.from, ...opacityOf(o), ...tableOf(o),
  }));
  rows.forEach((r, i) => { if (!r.color) r.color = COLORS[i % COLORS.length]; });
  rows.push(newRow());
  if (listEl) { renderList(); refresh(); save(); }
}

/** Lines handed over by another tool (Algebra Moves' table of values): they take the
    place of the ones that tool sent before, and every line the learner typed stays.
    The window grows, if it has to, so that every point sent can be seen. */
export function receiveRows(list, from) {
  if (!Array.isArray(list) || !listEl) return;
  stopAll();
  const kept = rows.filter((r) => r.from !== from && (r.src.trim() || r.table));
  rows = [...list.map((o) => newRow(String(o.src || ""), { color: o.color, from, ...tableOf(o) })), ...kept];
  for (const r of rows) if (r.from === from && r.table) r.src = tableSrc(r);      // the points are drawn from this
  rows.push(newRow());
  selectedId = null;
  renderList(); refresh(); save();
  const pts = list.flatMap((o) => o.table || []).map(([x, y]) => [Number(x), Number(y)]).filter((p) => p.every(Number.isFinite));
  showAll(pts);
  // on a phone the list and its keypad cover the graph that was asked for: both fold
  // away, and neither is remembered as the learner's own choice
  if (window.innerWidth <= 640) {
    if (keypadEl && !keypadEl.hidden) $("#eq-kp-close")?.click();
    dock.classList.add("is-folded");
  }
}

/* ── DOM ─────────────────────────────────────────────────────────────────── */

let listEl, keypadEl, dock;

const ICON = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="10.6" y="3.6" width="2.8" height="16.8" rx="1.4" fill="var(--accent-danger)" transform="rotate(45 12 12)"/><rect x="10.6" y="3.6" width="2.8" height="16.8" rx="1.4" fill="var(--accent-danger)" transform="rotate(-45 12 12)"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.4 19.6 12 7 19.6z" fill="var(--accent-success)"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.4" width="4.2" height="15.2" fill="var(--accent-secondary)"/><rect x="13.8" y="4.4" width="4.2" height="15.2" fill="var(--accent-secondary)"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.4c5 0 8.6 4.4 9.6 6.6-1 2.2-4.6 6.6-9.6 6.6S3.4 14.2 2.4 12C3.4 9.8 7 5.4 12 5.4z" fill="var(--accent-secondary)"/><circle cx="12" cy="12" r="3.6" fill="#fff"/><circle cx="12" cy="12" r="1.8" fill="var(--ink)"/></svg>',
  shape: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20 7.6v7.2L12 21.2 4 14.8V7.6z" fill="var(--accent-secondary)"/><circle cx="12" cy="2.8" r="2.2" fill="var(--accent-danger)"/><circle cx="20" cy="7.6" r="2" fill="var(--accent-primary)"/><circle cx="4" cy="7.6" r="2" fill="var(--accent-primary)"/></svg>',
};

function rowEl(r) {
  const li = document.createElement("div");
  li.className = "ca-eq-row";
  li.dataset.id = r.id;
  li.innerHTML = `
    <button type="button" class="ca-eq-dot" title="Colour and style" aria-label="Colour and style"><span></span></button>
    <div class="ca-eq-main">
      <div class="ca-eq-field">
        <input type="text" class="ca-eq-input" spellcheck="false" autocomplete="off" autocapitalize="off"
               aria-label="Equation" />
        <div class="ca-eq-math" aria-hidden="true"></div>
      </div>
      <div class="ca-eq-live" aria-hidden="true"></div>
      <div class="ca-eq-sub"></div>
    </div>
    <button type="button" class="ca-eq-del" title="Delete this line" aria-label="Delete this line">${ICON.close}</button>
    <div class="ca-eq-style" hidden></div>`;
  const input = $(".ca-eq-input", li);
  input.value = r.src;
  input.placeholder = rows[0] === r ? "Type an equation, e.g. y = x^2" : "";
  if (r.table) {
    li.classList.add("ca-eq-row--table");
    $(".ca-eq-field", li).innerHTML = tableHtml(r);
  }
  paintDot(li, r);
  return li;
}

function paintDot(li, r) {
  const dot = $(".ca-eq-dot", li);
  dot.style.setProperty("--c", r.color);
  dot.classList.toggle("is-hidden", !!r.hidden);
}

function renderList() {
  listEl.innerHTML = "";
  for (const r of rows) listEl.appendChild(rowEl(r));
  rows.forEach((r) => updateMath(r));
}

const rowOf = (el) => rows.find((r) => r.id === +el.closest(".ca-eq-row")?.dataset.id);
const liOf = (r) => listEl.querySelector(`.ca-eq-row[data-id="${r.id}"]`);

/* ── typeset display ─────────────────────────────────────────────────────── */

function updateMath(r) {
  const li = liOf(r);
  if (!li || r.table) return;
  const box = $(".ca-eq-math", li);
  const input = $(".ca-eq-input", li);
  const editing = document.activeElement === input;
  const show = !editing && r.src.trim() && mathReady();
  li.classList.toggle("is-typeset", !!show);
  if (!show) return;
  if (box.dataset.src === r.src) return;
  box.dataset.src = r.src;
  box.innerHTML = "";
  try {
    const node = mathNode(toTeX(r.src));
    node.removeAttribute("title");
    node.removeAttribute("contenteditable");
    box.appendChild(node);
  } catch {
    li.classList.remove("is-typeset");
  }
}

/* The row being typed in keeps its plain text field (caret, keypad and all) and shows
   the typeset maths UNDER it as it goes. It changes only when the line reads as maths;
   while a line is half-typed the last good version stays, faded, instead of an error. */
function updateLive(r) {
  const li = liOf(r);
  if (!li || r.table) return;
  const box = $(".ca-eq-live", li);
  const editing = document.activeElement === $(".ca-eq-input", li);
  if (!box || !editing || !r.src.trim() || !mathReady()) {
    li.classList.remove("is-live", "is-stale");
    if (box && !editing) { box.innerHTML = ""; delete box.dataset.src; }
    return;
  }
  const res = analysis.results.get(r.id);
  // "y = ax" before a has a slider still reads as maths
  const ok = res && res.kind !== "empty" && (res.kind !== "error" || (res.missing || []).length);
  if (ok && box.dataset.src !== r.src) {
    try {
      const node = mathNode(toTeX(r.src));
      node.removeAttribute("title");
      node.removeAttribute("contenteditable");
      node.setAttribute("tabindex", "-1");
      box.replaceChildren(node);
      box.dataset.src = r.src;
    } catch { /* keep the last good one */ }
  }
  li.classList.toggle("is-live", !!box.dataset.src);
  li.classList.toggle("is-stale", box.dataset.src !== r.src);
}

/* ── analysis → the sub-line and the plot ───────────────────────────────── */

let refreshTimer = 0;
function refreshSoon() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, 90);
}

function refresh() {
  analysis = analyze(rows, { deg });
  const plot = [];
  for (const r of rows) {
    const res = analysis.results.get(r.id) || { kind: "empty" };
    paintSub(r, res);
    if (res.kind === "curve" || res.kind === "region" || res.kind === "points") {
      plot.push({ id: r.id, color: r.color, style: r.style, width: r.width, hidden: r.hidden,
        label: r.label, result: res, selected: r.id === selectedId,
        opacity: r.opacity ?? REGION_OPACITY });
    }
  }
  setItems(plot);
  const typing = rows.find((r) => liOf(r)?.contains(document.activeElement));
  if (typing) updateLive(typing);
}

function paintSub(r, res) {
  const li = liOf(r);
  if (!li) return;
  const sub = $(".ca-eq-sub", li);
  li.classList.toggle("is-error", res.kind === "error");
  const typing = document.activeElement === $(".ca-eq-input", li);

  if (res.kind === "slider") {
    paintSlider(r, sub, res.value);
    return;
  }
  delete sub.dataset.slider;
  stop(r.id);

  if (res.kind === "error") {
    const chips = (res.missing || []).map((v) =>
      `<button type="button" class="ca-eq-chip" data-add="${v}">add slider: ${v}</button>`).join("");
    // a half-typed line is normal: say nothing until they leave the line
    sub.innerHTML = chips || typing
      ? (chips ? chips : "")
      : `<span class="ca-eq-err">${escape(res.error)}</span>`;
    return;
  }
  if (res.kind === "value" || res.kind === "constant") {
    sub.innerHTML = `<span class="ca-eq-val">= ${fmtNum(res.value)}</span>`;
    return;
  }
  if (res.kind === "truth") {
    sub.innerHTML = `<span class="ca-eq-val">${res.value ? "true" : "false"}</span>`;
    return;
  }
  if (res.kind === "curve" && res.param) {
    // parametric / polar: the range of t or θ
    const rg = r.range || {};
    const name = res.param;
    if (sub.dataset.range === name) return;
    sub.dataset.range = name;
    sub.innerHTML = `<label class="ca-eq-range">
        <input type="text" class="ca-eq-mini" data-rg="min" value="${escape(rg.min ?? "0")}" aria-label="${name} from" />
        <span>≤ ${name} ≤</span>
        <input type="text" class="ca-eq-mini" data-rg="max" value="${escape(rg.max ?? "2pi")}" aria-label="${name} to" />
      </label>`;
    return;
  }
  delete sub.dataset.range;
  sub.innerHTML = "";
}

function paintSlider(r, sub, value) {
  const s = r.slider || (r.slider = { min: -10, max: 10 });
  if (value < s.min) s.min = Math.floor(value);
  if (value > s.max) s.max = Math.ceil(value);
  const step = sliderStep(s);
  if (sub.dataset.slider !== "1") {
    sub.dataset.slider = "1";
    sub.innerHTML = `<div class="ca-eq-slider">
        <button type="button" class="ca-eq-play" title="Play" aria-label="Play">${ICON.play}</button>
        <input type="text" class="ca-eq-mini" data-sl="min" aria-label="Lowest" />
        <input type="range" class="ca-eq-range-input" aria-label="Value" />
        <input type="text" class="ca-eq-mini" data-sl="max" aria-label="Highest" />
        <input type="text" class="ca-eq-mini ca-eq-step" data-sl="step" aria-label="Step" title="Step: how far one move of the slider goes (empty = automatic)" placeholder="step" />
      </div>`;
  }
  const range = $(".ca-eq-range-input", sub);
  range.min = s.min; range.max = s.max; range.step = step;
  if (document.activeElement !== range) range.value = value;
  const lo = $('[data-sl="min"]', sub), hi = $('[data-sl="max"]', sub);
  if (document.activeElement !== lo) lo.value = s.min;
  if (document.activeElement !== hi) hi.value = s.max;
  const st = $('[data-sl="step"]', sub);
  if (document.activeElement !== st) st.value = s.step > 0 ? s.step : "";
  paintTrack(range);
  // only when it changes: rebuilding the icon every frame swallows the click
  const btn = $(".ca-eq-play", sub);
  const playing = anim.has(r.id) ? "1" : "0";
  if (btn.dataset.playing !== playing) {
    btn.dataset.playing = playing;
    btn.innerHTML = playing === "1" ? ICON.pause : ICON.play;
    btn.title = playing === "1" ? "Pause" : "Play"; btn.setAttribute("aria-label", btn.title);
  }
}

/** The slider's step: the one typed, else a tidy twentieth of its range. */
const sliderStep = (s) => (s.step > 0 ? s.step : niceStep(Math.abs(s.max - s.min) || 1) / 20);
/** Snap a value onto the slider's steps (counted from its lowest value). */
const onStep = (s, v) => {
  const st = sliderStep(s);
  return Math.min(s.max, Math.max(s.min, s.min + Math.round((v - s.min) / st) * st));
};

function paintTrack(range) {
  const p = ((range.value - range.min) / ((range.max - range.min) || 1)) * 100;
  range.style.setProperty("--p", `${p}%`);
}

/** Write a slider's value back into its line, e.g. "a = 2.5". */
function setSliderValue(r, v) {
  const places = (x) => (String(Number(x.toPrecision(8))).split(".")[1] || "").length;
  const d = Math.min(8, Math.max(places(sliderStep(r.slider)), places(r.slider.min)));
  const name = (r.src.split("=")[0] || "").trim();
  r.src = `${name} = ${Number(v.toFixed(d))}`;
  const li = liOf(r);
  if (li) $(".ca-eq-input", li).value = r.src;
  updateMath(r);
  refresh();
}

/* ── slider play ─────────────────────────────────────────────────────────── */

function play(r) {
  if (anim.has(r.id)) { stop(r.id); refresh(); save(); return; }
  const a = { dir: 1, last: performance.now(), raf: 0 };
  anim.set(r.id, a);
  const tick = (now) => {
    const res = analysis.results.get(r.id);
    if (!res || res.kind !== "slider") { stop(r.id); return; }
    const s = r.slider;
    const span = s.max - s.min;
    let v = res.value + a.dir * span * ((now - a.last) / 4000);
    a.last = now;
    if (v >= s.max) { v = s.max; a.dir = -1; }
    if (v <= s.min) { v = s.min; a.dir = 1; }
    setSliderValue(r, onStep(s, v));
    a.raf = requestAnimationFrame(tick);
  };
  a.raf = requestAnimationFrame(tick);
  refresh();
}
function stop(id) {
  const a = anim.get(id);
  if (!a) return;
  cancelAnimationFrame(a.raf);
  anim.delete(id);
}
function stopAll() { [...anim.keys()].forEach(stop); }

/* ── style strip ─────────────────────────────────────────────────────────── */

function openStyle(r) {
  const li = liOf(r);
  const strip = $(".ca-eq-style", li);
  const open = strip.hidden;
  listEl.querySelectorAll(".ca-eq-style").forEach((s) => { s.hidden = true; });
  if (!open) return;
  const res = analysis.results.get(r.id) || {};
  const isPts = res.kind === "points";
  const isRegion = res.kind === "region";
  const op = Math.round((r.opacity ?? REGION_OPACITY) * 100);
  const canShape = res.kind === "points" || (res.curves && res.curves[0] && res.curves[0].type !== "implicit");
  strip.innerHTML = `
    <div class="ca-eq-style-row">
      <button type="button" class="ca-eq-opt ca-eq-eye ${r.hidden ? "" : "is-active"}" data-act="hide" title="Show on the graph">${ICON.eye}<span>${r.hidden ? "Hidden" : "Shown"}</span></button>
      ${COLORS.map((c) => `<button type="button" class="ca-eq-col ${c === r.color ? "is-active" : ""}" data-col="${c}" style="--c:${c}" aria-label="Colour"></button>`).join("")}
    </div>
    <div class="ca-eq-style-row">
      ${isPts ? "" : ["solid", "dashed", "dotted"].map((s) => `<button type="button" class="ca-eq-opt ${r.style === s ? "is-active" : ""}" data-st="${s}" title="${s}">
          <svg viewBox="0 0 30 10" aria-hidden="true"><line x1="2" y1="5" x2="28" y2="5" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" ${s === "dashed" ? 'stroke-dasharray="6 4"' : s === "dotted" ? 'stroke-dasharray="0.1 5"' : ""}/></svg></button>`).join("")}
      ${["thin", "normal", "thick"].map((w) => `<button type="button" class="ca-eq-opt ${r.width === w ? "is-active" : ""}" data-wd="${w}" title="${w}">
          <svg viewBox="0 0 30 10" aria-hidden="true"><line x1="3" y1="5" x2="27" y2="5" stroke="var(--ink)" stroke-width="${w === "thin" ? 1.4 : w === "thick" ? 4.6 : 2.6}" stroke-linecap="round"/></svg></button>`).join("")}
      ${isPts ? `<button type="button" class="ca-eq-opt ${r.label ? "is-active" : ""}" data-act="label">Label</button>` : ""}
    </div>
    ${isRegion ? `<label class="ca-eq-style-row ca-eq-opacity" title="How solid the shaded region is">
      <span>Fill</span>
      <input type="range" class="ca-eq-op" min="0" max="100" step="5" value="${op}" aria-label="Fill opacity" style="--p:${op}%" />
      <output>${op}%</output>
    </label>` : ""}
    ${canShape ? `<button type="button" class="ca-soft-btn ca-soft-btn--sm ca-eq-mkshape" data-act="shape" title="Copy this curve onto the grid as a shape you can paint">${ICON.shape}Make a shape</button>` : ""}`;
  strip.hidden = false;
}

function makeShape(r) {
  const res = analysis.results.get(r.id);
  if (!res) return;
  const sp = shapePoints(res);
  if (!sp || sp.points.length < 2) return;
  addShape({ points: sp.points, closed: sp.closed, strokeColor: r.color, fillColor: sp.closed ? null : null });
}

/* ── the keypad: the Algebra Moves one, not a second ───────────────────────
   Its own typeset line is the editor while it is open: the selected row is
   loaded into it, every key press is copied back into the row (so the graph
   follows the typing), and its Enter moves on to the next line instead of
   putting a card on an Algebra Moves canvas. */

let kp = null;      // the keypad, once loaded
let kpRow = null;   // the row it is typing into

async function openKeypad() {
  if (kp) return kp;
  const [{ needCss }, { createKeypad }] = await Promise.all([
    import("/utils/components/workbook/panels.js"),
    import("/prep-math/activity/algebra-moves/js/keypad.js"),
  ]);
  needCss("/prep-math/activity/algebra-moves/style.css");
  kp = createKeypad($("#eq-keypad-host"), { relations: true }); // < > ≤ ≥ | are kept
  wireInequalityKeys();
  const go = keypadEl.querySelector(".am-key--go");
  if (go) go.setAttribute("aria-label", "Next line");

  const pull = () => setTimeout(() => {
    if (!kpRow || !rows.includes(kpRow)) return;
    if (kp.value === kpRow.src) return;
    kpRow.src = kp.value;
    const li = liOf(kpRow);
    if (li) $(".ca-eq-input", li).value = kpRow.src;
    if (rows[rows.length - 1] === kpRow && kpRow.src.trim()) insertAfter(kpRow);
    updateMath(kpRow);
    refreshSoon();
    save();
  }, 0);
  const next = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!kpRow) return;
    const i = rows.indexOf(kpRow);
    const n = rows[i + 1] && !rows[i + 1].src.trim() ? rows[i + 1] : insertAfter(kpRow);
    loadIntoKeypad(n);
  };
  // capture: Enter is ours before the keypad sees it
  keypadEl.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".am-key--go")) next(e);
    else pull();
  }, true);
  keypadEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.classList.contains("am-line")) next(e);
    else pull();
  }, true);
  keypadEl.addEventListener("input", pull, true);
  keypadEl.addEventListener("paste", pull, true);
  return kp;
}

/* The keypad has no < > keys (Algebra Moves has no use for them), so a small strip of
   them sits above it. Each press is sent to the keypad as a typed key, so it lands
   at the caret exactly like one from the keyboard. */
function wireInequalityKeys() {
  const strip = $("#eq-ineq");
  if (!strip) return;
  strip.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-ch]");
    if (!b) return;
    e.preventDefault();
    const line = keypadEl.querySelector(".am-line");
    if (!line) return;
    line.focus();
    line.dispatchEvent(new KeyboardEvent("keydown", { key: b.dataset.ch, bubbles: true, cancelable: true }));
  });
}

function loadIntoKeypad(r) {
  if (!kp || keypadEl.hidden || !r) return;
  kpRow = r;
  select(r);
  listEl.querySelectorAll(".ca-eq-row").forEach((li) => li.classList.toggle("is-keyed", +li.dataset.id === r.id));
  kp.set(r.src);
}

/* ── events ──────────────────────────────────────────────────────────────── */

function focusRow(r, atEnd = true) {
  const li = liOf(r);
  if (!li) return;
  const input = $(".ca-eq-input", li);
  if (!input) { li.querySelector(".ca-tbl-in")?.focus(); return; }   // a table: its first cell
  input.focus();
  if (atEnd) input.setSelectionRange(input.value.length, input.value.length);
}

function select(r) {
  if (selectedId === (r ? r.id : null)) return;
  selectedId = r ? r.id : null;
  listEl.querySelectorAll(".ca-eq-row").forEach((li) => li.classList.toggle("is-selected", +li.dataset.id === selectedId));
  refresh();
}

function deleteRow(r) {
  stop(r.id);
  const i = rows.indexOf(r);
  rows.splice(i, 1);
  if (!rows.length) rows.push(newRow());
  liOf(r)?.remove();
  if (!listEl.children.length) renderList();
  if (selectedId === r.id) selectedId = null;
  refresh();
  save();
  return rows[Math.max(0, i - 1)];
}

function insertAfter(r, src = "") {
  const n = newRow(src);
  const i = r ? rows.indexOf(r) + 1 : rows.length;
  rows.splice(i, 0, n);
  const li = rowEl(n);
  const ref = r ? liOf(r) : null;
  if (ref) ref.after(li); else listEl.appendChild(li);
  return n;
}

function wire() {
  listEl.addEventListener("input", (e) => {
    const r = rowOf(e.target);
    if (!r) return;
    if (e.target.classList.contains("ca-tbl-in") && r.table) {
      const i = +e.target.dataset.i, j = +e.target.dataset.j;
      r.table[i][j] = e.target.value;
      /* the last pair started: a blank one appears under it */
      if (i === r.table.length - 1 && (r.table[i][0] || r.table[i][1])) {
        r.table.push(["", ""]);
        const tr = document.createElement("tr");
        tr.innerHTML = [0, 1].map((k) => `<td><input class="ca-tbl-in" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-i="${i + 1}" data-j="${k}" value="" aria-label="${k ? "y" : "x"}, row ${i + 2}" /></td>`).join("");
        e.target.closest("tbody").appendChild(tr);
      }
      r.src = tableSrc(r);
      /* a finished pair: the marker goes to its point, so the eye follows the table onto the grid */
      const [px, py] = r.table[i];
      if (num(px) && num(py)) setCursor(+px, +py);
      refreshSoon();
      save();
      return;
    }
    if (e.target.classList.contains("ca-eq-input")) {
      r.src = e.target.value;
      // always keep one empty line at the bottom to type into
      if (rows[rows.length - 1] === r && r.src.trim()) insertAfter(r);
      refreshSoon();
      save();
    } else if (e.target.classList.contains("ca-eq-op")) {
      const v = +e.target.value;
      r.opacity = v / 100;
      e.target.style.setProperty("--p", `${v}%`);
      const out = e.target.parentElement.querySelector("output");
      if (out) out.textContent = `${v}%`;
      refresh();
      save();
    } else if (e.target.classList.contains("ca-eq-range-input")) {
      paintTrack(e.target);
      setSliderValue(r, parseFloat(e.target.value));
      save();
    }
  });

  listEl.addEventListener("change", (e) => {
    const r = rowOf(e.target);
    if (!r) return;
    const t = e.target;
    if (t.dataset.sl) {
      const v = parseFloat(t.value);
      if (t.dataset.sl === "step") {
        if (isFinite(v) && v > 0) r.slider.step = v; else delete r.slider.step;
      } else if (isFinite(v)) r.slider[t.dataset.sl] = v;
      if (r.slider.min >= r.slider.max) r.slider.max = r.slider.min + 1;
      const sub = $(".ca-eq-sub", liOf(r));
      refresh();
      void sub;
      save();
    } else if (t.dataset.rg) {
      r.range = { ...(r.range || {}), [t.dataset.rg]: t.value };
      refresh();
      save();
    }
  });

  listEl.addEventListener("focusin", (e) => {
    const r = rowOf(e.target);
    if (!r) return;
    if (e.target.classList.contains("ca-eq-input")) {
      if (kp && !keypadEl.hidden) { loadIntoKeypad(r); return; }
      liOf(r).classList.remove("is-typeset");
      updateLive(r);
    }
    select(r);
  });
  listEl.addEventListener("focusout", (e) => {
    const r = rowOf(e.target);
    if (!r || !e.target.classList.contains("ca-eq-input")) return;
    setTimeout(() => {
      updateMath(r);
      updateLive(r);
      const res = analysis.results.get(r.id);
      if (res) paintSub(r, res);
    }, 0);
  });

  listEl.addEventListener("keydown", (e) => {
    const t = e.target;
    if (t.classList.contains("ca-tbl-in") && (e.key === "Enter" || e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const tb = t.closest("tbody"), i = +t.dataset.i + (e.key === "ArrowUp" ? -1 : 1);
      tb.querySelector(`.ca-tbl-in[data-i="${i}"][data-j="${t.dataset.j}"]`)?.focus();
      return;
    }
    if (!t.classList.contains("ca-eq-input")) return;
    const r = rowOf(t);
    if (e.key === "Enter") {
      e.preventDefault();
      const i = rows.indexOf(r);
      const next = rows[i + 1] && !rows[i + 1].src.trim() ? rows[i + 1] : insertAfter(r);
      focusRow(next);
    } else if (e.key === "Backspace" && !t.value && rows.length > 1) {
      e.preventDefault();
      const prev = deleteRow(r);
      if (prev) focusRow(prev);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const i = rows.indexOf(r) + (e.key === "ArrowUp" ? -1 : 1);
      if (rows[i]) { e.preventDefault(); focusRow(rows[i]); }
    } else if (e.key === "Escape") {
      t.blur();
    }
  });

  listEl.addEventListener("click", (e) => {
    const r = rowOf(e.target);
    if (!r) return;
    const t = e.target;
    if (t.closest(".ca-eq-math")) { focusRow(r); return; }
    if (t.closest(".ca-eq-dot")) { select(r); openStyle(r); return; }
    if (t.closest(".ca-eq-del")) { deleteRow(r); return; }
    if (t.closest(".ca-eq-play")) { play(r); return; }
    const chip = t.closest(".ca-eq-chip");
    if (chip) {
      const n = insertAfter(r, `${chip.dataset.add} = 1`);
      void n;
      refresh();
      save();
      return;
    }
    const col = t.closest(".ca-eq-col");
    if (col) {
      r.color = col.dataset.col;
      paintDot(liOf(r), r);
      $(".ca-eq-style", liOf(r)).querySelectorAll(".ca-eq-col").forEach((b) => b.classList.toggle("is-active", b === col));
      refresh();
      save();
      return;
    }
    const opt = t.closest(".ca-eq-opt, .ca-eq-mkshape");
    if (!opt) return;
    if (opt.dataset.st) r.style = opt.dataset.st;
    else if (opt.dataset.wd) r.width = opt.dataset.wd;
    else if (opt.dataset.act === "hide") { r.hidden = !r.hidden; paintDot(liOf(r), r); }
    else if (opt.dataset.act === "label") r.label = !r.label;
    else if (opt.dataset.act === "shape") { makeShape(r); return; }
    // redraw the strip with the new choice lit
    const strip = $(".ca-eq-style", liOf(r));
    strip.hidden = true;
    openStyle(r);
    refresh();
    save();
  });
}

/* ── boot ────────────────────────────────────────────────────────────────── */

export function initGraphPanel() {
  dock = $("#dock-graph");
  listEl = $("#eq-list");
  keypadEl = $("#eq-keypad");
  if (!dock || !listEl) return;

  initGraph();
  initTrace($("#ca-stage"));

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && Array.isArray(saved.rows)) {
      deg = !!saved.deg;
      rows = saved.rows.map((o) => newRow(String(o.src || ""), {
        color: o.color, style: o.style || "solid", width: o.width || "normal",
        hidden: !!o.hidden, label: !!o.label, slider: o.slider, range: o.range, from: o.from, ...opacityOf(o), ...tableOf(o),
      }));
    }
  } catch {}
  if (!rows.length || rows[rows.length - 1].src.trim() || rows[rows.length - 1].table) rows.push(newRow());

  renderList();
  wire();

  // header controls
  $("#eq-add")?.addEventListener("click", () => {
    const last = rows[rows.length - 1];
    focusRow(last && !last.src.trim() ? last : insertAfter(last));
  });
  /* A NEW TABLE: at the bottom of the list, and the line under it wears its colour, so the table's
     points and the equation typed next are plainly one thing */
  $("#eq-table")?.addEventListener("click", () => {
    let last = rows[rows.length - 1];
    let t;
    if (last && !last.src.trim() && !last.table) {
      t = last;
      t.table = [["", ""]];
    } else {
      t = insertAfter(last);
      t.table = [["", ""]];
    }
    const next = newRow("", { color: t.color });
    rows.push(next);
    renderList();
    refresh();
    save();
    liOf(t)?.querySelector(".ca-tbl-in")?.focus();
  });
  $("#eq-clear")?.addEventListener("click", () => {
    stopAll();
    rows = [newRow()];
    selectedId = null;
    renderList();
    refresh();
    save();
  });
  const degBtn = $("#eq-deg");
  const paintDeg = () => {
    if (!degBtn) return;
    degBtn.textContent = deg ? "DEG" : "RAD";
    degBtn.title = deg ? "Angles in degrees (tap for radians)" : "Angles in radians (tap for degrees)";
  };
  degBtn?.addEventListener("click", () => { deg = !deg; paintDeg(); refresh(); save(); });
  paintDeg();
  // fold the whole panel down to its title bar (and put it back)
  const foldBtn = $("#eq-fold");
  const setFold = (on) => {
    dock.classList.toggle("is-folded", on);
    foldBtn?.setAttribute("aria-pressed", on ? "true" : "false");
    foldBtn?.setAttribute("aria-label", on ? "Unfold the panel" : "Fold the panel");
    if (foldBtn) foldBtn.title = on ? "Unfold the panel" : "Fold the panel";
    try { localStorage.setItem("ca-graph-fold", on ? "1" : "0"); } catch {}
  };
  foldBtn?.addEventListener("click", (e) => { e.stopPropagation(); setFold(!dock.classList.contains("is-folded")); });
  try { if (localStorage.getItem("ca-graph-fold") === "1") setFold(true); } catch {}

  const kpBtn = $("#eq-kp");
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  const setKp = async (on) => {
    if (!keypadEl) return;
    keypadEl.hidden = !on;
    kpBtn?.classList.toggle("is-active", on);
    kpBtn?.setAttribute("aria-pressed", on ? "true" : "false");
    if (!on) {
      kpRow = null;
      listEl.querySelectorAll(".is-keyed").forEach((li) => li.classList.remove("is-keyed"));
      return;
    }
    await openKeypad();
    const sel = rows.find((r) => r.id === selectedId);
    const last = rows[rows.length - 1];
    loadIntoKeypad(sel || last);
  };
  if (coarse) setKp(true);
  kpBtn?.addEventListener("click", () => { if (dock.classList.contains("is-folded")) dock.classList.remove("is-folded"); setKp(keypadEl.hidden); });
  $("#eq-kp-close")?.addEventListener("click", () => setKp(false));

  // clicking the empty part of the panel deselects
  dock.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".ca-eq-row, .ca-eq-keypad, .ca-dock-head, .ca-eq-foot")) select(null);
  });

  refresh();
  preloadMath();
  whenMathDrawn(() => rows.forEach(updateMath));
}

function escape(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
