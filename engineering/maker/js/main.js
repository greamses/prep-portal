/* Maker Workshop: a free bench. One flyout holds all the tools, another all the parts, and any
   tool can be used on anything at any time. Draw on card, cut whatever the lines close in, fold
   it, put things together, fix them, wire them up, and try out whatever has been built.

   What is on the table is a plain list (world.js); what it does is worked out from that list
   (machine.js), so nothing has to be built from a plan. This file is the maker's hands. */
import { UI } from "/utils/components/ui-icons.js";
import { createStage } from "../../shared/stage.js";
import { $, say, face, startShell } from "../../shared/shell.js";
import { createThings } from "./things.js";
import { createLook } from "./look.js";
import { createTrial } from "./trial.js";
import { createMaps } from "./maps.js";
import { PROJECTS } from "./projects.js";
import { createCourse, pinned } from "./badge.js";
import { COURSE } from "./course.js";
import { loadHand } from "./hand.js";
import { CARD, STUFF } from "./cut.js";
import { perfect, samples } from "./draft.js";
import { alike, drawnRound, flipped, levels, noRoom, onSheet, page, squared, toTable, topAt } from "./loose.js";
import { createLoupe } from "./loupe.js";
import { createDrafting, INSTRUMENTS, DRAW_TOOLS } from "./drafting.js";
import { createBoard } from "./board.js";
import { faces, freed, nearest, pieceFrom, ringDist, toCut, within } from "./cuts.js";
import { rub, click } from "./sound.js";
import { flow, study } from "./machine.js";
import { createCoder } from "../../shared/code/coder.js";
import { TAPES, bears, holds, isTape, strip, weigh } from "./tapes.js";
import { KINDS, STILL, about, along, back, dot, drop, extent, facesOf, go, hang, holesOf, hung, inside, into, join, lay, len, lowest, meshes, nameOf, out, reach, room, roundOf, seam, settle, shift, spin, sub, thread, threaded, touches, turn, under, unit } from "./world.js";

const KEY = "maker-workshop", LIFT = 0.14, HALF = Math.PI / 2;
const LIE = about([1, 0, 0], -HALF); // something round, lying flat

/* ── the two flyouts ── */
const TOOLS = [
  ["Draw and measure", [["pencil", "Pencil"], ["marker", "Marker"], ["ruler", "Ruler"], ["set45", "45° square"], ["set60", "60° square"], ["protractor", "Protractor"], ["compass", "Compass"], ["french", "Curve"], ["tape", "Tape measure"], ["eraser", "Rubber"]]],
  ["Cut", [["knife", "Knife"], ["scissors", "Scissors"], ["punch", "Punch"]]],
  ["Fold and fix", [["folder", "Folder"], ["glue", "Glue gun"], ["mask", "Masking tape"], ["clear", "Cellotape"], ["screwdriver", "Screwdriver"], ["spanner", "Spanner"]]],
  ["Wires and testing", [["strippers", "Strippers"], ["meter", "Multimeter"], ["scales", "Spring balance"]]],
];
const PARTS = [
  ["Wheels and gears", [["skewer", "Skewer"], ["straw", "Straw"], ["band", "Tyre"], ["gear8", "8 teeth"], ["gear16", "16 teeth"], ["gear24", "24 teeth"], ["gear40", "40 teeth"]]],
  ["Electric", [["motor", "Motor"], ["battery", "Battery"], ["switch", "Switch"], ["rocker", "Up-down"], ["bulb", "Bulb"], ["wire", "Wire"]]],
  ["Robot and drone", [["geared", "Geared"], ["caster", "Caster"], ["driver", "Robot board"], ["eye", "Sensor"], ["pilot", "Flight board"], ["mini", "Drone motor"], ["prop", "Propeller"], ["prop2", "Mirrored"]]],
  ["Lifting", [["spool", "Spool"], ["pulley", "Pulley"], ["hook", "Hook"], ["hook2", "Pulley hook"], ["string", "String"]]],
  ["Weights", [["block", "100 g"], ["coin", "50 g"]]],
];
const TOOL_SAY = {
  hand: "Your hand picks things up. Drag a thing to move it; tap it to turn it or tip it over.",
  pencil: "Run the pencil along the edge of an instrument for a true line. A tap makes a mark to measure from.",
  marker: "Press on the edge of a ruler, a set square, the protractor or the tape to mark it. The pencil and the compass then stop at the mark.",
  compass: "Press where the needle goes and drag outward. Let go and it swings round.",
  eraser: "Touch a line to rub it out.", tape: "Drag from one place to another to measure between them. On the card it stays out, to be marked and drawn along.",
  knife: "Press on a pencil line to cut along it. The knife is best for long straight lines, and scissors for curves.",
  scissors: "Press on a pencil line to cut along it. Scissors are best for curves, and the knife for long straight lines.",
  punch: "Press on a piece of card to punch a hole in it. It finds the middle of a round piece by itself.",
  folder: "Press on the side you want to fold up. Press it again to flatten it.",
  glue: "Press where two things touch to glue them together.",
  mask: "Press where two things touch to tape them. Masking tape peels off again cleanly, but a strip holds only about 12 g when it is shaken.",
  clear: "Press where two things touch to tape them. A strip of cellotape holds about 20 g when it is shaken, and you can see through it.",
  meter: "Touch the red probe to one terminal, then the black one to another, to see how many volts are between them.",
  scales: "Press on a thing to hang it from the balance and see what it weighs, with everything that is fixed to it.",
  screwdriver: "Press on a motor, a switch or a pulley to screw it to what it stands on. Two pieces of card can be screwed together too.",
  spanner: "Lay two pieces of card hole over hole, and press on them to put a bolt through. They can still turn.",
  strippers: "Press on the end of a wire to bare the copper. They will cut string and tape too.",
  string: "Tap the spool, then the pulley, then the hook.", band: "Tap a round piece of card to stretch a rubber band on it for a tyre.",
};
const MAT_TOOLS = new Set([...DRAW_TOOLS.filter((t) => t !== "hand" && t !== "tape"), ...INSTRUMENTS, "knife", "scissors"]);
const BLADES = new Set(["knife", "scissors"]), BLADE_SAY = "Press a wire near its end to strip it, or in the middle to cut it. String, tape and glue can be cut too. To cut card, press Cut below.";

/* ── what is kept ── */
/* draft: the shapes on the drawing board (cad.js) */
const fresh = () => ({ v: 3, items: [], joints: [], draft: [], sheet: null, n: 0, project: null, plan: null, badge: null, marks: {} });
/* a kept bench as it is now: older ones have no loose pieces and no choice of card */
const revive = (s) => { const q = { ...fresh(), ...s }; if (q.sheet) q.sheet = { ...page(), ...q.sheet }; return q; };
const sound = (s) => s?.v === 3 && Array.isArray(s.items) && Array.isArray(s.joints) && s.items.every((t) => t && typeof t.id === "string" && (KINDS[t.kind] || t.kind === "wire" || t.kind === "string"));
let state = fresh();
try { const was = JSON.parse(localStorage.getItem(KEY)); if (sound(was)) state = revive(was); } catch { /* a clear bench */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* not kept */ } codeKey(); };
let past = []; // to take back
const snap = () => JSON.stringify({ items: state.items, joints: state.joints, sheet: state.sheet, marks: state.marks, n: state.n });
const before = () => { past.push(snap()); if (past.length > 40) past.shift(); };
const of = (id) => state.items.find((t) => t.id === id);
const newId = (kind) => `${kind}-${(state.n += 1)}`;

let stage = null, T = null, look = null, B, V, maps = null, trial = null, course = null, board = null, coder = null;
let tool = "hand", held = null, where = "table", trying = false; // where: "plan" | "mat" | "table"
let floor = null, root = null, sheet = null; // the mat (and the card on it); the things on the table
const nodes = new Map(); // thing → { node, sig, … }
let bits = { joints: [], wires: [], strings: [], rings: [] };
let picked = null, busy = false, threading = [], down = null;

/* ── small movements ── */
let tweens = [];
const move = (secs, step, end) => { tweens.push({ t: 0, secs, step, end }); step(0); stage.wake(); };
const ease = (k) => 1 - (1 - k) ** 3;

/* ── the view: half of what must be seen, across and deep ── */
function view() {
  if (where === "mat" && !trying) return { target: [0, 0, 0], alpha: -HALF, beta: 0.06, ...(state.sheet?.loose.length || state.sheet?.off ? { across: 15.2, deep: 10.6 } : { across: 12.4, deep: 9.6 }) };
  const special = trying && trial?.view();
  if (special) return special;
  let high = 2, wide = 12;
  for (const t of state.items) if (t.p) { const r = reach(t); high = Math.max(high, t.p[1] + r * 0.7); wide = Math.max(wide, Math.abs(t.p[0]) + r * 0.6); }
  if (trying) wide = Math.max(wide, 15);
  return { target: [0, high * 0.38, high > 8 ? 0 : -0.8], alpha: -HALF + (trying ? 0.3 : 0.12), beta: high > 8 ? 1.02 : 0.8, across: Math.min(wide, 19), deep: Math.max(8.5, high * 0.72 + 2.5) };
}
let framed = 0;
const refit = () => { framed = Math.max(0, ...state.items.filter((t) => t.p).map((t) => t.p[1])); $("view").click(); };

/* ── drawing the table ── */
const sigOf = (t) => (t.kind === "card" ? `${JSON.stringify(t.piece)}${t.up.map(Number).join("")}${t.tyre ? "t" : ""}` : t.kind);
function sync() {
  for (const [id, e] of nodes) { const t = of(id); if (!t?.p || e.sig !== sigOf(t)) { e.node.dispose(false, false); nodes.delete(id); } }
  for (const t of state.items) if (t.p) {
    let e = nodes.get(t.id);
    if (!e) { e = { ...T.thing(t, root), sig: sigOf(t) }; nodes.set(t.id, e); stage.cast(e.node); }
    look.seat(e.node, t);
  }
  trim();
  glow();
  stage.wake();
}
/* what joins things: glue and screws ride on the things; wires and strings are drawn again */
function trim() {
  for (const n of [...bits.joints, ...bits.wires, ...bits.strings]) n.dispose(false, false);
  let i = 0;
  bits.joints = look.joints(state, (id) => nodes.get(id)?.node);
  bits.wires = state.items.filter((t) => t.kind === "wire").map((t) => look.wire(state, t, root, i++));
  bits.strings = state.items.filter((t) => t.kind === "string").map((t) => look.string(state, t, root));
}
function glow() {
  const set = picked && of(picked)?.p ? new Set([picked]) : new Set();
  for (const [id, e] of nodes) for (const m of e.node.getChildMeshes()) { m.renderOverlay = set.has(id) && !m.metadata?.pad; m.overlayColor = new B.Color3(1, 0.72, 0.1); m.overlayAlpha = 0.28; }
}
/* something has been changed: everything loose comes to rest, and it is kept */
function settled(redraw = true) {
  drop(state);
  hang(state);
  keep();
  if (redraw) sync();
  drawKeys();
  maps?.follow();
  course?.draw();
}

/* ── the drawing board, the mat and the table ── */
/* what is built stands where the mat's top would be; with no mat there, the table comes up to it */
const raise = (up = where !== "mat") => { stage.table.position.y = low + (up ? LIFT : 0); stage.wake(); };
let low = 0;
function build() {
  floor?.dispose(false, false);
  floor = T.group("floor");
  if (where === "mat") T.cuttingMat(floor);
  raise();
  sheet = null;
  drafting.end();
  T.compassSet(null);
  flats.clear();
  glass?.hide();
  if (where === "mat") {
    state.sheet ||= page();
    sheet = T.sheet(floor, state.sheet.stuff);
    sheet.whole.setEnabled(!state.sheet.off);
    lines = null;
    drafting.begin(sheet, maps.pieceOf(state.plan));
  }
  root.setEnabled(where === "table");
  stage.cast(floor);
  if (where === "mat") layFlats();
  rings();
}
function goTo(place) {
  if (where === place) return;
  where = place;
  picked = chosen = null;
  const page_ = document.querySelector(".cb").classList;
  page_.toggle("is-drafting", place === "mat");
  page_.toggle("is-planning", place === "plan");
  board.show(place === "plan");
  build();
  sync();
  drawKeys();
  refit();
}

/* ── marking out ── */
let drawing = false, blade = null, lines = null, hot = null; // the lines that could be cut now; the one under the pointer
const done2 = (p) => ({ p, deep: new Uint8Array(p.length).fill(2) });
const drafting = createDrafting({
  get T() { return T; }, get V() { return V; }, get stage() { return stage; },
  floor: () => floor, say, keep: () => { lines = null; keep(); }, strokes: () => (state.sheet ||= page()).strokes, marks: () => (state.marks ||= {}), move: (...a) => move(...a),
  uncut: () => state.sheet.strokes.filter((s) => { const q = s.c || s.p[Math.floor(s.p.length / 2)]; return !state.sheet.gone.some((g) => within(g, q) || ringDist(g, q) < 0.1); }),
  extra: () => ({ gone: state.sheet.gone, hot, segs: [...state.sheet.cuts.map(done2), ...(blade ? [blade.q] : [])] }),
  redrawCard: () => drawKeys(), busy: (b) => { drawing = b; },
});
const sheetPoint = (e) => { const p = stage.onPlane(e, V(0, 1, 0), V(0, LIFT + CARD, 0)); return p && [p.x, p.z]; };

