/* ============================================================================
   Cartesian Art — the graphing panel (type an equation, see it drawn)
   ----------------------------------------------------------------------------
   A Desmos-style list of lines in the "Graph" rail panel. Each line is a maths
   field you type INTO the drawing of (the Algebra Moves box editor, through
   utils/components/box-math-input.js): / makes a fraction, ^ a power, and the
   learner only ever sees typeset maths, never the line of syntax beneath it. A coloured dot opens the line's style strip
   (show/hide, colour, dash, thickness, "Make a shape" to paint it).

   A line like `a = 2` becomes a slider; any letter used but not defined
   offers a slider for it. The lines persist in localStorage and travel in the
   share link (export.js reads getGraphRows / setGraphRows).

   The bucket fills an area the lines close off (graph.js works the paint out
   from where it was tapped, so it follows the equations), joins more areas to a
   fill, or cuts areas out of one. Fills save and share with the lines.
   ========================================================================== */

import { expandable } from "./dock-size.js";
import { analyze, fmtNum } from "./graph-model.js";
import { setItems, initGraph, initTrace, shapePoints, setFills, fillWindow, probeArea, fillAt } from "./graph.js";
import { setClickHook } from "./zoom.js";
import { clientToMath } from "./grid.js";
import { translateLine, moveExact, affineOf, applyAffine } from "./translate.js";
import { addShape, setCursor, showAll } from "./state.js";
import { niceStep } from "./scale.js";
import { preloadMath } from "/utils/components/sticky-math.js";
import { createBoxMath, mathSpan, richMath, setMath } from "/utils/components/box-math-input.js";
import { mountField, constant, pretty, plain, keepMinus } from "./math-field.js";
import { dialFor } from "./range-dial.js";

const KEY = "ca-graph-v1";
const COLORS = ["#c74440", "#2d70b3", "#388c46", "#6042a6", "#fa7e19", "#1b8a8f", "#c2477e", "#5c4a3d"];

let rows = [];
let rid = 0;
let selectedId = null;
let deg = false;
let analysis = { results: new Map(), params: {} };
const anim = new Map(); // row id → { raf, dir, last }
const fields = new Map(); // row id → its maths field (box-math-input.js)

const $ = (s, r = document) => r.querySelector(s);

/* ── model ───────────────────────────────────────────────────────────────── */

function newRow(src = "", extra = {}) {
  const used = new Set(rows.map((r) => r.color));
  const color = COLORS.find((c) => !used.has(c)) || COLORS[rows.length % COLORS.length];
  return { id: ++rid, src, color, style: "solid", width: "normal", hidden: false, label: false, ...extra };
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ rows: getGraphRows(), deg, fills: getGraphFills() })); } catch {}
}

/* ── FILLS ──────────────────────────────────────────────────────────────── */

let fills = [];          // [{ id, win, seeds:[[x,y]], cuts:[[x,y]], color, opacity }]
let fid = 0;
let fillOn = false;
let fillMode = "fill";   // fill | add | cut
let fillColor = COLORS[0];
let fillOpacity = 1;
let chosen = null;       // the fill Add and Cut work on
const fillUndo = [], fillRedo = [];

const r6 = (n) => Number(Number(n).toPrecision(7));
const cleanFill = (f) => ({
  id: f.id, color: f.color, opacity: f.opacity ?? 1,
  win: { x0: r6(f.win.x0), x1: r6(f.win.x1), y0: r6(f.win.y0), y1: r6(f.win.y1), w: f.win.w | 0, h: f.win.h | 0 },
  seeds: (f.seeds || []).map(([x, y]) => [r6(x), r6(y)]), cuts: (f.cuts || []).map(([x, y]) => [r6(x), r6(y)]),
});
const okFill = (f) => f && f.win && [f.win.x0, f.win.x1, f.win.y0, f.win.y1].every(Number.isFinite)
  && f.win.x1 > f.win.x0 && f.win.y1 > f.win.y0 && f.win.w > 0 && f.win.h > 0 && f.win.w * f.win.h <= 4e6 && Array.isArray(f.seeds);

/** Is there anything the graph DRAWS: a visible curve, region or set of points, or a fill?
    (A slider on its own draws nothing.) Export uses it, so an all-equation picture can be saved. */
export function hasGraphArt() {
  if (fills.length) return true;
  return rows.some((r) => {
    if (r.hidden) return false;
    const k = (analysis.results.get(r.id) || {}).kind;
    return k === "curve" || k === "region" || k === "points";
  });
}

/** The fills as plain data (for saving and the share link). */
export function getGraphFills() { return fills.map(cleanFill); }
/** Replace the fills (from a share link). */
export function setGraphFills(list) {
  if (!Array.isArray(list)) return;
  fills = list.filter(okFill).map((f) => ({ ...cleanFill(f), id: ++fid }));
  chosen = null;
  pushFills();
  if (listEl) save();
}

const fillMsg = (t) => { const m = $("#eq-fillmsg"); if (m) m.textContent = t; };
const OPEN = "That area is not closed: the lines around it leave a gap or run off the graph, so the paint would spill. Close it with another line, or a restriction such as {0 ≤ x ≤ 4}.";

function fillButtons() {
  const d = $("#eq-fill-del");
  for (const id of ["#eq-fill-undo", "#eq-move-undo"]) { const u = $(id); if (u) u.disabled = !fillUndo.length; }
  for (const id of ["#eq-fill-redo", "#eq-move-redo"]) { const r = $(id); if (r) r.disabled = !fillRedo.length; }
  if (d) d.disabled = !chosen;
}
function fillChanged() { pushFills(); save(); fillButtons(); window.dispatchEvent(new Event("ca-graph-changed")); }
/* one undo history for the fills and the Move bar: a step is the fills AND the lines */
const snap = () => JSON.stringify({ fills, chosen: chosen && chosen.id, rows: getGraphRows() });
function pushUndo(text) {
  fillUndo.push(text);
  if (fillUndo.length > 60) fillUndo.shift();
  fillRedo.length = 0;
}
function remember() {
  fillUndo.push(snap());
  if (fillUndo.length > 60) fillUndo.shift();
  fillRedo.length = 0;
}
function restoreFills(text) {
  const o = JSON.parse(text);
  if (Array.isArray(o.rows)) {
    pick.clear(); pickFills.clear();
    setGraphRows(o.rows);
    paintPickCount();
  }
  fills = o.fills;
  chosen = fills.find((f) => f.id === o.chosen) || null;
  fillChanged();
}
function fillUndoStep() {
  if (!fillUndo.length) return;
  fillRedo.push(snap());
  restoreFills(fillUndo.pop());
  fillMsg("Undone."); moveMsg("Undone.");
}
function fillRedoStep() {
  if (!fillRedo.length) return;
  fillUndo.push(snap());
  restoreFills(fillRedo.pop());
  fillMsg("Redone."); moveMsg("Redone.");
}

