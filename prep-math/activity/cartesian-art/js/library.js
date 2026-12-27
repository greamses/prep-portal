/* ============================================================================
   Cartesian Art — puzzle library + admin authoring
   ----------------------------------------------------------------------------
   • Picker (everyone): browse saved puzzles and play one.
   • Authoring (admin only): turn the shape currently on the grid into a saved
     puzzle, or load an existing one back onto the grid to edit + re-save.
   Admin-only controls are revealed by the auth listener; writes are still
   enforced server-side by firestore.rules.
   ========================================================================== */

import { UI } from "/utils/components/ui-icons.js";
import { state, enterPuzzle, loadShape, setShapes, allPoints } from "./state.js";
import {
  listPuzzles,
  savePuzzle,
  deletePuzzle,
  isAdminUser,
} from "./puzzles.js";
import { parseWorksheet } from "./parse.js";
import { buildThumb, normalizeShapes } from "./thumb.js";
import { BUILTIN_PUZZLES } from "./builtin-puzzles.js";
import { presetGallery, LEVELS, PLAY } from "./preset-gallery.js";
import { isRemoved, canRestore, loadRemoved, removePreset, restorePresets } from "./removed.js";
import { auth } from "/firebase-init.js";
import { onAuthStateChanged } from "firebase/auth";

const $ = (s) => document.querySelector(s);
let editId = null;
let admin = false;

/* ── PrepBot picker mode ───────────────────────────────────────────────────
   prepbot.js wants the SAME gallery (all builtins + saved puzzles, real
   thumbnails) but as a single-purpose picker: pressing a picture
   hands it over instead of playing it, with no snowman, and picking one hands the
   normalised shapes back instead of entering puzzle-mode. */
let prepbotPick = null; // (doc) => void, or null when picking normally

/** Open the gallery for PrepBot: picking a picture calls `onPick(doc)` and closes it. */
export function openPickerForPrepbot(onPick) {
  prepbotPick = onPick;
  openPicker();
}

function gridWindow() {
  const g = state.grid;
  return { xMin: g.xMin, xMax: g.xMax, yMin: g.yMin, yMax: g.yMax };
}

function toPuzzle(doc) {
  return {
    id: doc.id,
    title: doc.title,
    prompt: doc.prompt,
    difficulty: doc.difficulty,
    grid: doc.grid,
    targets: doc.points || [],
    shapes: Array.isArray(doc.shapes) ? doc.shapes : null,
    closed: doc.closed,
  };
}

/* ── picker ────────────────────────────────────────────────────────────── */
let gallery, saved = [], back;
const outline = (doc) => {
  const box = document.createElement("span");
  box.className = "ca-pg-plot";
  box.append(buildThumb(normalizeShapes(doc), 240, 240, 20));
  return box;
};
// The wall is drawn again for every level picked, so each picture is only worked out once.
const drawn = new Map();
function item(doc) {
  const n = new Set((doc.points || []).map((p) => `${p.x},${p.y}`)).size; // distinct points, as Check scores them
  let picture = drawn.get(doc.id);
  if (!picture || picture.of !== doc) drawn.set(doc.id, (picture = { of: doc, node: outline(doc) }));
  return { id: doc.id, title: doc.title || "Untitled", level: LEVELS[doc.difficulty] ? doc.difficulty : "easy", note: `${n} points`, picture: picture.node, doc };
}
const listed = () => [...BUILTIN_PUZZLES, ...saved].filter((d) => !isRemoved(d.id)).map(item);

function open({ doc }) {
  const pick = prepbotPick;
  gallery.opened(doc.id);
  closePicker();
  if (pick) pick(doc);
  else enterPuzzle(toPuzzle(doc));
}
function onGrid(doc) {
  if (Array.isArray(doc.shapes) && doc.shapes.length) loadShape({ shapes: doc.shapes, grid: doc.grid });
  else loadShape({ points: doc.points, closed: doc.closed, grid: doc.grid });
}
function actions({ doc, title }) {
  if (prepbotPick) return [];
  const list = [
    { label: "Play", icon: PLAY, run: () => open({ doc }) },
    { label: "Put it on my graph", icon: UI.plot(), run: () => { closePicker(); onGrid(doc); } },
  ];
  const own = admin && !doc.builtin;
  if (own) list.push({ label: "Edit", icon: UI.edit(), run: () => { onGrid(doc); editId = doc.id; closePicker(); openAuthor(doc); } });
  list.push({
    label: "Delete", icon: UI.trash(),
    ask: own ? `Delete ${title} for everybody? It cannot be brought back.` : admin ? `Delete ${title} for everybody?` : `Delete ${title} from your gallery?`,
    run: () => remove(own ? () => deletePuzzle(doc.id).then(() => { saved = saved.filter((d) => d.id !== doc.id); }) : () => removePreset(doc.id)),
  });
  return list;
}
async function remove(work) {
  try { await work(); say(""); } catch (e) { say(`That was not saved (${e.code || e.message}).`); }
  drawPicker();
}
function say(words) { gallery.note.textContent = words; }
function drawPicker() {
  back.hidden = !!prepbotPick || !canRestore("2d");
  gallery.draw();
}
async function openPicker() {
  $("#picker-new")?.toggleAttribute("hidden", !!prepbotPick || !admin);
  gallery.show(prepbotPick ? "Pick a picture for PrepBot" : "Puzzles");
  say("");
  drawPicker();
  const [list] = await Promise.allSettled([listPuzzles(), loadRemoved()]);
  // Even if the saved ones cannot be read, the built-in arts are there.
  if (list.status === "fulfilled") saved = list.value;
  else say("The saved puzzles could not be read, so only the ready-made ones are here.");
  if (!gallery.root.hidden) drawPicker();
}
function closePicker() {
  prepbotPick = null;
  gallery.hide();
}