/* ── what has been cut out, lying on the mat ── */
const flats = new Map(), loose = () => state.sheet?.loose || [], flat = (id) => loose().find((o) => o.id === id);
let chosen = null, glass = null, magnify = true;
try { magnify = localStorage.getItem("maker-glass") !== "off"; } catch { /* on */ }
function layFlats(lift = null) { // lift: { id, y } the one in the hand, or on its way up
  if (where !== "mat") return;
  const list = loose(), high = levels(list);
  for (const [id, e] of flats) { const o = flat(id); if (!o || e.piece !== o.piece) { e.node.dispose(false, false); flats.delete(id); } }
  list.forEach((o, i) => {
    let e = flats.get(o.id);
    if (!e) { e = { node: T.thing({ id: o.id, kind: "card", piece: o.piece, up: o.piece.folds.map(() => false) }, floor).node, piece: o.piece }; flats.set(o.id, e); stage.cast(e.node); for (const m of e.node.getChildMeshes()) { m.isPickable = false; if (m.name === "card") { m.enableEdgesRendering(0.8); m.edgesWidth = 5; m.edgesColor = new B.Color4(0.16, 0.1, 0.05, 0.6); } } }
    const base = o.home ? CARD / 2 + 0.04 : CARD / 2 + (!state.sheet.off && onSheet(o) ? CARD + 0.03 : 0) + high[i] * (CARD + 0.02);
    e.node.position = V(o.x, LIFT + base + (lift?.id === o.id ? lift.y : 0), o.z);
    e.node.rotationQuaternion = null;
    e.node.rotation = V(0, -o.a, 0);
    for (const m of e.node.getChildMeshes()) { m.renderOverlay = o.id === chosen; m.overlayColor = new B.Color3(1, 0.72, 0.1); m.overlayAlpha = 0.3; }
  });
  stage.wake();
}
const choose = (id) => { chosen = id; layFlats(); drawKeys(); };
const changed = () => { keep(); layFlats(); drawKeys(); maps.follow(); };
/** Slide one along: it comes to rest square on another of the same shape. */
function slide(d, p) {
  const o = flat(d.flat), list = loose();
  if (!d.going) { d.going = true; before(); d.wide = !list.some((q) => !q.home); list.splice(list.indexOf(o), 1); list.push(o); o.home = false; chosen = o.id; rub("card", 0.15); drawKeys(); }
  o.x = Math.max(-14, Math.min(14, p[0] - d.dx)); o.z = Math.max(-11, Math.min(11, p[1] - d.dz));
  const on = [...list].reverse().find((q) => q !== o && !q.home && Math.hypot(q.x - o.x, q.z - o.z) < 0.45 && alike(q.piece, o.piece));
  d.on = !!on;
  if (on) Object.assign(o, { x: on.x, z: on.z });
  layFlats({ id: o.id, y: 0.35 });
}
function setDown(d, e) {
  const o = flat(d.flat);
  if (!d.going) { const was = chosen; choose(was === o.id ? null : o.id); return say(chosen ? "Turn it, flip it over, copy it or draw round it with the keys below. Drag it to push it out." : "Let go of."); }
  if (overRail(e)) return dropFlat();
  o.x = Math.round(o.x * 100) / 100; o.z = Math.round(o.z * 100) / 100;
  click(700);
  changed();
  const n = levels(loose())[loose().indexOf(o)];
  say(d.on ? `Stacked square on the other${n > 1 ? "s" : ""}: ${n + 1} high.` : n ? `It is lying on ${n > 1 ? `a pile of ${n}` : "another piece"}.` : "Pushed out. Copy it, draw round it on another sheet, or take it to the table.", d.on ? "good" : undefined);
}
function dropFlat() {
  if (!flat(chosen)) return;
  if (!down?.going) before();
  state.sheet.loose = loose().filter((o) => o.id !== chosen);
  chosen = null;
  rub("card", 0.2);
  changed();
  say("That piece is thrown away. The back arrow key brings it back.");
}
function turnFlat() {
  const o = flat(chosen), from = o.a;
  if (busy) return;
  before();
  busy = true; o.home = false;
  move(0.2, (k) => { o.a = from + (ease(k) * Math.PI) / 12; layFlats({ id: o.id, y: 0.35 }); }, () => { busy = false; const deg = Math.round((o.a * 180) / Math.PI); o.a = (deg * Math.PI) / 180; changed(); say(`Turned to ${((deg % 360) + 360) % 360}°.`); });
}
function flipFlat() {
  const o = flat(chosen);
  before();
  Object.assign(o, { piece: flipped(o.piece), home: false });
  rub("card", 0.2);
  changed();
  say("Turned over, left for right.");
}
function copyFlat() {
  const o = flat(chosen), q = { ...o, id: newId("card"), home: false };
  before();
  const off = loose().filter((x) => alike(x.piece, o.piece)).length * 0.6;
  q.x = Math.min(13, o.x + off + 0.4); q.z = Math.max(-10, o.z - off * 0.6 - 0.4);
  state.sheet.loose.push(q);
  chosen = q.id;
  click(900);
  changed();
  refit();
  say("Another just the same. Drag it where you want it, or on to the first to stack them.", "good");
}
function pile() { // every copy of this shape, square on top of one another
  const o = flat(chosen), same = loose().filter((q) => alike(q.piece, o.piece));
  if (same.length < 2) return say("There is only one of these. Copy it first.", "warn");
  before();
  for (const q of same) Object.assign(q, { x: o.x, z: o.z, a: o.a, home: false });
  state.sheet.loose = [...loose().filter((q) => !same.includes(q)), ...same];
  click(700);
  changed();
  say(`Stacked: ${same.length} high.`, "good");
}
/* pencil lines that are made one after the other, as a hand would */
function scribe(list, done) {
  const all = [...list];
  drawing = busy = true;
  rub("pencil", 0.4 + list.length * 0.12);
  let n = 0;
  move(0.4 + list.length * 0.12, (k) => { const to = Math.round(k * all.length); if (to > n) { state.sheet.strokes.push(...all.slice(n, to)); n = to; drafting.paint(); } }, () => { drawing = busy = false; lines = null; keep(); drafting.paint(); drawKeys(); done(); });
}
function drawRound() {
  const o = flat(chosen), no = noRoom(o, state.sheet);
  if (no) return say(no, "warn");
  before();
  o.home = false;
  scribe(drawnRound(o), () => { layFlats(); say(`Drawn round, with its folds and holes. Push the piece aside and cut the new one out of the ${STUFF[state.sheet.stuff].say}.`, "good"); });
}
function carbon() { // the plan, through carbon paper
  if (state.sheet.off) return say("Take a new sheet first: press card.", "warn");
  before();
  scribe(perfect(maps.pieceOf(state.plan)).filter(Boolean), () => say("The plan is traced on to your sheet. Cut along it.", "good"));
}
/* what is left of the sheet is thrown away, and the cut-outs stay */
function binRest() {
  if (busy || blade || drawing) return;
  before();
  busy = true;
  rub("card", 0.4);
  const { node } = sheet;
  for (const o of loose()) if (o.home) o.home = false;
  move(0.45, (k) => { node.position.x = k * k * 34; node.rotation.y = k * 0.5; }, () => {
    busy = false;
    state.sheet = { ...page(state.sheet.stuff, loose()), off: true };
    lines = null; hot = null;
    build();
    if (tool !== "hand") pickTool("hand", true);
    changed();
    refit();
    say(loose().length ? "The scrap is gone, and your cut-outs are still here." : "The scrap is gone. Press card for a new sheet.", "good");
  });
}
function carry(ids, selected = null) { // to the table
  const done = toTable(state, ids);
  goTo("table");
  settled();
  picked = done.find((t) => t.id === selected)?.id || (done.length === 1 ? done[0].id : null);
  glow();
  drawKeys();
  refit();
  return done.length;
}
/* a flat piece from the table goes back on the mat, to be drawn round or copied */
function backToMat() {
  const t = of(picked);
  if (t.up.some(Boolean)) return say("Flatten it first: press its sides with the folder.", "warn");
  if (t.tyre) return say("It has a rubber band on it. Cut another the same instead.", "warn");
  before();
  state.sheet ||= page();
  state.sheet.loose.push({ id: t.id, piece: t.piece, x: 0, z: 0, a: 0, home: false });
  state.items = state.items.filter((x) => x !== t);
  const { id } = t;
  settled();
  pickTool("hand", true);
  goTo("mat");
  choose(id);
  say("Back on the mat. Slide it into place, then draw round it.");
}

/* cut-outs lying on the sheet would hide what is to be drawn there: they go to the table */
function clearSheet() {
  const ids = loose().filter((o) => !o.home && onSheet(o)).map((o) => o.id);
  if (!ids.length) return "";
  chosen = null;
  toTable(state, ids);
  keep();
  sync();
  if (where === "mat") { layFlats(); drawKeys(); }
  return ids.length > 1 ? " Your cut-outs are on the table, out of its way." : " Your cut-out is on the table, out of its way.";
}
/* the plan from the drawing board, pencilled on to a sheet at its true size */
function toCard() {
  const got = board.forCard(), s = state.sheet;
  if (got.why) return say(got.why, "warn");
  if (!s || s.off || s.strokes.length || s.cuts.length || s.gone.length) newSheet(s?.stuff); else before();
  const off = clearSheet();
  pickTool("pencil", true);
  scribe(got.marks, () => say(`Your plan is on the card at its true size.${off} Cut along the solid lines${got.folds ? " and leave the dashed ones, to fold" : ""}. A knife or scissors will do.`, "good"));
}

/* ── the magnifying glass ── */
function lookThrough(e) {
  if (!glass) return;
  const over = e && magnify && !trying && !blade && !busy && (down || (e.target === $("bench") && e.pointerType !== "touch"));
  if (!over) return glass.hide();
  if (where === "table") { // the tape between two things
    if (!down?.tape || !down.to) return glass.hide();
    const L = len(sub(down.tape, down.to));
    return glass.show(e, { at: [L, 0], text: cm(L), tape: { a: [0, 0], b: [L, 0] } });
  }
  const p = sheetPoint(e), f = p && !down?.flat && !down?.cut && drafting.focus(p, tool);
  if (!f) return glass.hide();
  glass.show(e, { ...f, ...drafting.shown, cuts: state.sheet.cuts, gone: state.sheet.gone, stuff: state.sheet.off ? null : state.sheet.stuff });
}

