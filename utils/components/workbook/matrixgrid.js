/* ============================================================================
   THE MOVING GRID - what a 2 × 2 matrix does to the plane
   ----------------------------------------------------------------------------
   The grid is drawn twice: still, and as the matrix leaves it. The two arrows
   are the matrix: its first column is where one step right lands, its second
   where one step up lands. Drag either and the numbers follow; type a number
   and the arrow follows. The unit square is filled, because its area afterwards
   IS the determinant: squashed flat is 0, turned over is negative.

   The hollow point goes anywhere; the solid one is where the matrix sends it.
   Given AX = B (from Algebra Moves) there is a target, and solving is finding
   the hollow point whose solid one lands on it.

   Eigenvectors (a switch) are the lines that stay where they are while the rest
   of the plane turns: a point on one only slides along it, λ times as far out.

     const g = mountMatrixGrid(host, { saved, onChange })
     g.show({ m: [[2, 1], [1, 1]], target: [12, 7], letters: ["x", "y"] })
   ========================================================================== */

import { needCss } from "./panels.js";
import { UI } from "../ui-icons.js";

const NS = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const tidy = (n) => { const r = Math.round(n * 1000) / 1000; return Object.is(r, -0) ? 0 : r; };
/** A number as it is written: a fraction when it is one, or three decimals. */
export function written(n) {
  if (!Number.isFinite(n)) return "";
  for (let d = 1; d <= 12; d++) { const t = n * d; if (Math.abs(t - Math.round(t)) < 1e-9) return `${Math.round(t) < 0 ? "−" : ""}${Math.abs(Math.round(t))}${d > 1 ? `/${d}` : ""}`; }
  return String(tidy(n)).replace("-", "−");
}
/** "3", "-1/2", "0.5" → a number, or null. */
export function readNumber(text) {
  const m = /^\s*([−-]?)\s*(\d+\.?\d*|\.\d+)\s*(?:\/\s*(\d+\.?\d*))?\s*$/.exec(text);
  if (!m || (m[3] && !Number(m[3]))) return null;
  const v = (m[1] ? -1 : 1) * Number(m[2]) / (m[3] ? Number(m[3]) : 1);
  return Math.abs(v) <= 1000 ? v : null;
}
export const det = ([[a, b], [c, d]]) => a * d - b * c;
export const land = ([[a, b], [c, d]], [x, y]) => [a * x + b * y, c * x + d * y];
export const solve = (m, [p, q]) => { const D = det(m); return Math.abs(D) < 1e-12 ? null : [(m[1][1] * p - m[0][1] * q) / D, (m[0][0] * q - m[1][0] * p) / D]; };

/** The lines through the middle the matrix keeps:
      { kind: "two" | "one" | "all" | "none", lines: [{ by: λ, v: [x, y] }] }
    "all" is a plain scaling, "one" a shear, "none" a turn. */
export function eigen(m) {
  const [[a, b], [c, d]] = m, half = (a - d) / 2, mid = (a + d) / 2, disc = half * half + b * c;
  const size = Math.max(1, ...m.flat().map(Math.abs)), tiny = 1e-9 * size;
  if (Math.max(Math.abs(b), Math.abs(c), Math.abs(a - d)) < tiny) return { kind: "all", lines: [{ by: a, v: [1, 0] }] };
  if (disc < -tiny * size) return { kind: "none", lines: [] };
  const root = disc < tiny * size ? 0 : Math.sqrt(disc);
  const along = (by) => {
    const p = [b, by - a], q = [by - d, c];                       // either row of (M − λ) gives it; take the surer
    return { by, v: whole(Math.hypot(...p) >= Math.hypot(...q) ? p : q) };
  };
  return root ? { kind: "two", lines: [along(mid + root), along(mid - root)] } : { kind: "one", lines: [along(mid)] };
}
/** The same direction in small whole numbers when it has them, else 1 along and the slope up. */
function whole([x, y]) {
  const big = Math.max(Math.abs(x), Math.abs(y));
  let u = [x / big, y / big];
  if (u[0] < -1e-9 || (Math.abs(u[0]) < 1e-9 && u[1] < 0)) u = [-u[0], -u[1]];
  for (let k = 1; k <= 24; k++) if (u.every((n) => Math.abs(n * k - Math.round(n * k)) < 1e-7)) return u.map((n) => Math.round(n * k) + 0);
  return Math.abs(u[0]) > 1e-9 ? [1, u[1] / u[0]] : u;
}