function onFillTap(e) {
  const m = clientToMath(e.clientX, e.clientY);
  if (!m || !isFinite(m.x) || !isFinite(m.y)) return;
  const at = [r6(m.x), r6(m.y)];
  if (fillMode === "cut") {
    if (!chosen) {
      const f = fillAt(m.x, m.y);
      if (!f) { fillMsg("Tap a painted area first: that is the fill to cut from."); return; }
      chosen = f; fillButtons();
      fillMsg("Now tap the area to cut out of it. Only the part they share is taken away.");
      return;
    }
    if (!probeArea(chosen.win, m.x, m.y)) { fillMsg(OPEN); return; }
    remember();
    chosen.cuts.push(at);
    fillChanged();
    fillMsg("Cut out. Tap another area to cut more from the same fill.");
    return;
  }
  if (fillMode === "add" && chosen) {
    if (!probeArea(chosen.win, m.x, m.y)) { fillMsg(OPEN); return; }
    remember();
    chosen.seeds.push(at);
    fillChanged();
    fillMsg("Added to the fill.");
    return;
  }
  const win = fillWindow();
  if (!probeArea(win, m.x, m.y)) { fillMsg(OPEN); return; }
  remember();
  const f = { id: ++fid, win, seeds: [at], cuts: [], color: fillColor, opacity: fillOpacity };
  fills.push(f);
  chosen = f;
  fillChanged();
  fillMsg(fillMode === "add"
    ? "Filled. Tap more areas to join them to this fill."
    : "Filled. Tap another area for a new fill, or use Add or Cut on this one.");
}

function setFillOn(on) {
  if (on && moveOn) setMoveOn(false);
  fillOn = on;
  const bar = $("#eq-fillbar"), btn = $("#eq-fill");
  if (bar) bar.hidden = !on;
  btn?.classList.toggle("is-active", on);
  btn?.setAttribute("aria-pressed", on ? "true" : "false");
  setClickHook(on ? onFillTap : null);
  document.getElementById("ca-stage")?.classList.toggle("ca-filling", on);
  if (on) {
    dock.classList.remove("is-folded");
    fillMsg(fillMode === "cut" ? "Tap a painted area, then the area to cut out of it." : "Tap inside an area the lines close off.");
  }
}

function initFills() {
  const cols = $("#eq-fillcols");
  if (cols) {
    cols.innerHTML = COLORS.map((c) => `<button type="button" class="ca-eq-col${c === fillColor ? " is-active" : ""}" data-col="${c}" style="--c:${c}" aria-label="Colour"></button>`).join("");
    cols.addEventListener("click", (e) => {
      const b = e.target.closest("[data-col]");
      if (!b) return;
      fillColor = b.dataset.col;
      cols.querySelectorAll(".ca-eq-col").forEach((x) => x.classList.toggle("is-active", x === b));
      if (chosen && chosen.color !== fillColor) { remember(); chosen.color = fillColor; fillChanged(); }
    });
  }
  const op = $("#eq-fillop");
  let opStart = null;
  if (op) dialFor(op, { caption: "Fill", format: (v) => `${Math.round(v)}%` });
  op?.addEventListener("pointerdown", () => { opStart = chosen ? JSON.stringify({ fills, chosen: chosen.id }) : null; });
  op?.addEventListener("input", () => {
    opStart ??= chosen ? JSON.stringify({ fills, chosen: chosen.id }) : null; // turned with keys or the wheel
    fillOpacity = +op.value / 100;
    if (chosen) { chosen.opacity = fillOpacity; pushFills(); }
  });
  op?.addEventListener("change", () => {
    if (!chosen) return;
    fillUndo.push(opStart || JSON.stringify({ fills, chosen: chosen.id }));
    fillRedo.length = 0;
    opStart = null;
    fillChanged();
  });
  $("#eq-fillbar .ca-eq-fillmodes")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fm]");
    if (!b) return;
    fillMode = b.dataset.fm;
    b.parentElement.querySelectorAll("[data-fm]").forEach((x) => x.classList.toggle("is-active", x === b));
    fillMsg(fillMode === "fill" ? "Tap inside an area the lines close off."
      : fillMode === "add" ? (chosen ? "Tap another area to join it to the chosen fill." : "Tap an area to start a fill, then more areas to join to it.")
      : (chosen ? "Tap the area to cut out of the chosen fill." : "Tap a painted area, then the area to cut out of it."));
  });
  $("#eq-fill")?.addEventListener("click", () => setFillOn(!fillOn));
  $("#eq-fill-undo")?.addEventListener("click", fillUndoStep);
  $("#eq-fill-redo")?.addEventListener("click", fillRedoStep);
  $("#eq-fill-del")?.addEventListener("click", () => {
    if (!chosen) return;
    remember();
    fills = fills.filter((f) => f !== chosen);
    chosen = null;
    fillChanged();
    fillMsg("Fill removed.");
  });
  // Ctrl+Z / Ctrl+Y belong to the fills while the bucket is out
  document.addEventListener("keydown", (e) => {
    if (!fillOn || !(e.ctrlKey || e.metaKey) || e.target.closest?.("input, textarea, [contenteditable]")) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); e.stopImmediatePropagation(); fillUndoStep(); }
    else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); fillRedoStep(); }
  }, true);
  pushFills();
  fillButtons();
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
  const cell = (i, j, v) => `<td><input class="ca-tbl-in ca-num" type="text" inputmode="text" autocomplete="off" spellcheck="false"`
    + ` data-i="${i}" data-j="${j}" value="${escape(pretty(v))}" aria-label="${j ? "y" : "x"}, row ${i + 1}" /></td>`;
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