/* ── cutting: the blade follows the maker's own line ── */
const cuttable = () => (lines ||= toCut(state.sheet));
function lineAt(p, touch) {
  let best = null;
  for (const q of cuttable()) { const n = nearest(q.p, p); if (n.d < (touch ? 0.95 : 0.6) && (!best || n.d < best.d)) best = { d: n.d, q }; }
  return best?.q || null;
}
/* would this cut go through the middle of a shape, and not round the outside of one? */
let warned = null;
function splits(q) {
  const all = faces([...state.sheet.cuts, ...cuttable().map((s) => s.p)]), L = q.p.length, i = Math.max(1, Math.floor(L / 2)), [a, b] = [q.p[i - 1], q.p[i]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  const rest = all.find((f) => f.some((v) => Math.abs(Math.abs(v[0]) - 10.5) < 0.05)) || null;
  return !q.ring && [1, -1].every((s) => { const w = [m[0] + n[0] * 0.2 * s, m[1] + n[1] * 0.2 * s]; return all.some((f) => f !== rest && within(f, w)); });
}
function bladeAt(p, i) {
  if (!held) return;
  const at = p[i], o = p[Math.min(p.length - 1, i + 1)], b = p[Math.max(0, i - 1)];
  held.setEnabled(true);
  held.position.set(at[0], LIFT + CARD * 0.4, at[1]);
  held.rotation.y = Math.atan2(-(o[1] - b[1]), o[0] - b[0]) * (tool === "scissors" ? 1 : 0.35);
}
const same = (a, b) => a.length === b.length && a.every((q, i) => Math.hypot(q[0] - b[i][0], q[1] - b[i][1]) < 0.01);
function cutAlong(q) {
  if (blade) { if (!blade.next.some((x) => same(x.p, q.p)) && !same(blade.from.p, q.p)) blade.next.push(q); return; } // that one is next
  const p = samples({ t: "path", p: q.p }, 0.3), n = p.length, L = p.reduce((s, v, i) => (i ? s + Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) : 0), 0), knife = tool === "knife", straight = !q.ring && Math.hypot(p[n - 1][0] - p[0][0], p[n - 1][1] - p[0][1]) > L * 0.995;
  blade = { from: q, q: { p, deep: new Uint8Array(n) }, next: [] };
  hot = null;
  before();
  let rule = null;
  if (knife && straight) {
    rule = T.steelRule(floor, L);
    rule.position = V((p[0][0] + p[n - 1][0]) / 2, LIFT + CARD + 0.02, (p[0][1] + p[n - 1][1]) / 2);
    rule.rotation.y = Math.atan2(-(p[n - 1][1] - p[0][1]), p[n - 1][0] - p[0][0]);
    stage.cast(rule);
    click(1900);
  }
  const passes = knife ? 2 : 1; // a knife goes through at the second stroke
  const stroke = (pass) => {
    const secs = knife ? Math.max(0.35, L / 24) : Math.max(0.6, L / 13);
    rub(knife ? "knife" : "snip", secs);
    let was = 0;
    move(secs, (t) => {
      const to = Math.round(t * (n - 1));
      for (let i = was; i <= to; i++) blade.q.deep[i] = knife ? pass : 2;
      was = to;
      bladeAt(p, to);
      if (!knife && held) held.rotation.x = Math.abs(Math.sin(t * L * 1.6)) * 0.14; // snip, snip
      drafting.paint();
    }, () => {
      if (pass < passes) return stroke(pass + 1);
      rule?.dispose(false, false);
      const { next } = blade;
      blade = null;
      if (held) { held.rotation.y = 0; held.rotation.x = 0; held.setEnabled(false); }
      state.sheet.cuts.push(q.p);
      lines = null;
      free();
      if (next.length) { const again = cuttable().find((s) => next.some((x) => nearest(s.p, x.p[Math.floor(x.p.length / 2)]).d < 0.1 && nearest(x.p, s.p[Math.floor(s.p.length / 2)]).d < 0.1)); if (again) cutAlong(again); if (blade) blade.next.push(...next.filter((x) => !same(x.p, again.p))); }
    });
  };
  stroke(1);
}
/* whatever the cuts have closed in is free: it stays in its hole until it is pushed out */
function free() {
  const list = freed(state.sheet);
  for (const f of list) {
    const { piece, at } = pieceFrom(f, state.sheet), o = { id: newId("card"), ...squared(piece, at), home: true };
    if (state.sheet.stuff !== "carton") o.piece.stuff = state.sheet.stuff;
    state.sheet.gone.push(f);
    state.sheet.loose.push(o);
    move(0.5, (k) => layFlats({ id: o.id, y: Math.sin(k * Math.PI) * 0.9 })); // it springs up a little
    rub("card", 0.2);
  }
  lines = null;
  keep();
  drafting.paint();
  maps.follow();
  drawKeys();
  if (list.length) say(`${list.length > 1 ? `${list.length} pieces are` : "A piece is"} cut free${list.length === 1 && loose()[loose().length - 1].piece.folds.length ? ", with its fold lines on it" : ""}. Push ${list.length > 1 ? "them" : "it"} out with your hand.`, "good");
  else if (!blade) say("Through. Cut the other lines round the shape and it comes free.");
}

/* ── pointing at things ── */
const ray = (e) => { const r = $("bench").getBoundingClientRect(), q = stage.scene.createPickingRay(e.clientX - r.left, e.clientY - r.top, B.Matrix.Identity(), stage.camera); return { o: [q.origin.x, q.origin.y - LIFT, q.origin.z], d: [q.direction.x, q.direction.y, q.direction.z] }; };
/** What is under the finger: { id, face, end, at (place on the table), n (which way the surface faces) } */
function pointed(e, not = null) {
  const r = $("bench").getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  for (const pads of [false, true]) for (const [dx, dy] of pads && e.pointerType === "touch" ? [[0, 0], [0, -12], [0, 12], [-12, 0], [12, 0]] : [[0, 0]]) {
    const hit = stage.scene.pick(x + dx, y + dy, (m) => m.isPickable && m.isEnabled() && m.metadata?.id && (pads || !m.metadata.pad) && !not?.has(m.metadata.id));
    if (!hit?.hit) continue;
    const p = hit.pickedPoint, d = ray(e).d, h = hit.getNormal(true, false) || V(0, 1, 0);
    let n = unit([h.x, h.y, h.z]);
    if (dot(n, d) > 0) n = n.map((v) => -v);
    return { ...hit.pickedMesh.metadata, at: [p.x, p.y - LIFT, p.z], n };
  }
  return null;
}
/* a surface to put something on: a thing's flat side, or the table */
function surface(e, not) {
  const h = pointed(e, not), t = h && of(h.id);
  if (t?.p) {
    const prim = t.kind === "card" ? null : KINDS[t.kind].prims[0];
    let { n } = h;
    if (prim?.t === "rod" || t.kind.startsWith("hook")) n = [0, 1, 0];
    else { const q = t.kind === "card" ? facesOf(t)[h.face || 0].q : STILL, l = into({ p: [0, 0, 0], q: t.q }, n), f = turn(back(q), l), i = f.map(Math.abs).indexOf(Math.max(...f.map(Math.abs))), a = [0, 0, 0]; a[i] = Math.sign(f[i]); n = turn(t.q, turn(q, a)); }
    if (n[1] > -0.5) return { at: h.at, n, host: t };
  }
  const g = stage.onPlane(e, V(0, 1, 0), V(0, LIFT, 0));
  return g && Math.abs(g.x) < 22 && Math.abs(g.z) < 18 ? { at: [g.x, 0, g.z], n: [0, 1, 0], host: null } : null;
}

/* a weight held over an open box is meant to go in it, and not on the outside of its wall */
function inBox(e, not) {
  const { o, d } = ray(e);
  let best = null;
  for (const t of state.items) if (t.kind === "card" && t.up.some(Boolean) && !not.has(t.id) && turn(t.q, [0, 1, 0])[1] > 0.95) {
    const y = t.p[1] + CARD / 2, k = (y - o[1]) / d[1], at = o.map((v, i) => v + d[i] * k), l = into(t, at);
    if (k > 0 && within(t.piece.faces[0].poly, [l[0], l[2]]) && (!best || k < best.k)) best = { k, at, n: [0, 1, 0], host: t };
  }
  return best;
}

/* ── carrying ── */
const cm = (v) => `${Math.round(Math.abs(v) * 10) / 10} cm`;
/* a wheel or gear on an axle that is held in place slides along it, or off it: the axle stays,
   even when the axle is resting on that wheel (as it is on a truck built upside down) */
function slidesOn(t) {
  const rods = threaded(state), r = rods.find((q) => q.on === t.id && q.how === "grip"), rod = r && of(r.rod);
  if (!rod || rod.id === t.id) return null;
  const held = rods.some((q) => q.rod === rod.id && q.how === "free") || state.joints.some((j) => j.k !== "bolt" && (j.a === rod.id || j.b === rod.id));
  return held && !state.joints.some((j) => [j.a, j.b].includes(t.id) && [j.a, j.b].includes(rod.id)) ? rod.id : null;
}
function lift(t, e, at) { // pick a thing up, with everything that goes with it
  before();
  const rod = slidesOn(t), set = rod ? along({ ...state, items: state.items.filter((x) => x.id !== rod) }, t.id) : along(state, t.id);
  return { carry: t, set, home: set.map((x) => ({ p: x.p, q: x.q })), off: at ? sub(t.p, at) : [0, 0, 0] };
}
function carryTo(d, e, last = false) {
  d.set.forEach((t, i) => { t.p = d.home[i].p; t.q = d.home[i].q; });
  const to = thread(state, d.set, d.carry, ray(e));
  d.result = null;
  if (to) { go(d.set, d.carry, to); d.result = { on: to.with }; } else {
    const mine = new Set(d.set.map((t) => t.id)), s = (/block|coin/.test(d.carry.kind) && inBox(e, mine)) || surface(e, mine);
    if (s) { if (last || d.set.length < 4) d.result = { ...lay(state, d.set, d.carry, s, d.off), host: s.host }; else { const w = { items: d.set, joints: state.joints }; d.result = { ...lay(w, d.set, d.carry, s, d.off), host: s.host }; } }
  }
  for (const t of d.set) { const n = nodes.get(t.id); if (n) look.seat(n.node, t); }
  const host = d.result?.host;
  if (host) { const l = into(host, d.carry.p), flat = Math.abs(turn(host.q, [0, 1, 0])[1]) > 0.9; say(flat ? `${cm(l[0])} along and ${cm(l[2])} across from the middle of it.` : `On the side of it, ${cm(d.carry.p[1])} up.`); }
  stage.wake();
}
function putDown(d) {
  const t = d.carry, r = d.result || {};
  settled();
  if (r.on) {
    const o = of(r.on), rods = threaded(state), mine = rods.find((x) => x.rod === t.id || x.on === t.id), teeth = meshes(state).find((m) => m.a === t.id || m.b === t.id);
    click(1200);
    if (KINDS[t.kind].teeth && teeth) return say(Math.abs(teeth.gap) < 0.13 ? "Its teeth meet the other gear's." : teeth.gap > 0 ? `It does not reach the other gear: there is a gap of ${cm(teeth.gap)}. Move one of them that much nearer.` : "It is jammed into the other gear. Move one of them away a little.", Math.abs(teeth.gap) < 0.13 ? "good" : "warn");
    return say(t.kind === "skewer" ? (mine?.how === "free" ? "The skewer is through, and it can turn." : `The skewer is through the ${nameOf(o)}. They turn together.`) : `The ${nameOf(t)} is on the ${KINDS[o.kind].rod?.turns ? "motor's shaft" : "skewer"}, and turns with it.`, "good");
  }
  if (r.gears) { click(1200); return say("The gears meet, tooth to tooth.", "good"); }
  if (r.hole) return say("Hole over hole. A bolt would hold them together and let them turn.", "good");
  if (r.host?.kind === "skewer" && t.kind === "card" && !t.piece.holes.length) return say("It only rests on the skewer: there is no hole in it. Punch one first, and it will slide on.", "warn");
  if (r.host) { const l = into(r.host, t.p); return say(`On the ${nameOf(r.host)}, ${cm(l[0])} along and ${cm(l[2])} across from its middle. It is only lying there until you fix it.`); }
}

/* ── wires ── */
const terms = () => state.items.flatMap((t) => (t.p && KINDS[t.kind].terms ? Object.keys(KINDS[t.kind].terms).map((k) => ({ t, k, ...look.term(state, [t.id, k]) })) : []));
function onScreen(p) { const c = stage.camera, e = stage.scene.getEngine(), r = $("bench").getBoundingClientRect(), q = B.Vector3.Project(V(p[0], p[1] + LIFT, p[2]), B.Matrix.Identity(), stage.scene.getTransformMatrix(), c.viewport.toGlobal(e.getRenderWidth(), e.getRenderHeight())); return [(q.x / e.getRenderWidth()) * r.width + r.left, (q.y / e.getRenderHeight()) * r.height + r.top]; }
const termAt = (e) => { let best = null; for (const x of terms()) { const [a, b] = onScreen(x.at), d = Math.hypot(a - e.clientX, b - e.clientY); if (d < (e.pointerType === "touch" ? 34 : 24) && (!best || d < best.d)) best = { ...x, d }; } return best; };
function rings() { // the terminals show themselves while there are wires about
  for (const n of bits.rings) n.dispose(false, false);
  bits.rings = [];
  if (where !== "table" || trying || !(down?.end || tool === "strippers" || tool === "meter" || state.items.some((t) => t.kind === "wire" && t.ends.some((x) => !x.t)))) return;
  for (const x of terms()) { const plus = /\+|red/.test(KINDS[x.t.kind].terms[x.k][0]), minus = /−|black/.test(KINDS[x.t.kind].terms[x.k][0]), m = T.ball(0.34, V(x.at[0], x.at[1] + LIFT, x.at[2]), T.mat(plus ? "#d62828" : minus ? "#343a40" : "#1c6fd1", { glow: 0.6 }), null); m.isPickable = false; m.renderingGroupId = 1; bits.rings.push(m); }
  stage.wake();
}
/* taken hold of near one end, it is that end which moves; in the middle, the whole wire */
function endNear(t, at) {
  const l = t.ends.map((x, k) => ({ k, d: len(sub(x.t ? look.term(state, x.t).at : x.p, at)) })).sort((a, b) => a.d - b.d);
  return l[0].d < 1.6 || t.ends.some((x) => x.t) ? { k: l[0].k } : null;
}
function endTo(d, e) {
  const t = of(d.wire), x = t.bare[d.end.k] ? termAt(e) : null;
  let p = null;
  if (!x) { const s = surface(e, new Set([t.id])); p = s ? [s.at[0], s.at[1] + 0.15, s.at[2]] : t.ends[d.end.k].p || [0, 0.15, -7]; }
  t.ends[d.end.k] = x ? { t: [x.t.id, x.k] } : { p };
  d.on = x;
  const i = state.items.filter((q) => q.kind === "wire").indexOf(t);
  bits.wires[i]?.dispose(false, false);
  bits.wires[i] = look.wire(state, t, root, i);
  stage.wake();
}
function wireDown(d) {
  const t = of(d.wire), x = d.on;
  settled();
  rings();
  if (x) { click(1500); const other = t.ends[1 - d.end.k], name = `${nameOf(x.t)}: ${KINDS[x.t.kind].terms[x.k][0]}`; return say(`On the ${name}. ${other.t ? "Both ends are joined." : t.bare[1 - d.end.k] ? "Now take the other end to where it goes." : "The other end still needs stripping."}`, "good"); }
  if (!t.bare[d.end.k] && d.near) say("That end still has plastic on it, so it would not make contact. Strip it first with the wire strippers.", "warn");
}

