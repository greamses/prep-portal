/* Maker Workshop: build something out of cardboard, motors and batteries with real tools, one
   step at a time, then try it out. This file is the maker's hands: picking up tools, and what
   every KIND of step asks for (cut, punch, place, glue, screw, choose, strip, wire, fold).

   What is being made comes from a project (truck-bench.js, crane-bench.js), which brings
     rules    its pieces, places, steps, wiring and tests: no screen in it (truck.js, crane.js)
     create(k) how it goes together out of its things, any kind of step only it has, and the
              trying out. `k` is what this file lends it. */
import { UI } from "/utils/components/ui-icons.js";
import { createStage } from "../../shared/stage.js";
import { $, say, face, startShell, paintTray } from "../../shared/shell.js";
import { createThings } from "./things.js";
import { loadHand } from "./hand.js";
import { CARD, outlinesOf, foldsOf } from "./cut.js";
import { check, edgesToCut, perfect, posed } from "./draft.js";
import { createDrafting, INSTRUMENTS, DRAW_TOOLS } from "./drafting.js";
import { planOf } from "./plan.js";
import { rub, click } from "./sound.js";
import { truck } from "./truck-bench.js";
import { crane } from "./crane-bench.js";

const PROJECTS = { truck, crane };
const KEY = "maker-workshop";
const TOOL_NAMES = { hand: "your hand", knife: "the craft knife", scissors: "the scissors", punch: "the hole punch", glue: "the glue gun", screwdriver: "the screwdriver", spanner: "the spanner", strippers: "the wire strippers", pencil: "the pencil", compass: "the compass", eraser: "the rubber", tape: "the measuring tape" };
const fresh = (id) => ({ v: 2, lines: {}, shapes: {}, at: 0, top: 0, neat: {}, glue: {}, wires: [], done: [], ...PROJECTS[id].fresh });

/* every project keeps its own place: { now: "truck", truck: {…}, crane: {…} } */
let all = { now: "truck" };
try {
  const was = JSON.parse(localStorage.getItem(KEY));
  if (was?.now && PROJECTS[was.now]) all = was;
  else if (was?.at !== undefined) all = { now: "truck", truck: was }; // from when there was only the truck
} catch { /* a new workshop */ }
let project = PROJECTS[all.now], R = project.rules;
/* steps have been added since the first projects were saved: find the same step in the new list */
function brought(id, s) {
  if (!s || s.v === 2 || s.at === undefined) return s;
  const all_ = PROJECTS[id].rules.STEPS, then = all_.filter((q) => !q.added), to = (n) => (then[n] ? all_.indexOf(then[n]) : 0);
  const q = { ...s, v: 2, at: s.at ? to(s.at) : 0, top: s.top ? to(s.top) : 0 };
  if (s.back !== undefined) q.back = to(s.back);
  return q;
}
const known = (id) => { const s = brought(id, all[id]); return s && PROJECTS[id].rules.STEPS[s.at] ? { ...fresh(id), ...s } : fresh(id); };
let state = known(project.id);
const keep = () => { all[project.id] = state; all.now = project.id; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not kept */ } };

let stage = null, T = null, B, V;
let tool = "hand", held = null; // the tool in the hand, and its model
let floor = null, rig = null, body = null; // what this step stands on, and the thing being made
let now = {}; // this step's own things
let controls = null; // the panel it is driven from
let hooks = null; // the project's own part of the bench
let busy = false; // a step has just been finished: hands off for a moment
const step = () => R.STEPS[state.at];
const stepAt = (id) => R.STEPS.findIndex((s) => s.id === id);
const has = (id) => stepAt(id) < state.at; // that step is behind us
const testing = () => step().kind === "test";
const count = (j) => { const b = state.glue[j] || []; return [b.filter(Boolean).length, b.length || 1]; };

/* ── small movements ── */
let tweens = [];
const move = (secs, go, end) => { tweens.push({ t: 0, secs, go, end }); go(0); stage.wake(); };
const ease = (k) => 1 - (1 - k) ** 3;
const glide = (node, to, secs = 0.35, end) => {
  const from = node.position.clone();
  move(secs, (k) => { node.position = B.Vector3.Lerp(from, to, ease(k)); }, end);
};
/* something comes off and lands: to(from) says where */
function toss(x, to, i = 0, secs = 0.7) {
  x.setParent(null);
  const q = x.rotationQuaternion ? x.rotationQuaternion.toEulerAngles() : x.rotation.clone(), from = x.position.clone(), end = to(from), side = i % 2 ? 1 : -1;
  x.rotationQuaternion = null;
  move(secs, (k) => {
    x.position = B.Vector3.Lerp(from, end, k);
    x.position.y += Math.sin(k * Math.PI) * 2.5;
    x.rotation = V(q.x + side * k * 1.3, q.y, q.z + k * 0.5);
  });
}

/* ── the view: half of what must be seen, across and deep ── */
const CUT = { target: [0, 0, 0], alpha: -Math.PI / 2, beta: 0.06, across: 12.4, deep: 9.6 };
const BUILD = { target: [0, 0.6, -2.4], alpha: -Math.PI / 2, beta: 0.72, across: 11, deep: 8 };
const onMat = () => ["draw", "cut", "punch"].includes(step().kind); // the camera looks straight down
const view = () => (onMat() ? CUT : hooks?.view(step()) || BUILD);

