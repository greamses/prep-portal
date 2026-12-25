/* 3D Grapher — rows, editing, camera and the live Santa build. */
import { compileProgram, evaluate, typeset } from "./lang.js";
import { SANTA, CREDIT, finished } from "./santa.js";
import { Scene } from "./scene.js";
import { heroPaint } from "/utils/components/nav-icons.js";

const $ = (id) => document.getElementById(id);
const SAVE = "pp-3d-grapher";
const TIME = "t_ime"; // a row with this name follows the clock
document.querySelector(".g3-paint").innerHTML = heroPaint();

let rows = [], prog = compileProgram([]), editing = null, clock = 0, timeOn = true, build = null, nextId = 1;
let scene = null;
try { scene = new Scene($("view"), { x: $("ax-x"), y: $("ax-y"), z: $("ax-z") }); }
catch (e) { console.warn("3D grapher: no WebGL 2", e); $("nogl").hidden = false; $("play").disabled = true; }

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (calm) timeOn = false;

/* ── Rows ───────────────────────────────────────────────────────────── */
const els = new Map();
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';

function rowEl(r) {
  let li = els.get(r.id);
  if (li) return li;
  li = document.createElement("li");
  li.className = "g3-row";
  li.innerHTML = `<span class="g3-n"></span><button class="g3-dot" type="button"><i></i></button><button class="g3-math" type="button"></button><button class="g3-x" type="button">${CROSS}</button>`;
  const [, dot, math, x] = li.children;
  dot.onclick = () => { r.hidden = !r.hidden; refresh(); };
  math.onclick = () => { stopBuild(); edit(r.id); };
  x.onclick = () => { stopBuild(); rows = rows.filter((q) => q !== r); if (editing === r.id) editing = null; refresh(); };
  els.set(r.id, li);
  return li;
}

function swatch(r, it) {
  try {
    const ast = it.kind === "colour" ? it.ast : it.colorAst;
    if (!ast || it.error) return "";
    const n = it.kind === "surface" ? Math.min(it.shader.count, 3) : 3;
    const cs = Array.from({ length: n }, (_, i) => `rgb(${evaluate(prog, ast, { u: 0.35, v: 0.35 }, i).map((c) => Math.round(c * 255)).join(" ")})`);
    return new Set(cs).size === 1 ? cs[0] : `linear-gradient(90deg,${cs.map((c, i) => `${c} ${(i / n) * 100}% ${((i + 1) / n) * 100}%`).join(",")})`;
  } catch { return ""; }
}