/* ── tape ── */
function stick(h, k) {
  const t = of(h.id);
  if (!t?.p) return;
  const s = seam(state, t, h.at);
  if (!s || s.d > 3.4) return say(s ? "Press nearer to where the two things touch." : `The ${nameOf(t)} is not touching anything. Put it where it goes first.`, "warn");
  const o = of(s.b), was = state.joints.find((x) => x.k === k && [x.a, x.b].includes(t.id) && [x.a, x.b].includes(o.id)), a = was ? of(was.a) : t, b = a === t ? o : t;
  const lies = strip(a, b, s.at, h.at);
  if (!lies) return say("There is nowhere flat beside it for the tape to stick to. Glue would hold it.", "warn");
  // a strip on top of another holds nothing more
  const mid = (q) => q.p[Math.floor(q.p.length / 2)];
  if (was?.strips?.some((q) => len(sub(mid(q), mid(lies))) < 1.1)) return say("There is a strip there already. Put the next one somewhere else along the join.", "warn");
  before();
  const j = join(state, a.id, b.id, k, s.at), { name } = TAPES[k], n = j.at.length;
  (j.strips ||= []).push(lies);
  rub("tape", 0.35);
  const stuck = threaded(state).some((r) => r.how === "free" && [t.id, o.id].includes(r.rod) && [t.id, o.id].includes(r.on)), strong = holds(state, j);
  settled();
  say(stuck ? "That tapes the skewer to the straw, so it cannot turn any more. Take it back if you want it to spin."
    : strong ? `The ${nameOf(t)} is taped to the ${nameOf(o)}${n > 1 ? `, with ${n} strips` : ""}.`
      : `${n === 1 ? "One strip" : `${n} strips`} of ${name}. In all, the tape here holds about ${Math.round(bears(state, j) * 1000)} g when it is shaken, and this is heavier: add more.`, stuck || !strong ? "warn" : "good");
}
/* ── cutting what is on the table: any blade will do, and the one made for the job is named ── */
function slice(h, by) {
  const t = of(h.id), blade_ = BLADES.has(by), uncut = () => blade_ && state.sheet && !state.sheet.off && cuttable().length > 0;
  if (!t) return;
  if (t.kind === "wire") {
    const ends = [0, 1].map((k) => ({ k, d: h.end === k ? 0 : len(sub(look.term(state, t.ends[k].t || ["", ""])?.at || t.ends[k].p || [0, 0, 0], h.at)) })).sort((a, b) => a.d - b.d), { k, d } = ends[0];
    if (d < 1.5 || (!blade_ && !t.bare[k])) {
      if (t.bare[k]) return say("That end is bare already. Press the middle of the wire to cut it in two.");
      before();
      t.bare[k] = true;
      rub("snip", 0.2);
      settled();
      rings();
      const best = blade_ ? " Wire strippers do that without nicking the copper." : "";
      return say(t.bare.every(Boolean) ? `Bright bare copper at both ends. Drag each end to a terminal with your hand.${best}` : `Bare copper. Now the other end.${best}`, "good");
    }
    before();
    const at = [h.at[0], 0.15, h.at[2]], [a, b] = t.ends.map((x) => look.term(state, x.t || ["", ""])?.at || x.p), L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, way = [(b[0] - a[0]) / L, 0, (b[2] - a[2]) / L], end = (s) => ({ p: at.map((v, i) => v + way[i] * 0.4 * s) });
    const two = { ...t, id: newId("wire"), ends: [end(1), t.ends[1]], bare: [false, t.bare[1]] };
    t.ends = [t.ends[0], end(-1)]; t.bare = [t.bare[0], false];
    state.items.push(two);
    rub("snip", 0.15);
    settled();
    rings();
    return say("Cut in two. The new ends need stripping before they will carry a current.", "good");
  }
  if (t.kind === "string" || hung(state, t.id)) {
    const s = t.kind === "string" ? t : hung(state, t.id);
    before();
    rub("snip", 0.15);
    takeAway(s.id, true);
    return say("The string is cut, and taken away. Thread a new one when you want it.", "good");
  }
  // tape or glue, at the place that was pressed
  let best = null;
  for (const j of state.joints) if ((j.a === t.id || j.b === t.id) && (isTape(j.k) || j.k === "glue")) j.at.forEach((q, i) => { const a = of(j.a), d = Math.min(...[q, ...(j.strips?.[i]?.p || [])].map((x) => len(sub(out(a, x), h.at)))); if (d < 1.3 && (!best || d < best.d)) best = { j, i, d }; });
  if (best) {
    const { j, i } = best, other = of(j.a === t.id ? j.b : j.a);
    before();
    j.at.splice(i, 1);
    j.strips?.splice(i, 1);
    if (!j.at.length) state.joints = state.joints.filter((x) => x !== j);
    rub("snip", 0.2);
    settled();
    return say(`${isTape(j.k) ? `The ${TAPES[j.k].name}` : "The glue"} is cut there. ${state.joints.some((x) => [x.a, x.b].includes(t.id) && [x.a, x.b].includes(other.id)) ? `The ${nameOf(t)} is still fixed to the ${nameOf(other)} in other places.` : `The ${nameOf(t)} is free of the ${nameOf(other)}.`}`, "good");
  }
  if (t.tyre) { before(); t.tyre = false; rub("snip", 0.15); settled(); return say("The rubber band is cut off. It has no tyre now.", "good"); }
  if (t.kind !== "card") return say(t.kind === "skewer" || t.kind === "straw" ? `The ${nameOf(t)} need not be cut: things fit on it anywhere along its length.` : `Nothing here will cut a ${nameOf(t)}.`, "warn");
  if (uncut()) { goTo("mat"); return say("Your sheet of card is here, with its lines. Press on a line to cut it.", "good"); }
  if (!blade_) return say("The strippers' jaws are too small for card. Use scissors or a knife on a pencil line.", "warn");
  if (pricked !== t.id) { pricked = t.id; return say("To cut a shape out, draw it on a sheet and press Cut. To push the point through here and make a hole, press again.", "warn"); }
  pricked = null;
  const holes = t.piece.holes.length;
  USE.punch(h);
  if (of(t.id).piece.holes.length > holes) say("The point makes a hole. A punch makes a cleaner one.", "good");
}
let pricked = null;

/* ── the multimeter ── */
let red = null, reading = null; // the terminal the red probe is on; the figure that is showing
function unprobe() { red?.mark.dispose(false, false); red = null; reading?.plane.dispose(); reading = null; stage?.wake(); }
function probe(e) {
  const x = termAt(e);
  if (!x) return say(red ? "Now touch the black probe to another terminal: one of the ringed ones." : "Touch a terminal: one of the ringed ones.", "warn");
  const name = `${nameOf(x.t)}: ${KINDS[x.t.kind].terms[x.k][0]}`, at = V(x.at[0], x.at[1] + LIFT, x.at[2]);
  click(1500);
  if (!red) {
    unprobe();
    red = { end: [x.t.id, x.k], name, mark: T.cyl(0.05, 1.8, at.add(V(0, 0.9, 0)), T.mat("#d62828", { rough: 0.35 }), null, null, 0.5) };
    red.mark.isPickable = false;
    stage.wake();
    return say(`Red is on the ${name}. Now touch the black probe to another terminal.`);
  }
  const [a, b] = [red.end, [x.t.id, x.k]];
  if (a.join() === b.join()) return say("Both probes are on the same terminal. Touch another one.", "warn");
  const keys = state.items.filter((t) => t.kind === "switch" || t.kind === "rocker"), off = flow(state, {}, [a, b]), on = flow(state, Object.fromEntries(keys.map((t) => [t.id, 1])), [a, b]);
  const v = (r) => Math.round((r.volts || 0) * 10) / 10 + 0, from = red.name;
  unprobe();
  reading = T.dial(2.6, 0.9, null);
  reading.plane.position = at.add(V(0, 1.6, 0));
  reading.set(`${v(on).toFixed(1)} V`);
  stage.wake();
  if (off.short || on.short) { reading.set("0.0 V"); return say("Nothing to read: there is a short circuit. The battery's + runs straight to its −. Take one of those wires off.", "warn"); }
  if (!state.items.some((t) => t.kind === "battery")) return say("0 V: there is no battery on the bench, so there is nothing to push the current.", "warn");
  if (keys.length && v(off) !== v(on)) return say(`${v(off)} V with the switch off, and ${v(on)} V with it on, from the ${from} to the ${name}.`, "good");
  if (v(on)) return say(`${v(on)} V from the ${from} to the ${name}.${v(on) < 0 ? " The minus means that red is on the − side: change the probes over." : ""}`, "good");
  say(`0 V from the ${from} to the ${name}. Either a wire joins them, or one of them is cut off from the battery. Follow the wires back, one terminal at a time.`, "warn");
}