/* ── the thing, as far as it is built ── */
const frameOf = () => hooks.frame?.() || body; // what things are put on
function make(id, parent, meta = null) { return { ...hooks.make(id, parent, meta), id, at: V(...R.PLACES[id]) }; }
const put = (id, parent = body) => { const t = make(id, parent); t.node.position = t.at; return t; };
const onto = (world) => B.Vector3.TransformCoordinates(world, B.Matrix.Invert(frameOf().computeWorldMatrix(true)));
const inWorld = (at) => B.Vector3.TransformCoordinates(at, frameOf().computeWorldMatrix(true));
const flips = () => R.STEPS.some((s) => s.up); // some things are worked on lying on their backs first
const isUp = () => !flips() || !!step().up;
function pose(up) {
  body.rotation.x = up ? 0 : Math.PI;
  body.position.set(0, (up ? hooks.tall : CARD / 2) + 0.14, 0);
}

function build() {
  tweens = [];
  now = {};
  drafting.end();
  T.compassSet(null);
  blade = null;
  drawing = false;
  // whatever was being held is let go: the step it belonged to is over
  if (down) { down = null; stage.hold(false); }
  line?.dispose();
  line = null;
  floor?.dispose(false, false);
  rig?.dispose(false, false);
  floor = T.group("floor");
  rig = T.group("rig");
  body = T.group("body", rig);
  Object.assign(k, { now, floor, rig, body, state });
  const s = step();
  document.querySelector(".cb").classList.toggle("is-driving", testing()); // the tools are put away
  controls?.letGo();
  $("console").innerHTML = "";
  $("console").hidden = !testing();
  controls = testing() ? hooks.console?.($("console")) : null;
  if (testing()) hooks.floor(floor); else T.cuttingMat(floor);
  rig.setEnabled(!onMat());
  if (!onMat()) {
    pose(isUp());
    hooks.assemble(s);
    if (has("wire")) now.cords = state.wires.map((w, i) => cordFor(w, i, null));
    now.blobs = {};
    for (const joint of Object.keys(R.SPOTS)) {
      if (!hooks.glueOn(joint) && s.joint !== joint) continue;
      now.blobs[joint] = (state.glue[joint] || []).flatMap((is, i) => (is ? [T.blob(V(...R.SPOTS[joint][i]), jointFrame(joint))] : []));
    }
  }
  (begin[s.kind] || hooks.begin?.[s.kind])?.(s);
  stage.cast(floor);
  stage.cast(rig);
  $("view").click(); // everything in view, round whatever is on the screen now
}
const jointFrame = (joint) => (joint === "base" ? body : frameOf()); // the crane's base does not turn
/* a wire between two terminals: the project may lead it round things */
function cordFor(w, i, meta) {
  const a = V(...R.TERMINALS[w[0]].at), b = V(...R.TERMINALS[w[1]].at), via = hooks.cordVia?.(w[0], w[1], i);
  return T.cord(a, b, T.WIRES[i], frameOf(), meta, hooks.cordSag(i), via?.map((p) => V(...p)), hooks.cordOut);
}

/* ── what each kind of step lays out ── */
const begin = {
  draw(s) {
    now.sheet = T.sheet(floor);
    state.lines[s.piece] ||= [];
    drafting.begin(now.sheet, R.PIECES[s.piece]);
    if (state.lines[s.piece].length) setTimeout(() => step() === s && drafting.look(true), 400); // it may be right already
  },
  cut(s) {
    const p = R.PIECES[s.piece];
    let marks = state.lines[s.piece], found = marks?.length ? check(marks, p) : null;
    if (!found?.ok) { marks = perfect(p); found = check(marks, p); } // a project from before there was any drawing
    now.sheet = T.sheet(floor);
    now.marks_ = marks;
    now.found = found;
    now.segs = edgesToCut(marks, p, found).map((e) => ({ ...e, deep: new Uint8Array(e.p.length) }));
    now.folds = p.free || p.two ? [] : foldsOf(p).map((f) => posed(f, found.poses[0]));
    now.loops = p.free ? [found.loop] : p.two ? now.segs.map((q) => q.p.slice(0, -1)) : [posed(outlinesOf(p)[0], found.poses[0])];
    now.sheet.draw({ strokes: marks, segs: now.segs });
  },
  punch(s) {
    now.punched = Array(s.count).fill(false);
    const gap = s.count > 2 ? 5 : 8.6;
    now.blanks = now.punched.map((_, i) => {
      const flat = T.group("flat", floor, V((i - (s.count - 1) / 2) * gap, 0.14 + CARD, 0));
      flat.rotation.x = Math.PI / 2;
      hooks.blank(flat, { punch: i }, { hole: false, cross: true });
      return flat;
    });
  },
  place(s) {
    const n = s.things.length, on = frameOf();
    now.loose = s.things.map((id, i) => {
      const t = make(id, on, { thing: id }), big = id === "bed" || id === "cab";
      t.home = onto(V((i - (n - 1) / 2) * hooks.gap(id), hooks.lies(id), hooks.frontOf?.(id) ?? (big ? -9.2 : -7.4)));
      t.node.position = t.home.clone();
      return t;
    });
    // where each belongs, faintly
    now.marks = s.things.map((id) => {
      const g = put(id, on);
      g.node.getChildMeshes().forEach((x) => { x.isPickable = false; if (x.visibility > 0.1) x.visibility = 0.22; });
      return g.node;
    });
  },
  glue(s) {
    const blobs = state.glue[s.joint] ||= R.SPOTS[s.joint].map(() => false);
    now.rings = R.SPOTS[s.joint].map((p, i) => (blobs[i] ? null : T.ringAt(V(...p), jointFrame(s.joint), { spot: i })));
  },
  screw(s) {
    now.screws = Array.from({ length: hooks.screws(s.at) }, (_, i) => {
      const q = hooks.screw(s.at, i), home = q.node.position.clone();
      q.node.position = home.add(V(0, q.out, 0)); // not in yet
      return { ...q, home };
    });
    now.turns = now.screws.map(() => 0);
  },
  choose: () => hooks.choices(),
  strip(s) {
    now.bare = Array.from({ length: s.count }, () => [false, false]);
    now.loose = now.bare.map((b, i) => { const n = T.looseWire(i, rig, b); n.position = V(0, 0.14, s.count > 3 ? -6.9 - i * 1.5 : -5.8 - i * 2.2); return n; });
  },
  wire() {
    for (const [id, t] of Object.entries(R.TERMINALS)) {
      const red = /\+|red/.test(t.name), black = /−|black/.test(t.name);
      const ring = T.ringAt(V(...t.at).add(hooks.cordOut ? V(0, 0, -0.2) : V(0, -0.25, 0)), frameOf(), { term: id }, 0.62, red ? "#d62828" : black ? "#343a40" : "#1c6fd1", hooks.cordOut);
      ring.getChildMeshes().forEach((m) => { m.renderingGroupId = 1; }); // seen even when something stands in front of it
    }
    drawWires();
  },
  fold(s) {
    body.setEnabled(false); // the mat to itself
    const p = R.PIECES[s.piece];
    now.net = (p.tube ? T.tube4 : T.net)(s.piece, rig, (i) => ({ flap: i }));
    if (p.tube) { // lying on its back, to be folded round
      now.net.node.rotation.x = Math.PI / 2;
      now.net.node.position = V(-p.w * 1.5, 0.35, -2.2);
    } else now.net.node.position = V(0, 0.35, -1);
    now.up = Array(now.net.count).fill(false);
  },
  test: () => hooks.start(),
};
function drawWires() {
  now.cords?.forEach((c) => c.dispose());
  now.cords = state.wires.map((w, i) => cordFor(w, i, { wire: i }));
  stage.wake();
}