function paintRow(r, i) {
  const li = rowEl(r), it = prog.items.get(r.id) || { kind: "empty" };
  const [n, dot, math, x] = ["n", "dot", "math", "x"].map((k) => li.querySelector(".g3-" + k));
  const surf = it.kind === "surface";
  n.textContent = i + 1;
  dot.disabled = !surf;
  dot.setAttribute("aria-pressed", String(!r.hidden));
  dot.setAttribute("aria-label", surf ? `${r.hidden ? "Show" : "Hide"} equation ${i + 1}` : `Equation ${i + 1} is a definition`);
  dot.style.setProperty("--dot", swatch(r, it) || "var(--ink)");
  x.setAttribute("aria-label", `Delete equation ${i + 1}`);
  const typing = build?.typing === r.id;
  li.classList.toggle("typing", typing);
  li.classList.toggle("on", typing || editing === r.id);
  li.classList.toggle("bad", !!it.error && !typing);
  if (math.dataset.src !== r.src) { math.dataset.src = r.src; math.innerHTML = typeset(r.src) || "&nbsp;"; math.setAttribute("aria-label", r.src || "Empty equation"); }
  math.hidden = editing === r.id;

  let ed = li.querySelector(".g3-edit");
  if (editing === r.id && !ed) {
    ed = document.createElement("div");
    ed.className = "g3-edit";
    ed.innerHTML = '<input aria-label="Equation" spellcheck="false" autocapitalize="off" autocomplete="off"><label>Colour <input aria-label="Colour" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="hsv(200,0.5,0.8)"></label>';
    const [a, b] = ed.querySelectorAll("input");
    a.value = r.src; b.value = r.color || "";
    a.oninput = () => { r.src = a.value; later(); };
    b.oninput = () => { r.color = b.value; later(); };
    ed.onkeydown = (e) => {
      if (e.key === "Escape") { editing = null; refresh(); }
      if (e.key === "Enter") addRow(rows.indexOf(r) + 1);
    };
    li.insertBefore(ed, x);
    a.focus();
  } else if (editing !== r.id && ed) ed.remove();
  if (ed?.isConnected) ed.querySelector("label").hidden = !surf;
  ed = li.querySelector(".g3-edit");
  x.hidden = !!ed;

  let err = li.querySelector(".g3-err");
  if (it.error && !typing) {
    if (!err) { err = document.createElement("p"); err.className = "g3-err"; li.append(err); }
    err.textContent = it.error;
  } else err?.remove();

  let sl = li.querySelector(".g3-slide");
  if (it.kind === "slider" && !build && r.src.includes("=")) {
    if (!sl) {
      sl = document.createElement("div");
      sl.className = "g3-slide";
      sl.innerHTML = '<input type="range" step="0.01">';
      const inp = sl.firstChild;
      inp.oninput = () => {
        const name = prog.items.get(r.id).name;
        if (name === TIME) { timeOn = false; clock = +inp.value; }
        r.src = `${name} = ${inp.value}`;
        refresh(false);
      };
      li.append(sl);
    }
    const v = prog.defs.get(it.name).value, inp = sl.firstChild;
    inp.setAttribute("aria-label", `Value of ${it.name}`);
    if (document.activeElement !== inp) {
      const top = it.name === TIME ? 20 : Math.max(2, Math.abs(v) * 2);
      inp.min = it.name === TIME ? 0 : -top; inp.max = top; inp.value = v;
    }
  } else sl?.remove();
}

let timer;
const later = () => { clearTimeout(timer); timer = setTimeout(refresh, 160); };

function refresh(save = true) {
  prog = compileProgram(rows);
  const ol = $("rows");
  const ids = new Set(rows.map((r) => r.id));
  for (const [id, li] of els) if (!ids.has(id)) { li.remove(); els.delete(id); }
  rows.forEach((r, i) => { const li = rowEl(r); if (ol.children[i] !== li) ol.insertBefore(li, ol.children[i] || null); paintRow(r, i); });
  if (scene) {
    for (const [n, d] of prog.defs) if (d.slider) scene.set(n, n === TIME && timeOn ? clock : d.value);
    scene.sync(rows, prog.items);
  }
  if (save && !build) try { localStorage.setItem(SAVE, JSON.stringify(rows)); } catch {}
}

function edit(id) { editing = id; refresh(); els.get(id)?.scrollIntoView({ block: "nearest" }); }
function addRow(at = rows.length, src = "", color = "") {
  stopBuild();
  const r = { id: "n" + Date.now().toString(36) + nextId++, src, color };
  rows.splice(at, 0, r);
  edit(r.id);
}
function load(list, view, box) {
  stopBuild();
  editing = null;
  rows = list.map((r) => ({ ...r }));
  els.forEach((li) => li.remove()); els.clear();
  if (view) aim(view, box, true);
  refresh();
}