/* ── the tools, on the table ── */
function tipTo(at, n = [0, 1, 0]) { if (!held) return; held.setEnabled(true); held.position = V(at[0], at[1] + LIFT, at[2]); void n; }
const USE = {
  mask: (h) => stick(h, "mask"),
  clear: (h) => stick(h, "clear"),
  knife: (h) => slice(h, "knife"),
  scissors: (h) => slice(h, "scissors"),
  strippers: (h) => slice(h, "strippers"),
  scales(h) { // hung from the balance for a moment, and put back where it was
    const t = of(h.id);
    if (!t?.p) return;
    const w = weigh(state, t.id), b = held?.metadata?.balance, set = w.set.map((x) => ({ x, p: x.p })), pull = Math.min(3, w.g / 100); // the spring gives 1 cm for each 100 g
    const mid = t.p, top = extent([t], [0, 1, 0]);
    busy = true;
    for (const n of [...bits.wires, ...bits.strings]) n.setEnabled(false);
    held.setEnabled(true);
    held.position = V(0, 0, 0);
    b.label.setEnabled(true);
    const show = (up, load) => { for (const { x, p } of set) { const n = nodes.get(x.id); if (n) look.seat(n.node, { ...x, p: [p[0], p[1] + up, p[2]] }); } b.set(V(mid[0], top + LIFT + up + 5.6 + pull * load, mid[2]), pull * load, (w.g / 1000) * load); };
    move(0.7, (k) => show(Math.max(0, ease(k) * 2.4 - 1.2), Math.min(1, ease(k) * 2)), () => move(1.3, () => show(1.2, 1), () => move(0.4, (k) => show(1.2 * (1 - k), 1 - k), () => {
      busy = false;
      for (const { x } of set) look.seat(nodes.get(x.id).node, x);
      trim();
      b.label.setEnabled(false);
      pickTool("scales", true);
      stage.wake();
    })));
    const what = `The ${nameOf(t)}${w.set.length > 1 ? `, with the ${w.set.length === 2 ? "other thing" : `${w.set.length - 1} other things`} that came up with it,` : ""} weighs ${w.g} g`;
    say(w.g > 300 ? `${what}. That is off the end of this balance, which goes up to 300 g.` : `${what}: it pulls down with ${w.n} newtons.`, w.g > 300 ? "warn" : "good");
  },
  glue(h) {
    const t = of(h.id);
    if (!t?.p) return;
    const s = seam(state, t, h.at);
    if (!s || s.d > 3.4) return say(s ? "Press nearer to where the two things touch." : `The ${nameOf(t)} is not touching anything. Put it where it goes first.`, "warn");
    before();
    const o = of(s.b), j = join(state, t.id, s.b, "glue", s.at), rods = threaded(state), stuck = rods.some((r) => r.how === "free" && [t.id, o.id].includes(r.rod) && [t.id, o.id].includes(r.on));
    settled();
    say(stuck ? "That glues the skewer to the straw, so it cannot turn any more. Take it back if you want it to spin." : `The ${nameOf(t)} is glued to the ${nameOf(o)}${j.at.length > 1 ? `, with ${j.at.length} blobs` : ""}.`, stuck ? "warn" : "good");
  },
  screwdriver(h) {
    const t = of(h.id);
    if (!t?.p) return;
    const sites = KINDS[t.kind]?.screws, used = state.joints.filter((j) => j.a === t.id && j.k === "screw").flatMap((j) => j.at), spare = sites?.filter((s) => !used.some((u) => len(sub(u, s)) < 0.1)), s = seam(state, t, h.at);
    if (!sites && t.kind !== "card") return say(`There is no hole for a screw in a ${nameOf(t)}. Glue or tape would hold it.`, "warn");
    if (!s || (t.kind === "card" && s.d > 2.5)) return say(`The ${nameOf(t)} is not touching anything there to be screwed to.`, "warn");
    if (sites && !spare.length) return say("Its screws are all in, and tight.");
    const w = t.kind === "card" ? h.at : out(t, spare.reduce((a, b) => (len(sub(out(t, b), h.at)) < len(sub(out(t, a), h.at)) ? b : a)));
    // the thing it goes into is whatever lies under the screw
    const up = turn(t.q, [0, 1, 0]), deep = w.map((v, i) => v - up[i] * 0.4), bite = touches(state, t).find((o) => inside(o, into(o, deep), 0.15));
    if (!bite) return say(`There is nothing under that screw for it to bite into. Put the ${nameOf(t)} flat on some card.`, "warn");
    busy = true;
    const q = T.screw(null, null), tilt = up[1] < -0.5;
    if (tilt) q.rotation.x = Math.PI;
    rub("card", 0.2);
    if (held) { held.rotation.set(tilt ? Math.PI : 0, 0, 0); tipTo(w, up); }
    move(1.1, (k) => { const r = 0.8 * (1 - k); q.position = V(w[0] + up[0] * r, w[1] + LIFT + up[1] * r, w[2] + up[2] * r); q.rotation.y = k * 25; if (held) { held.setEnabled(true); held.position = q.position.add(V(up[0] * 0.05, up[1] * 0.05, up[2] * 0.05)); held.rotation.y = k * 25; } }, () => {
      q.dispose(false, false);
      busy = false;
      if (held) pickTool(tool, true);
      before();
      join(state, t.id, bite.id, "screw", w);
      click(700);
      settled();
      say(`Tight. The ${nameOf(t)} is screwed to the ${nameOf(bite)}.`, "good");
    });
  },
  spanner(h) {
    const t = of(h.id);
    if (!t?.p) return;
    const u = [t, ...touches(state, t)].map((x) => ({ x, u: under(state, x) })).find((x) => x.u);
    if (!u) return say(t.kind === "card" && !t.piece.holes.length ? "A bolt needs a hole to go through. Punch one in each piece first. Glue or tape needs no hole." : "There is no second hole under that one. Lay two pieces hole over hole.", "warn");
    if (state.joints.some((j) => j.k === "bolt" && [j.a, j.b].includes(u.x.id) && [j.a, j.b].includes(u.u.b))) return say("They are bolted together already.");
    before();
    join(state, u.x.id, u.u.b, "bolt", u.u.at);
    click(600);
    settled();
    say("Bolted. They stay together, and one can still turn on the other.", "good");
  },
  punch(h) {
    const t = of(h.id);
    if (t?.kind !== "card") return say("The punch is for card.", "warn");
    const f = facesOf(t)[h.face || 0], l = turn(back(f.q), sub(into(t, h.at), f.o));
    let x = Math.round(l[0] * 2) / 2, z = Math.round(l[2] * 2) / 2;
    const mark = (h.face || 0) === 0 && [...t.piece.marks, ...(Math.abs(l[0]) < 0.9 && Math.abs(l[2]) < 0.9 ? [[0, 0]] : []), ...(roundOf(t) && !t.piece.marks.length ? [[0, 0]] : [])].sort((a, b) => Math.hypot(a[0] - l[0], a[1] - l[2]) - Math.hypot(b[0] - l[0], b[1] - l[2]))[0];
    if (mark && (Math.hypot(mark[0] - l[0], mark[1] - l[2]) < 0.9 || (roundOf(t) && Math.hypot(l[0], l[2]) < 1.4))) [x, z] = mark;
    if (!within(f.poly, [x, z]) || ringDist(f.poly, [x, z]) < 0.35) return say("Too near the edge: the card would tear.", "warn");
    if (t.piece.holes.some((q) => (q.f || 0) === (h.face || 0) && Math.hypot(q.x - x, q.z - z) < 0.5)) return say("There is a hole there already.");
    before();
    t.piece = { ...t.piece, holes: [...t.piece.holes, { x, z, f: h.face || 0 }] };
    click(500);
    settled();
    say(!x && !z ? "A clean hole, right in the middle." : `A clean hole, ${cm(x)} along and ${cm(z)} across from the middle.`, "good");
  },
  folder(h) {
    const t = of(h.id);
    if (t?.kind !== "card") return say("Only card folds.", "warn");
    if (!t.piece.folds.length) return say("There is no fold line on this piece. Draw one right across it before you cut it out.", "warn");
    const i = t.piece.faces[h.face || 0].fold;
    if (i < 0) return say("That is the middle. Press on one of the sides.");
    const from = t.up[i] ? 1 : 0, e = nodes.get(t.id);
    before();
    busy = true;
    rub("card", 0.3);
    move(0.4, (k) => { t.up[i] = from ? 1 - ease(k) || 0.001 : ease(k) || 0.001; e.pose(); }, () => { t.up[i] = !from; busy = false; const set = along(state, t.id); if (Math.abs(lowest(set)) > 0.02) settle(state, set); settled(); say(t.up.every(Boolean) ? "Every side is folded up." : from ? "Flat again." : "Folded up."); });
  },
  band(h) {
    const t = of(h.id);
    if (!t || !roundOf(t)) return say("A rubber band needs something round to sit on.", "warn");
    if (t.tyre) return say("It has one already.");
    before();
    t.tyre = true;
    settled();
    say("Now it has a tyre, and it will grip.", "good");
  },
  string(h) {
    const t = of(h.id), n = threading.length, want = !n ? "spool" : "pulley";
    if (!t?.p) return;
    if (n && (t.kind === "hook" || t.kind === "hook2")) {
      if (n < 2) return say("The string has to go over a pulley before it comes down to the hook.", "warn");
      if (hung(state, t.id)) return say("That hook has a string already.", "warn");
      before();
      state.items = state.items.filter((x) => !(x.kind === "string" && x.path.some((id) => id === t.id || id === threading[0])));
      state.items.push({ id: newId("string"), kind: "string", path: [...threading, t.id], drop: 5 });
      threading = [];
      settled();
      pickTool("hand", true);
      return say("Threaded. The hook hangs from the pulley.", "good");
    }
    if (t.kind !== want) return say(n ? "Next, tap the pulley, or the hook to finish." : "Start at the spool: tap it.", "warn");
    if (threading.includes(t.id)) return;
    threading.push(t.id);
    say(n ? "Over the pulley. Now tap the hook." : "Tied to the spool. Now tap the pulley.", "good");
  },
};