export const ICON = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="10.6" y="3.6" width="2.8" height="16.8" rx="1.4" fill="var(--accent-danger)" transform="rotate(45 12 12)"/><rect x="10.6" y="3.6" width="2.8" height="16.8" rx="1.4" fill="var(--accent-danger)" transform="rotate(-45 12 12)"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.4 19.6 12 7 19.6z" fill="var(--accent-success)"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.4" width="4.2" height="15.2" fill="var(--accent-secondary)"/><rect x="13.8" y="4.4" width="4.2" height="15.2" fill="var(--accent-secondary)"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.4c5 0 8.6 4.4 9.6 6.6-1 2.2-4.6 6.6-9.6 6.6S3.4 14.2 2.4 12C3.4 9.8 7 5.4 12 5.4z" fill="var(--accent-secondary)"/><circle cx="12" cy="12" r="3.6" fill="#fff"/><circle cx="12" cy="12" r="1.8" fill="var(--ink)"/></svg>',
  bounce: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15M15 5.5 19 9l-4 3.5M20 15H5M9 11.5 5 15l4 3.5" fill="none" stroke="var(--accent-secondary)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  loop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.1-5" fill="none" stroke="var(--accent-secondary)" stroke-width="2.4" stroke-linecap="round"/><path d="M17.6 2.8 17.4 7.6 12.8 7" fill="none" stroke="var(--accent-danger)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  once: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h13M12 8l4 4-4 4" fill="none" stroke="var(--accent-secondary)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="6" width="2.6" height="12" fill="var(--accent-danger)"/></svg>',
  stepFwd: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5 15 12 5 18.5z" fill="var(--accent-success)"/><rect x="16" y="5.5" width="3" height="13" fill="var(--accent-secondary)"/></svg>',
  stepBack: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5.5 9 12l10 6.5z" fill="var(--accent-success)"/><rect x="5" y="5.5" width="3" height="13" fill="var(--accent-secondary)"/></svg>',
  reset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.1-5" fill="none" stroke="var(--accent-secondary)" stroke-width="2.4" stroke-linecap="round"/><path d="M6.4 2.8 6.6 7.6 11.2 7" fill="none" stroke="var(--accent-danger)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shape: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20 7.6v7.2L12 21.2 4 14.8V7.6z" fill="var(--accent-secondary)"/><circle cx="12" cy="2.8" r="2.2" fill="var(--accent-danger)"/><circle cx="20" cy="7.6" r="2" fill="var(--accent-primary)"/><circle cx="4" cy="7.6" r="2" fill="var(--accent-primary)"/></svg>',
};

/* ── MOVE: duplicate and transform a drawing made of equations ─────────────
   Tick the lines (and tap the fills) that make one drawing, then move it — slide
   by (Δx, Δy), rotate about a point, reflect in a line or a point, or dilate
   from a centre — as a copy, or the drawing itself. The lines are rewritten by
   translate.js (y = f(x − Δx) + Δy for a slide; the inverse map put in place of
   x and y for the rest), the fills' tap points and windows go through the same
   map, so the result is still equations, still editable, and its fill (holes and
   all) comes along without painting it again. The preview is live while the
   controls move; Play animates it from "not moved"; Apply commits it, once. */

let moveOn = false;
let dup = true;                 // a copy (true) or the drawing itself (false)
let mkind = "translate";        // translate | rotate | reflect | dilate
const mp = { dx: 0, dy: 0, angle: 0, cx: 0, cy: 0, k: 1, mirror: "x=c", c: 0 };
const pick = new Set();         // row ids
const pickFills = new Set();    // fill ids
let animT = 1, animRaf = 0;     // how far along the shown move is (1 = all the way)
const PREV = 1e6;               // preview rows' ids
const STILL = new Set(["slider", "constant", "value", "truth", "empty", "error"]);

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const nowMap = () => affineOf(mkind, mp, ease(animT));
const isNone = (m) => [m.A - 1, m.B, m.C, m.D - 1, m.E, m.F].every((v) => Math.abs(v) < 1e-12);
const moveMsg = (t) => { const m = $("#eq-movemsg"); if (m) richMath(m, t); };
const movable = (r) => (r.src.trim() || r.table) && !STILL.has((analysis.results.get(r.id) || {}).kind);

/** A line moved: a slide keeps the tidy y = f(x − Δx) + Δy form, the rest go through the map. */
function moveLine(src, t) {
  if (mkind === "translate") { const e = ease(t); return translateLine(src, mp.dx * e, mp.dy * e); }
  return moveExact(src, affineOf(mkind, mp, ease(t)));
}

function previewRows() {
  if (!moveOn || isNone(nowMap())) return [];
  return rows.filter((r) => pick.has(r.id) && movable(r)).map((r) => {
    const t = moveLine(r.src, animT);
    return { id: PREV + r.id, src: t.src, range: t.range || r.range, color: r.color, style: r.style, width: r.width, label: r.label, opacity: r.opacity, skip: t.skip };
  }).filter((p) => !p.skip);
}

function displayFills() {
  const m = nowMap();
  if (!moveOn || isNone(m) || !pickFills.size) return fills;
  const out = fills.map((f) => (pickFills.has(f.id) && !dup ? { ...f, hidden: true } : f));
  for (const f of fills) if (pickFills.has(f.id)) out.push({ id: `s${f.id}`, shadowOf: f, m });
  return out;
}
function pushFills() { setFills(displayFills()); }

function paintPickCount() {
  const n = rows.filter((r) => pick.has(r.id)).length, f = pickFills.size;
  const el = $("#eq-movecount");
  if (el) el.textContent = `${n} line${n === 1 ? "" : "s"}, ${f} fill${f === 1 ? "" : "s"}`;
  listEl?.querySelectorAll(".ca-eq-pick").forEach((cb) => { cb.checked = pick.has(+cb.closest(".ca-eq-row").dataset.id); });
}