/* ── from step to step ── */
function finish(words) {
  if (busy) return;
  busy = true;
  say(words, "good");
  drawCard();
  setTimeout(() => { busy = false; next(); }, 1100);
}
function next() {
  state.at = Math.max(state.at + 1, state.back ?? 0); // after going back to mend something, straight to where we were
  delete state.back;
  state.top = Math.max(state.top, state.at);
  keep();
  go();
}
/* back to a step to do it again, and then return to here */
function mend(id) {
  state.back = state.at;
  state.at = stepAt(id);
  keep();
  go();
}
let wasUp = null; // which way up it was last seen
function go() {
  const was = wasUp, s = step();
  build();
  if (rig.isEnabled() && body.isEnabled()) wasUp = isUp();
  if ((s.tool === "hand" || s.kind === "draw" || DRAW_TOOLS.includes(tool)) && tool !== "hand") pickTool("hand", true); // the last tool is put down by itself
  drawTray();
  // it is turned over in front of you
  if (flips() && was !== null && !onMat() && !testing() && body.isEnabled() && was !== isUp()) {
    const to = isUp() ? 0 : Math.PI, h = body.position.y;
    move(0.8, (t) => {
      const e = ease(t);
      body.rotation.x = Math.PI - to + (2 * to - Math.PI) * e;
      body.position.y = h * e + Math.sin(e * Math.PI) * 5;
    }, () => pose(isUp()));
  }
  say(tool === s.tool || testing() ? s.say : `Pick up ${TOOL_NAMES[s.tool]}. ${s.say}`);
  held?.setEnabled(false);
  drawCard();
  drawKeys();
}
function wrongTool() {
  const s = step();
  if (tool === s.tool) return false;
  say(`This needs ${TOOL_NAMES[s.tool]}. Pick it up from the tools.`, "warn");
  return true;
}
/* another project off the shelf: this one keeps its place */
function take(id) {
  if (id === project.id || !stage) return;
  hooks.sweep();
  keep();
  project = PROJECTS[id];
  R = project.rules;
  state = known(id);
  wasUp = null;
  busy = false;
  keep();
  k.state = state;
  hooks = project.create(k);
  drawTests();
  go();
}

/* ── cutting ──
   The blade follows the maker's own lines. A knife is drawn along a steel rule and goes
   through at the second stroke; scissors go through at once. A press does the whole line. */