/* ── the pointer ── */
function pointerDown(e) {
  if (!stage || e.button > 0 || busy || trying) return;
  const hold = (d) => { down = d; stage.hold(true); };
  if (where === "mat") {
    const p = sheetPoint(e), touch = e.pointerType === "touch";
    if (!p) return;
    if (tool === "knife" || tool === "scissors") {
      const q = state.sheet.off ? null : lineAt(p, touch), o = !q && topAt(loose(), p);
      if (o) return hold({ flat: o.id, dx: p[0] - o.x, dz: p[1] - o.z, x: e.clientX, y: e.clientY });
      if (state.sheet.off) return noSheet();
      hold({ cut: true });
      if (!q) return say(state.sheet.strokes.length ? "There is no line to cut there. Press on one of your pencil lines." : "Draw something first: the blade follows your pencil lines.", "warn");
      if (!blade && splits(q) && !(warned && same(warned, q.p))) { warned = q.p; hot = q.p; drafting.paint(); return say("That line is inside the shape: leave it, and it can be folded. Cut it, and the shape comes apart. Press it again to cut it.", "warn"); }
      return cutAlong(q);
    }
    if (tool === "hand" && !drafting.grips(p)) {
      const o = topAt(loose(), p, touch ? 0.5 : 0.15);
      if (o) return hold({ flat: o.id, dx: p[0] - o.x, dz: p[1] - o.z, x: e.clientX, y: e.clientY });
      if (chosen) choose(null);
      if (loose().length || state.sheet.off) return;
    }
    if (state.sheet.off && ["pencil", "compass", "eraser"].includes(tool)) return noSheet();
    if (!drawing && !blade) { const was = snap(); if (drafting.down(p, tool, touch)) { if (tool !== "hand") { past.push(was); } hold({ draft: true, was }); lookThrough(e); } }
    return;
  }
  if (tool === "tape") { const s = surface(e, null); if (s) hold({ tape: s.at }); return; }
  if (tool === "meter") { hold({ used: true }); return probe(e); }
  const h = pointed(e);
  if (!h) { if (picked && tool === "hand") { picked = null; glow(); drawKeys(); } return; }
  if (tool !== "hand") { hold({ used: true }); if (e.pointerType === "touch") tipTo(h.at); return USE[tool]?.(h); }
  const t = of(h.id);
  if (t.kind === "wire") return hold({ wire: t.id, end: h.end === undefined ? endNear(t, h.at) : { k: h.end }, x: e.clientX, y: e.clientY });
  if (t.kind === "string" || hung(state, t.id)) { picked = t.kind === "string" ? t.id : hung(state, t.id).id; drawKeys(); return say("The string, and the hook on it. Press the cross to take the string off."); }
  hold({ grab: t.id, at: h.at, x: e.clientX, y: e.clientY });
}
function noSheet() { say("There is no sheet on the mat. Choose one to draw on.", "warn"); if ($("stuffbox").hidden) openFly("stuff"); }
let frame = 0, lastMove = null;
function pointerMove(e) {
  if (!stage) return;
  lastMove = e;
  if (frame) return;
  frame = requestAnimationFrame(() => { frame = 0; moved(lastMove); lookThrough(lastMove); });
}
function moved(e) {
  followTool(e);
  if (!down) { if (where === "mat" && (tool === "knife" || tool === "scissors") && !blade && e.pointerType !== "touch") { const p = sheetPoint(e), q = p && e.target === $("bench") ? lineAt(p) : null; if ((q?.p || null) !== hot) { hot = q?.p || null; drafting.paint(); } } return; }
  if (down.cut) { const p = sheetPoint(e), q = p && blade && lineAt(p); if (q && !splits(q)) cutAlong(q); return; } // drawn over the lines, they are cut one after the other
  if (down.flat) { const p = sheetPoint(e); if (p && (down.going || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5)) slide(down, p); $("parts").classList.toggle("is-home", !!down.going && overRail(e)); return; }
  if (down.draft) { const p = sheetPoint(e); if (p) drafting.move(p); if (tool === "compass") held?.setEnabled(false); return; }
  if (down.tape) { const s = surface(e, null); if (s) { down.to = s.at; down.line?.dispose(false, false); const [a, b] = [down.tape, s.at]; down.line = T.tube([V(a[0], a[1] + LIFT + 0.1, a[2]), V(b[0], b[1] + LIFT + 0.1, b[2])], 0.1, T.mat("#ffd43b", { rough: 0.4 }), null, null); down.line.isPickable = false; say(`The tape says ${cm(len(sub(a, b)))}.`); stage.wake(); } return; }
  if (down.grab && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { const t = of(down.grab); down = { ...down, grab: null, ...lift(t, e, down.at) }; if (picked !== t.id) { picked = t.id; glow(); drawKeys(); } }
  if (down.carry) { $("parts").classList.toggle("is-home", overRail(e)); return carryTo(down, e); }
  if (down.wire && down.end && (down.going || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6)) { if (!down.going) { before(); down.going = true; rings(); } down.near = !!termAt(e); return endTo(down, e); }
  if (down.wire && !down.end && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { // a loose wire, moved bodily
    const t = of(down.wire), s = surface(e, new Set([t.id]));
    if (!s || t.ends.some((x) => x.t)) return;
    if (!down.going) { before(); down.going = true; }
    const [a, b] = t.ends.map((x) => x.p), m = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
    t.ends = t.ends.map((x) => ({ p: [x.p[0] - m[0] + s.at[0], 0.15, x.p[2] - m[1] + s.at[2]] }));
    trim(); stage.wake();
  }
}
const overRail = (e) => !!document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".cb-rail--left, .cb-fly");
function pointerUp(e) {
  if (frame) { cancelAnimationFrame(frame); frame = 0; if (down) moved(lastMove); }
  if (!down) return;
  const d = down;
  down = null;
  stage.hold(false);
  $("parts").classList.remove("is-home");
  glass?.hide();
  if (d.flat) { setDown(d, e); if (d.wide) refit(); }
  if (d.draft) { drafting.up(); if (past.length && past[past.length - 1] === snap()) past.pop(); drawKeys(); }
  if (d.tape) { d.line?.dispose(false, false); stage.wake(); }
  if (d.grab) { picked = picked === d.grab ? null : d.grab; glow(); drawKeys(); const t = of(d.grab); if (picked) say(`The ${nameOf(t)}. Turn it, tip it over, or take it away with the keys below.`); }
  if (d.carry) { if (overRail(e) || e.type === "pointercancel") return e.type === "pointercancel" ? undo() : takeAway(d.carry.id, true); carryTo(d, e, true); putDown(d); if (Math.max(...state.items.filter((t) => t.p).map((t) => t.p[1])) > framed + 4) refit(); }
  if (d.wire) { if (d.going && d.end) { endTo(d, e); wireDown(d); } else if (d.going) settled(); else { picked = d.wire; drawKeys(); say("A wire. Drag its bare ends to the terminals, or press the cross to take it away."); } rings(); }
}
/* the tool in the hand goes where the pointer is */
function followTool(e) {
  if (!held || blade || busy) return;
  const on = e.pointerType !== "touch" && (e.target === $("bench") || (!!down && !down.carry)) && !trying;
  held.setEnabled(on);
  if (!on) return;
  if (tool === "hand") for (const m of held.getChildMeshes()) m.visibility = down ? 0.35 : 1; // what is being carried is not to be hidden behind it
  if (where === "mat") { const p = sheetPoint(e); if (p) held.position.set(p[0], LIFT + CARD, p[1]); } else { const s = pointed(e) || surface(e, null); if (s) held.position.set(s.at[0], s.at[1] + LIFT, s.at[2]); }
  stage.wake();
}

/* ── picking tools and parts up ── */
function pickTool(id, quiet = false) {
  if (INSTRUMENTS.includes(id)) { if (where !== "mat") goTo("mat"); drafting.toggle(id); if (!["pencil", "marker", "compass", "eraser", "tape"].includes(tool)) pickTool("pencil", true); drawTray(); return; }
  tool = id;
  unprobe();
  threading = id === "string" ? threading : [];
  pricked = null;
  // a blade is for the card, unless there is something on the table that it might be wanted for
  const here = BLADES.has(id) && where === "table" && state.items.some((t) => t.kind === "wire" || t.kind === "string" || t.tyre || state.joints.length);
  if (MAT_TOOLS.has(id) && !here) goTo("mat"); else if (here) goTo("table"); else if (id !== "hand" && id !== "tape") goTo("table");
  held?.dispose(false, false);
  held = id === "string" ? T.group("string") : id === "band" ? T.group("band") : T.tool(id, null);
  if (id === "band") { const m = T.thing({ id: "band", kind: "gear8" }, null); m.node.dispose(false, false); }
  held.setEnabled(false);
  if (id !== "hand" && picked) { picked = null; glow(); }
  hot = null;
  $("bench").style.cursor = id === "string" || id === "band" ? "crosshair" : "none";
  drawTray();
  drawKeys();
  rings();
  if (!quiet) say(where === "mat" && id === "hand" ? (loose().length ? "Your hand pushes out what you have cut, slides it about and stacks it." : "Your hand moves the instruments about. Turn them by their orange knobs.") : here ? BLADE_SAY : TOOL_SAY[id]);
}
const START = { mini: LIE, prop: LIE, prop2: LIE, gear8: LIE, gear16: LIE, gear24: LIE, gear40: LIE, spool: LIE, hook: about([1, 0, 0], HALF), hook2: about([1, 0, 0], HALF) };
/* where a loose wire is laid: in front of everything, or a wide piece of card would hide it */
function wireRow(k) {
  const front = Math.min(-4.7, ...state.items.filter((t) => t.p && Math.abs(t.p[0]) - reach(t) < 4.5).map((t) => -extent([t], [0, 0, -1])));
  return Math.max(-11.5, front - 0.8 - (k % 4) * (front < -4.8 ? 0.9 : 1.2));
}
function newPart(kind) {
  if (kind === "wire") {
    const k = state.items.filter((t) => t.kind === "wire").length, z = wireRow(k);
    return { id: newId("wire"), kind, hex: T.WIRES[k % T.WIRES.length], ends: [{ p: [-4, 0.15, z] }, { p: [4, 0.15, z] }], bare: [false, false] };
  }
  const t = { id: newId(kind), kind, p: [0, 0, 0], q: START[kind] || STILL };
  return t;
}
function addPart(kind) { // pressed, not dragged: it is put in a free place
  if (kind === "band" || kind === "string") return pickTool(kind);
  goTo("table");
  if (tool !== "hand") pickTool("hand", true);
  before();
  const t = newPart(kind);
  if (t.p) { const [x, z] = room(state, reach(t)); t.p = [Math.round(x * 2) / 2, 0, Math.round(z * 2) / 2]; state.items.push(t); settle(state, [t]); picked = t.id; } else state.items.push(t);
  settled();
  rings();
  say(kind === "wire" ? "A wire, still in its plastic. Strip both ends, then drag them to the terminals." : `A ${nameOf(t)}. Drag it to where you want it.`);
}
/* folded by hand: every side at once */
function foldAll() {
  const t = of(picked), e = nodes.get(t.id), to = !t.up.every(Boolean), from = t.up.map(Boolean);
  if (busy) return;
  before();
  busy = true;
  rub("card", 0.35);
  move(0.45, (k) => { t.up = from.map((u) => (u === to ? u : to ? ease(k) || 0.001 : 1 - ease(k) || 0.001)); e.pose(); }, () => { t.up = from.map(() => to); busy = false; const set = along(state, t.id); if (Math.abs(lowest(set)) > 0.02) settle(state, set); settled(); say(to ? "Every side is folded up. The folder does one side at a time." : "Flat again.", "good"); });
}
function takeAway(id, quiet = false) {
  const t = of(id);
  if (!t) return;
  if (!quiet) before();
  const gone = new Set([id]), row = Math.min(-6.5, wireRow(1));
  for (const s of state.items) if (s.kind === "string" && s.path.includes(id)) gone.add(s.id);
  if (t.kind === "string") { const h = of(t.path[t.path.length - 1]); if (h) { h.q = START.hook; const [x, z] = room(state, 1.5); h.p = [x, 0, z]; settle(state, [h]); } }
  for (const w of state.items) if (w.kind === "wire") w.ends = w.ends.map((x) => (x.t && x.t[0] === id ? { p: [out(t, KINDS[t.kind].terms[x.t[1]][1])[0], 0.15, row] } : x));
  state.items = state.items.filter((x) => !gone.has(x.id));
  state.joints = state.joints.filter((j) => !gone.has(j.a) && !gone.has(j.b));
  picked = null;
  settled();
  rings();
  say(`The ${t.kind === "wire" ? "wire" : t.kind === "string" ? "string" : nameOf(t)} is put away.`);
}
function turnPicked(axis, a) {
  const t = of(picked);
  if (!t?.p || busy) return;
  before();
  const set = along(state, t.id, axis[1] === 1), at = [...t.p], from = set.map((x) => ({ p: x.p, q: x.q }));
  const wide = set.length > 1 ? set.reduce((m, x) => [m[0] + x.p[0] / set.length, m[1] + x.p[1] / set.length, m[2] + x.p[2] / set.length], [0, 0, 0]) : at;
  busy = true;
  for (const n of [...bits.wires, ...bits.strings]) n.setEnabled(false);
  move(0.35, (k) => { set.forEach((x, i) => { x.p = from[i].p; x.q = from[i].q; }); spin(set, axis[1] === 1 ? at : wide, about(axis, a * ease(k))); if (axis[1] !== 1) shift(set, [0, Math.max(0, -lowest(set)), 0]); for (const x of set) look.seat(nodes.get(x.id).node, x); }, () => {
    busy = false;
    const s = threaded(state).some((r) => set.some((x) => x.id === r.rod) !== set.some((x) => x.id === r.on));
    if (!s) settle(state, set);
    settled();
  });
}
function copyPicked() {
  const t = of(picked);
  if (t?.kind !== "card") return;
  before();
  const c = { id: newId("card"), kind: "card", piece: t.piece, up: t.piece.folds.map(() => false), q: STILL, p: [0, 0, 0] }, [x, z] = room(state, reach(c));
  c.p = [Math.round(x * 2) / 2, 0, Math.round(z * 2) / 2];
  state.items.push(c);
  settle(state, [c]);
  picked = c.id;
  settled();
  say("You drew round it and cut out another just the same.", "good");
}
function pullApart() {
  const t = of(picked), n = state.joints.length;
  before();
  state.joints = state.joints.filter((j) => j.a !== t.id && j.b !== t.id);
  if (state.joints.length === n) { past.pop(); return say("Nothing is fixed to it."); }
  settled();
  say(`The ${nameOf(t)} is free again.`);
}
function undo() {
  const was = past.pop();
  if (!was || busy || blade) return say("There is nothing to take back.");
  const shown = JSON.stringify(state.sheet), lay = loose().length, stood = state.items.length;
  Object.assign(state, JSON.parse(was));
  const back = loose().length > lay && state.items.length < stood ? "mat" : loose().length < lay && state.items.length > stood ? "table" : where; // cut-outs that went from one to the other
  picked = null;
  lines = null;
  keep();
  if (!flat(chosen)) chosen = null;
  drafting.repin();
  if (back !== where) goTo(back);
  else if (where === "mat" && shown !== JSON.stringify(state.sheet)) { state.sheet ||= page(); if (sheet && state.sheet.stuff === JSON.parse(shown)?.stuff && !!state.sheet.off === !!JSON.parse(shown)?.off) { drafting.paint(); layFlats(); } else build(); }
  sync();
  rings();
  drawKeys();
  maps.follow();
  say("Taken back.");
}

/* ── trying it out ── */
/* on an upright phone the hurdles would lie over the road */
const narrowly = () => { if (window.innerWidth < 760 && !$("help").classList.contains("is-shut")) $("help").querySelector(".cb-rail__tab").click(); };
function tryOut() {
  if (trying) return leave();
  const s = study(state);
  if (!s.type) return say(s.why[0], "warn");
  goTo("table");
  trying = true;
  picked = null;
  shutFlies();
  held?.setEnabled(false);
  document.querySelector(".cb").classList.add("is-driving");
  $("console").hidden = false;
  if (["truck", "robot", "drone"].includes(s.type)) { floor.setEnabled(false); raise(false); }
  narrowly();
  // only what is being tried stays on the table
  if (s.set) { const on = new Set(s.set.map((t) => t.id)); if (s.hook) on.add(s.hook.id); for (const [id, e] of nodes) if (!on.has(id)) e.node.setEnabled(false); state.items.filter((t) => t.kind === "wire").forEach((t, i) => { if (!t.ends.every((x) => x.t && on.has(x.t[0]))) bits.wires[i].setEnabled(false); }); }
  glow();
  rings();
  trial.go("course");
  trial.start(s);
  drawKeys();
  refit();
}
function leave() {
  trial.stop();
  course.stop();
  trying = false;
  document.querySelector(".cb").classList.remove("is-driving");
  $("console").hidden = true;
  floor.setEnabled(true);
  raise();
  redraw();
  drawKeys();
  refit();
  rings();
  say("Back at the bench. Change whatever you like and try it again.");
}
function redraw() { for (const e of nodes.values()) e.node.dispose(false, false); nodes.clear(); sync(); codeKey(); }

/* ── the keys ── */
let keyList = [];
function drawKeys() {
  if (!stage || !trial) return;
  const t = picked && of(picked), card = t?.kind === "card", tied = t && state.joints.some((j) => j.a === t.id || j.b === t.id);
  const at = trying ? null : where;
  for (const [id, place] of [["toplan", "plan"], ["mat", "mat"], ["table", "table"]]) $(id).setAttribute("aria-pressed", String(at === place));
  keyList = where === "plan" && !trying ? board.keys() : trying ? [...trial.keys(), { id: "leave", icon: UI.close, name: "Back to the bench", press: leave }]
    : where === "mat" ? [
      ...(flat(chosen) ? [
        { id: "turn", icon: UI.rotateRight, name: "Turn it 15°", press: turnFlat }, { id: "tip", icon: UI.reflectX, name: "Flip it over", press: flipFlat }, { id: "copy", icon: UI.copy, name: "Make another the same", press: copyFlat },
        { id: "pile", icon: UI.layers, name: "Stack all of this shape here", press: pile }, { id: "round", icon: UI.draw, name: "Draw round it on the sheet under it", press: drawRound },
        { id: "away", icon: UI.trash, name: "Throw this piece away", press: dropFlat },
      ] : state.sheet?.gone.length ? [{ id: "bin", icon: UI.trash, name: "Throw away what is left of the sheet", press: binRest }] : []),
      ...(state.plan && !flat(chosen) ? [{ id: "check", icon: UI.check, name: "Check it against the plan", press: () => drafting.look() }, { id: "ghost", icon: UI.bulb, name: "Show the plan faintly on the card", pressed: drafting.ghost, press() { drafting.showGhost(); drawKeys(); } }, { id: "carbon", icon: UI.draw, name: "Trace the plan on to the sheet", press: carbon }] : []),
      { id: "glass", icon: UI.zoomIn, name: "Magnifying glass over the scales", pressed: magnify, press() { magnify = !magnify; try { localStorage.setItem("maker-glass", magnify ? "on" : "off"); } catch { /* not kept */ } glass.hide(); drawKeys(); say(magnify ? "The magnifying glass comes out when you are near a scale." : "The magnifying glass is put away."); } },
      { id: "undo", icon: UI.undo, name: "Take it back", press: undo, off: !past.length },
      { id: "sheet", icon: UI.doc, name: "A new sheet: carton, cardboard or art board", press: () => openFly("stuff") },
    ] : [
      ...(t?.p ? [
        { id: "turn", icon: UI.rotateRight, name: "Turn it round", press: () => turnPicked([0, 1, 0], Math.PI / 4) }, { id: "tip", icon: UI.reflectX, name: "Tip it over, away from you", press: () => turnPicked([1, 0, 0], HALF) }, { id: "roll", icon: UI.reflectY, name: "Tip it over, sideways", press: () => turnPicked([0, 0, 1], -HALF) },
        ...(card && t.piece.folds.length ? [{ id: "folds", icon: UI.box, name: t.up.every(Boolean) ? "Open it out flat" : "Fold its sides up", press: foldAll }] : []),
        ...(card ? [{ id: "copy", icon: UI.copy, name: "Cut another the same", press: copyPicked }, ...(tied ? [] : [{ id: "flat", icon: UI.draw, name: "Lay it on the sheet, to draw round it", press: backToMat }])] : []), ...(tied ? [{ id: "apart", icon: UI.crossBadge, name: "Pull it free of what it is fixed to", press: pullApart }] : []),
      ] : []),
      ...(t ? [{ id: "away", icon: UI.close, name: "Put it away", press: () => takeAway(picked) }] : []),
      { id: "undo", icon: UI.undo, name: "Take it back", press: undo, off: !past.length },
      { id: "try", icon: UI.play, name: "Try it out", press: tryOut },
    ];
  $("keys").innerHTML = keyList.map((q) => `<button type="button" class="pp-plain cb-key" id="${q.id}" data-key="${q.id}" aria-label="${q.name}" data-tip="${q.name}"${q.pressed !== undefined ? ` aria-pressed="${q.pressed}"` : ""}${q.off ? " disabled" : ""}>${q.icon(24)}</button>`).join("");
}
$("keys").addEventListener("click", (e) => { const b = e.target.closest("[data-key]"); if (b && !b.disabled) keyList.find((q) => q.id === b.dataset.key)?.press(); });
/* ── Plan, Cut, Build ── */
$("toplan").addEventListener("click", () => { if (!board || busy || blade || drawing) return; shutFlies(); if (where === "plan") return; pickTool("hand", true); goTo("plan"); board.say(); });
$("mat").addEventListener("click", () => { if (!board || busy || blade || drawing || where === "mat") return; shutFlies(); pickTool("pencil"); });
$("table").addEventListener("click", () => {
  if (!board || busy || blade || drawing || where === "table") return;
  shutFlies();
  const selected = where === "mat" && flat(chosen)?.id, cutOut = where === "mat" && loose().length;
  pickTool("hand", true);
  if (cutOut) { before(); const n = carry(loose().map((o) => o.id), selected); return say(n > 1 ? `${n} pieces are on the table. Anything you stacked is still stacked.` : "It is on the table. Drag it, or tap it to turn it.", "good"); }
  goTo("table");
  say(state.items.length ? "These are your pieces. Drag them, or tap one to turn it." : "The table is clear. Cut something out, or take a part.");
});
$("tocard").addEventListener("click", () => { if (board && where === "plan" && !busy) toCard(); });
$("view").addEventListener("click", () => board?.fit());
/* stuff: what it is made of; same: with the lines that are on this one drawn on it too */
function newSheet(stuff = state.sheet?.stuff || "carton", same = false) {
  if (blade || drawing || busy) return;
  before();
  const was = state.sheet || page(), kept = was.loose;
  for (const o of kept) o.home = false;
  state.sheet = { ...page(stuff, kept), strokes: same ? was.strokes : [] };
  lines = null; hot = null; chosen = null;
  keep();
  rub("card", 0.3);
  if (where === "mat") { build(); if (tool === "hand" && !kept.length) pickTool("pencil", true); drawKeys(); refit(); } else pickTool("pencil", true);
  const { say: name } = STUFF[stuff];
  say(same ? `Your drawing is copied on to ${name}. Cut it out again.` : `A clean sheet of ${name}, 21 by 17.4 cm.${kept.length ? " Slide a cut-out on to it to draw round it." : ""}`);
}
/* a piece to draw, chosen from a picture map */
function choosePlan(project, piece) {
  state.plan = project && !(state.plan?.project === project && state.plan.piece === piece) ? { project, piece } : null;
  keep();
  if (where === "plan") { board.draw(); return state.plan && say("Its outline shows faintly on the board. Draw it there, then check it with the tick key."); }
  if (!state.plan) { if (where === "mat") drafting.plan(null); drawKeys(); return; }
  const fresh = !!state.sheet?.gone.length;
  if (fresh) newSheet();
  const off = fresh ? clearSheet() : "";
  if (where === "mat") drafting.plan(maps.pieceOf(state.plan)); else pickTool("pencil", true);
  drawKeys();
  say(`Draw it from its plan: put the ruler on the card and run the pencil along its edge. The bulb key shows it faintly on the card.${off}`);
}

/* ── the rail and its flyouts ── */
const slot = (id, name, kind) => `<div class="cb-slot"><button type="button" class="pp-plain cb-part" data-${kind}="${id}" aria-label="${name}" aria-pressed="false"><img alt="" draggable="false" /></button><span class="cb-value" aria-hidden="true">${name}</span></div>`;
const SHEETS = ["A clean sheet", "The same drawing, on"].map((t) => [t, Object.entries(STUFF).map(([id, q]) => [id, q.name])]);
for (const [id, name, groups, kind] of [["toolbox", "Tools", TOOLS, "tool"], ["partbox", "Parts", PARTS, "part"], ["stuffbox", "Sheets", SHEETS, "stuff"]]) {
  const fly = document.createElement("div");
  fly.id = id;
  fly.className = "cb-fly pp-receipt mk-fly";
  fly.hidden = true;
  fly.innerHTML = `<div class="pp-receipt__paper mk-flypaper" role="toolbar" aria-label="${name}">${groups.map(([title, list]) => `<section><h2>${title}</h2><div class="mk-flyrow">${list.map(([q, n]) => slot(q, n, kind)).join("")}</div></section>`).join("")}</div>`;
  document.querySelector(".cb").append(fly);
}
const FLY = { tools: "toolbox", parts: "partbox", stuff: "stuffbox" };
function shutFlies() { for (const [k, id] of Object.entries(FLY)) { $(id).hidden = true; document.querySelector(`[data-fly="${k}"]`).setAttribute("aria-expanded", "false"); } }
function openFly(k) {
  const fly = $(FLY[k]), opening = fly.hidden;
  shutFlies();
  if (!opening) return;
  const key = document.querySelector(`[data-fly="${k}"]`), rail = $("parts").querySelector(".pp-receipt").getBoundingClientRect(), row = key.getBoundingClientRect();
  if (k === "stuff") fly.querySelectorAll("section")[1].hidden = !state.sheet?.strokes.length; // nothing to copy
  fly.hidden = false;
  key.setAttribute("aria-expanded", "true");
  const size = fly.getBoundingClientRect(), narrow = window.innerWidth < 760;
  fly.style.left = `${Math.round(narrow ? Math.max(6, (window.innerWidth - size.width) / 2) : rail.right + 8)}px`;
  fly.style.top = `${Math.round(Math.max(8, Math.min(narrow ? rail.bottom + 6 : row.top - 10, window.innerHeight - size.height - 8)))}px`;
  paintFly(k);
}
function drawTray() {
  const name = TOOLS.flatMap((g) => g[1]).find(([id]) => id === tool);
  for (const b of document.querySelectorAll("[data-tool]")) b.setAttribute("aria-pressed", String(INSTRUMENTS.includes(b.dataset.tool) ? !!drafting.isOut(b.dataset.tool) : b.dataset.tool === tool));
  const key = document.querySelector('[data-fly="tools"]');
  key.setAttribute("aria-pressed", String(!!name));
  key.setAttribute("aria-label", name ? `Tools. In your hand: ${name[1].toLowerCase()}` : "Tools");
  key.dataset.tip = key.getAttribute("aria-label");
  const src = name && pics.get(name[0]);
  key.querySelector("img").src = src || pics.get("tools") || "";
}
$("tray").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || !T) return;
  if (b.dataset.fly) return openFly(b.dataset.fly);
  shutFlies();
  if (trying) leave();
  if (b.dataset.tool) pickTool(b.dataset.tool);
});
$("toolbox").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (!b || !T) return; if (trying) leave(); pickTool(b.dataset.tool); if (!INSTRUMENTS.includes(b.dataset.tool)) shutFlies(); });
$("stuffbox").addEventListener("click", (e) => { const b = e.target.closest("[data-stuff]"); if (!b || !T) return; if (trying) leave(); shutFlies(); newSheet(b.dataset.stuff, b.closest("section") !== $("stuffbox").querySelector("section")); });
/* a part is dragged out on to the table, or pressed to have it put there */
let out_ = null;
$("partbox").addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-part]"); if (b && e.button <= 0 && T) { out_ = { kind: b.dataset.part, x: e.clientX, y: e.clientY, img: b.querySelector("img") }; } });
$("partbox").addEventListener("gotpointercapture", (e) => e.target.releasePointerCapture(e.pointerId));
$("partbox").addEventListener("click", (e) => { const b = e.target.closest("[data-part]"); if (!b || !T || out_?.gone) return; if (trying) leave(); addPart(b.dataset.part); if (window.innerWidth < 760 || ["band", "string"].includes(b.dataset.part)) shutFlies(); });
window.addEventListener("pointermove", (e) => {
  if (!out_) return;
  if (!out_.gone) {
    if (Math.hypot(e.clientX - out_.x, e.clientY - out_.y) < 10) return;
    out_.gone = true;
    out_.ghost = out_.img.cloneNode();
    out_.ghost.className = "cb-ghost";
    document.body.append(out_.ghost);
  }
  out_.ghost.style.left = `${e.clientX}px`; out_.ghost.style.top = `${e.clientY}px`;
  if (down || document.elementFromPoint(e.clientX, e.clientY) !== $("bench")) return;
  // over the table: it is a real one now
  out_.ghost.remove();
  const { kind } = out_;
  out_ = null;
  if (window.innerWidth < 760) shutFlies();
  if (trying) leave();
  if (kind === "band" || kind === "string" || kind === "wire") { addPart(kind); return; }
  goTo("table");
  if (tool !== "hand") pickTool("hand", true);
  before();
  const t = newPart(kind);
  state.items.push(t);
  picked = t.id;
  sync();
  drawKeys();
  down = { carry: t, set: [t], home: [{ p: t.p, q: t.q }], off: [0, 0, 0] };
  stage.hold(true);
  carryTo(down, e);
});
for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, () => { out_?.ghost?.remove(); setTimeout(() => { out_ = null; }, 0); }); // (after the click that follows)
document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".cb-fly, #tray, .cb-stage, #keys")) shutFlies(); else if (e.target === $("bench") && window.innerWidth < 760) shutFlies(); });

