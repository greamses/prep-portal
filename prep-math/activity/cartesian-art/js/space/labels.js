/* Labels standing in the 3D graph. Each is a real piece of the page laid over the picture, so its
   mathematics is typeset like everything else, it always faces the reader, and it is the same over
   WebGL and over the plain Canvas. The anchor is a point of the model; the paper may be dragged
   away from it, and a line then ties the two together. */
import { opened, point, project, sample } from "./model.js";
import { between, build } from "./sight.js";
import { mathSpan } from "/utils/components/box-math-input.js";

const NS = "http://www.w3.org/2000/svg";
const tidy = (v) => String(Number(v.toFixed(2)));

function fill(el, l) {
  el.replaceChildren();
  if (l.text) el.append(l.text);
  const maths = [l.math, l.value == null ? "" : (l.math ? "= " : "") + tidy(l.value)].filter(Boolean).join(" ");
  if (maths) el.append(el.childNodes.length ? " " : "", mathSpan(maths));
  if (l.coords) el.append(el.childNodes.length ? " " : "", mathSpan("(" + l.at.map(tidy).join(", ") + ")"));
  if (!el.childNodes.length) el.append("Label");
}

/** The visible surfaces as a coarse net of triangles, to ask whether one stands in front of a label. */
function net(model) {
  const out = [];
  for (const p of model.patches) {
    if (!p.visible || p.alpha < 0.5 || p.strands > 1 || p.xyz.some((f) => f.dependencies.has("i"))) continue;
    const crowd = p.matrices.length > 48;
    const U = crowd ? 6 : 16, V = crowd ? 4 : 10, grid = [];
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++)
      grid.push(sample(p, model.vars, p.range[0] + (i / U) * (p.range[1] - p.range[0]), p.range[2] + (j / V) * (p.range[3] - p.range[2])));
    for (const m of p.matrices) {
      const at = grid.map((g) => point(m, g[0], g[1], g[2]));
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
        const a = j * (U + 1) + i;
        if (p.holes.length && opened(p, grid[a])) continue;
        out.push([at[a], at[a + 1], at[a + U + 1]], [at[a + 1], at[a + U + 2], at[a + U + 1]]);
      }
    }
  }
  return out;
}
function covered(triangles, cam, [x, y, depth], slack) {
  return triangles.some((t) => {
    const [a, b, c] = t.map((p) => project(cam, ...p));
    if (a[2] > 1e5 || b[2] > 1e5 || c[2] > 1e5) return false; // partly behind a reader who stands inside
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-6) return false;
    const v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area;
    const w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
    return v >= 0 && w >= 0 && v + w <= 1 && a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]) > depth + slack;
  });
}

