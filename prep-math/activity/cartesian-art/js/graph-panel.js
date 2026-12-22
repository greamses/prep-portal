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

import { analyze, fmtNum } from "./graph-model.js";
import { setItems, initGraph, initTrace, shapePoints, setFills, fillWindow, probeArea, fillAt } from "./graph.js";
import { setClickHook } from "./zoom.js";
import { clientToMath } from "./grid.js";
import { translateLine } from "./translate.js";
import { addShape, setCursor, showAll } from "./state.js";
import { niceStep } from "./scale.js";
import { preloadMath } from "/utils/components/sticky-math.js";
import { createBoxMath } from "/utils/components/box-math-input.js";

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
function fillChanged() { pushFills(); save(); fillButtons(); }
/* one undo history for the fills and the Move bar: a step is the fills AND the lines */
const snap = () => JSON.stringify({ fills, chosen: chosen && chosen.id, rows: getGraphRows() });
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
  const op = $("#eq-fillop"), out = $("#eq-fillop-out");
  let opStart = null;
  op?.addEventListener("pointerdown", () => { opStart = chosen ? JSON.stringify({ fills, chosen: chosen.id }) : null; });
  op?.addEventListener("input", () => {
    fillOpacity = +op.value / 100;
    op.style.setProperty("--p", `${op.value}%`);
    if (out) out.textContent = `${op.value}%`;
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

/* ── MOVE: duplicate and translate a drawing made of equations ─────────────
   Tick the lines (and tap the fills) that make one drawing, then move it by
   (Δx, Δy) — as a copy, or the drawing itself. The lines are rewritten by
   translate.js (y = f(x − Δx) + Δy …), the fills' tap points and windows move
   with them, so the result is still equations, still editable, and its fill
   (holes and all) comes along without painting it again. The preview is live
   while the sliders move; Play animates it from (0, 0); Apply commits it, once. */

let moveOn = false;
let dup = true;                 // a copy (true) or the drawing itself (false)
const pick = new Set();         // row ids
const pickFills = new Set();    // fill ids
let tx = 0, ty = 0;             // the displacement asked for
let cx = 0, cy = 0;             // the displacement shown now (the animation runs cx → tx)
let animT = 1, animRaf = 0;
const PREV = 1e6;               // preview rows' ids
const STILL = new Set(["slider", "constant", "value", "truth", "empty", "error"]);

const moveMsg = (t) => { const m = $("#eq-movemsg"); if (m) m.textContent = t; };
const movable = (r) => (r.src.trim() || r.table) && !STILL.has((analysis.results.get(r.id) || {}).kind);

function previewRows() {
  if (!moveOn || (!cx && !cy)) return [];
  return rows.filter((r) => pick.has(r.id) && movable(r)).map((r) => {
    const t = translateLine(r.src, cx, cy);
    return { id: PREV + r.id, src: t.src, color: r.color, style: r.style, width: r.width, label: r.label, opacity: r.opacity, skip: t.skip };
  }).filter((p) => !p.skip);
}

function displayFills() {
  if (!moveOn || (!cx && !cy) || !pickFills.size) return fills;
  const out = fills.map((f) => (pickFills.has(f.id) && !dup ? { ...f, hidden: true } : f));
  for (const f of fills) if (pickFills.has(f.id)) out.push({ id: `s${f.id}`, shadowOf: f, dx: cx, dy: cy });
  return out;
}
function pushFills() { setFills(displayFills()); }

function paintPickCount() {
  const n = rows.filter((r) => pick.has(r.id)).length, f = pickFills.size;
  const el = $("#eq-movecount");
  if (el) el.textContent = `${n} line${n === 1 ? "" : "s"}, ${f} fill${f === 1 ? "" : "s"}`;
  listEl?.querySelectorAll(".ca-eq-pick").forEach((cb) => { cb.checked = pick.has(+cb.closest(".ca-eq-row").dataset.id); });
}

const fmtIn = (v) => String(Number(Number(v).toFixed(6)));
function paintMoveInputs() {
  const span = Math.max(20, Math.ceil(Math.max(Math.abs(tx), Math.abs(ty)) * 1.2));
  for (const [axis, v] of [["x", cx], ["y", cy]]) {
    const r = $(`#eq-move-${axis}r`), n = $(`#eq-move-${axis}n`);
    if (r) { r.min = -span; r.max = span; if (document.activeElement !== r) r.value = v; r.style.setProperty("--p", `${((v + span) / (2 * span)) * 100}%`); }
    if (n && document.activeElement !== n) n.value = fmtIn(v);
  }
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
  if (!tx && !ty) { moveMsg("Choose how far to move it first: the Δx and Δy sliders."); return; }
  if (animRaf) { stopAnim(); paintMoveInputs(); return; }       // pause
  if (fromStart || animT >= 1) animT = 0;
  // the readouts count along with the move, so a box being typed in lets go first
  if (document.activeElement?.closest?.(".ca-eq-axis")) document.activeElement.blur();
  let last = performance.now();
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const tick = (now) => {
    animT = Math.min(1, animT + (now - last) / 1600);
    last = now;
    const e = ease(animT);
    cx = tx * e; cy = ty * e;
    refresh();
    paintMoveInputs();
    if (animT < 1) animRaf = requestAnimationFrame(tick);
    else { animRaf = 0; cx = tx; cy = ty; refresh(); paintMoveInputs(); }
  };
  animRaf = requestAnimationFrame(tick);
  paintMoveInputs();
}

function setOffset(axis, v) {
  if (!isFinite(v)) return;
  stopAnim();
  animT = 1;
  if (axis === "x") { tx = cx = v; } else { ty = cy = v; }
  refresh();
  paintMoveInputs();
}

function shiftFill(f, dx, dy) {
  f.win = { ...f.win, x0: f.win.x0 + dx, x1: f.win.x1 + dx, y0: f.win.y0 + dy, y1: f.win.y1 + dy };
  f.seeds = (f.seeds || []).map(([x, y]) => [x + dx, y + dy]);
  f.cuts = (f.cuts || []).map(([x, y]) => [x + dx, y + dy]);
  return f;
}

function applyMove() {
  stopAnim();
  const picked = rows.filter((r) => pick.has(r.id) && movable(r));
  if (!picked.length && !pickFills.size) { moveMsg("Tick the lines of the drawing first (and tap its fills on the graph)."); return; }
  if (!tx && !ty) { moveMsg("Choose how far to move it first: the Δx and Δy sliders."); return; }
  remember();
  const polar = [];
  if (dup) {
    const copies = [];
    for (const r of picked) {
      const t = translateLine(r.src, tx, ty);
      if (t.skip) { polar.push(r); continue; }
      copies.push(newRow(t.src, { color: r.color, style: r.style, width: r.width, label: r.label, ...(r.opacity != null ? { opacity: r.opacity } : {}) }));
    }
    const at = picked.length ? Math.max(...picked.map((r) => rows.indexOf(r))) + 1 : rows.length - 1;
    rows.splice(at, 0, ...copies);
    const made = [...pickFills].map((id) => fills.find((f) => f.id === id)).filter(Boolean)
      .map((f) => shiftFill({ ...JSON.parse(JSON.stringify(f)), id: ++fid }, tx, ty));
    fills.push(...made);
    // the copy is now the chosen drawing: Apply again moves another step along
    pick.clear(); copies.forEach((c) => pick.add(c.id));
    pickFills.clear(); made.forEach((f) => pickFills.add(f.id));
  } else {
    for (const r of picked) {
      const t = translateLine(r.src, tx, ty);
      if (t.skip) { polar.push(r); continue; }
      r.src = t.src;
      delete r.table;
    }
    for (const f of fills) if (pickFills.has(f.id)) shiftFill(f, tx, ty);
  }
  if (!rows.length || rows[rows.length - 1].src.trim() || rows[rows.length - 1].table) rows.push(newRow());
  const what = `${dup ? "Copied and moved" : "Moved"} by (${fmtIn(tx)}, ${fmtIn(ty)}).`;
  tx = ty = cx = cy = 0; animT = 1;
  renderList();
  refresh();
  save();
  fillButtons();
  paintMoveInputs();
  paintPickCount();
  moveMsg(polar.length ? `${what} ${polar.length} polar line${polar.length > 1 ? "s" : ""} (r = …) cannot be moved this way and stayed put.` : `${what} Undo puts it back.`);
}

function onMoveTap(e) {
  const m = clientToMath(e.clientX, e.clientY);
  if (!m) return;
  const f = fillAt(m.x, m.y);
  if (!f) { moveMsg("No fill there. Tap a painted area to take it along, or tick lines in the list."); return; }
  if (pickFills.has(f.id)) pickFills.delete(f.id); else pickFills.add(f.id);
  paintPickCount();
  refresh();
  moveMsg(pickFills.has(f.id) ? "That fill comes along." : "That fill stays behind.");
}

function setMoveOn(on) {
  if (on && fillOn) setFillOn(false);
  moveOn = on;
  stopAnim();
  if (!on) { cx = cy = 0; tx = ty = 0; animT = 1; }
  const bar = $("#eq-movebar"), btn = $("#eq-move");
  if (bar) bar.hidden = !on;
  btn?.classList.toggle("is-active", on);
  btn?.setAttribute("aria-pressed", on ? "true" : "false");
  listEl?.classList.toggle("is-picking", on);
  setClickHook(on ? onMoveTap : null);
  if (on) {
    dock.classList.remove("is-folded");
    moveMsg("Tick the lines of the drawing, tap its fills on the graph, then choose Δx and Δy.");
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
  $("#eq-movebar .ca-eq-movemodes")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mm]");
    if (!b) return;
    dup = b.dataset.mm === "copy";
    b.parentElement.querySelectorAll("[data-mm]").forEach((x) => x.classList.toggle("is-active", x === b));
    refresh();
  });
  for (const axis of ["x", "y"]) {
    $(`#eq-move-${axis}r`)?.addEventListener("input", (e) => setOffset(axis, parseFloat(e.target.value)));
    const n = $(`#eq-move-${axis}n`);
    n?.addEventListener("input", () => { const v = parseFloat(n.value); if (isFinite(v)) setOffset(axis, v); });
    n?.addEventListener("change", () => paintMoveInputs());
  }
  $("#eq-move-reset")?.addEventListener("click", () => { stopAnim(); tx = ty = cx = cy = 0; animT = 1; refresh(); paintMoveInputs(); moveMsg("Back to (0, 0)."); });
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
      placeholder: rows[0] === r ? "Type an equation, e.g. y = x²" : "",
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
  setItems(plot);
  pushFills();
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
  showSrc(r);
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
    if (e.target.classList.contains("ca-eq-op")) {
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