/* their pictures: the rail's at once, a flyout's when it is first opened */
const pics = new Map(), painting = new Set();
const FAR = { eraser: [1.7, 7], tape: [1.6, 8], pencil: [3.8, 13], compass: [3.8, 13], marker: [3.2, 11.5], screwdriver: [4.4, 15], spanner: [2.2, 13], folder: [2.8, 10], punch: [3, 10.5], scissors: [2.6, 10], knife: [3, 11], glue: [3, 11.5], mask: [2.7, 10], clear: [2.7, 10], meter: [2.8, 12], scales: [2.8, 10.5], strippers: [3, 11.5] };
function sample(id) {
  if (id === "tools") return { build: (n) => { for (const [q, x, a] of [["screwdriver", -2.4, 0.5], ["scissors", 1.2, 0.45], ["pencil", 3.4, 0.2]]) { const g = T.group("g", n, V(x, 0, 0)); T.tool(q, g); g.rotation.z = a; } }, up: 3.6, radius: 15, beta: 1.15 };
  if (id === "partsbox") return { build: (n) => { for (const [kind, p] of [["gear24", [-1.7, 1.5, 0]], ["motor", [1.7, 1, 0.4]], ["battery", [0.6, 0.6, -2.6]]]) { const t = { id: kind, kind, p, q: about([0, 1, 0], kind === "battery" ? 0.2 : kind === "motor" ? 2.4 : 0.25) }; look.seat(T.thing(t, n).node, t); } }, up: 1, radius: 11, beta: 1 };
  if (id.startsWith("stuff-")) return { build: (n) => { const q = id.slice(6), s = T.thing({ id, kind: "card", piece: { faces: [{ poly: [[-3, -2.2], [3, -2.2], [3, 2.2], [-3, 2.2]], up: -1, fold: -1 }], folds: [], cutouts: [], holes: [], marks: [], stuff: q }, up: [] }, n).node; s.rotation.y = 0.35; }, up: 0, radius: 9, beta: 0.75 };
  if (id === "sheet") return { build: (n) => { const b = T.box(9, 0.35, 7, V(0, 0, 0), T.mat("#b58a5c", { rough: 0.95 }), n); b.rotation.y = 0.4; T.box(5, 0.02, 0.1, V(0.4, 0.2, 0.6), T.mat("#3a3634"), b); T.box(0.1, 0.02, 4, V(-2, 0.2, 0), T.mat("#3a3634"), b); T.box(5, 0.02, 0.1, V(0.4, 0.2, -1.4), T.mat("#3a3634"), b); }, up: 0, radius: 13, beta: 0.7 };
  if (id === "hand") return { build: (n) => { T.tool(id, n).position = V(-1.3, 0, 2.6); }, up: 1, radius: 9, beta: 0.55 };
  if (INSTRUMENTS.includes(id)) return { build: (n) => { const q = T.instrument(id, n).node; if (id === "ruler") { q.rotation.y = -0.5; q.scaling.setAll(0.62); } if (id === "protractor") q.position.z = -2.4; }, up: 0, radius: id === "ruler" ? 15 : id === "french" ? 12 : 14, beta: 0.2 };
  if (FAR[id]) return { build: (n) => { T.tool(id, n); }, up: FAR[id][0], radius: FAR[id][1], beta: 1.15 };
  if (id === "band") return { build: (n) => { const q = T.group("q", n); q.rotation.x = -1; T.tube(Array.from({ length: 41 }, (_, i) => V(Math.cos((i / 20) * Math.PI) * 1.9, Math.sin((i / 20) * Math.PI) * 1.9, 0)), 0.24, T.mat("#222226", { rough: 0.85 }), q, null, 10); }, up: 0, radius: 8, beta: 1 };
  if (id === "wire") return { build: (n) => { look.wire({ items: [] }, { id: "w", kind: "wire", hex: "#d62828", ends: [{ p: [-3, 0, -0.6] }, { p: [3, 0, 0.6] }], bare: [true, true] }, n); }, up: 0, radius: 9, beta: 0.7 };
  if (id === "string") return { build: (n) => { T.tube(Array.from({ length: 160 }, (_, i) => V(Math.cos(i * 0.5) * (1.3 + (i % 7) * 0.05), Math.sin(i * 0.13) * 0.6, Math.sin(i * 0.5) * 1.3)), 0.1, T.string(), n, null, 6); }, up: 0, radius: 6.5, beta: 1 };
  const lie = { skewer: about([0, 1, 0], 0.9), straw: about([0, 1, 0], 0.9), motor: about([0, 1, 0], 2.4), battery: about([0, 1, 0], 0.5), rocker: about([1, 0, 0], -0.5), pulley: about([0, 1, 0], 0.4) };
  const t = { id, kind: id, p: [0, 0, 0], q: lie[id] || STILL };
  return { build: (n) => { look.seat(T.thing(t, n).node, t); }, up: id === "hook" ? 0.6 : id === "hook2" ? 1.2 : id === "bulb" ? 0.4 : 0, radius: Math.max(4, reach({ ...t }) * (id.startsWith("hook") ? 3.4 : 3)) + 0.6, beta: KINDS[id].hole ? 1.3 : 0.95 };
}
async function paint(ids) {
  const want = ids.filter((id) => !pics.has(id) && !painting.has(id));
  want.forEach((id) => painting.add(id));
  for (let i = 0; i < want.length; i += 4) {
    const some = want.slice(i, i + 4), shots = await stage.pictures(some.map((id) => ({ ...sample(id), fit: true })));
    some.forEach((id, n) => { pics.set(id, shots[n]); for (const b of document.querySelectorAll(`[data-tool="${id}"] img, [data-part="${id}"] img, [data-stuff="${id.replace("stuff-", "")}"] img`)) b.src = shots[n]; });
  }
}
const paintFly = (k) => paint(k === "stuff" ? Object.keys(STUFF).map((id) => `stuff-${id}`) : (k === "tools" ? TOOLS : PARTS).flatMap((g) => g[1].map(([id]) => id)));