const sheetPoint = (e) => stage.onPlane(e, V(0, 1, 0), V(0, 0.14 + CARD, 0));
const flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const needs = () => (step().tool === "knife" ? 2 : 1);
const through = (q) => q.deep.every((d) => d >= needs());
let blade = null; // while a line is being cut by itself
function drawCuts() { now.sheet.draw({ strokes: now.marks_, segs: now.segs }); stage.wake(); }
function bladeAt(q, i) {
  if (!held) return;
  const p = q.p[i], o = q.p[Math.min(q.p.length - 1, i + 1)], b = q.p[Math.max(0, i - 1)];
  held.setEnabled(true);
  held.position.set(p[0], 0.14 + CARD * 0.4, p[1]);
  held.rotation.y = Math.atan2(-(o[1] - b[1]), o[0] - b[0]) * (step().tool === "scissors" ? 1 : 0.35);
}
function cutFrom(e, start) {
  const w = sheetPoint(e), p = w && [w.x, w.z], reach = e.pointerType === "touch" ? 0.95 : 0.65;
  if (!p) return;
  let best = null;
  for (const q of now.segs) if (!through(q) && q !== blade?.q) q.p.forEach((v, i) => { const d = flat(v, p); if (d < reach && (!best || d < best.d)) best = { d, q, i }; });
  const onFold = now.folds.some(([a, b]) => { const L = flat(a, b), t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L); return t > 0.06 && t < 0.94 && Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L < Math.min(0.4, best?.d ?? 1); });
  if (onFold) return say("That is a fold line. Cut it and that side comes off: cut round the outside only.", "warn");
  if (!best) return say("There is no line to cut there. Press on one of your pencil lines.", "warn");
  if (blade) { if (!blade.next.includes(best.q)) blade.next.push(best.q); return; } // that one is next
  start({ cut: best.q, i: best.i, x: e.clientX, y: e.clientY, seen: new Set() });
  bladeAt(best.q, best.i);
}
function cutOn(e) {
  const d = down, w = sheetPoint(e), q = d.cut, n = q.p.length;
  if (!w || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
  d.moved = true;
  // the blade keeps to the rule: it goes as far along the line as the finger has gone
  let to = d.i, best = 1e9;
  for (let k = -24; k <= 24; k++) { const i = q.ring ? (d.i + k + n) % n : d.i + k; if (i < 0 || i >= n) continue; const far = flat(q.p[i], [w.x, w.z]); if (far < best) { best = far; to = i; } }
  if (best > 2.2) return;
  const way = q.ring ? (((to - d.i + n) % n) < n / 2 ? 1 : -1) : Math.sign(to - d.i);
  let did = false;
  for (let i = d.i; ; i = (i + way + n) % n) { if (!d.seen.has(i)) { d.seen.add(i); if (q.deep[i] < needs()) { q.deep[i]++; did = true; } } if (i === to || !way) break; }
  d.i = to;
  bladeAt(q, to);
  if (did) { if (performance.now() - (d.heard || 0) > 160) { d.heard = performance.now(); rub(needs() === 2 ? "knife" : "snip", 0.16); } drawCuts(); }
  if (through(q)) { down = null; stage.hold(false); lineDone(); }
}
/* the whole line, at one press: the rule is laid, and the blade drawn along it */
function cutWhole(q, next = []) {
  const n = q.p.length, L = q.p.reduce((sum, v, i) => (i ? sum + flat(v, q.p[i - 1]) : 0), 0), knife = needs() === 2;
  let rule = null;
  if (knife) {
    let [a, b] = [q.p[0], q.p[n - 1]];
    const c = now.loops[0].reduce((m, v) => [m[0] + v[0] / now.loops[0].length, m[1] + v[1] / now.loops[0].length], [0, 0]);
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) [a, b] = [b, a]; // it lies on the piece, to guard it
    rule = T.steelRule(floor, L);
    rule.position = V((a[0] + b[0]) / 2, 0.14 + CARD + 0.02, (a[1] + b[1]) / 2);
    rule.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    stage.cast(rule);
    click(1900);
  }
  blade = { q, next };
  stage.hold(true);
  const stroke = (pass) => {
    const secs = knife ? Math.max(0.45, L / 20) : Math.max(1.1, L / 11);
    rub(knife ? "knife" : "snip", secs);
    let was = 0;
    move(secs, (t) => {
      const to = Math.round(t * (n - 1));
      for (let i = was; i <= to; i++) q.deep[i] = Math.max(q.deep[i], pass);
      was = to;
      bladeAt(q, to);
      if (!knife && held) held.rotation.x = Math.abs(Math.sin(t * L * 1.6)) * 0.14; // snip, snip
      drawCuts();
    }, () => {
      if (pass < needs()) return stroke(pass + 1);
      rule?.dispose(false, false);
      blade = null;
      stage.hold(false);
      if (held) { held.rotation.y = 0; held.rotation.x = 0; held.setEnabled(false); }
      lineDone();
      if (next.length) cutWhole(next[0], next.slice(1));
    });
  };
  stroke(1);
}
function lineDone() {
  const left = now.segs.filter((q) => !through(q)).length;
  drawCard();
  if (left) return say(left === 1 ? "Through. One line left." : `Through. ${left} lines left.`, "good");
  // it comes away: the waste slides off, and the piece lifts out
  const s = step(), neat = now.found.neat, { offcut, lines, pieces } = now.sheet.part(now.loops);
  state.neat[s.piece] = neat;
  now.sheet.draw({ strokes: now.folds.map((f) => ({ t: "line", p: f })) }); // the fold lines go with the piece
  lines.parent = pieces[0];
  rub("card", 0.5);
  stage.cast(now.sheet.node);
  move(1, (t) => {
    const q = ease(t);
    offcut.position.set(-30 * q * q, 0.5 * Math.sin(q * Math.PI), 4 * q * q);
    offcut.rotation.y = 0.25 * q;
    pieces.forEach((p, i) => { p.position.y = Math.sin(Math.min(1, t * 1.3) * Math.PI / 2) * 1.3; p.rotation.z = Math.sin(t * Math.PI) * 0.05 * (i ? -1 : 1); });
  });
  finish(neat > 0.8 ? "A lovely clean piece. It lifts straight out." : "It is cut out. The lines were a little off, but it will do.");
}