/* ── Camera ─────────────────────────────────────────────────────────── */
let goal = null;
function aim(v, box, now) {
  if (!scene) return;
  goal = { t: v.slice(0, 3), d: v[3], a: v[4], e: v[5], box: box || goal?.box || [...scene.box] };
  if (now) { Object.assign(scene.view, { t: [...goal.t], d: goal.d, a: goal.a, e: goal.e }); scene.box = [...goal.box]; scene.dirty = true; }
}
function glide(dt) {
  if (!goal) return;
  const k = 1 - Math.exp(-dt * 2.2), s = scene.view, mix = (a, b) => a + (b - a) * k;
  s.t = s.t.map((x, i) => mix(x, goal.t[i]));
  s.d = mix(s.d, goal.d); s.a = mix(s.a, goal.a); s.e = mix(s.e, goal.e);
  scene.box = scene.box.map((x, i) => { const y = mix(x, goal.box[i]); return Math.abs(y - goal.box[i]) < 0.005 ? goal.box[i] : y; });
  scene.dirty = true;
  if (!build && Math.abs(s.d - goal.d) + Math.abs(s.a - goal.a) + Math.abs(s.t[2] - goal.t[2]) < 0.004) goal = null;
}
/* Taking the camera by hand: keep the box moving, stop steering the view. */
let hands = false;
function grab() { hands = true; if (goal && !build) { scene.box = [...goal.box]; goal = null; } scene.dirty = true; }
function turn(dx, dy) { const v = scene.view; v.a -= dx; v.e = Math.min(1.5, Math.max(-0.35, v.e + dy)); grab(); }
function zoom(f) { const v = scene.view; v.d = Math.min(70, Math.max(2.5, v.d * f)); grab(); }
if (scene) {
  const c = $("view"), pts = new Map();
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); };
  c.onpointerup = c.onpointercancel = (e) => pts.delete(e.pointerId);
  c.onpointermove = (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    if (pts.size === 1) turn((e.clientX - p[0]) * 0.008, (e.clientY - p[1]) * 0.008);
    const was = pts.size === 2 && gap();
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && gap() > 0) zoom(was / gap());
  };
  c.addEventListener("wheel", (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  c.onkeydown = (e) => {
    const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
    if (k) { e.preventDefault(); turn(...k); }
    if (e.key === "+" || e.key === "=") zoom(0.9);
    if (e.key === "-") zoom(1.1);
  };
  new ResizeObserver(([b]) => { scene.resize(b.contentRect.width, b.contentRect.height); scene.render(); }).observe(c);
}

/* ── The live build ─────────────────────────────────────────────────── */
const CPS = 85, SETTLE = 0.16; // letters a second, pause after each row
const LETTERS = SANTA.reduce((n, s) => n + (Array.isArray(s) ? s[1].length : (s.src || "").length), 0);

function startBuild() {
  load([], SANTA[0].view, SANTA[0].box);
  hands = false;
  build = { i: 0, wait: 0, typed: 0, playing: true, typing: null };
  $("credit").textContent = CREDIT;
  controls();
  refresh();
}
let hush;
function caption(t) { clearTimeout(hush); $("say").textContent = t || ""; $("say").hidden = !t; }
function stopBuild() {
  if (!build) return;
  // leave whole equations behind, never a half-typed one
  const done = finished(SANTA.slice(0, build.i));
  build = null;
  rows = done;
  controls(); caption("");
}
function finishBuild() {
  const last = SANTA.at(-1);
  load(finished());
  aim(last.view, [5.4, 10.4]);
  hands = false;
  caption(last.say);
  hush = setTimeout(caption, 5000);
  $("credit").textContent = CREDIT;
  controls();
}
function controls() {
  $("play").textContent = !build ? "Build Santa" : build.playing ? "Pause" : "Carry on";
  $("skip").hidden = $("bar").hidden = !build;
}
function show(id) {
  const li = els.get(id), ol = $("rows");
  if (li) ol.scrollTop = li.offsetTop - ol.offsetTop - ol.clientHeight * 0.62;
}

/* Types `src` into row r over time; commits once whole. */
function advance(dt) {
  const b = build;
  if (!b?.playing) return;
  dt *= +$("speed").value;
  if ((b.wait -= dt) > 0) return;
  const s = SANTA[b.i];
  if (!s) return finishBuild();
  if (s.say) {
    caption(s.say);
    if (s.view && !hands) aim(s.view, s.box);
    else if (s.box) goal = { ...goal, ...scene.view, box: s.box };
    b.i++; b.wait = 0.5;
    return;
  }
  const isNew = Array.isArray(s), id = isNew ? s[0] : s.set, src = isNew ? s[1] : s.src;
  if (!b.typing) {
    b.typing = id; b.n = 0;
    if (isNew) {
      const at = s[3] ? rows.findIndex((r) => r.id === s[3]) : rows.length;
      rows.splice(at, 0, { id, src: "", color: s[2] || "" });
    }
    b.r = rows.find((r) => r.id === id);
    b.from = src ? common(b.r.src, src) : 0;
    b.n = b.from;
    refresh(); show(id);
  }
  if (src && b.n < src.length) {
    const was = Math.floor(b.n);
    b.n = Math.min(src.length, b.n + dt * CPS);
    b.typed += b.n - was;
    if (b.n < src.length) {
      // show the letters without recompiling the whole graph every frame
      const m = els.get(id).querySelector(".g3-math"), t = src.slice(0, Math.floor(b.n));
      m.dataset.src = t; m.innerHTML = typeset(t) || "&nbsp;"; m.scrollLeft = m.scrollWidth;
      return;
    }
    b.r.src = src;
  }
  if (!isNew && s.color) b.r.color = s.color;
  b.typing = null; b.i++; b.wait = SETTLE;
  $("bar").value = b.typed / LETTERS;
  refresh();
}
const common = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };

$("play").onclick = () => { if (!build) startBuild(); else { build.playing = !build.playing; controls(); } };
$("skip").onclick = finishBuild;
$("add").onclick = () => addRow();
$("clear").onclick = () => { if (!rows.length || confirm("Clear every equation?")) { load([]); caption(""); $("credit").textContent = ""; } };
const starter = (list, view, box) => () => { load(list, view, box); caption(""); $("credit").textContent = ""; hands = false; };
const CONE = [{ id: "r", src: "r = 1.2" }, { id: "h", src: "h = 3" }, { id: "cone", src: "(r(1-v)cos(2piu), r(1-v)sin(2piu), hv)", color: "hsv(130,0.5,0.5+0.15v)" }];
const WAVE = [{ id: "a", src: "a = 0.6" }, { id: "wave", src: "z = 2+a sin(x)cos(y)", color: "hsv(200+60v,0.5,0.85)" }];
$("cone").onclick = starter(CONE, [0, 0, 1.6, 10, -0.4, 0.28], [2.6, 4.6]);
$("wave").onclick = starter(WAVE, [0, 0, 2, 22, -0.5, 0.45], [5.4, 5]);
/* Phones and small laptops start in Lite; anyone can turn it up. */
if (scene && (matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory || 8) <= 4)) { $("quality").value = "lite"; scene.setQuality("lite"); }
$("quality").onchange = (e) => { if (scene) { scene.setQuality(e.target.value); scene.resize(scene.w, scene.h); } };

/* ── Loop: draws only when something changed ────────────────────────── */
function tick(dt) {
  advance(dt);
  if (!scene) return;
  if (timeOn && prog.defs.has(TIME)) {
    clock += dt;
    if (scene.uses(TIME)) {
      scene.set(TIME, clock);
      const it = [...prog.items].find(([, i]) => i.name === TIME);
      const m = it && build?.typing !== it[0] && els.get(it[0])?.querySelector(".g3-math");
      if (m) { m.dataset.src = ""; m.innerHTML = typeset(`${TIME} = ${clock.toFixed(1)}`); }
    }
  }
  glide(dt);
  if (scene.dirty) scene.render();
}
const ink = () => scene?.ink(getComputedStyle(document.documentElement).getPropertyValue("--ink").trim());
new MutationObserver(ink).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
ink();

let last = 0, manual = new URLSearchParams(location.search).has("manual");
function loop(t) {
  if (!manual) tick(Math.min(0.1, (t - last) / 1000 || 0));
  last = t;
  requestAnimationFrame(loop);
}

let saved = null;
try { saved = JSON.parse(localStorage.getItem(SAVE)); } catch {}
if (Array.isArray(saved) && saved.length && saved.every((r) => r && typeof r.id === "string" && typeof r.src === "string")) {
  const big = saved.some((r) => r.id === "coat");
  load(saved, big ? SANTA.at(-1).view : [0, 0, 2.2, 14, -0.4, 0.28], big ? [5.4, 10.4] : [3.2, 5]);
  if (big) $("credit").textContent = CREDIT;
} else load(CONE, [0, 0, 1.6, 10, -0.4, 0.28], [2.6, 4.6]);
requestAnimationFrame(loop);

/* For tests and recordings: ?manual lets a script step the clock. */
window.__g3d = { tick, scene, state: () => ({ rows, prog, build }), finishBuild, startBuild };