/* ── authoring (admin) ─────────────────────────────────────────────────── */
function openAuthor(doc = null) {
  if (allPoints().length < 2) {
    alert("Plot at least 2 points on the grid first, then save them as a puzzle.");
    return;
  }
  $("#author-title").value = doc?.title || "";
  $("#author-prompt").value = doc?.prompt || "";
  $("#author-difficulty").value = doc?.difficulty || "easy";
  updateShapeInfo();
  $("#author-status").textContent = editId ? "Editing existing puzzle" : "";
  $("#ca-author").classList.add("is-open");
}
function closeAuthor() { $("#ca-author").classList.remove("is-open"); editId = null; }

function updateShapeInfo() {
  const shapes = state.shapes.filter((s) => s.points.length);
  const n = allPoints().length;
  const k = shapes.length;
  $("#author-shapeinfo").textContent =
    `${k} shape${k === 1 ? "" : "s"} · ${n} point${n === 1 ? "" : "s"}`;
}

async function submitAuthor(e) {
  e.preventDefault();
  const btn = $("#author-save");
  btn.disabled = true;
  $("#author-status").textContent = "Saving…";
  try {
    const shapes = state.shapes
      .filter((s) => s.points.length)
      .map((s) => ({
        points: s.points.map((p) => ({ x: p.x, y: p.y })),
        closed: s.closed,
        fillColor: s.fillColor || null,
        strokeColor: s.strokeColor || null,
      }));
    const id = await savePuzzle(
      {
        title: $("#author-title").value.trim() || "Untitled",
        prompt: $("#author-prompt").value.trim(),
        difficulty: $("#author-difficulty").value,
        grid: gridWindow(),
        shapes,
        // flattened union of every vertex — used as the connect-the-dots targets
        points: allPoints().map((p) => ({ x: p.x, y: p.y })),
        closed: shapes.some((s) => s.closed),
      },
      editId
    );
    $("#author-status").textContent = "Saved!";
    setTimeout(() => { closeAuthor(); }, 600);
  } catch (err) {
    $("#author-status").textContent = `Save failed: ${err.code || err.message}`;
  } finally {
    btn.disabled = false;
  }
}

/* ── admin UI reveal ───────────────────────────────────────────────────── */
function applyAdmin(on) {
  admin = on;
  document.querySelectorAll(".ca-admin-only").forEach((el) => (el.hidden = !on));
}

export function initLibrary() {
  applyAdmin(isAdminUser());
  onAuthStateChanged(auth, (u) => applyAdmin(isAdminUser(u)));

  back = document.createElement("button");
  Object.assign(back, { type: "button", className: "ca-pg-key", innerHTML: UI.undo() });
  back.dataset.tip = "Bring back the ready-made ones you deleted";
  back.setAttribute("aria-label", back.dataset.tip);
  back.addEventListener("click", () => remove(() => restorePresets("2d")));
  gallery = presetGallery($("#ca-studio"), { title: "Puzzles", kind: "2d", items: listed, open, actions, tools: [$("#picker-new"), back].filter(Boolean), openLabel: "Play", empty: "No puzzles are left here." });
  gallery.root.id = "ca-picker";
  gallery.root.addEventListener("shut", () => { prepbotPick = null; });
  $("#ca-puzzles-btn")?.addEventListener("click", openPicker);
  $("#picker-new")?.addEventListener("click", () => { editId = null; closePicker(); openAuthor(); });

  $("#ca-author-btn")?.addEventListener("click", () => { editId = null; openAuthor(); });
  $("#author-close")?.addEventListener("click", closeAuthor);
  $("#ca-author")?.addEventListener("click", (e) => { if (e.target.id === "ca-author") closeAuthor(); });
  $("#author-form")?.addEventListener("submit", submitAuthor);

  $("#author-paste-load")?.addEventListener("click", loadPaste);
}

/* Parse pasted worksheet text and lay the shapes onto the grid. */
function loadPaste() {
  const ta = $("#author-paste-input");
  const status = $("#author-paste-status");
  if (!ta) return;
  const shapes = parseWorksheet(ta.value);
  if (!shapes.length) {
    if (status) status.textContent = "No coordinates found.";
    return;
  }
  setShapes(shapes);
  updateShapeInfo();
  if (status) {
    const pts = shapes.reduce((n, s) => n + s.points.length, 0);
    status.textContent = `Loaded ${shapes.length} shape${shapes.length === 1 ? "" : "s"} · ${pts} points.`;
  }
}