/* ── marking out ── */
const drafting = createDrafting({
  get T() { return T; }, get V() { return V; }, get stage() { return stage; },
  floor: () => floor, say, keep, strokes: () => (state.lines[step().piece] ||= []), move: (...a) => move(...a),
  redrawCard: () => drawCard(), busy: (b) => { drawing = b; },
  finish(words, found) { if (found.shape) { state.shapes[step().piece] = found.shape; keep(); } drafting.end(); finish(words); },
});

/* ── putting a thing on ── */
const kindOf = (id) => id.replace(/\d$/, "");
function carryThing(t, e) {
  const p = stage.onPlane(e, V(0, 1, 0), inWorld(t.at));
  if (p) { t.node.position = onto(p); stage.wake(); }
}
function dropThing(t) {
  // any empty place of the same kind will do: a wheel is a wheel
  const at = t.node.position, away = (id) => Math.hypot(R.PLACES[id][0] - at.x, R.PLACES[id][2] - at.z);
  const free = step().things.filter((id) => kindOf(id) === kindOf(t.id) && !now.loose.some((o) => o.on === id)).sort((a, b) => away(a) - away(b));
  if (!free.length || away(free[0]) > (hooks.near?.(t.id) ?? (t.id === "bed" || t.id === "cab" ? 4 : 2.6))) {
    glide(t.node, t.home);
    return say(`Not there. Drag the ${project.names[kindOf(t.id)]} onto its faint mark.`, "warn");
  }
  t.on = free[0];
  const to = V(...R.PLACES[t.on]);
  t.node.position = to.add(V(0, isUp() ? 1.2 : -1.2, 0));
  glide(t.node, to, 0.25);
  now.marks[step().things.indexOf(t.on)].setEnabled(false);
  drawCard();
  if (now.loose.every((o) => o.on)) finish(project.done[step().id]);
}

/* ── glue ── */
function glueAt(i) {
  const s = step(), blobs = state.glue[s.joint];
  if (blobs[i]) return;
  blobs[i] = true;
  now.rings[i]?.dispose(false, false);
  const b = T.blob(V(...R.SPOTS[s.joint][i]), jointFrame(s.joint)), full = b.scaling.clone();
  move(0.3, (t) => { b.scaling = full.scale(0.15 + 0.85 * ease(t)); });
  keep();
  drawCard();
  if (blobs.every(Boolean)) finish("Glued all the way along. That will hold.");
}

/* ── wires ── */
let line = null; // the one being stretched from a terminal
function joinWire(from, to) {
  if (!to || to === from) return say(to ? "Drag it to a different terminal." : "Let go on another terminal to join them.", "warn");
  if (state.wires.some(([a, b]) => (a === from && b === to) || (a === to && b === from))) return say("Those two are joined already.");
  if (state.wires.length >= R.WIRES) return say(`All ${R.WIRES} wires are used. Tap one to take it off first.`, "warn");
  state.wires.push([from, to]);
  keep();
  drawWires();
  drawCard();
  const j = R.judge(state.wires);
  if (j.short) return say("Short circuit! The battery's + runs straight to its −, past the motor. It gets hot and goes flat. Tap that wire to take it off.", "warn");
  if (j.why) return say(j.why, "warn");
  if (j.ok) return say("A complete loop, with the switch in it. Press the arrow to go on.", "good");
  const stuck = state.wires.length === R.WIRES;
  say(`Joined ${R.TERMINALS[from].name} to ${R.TERMINALS[to].name}.${stuck ? " But it is not a whole loop yet. Follow it round from + to −." : ""}`, stuck ? "warn" : "info");
}

function takeOff(i) {
  state.wires.splice(i, 1);
  keep();
  drawWires();
  drawCard();
  say("That wire is off.");
}