const fmtIn = (v) => pretty(Number(Number(v).toFixed(6)));
/* the inputs show the move as it is NOW: during Play they count along */
function paintMoveInputs() {
  const e = ease(animT);
  const shown = {
    dx: mp.dx * (mkind === "translate" ? e : 1), dy: mp.dy * (mkind === "translate" ? e : 1),
    angle: mp.angle * (mkind === "rotate" ? e : 1), k: mkind === "dilate" ? 1 + (mp.k - 1) * e : mp.k,
    cx: mp.cx, cy: mp.cy, c: mp.c,
  };
  const SPAN = { dx: Math.max(20, Math.ceil(Math.abs(mp.dx) * 1.2)), dy: Math.max(20, Math.ceil(Math.abs(mp.dy) * 1.2)), angle: 360, k: Math.max(4, Math.ceil(Math.abs(mp.k) * 1.2)) };
  $("#eq-movebar")?.querySelectorAll("[data-mv]").forEach((inp) => {
    const key = inp.dataset.mv, v = shown[key];
    if (v == null) return;
    if (inp.type === "range") {
      const span = SPAN[key] || 20;
      inp.min = -span; inp.max = span;
      inp.value = v;
    } else if (document.activeElement !== inp) inp.value = fmtIn(v);
  });
  $("#eq-movebar")?.querySelectorAll("[data-mkpanel]").forEach((pn) => { pn.hidden = !pn.dataset.mkpanel.split(" ").includes(mkind); });
  // the centre is for rotating, enlarging, or reflecting in a POINT
  const cr = $("#eq-movebar .ca-eq-centrerow");
  if (cr && mkind === "reflect" && mp.mirror !== "point") cr.hidden = true;
  const mir = $("#eq-move-mirror");
  mir?.querySelectorAll("[data-mirror]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.mirror === mp.mirror);
    b.setAttribute("aria-pressed", String(b.dataset.mirror === mp.mirror));
  });
  $("#eq-movebar")?.querySelectorAll("[data-mirrorneeds]").forEach((pn) => { pn.hidden = mkind !== "reflect" || !pn.dataset.mirrorneeds.split(" ").includes(mp.mirror); });
  const play = $("#eq-move-play");
  if (play) {
    const on = !!animRaf;
    play.classList.toggle("is-active", on);
    play.setAttribute("aria-label", on ? "Pause" : "Play the move");
    play.innerHTML = on ? MOVE_ICON.pause : MOVE_ICON.play;
  }
}

function stopAnim() { cancelAnimationFrame(animRaf); animRaf = 0; }
function playMove(fromStart = false) {
  if (isNone(affineOf(mkind, mp, 1))) { moveMsg("Choose the move first: how far, what angle, which mirror or what scale."); return; }
  if (animRaf) { stopAnim(); paintMoveInputs(); return; }       // pause
  if (fromStart || animT >= 1) animT = 0;
  if (document.activeElement?.closest?.("#eq-movebar")) document.activeElement.blur();
  let last = performance.now();
  const tick = (now) => {
    animT = Math.min(1, animT + (now - last) / 1600);
    last = now;
    refresh();
    paintMoveInputs();
    animRaf = animT < 1 ? requestAnimationFrame(tick) : 0;
    if (!animRaf) paintMoveInputs();
  };
  animRaf = requestAnimationFrame(tick);
  paintMoveInputs();
}

function setParam(key, v) {
  if (key !== "mirror" && !isFinite(v)) return;
  stopAnim();
  animT = 1;
  mp[key] = v;
  refresh();
  paintMoveInputs();
}

/** A fill carried by the map: its tap points, and a window around where its old one lands. */
function moveFill(f, m) {
  const corners = [[f.win.x0, f.win.y0], [f.win.x1, f.win.y0], [f.win.x0, f.win.y1], [f.win.x1, f.win.y1]].map(([x, y]) => applyAffine(m, x, y));
  const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const ppx = f.win.w / (f.win.x1 - f.win.x0), ppy = f.win.h / (f.win.y1 - f.win.y0);
  let w = (x1 - x0) * ppx, h = (y1 - y0) * ppy;
  const k = Math.min(1, Math.sqrt(1600000 / Math.max(1, w * h)));
  w = Math.max(50, Math.round(w * k)); h = Math.max(50, Math.round(h * k));
  f.win = { x0, x1, y0, y1, w, h };
  f.seeds = (f.seeds || []).map(([x, y]) => applyAffine(m, x, y));
  f.cuts = (f.cuts || []).map(([x, y]) => applyAffine(m, x, y));
  return f;
}

const KIND_WORD = { translate: "Moved", rotate: "Rotated", reflect: "Reflected", dilate: "Enlarged" };
function applyMove() {
  const btn = $("#eq-move-apply");
  if (btn?.dataset.busy) return;                 // one Apply at a time: it commits once
  if (performance.now() - appliedAt < 900) return;   // a double click: the first one did it
  stopAnim();
  if (btn) { btn.dataset.busy = "1"; btn.disabled = true; }
  moveMsg("Working…");
  // let "Working…" reach the screen before the work starts
  requestAnimationFrame(() => setTimeout(() => {
    try { commitMove(); }
    catch (err) {
      console.error("Move: Apply failed", err);
      moveMsg(`That move could not be applied (${err && err.message ? err.message : err}). Nothing was changed.`);
    } finally {
      if (btn) { delete btn.dataset.busy; btn.disabled = false; }
    }
  }, 0));
}