/* ── the keyboard ── */
const pressed = new Map();
window.addEventListener("keydown", (e) => {
  if (e.repeat && pressed.has(e.key.length === 1 ? e.key.toLowerCase() : e.key)) return e.preventDefault(); // a held arrow would scroll the page
  if (e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.getElementById("wb-mw")) return;
  if (where === "plan" && !trying) { if ([" ", "Enter", "Tab"].includes(e.key) && e.target.closest?.("button, a")) return; if (board?.key(e)) e.preventDefault(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !trying) { e.preventDefault(); return undo(); }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ([" ", "Enter"].includes(e.key) && e.target.closest?.("button, a")) return; // that is the button's own
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key, q = trying && trial.panel?.keys[key];
  if (q) { e.preventDefault(); pressed.set(key, q); return q.down(); }
  if (key === "Escape") { if (Object.values(FLY).some((id) => !$(id).hidden)) return shutFlies(); if (trying) return leave(); if (tool !== "hand") return pickTool("hand"); }
  if (trying || !(where === "table" ? picked : flat(chosen))) return;
  const to = { r: "turn", t: "tip", y: "roll", Delete: "away", Backspace: "away" }[key];
  if (to) keyList.find((x) => x.id === to)?.press();
});
const letGo = (e) => { const key = e.key.length === 1 ? e.key.toLowerCase() : e.key; pressed.get(key)?.up(); pressed.delete(key); };
window.addEventListener("keyup", letGo);
window.addEventListener("blur", () => { pressed.forEach((h) => h.up()); pressed.clear(); trial?.panel?.letGo(); });

$("clear").addEventListener("click", () => {
  if (!stage || busy || blade) return;
  if (trying) leave();
  if (!state.items.length && !state.sheet?.strokes.length && !loose().length) return say("The bench is clear already.");
  before();
  Object.assign(state, { items: [], joints: [], sheet: null, badge: null, marks: {} });
  picked = chosen = null;
  if (where === "mat") { build(); }
  settled();
  rings();
  refit();
  say("A clear bench. The back arrow key brings it all back if you did not mean it.");
});

/* ── the robot board's code sheet, the Circuit Bench's own: robot moves for grades 7 to 9, motor pins for
   10 to 12 (the grade of the picture map that is open, or of the shelf). Each kind keeps its own program. ── */
function codeKit() {
  let g = PROJECTS.find((q) => q.id === state.project)?.grade;
  if (!g) try { g = localStorage.getItem("maker-grade"); } catch { /* not kept */ }
  return +(g || 10) >= 10 ? "motors" : "moves";
}
const codeOf = () => { state.code ||= { lang: "py", typing: false }; return (state.code[codeKit()] ||= { program: [], blocks: null }); };
coder = createCoder({
  get: () => { const c = codeOf(); return { ...c, lang: state.code.lang, typing: state.code.typing }; },
  set(patch) { const c = codeOf(); if ("blocks" in patch) c.blocks = patch.blocks; if ("lang" in patch) state.code.lang = patch.lang; if ("typing" in patch) state.code.typing = patch.typing; keep(); },
  use(steps) { codeOf().program = steps; keep(); },
  kit: codeKit,
  fit: () => requestAnimationFrame(refit),
  lead: () => (codeKit() === "moves" ? "Blocks for the robot: forward, back, turn, repeat, and what to do at a wall. The code key shows the same program in Python, Arduino or JavaScript." : "Blocks for the robot board: pins 2 and 3 drive the left motor forward and back, 4 and 5 the right one, and pin 6 reads the front sensor."),
});
/* the code key shows once there is a robot board to program */
function codeKey() {
  const key = document.getElementById("code");
  if (!key) return;
  const has = state.items.some((t) => t.kind === "driver");
  if (key.hidden === has) key.hidden = !has;
  if (!has && coder?.isOpen()) coder.open(false);
}

/* ── My projects ── */
let doubted = "", savedAs = "";
$("mine").addEventListener("click", async () => {
  if (trying) leave();
  const { openMyWorkbooks } = await import("/utils/components/workbook/myworkbooks.js");
  const won = course?.now(), me = JSON.stringify({ ...state, badge: won?.good ? state.badge : null }), mine = PROJECTS.find((p) => p.id === state.project), map = (won?.good && PROJECTS.find((p) => p.id === won.project)) || mine;
  const svg = (f) => { const url = f?.url || "", own = (PROJECTS.find((p) => p.id === /[?&]make=([a-z]+)/.exec(url)?.[1]) || PROJECTS[0]).svg, [, kind, gold] = /[?&]badge=([a-z]+?)(-gold)?$/.exec(url) || []; return COURSE[kind] ? pinned(own, kind, !!gold) : own; };
  openMyWorkbooks({
    wb: "maker-workshop", wbName: "Maker Workshop", store: KEY, settings: () => me, count: () => state.items.length,
    as: {
      title: "My projects", one: "project", many: "projects", counts: ["part", "parts"], icon: svg(null), name: map ? `My ${map.title.toLowerCase()}` : "",
      url() { const q = [map && `make=${map.id}`, won?.good && `badge=${won.kind}${won.gold ? "-gold" : ""}`].filter(Boolean).join("&"); return `/engineering/maker/${q ? `?${q}` : ""}`; },
      iconOf: svg,
      saved: () => { savedAs = me; },
      open(file) {
        let was;
        try { was = JSON.parse(file.settings); } catch { was = null; }
        if (!sound(was)) return "That project is from the old workshop, which worked another way, so it cannot be opened here.";
        if ((state.items.length || state.draft.length) && savedAs !== me && doubted !== file.id) { doubted = file.id; return "What is on your bench now has not been saved, and this would replace it. Save it first, or open this one again to go ahead."; }
        before();
        state = revive(was);
        board.forget();
        picked = chosen = null;
        savedAs = file.settings;
        where = "";
        goTo("table");
        pickTool("hand", true);
        settled();
        maps.draw();
        refit();
        return "";
      },
    },
  });
});

/* ── off we go ── */
let tickAt = performance.now();
function tick() {
  // by the clock, not by the picture: a slow computer draws less often, but nothing goes slower
  const at = performance.now(), dt = Math.min(0.25, (at - tickAt) / 1000);
  tickAt = at;
  let alive = false;
  for (const t of [...tweens]) {
    alive = true;
    t.t += dt / t.secs;
    t.step(Math.min(1, t.t));
    if (t.t >= 1) { tweens = tweens.filter((x) => x !== t); t.end?.(); }
  }
  if (trying && trial.tick(dt)) alive = true;
  return alive;
}
for (const [id, icon] of [["toplan", UI.blueprint], ["mat", UI.scissors], ["table", UI.hammer]]) $(id).innerHTML = icon(22);
face("mine", UI.folder, "My projects");
face("code", UI.cpu, "Code the robot board");
face("viewBlocks", UI.puzzles, "Blocks");
face("viewText", UI.keyboard, "Type the code");
face("codeShut", UI.close, "Close the code");
stage = await startShell(KEY, (Babylon) => {
  B = Babylon;
  const s = createStage($("bench"), B, { view });
  V = s.V;
  return s;
});
if (stage) {
  face("clear", UI.trash, "Clear the bench");
  T = createThings(stage);
  T.useHand(await loadHand());
  look = createLook(stage, T);
  low = stage.table.position.y;
  board = createBoard({ shapes: () => state.draft, put(l) { state.draft = l; }, keep, say, keys: () => drawKeys(), plan: () => maps.pieceOf(state.plan) });
  root = T.group("things", null, V(0, LIFT, 0));
  maps = createMaps({ stage, look, group: T.group, world: () => (loose().length ? { ...state, items: [...state.items, ...loose().map((o) => ({ id: o.id, kind: "card", piece: o.piece, up: [], q: STILL }))] } : state), state: () => state, keep, plan: choosePlan, turned: () => { course?.draw(); coder?.rekit(); } });
  trial = createTrial({
    stage, T, look, root, nodes, say, move, host: $("console"), world: () => state, drawKeys: () => drawKeys(), redraw,
    wires: () => bits.wires.filter((n) => n.isEnabled()), strings: () => bits.strings,
    follow(way) { // beside it on the course, behind it in the yard
      const v = trial.view(), c = stage.camera;
      if (!v) return;
      c.target.set(...v.target);
      if (way !== null) { const d = v.alpha - c.alpha; c.alpha += Math.atan2(Math.sin(d), Math.cos(d)) * 0.045; }
    },
    course: (e) => { const yard = e.start && e.yard !== undefined; course.on(e); if (yard) requestAnimationFrame(refit); },
    code: () => ({ program: codeOf().program, kit: codeKit() }),
    openCode: () => coder.open(true),
  });
  course = createCourse({
    state: () => state, tag: () => PROJECTS.find((p) => p.id === state.project)?.tag, keep, say, changed: () => maps.follow(),
    again: () => trial.again(), leave: () => trying && leave(), save: () => $("mine").click(), go: (to) => trial.go(to),
  });
  stage.onTick(tick);
  glass = createLoupe(document.body);
  $("bench").addEventListener("pointerdown", pointerDown);
  window.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", pointerUp);
  const wanted = /[?&]make=([a-z]+)/.exec(location.search)?.[1];
  if (wanted) state.project = wanted;
  build();
  settled();
  pickTool("hand", true);
  maps.draw();
  refit();
  say(state.items.length ? "Everything is where you left it." : "A clear bench. Take the card to draw and cut a piece, or open Parts and take what you need.");
  await paint(["hand", "tools", "partsbox", "sheet"]);
  for (const [sel, id] of [['[data-fly="parts"]', "partsbox"], ['[data-fly="stuff"]', "sheet"]]) document.querySelector(`${sel} img`).src = pics.get(id);
  drawTray();
  if (location.hostname === "localhost") window.__maker = { board, get state() { return state; }, set state(s) { state = revive(s); board.forget(); redraw(); maps.draw(); course.draw(); refit(); drawKeys(); }, trial, study: () => study(state), onScreen, out, kinds: KINDS, drafting };
  document.body.dataset.ready = "1";
}