/* ── the pointer on the bench ── */
let down = null, drawing = false;
/* a terminal can be reached even when a wire lies over it */
function terminalAt(e) {
  const r = $("bench").getBoundingClientRect();
  return stage.scene.pick(e.clientX - r.left, e.clientY - r.top, (m) => !!m.metadata?.term && m.isEnabled())?.pickedMesh?.metadata.term || null;
}
const press = {
  punch(hit) {
    if (hit.punch === undefined || wrongTool() || now.punched[hit.punch]) return;
    now.punched[hit.punch] = true;
    const was = now.blanks[hit.punch], n = T.group("flat", floor, was.position.clone());
    was.dispose(false, false);
    n.rotation.x = Math.PI / 2;
    hooks.blank(n, null, {});
    stage.cast(n);
    stage.wake();
    drawCard();
    if (now.punched.every(Boolean)) finish(project.done[step().id]);
  },
  place(hit, start) {
    const t = hit.thing && now.loose.find((o) => o.id === hit.thing);
    if (t && !t.on && !wrongTool()) start({ thing: t });
  },
  glue(hit, start) {
    if (hit.spot === undefined || wrongTool()) return;
    start({ glue: true });
    glueAt(hit.spot);
  },
  screw(hit, start) { if (hit.screw !== undefined && !wrongTool()) start({ screw: hit.screw }); },
  choose(hit) {
    if (!hit.choice || wrongTool()) return;
    state[step().pick] = hit.choice;
    hooks.choose(hit.choice);
    keep();
    stage.wake();
    say(`${hooks.says(hit.choice)} Happy with that? Press the arrow.`, "good");
    drawCard();
  },
  strip(hit) {
    if (!hit.end || wrongTool()) return;
    const [w, i] = hit.end.split(":").map(Number);
    if (now.bare[w][i]) return;
    now.bare[w][i] = true;
    const at = now.loose[w].position.clone();
    now.loose[w].dispose(false, false);
    now.loose[w] = T.looseWire(w, rig, now.bare[w]);
    now.loose[w].position = at;
    stage.cast(now.loose[w]);
    stage.wake();
    drawCard();
    if (now.bare.flat().every(Boolean)) finish("Bright bare copper at every end.");
  },
  wire(hit, start, e) {
    const term = terminalAt(e);
    if ((!term && hit.wire === undefined) || wrongTool()) return;
    if (term) return start({ term, x: e.clientX, y: e.clientY });
    takeOff(hit.wire);
  },
  fold(hit) {
    if (!(hit.flap >= 0) || now.up[hit.flap] || wrongTool()) return;
    now.up[hit.flap] = true;
    move(0.45, (t) => now.net.fold(hit.flap, ease(t)));
    drawCard();
    if (now.up.every(Boolean)) finish(R.PIECES[step().piece].tube ? "Folded round into a tube." : "Folded into a box.");
  },
};
function pointerDown(e) {
  if (!stage || e.button > 0 || busy) return;
  const s = step(), start = (what) => { down = what; stage.hold(true); };
  if (s.kind === "cut") { if (!wrongTool()) cutFrom(e, start); return; }
  if (s.kind === "draw") { const p = sheetPoint(e); if (p && !drawing && drafting.down([p.x, p.z], tool, e.pointerType === "touch")) start({ draft: true }); return; }
  (press[s.kind] || hooks.press?.[s.kind])?.(stage.under(e) || {}, start, e);
}
function pointerMove(e) {
  if (!stage) return;
  followTool(e);
  if (!down || busy) return;
  if (down.cut) cutOn(e);
  else if (down.draft) { const p = sheetPoint(e); if (p) drafting.move([p.x, p.z]); if (tool === "compass") held?.setEnabled(false); }
  else if (down.thing) carryThing(down.thing, e);
  else if (down.glue) { const h = stage.under(e); if (h?.spot !== undefined) glueAt(h.spot); }
  else if (down.term) {
    const from = V(...R.TERMINALS[down.term].at), w = inWorld(from), p = stage.onPlane(e, stage.camera.position.subtract(w).normalize(), w);
    line?.dispose();
    line = p ? T.cord(from, onto(p), T.WIRES[state.wires.length] || "#868e96", frameOf(), null, hooks.cordSag(0), null, hooks.cordOut) : null;
    if (line) line.isPickable = false;
    stage.wake();
  }
}
function pointerUp(e) {

  if (!down) return;
  const d = down;
  down = null;
  stage.hold(false);
  if (d.draft) drafting.up();
  if (d.cut && !d.moved && e.type === "pointerup") cutWhole(d.cut);
  if (d.thing) dropThing(d.thing);
  if (d.term) {
    line?.dispose();
    line = null;
    stage.wake();
    const to = e.type === "pointerup" ? terminalAt(e) : null, ends = state.wires.findLastIndex((w) => w.includes(d.term));
    if (ends >= 0 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) takeOff(ends); // a tap on the end of a wire
    else joinWire(d.term, to);
  }
}
/* the tool in the hand goes where the pointer is */
function followTool(e) {
  if (!held || blade || down?.cut) return;
  const c = $("bench"), r = c.getBoundingClientRect();
  const show = e.pointerType !== "touch" && (e.target === c || !!down) && !testing();
  held.setEnabled(show);
  if (!show) return;
  if (tool === "hand") for (const m of held.getChildMeshes()) m.visibility = ["wire", "thread"].includes(step().kind) ? 0.4 : 1; // small things are not to be hidden behind it
  const p = onMat() ? sheetPoint(e) : stage.scene.pick(e.clientX - r.left, e.clientY - r.top, (m) => m.isPickable && m.isEnabled())?.pickedPoint;
  if (p) { held.position.copyFrom(p); stage.wake(); }
}
/* to draw with, or to build with: only the tools for the work in hand are out */
function drawTray() {
  const draft = step().kind === "draw";
  document.querySelector(".cb").classList.toggle("is-drafting", draft);
  for (const b of $("tray").querySelectorAll("[data-tool]")) {
    const id = b.dataset.tool, out = INSTRUMENTS.includes(id);
    b.closest(".cb-slot").hidden = id !== "hand" && draft !== (out || DRAW_TOOLS.includes(id));
    b.setAttribute("aria-pressed", String(out ? !!drafting.isOut(id) : id === tool));
  }
}
function pickTool(id, quiet = false) {
  tool = id;
  held?.dispose(false, false);
  held = T.tool(id, null);
  held?.setEnabled(false);
  drawTray();
  $("bench").style.cursor = held ? "none" : "";
  const s = step();
  if (!quiet && s.kind === "draw") { say({ hand: "Your hand moves the instruments about. Turn them by their orange knobs.", pencil: "Run the pencil along the edge of an instrument for a true line. A tap makes a mark to measure from.", compass: "Press where the needle goes and drag outward. Let go and it swings round.", eraser: "Touch a line to rub it out.", tape: "Drag from one place to another to measure between them." }[id]); return drawCard(); }
  if (!quiet && !testing()) say(id === s.tool ? s.say : `You have ${TOOL_NAMES[id]}. This step needs ${TOOL_NAMES[s.tool]}.`, id === s.tool ? "info" : "warn");
  drawCard();
}