let appliedAt = 0;
function commitMove() {
  const m = affineOf(mkind, mp, 1);
  const picked = rows.filter((r) => pick.has(r.id) && movable(r));
  if (!picked.length && !pickFills.size) { moveMsg("Tick the lines of the drawing first (and tap its fills on the graph)."); return; }
  if (isNone(m)) { moveMsg("Choose the move first: how far, what angle, which mirror or what scale."); return; }
  if (mkind === "dilate" && Math.abs(mp.k) < 1e-9) { moveMsg("A scale of 0 squashes the drawing to a point: choose another scale."); return; }
  // work everything out first; nothing changes until all of it is ready
  const before = snap();
  const left = [];
  if (dup) {
    const copies = [];
    for (const r of picked) {
      const t = moveLine(r.src, 1);
      if (t.skip) { left.push(r); continue; }
      const range = t.range || r.range;
      copies.push(newRow(t.src, { color: r.color, style: r.style, width: r.width, label: r.label, ...(range ? { range: { ...range } } : {}), ...(r.opacity != null ? { opacity: r.opacity } : {}) }));
    }
    const made = [...pickFills].map((id) => fills.find((f) => f.id === id)).filter(Boolean)
      .map((f) => moveFill({ ...JSON.parse(JSON.stringify(f)), id: ++fid }, m));
    if (!copies.length && !made.length) { moveMsg("Nothing in the selection can be moved this way."); return; }
    pushUndo(before);
    const at = picked.length ? Math.max(...picked.map((r) => rows.indexOf(r))) + 1 : rows.length - 1;
    rows.splice(at, 0, ...copies);
    fills.push(...made);
    // only the new lines are built: the rest of the list is left alone
    const after = rows[at - 1] ? liOf(rows[at - 1]) : null;
    let ref = after;
    for (const c of copies) {
      const li = rowEl(c);
      if (ref) ref.after(li); else listEl.prepend(li);
      ref = li;
    }
    // the copy is now the chosen drawing: Apply again moves another step along
    pick.clear(); copies.forEach((c) => pick.add(c.id));
    pickFills.clear(); made.forEach((f) => pickFills.add(f.id));
  } else {
    const moved = picked.map((r) => [r, moveLine(r.src, 1)]);
    pushUndo(before);
    for (const [r, t] of moved) {
      if (t.skip) { left.push(r); continue; }
      const wasTable = !!r.table;
      r.src = t.src;
      if (t.range) r.range = { ...t.range };
      delete r.table;
      if (wasTable) liOf(r)?.replaceWith(rowEl(r)); else showSrc(r);
    }
    for (const f of fills) if (pickFills.has(f.id)) moveFill(f, m);
  }
  if (!rows.length || rows[rows.length - 1].src.trim() || rows[rows.length - 1].table) {
    const blank = newRow();
    rows.push(blank);
    listEl.appendChild(rowEl(blank));
  }
  appliedAt = performance.now();
  const what = `${dup ? "Copied and " + KIND_WORD[mkind].toLowerCase() : KIND_WORD[mkind]}.`;
  if (mkind === "translate") { mp.dx = mp.dy = 0; }
  animT = 1;
  refresh();
  save();
  fillButtons();
  paintMoveInputs();
  paintPickCount();
  moveMsg(left.length ? `${what} ${left.length} polar line${left.length > 1 ? "s" : ""} (starting $r =$) cannot be moved this way and stayed put.` : `${what} Undo puts it back.`);
}

function onMoveTap(e) {
  const m = clientToMath(e.clientX, e.clientY);
  if (!m) return;
  // "Pick the centre / mirror on the graph" is waiting for this tap
  if (pickingPoint) {
    const r6p = (v) => Number(v.toFixed(2));
    if (pickingPoint === "c") setParam("c", r6p(mp.mirror === "y=c" ? m.y : m.x));
    else { mp.cx = r6p(m.x); setParam("cy", r6p(m.y)); }
    pickingPoint = null;
    moveMsg(`Centre set to $(${fmtIn(mp.cx)}, ${fmtIn(mp.cy)})$.`);
    return;
  }
  const f = fillAt(m.x, m.y);
  if (!f) { moveMsg("No fill there. Tap a painted area to take it along, or tick lines in the list."); return; }
  if (pickFills.has(f.id)) pickFills.delete(f.id); else pickFills.add(f.id);
  paintPickCount();
  refresh();
  moveMsg(pickFills.has(f.id) ? "That fill comes along." : "That fill stays behind.");
}
let pickingPoint = null;

function setMoveOn(on) {
  if (on && fillOn) setFillOn(false);
  moveOn = on;
  stopAnim();
  animT = 1;
  if (!on) { mp.dx = mp.dy = 0; pickingPoint = null; }
  const bar = $("#eq-movebar"), btn = $("#eq-move");
  if (bar) bar.hidden = !on;
  btn?.classList.toggle("is-active", on);
  btn?.setAttribute("aria-pressed", on ? "true" : "false");
  listEl?.classList.toggle("is-picking", on);
  setClickHook(on ? onMoveTap : null);
  if (on) {
    dock.classList.remove("is-folded");
    moveMsg("Tick the lines of the drawing, tap its fills on the graph, then choose the move.");
  }
  paintMoveInputs();
  paintPickCount();
  refresh();
}

const MOVE_ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.4 19.6 12 7 19.6z" fill="var(--accent-success)"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.4" width="4.2" height="15.2" fill="var(--accent-secondary)"/><rect x="13.8" y="4.4" width="4.2" height="15.2" fill="var(--accent-secondary)"/></svg>',
};

function initMove() {
  $("#eq-move")?.addEventListener("click", () => setMoveOn(!moveOn));
  const bar = $("#eq-movebar");
  bar?.querySelector(".ca-eq-movemodes")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mm]");
    if (!b) return;
    dup = b.dataset.mm === "copy";
    b.parentElement.querySelectorAll("[data-mm]").forEach((x) => x.classList.toggle("is-active", x === b));
    refresh();
  });
  bar?.querySelector(".ca-eq-movekinds")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mk]");
    if (!b) return;
    stopAnim();
    mkind = b.dataset.mk;
    animT = 1;
    b.parentElement.querySelectorAll("[data-mk]").forEach((x) => x.classList.toggle("is-active", x === b));
    refresh();
    paintMoveInputs();
  });
  bar?.querySelectorAll('input[type="range"]').forEach((inp) => dialFor(inp));
  bar?.addEventListener("input", (e) => {
    const inp = e.target.closest("[data-mv]");
    if (!inp) return;
    const v = parseFloat(plain(inp.value));
    if (isFinite(v)) setParam(inp.dataset.mv, v);
  });
  bar?.addEventListener("change", (e) => { if (e.target.closest("[data-mv]")) paintMoveInputs(); });
  $("#eq-move-mirror")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mirror]");
    if (b) setParam("mirror", b.dataset.mirror);
  });
  bar?.querySelectorAll("[data-pickpt]").forEach((b) => b.addEventListener("click", () => {
    pickingPoint = b.dataset.pickpt;
    moveMsg(pickingPoint === "c" ? "Tap the graph where the mirror line goes." : "Tap the graph at the centre.");
  }));
  $("#eq-move-reset")?.addEventListener("click", () => {
    stopAnim();
    Object.assign(mp, { dx: 0, dy: 0, angle: 0, k: 1 });
    animT = 1;
    refresh(); paintMoveInputs(); moveMsg("Back to no move.");
  });
  $("#eq-move-play")?.addEventListener("click", () => playMove(false));
  $("#eq-move-replay")?.addEventListener("click", () => { stopAnim(); playMove(true); });
  $("#eq-move-apply")?.addEventListener("click", applyMove);
  $("#eq-move-undo")?.addEventListener("click", fillUndoStep);
  $("#eq-move-redo")?.addEventListener("click", fillRedoStep);
  $("#eq-move-all")?.addEventListener("click", () => {
    rows.forEach((r) => { if (movable(r)) pick.add(r.id); });
    fills.forEach((f) => pickFills.add(f.id));
    paintPickCount();
    refresh();
  });
  $("#eq-move-none")?.addEventListener("click", () => { pick.clear(); pickFills.clear(); paintPickCount(); refresh(); });
  listEl.addEventListener("change", (e) => {
    const cb = e.target.closest(".ca-eq-pick");
    if (!cb) return;
    const id = +cb.closest(".ca-eq-row").dataset.id;
    if (cb.checked) pick.add(id); else pick.delete(id);
    paintPickCount();
    refresh();
  });
  paintMoveInputs();
}

