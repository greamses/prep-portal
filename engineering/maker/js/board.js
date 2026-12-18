/* THE DRAWING BOARD: where a plan is drawn exactly, flat on the screen, before any card is
   touched. The shapes are cad.js's; this is their picture, the pointer and the sizes to type.
   It never draws anything for the maker except what they have asked for. */
import { UI } from "/utils/components/ui-icons.js";
import { $ } from "../../shared/shell.js";
import { SHEET, check, perfect } from "./draft.js";
import { faces, ringDist } from "./cuts.js";
import { WAYS, merge } from "./merge.js";
import { arc3, away, bounds, catches, closed, cornered, crossed, dimLine, dimSide, dist, freehand, gripped, grips, handlesOf, hit, mirrored, moved, offset, outline, r3, rect, resized, sizes, strokes, trimAt, turned } from "./cad.js";

const INK = "#2a2723", BLUE = "#1c6fd1", RED = "#d62828", GOLD = "#f2b705", PICKED = "#b06a00", FOLD = BLUE;
const icon = (inner) => (size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
const bar = (x1, y1, x2, y2, c = INK, w = 2.8, more = "") => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${more}/>`;
const knob = (x, y, c = GOLD, r = 2.9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const curve = (d, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
/* id, name, letter, picture, what to say */
const TOOLS = [
  ["pick", "Choose and move", "v", icon(`<path d="M5 2.6L19.4 13l-6.5.9 3.6 6.6-3.1 1.6-3.5-6.7L5 20z" fill="${INK}"/>`), "Press a shape to choose it, and drag it to move it. Drag over empty paper to choose several. Hold Alt as you drag to drag off a copy; Ctrl+D duplicates."],
  ["direct", "Direct selection: one point at a time", "e", icon(`<path d="M5 2.6L19.4 13l-6.5.9 3.6 6.6-3.1 1.6-3.5-6.7L5 20z" fill="#fffdf8" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`), "Press a point of any shape and drag it: only that point moves. Press a pen shape to show its handles, and drag those too."],
  ["line", "Line", "l", icon(bar(5, 19, 19, 5) + knob(5, 19) + knob(19, 5)), "Press where the line begins, then each place it goes to. Press the first place again to close the shape, or the last one again to stop."],
  ["rect", "Rectangle", "r", icon(`<rect x="3" y="6" width="18" height="12" fill="#9fc9ee" stroke="${INK}" stroke-width="2.6"/>`), "Press one corner, then the one across from it. Or type the width and height and press Enter."],
  ["ngon", "Equal sides", "n", icon(`<path d="M12 3l8.2 4.8v8.6L12 21l-8.2-4.6V7.8z" fill="#f7d488" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`), "Type how many sides. Then press the middle, and one of the corners."],
  ["circle", "Circle", "c", icon(`<circle cx="12" cy="12" r="8.6" fill="#bfe3c0" stroke="${INK}" stroke-width="2.6"/>${knob(12, 12, INK, 1.8)}`), "Press the middle, then the edge. Or type the radius and press Enter."],
  ["arc", "Arc", "a", icon(curve("M4 18A9.4 9.4 0 0 1 20 18") + knob(4, 18) + knob(20, 18) + knob(12, 8.6, RED, 2.4)), "Press the two ends, then the place it should bulge through."],
  ["curve", "Curve", "s", icon(curve("M3.6 16C7 5 11 6 12.4 12S17 20 20.4 8") + knob(3.6, 16) + knob(20.4, 8)), "Press the places the curve goes through. Press the last one again to stop, or the first one to close it."],
  ["pen", "Pen", "p", icon(`<path d="M12 2.2l6.6 9.4L12 21.8 5.4 11.6z" fill="${INK}"/><path d="M12 9.4v7.4" stroke="#fffdf8" stroke-width="1.6"/><circle cx="12" cy="9.2" r="2" fill="#fffdf8"/>`), "Press for each corner. Press and drag to pull out a smooth bend. Press the first point to close the shape, or the last one again (or Enter) to stop. Afterwards, choose it with the arrow to drag its points and handles; double-press a point to make it a corner or a bend."],
  ["pencil", "Pencil: free hand", "w", icon(`<path d="M4 20l1.4-5L15.6 4.8l3.6 3.6L9 18.6z" fill="${GOLD}"/><path d="M4 20l1.4-5 3.6 3.6z" fill="${INK}"/><path d="M15.6 4.8l1.6-1.6 3.6 3.6-1.6 1.6z" fill="${RED}"/>`), "Draw as you would on paper. Come back to where you began and the shape closes."],
  ["dot", "Middle of a hole", "h", icon(`${bar(12, 2.6, 12, 21.4, INK, 2)}${bar(2.6, 12, 21.4, 12, INK, 2)}${knob(12, 12, RED, 3.6)}`), "Press where a hole is to be punched. The punch finds this mark."],
  ["dim", "Write a size", "d", icon(bar(4, 4, 4, 20, INK, 2.2) + bar(20, 4, 20, 20, INK, 2.2) + bar(7, 12, 17, 12, BLUE, 2.2) + `<path d="M5.4 12l4.4-3.4v6.8zM18.6 12l-4.4-3.4v6.8z" fill="${BLUE}"/>`), "Press two places to measure between, then where the size should be written."],
  ["trim", "Trim", "t", icon(bar(12, 2.8, 12, 21.2) + bar(2.8, 12, 9, 12) + bar(14.6, 12, 21, 12, RED, 2.8, ' stroke-dasharray="0.1 4.4"')), "Press a bit of line that runs on too far. It goes, as far as the lines that cross it."],
  ["offset", "The same, further out or in", "o", icon(`<path d="M3 21V3h18" fill="none" stroke="${INK}" stroke-width="2.8"/><path d="M9.6 21V9.6H21" fill="none" stroke="${BLUE}" stroke-width="2.8"/>`), "Type how far. Then press beside a shape, on the side you want the new one."],
  ["corner", "Round a corner", "b", icon(curve("M4 4h8a8 8 0 0 1 8 8v8") + `<path d="M14.6 4H20v5.4" fill="none" stroke="${RED}" stroke-width="2" stroke-dasharray="2.4 2"/>`), "Type the radius. Then press a corner. A radius of 0 makes it square again."],
];
const FOLDS = icon(`<path d="M3 4h18v4H3zM3 16h18v4H3z" fill="#dfb783"/>` + bar(3, 12, 21, 12, FOLD, 3, ' stroke-dasharray="4 3.4"'));
const MERGE = { union: icon(`<path d="M3 3h12v6h6v12H9v-6H3z" fill="#9fc9ee" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`), combine: icon(`<path d="M3 3h12v12H3zM9 9h12v12H9z" fill="#9fc9ee" fill-rule="evenodd" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`), fragment: icon(`<path d="M3 3h12v12H3z" fill="#9fc9ee" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 9h12v12H9z" fill="#f7d488" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 9h6v6H9z" fill="#bfe3c0" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`), intersect: icon(`<path d="M3 3h12v12H3z" fill="none" stroke="#8a8174" stroke-width="1.4" stroke-dasharray="2 2"/><path d="M9 9h12v12H9z" fill="none" stroke="#8a8174" stroke-width="1.4" stroke-dasharray="2 2"/><path d="M9 9h6v6H9z" fill="#9fc9ee" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`), subtract: icon(`<path d="M9 9h12v12H9z" fill="none" stroke="#8a8174" stroke-width="1.4" stroke-dasharray="2 2"/><path d="M3 3h12v6H9v6H3z" fill="#9fc9ee" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`), fold: icon(`<path d="M3 3h12v6h6v12H9v-6H3z" fill="#dfb783" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 9h6v6H9z" fill="none" stroke="${FOLD}" stroke-width="2" stroke-dasharray="2.4 2"/>`) };
const CHAIN = new Set(["line", "curve"]), CHANGE = new Set(["trim", "offset", "corner"]), NEED = { rect: 2, ngon: 2, circle: 2, arc: 3, dot: 1, dim: 3 };
const START = { line: [["l", "Length", "cm"], ["a", "Angle", "°"]], rect: [["w", "Width", "cm"], ["d", "Height", "cm"]], circle: [["r", "Radius", "cm"]], ngon: [["n", "Sides", "", 6], ["r", "Radius", "cm"]], offset: [["o", "How far", "cm", 0.5]], corner: [["b", "Radius", "cm", 1]] };
const STAYS = ["n", "o", "b"]; // typed once, and kept for the next
const fig = (v) => String(Math.round(v * 100) / 100), R = (p) => p.map(r3);
const LEAST = 8, MOST = 220; // pixels to a centimetre

/* k: { shapes(), put(list), keep(), say, plan() → the piece a picture map wants, or null, keys() } */
export function createBoard(k) {
  const box = $("board"), svg = box.querySelector("svg"), rail = $("drawers"), form = $("sizes");
  let tool = "pick", fold = false, grid = true, ghost = true, open = false;
  let chosen = new Set(), pts = [], cur = null, snapped = null, down = null, lasso = null, trial = null, wrong = [];
  let z = 30, mid = [0, 0], past = [], ahead = [], cross = null, shade = null, locked = {};
  const ways = new Map(); // shape → its outline, until something changes
  const list = () => k.shapes(), picks = () => [...chosen].map((i) => list()[i]).filter(Boolean);
  const size = () => [svg.clientWidth || 800, svg.clientHeight || 500];
  const X = (p) => { const [w, h] = size(); return [w / 2 + (p[0] - mid[0]) * z, h / 2 - (p[1] - mid[1]) * z]; };
  const back = (x, y) => { const [w, h] = size(); return [(x - w / 2) / z + mid[0], (h / 2 - y) / z + mid[1]]; };
  const local = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const place = (e) => back(...local(e));
  const info = (id) => TOOLS.find((t) => t[0] === id), plain = (s) => s.t === "dot" || s.t === "dim";
  const slackOf = (e) => (e.pointerType === "touch" ? 18 : 9) / z;

  /* ── what is kept ── */
  function changed() { cross = shade = null; ways.clear(); wrong = []; k.keep(); }
  function commit(next, choose = []) {
    past.push(JSON.stringify(list()));
    if (past.length > 80) past.shift();
    ahead = [];
    k.put(next);
    chosen = new Set(choose);
    changed();
    show();
  }
  const add = (s) => commit([...list(), fold && !plain(s) ? { ...s, fold: true } : s]);
  function step(from, to, done, none) {
    if (!from.length) return k.say(none);
    to.push(JSON.stringify(list()));
    k.put(JSON.parse(from.pop()));
    chosen.clear();
    changed();
    show();
    k.say(done);
  }
  function undo() {
    if (pts.length) { pts.pop(); if (!pts.length) stop(); k.keys(); return draw(); }
    step(past, ahead, "Taken back.", "There is nothing to take back.");
  }
  const redo = () => step(ahead, past, "Done again.", "There is nothing to do again.");

  /* ── lining things up ── */
  function snap(p, e, { from = null, skip = null, loose = false } = {}) {
    const near = (e.pointerType === "touch" ? 20 : 11) / z;
    let best = null;
    const look = (c, pull = 1) => { const d = dist(c.p, p); if (d < near * pull && (!best || d < best.d)) best = { d, p: c.p, n: c.n }; };
    if (pts.length > 2 && CHAIN.has(tool)) look({ p: pts[0], n: "close the shape" }, 1.2);
    if (pts.length > 1 && CHAIN.has(tool)) look({ p: pts[pts.length - 1], n: "stop here" }, 0.8);
    list().forEach((s, i) => { if (!skip?.has(i)) catches(s).forEach((c) => look(c)); });
    if (!skip) (cross ||= crossed(list())).forEach((c) => look(c));
    if (best) return best;
    const fine = grid ? 0.5 : 0.1, whole = (v, g = fine) => Math.round(v / g) * g;
    if (from && dist(from, p) > 0.2) { // level, upright, or half way between
      const a = Math.atan2(p[1] - from[1], p[0] - from[0]), q = (Math.round(a / (Math.PI / 4)) * Math.PI) / 4, slant = Math.abs(Math.sin(2 * q)) > 0.5, L = whole(dist(from, p), slant ? 0.1 : fine);
      if (Math.abs(a - q) < 0.045) return { p: [from[0] + Math.cos(q) * L, from[1] + Math.sin(q) * L], n: slant ? "45°" : Math.abs(Math.cos(q)) > 0.5 ? "level" : "upright" };
    }
    if (loose) return { p };
    let on = null;
    list().forEach((s, i) => { if (skip?.has(i) || plain(s)) return; const n = away(s, p); if (n.d < near * 0.5 && (!on || n.d < on.d)) on = n; });
    return on ? { p: on.q, n: "on the line" } : { p: [whole(p[0]), whole(p[1])] };
  }

  /* ── what is being drawn ── */
  function make(q) {
    const [a, b, c] = q, n = q.length;
    if (!a) return null;
    if (tool === "dot") return { t: "dot", c: R(a) };
    if (!b) return null;
    if (CHAIN.has(tool)) {
      if (n === 2) return dist(a, b) < 0.02 ? null : { t: "line", p: [R(a), R(b)] };
      const ring = n > 3 && dist(a, q[n - 1]) < 0.02;
      return { t: tool === "line" ? "poly" : "curve", p: (ring ? q.slice(0, -1) : q).map(R), ring };
    }
    if (tool === "rect") return Math.abs(a[0] - b[0]) < 0.05 || Math.abs(a[1] - b[1]) < 0.05 ? null : rect(a, b);
    if (tool === "arc") return c ? arc3(a, b, c) : { t: "line", p: [R(a), R(b)] };
    if (dist(a, b) < 0.05) return null;
    if (tool === "circle") return { t: "circle", c: R(a), r: r3(dist(a, b)) };
    if (tool === "ngon") return { t: "ngon", c: R(a), r: r3(dist(a, b)), n: Math.max(3, Math.min(20, Math.round(locked.n || 6))), a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    return tool === "dim" ? { t: "dim", p: [R(a), R(b)], o: c ? dimSide([a, b], c) : 1 } : null;
  }
  /* sizes that have been typed hold the point that is being placed to them */
  function held(p) {
    const a = pts[pts.length - 1];
    if (!a || !p) return p;
    const L = dist(a, p), way = L < 1e-6 ? Math.PI / 2 : Math.atan2(p[1] - a[1], p[0] - a[0]);
    if (tool === "line" && (locked.l || locked.a !== undefined)) { const w = locked.a !== undefined ? (locked.a * Math.PI) / 180 : way, l = locked.l || L; return [a[0] + Math.cos(w) * l, a[1] + Math.sin(w) * l]; }
    if (tool === "rect") return [locked.w ? a[0] + (p[0] < a[0] ? -1 : 1) * locked.w : p[0], locked.d ? a[1] + (p[1] < a[1] ? -1 : 1) * locked.d : p[1]];
    if ((tool === "circle" || tool === "ngon") && locked.r) return [a[0] + Math.cos(way) * locked.r, a[1] + Math.sin(way) * locked.r];
    return p;
  }
  /* sizes typed before anything is pressed: the first press places the whole of it there */
  function ready(q) {
    if (!q) return null;
    if (tool === "rect" && locked.w && locked.d) return rect(R(q), R([q[0] + locked.w, q[1] + locked.d]));
    if ((tool === "circle" || tool === "ngon") && locked.r) return make([q, [q[0], q[1] + locked.r]]);
    if (tool === "line" && locked.l && locked.a !== undefined) { const w = (locked.a * Math.PI) / 180; return { t: "line", p: [R(q), R([q[0] + Math.cos(w) * locked.l, q[1] + Math.sin(w) * locked.l])] }; }
    return null;
  }
  const choosing = () => tool === "pick" || tool === "direct";
  /* the point nearest p that the direct selection tool can take: the chosen shape's first, handles and
     all, then the points of every other one → { i: which shape, g: which of its grips } or null */
  function pointNear(p, slack) {
    let best = null;
    const look = (i, many) => { const s = list()[i]; if (!s || s.t === "dot" || s.t === "free" || s.t === "curve") return; grips(s).slice(0, many ? undefined : s.t === "bez" ? s.p.length : undefined).forEach((q, g) => { const d = dist(q, p); if (d < slack && (!best || d < best.d)) best = { i, g, d }; }); };
    for (const i of chosen) look(i, true);
    if (best) return best;
    list().forEach((_, i) => { if (!chosen.has(i)) look(i, false); });
    return best;
  }
  /* ── the pen: corners, or smooth bends pulled out by dragging ── */
  let nodes = [];
  function penDown(e, q, slack) {
    if (nodes.length > 2 && dist(q, nodes[0].p) < slack) return penDone(true);
    if (nodes.length && dist(q, nodes[nodes.length - 1].p) < slack) return penDone(false);
    nodes.push({ p: R(q), h: null });
    down = { node: nodes.length - 1, x: e.clientX, y: e.clientY };
    k.keys(); draw();
  }
  /* what the pen drew: its points and handles are kept, to be moved again with the arrow tool */
  function penShape(list, ring) {
    if (list.length < 2) return null;
    if (list.length === 2 && !ring && list.every((n) => !n.h)) return { t: "line", p: list.map((n) => n.p) };
    return { t: "bez", p: list.map((n) => R(n.p)), hd: list.map((n) => (n.h ? R([n.p[0] + n.h[0], n.p[1] + n.h[1]]) : null)), ...(ring ? { ring } : {}) };
  }
  /* double-press a point of a pen shape: a corner becomes a smooth bend, and a bend a corner */
  svg.addEventListener("dblclick", (e) => {
    const one = choosing() && chosen.size === 1 ? picks()[0] : null, at = [...chosen][0];
    if (one?.t !== "bez") return;
    const p = place(e), i = one.p.findIndex((q) => dist(q, p) < slackOf(e) * 1.5);
    if (i < 0) return;
    const n = one.p.length, a = one.p[i], before = one.p[(i + n - 1) % n], after = one.p[(i + 1) % n], first = !one.ring && i === 0, last = !one.ring && i === n - 1;
    const u = first ? [after[0] - a[0], after[1] - a[1]] : last ? [a[0] - before[0], a[1] - before[1]] : [after[0] - before[0], after[1] - before[1]], L = Math.hypot(...u) || 1, reach = dist(a, after === a ? before : after) / 3 || 1;
    const hd = one.hd.map((h, k) => (k !== i ? h : h ? null : R([a[0] + (u[0] / L) * reach, a[1] + (u[1] / L) * reach])));
    commit(list().map((q, k) => (k === at ? { ...one, hd } : q)), [at]);
    k.say(hd[i] ? "A smooth bend now. Drag its blue handles to shape it." : "A sharp corner now.", "good");
  });
  function penDone(ring) { const s = penShape(nodes, ring); nodes = []; done(s); }
  const let_go = () => { locked = Object.fromEntries(Object.entries(locked).filter(([q]) => STAYS.includes(q))); };
  function stop() { pts = []; nodes = []; trial = null; let_go(); fields(); }
  function done(s) { stop(); if (!s) return draw(); add(s); tell(s); }
  const finish = () => done(make(pts)); // a chain of lines ends where it is
  function tell(s) {
    const words = sizes(s).map((q) => `${q.name.toLowerCase()} ${fig(q.v)}${q.u === "cm" ? " cm" : q.u}`).join(", ");
    k.say(s.t === "dot" ? "Marked. Punch there once it is cut out." : s.t === "dim" ? `${fig(dist(...s.p))} cm, written on the plan.` : `${closed(s) ? "A closed shape" : s.t === "line" ? "A line" : "Drawn"}${words ? `: ${words}` : ""}.${fold ? " It is dashed: fold along it." : ""}`, "good");
  }
  function point(p) { // one more place pressed
    pts.push(p);
    let_go();
    if (CHAIN.has(tool) ? pts.length > 3 && dist(pts[0], p) < 0.02 : pts.length >= NEED[tool]) return finish();
    fields();
    k.keys();
    draw();
  }
  function typed() { // Enter in a size box
    if (pts.length) { const a = pts[pts.length - 1]; return point(held(cur && dist(cur, a) > 0.02 ? cur : [a[0] + 1, a[1] + (tool === "rect" ? 1 : 0)])); }
    // nothing pressed yet: it goes in the middle of what is seen
    const c = mid.map((v) => Math.round(v * 2) / 2);
    if (tool === "rect" && locked.w && locked.d) return done(rect([c[0] - locked.w / 2, c[1] - locked.d / 2], [c[0] + locked.w / 2, c[1] + locked.d / 2]));
    if ((tool === "circle" || tool === "ngon") && locked.r) return done(make([c, [c[0], c[1] + locked.r]]));
    if (tool === "line" && locked.l) { if (locked.a === undefined) locked.a = 0; const s = ready(c); point(s.p[0]); return point(s.p[1]); }
    k.say(CHANGE.has(tool) ? info(tool)[4].split(". ")[1] : "Type every size, or press a place on the paper.");
  }

  /* ── the boxes to type in ── */
  function fields() {
    if (tool === "pick" && chosen.size > 1) {
      if (form.dataset.sig !== "merge") { form.dataset.sig = "merge"; form.innerHTML = WAYS.map(([id, name]) => `<button type="button" class="pp-plain mk-merge" data-merge="${id}" aria-label="${name}" data-tip="${name}">${MERGE[id](24)}</button>`).join(""); }
      form.parentElement.hidden = false;
      lift();
      return;
    }
    const one = choosing() && chosen.size === 1 ? picks()[0] : null, want = one ? sizes(one).map((q) => [q.k, q.name, q.u, q.v]) : START[tool] || [], sig = `${tool}:${want.map((q) => q[0]).join()}`;
    if (form.dataset.sig !== sig) {
      form.dataset.sig = sig;
      form.innerHTML = want.map(([id, name, unit]) => `<label>${name} <input data-size="${id}" type="text" inputmode="decimal" autocomplete="off" maxlength="6" />${unit ? ` <span>${unit}</span>` : ""}</label>`).join("");
    }
    if (!one) for (const [id, , , v] of want) if (v && locked[id] === undefined && document.activeElement?.dataset.size !== id) locked[id] = v;
    form.parentElement.hidden = !want.length;
    lift();
    const live = !one && pts.length && cur ? make(CHAIN.has(tool) ? [pts[pts.length - 1], cur] : [...pts, cur]) : null, seen = live ? Object.fromEntries(sizes(live).map((q) => [q.k, q.v])) : {};
    for (const i of form.querySelectorAll("input")) {
      if (i === document.activeElement) continue;
      const id = i.dataset.size, v = one ? want.find((q) => q[0] === id)[3] : locked[id] ?? seen[id];
      i.value = v === undefined ? "" : fig(v);
    }
  }
  /* the size box sits just above the keys, however many rows of them there are now */
  function lift() { const a = $("actions").getBoundingClientRect(), b = box.getBoundingClientRect(); form.parentElement.style.bottom = `${Math.max(0, b.bottom - a.top) + 10}px`; }
  new ResizeObserver(lift).observe($("actions"));
  const number = (t) => { const s = t.trim().replace(",", ".").replace(/\s*(cm|°)$/, ""); return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN; };
  form.addEventListener("input", (e) => {
    if (choosing()) return;
    const v = number(e.target.value), id = e.target.dataset.size;
    if (Number.isFinite(v) && (v > 0 || id === "a" || (id === "b" && v === 0)) && Math.abs(v) <= (id === "a" ? 360 : 60)) locked[id] = v; else delete locked[id];
    if (pts.length && cur) cur = held(cur);
    draw();
  });
  form.addEventListener("focusin", (e) => e.target.select?.());
  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-merge]");
    if (!b) return;
    b.blur();
    const order = [...chosen], { made, why } = merge(b.dataset.merge, order.map((i) => list()[i]));
    if (why) return k.say(why, "warn");
    const used = new Set(order.filter((i) => closed(list()[i]) && !list()[i].fold)), kept = list().filter((_, i) => !used.has(i));
    commit([...kept, ...made], made.map((_, n) => kept.length + n));
    const folds = made.filter((s) => s.fold).length, name = WAYS.find((q) => q[0] === b.dataset.merge)[1].split(":")[0];
    k.say(`${name}. ${folds ? `${made.length - folds} outline and ${folds} fold lines` : `${made.length} shape${made.length > 1 ? "s" : ""}`} now. The back arrow key undoes it.`, "good");
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  function setOne(i) {
    const at = [...chosen][0], s = list()[at], v = number(i.value), was = s && sizes(s).find((q) => q.k === i.dataset.size);
    if (!was || Math.abs(was.v - v) < 1e-9) return;
    const next = resized(s, was.k, v);
    if (!next) { i.value = fig(was.v); return k.say("That size will not work here.", "warn"); }
    commit(list().map((q, n) => (n === at ? next : q)), [at]);
    k.say(`${was.name}: ${fig(v)}${was.u === "cm" ? " cm" : was.u}.`, "good");
  }
  form.addEventListener("change", (e) => { if (choosing()) setOne(e.target); });
  form.addEventListener("keydown", (e) => {
    if (!e.target.matches("input")) return; // a merge button: the board's own keys still work
    e.stopPropagation();
    if (e.key === "Escape") { e.target.blur(); if (pts.length) stop(); k.keys(); return draw(); }
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (choosing()) { setOne(e.target); return e.target.select(); }
    e.target.blur();
    typed();
  });

  /* ── the pointer ── */
  const fingers = new Map();
  let pinch = null;
  function pinched() { // two fingers slide and zoom
    const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!pinch) { pinch = { d, z, at: back(...m) }; if (down?.first) stop(); down = lasso = trial = null; return; }
    z = Math.max(LEAST, Math.min(MOST, (pinch.z * d) / pinch.d));
    const now = back(...m);
    mid = [mid[0] + pinch.at[0] - now[0], mid[1] + pinch.at[1] - now[1]];
    draw();
  }
  svg.addEventListener("pointerdown", (e) => {
    if (form.contains(document.activeElement)) document.activeElement.blur();
    svg.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, local(e));
    if (fingers.size > 1) return pinched();
    const p = place(e), slack = slackOf(e);
    if (e.button > 0) { down = { pan: local(e), mid }; return; }
    if (tool === "pencil") { down = { pen: [p] }; return; }
    if (tool === "pen") return penDown(e, snap(p, e, { from: nodes[nodes.length - 1]?.p }).p, slack);
    if (CHANGE.has(tool)) return change(e, p);
    if (tool === "direct") {
      const near = pointNear(p, slack);
      if (near) { chosen = new Set([near.i]); down = { grip: near.g, at: near.i, was: list()[near.i], loose: true }; return show(); }
      const i = hit(list(), p, slack);
      chosen = i >= 0 ? new Set([i]) : new Set();
      if (i >= 0) k.say(list()[i].t === "bez" ? "Its points and handles are showing. Drag any one of them." : "Its points are showing. Drag any one of them.");
      return show();
    }
    if (tool === "pick") {
      const one = chosen.size === 1 ? picks()[0] : null, g = one ? grips(one).findIndex((q) => dist(q, p) < slack) : -1;
      if (g >= 0) { down = { grip: g, at: [...chosen][0], was: one }; return; }
      const i = hit(list(), p, slack);
      if (i < 0) { down = { box: p, add: e.shiftKey }; if (!e.shiftKey && chosen.size) { chosen.clear(); show(); } return; }
      if (e.shiftKey) { if (!chosen.delete(i)) chosen.add(i); return show(); }
      const fresh = !chosen.has(i);
      if (fresh) { chosen = new Set([i]); show(); }
      down = { move: p, x: e.clientX, y: e.clientY, fresh, i, copy: e.altKey };
      return;
    }
    if (tool === "dim" && pts.length === 2) return point(p);
    const s = snap(p, e, { from: pts[pts.length - 1], loose: tool === "arc" && pts.length === 2 }), q = held(s.p);
    if (pts.length && dist(q, pts[pts.length - 1]) < 1e-6) { if (CHAIN.has(tool) && pts.length > 1) finish(); return; } // pressed twice: that is the end
    cur = q; snapped = s;
    const first = !pts.length, whole = first && ready(q);
    if (whole) { cur = null; if (whole.t !== "line") return done(whole); const [a, b] = whole.p; point(a); point(b); return; }
    point(q);
    if (first && pts.length) down = { first, x: e.clientX, y: e.clientY };
  });
  svg.addEventListener("pointermove", (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, local(e));
    if (fingers.size > 1) return pinched();
    const p = place(e);
    if (down?.pan) { const l = local(e); mid = [down.mid[0] - (l[0] - down.pan[0]) / z, down.mid[1] + (l[1] - down.pan[1]) / z]; return draw(); }
    if (down?.grip !== undefined) {
      const { was, grip, at } = down, side = was.t === "dim" && grip === 2;
      snapped = side ? null : snap(p, e, { skip: new Set([at]), from: was.t === "line" ? was.p[1 - grip] : null });
      down.now = gripped(was, grip, side ? p : snapped.p, down.loose);
      trial = { at: new Map([[at, down.now]]) };
      for (const q of sizes(down.now)) { const i = form.querySelector(`[data-size="${q.k}"]`); if (i) i.value = fig(q.v); }
      return draw();
    }
    if (down?.move) return carry(e, p);
    if (down?.box) { lasso = [down.box, p]; return draw(); }
    if (down?.pen) { if (dist(down.pen[down.pen.length - 1], p) > 2 / z) down.pen.push(p); return draw(); }
    if (down?.node !== undefined) { const n = nodes[down.node]; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) n.h = [p[0] - n.p[0], p[1] - n.p[1]]; cur = null; return draw(); }
    if (CHANGE.has(tool)) { trial = e.pointerType === "touch" ? null : preview(e, p); return draw(); }
    if (tool === "pencil") return;
    if (tool === "pen") { snapped = snap(p, e, { from: nodes[nodes.length - 1]?.p }); cur = snapped.p; return draw(); }
    if (tool === "pick") { svg.style.cursor = hit(list(), p, slackOf(e)) >= 0 ? "move" : "default"; return; }
    if (tool === "direct") { svg.style.cursor = pointNear(p, slackOf(e)) ? "pointer" : "default"; return; }
    snapped = tool === "dim" && pts.length === 2 ? null : snap(p, e, { from: pts[pts.length - 1], loose: tool === "arc" && pts.length === 2 });
    cur = snapped ? held(snapped.p) : p;
    fields();
    draw();
  });
  /* a corner, end or middle of what is carried takes hold of one that is near; otherwise it goes by the grid */
  function carry(e, p) {
    if (!down.going && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return;
    down.going = true;
    down.mine ||= picks().flatMap(catches).slice(0, 60);
    down.others ||= list().flatMap((s, i) => (chosen.has(i) ? [] : catches(s))).slice(0, 400);
    const raw = [p[0] - down.move[0], p[1] - down.move[1]], g = grid ? 0.5 : 0.1;
    let best = null;
    for (const a of down.mine) for (const b of down.others) { const d = [b.p[0] - a.p[0], b.p[1] - a.p[1]], off = dist(d, raw); if (off < 10 / z && (!best || off < best.off)) best = { off, d, p: b.p, n: b.n }; }
    down.by = best ? best.d : raw.map((v) => Math.round(v / g) * g);
    snapped = best;
    trial = { at: new Map([...chosen].map((i) => [i, moved(list()[i], down.by)])) };
    k.say(`${down.copy ? "A copy, moved" : "Moved"} ${fig(Math.abs(down.by[0]))} cm ${down.by[0] < 0 ? "left" : "right"} and ${fig(Math.abs(down.by[1]))} cm ${down.by[1] < 0 ? "down" : "up"}.`);
    draw();
  }
  function up(e) {
    fingers.delete(e.pointerId);
    if (pinch) { if (!fingers.size) pinch = null; return; }
    const d = down, t = trial, b = lasso;
    down = lasso = null;
    if (!d) return;
    snapped = null;
    if (d.grip !== undefined || d.move) trial = null;
    if (e.type === "pointercancel") { trial = null; if (d.first) stop(); return draw(); }
    if (d.grip !== undefined) return d.now ? commit(list().map((q, i) => (i === d.at ? d.now : q)), [d.at]) : draw();
    if (d.move) {
      if (d.going && (d.by[0] || d.by[1]) && d.copy) { // Alt held: the copies go, the first ones stay
        const n = list().length, more = [...chosen].map((i) => t.at.get(i));
        echo = { at: more.map((_, i) => n + i), by: d.by };
        commit([...list(), ...more], echo.at);
        return k.say("A copy. Duplicate again (Ctrl+D) for another the same distance on.", "good");
      }
      if (d.going && (d.by[0] || d.by[1])) {
        if (echo && same(echo.at)) echo.by = [echo.by[0] + d.by[0], echo.by[1] + d.by[1]]; // a copy moved on: that is the step to repeat
        return commit(list().map((q, i) => t.at.get(i) || q), [...chosen]);
      }
      if (!d.fresh && !d.going) chosen = new Set([d.i]);
      return show();
    }
    if (d.box) {
      if (!b || dist(...b) < 6 / z) return draw();
      const [x0, x1] = [b[0][0], b[1][0]].sort((p, q) => p - q), [z0, z1] = [b[0][1], b[1][1]].sort((p, q) => p - q);
      list().forEach((s, i) => { if (outline(s).every((q) => q[0] >= x0 && q[0] <= x1 && q[1] >= z0 && q[1] <= z1)) chosen.add(i); });
      show();
      return k.say(chosen.size ? `${chosen.size} chosen.${chosen.size > 1 ? " Drag one and they all move." : ""}` : "Nothing is wholly inside that box.");
    }
    if (d.pen) { const s = freehand(d.pen); return done(s); }
    if (d.node !== undefined) { const n = nodes[d.node]; k.say(n?.h ? "A smooth bend. Press for the next point, or the first one to close." : nodes.length > 2 ? "A corner. Press the first point to close the shape, or this one again to stop." : "A corner. Press for the next point; drag as you press for a bend."); return draw(); }
    // dragged from one place to the other, and not pressed twice
    if (d.first && pts.length === 1 && cur && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 && dist(cur, pts[0]) > 0.05) { point(cur); if (tool === "line") finish(); }
  }
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);
  svg.addEventListener("pointerleave", () => { if (!down && !pts.length && snapped) { snapped = null; draw(); } });
  svg.addEventListener("contextmenu", (e) => e.preventDefault());
  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const at = local(e), p = back(...at);
    z = Math.max(LEAST, Math.min(MOST, z * Math.exp(-e.deltaY * 0.0014)));
    const q = back(...at);
    mid = [mid[0] + p[0] - q[0], mid[1] + p[1] - q[1]];
    draw();
  }, { passive: false });

  /* ── trim, offset, round ── */
  function preview(e, p) {
    const slack = slackOf(e);
    if (tool === "trim") { const t = trimAt(list(), p, slack); return t && { gone: t.cut, trim: t }; }
    if (tool === "corner") { const c = cornered(list(), p, locked.b ?? 1, slack * 1.8); return c && { spot: c.c, corner: c }; }
    const i = hit(list(), p, 60 / z, plain), s = i >= 0 && offset(list()[i], locked.o || 0.5, p);
    return s ? { extra: s } : null;
  }
  function change(e, p) {
    const t = preview(e, p), on = hit(list(), p, slackOf(e), plain);
    trial = null;
    if (!t) {
      draw();
      return k.say(tool === "trim" ? (on >= 0 ? "No other line crosses that one, so there is nothing to trim it to. To take all of it away, choose it and press the bin." : "Press on the bit of line that should go.")
        : tool === "corner" ? "Press right on a corner." : "Press nearer to a shape. If you did, it is too small to go in that far.", "warn");
    }
    if (t.trim) { commit([...list().filter((_, n) => n !== t.trim.i), ...t.trim.rest]); return k.say("Trimmed.", "good"); }
    if (t.corner) { commit(t.corner.shapes); return k.say(locked.b === 0 ? "Square again." : `Rounded, with a radius of ${fig(locked.b ?? 1)} cm.`, "good"); }
    commit([...list(), t.extra]);
    k.say(`Another, ${fig(locked.o || 0.5)} cm from the first.`, "good");
  }

  /* ── drawing it all ── */
  const way = (s) => { let w = ways.get(s); if (!w) { w = outline(s); ways.set(s, w); } return w; };
  const path = (p) => `M${p.map((q) => X(q).map((v) => v.toFixed(1)).join(" ")).join("L")}`;
  const words = ([x, y], t, { a = "middle", s = 13, c = INK, turn = 0 } = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" dominant-baseline="central" font-size="${s}" font-weight="700" fill="${c}" stroke="#fffdf8" stroke-width="4" paint-order="stroke"${turn ? ` transform="rotate(${turn.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"` : ""}>${t}</text>`;
  const half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  function written(s, c = BLUE) { // a size, with its arrows
    const { line, legs } = dimLine(s), [A, Z] = line.map(X), L = Math.hypot(Z[0] - A[0], Z[1] - A[1]) || 1, u = [(Z[0] - A[0]) / L, (Z[1] - A[1]) / L];
    const tip = (p, d) => [-1, 1].map((e) => `M${p[0]} ${p[1]}l${(u[0] * 9 + u[1] * 3.6 * e) * d} ${(u[1] * 9 - u[0] * 3.6 * e) * d}`).join("");
    let t = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
    if (t > 90.5 || t < -89.5) t += 180;
    return `<path d="${legs.map(path).join("")}" stroke="${c}" stroke-width="1" opacity="0.6"/><path d="${path(line)}${tip(A, 1)}${tip(Z, -1)}" stroke="${c}" stroke-width="1.6" fill="none"/>${words(half(A, Z), `${fig(dist(...s.p))} cm`, { c, turn: t })}`;
  }
  function drawn(s, on) {
    if (s.t === "dim") return written(s, on ? PICKED : BLUE);
    if (s.t === "dot") { const [x, y] = X(s.c), c = on ? PICKED : RED; return `<path d="M${x - 8} ${y}h16M${x} ${y - 8}v16" stroke="${c}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="4" fill="none" stroke="${c}" stroke-width="2"/>`; }
    return `<path d="${path(way(s))}" fill="none" stroke="${on ? PICKED : s.fold ? FOLD : INK}" stroke-width="${on ? 3.4 : 2.4}" stroke-linejoin="round" stroke-linecap="round"${s.fold ? ' stroke-dasharray="9 6"' : ""}/>`;
  }
  const W = SHEET.w / 2, D = SHEET.d / 2, RIM = [[-W, -D], [W, -D], [W, D], [-W, D]];
  const onCard = (b) => b.x0 > -W - 0.01 && b.x1 < W + 0.01 && b.z0 > -D - 0.01 && b.z1 < D + 0.01;
  const marked = (s) => (s.t === "path" ? { ...s, t: "free" } : s); // a pencil mark, as a shape to draw
  function lit() { // what the cuts close in, shaded as the card it will be
    if (shade) return shade;
    const cuts = strokes(list().filter((s) => !plain(s) && !s.fold && onCard(bounds([s])))).map((s) => outline(marked(s)));
    try { shade = cuts.length ? faces(cuts).filter((f) => !f.some((q) => ringDist(RIM, q) < 0.02)) : []; } catch { shade = []; }
    return shade;
  }
  function label(s) { // the sizes of one shape, beside it
    if (plain(s)) return "";
    const v = Object.fromEntries(sizes(s).map((q) => [q.k, q.v])), b = bounds([s]), c = PICKED;
    const side = (p, q, t) => { const A = X(p), Z = X(q), m = X([b.x, b.z]), h = half(A, Z), l = Math.hypot(Z[0] - A[0], Z[1] - A[1]) || 1; let n = [-(Z[1] - A[1]) / l, (Z[0] - A[0]) / l]; if (n[0] * (h[0] - m[0]) + n[1] * (h[1] - m[1]) < 0) n = n.map((x) => -x); return words([h[0] + n[0] * 30, h[1] + n[1] * 16], `${fig(t)} cm`, { c }); };
    if (s.t === "line") return side(...s.p, v.l);
    if (v.w) return side(s.p[0], s.p[1], dist(s.p[0], s.p[1])) + side(s.p[1], s.p[2], dist(s.p[1], s.p[2]));
    if (v.r) { const g = grips(s)[0]; return `<path d="${path([s.c, g])}" stroke="${c}" stroke-width="1.4" stroke-dasharray="4 3"/>${words(X(half(s.c, g)), `r ${fig(v.r)} cm`, { c })}`; }
    const [x, y] = X([b.x, b.z0]);
    return words([x, y + 18], `${fig(b.w)} by ${fig(b.d)} cm`, { c });
  }
  let asked = 0;
  function draw() { if (open && !asked) asked = requestAnimationFrame(() => { asked = 0; paint(); }); }
  function ruled(w, h) { // a line to every half centimetre, and a strong one to every five
    const a = back(0, h), b = back(w, 0), lines = { fine: "", bold: "" };
    const rule = (v, d) => { if (v % 5 === 0) lines.bold += d; else if (z > 20 || v % 1 === 0) lines.fine += d; };
    for (let x = Math.ceil(a[0] * 2) / 2; x < b[0]; x += 0.5) rule(x, `M${X([x, 0])[0].toFixed(1)} 0V${h}`);
    for (let y = Math.ceil(a[1] * 2) / 2; y < b[1]; y += 0.5) rule(y, `M0 ${X([0, y])[1].toFixed(1)}H${w}`);
    return `<path d="${lines.fine}" stroke="#6fb7e8" stroke-width="0.6" opacity="0.45"/><path d="${lines.bold}" stroke="#6fb7e8" stroke-width="1.2" opacity="0.7"/>`;
  }
  function paint() {
    const [w, h] = size(), out = [], [x0, y0] = X([-W, D]), [x1, y1] = X([W, -D]), want = ghost && k.plan(), dash = ' stroke-dasharray="9 6"';
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    out.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#fffdf8" stroke="#c9995f" stroke-width="2.5"/>`);
    for (const f of lit()) out.push(`<path d="${path(f)}Z" fill="#dfb783" opacity="0.42"/>`);
    out.push(ruled(w, h), words([x0 + 4, y1 + 13], "one sheet of card, 21 by 17.4 cm", { a: "start", s: 12, c: "#8a5f33" }));
    if (want) for (const s of perfect(want).filter(Boolean)) out.push(`<path d="${path(outline(marked(s)))}" fill="none" stroke="#8a8174" stroke-width="1.6" stroke-dasharray="2 5"/>`);
    list().forEach((s, i) => out.push(drawn(trial?.at?.get(i) || s, chosen.has(i))));
    for (const q of wrong) { const [x, y] = X(q); out.push(`<circle cx="${x}" cy="${y}" r="4" fill="${RED}"/>`); }
    if (tool === "direct") for (const [n, s] of list().entries()) { // every point there is to take hold of
      if (chosen.has(n) || s.t === "dot" || s.t === "dim" || s.t === "free" || s.t === "curve") continue;
      for (const q of s.t === "bez" ? s.p : grips(s)) { const [x, y] = X(q); out.push(`<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="#fffdf8" stroke="${INK}" stroke-width="1.4"/>`); }
    }
    if (chosen.size === 1 && choosing()) {
      const i = [...chosen][0], s = trial?.at?.get(i) || list()[i];
      if (s?.t === "bez") { // the pen's points, and the handles of its bends
        const n = s.p.length;
        handlesOf(s).forEach(([k], m) => { const [x, y] = X(s.p[k]), [hx, hy] = X(grips(s)[n + m]); out.push(`<path d="M${x} ${y}L${hx} ${hy}" stroke="${BLUE}" stroke-width="1.4"/><circle cx="${hx}" cy="${hy}" r="4" fill="${BLUE}"/>`); });
        s.p.forEach((q) => { const [x, y] = X(q); out.push(`<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="#fffdf8" stroke="${PICKED}" stroke-width="2"/>`); });
      } else if (s) { out.push(label(s)); for (const g of grips(s)) { const [x, y] = X(g); out.push(`<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="#fffdf8" stroke="${PICKED}" stroke-width="2"/>`); } }
    }
    if (trial?.gone) out.push(`<path d="${path(trial.gone)}" fill="none" stroke="${RED}" stroke-width="5" stroke-linecap="round" opacity="0.75"/>`);
    if (trial?.spot) { const [x, y] = X(trial.spot); out.push(`<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="${RED}" stroke-width="2.4"/>`); }
    if (trial?.extra) out.push(`<path d="${path(outline(trial.extra))}" fill="none" stroke="${BLUE}" stroke-width="2.4" stroke-dasharray="6 5"/>`);
    if (down?.pen) out.push(`<path d="${path(down.pen)}" fill="none" stroke="${fold ? FOLD : INK}" stroke-width="2.4" stroke-linecap="round"/>`);
    if (pts.length) {
      const s = make(cur ? [...pts, cur] : pts);
      if (s?.t === "dim") out.push(written(s));
      else if (s) out.push(`<path d="${path(outline(s))}" fill="none" stroke="${fold ? FOLD : PICKED}" stroke-width="2.4"${fold ? dash : ""}/>`, label(CHAIN.has(tool) && cur ? { t: "line", p: [pts[pts.length - 1], cur] } : s));
      for (const q of pts) { const [x, y] = X(q); out.push(`<circle cx="${x}" cy="${y}" r="4" fill="${GOLD}" stroke="${INK}" stroke-width="1.4"/>`); }
    }
    if (nodes.length) {
      const s = penShape(cur ? [...nodes, { p: cur, h: null }] : nodes, false);
      if (s) out.push(`<path d="${path(outline(s))}" fill="none" stroke="${fold ? FOLD : PICKED}" stroke-width="2.4"${fold ? dash : ""}/>`);
      nodes.forEach((n, i) => {
        const [x, y] = X(n.p);
        if (n.h) for (const sgn of [1, -1]) { const [hx, hy] = X([n.p[0] + sgn * n.h[0], n.p[1] + sgn * n.h[1]]); out.push(`<path d="M${x} ${y}L${hx} ${hy}" stroke="${BLUE}" stroke-width="1.4"/><circle cx="${hx}" cy="${hy}" r="3.4" fill="${BLUE}"/>`); }
        out.push(`<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="${i ? "#fffdf8" : GOLD}" stroke="${INK}" stroke-width="1.6"/>`);
      });
    }
    if (!pts.length && !nodes.length && cur) { const s = ready(cur); if (s) out.push(`<path d="${path(outline(s))}" fill="none" stroke="${fold ? FOLD : PICKED}" stroke-width="2.2" stroke-dasharray="7 5"/>`, label(s)); }
    if (snapped) { const [x, y] = X(snapped.p); out.push(`<circle cx="${x}" cy="${y}" r="${snapped.n ? 7 : 3}" fill="none" stroke="${RED}" stroke-width="2"/>`, snapped.n ? words([x + 12, y - 14], snapped.n, { a: "start", s: 12, c: RED }) : ""); }
    if (lasso) { const [p, q] = lasso.map(X); out.push(`<rect x="${Math.min(p[0], q[0])}" y="${Math.min(p[1], q[1])}" width="${Math.abs(p[0] - q[0])}" height="${Math.abs(p[1] - q[1])}" fill="rgba(28,111,209,0.12)" stroke="${BLUE}" stroke-width="1.4" stroke-dasharray="5 4"/>`); }
    svg.innerHTML = out.join("");
  }
  function show() { fields(); k.keys(); draw(); }

  /* ── the tools ── */
  rail.innerHTML = `${TOOLS.map(([id, name, letter, pic]) => `<button type="button" class="pp-plain mk-draw" data-draw="${id}" aria-pressed="${id === tool}" aria-label="${name}" aria-keyshortcuts="${letter}" data-tip="${name} (${letter.toUpperCase()})">${pic(26)}</button>`).join("")}<button type="button" class="pp-plain mk-draw" data-fold aria-pressed="false" aria-label="Fold lines" aria-keyshortcuts="f" data-tip="Fold lines (F): dashed, to fold and not cut">${FOLDS(26)}</button>`;
  function pickUp(id) {
    tool = id; cur = snapped = null; locked = {};
    if (!choosing()) chosen.clear();
    stop();
    for (const b of rail.querySelectorAll("[data-draw]")) b.setAttribute("aria-pressed", String(b.dataset.draw === id));
    svg.style.cursor = choosing() ? "default" : "crosshair";
    show();
    k.say(info(id)[4]);
  }
  function folds() {
    if (picks().some((s) => !plain(s))) { // the chosen ones change over
      const on = picks().some((s) => !plain(s) && !s.fold);
      commit(list().map((s, i) => { if (!chosen.has(i) || plain(s)) return s; const { fold: _, ...q } = s; return on ? { ...q, fold: true } : q; }), [...chosen]);
      return k.say(on ? "Dashed: lines to fold along." : "Solid: lines to cut along.", "good");
    }
    fold = !fold;
    rail.querySelector("[data-fold]").setAttribute("aria-pressed", String(fold));
    draw();
    k.say(fold ? "What you draw now is dashed: lines to fold along, not to cut." : "What you draw now is solid: lines to cut along.");
  }
  rail.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { if (b.dataset.draw) pickUp(b.dataset.draw); else folds(); } });

  /* ── what can be done to the ones chosen ── */
  function all(f, what) { const b = bounds(picks()); commit(list().map((s, i) => (chosen.has(i) ? f(s, [b.x, b.z]) : s)), [...chosen]); k.say(what); }
  function bin() { const n = chosen.size; commit(list().filter((_, i) => !chosen.has(i))); k.say(`${n > 1 ? `${n} shapes are` : "That shape is"} rubbed out. The back arrow key brings ${n > 1 ? "them" : "it"} back.`); }
  /* duplicate: a copy a little way off; move it, and the next duplicate goes as far again (step and repeat) */
  let echo = null;
  const same = (at) => at.length === chosen.size && at.every((i) => chosen.has(i));
  function twin() {
    if (!chosen.size) return k.say("Choose a shape first, then duplicate it.");
    const n = list().length, by = echo && same(echo.at) ? echo.by : [1, -1], more = picks().map((s) => moved(s, by));
    echo = { at: more.map((_, i) => n + i), by };
    commit([...list(), ...more], echo.at);
    k.say(by[0] === 1 && by[1] === -1 ? "A duplicate. Drag it where you want it, then duplicate again to repeat the step." : "Another, the same step on.", "good");
  }
  function checkIt() {
    const r = check(strokes(list()), k.plan());
    wrong = r.ok ? [] : r.bad || [];
    draw();
    k.say(r.ok ? "It matches the plan in the picture map. Put it on the card." : r.why, r.ok ? "good" : "warn");
  }
  function print() { // at its true size, in millimetres
    const b = bounds(list());
    if (!b) return k.say("There is nothing on the plan to print yet.", "warn");
    const w = (b.w + 2) * 10, h = (b.d + 2) * 10, P = (p) => [((p[0] - b.x0 + 1) * 10).toFixed(2), ((b.z1 - p[1] + 1) * 10).toFixed(2)], line = (p) => `M${p.map((q) => P(q).join(" ")).join("L")}`;
    const body = list().map((s) => {
      if (s.t === "dot") { const [x, y] = P(s.c); return `<path d="M${x - 2} ${y}h4M${x} ${y - 2}v4" stroke="#000" stroke-width="0.3"/>`; }
      if (s.t === "dim") { const q = dimLine(s), [x, y] = P(half(...q.line)); return `<path d="${[...q.legs, q.line].map(line).join("")}" stroke="${BLUE}" stroke-width="0.2" fill="none"/><text x="${x}" y="${y}" font-size="3.6" text-anchor="middle" dominant-baseline="central" stroke="#fff" stroke-width="1" paint-order="stroke">${fig(dist(...s.p))} cm</text>`; }
      return `<path d="${line(outline(s))}" fill="none" stroke="#000" stroke-width="0.35"${s.fold ? ' stroke-dasharray="3 2"' : ""}/>`;
    }).join("");
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;width:0;height:0;border:0";
    f.setAttribute("aria-hidden", "true");
    f.srcdoc = `<!doctype html><title>My plan</title><style>@page{size:A4 ${w > 200 ? "landscape" : "portrait"};margin:4mm}body{margin:0;font:700 3.4mm monospace}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" font-family="monospace">${body}</svg><p>Print at 100%. Cut the solid lines and fold the dashed ones.</p>`;
    f.onload = () => { f.contentWindow.addEventListener("afterprint", () => f.remove()); f.contentWindow.print(); };
    document.body.append(f);
    k.say("Printing it at its true size. Leave the printer's scale at 100%.");
  }
  /** What goes on the card: the chosen shapes, or all of them → { marks, folds } or { why } */
  function forCard() {
    const l = (chosen.size ? picks() : list()).filter((s) => s.t !== "dim"), b = bounds(l);
    if (!l.some((s) => s.t !== "dot")) return { why: "There is nothing on the plan yet. Draw the shape of a piece first." };
    if (b.w > SHEET.w + 0.02 || b.d > SHEET.d + 0.02) return { why: `That is ${fig(b.w)} by ${fig(b.d)} cm, and a sheet of card is only 21 by 17.4. Choose ${chosen.size ? "fewer shapes" : "the shapes for one sheet"}, then press this again.` };
    return { marks: strokes(onCard(b) ? l : l.map((s) => moved(s, [-b.x, -b.z]))), folds: l.some((s) => s.fold) };
  }
  function fit() { // all of the card, in the part of the screen that nothing lies over
    if (!open) return;
    const f = svg.getBoundingClientRect(), r = (id) => $(id).getBoundingClientRect(), slim = window.innerWidth < 760, shut = (id) => $(id).classList.contains("is-shut");
    const left = slim ? 8 : shut("parts") ? 28 : r("parts").right + 8, right = f.width - (slim ? 8 : shut("help") ? 28 : f.right - r("help").left + 8), top = (slim ? $("parts").querySelector(".pp-receipt").getBoundingClientRect() : r("message")).bottom + 8;
    const low = r("actions").top - 62 /* the size boxes */, b = bounds([{ t: "free", p: RIM }, ...list()]), w = b.w + 0.6, h = b.d + 1.4;
    z = Math.max(LEAST, Math.min(120, (right - left) / w, (low - top) / h));
    mid = [b.x - ((left + right) / 2 - f.width / 2) / z, b.z - 0.4 + ((top + low) / 2 - f.height / 2) / z];
    draw();
  }
  new ResizeObserver(() => { if (open) fit(); }).observe(svg);

  return {
    keys: () => [ // along the bottom
      ...(chosen.size ? [
        { id: "turn", icon: UI.rotateRight, name: "Turn it 15°", press: () => all((s, c) => turned(s, c, -Math.PI / 12), "Turned 15°.") },
        { id: "flipx", icon: UI.reflectY, name: "Flip it, left for right", press: () => all((s, c) => mirrored(s, c), "Flipped, left for right.") },
        { id: "flipy", icon: UI.reflectX, name: "Flip it, top for bottom", press: () => all((s, c) => mirrored(s, c, true), "Flipped, top for bottom.") },
        { id: "copy", icon: UI.copy, name: "Duplicate it (Ctrl+D, or Alt-drag)", press: twin }, { id: "away", icon: UI.trash, name: "Rub it out", press: bin },
      ] : []),
      ...(k.plan() ? [{ id: "check", icon: UI.check, name: "Check it against the picture map", press: checkIt }, { id: "ghost", icon: UI.bulb, name: "Show the picture map's piece faintly", pressed: ghost, press() { ghost = !ghost; k.keys(); draw(); } }] : []),
      { id: "grid", icon: UI.gridlines, name: "Keep to the half centimetres", pressed: grid, press() { grid = !grid; k.keys(); k.say(grid ? "Things settle on the half centimetres." : "Things go anywhere, to the nearest millimetre."); } },
      { id: "undo", icon: UI.undo, name: "Take it back", press: undo, off: !past.length && !pts.length }, { id: "redo", icon: UI.redo, name: "Do it again", press: redo, off: !ahead.length },
      { id: "print", icon: UI.print, name: "Print it at its true size", press: print },
    ],
    key(e) { // → true if it was for the board
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.ctrlKey || e.metaKey) {
        if (key === "z") { if (e.shiftKey) redo(); else undo(); } else if (key === "y") redo(); else if (key === "a") { pickUp("pick"); chosen = new Set(list().keys()); show(); } else if (key === "d" && chosen.size) twin(); else return false;
        return true;
      }
      if (e.altKey) return false;
      if (key === "Escape") { if (pts.length || nodes.length) { stop(); show(); } else if (chosen.size) { chosen.clear(); show(); } else if (tool !== "pick") pickUp("pick"); return true; }
      if (key === "Enter" && pts.length > 1 && CHAIN.has(tool)) { finish(); return true; }
      if (key === "Enter" && tool === "pen" && nodes.length > 1) { penDone(false); return true; }
      if ((key === "Delete" || key === "Backspace") && nodes.length) { nodes.pop(); draw(); return true; }
      if ((key === "Delete" || key === "Backspace") && (chosen.size || pts.length)) { if (pts.length) undo(); else bin(); return true; }
      const to = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[key];
      if (to && chosen.size) { const d = e.shiftKey ? 1 : 0.1; commit(list().map((s, i) => (chosen.has(i) ? moved(s, to.map((v) => v * d)) : s)), [...chosen]); return true; }
      if (/^[\d.]$/.test(key)) { const i = form.querySelector(pts.length && tool === "ngon" ? '[data-size="r"]' : "input"); if (i && !form.parentElement.hidden) i.focus(); return false; } // the figure goes into the box
      if (key === "f") { folds(); return true; }
      const t = TOOLS.find((q) => q[2] === key);
      if (t) pickUp(t[0]);
      return !!t;
    },
    show(on) { open = on; box.hidden = !on; stop(); if (on) { cross = shade = null; ways.clear(); show(); requestAnimationFrame(fit); } },
    forCard, fit,
    draw() { if (open) { wrong = []; show(); } },
    forget() { past = []; ahead = []; chosen.clear(); cross = shade = null; ways.clear(); if (open) { stop(); show(); } },
    say: () => k.say(list().length ? info(tool)[4] : "Draw the shape of a piece here, with exact sizes. Then put it on the card and cut it out."),
    at: (p) => { const r = svg.getBoundingClientRect(), q = X(p); return [q[0] + r.left, q[1] + r.top]; },
    get tool() { return tool; },
  };
}