export function labelLayer(view, { onPick, onMove }) {
  const layer = document.createElement("div");
  layer.className = "space-labels";
  const lines = document.createElementNS(NS, "svg");
  layer.append(lines);
  view.append(layer);
  const live = new Map();
  let netOf = null, triangles = [], last = null, roomOf = null, rows = [], more = null, seen = "", asked = 0, again = 0;

  function make(id) {
    const el = document.createElement("div");
    el.className = "space-label";
    el.dataset.label = id;
    const line = document.createElementNS(NS, "line"), dot = document.createElementNS(NS, "circle");
    dot.setAttribute("r", 3);
    lines.append(line, dot);
    layer.append(el);
    const item = { el, line, dot, key: "", hiddenBehind: !!last?.[1].at };
    let from = null;
    el.onpointerdown = (e) => {
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      from = { x: e.clientX, y: e.clientY, dx: item.l.dx, dy: item.l.dy, moved: false };
    };
    el.onpointermove = (e) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!from.moved && Math.hypot(dx, dy) < 4) return;
      from.moved = true;
      item.l.dx = from.dx + dx;
      item.l.dy = from.dy + dy;
      paint(...last);
    };
    el.onpointerup = () => {
      if (!from) return;
      const { moved } = from;
      from = null;
      if (moved) onMove(id, Math.round(item.l.dx), Math.round(item.l.dy)); else onPick(id);
    };
    el.onpointercancel = () => { from = null; };
    return item;
  }

  function paint(model, cam, settled, on) {
    last = [model, cam, settled, on];
    layer.hidden = !on;
    if (!on) return;
    const shown = model.labels.filter((l) => l.visible && !(l.shut && model.cut) && !(cam.at ? l.room === false || l.room === "cut" : l.room === "only" || (l.room && !model.cut))); // what a closed model holds is not named outside
    for (const [id, item] of live) if (!shown.some((l) => l.id === id)) {
      for (const el of [item.el, item.line, item.dot]) el.remove();
      live.delete(id);
    }
    // inside, the question is asked when the reader has moved, but not at every frame of a walk
    let ask = settled;
    if (cam.at) {
      const pose = [...cam.at, ...cam.eye].map((x) => x.toFixed(3)).join() + shown.length, now = performance.now(), fresh = roomOf !== model;
      if (fresh) { rows = []; more = build(model); roomOf = model; seen = ""; }
      // the walls are measured a little at a time; until then nothing is named
      while (more && performance.now() - now < 14) { const { value, done } = more.next(); if (done) more = null; else rows.push(...value); }
      ask = settled && !more && pose !== seen && now - asked > 180;
      if (ask) { seen = pose; asked = performance.now(); }
      else if (more || (settled && pose !== seen)) { clearTimeout(again); again = setTimeout(() => paint(...last), more ? 10 : 200); }
    } else seen = "";
    if (!cam.at && settled && shown.some((l) => l.behind) && netOf !== model) { triangles = net(model); netOf = model; }
    const taken = [];
    for (const l of shown) {
      if (!live.has(l.id)) live.set(l.id, make(l.id));
      const item = live.get(l.id), { el, line, dot } = item;
      item.l = l;
      const key = JSON.stringify([l.text, l.math, l.value, l.coords && l.at]);
      if (key !== item.key) { fill(el, l); item.key = key; }
      el.dataset.size = l.size;
      el.style.setProperty("--c", l.color);
      const at = project(cam, ...l.at);
      // while the model is turning the last answer stands; it is asked again when it rests
      if (cam.at && at[2] > 1e5) item.hiddenBehind = true;
      if (cam.at) { if (ask) item.hiddenBehind = at[2] > 1e5 || !!l.behind && !!between(rows, cam.at, l.at, 0.05, cam.crowded && l.of); }
      else if (settled) item.hiddenBehind = at[2] > 1e5 || !!l.behind && covered(triangles, cam, at, 0.04 * (cam.fit / cam.scale));
      for (const part of [el, line, dot]) part.style.display = item.hiddenBehind ? "none" : "";
      if (item.hiddenBehind) continue;
      const w = el.offsetWidth, h = el.offsetHeight;
      // the name of a point that is in view is in view as a whole, however small the frame
      const W = layer.clientWidth, H = layer.clientHeight, inView = at[0] >= 0 && at[0] <= W && at[1] >= 0 && at[1] <= H;
      const within = (v, half, all) => (inView && all > half * 2 + 8 ? Math.min(all - half - 4, Math.max(half + 4, v)) : v);
      const x = within(at[0] + l.dx, w / 2, W);
      let y = within(at[1] + l.dy, h / 2, H);
      // two labels never lie on each other: the later one steps down
      for (let n = 0; n < 8; n++) {
        const hit = taken.find((r) => Math.abs(r.x - x) < (r.w + w) / 2 + 4 && Math.abs(r.y - y) < (r.h + h) / 2 + 2);
        if (!hit) break;
        y = hit.y + (hit.h + h) / 2 + 3;
      }
      taken.push({ x, y, w, h });
      el.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px)`;
      const tied = l.leader && Math.hypot(x - at[0], y - at[1]) > 12;
      line.style.visibility = dot.style.visibility = tied ? "visible" : "hidden";
      if (!tied) continue;
      for (const [k, v] of Object.entries({ x1: at[0], y1: at[1], x2: x, y2: y })) line.setAttribute(k, v);
      line.style.stroke = dot.style.fill = l.color;
      dot.setAttribute("cx", at[0]);
      dot.setAttribute("cy", at[1]);
    }
  }
  return { paint };
}