function rowEl(r) {
  const li = document.createElement("div");
  li.className = "ca-eq-row";
  li.dataset.id = r.id;
  li.innerHTML = `
    <button type="button" class="ca-eq-dot" title="Colour and style" aria-label="Colour and style"><span></span></button>
    <input type="checkbox" class="ca-eq-pick" aria-label="Move this line with the drawing" ${pick.has(r.id) ? "checked" : ""} />
    <div class="ca-eq-main">
      <div class="ca-eq-field"><div class="ca-eq-box"></div></div>
      <div class="ca-eq-sub"></div>
    </div>
    <button type="button" class="ca-eq-del" title="Delete this line" aria-label="Delete this line">${ICON.close}</button>
    <div class="ca-eq-style" hidden></div>`;
  if (r.table) {
    li.classList.add("ca-eq-row--table");
    $(".ca-eq-field", li).innerHTML = tableHtml(r);
  } else {
    const f = createBoxMath({
      host: $(".ca-eq-box", li),
      relations: true,                                   // < > ≤ ≥ | for regions
      placeholder: rows[0] === r ? "Type an equation, e.g. $y = x^2$" : "",
      onChange: (text) => onRowText(r, text),
    });
    f.input.classList.add("ca-eq-input");
    if (keypadEl && !keypadEl.hidden) f.input.inputMode = "none";   // the keypad is the keyboard
    f.set(r.src);
    // a line saved before reads back in the field's own spelling (x^2 → x^(2), <= → ≤)
    if (r.src.trim()) r.src = f.value;
    fields.set(r.id, f);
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
  fields.clear();
  for (const r of rows) listEl.appendChild(rowEl(r));
}

/** What was typed into a line's field. */
function onRowText(r, text) {
  r.src = text;
  // always keep one empty line at the bottom to type into
  if (rows[rows.length - 1] === r && r.src.trim()) insertAfter(r);
  refreshSoon();
  save();
}

/** Show a line's src in its field (after a slider, the keypad or a load changed it). */
const showSrc = (r) => fields.get(r.id)?.set(r.src);

const rowOf = (el) => rows.find((r) => r.id === +el.closest(".ca-eq-row")?.dataset.id);
const liOf = (r) => listEl.querySelector(`.ca-eq-row[data-id="${r.id}"]`);

/* ── analysis → the sub-line and the plot ───────────────────────────────── */

let refreshTimer = 0;
function refreshSoon() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, 90);
}

function refresh() {
  const prev = previewRows();
  analysis = analyze(prev.length ? [...rows, ...prev] : rows, { deg });
  const moving = prev.length && !dup;          // the originals are hidden, but still wall their fills
  const drawn = (res) => res.kind === "curve" || res.kind === "region" || res.kind === "points";
  const plot = [];
  for (const r of rows) {
    const res = analysis.results.get(r.id) || { kind: "empty" };
    paintSub(r, res);
    if (drawn(res)) {
      plot.push({ id: r.id, color: r.color, style: r.style, width: r.width, hidden: r.hidden,
        label: r.label, result: res, selected: r.id === selectedId,
        opacity: r.opacity ?? REGION_OPACITY, ghost: !!(moving && pick.has(r.id)) });
    }
  }
  for (const p of prev) {
    const res = analysis.results.get(p.id);
    if (res && drawn(res)) plot.push({ id: p.id, color: p.color, style: p.style, width: p.width, hidden: false,
      label: p.label, result: res, selected: false, opacity: p.opacity ?? REGION_OPACITY, preview: true });
  }
  // the lines as they are: while this is unchanged the fills need no new flood
  const key = `${deg ? "d" : "r"}|` + rows.map((r) => `${r.id}:${r.hidden ? 1 : 0}:${r.src}`).join("\n");
  setItems(plot, key);
  pushFills();
  // tell the rest of the studio (Export) that what the graph draws may have changed
  window.dispatchEvent(new Event("ca-graph-changed"));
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
  if (res.kind !== "curve" || !res.param) delete sub.dataset.range;

  if (res.kind === "error") {
    const chips = (res.missing || []).map((v) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ca-eq-chip";
      b.dataset.add = v;
      b.append("add slider: ", mathSpan(v));
      return b;
    });
    // a half-typed line is normal: say nothing until they leave the line
    sub.replaceChildren(...chips);
    if (!chips.length && !typing) {
      const err = document.createElement("span");
      err.className = "ca-eq-err";
      err.textContent = res.error;
      sub.append(err);
    }
    return;
  }
  if (res.kind === "value" || res.kind === "constant" || res.kind === "truth") {
    const val = document.createElement("span");
    val.className = "ca-eq-val";
    const shown = res.kind === "truth" ? (res.value ? "true" : "false") : fmtNum(res.value);
    if (/^[-−]?[\d.]+$/.test(shown)) val.append(mathSpan(`= ${plain(shown)}`));
    else val.textContent = res.kind === "truth" ? shown : `= ${shown}`;
    sub.replaceChildren(val);
    return;
  }
  if (res.kind === "curve" && res.param) {
    // parametric / polar: the range of t or θ
    const name = res.param;
    if (sub.dataset.range === name) return;
    sub.dataset.range = name;
    const line = document.createElement("div");
    line.className = "ca-eq-range";
    const end = (key, fallback, label) => {
      const host = document.createElement("span");
      mountField(host, { value: r.range?.[key] ?? fallback, label, onCommit: (t) => {
        r.range = { ...(r.range || {}), [key]: t };
        refresh();
        save();
      } });
      return host;
    };
    line.append(end("min", "0", `${name} from`), mathSpan(`≤ ${name} ≤`), end("max", "2pi", `${name} to`));
    sub.replaceChildren(line);
    return;
  }
  sub.replaceChildren();
}