/* ── the card, the tests and the keys ── */
function progress() {
  const s = step(), of = (list) => [list?.filter(Boolean).length || 0, list?.length || 1];
  switch (s.kind) {
    case "cut": return of(now.segs?.map(through));
    case "punch": return of(now.punched);
    case "place": return of(now.loose?.map((o) => o.on) || s.things.map(() => 0));
    case "glue": return of(state.glue[s.joint]);
    case "screw": return of(now.turns?.map((t) => t >= 1));
    case "strip": return of(now.bare?.flat());
    case "fold": return of(now.up);
    case "wire": return [state.wires.length, R.WIRES];
    default: return hooks?.progress?.(s) || null;
  }
}
/* may we go on? Glue can be skimped (the test will tell); the rest must be done */
function ready() {
  const s = step();
  if (s.kind === "glue") return (state.glue[s.joint] || []).some(Boolean);
  if (s.kind === "choose") return !!state[s.pick];
  if (s.kind === "wire") return !!R.judge(state.wires).ok;
  return false;
}
function drawShelf() {
  $("shelf").innerHTML = Object.values(PROJECTS).map((p) => `<button type="button" class="pp-plain mk-project" data-project="${p.id}" aria-pressed="${p === project}" aria-label="${p.title}" data-tip="${p.title}. ${p.what}">${p.svg}</button>`).join("");
}
function drawCard() {
  const s = step(), p = progress(), test = testing();
  $("card").innerHTML = `
    <p class="mk-n"><b>${project.title}</b><span>${p && p[1] > 1 ? `${p[0]} of ${p[1]}` : ""}</span></p>
    <h2 class="cb-sub">${s.title}</h2>
    ${s.kind === "draw" ? planOf(R.PIECES[s.piece]) : ""}
    <p>${s.say}</p>
    ${s.why ? `<p class="mk-why">${s.why}</p>` : ""}
    ${test ? `<p class="mk-dash" id="dash">&nbsp;</p>` : `<div class="mk-nav"><span class="mk-bar" role="img" aria-label="Step ${state.at + 1} of ${R.STEPS.length}"><i style="width:${Math.round((state.at / (R.STEPS.length - 1)) * 100)}%"></i></span><b>${state.at + 1}/${R.STEPS.length}</b><button type="button" class="pp-plain cb-pview" id="onward" aria-label="Next step" data-tip="Next step"${ready() && !busy ? "" : " disabled"}>${UI.arrowRight(18)}</button></div>`}`;
  if (test && dashed) $("dash").textContent = dashed;
  for (const b of $("tray").querySelectorAll("[data-tool]")) b.classList.toggle("is-wanted", !test && b.dataset.tool === s.tool && tool !== s.tool);
  for (const b of $("shelf").querySelectorAll("[data-project]")) b.setAttribute("aria-pressed", String(b.dataset.project === project.id));
}
function drawTests() {
  $("challenges").innerHTML = R.TESTS.map((c) => `<li class="${state.done.includes(c.id) ? "is-done" : ""}">${c.title}</li>`).join("");
}
let dashed = "", keyList = [];
function drawKeys() {
  keyList = testing() && hooks ? hooks.keys() : step().kind === "draw" && stage ? [
    { id: "check", icon: UI.check, name: "Check it against the plan", press: () => !busy && drafting.look() },
    { id: "undo", icon: UI.undo, name: "Take back the last mark", press: () => !busy && drafting.undo() },
    { id: "ghost", icon: UI.bulb, name: "Show the plan faintly on the card", pressed: drafting.ghost, press() { drafting.showGhost(); drawKeys(); } },
  ] : [];
  $("keys").innerHTML = keyList.map((q) => `<button type="button" class="pp-plain cb-key" id="${q.id}" data-key="${q.id}" aria-label="${q.name}" data-tip="${q.name}"${q.pressed !== undefined ? ` aria-pressed="${q.pressed}"` : ""}${q.off ? " disabled" : ""}>${q.icon(24)}</button>`).join("");
}
const keyOf = (e) => { const b = e.target.closest?.("[data-key]"); return b && !b.disabled ? keyList.find((q) => q.id === b.dataset.key) : null; };
$("keys").addEventListener("click", (e) => { keyOf(e)?.press?.(); });
/* the panel can be worked from the keyboard too */
const pressed = new Map();
window.addEventListener("keydown", (e) => {
  if (!testing() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.getElementById("wb-mw")) return;
  if ([" ", "Enter"].includes(e.key) && e.target.closest?.("button, a")) return; // that is the button's own
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key, q = controls?.keys[key];
  if (!q) return;
  e.preventDefault();
  pressed.set(key, q);
  q.down();
});
const letGo = (e) => { const key = e.key.length === 1 ? e.key.toLowerCase() : e.key; pressed.get(key)?.up(); pressed.delete(key); };
window.addEventListener("keyup", letGo);
window.addEventListener("blur", () => { pressed.forEach((h) => h.up()); pressed.clear(); controls?.letGo(); });