const SAME = [[1, 0], [0, 1]];
const TRY = [
  ["turn", "Turn 90°", [[0, -1], [1, 0]]],
  ["stretch", "Stretch", [[2, 0], [0, 1]]],
  ["slant", "Stretch on a slant", [[2, 1], [1, 2]]],
  ["shear", "Shear", [[1, 1], [0, 1]]],
  ["flip", "Flip over", [[-1, 0], [0, 1]]],
  ["flat", "Flatten", [[1, 2], [0.5, 1]]],
];
const close = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;

export function mountMatrixGrid(host, { saved = null, onChange = () => {} } = {}) {
  needCss("/utils/components/workbook/matrixgrid.css");
  const okM = (m) => Array.isArray(m) && m.length === 2 && m.every((r) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite));
  let m = okM(saved?.m) ? saved.m : [[2, 1], [1, 1]];
  let p = Array.isArray(saved?.p) && saved.p.length === 2 && saved.p.every(Number.isFinite) ? saved.p : [1, 1];
  let target = null, letters = ["x", "y"];
  let t = 1, raf = 0, R = 4, held = null;
  let eig = saved?.eig === true;

  const el = document.createElement("div");
  el.className = "mg";
  el.innerHTML = `
    <svg class="mg__view" role="group" aria-label="The grid, and where the matrix moves it"></svg>
    <div class="mg__run">
      <button type="button" class="pp-plain mg__play"></button>
      <input type="range" class="mg__slide" min="0" max="1" step="0.01" value="1" aria-label="From the still grid to the moved one" />
      <button type="button" class="pp-sticky pp-note-btn mg__eig" data-eig>Eigenvectors</button>
    </div>
    <div class="mg__facts">
      <div class="mg__matrix" role="group" aria-label="The matrix">
        ${["a", "b", "c", "d"].map((k, i) => `<input type="text" autocomplete="off" spellcheck="false" data-i="${i}" class="${i % 2 ? "is-up" : "is-right"}" aria-label="${["Right lands at: across", "Up lands at: across", "Right lands at: up", "Up lands at: up"][i]}" />`).join("")}
      </div>
      <div class="mg__say" role="status" aria-live="polite"></div>
    </div>
    <div class="mg__try">${TRY.map(([id, name]) => `<button type="button" class="pp-sticky pp-note-btn" data-try="${id}">${name}</button>`).join("")}
      <button type="button" class="pp-sticky pp-note-btn" data-try="same">Put it back</button></div>`;
  host.appendChild(el);
  const svg = el.querySelector("svg"), slide = el.querySelector(".mg__slide"), play = el.querySelector(".mg__play"), say = el.querySelector(".mg__say");
  const cells = [...el.querySelectorAll(".mg__matrix input")];

  /* ── drawing ──────────────────────────────────────────────────────────── */
  const now = () => m.map((r, i) => r.map((v, j) => SAME[i][j] + (v - SAME[i][j]) * t));
  const at = ([x, y]) => `${tidy(x)} ${tidy(-y)}`;
  const line = (a, b) => `M${at(a)}L${at(b)}`;

  function fit() {                     // the window holds both arrows, both points and the target
    const far = Math.max(...m.flat().map(Math.abs), ...land(m, p).map(Math.abs), ...p.map(Math.abs), ...(target || [0]).map(Math.abs), ...(target && solve(m, target) ? solve(m, target).map(Math.abs) : [0]));
    R = Math.max(3.5, Math.min(60, far * 1.22));
  }
  function arrow(tip, cls) {
    const g = s("g", { class: `mg__arrow ${cls}` });
    const len = Math.hypot(...tip);
    if (len < 1e-6) { g.append(s("circle", { cx: 0, cy: 0, r: R * 0.02 })); return g; }
    const u = [tip[0] / len, tip[1] / len], head = Math.min(R * 0.085, len * 0.6), n = [-u[1], u[0]];
    const base = [tip[0] - u[0] * head, tip[1] - u[1] * head];
    g.append(s("path", { d: line([0, 0], base), class: "mg__shaft" }),
      s("path", { d: `M${at(tip)}L${at([base[0] + n[0] * head * 0.45, base[1] + n[1] * head * 0.45])}L${at([base[0] - n[0] * head * 0.45, base[1] - n[1] * head * 0.45])}Z`, class: "mg__head" }));
    return g;
  }
  function label(pos, text, cls) {
    // beside its arrow, on the side away from the other one
    const size = R * 0.085, up = cls === "is-up", above = up || (cls === "is-kept" && pos[0] * pos[1] < 0);   // clear of a line that falls away to the right
    // set at 16 and scaled: a browser piles the letters up when the type itself is under 1
    const e = s("text", { transform: `translate(${pos[0] + size * (up ? -0.7 : 0.7)} ${-pos[1] + size * (above ? -0.5 : 1)}) scale(${size / 16})`, "font-size": 16, class: `mg__text ${cls}`, "text-anchor": up ? "end" : "start" });
    e.textContent = text;
    return e;
  }
  function draw() {
    const W = R * 1.5;                 // wider than it is tall
    svg.setAttribute("viewBox", `${-W} ${-R} ${2 * W} ${2 * R}`);
    svg.textContent = "";
    const step = R > 30 ? 10 : R > 14 ? 5 : R > 8 ? 2 : 1;
    const N = Math.ceil((W * 1.2) / step), k = now();
    let still = "", right = "", up = "";
    // enough lines that a squashed grid still runs off the edge
    const far = Math.min(40, N * 3) * step;
    for (let i = -N; i <= N; i++) still += line([i * step, -R * 1.1], [i * step, R * 1.1]) + line([-W * 1.1, i * step], [W * 1.1, i * step]);
    for (let q = -far; q <= far; q += step) {
      right += line(land(k, [-far, q]), land(k, [far, q]));
      up += line(land(k, [q, -far]), land(k, [q, far]));
    }
    const D = det(k), sq = [[0, 0], [1, 0], [1, 1], [0, 1]].map((v) => land(k, v));
    const img = land(k, p);
    svg.append(
      s("path", { d: still, class: "mg__still" }),
      s("path", { d: line([-W * 1.1, 0], [W * 1.1, 0]) + line([0, -R * 1.1], [0, R * 1.1]), class: "mg__axes" }),
      s("path", { d: right, class: "mg__moved is-right" }), s("path", { d: up, class: "mg__moved is-up" }),
      s("path", { d: `M${sq.map(at).join("L")}Z`, class: `mg__unit${D < -1e-9 ? " is-over" : ""}` }),
      arrow(land(k, [1, 0]), "is-right"), arrow(land(k, [0, 1]), "is-up"),
    );
    const kept = eig ? eigen(m) : null;
    for (const { v } of kept && kept.kind !== "all" ? kept.lines : []) {
      const far2 = (W * 2) / Math.hypot(...v);
      svg.append(s("path", { d: line([-v[0] * far2, -v[1] * far2], [v[0] * far2, v[1] * far2]), class: "mg__kept" }));
    }
    if (target) {
      const r = R * 0.05;
      svg.append(s("circle", { cx: target[0], cy: -target[1], r: r * 1.7, class: "mg__target" }), s("circle", { cx: target[0], cy: -target[1], r: r * 0.5, class: "mg__target is-dot" }));
    }
    if (!close(p, img)) svg.append(s("path", { d: line(p, img), class: "mg__trail" }));
    svg.append(s("circle", { cx: img[0], cy: -img[1], r: R * 0.034, class: "mg__image" }));
    /* what can be taken hold of, over everything; each with a wide ring to grab */
    const grips = [["p", p, "mg__from", `The point to send, at ${written(p[0])}, ${written(p[1])}`]];
    if (t === 1) grips.unshift(["right", [m[0][0], m[1][0]], "is-right", "Where one step right lands"], ["up", [m[0][1], m[1][1]], "is-up", "Where one step up lands"]);
    for (const [id, q, cls, name] of grips) {
      const g = s("g", { class: `mg__grip ${cls}`, "data-grip": id, tabindex: 0, role: "button", "aria-label": `${name}. Arrow keys move it.` });
      g.append(s("circle", { cx: q[0], cy: -q[1], r: R * 0.11, class: "mg__reach" }));
      if (id === "p") g.append(s("circle", { cx: q[0], cy: -q[1], r: R * 0.034, class: "mg__ring" }));
      svg.append(g);
    }
    for (const [v, name] of [[[1, 0], "right"], [[0, 1], "up"]]) {
      const tip = land(k, v);
      if (Math.hypot(...tip) > R * 0.06) svg.append(label(tip, name, `is-${name}`));
    }
    for (const { by, v } of kept && kept.kind !== "all" ? kept.lines : []) {
      // how far it stretches, near where the line leaves the picture
      const k2 = Math.min((W * 0.86) / Math.abs(v[0] || 1e-9), (R * 0.84) / Math.abs(v[1] || 1e-9));
      svg.append(label([-v[0] * k2, -v[1] * k2], `×${written(tidy(by))}`, "is-kept"));
    }
    if (focus) svg.querySelector(`[data-grip="${focus}"]`)?.focus({ preventScroll: true });
  }
  let focus = null;

  function tell() {
    const [[a, b], [c, d]] = m, D = det(m), f = written, par = (v) => (v < 0 ? `(${f(v)})` : f(v));
    cells.forEach((i, n) => { if (i !== document.activeElement) i.value = f(m[n >> 1][n % 2]); i.removeAttribute("aria-invalid"); });
    const area = Math.abs(D) < 1e-9 ? "The square is squashed flat: no area, so there is no way back and no inverse."
      : `The square’s area is ${f(Math.abs(D))}${Math.abs(Math.abs(D) - 1) < 1e-9 ? ", the same as before" : " times what it was"}${D < 0 ? ", and it is turned over" : ""}.`;
    say.innerHTML = "";
    const p1 = document.createElement("p"); p1.className = "mg__det";
    p1.textContent = `det = ${par(a)}·${par(d)} − ${par(b)}·${par(c)} = ${f(D)}`;
    const p2 = document.createElement("p"); p2.textContent = area;
    const img = land(m, p);
    const p3 = document.createElement("p");
    p3.textContent = `The point (${f(p[0])}, ${f(p[1])}) lands on (${f(img[0])}, ${f(img[1])}).`;
    say.append(p1, p2, p3);
    el.querySelector("[data-eig]").setAttribute("aria-pressed", String(eig));
    if (eig) for (const text of aboutEigen()) { const q = document.createElement("p"); q.className = "mg__eigsay"; q.textContent = text; p2.before(q); }      // what was asked for comes first
    if (target) {
      const ans = solve(m, target), hit = close(img, target);
      const p4 = document.createElement("p"); p4.className = "mg__goal";
      if (hit) p4.textContent = `It is on the target, so ${letters[0]} = ${f(p[0])} and ${letters[1]} = ${f(p[1])}${ans ? "" : " is one answer of many"}.`;
      else if (ans) p4.textContent = `Drag the hollow point until the solid one is on the target (${f(target[0])}, ${f(target[1])}). That point is the answer.`;
      else p4.textContent = onLine() ? "Every point lands on one line, and the target is on it: there are endless answers." : "Every point lands on one line, and the target is not on it: there is no answer.";
      say.append(p4);
      if (ans && !hit) {
        const b2 = document.createElement("button");
        b2.type = "button"; b2.className = "pp-sticky pp-note-btn"; b2.textContent = "Show me the point"; b2.dataset.land = "1";
        say.append(b2);
      }
    }
    play.innerHTML = raf ? UI.pause(20) : UI.play(20);
    play.dataset.tip = raf ? "Stop" : "Watch the grid move";
    play.setAttribute("aria-label", play.dataset.tip);
    slide.value = String(t);
  }
  /** What the switch adds, in words: the equation λ comes from, each line, and the point if it is on one. */
  function aboutEigen() {
    const { kind, lines } = eigen(m), f = (n) => written(tidy(n)), tr = m[0][0] + m[1][1], D = det(m);
    const part = (n, tail) => (Math.abs(n) < 1e-9 ? "" : ` ${n < 0 ? "−" : "+"} ${tail && Math.abs(Math.abs(n) - 1) < 1e-9 ? "" : f(Math.abs(n))}${tail}`);
    const out = [`λ²${part(-tr, "λ")}${part(D, "")} = 0`];
    if (kind === "none") return [...out, "No real answer for λ: every line is turned, so there are no eigenvectors to draw."];
    if (kind === "all") return [...out, `λ = ${f(lines[0].by)} only, and no line is turned: every direction is an eigenvector.`];
    const how = (by) => (Math.abs(by) < 1e-9 ? "squashed to the middle" : Math.abs(by - 1) < 1e-9 ? "does not move at all" : Math.abs(by + 1) < 1e-9 ? "flips to the other side" : by < 0 ? `flips over and goes ${f(-by)} times as far` : `goes ${f(by)} times as far`);
    for (const { by, v } of lines) out.push(`λ = ${f(by)}, along (${f(v[0])}, ${f(v[1])}): ${how(by)}.`);
    if (kind === "one") out.push("Both answers for λ are the same, and only one line keeps its place.");
    const on = Math.hypot(...p) > 1e-9 && lines.find(({ v }) => onIt(v, p));
    if (on) out.push(`The hollow point is on the λ = ${f(on.by)} line, so it stays on that line.`);
    return out;
  }
  const onIt = (v, q) => Math.abs(v[0] * q[1] - v[1] * q[0]) < 1e-6 * Math.hypot(...v) * Math.max(1, Math.hypot(...q));
  /** Put the hollow point on the first line kept, so there is something to watch. */
  const ride = () => { const l = eigen(m).lines[0]; if (eig && !target && l) p = Math.max(...l.v.map(Math.abs)) > 6 ? l.v.map((n) => n / Math.max(...l.v.map(Math.abs))) : [...l.v]; };
  /** With the plane squashed on a line through the middle: is the target on that line? */
  const onLine = () => {
    const col = [[m[0][0], m[1][0]], [m[0][1], m[1][1]]].sort((q, r) => Math.hypot(...r) - Math.hypot(...q))[0];
    return Math.abs(col[0] * target[1] - col[1] * target[0]) < 1e-9 && (Math.hypot(...col) > 1e-9 || Math.hypot(...target) < 1e-9);
  };
  const paint = () => { draw(); tell(); };
  const keep = () => onChange({ m, p, eig });
  function change(next, { size = true } = {}) {
    stop();
    if (next.m) m = next.m.map((r) => r.map(tidyIn));
    if (next.p) p = next.p.map(tidyIn);
    t = 1;
    if (size) fit();
    paint();
    keep();
  }
  const tidyIn = (v) => { const w = Math.round(v * 1e9) / 1e9; return Object.is(w, -0) ? 0 : w; };

  /* ── the motion ───────────────────────────────────────────────────────── */
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  function run() {
    stop();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { t = t < 1 ? 1 : 0; return paint(); }
    if (t >= 1) t = 0;
    const from = t, begun = performance.now(), ms = 1600 * (1 - from);
    const tick = (time) => {
      if (!el.isConnected) return stop();
      const q = Math.min(1, Math.max(0, (time - begun) / ms));
      t = from + (1 - from) * (q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2);
      if (q < 1) { raf = requestAnimationFrame(tick); slide.value = String(t); draw(); } else { raf = 0; t = 1; paint(); }
    };
    raf = requestAnimationFrame(tick);
    tell();
  }
  play.addEventListener("click", () => { if (raf) { stop(); tell(); } else run(); });
  slide.addEventListener("input", () => { stop(); t = Number(slide.value); paint(); });

  /* ── taking hold ──────────────────────────────────────────────────────── */
  const where = (e) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [q.x, -q.y]; };
  const snap = (v) => Math.round(v * 2) / 2;
  const move = (id, q) => {
    if (id === "p") p = q; else { const j = id === "right" ? 0 : 1; m = m.map((r, i) => r.map((v, k) => (k === j ? q[i] : v))); }
  };
  svg.addEventListener("pointerdown", (e) => {
    const g = e.target.closest("[data-grip]");
    if (!g || e.button) return;
    e.preventDefault();
    stop();
    /* the nearest of those under the finger: two can sit on top of each other */
    held = g.dataset.grip;
    const q = where(e);
    const spots = { p, right: [m[0][0], m[1][0]], up: [m[0][1], m[1][1]] };
    const reach = Object.keys(spots).filter((k) => t === 1 || k === "p").map((k) => [k, Math.hypot(spots[k][0] - q[0], spots[k][1] - q[1])]).sort((a, b) => a[1] - b[1]);
    if (reach[0][1] < R * 0.11) held = reach[0][0];
    focus = held;
    svg.setPointerCapture(e.pointerId);
    svg.classList.add("is-held");
  });
  svg.addEventListener("pointermove", (e) => {
    if (!held) return;
    const raw = where(e);
    let q = raw.map(snap);
    if (eig && held === "p" && !target) {          // a kept line holds on to the point: its slope may miss every half square
      for (const { v } of eigen(m).kind === "all" ? [] : eigen(m).lines) {
        const k = (raw[0] * v[0] + raw[1] * v[1]) / (v[0] ** 2 + v[1] ** 2), on = [v[0] * k, v[1] * k];
        if (Math.hypot(on[0] - raw[0], on[1] - raw[1]) < R * 0.05 && !onIt(v, q)) q = on;
      }
    }
    q = q.map((v) => Math.max(-R, Math.min(R, v)));
    move(held, q);
    paint();
  });
  const drop = () => { if (!held) return; held = null; svg.classList.remove("is-held"); fit(); paint(); keep(); };
  svg.addEventListener("pointerup", drop);
  svg.addEventListener("pointercancel", drop);
  svg.addEventListener("focusin", (e) => { focus = e.target.closest("[data-grip]")?.dataset.grip || null; });
  svg.addEventListener("focusout", (e) => { if (e.relatedTarget && !svg.contains(e.relatedTarget)) focus = null; });
  svg.addEventListener("keydown", (e) => {
    const id = e.target.closest("[data-grip]")?.dataset.grip;
    const by = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] }[e.key];
    if (!id || !by) return;
    e.preventDefault(); e.stopPropagation();
    const q = id === "p" ? p : id === "right" ? [m[0][0], m[1][0]] : [m[0][1], m[1][1]];
    focus = id;
    move(id, [q[0] + by[0], q[1] + by[1]]);
    fit(); paint(); keep();
  });

  cells.forEach((i, n) => {
    i.addEventListener("focus", () => i.select());
    i.addEventListener("input", () => {
      const v = readNumber(i.value);
      if (v === null) { if (i.value.trim() && !/^[−-]$|\/$|\.$/.test(i.value.trim())) i.setAttribute("aria-invalid", "true"); return; }
      change({ m: m.map((r, a) => r.map((o, b) => (a * 2 + b === n ? v : o))) });
    });
    i.addEventListener("blur", () => setTimeout(tell, 0));
    i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") cells[n + 1] ? cells[n + 1].focus() : i.blur(); });
  });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-try]");
    if (b) {
      const pick = TRY.find(([id]) => id === b.dataset.try);
      m = pick ? pick[2] : SAME;
      ride();
      change({ m });
      if (pick) { t = 0; run(); }
    } else if (e.target.closest("[data-eig]")) {
      eig = !eig;
      ride();
      change({});
    } else if (e.target.closest("[data-land]")) change({ p: solve(m, target) });
  });

  const api = {
    /** Show this matrix; with a target, AX = B as a place to land. */
    show(o) {
      if (!okM(o.m)) return;
      target = o.target && o.target.every(Number.isFinite) ? o.target : null;
      letters = o.letters || ["x", "y"];
      focus = null;
      change({ m: o.m, p: o.p || [1, 1] });
      t = 0;
      run();
    },
    get matrix() { return m; },
    dispose() { stop(); el.remove(); },
  };
  el.__grid = api;
  fit();
  paint();
  return api;
}