function paintSlider(r, sub, value) {
  const s = r.slider || (r.slider = { min: -10, max: 10 });
  delete sub.dataset.range;
  if (value < s.min) s.min = Math.floor(value);
  if (value > s.max) s.max = Math.ceil(value);
  const step = sliderStep(s);
  if (sub.dataset.slider !== "1") {
    sub.dataset.slider = "1";
    sub.innerHTML = `<div class="ca-eq-dialrow">
      <input type="range" class="ca-eq-range-input" min="${s.min}" max="${s.max}" step="${step}" value="${value}" aria-label="Value" />
      <div><div class="ca-eq-slider">
        <span data-sl="min"></span>
        <span class="ca-eq-to">to</span>
        <span data-sl="max"></span>
        <span class="ca-eq-step" data-sl="step" data-tip="Step: how far one move of the slider goes (empty = automatic)"></span>
      </div>
      <div class="ca-eq-slplay">
        <button type="button" class="ca-eq-play" title="Play" aria-label="Play">${ICON.play}</button>
        <button type="button" class="ca-eq-slbtn" data-slact="mode" aria-label="Play mode"></button>
        <button type="button" class="ca-eq-slbtn ca-eq-slspeed" data-slact="speed" aria-label="Speed"></button>
        <button type="button" class="ca-eq-slbtn" data-slact="stepback" aria-label="One step back" data-tip="One step back">${ICON.stepBack}</button>
        <button type="button" class="ca-eq-slbtn" data-slact="stepfwd" aria-label="One step on" data-tip="One step on">${ICON.stepFwd}</button>
        <button type="button" class="ca-eq-slbtn" data-slact="reset" aria-label="Back to the start value" data-tip="Back to where Play started">${ICON.reset}</button>
      </div></div></div>`;
    dialFor($(".ca-eq-range-input", sub), { label: `Value of ${(r.src.split("=")[0] || "").trim()}`, tone: DIAL_TONES[rows.filter((q) => q.slider).indexOf(r) % DIAL_TONES.length] });
    sub.limits = {};
    for (const [key, label] of [["min", "Lowest"], ["max", "Highest"], ["step", "Step"]])
      sub.limits[key] = mountField($(`[data-sl="${key}"]`, sub), {
        label, placeholder: key === "step" ? "step" : "",
        onCommit: (t) => setLimit(r, key, constant(t)),
      });
  }
  const range = $(".ca-eq-range-input", sub);
  range.min = s.min; range.max = s.max; range.step = step;
  range.value = value;
  sub.limits.min.show(Number(s.min.toFixed(4)));
  sub.limits.max.show(Number(s.max.toFixed(4)));
  sub.limits.step.show(s.step > 0 ? s.step : "");
  // playback mode and speed, shown on their keys
  const MODE = { bounce: ["Back and forth", ICON.bounce], loop: ["Round and round: back to the start each time", ICON.loop], once: ["Once, then stop", ICON.once] };
  const mode = s.mode || "bounce", speed = s.speed || 1;
  const mk = $('[data-slact="mode"]', sub), sk = $('[data-slact="speed"]', sub);
  if (mk && mk.dataset.mode !== mode) { mk.dataset.mode = mode; mk.innerHTML = MODE[mode][1]; mk.setAttribute("data-tip", `Play: ${MODE[mode][0]}`); mk.setAttribute("aria-label", `Play mode: ${MODE[mode][0]}`); }
  if (sk && sk.dataset.speed !== String(speed)) { sk.dataset.speed = String(speed); sk.textContent = `${speed === 0.5 ? "½" : speed}×`; sk.setAttribute("data-tip", "Speed"); }
  // only when it changes: rebuilding the icon every frame swallows the click
  const btn = $(".ca-eq-play", sub);
  const playing = anim.has(r.id) ? "1" : "0";
  if (btn.dataset.playing !== playing) {
    btn.dataset.playing = playing;
    btn.innerHTML = playing === "1" ? ICON.pause : ICON.play;
    btn.title = playing === "1" ? "Pause" : "Play"; btn.setAttribute("aria-label", btn.title);
  }
}

/** An end of a slider, or its step, typed in. */
function setLimit(r, key, v) {
  if (key === "step") {
    if (isFinite(v) && v > 0) r.slider.step = v; else delete r.slider.step;
  } else if (isFinite(v)) r.slider[key] = v;
  if (r.slider.min >= r.slider.max) r.slider.max = r.slider.min + 1;
  refresh();
  save();
}

const DIAL_TONES = ["--accent-secondary", "--accent-primary", "--accent-success", "--accent-pink", "--accent-purple"];
/** The slider's step: the one typed, else a tidy twentieth of its range. */
const sliderStep = (s) => (s.step > 0 ? s.step : niceStep(Math.abs(s.max - s.min) || 1) / 20);
/** Snap a value onto the slider's steps (counted from its lowest value). */
const onStep = (s, v) => {
  const st = sliderStep(s);
  return Math.min(s.max, Math.max(s.min, s.min + Math.round((v - s.min) / st) * st));
};

/** Write a slider's value back into its line, e.g. "a = 2.5". */
function setSliderValue(r, v) {
  const places = (x) => (String(Number(x.toPrecision(8))).split(".")[1] || "").length;
  const d = Math.min(8, Math.max(places(sliderStep(r.slider)), places(r.slider.min)));
  const name = (r.src.split("=")[0] || "").trim();
  r.src = `${name} = ${Number(v.toFixed(d))}`;
  showSrc(r);
  refresh();
}

/* ── slider play ─────────────────────────────────────────────────────────── */