$("card").addEventListener("click", (e) => { if (e.target.closest("#onward") && ready() && !busy) next(); });
$("shelf").addEventListener("click", (e) => { const b = e.target.closest("[data-project]"); if (b) take(b.dataset.project); });
$("tray").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (!b || !T) return; if (INSTRUMENTS.includes(b.dataset.tool)) { drafting.toggle(b.dataset.tool); drawTray(); } else pickTool(b.dataset.tool); });
$("clear").addEventListener("click", () => {
  if (!stage || (state.top && !confirm(`Start a new one? This ${project.title.toLowerCase()} will be taken apart.`))) return;
  hooks.sweep();
  state = { ...fresh(project.id), done: state.done };
  keep();
  go();
});

/* ── what the project is lent ── */
const k = {
  has, put, count, move, toss, frame: () => frameOf(), say, keep, mend, finish, wrongTool, drawCard, drawKeys,
  rebuild: () => { build(); drawCard(); drawKeys(); },
  wake: () => stage.wake(),
  cast: () => { stage.cast(rig); stage.cast(floor); stage.wake(); },
  /* the camera goes along: x and y from where it stood */
  look(x, y) { const v = view().target; stage.camera.target.x = v[0] + x; stage.camera.target.y = v[1] + y; },
  dash(text) { if (text === dashed) return; dashed = text; const d = $("dash"); if (d) d.textContent = text; },
  pass(id) { if (state.done.includes(id)) return; state.done.push(id); keep(); drawTests(); },
};

/* ── My projects ── */
let warned = "", savedAs = "";
$("mine").addEventListener("click", async () => {
  const { openMyWorkbooks } = await import("/utils/components/workbook/myworkbooks.js");
  const { done, ...mine } = state, me = JSON.stringify({ project: project.id, ...mine }); // the tests passed belong to the maker, not the thing
  void done;
  const idOf = (f) => /[?]make=([a-z]+)$/.exec(f.url || "")?.[1];
  openMyWorkbooks({
    wb: "maker-workshop", wbName: "Maker Workshop", store: KEY, settings: () => me, count: () => state.top + 1,
    as: {
      title: "My projects", one: "project", many: "projects", counts: ["step", "steps"], icon: truck.svg, name: testing() ? project.saved : "",
      url: () => `/engineering/maker/?make=${project.id}`,
      iconOf: (f) => (PROJECTS[idOf(f)] || truck).svg,
      saved: () => { savedAs = me; },
      open(file) {
        let was;
        try { was = JSON.parse(file.settings); } catch { was = null; }
        const id = was?.project || "truck";
        if (!PROJECTS[id]?.rules.STEPS[brought(id, was)?.at]) return "That project could not be read.";
        was = { project: id, ...brought(id, was) };
        const there = id === project.id ? state : known(id), same = id === project.id && savedAs === me;
        if (there.top && !same && warned !== file.id) {
          warned = file.id;
          return `You have a ${PROJECTS[id].title.toLowerCase()} on the table, and this would replace it. Save that one first, or open this one again to go ahead.`;
        }
        const { project: _, ...rest } = was;
        all[id] = { ...fresh(id), ...rest, done: there.done };
        if (id === project.id) { hooks.sweep(); state = all[id]; keep(); go(); } else take(id);
        savedAs = file.settings;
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
    t.go(Math.min(1, t.t));
    if (t.t >= 1) { tweens = tweens.filter((x) => x !== t); t.end?.(); }
  }
  if (down?.screw !== undefined && now.turns && !busy) {
    alive = true;
    const i = down.screw, q = now.screws[i];
    if (now.turns[i] < 1) {
      now.turns[i] = Math.min(1, now.turns[i] + dt / 1.1);
      q.node.position.y = q.home.y + q.out * (1 - now.turns[i]);
      q.node.rotation.y += dt * 9;
      if (held) held.rotation.y += dt * 9;
      if (now.turns[i] >= 1) {
        drawCard();
        if (now.turns.every((t) => t >= 1)) finish(project.done[step().id]);
        else say("Tight. Now the other one.", "good");
      }
    }
  }
  if (testing() && hooks?.tick(dt)) alive = true;
  return alive;
}
face("mine", UI.folder, "My projects");
drawShelf();
drawTests();
drawCard();
drawKeys();
stage = await startShell(KEY, (Babylon) => {
  B = Babylon;
  const s = createStage($("bench"), B, { view });
  V = s.V;
  return s;
});
if (stage) {
  face("clear", UI.trash, "Start a new one");
  T = createThings(stage);
  T.useHand(await loadHand());
  Object.assign(k, { T, V, B, stage, state });
  hooks = project.create(k);
  stage.onTick(tick);
  $("bench").addEventListener("pointerdown", pointerDown);
  window.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", pointerUp);
  pickTool("hand", true);
  go();
  await paintTray(stage, (id) => (id === "hand"
    ? { build: (n) => { T.tool(id, n).position = V(-1.3, 0, 2.6); }, up: 1, radius: 9, beta: 0.55 }
    : INSTRUMENTS.includes(id) ? { build: (n) => { const q = T.instrument(id, n).node; if (id === "ruler") { q.rotation.y = -0.5; q.scaling.setAll(0.62); } if (id === "protractor") q.position.z = -2.4; }, up: 0, radius: id === "ruler" ? 15 : id === "french" ? 12 : 14, beta: 0.2 }
    : { build: (n) => { T.tool(id, n); }, up: id === "pencil" || id === "compass" ? 3.8 : id === "eraser" || id === "tape" ? 1.7 : 3, radius: id === "eraser" || id === "tape" ? 7 : id === "pencil" || id === "compass" ? 13 : 10, beta: 1.15 }));
  document.body.dataset.ready = "1";
}