/* Play a slider. Modes: bounce (back and forth), loop (back to the start each time), once
   (to the top, then stop). Speed ×½ … ×4. Several sliders can play at once; the value it
   started from is kept, so Reset puts it back. One playing slider is not an undo step. */
const startValue = new Map();   // row id → value when Play was pressed
function play(r) {
  if (anim.has(r.id)) { stop(r.id); refresh(); save(); return; }
  const s0 = r.slider || {};
  const res0 = analysis.results.get(r.id);
  if (res0 && res0.kind === "slider") {
    startValue.set(r.id, res0.value);
    // once / loop from the top start again from the bottom
    if ((s0.mode === "once" || s0.mode === "loop") && res0.value >= s0.max) setSliderValue(r, s0.min);
  }
  const a = { dir: 1, last: performance.now(), raf: 0 };
  anim.set(r.id, a);
  const tick = (now) => {
    const res = analysis.results.get(r.id);
    if (!res || res.kind !== "slider") { stop(r.id); return; }
    const s = r.slider;
    const span = s.max - s.min;
    let v = res.value + a.dir * span * ((now - a.last) / 4000) * (s.speed || 1);
    a.last = now;
    const mode = s.mode || "bounce";
    if (v >= s.max) {
      if (mode === "once") { setSliderValue(r, s.max); stop(r.id); refresh(); save(); return; }
      if (mode === "loop") v = s.min;
      else { v = s.max; a.dir = -1; }
    }
    if (v <= s.min && a.dir < 0) { v = s.min; a.dir = 1; }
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
    ${isRegion ? `<div class="ca-dials" title="How solid the shaded region is">
      <input type="range" class="ca-eq-op" min="0" max="100" step="5" value="${op}" aria-label="Fill opacity" />
    </div>` : ""}
    ${canShape ? `<button type="button" class="ca-soft-btn ca-soft-btn--sm ca-eq-mkshape" data-act="shape" title="Copy this curve onto the grid as a shape you can paint">${ICON.shape}Make a shape</button>` : ""}`;
  if (isRegion) dialFor($(".ca-eq-op", strip), { caption: "Fill", format: (v) => `${Math.round(v)}%` });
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
    showSrc(kpRow);
    if (rows[rows.length - 1] === kpRow && kpRow.src.trim()) insertAfter(kpRow);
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
  const f = fields.get(r.id);
  if (!f) { li.querySelector(".ca-tbl-in")?.focus(); return; }   // a table: its first cell
  f.focus(atEnd);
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
  fields.delete(r.id);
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
      r.table[i][j] = plain(e.target.value);
      /* the last pair started: a blank one appears under it */
      if (i === r.table.length - 1 && (r.table[i][0] || r.table[i][1])) {
        r.table.push(["", ""]);
        const tr = document.createElement("tr");
        tr.innerHTML = [0, 1].map((k) => `<td><input class="ca-tbl-in ca-num" type="text" inputmode="text" autocomplete="off" spellcheck="false" data-i="${i + 1}" data-j="${k}" value="" aria-label="${k ? "y" : "x"}, row ${i + 2}" /></td>`).join("");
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
    if (e.target.classList.contains("ca-eq-op")) {
      const v = +e.target.value;
      r.opacity = v / 100;
      refresh();
      save();
    } else if (e.target.classList.contains("ca-eq-range-input")) {
      setSliderValue(r, parseFloat(e.target.value));
      save();
    }
  });

  listEl.addEventListener("focusin", (e) => {
    const r = rowOf(e.target);
    if (!r) return;
    if (e.target.classList.contains("ca-eq-input")) {
      if (kp && !keypadEl.hidden) { loadIntoKeypad(r); return; }
    }
    select(r);
  });
  listEl.addEventListener("focusout", (e) => {
    const r = rowOf(e.target);
    if (!r || !e.target.classList.contains("ca-eq-input")) return;
    setTimeout(() => {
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
    if (t.closest(".ca-eq-dot")) { select(r); openStyle(r); return; }
    if (t.closest(".ca-eq-del")) { deleteRow(r); return; }
    if (t.closest(".ca-eq-play")) { play(r); return; }
    const sa = t.closest("[data-slact]");
    if (sa && r.slider) {
      const s = r.slider, res = analysis.results.get(r.id), act = sa.dataset.slact;
      if (act === "mode") s.mode = { bounce: "loop", loop: "once", once: "bounce" }[s.mode || "bounce"];
      else if (act === "speed") s.speed = { 0.5: 1, 1: 2, 2: 4, 4: 0.5 }[s.speed || 1];
      else if (res && res.kind === "slider" && (act === "stepfwd" || act === "stepback")) {
        stop(r.id);
        setSliderValue(r, onStep(s, Math.min(s.max, Math.max(s.min, res.value + (act === "stepfwd" ? 1 : -1) * sliderStep(s)))));
      } else if (act === "reset") {
        stop(r.id);
        setSliderValue(r, startValue.has(r.id) ? startValue.get(r.id) : s.min);
      }
      refresh();
      save();
      return;
    }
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

  setMath(dock);
  keepMinus(dock);
  initGraph();
  initTrace($("#ca-stage"));
  $("#eq-3d")?.addEventListener("keydown", (e) => e.stopPropagation());
  $("#eq-3d")?.addEventListener("click", async ({ currentTarget: button }) => {
    if (button.getAttribute("aria-busy") === "true") return;
    button.setAttribute("aria-busy", "true");
    button.textContent = "Loading…";
    const start = performance.now();
    try {
      stopAll();
      stopAnim();
      refresh();
      save();
      const { openSpace } = await import("./space/editor.js");
      await openSpace(start, new URLSearchParams(location.search).get("model"));
    } catch (error) {
      console.error("3D graph", error);
      alert("The 3D editor could not load. Your 2D graph is still here. Try again when connected.");
    } finally { button.removeAttribute("aria-busy"); button.textContent = "3D"; }
  });

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && Array.isArray(saved.fills)) fills = saved.fills.filter(okFill).map((f) => ({ ...cleanFill(f), id: ++fid }));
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
    if (fills.length) { remember(); fills = []; chosen = null; pushFills(); fillButtons(); }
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
  expandable(dock, "ca-dockwide-graph");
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
    fields.forEach((f) => { f.input.inputMode = on ? "none" : "text"; });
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
  initFills();
  initMove();
  preloadMath();
}

function escape(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
