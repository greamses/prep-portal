/* ============================================================================
   PrepBoard — what a beat may ask the board to do
   ----------------------------------------------------------------------------
   The tutor speaks in BEATS: one sentence, and the strokes drawn while it is
   said. A beat comes from a language model, so nothing in it is trusted: every
   field is checked here, numbers are clamped, strings are cut short, and an op
   the board does not know is simply dropped — the sentence is still spoken.

     { say: "A kicked ball does two things at once.", do: [op, ...] }
     { ask: "What happens to the forward speed?",     do: [op, ...] }   stop and wait
     { end: true }

   Positions are SEMANTIC. The model says "write the next line" or "a point at
   (2, 3) on graph g", never a pixel: the board does the placing, so nothing it
   draws can land on top of anything else.

   Pure: no DOM (its one import is the objects' data) — node-testable (scripts/check-whiteboard.mjs).
   ========================================================================== */

import { objectNamed, LIQUIDS } from "../board/objects.js";
import { modelInWords, modelNamed, readyNamed } from "../board/model-names.js";
import { cleanParts } from "../board/build3d.js";
import { RECIPES } from "../board/recipes.js";
import { glassNamed, MOST_GLASS } from "../board/glass3d.js";

export const TONES = ["ink", "blue", "red", "green", "orange", "yellow"];

const ID_RE = /^[a-z][a-z0-9_-]{0,23}$/i;
const LIMIT = 1e6;

const str = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.max(-LIMIT, Math.min(LIMIT, n)) : null;
};
const pair = (v) => {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const a = num(v[0]), b = num(v[1]);
  return a === null || b === null ? null : [a, b];
};
const range = (v) => {
  const p = pair(v);
  if (!p || p[0] === p[1]) return null;
  return p[0] < p[1] ? p : [p[1], p[0]];
};
/* the names of parts, or nothing */
const wordsOf = (v) => { const list = (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).slice(0, 12).map((w) => str(w, 40)).filter(Boolean); return list.length ? list : null; };
const tone = (v) => (TONES.includes(v) ? v : null);

/* A line written without its $…$ that is plainly an equation ("2x + 5 - 5 = 17 - 5")
   is set as maths, so it reads like the working it is. Words keep the hand. */
const FN_WORDS = new Set(["sin", "cos", "tan", "log", "ln", "sqrt", "theta", "pi", "alpha", "beta"]);
function looksLikeMaths(text) {
  if (!text || text.includes("$") || !/[=<>]/.test(text)) return text;
  if (!/^[\w\s().,+\-*/^=<>]+$/.test(text)) return text;
  const words = text.match(/[a-z]{2,}/gi) || [];
  if (words.some((w) => !FN_WORDS.has(w.toLowerCase()))) return text;
  return `$${text}$`;
}

/* The numbers in a problem, set as maths (so 3/4 is a real fraction and
   12500 reads 12,500), with the words around them left in the hand. A "$"
   for money becomes "＄" first, so it is never taken for the start of maths. */
/* cm^3 is a unit, not algebra: upright, with its power raised, in words and at the end of a sum */
export function unitPowers(text) {
  const up = (n) => (n === "2" ? "²" : "³");
  return String(text || "").split(/(\$[^$]+\$)/).map((part) => {
    if (/^\$[^$]+\$$/.test(part)) return part.replace(/^\$(.*\d)(?:\s|\\,|~)*(?:\\(?:text|mathrm)\{\s*)?([mckd]m)\}?\s*\^\{?([23])\}?\$$/, (_, sum, unit, n) => `$${sum}$ ${unit}${up(n)}`);
    return part.replace(/(^|[^A-Za-z])([mckd]?m)\s?\^\{?([23])\}?(?!\w)/g, (_, pre, unit, n) => pre + unit + up(n));
  }).join("");
}

export function mathsNumbers(text) {
  text = unitPowers(text);
  /* already done (ops are cleaned again on the board): leave it as it is */
  if (/＄|\$\d[\d.,\/ ]*%?\$/.test(String(text || ""))) return text;
  const money = String(text || "").replace(/\$(?=\s?\d)/g, "＄");
  const group = (n) => n.replace(/^(\d+)/, (int) => (int.length >= 5 && !int.includes(",") ? int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : int));
  return money.split(/(\$[^$]+\$)/).map((part) => {
    if (part.startsWith("$") && part.endsWith("$") && part.length > 2) return part;
    return part.replace(/(^|[^\w.\/,])(\d+ \d+\/\d+|\d+\/\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(%?)(?![\w\/])/g,
      (_, pre, n, pct) => (pre === "＄" ? `$＄${group(n)}${pct}$` : `${pre}$${group(n)}${pct}$`));
  }).join("");
}

let auto = 0;
let penTurn = 0;
const idOf = (v, prefix) => (typeof v === "string" && ID_RE.test(v) ? v : `${prefix}${++auto}`);

/* Each op: what it needs, made safe. Returning null drops the op. */
const liquidOf = (v) => { const n = str(v, 20).toLowerCase().replace(/^colou?rless$/, "clear").replace(/^(pale|light) pink$/, "faint pink"); return LIQUIDS[n] ? n : ""; };
const rgbOf = (v) => (Array.isArray(v) && v.length === 3 && v.every((c) => Number.isFinite(c) && c >= 0 && c <= 255) ? v.map(Math.round) : null);
/* what is seen in a glass: numbers and colours only */
function madeOf(m) {
  if (!m || typeof m !== "object" || !rgbOf(m.rgb)) return null;
  const within = (v, hi) => Math.max(0, Math.min(hi, num(v) || 0));
  return { level: within(m.level, 1), rgb: rgbOf(m.rgb), a: within(m.a, 1), bed: within(m.bed, 6), bits: m.bits ? 1 : 0, gas: m.gas ? str(m.gas, 8) : null, ...(rgbOf(m.bedRgb) && { bedRgb: rgbOf(m.bedRgb) }), ...(rgbOf(m.bitsRgb) && { bitsRgb: rgbOf(m.bitsRgb) }) };
}
const SPEC = {
  /* A line of writing on the main column: words, maths, or both. Maths sits
     between $…$ (linear, 1/2 and x^2, or TeX); `math` is the shorthand for a
     line that is only maths. */
  write(o) {
    let text = unitPowers(looksLikeMaths(str(o.text, 180)));
    const math = str(o.math, 140);
    if (math) text = text ? `${text} $${math}$` : unitPowers(`$${math}$`);
    if (!text) return null;
    const as = ["title", "step", "note", "date"].includes(o.as) ? o.as : "step";
    const out = { op: "write", id: idOf(o.id, "w"), text, as, tone: tone(o.tone) || (as === "note" ? "blue" : "ink") };
    /* anywhere on the board: at a grid point, or beside something drawn */
    const at = pair(o.at);
    if (at) { out.at = at; if (typeof o.on === "string" && o.on !== "grid") out.on = o.on; }
    else if (typeof o.beside === "string" && ID_RE.test(o.beside)) {
      out.beside = o.beside;
      out.side = ["left", "right", "below", "above"].includes(o.side) ? o.side : "right";
      if (typeof o.part === "string") out.part = str(o.part, 60);
    }
    return out;
  },

  /* Axes in the figure panel. One graph to a page. */
  graph(o) {
    const x = range(o.x) || [-1, 10];
    const y = range(o.y) || [-1, 10];
    return {
      op: "graph", id: idOf(o.id, "g"), x, y,
      xlabel: str(o.xlabel, 30), ylabel: str(o.ylabel, 30),
      grid: o.grid !== false,
    };
  },

  /* A curve, computed from its equation — never guessed. */
  plot(o) {
    const expr = str(o.expr, 120);
    if (!expr || typeof o.on !== "string") return null;
    return { op: "plot", id: idOf(o.id, "p"), on: o.on, expr, x: range(o.x), tone: tone(o.tone) || "blue", label: str(o.label, 30) };
  },

  point(o) {
    const x = num(o.x), y = num(o.y);
    if (x === null || y === null || typeof o.on !== "string") return null;
    return { op: "point", id: idOf(o.id, "pt"), on: o.on, x, y, label: str(o.label, 30), tone: tone(o.tone) || "red" };
  },

  /* An arrow (or plain line, `head:false`) — on a graph in its own units, or on
     the figure panel's 0–10 grid when there is no graph to stand on. */
  arrow(o) {
    const from = pair(o.from), to = pair(o.to);
    if (!from || !to || (from[0] === to[0] && from[1] === to[1])) return null;
    const on = typeof o.on === "string" && o.on !== "grid" ? o.on : "grid";
    const clampGrid = (p) => (on === "grid" ? p.map((v) => Math.max(0, Math.min(10, v))) : p);
    return {
      op: "arrow", id: idOf(o.id, "a"), on, from: clampGrid(from), to: clampGrid(to),
      label: str(o.label, 30), dashed: !!o.dashed, head: o.head !== false, tone: tone(o.tone) || "red",
    };
  },

  /* A PICTURE, built from shapes the way a teacher draws one: on the figure
     panel's 0–10 grid ("on":"grid", the default) or on a graph in its units.
     circle {at, r, shade}  ellipse {at, w, h}  rect {at, w, h}  (at = centre)
     polygon {points}  curve {points} (a smooth line through them)
     sector {at, r, from, to} (a slice, degrees anticlockwise from 3 o'clock) */
  shape(o) {
    const KINDS = ["circle", "ellipse", "rect", "polygon", "curve", "sector"];
    const kind = KINDS.includes(o.kind) ? o.kind : null;
    if (!kind) return null;
    const on = typeof o.on === "string" && o.on !== "grid" ? o.on : "grid";
    const size = (v, d) => { const n = num(v); return n === null ? d : Math.max(0.05, Math.min(on === "grid" ? 10 : LIMIT, Math.abs(n))); };
    const out = { op: "shape", id: idOf(o.id, "s"), kind, on, tone: tone(o.tone) || "ink", label: str(o.label, 30), dashed: !!o.dashed };
    if (o.over) out.over = true;
    out.fill = o.fill === "none" || !o.fill ? null : tone(o.fill) || null;
    if (["circle", "ellipse", "rect", "sector"].includes(kind)) {
      out.at = pair(o.at) || [5, 5];
      if (kind === "circle" || kind === "sector") out.r = size(o.r, 2);
      else { out.w = size(o.w, 3); out.h = size(o.h, 2); }
      if (kind === "circle") out.shade = ["left", "right", "top", "bottom", "full"].includes(o.shade) ? o.shade : null;
      if (kind === "sector") {
        const f = num(o.from), t = num(o.to);
        out.from = f === null ? 0 : f;
        out.to = t === null ? 90 : t;
        if (out.to === out.from) return null;
      }
    } else {
      const pts = (Array.isArray(o.points) ? o.points : []).slice(0, 24).map(pair).filter(Boolean);
      if (pts.length < 2 || (kind === "polygon" && pts.length < 3)) return null;
      out.points = pts;
    }
    return out;
  },

  /* A highlighter swept behind something already on the board. */
  /* (no tone given: the highlighters are used in turn, as a teacher picks up the next pen) */
  highlight(o) {
    if (typeof o.target !== "string") return null;
    const pens = ["yellow", "green", "blue", "orange", "red"];
    const given = tone(o.tone);
    return { op: "highlight", id: idOf(o.id, "h"), target: o.target, words: str(o.words, 80), tone: given && given !== "ink" ? given : pens[(penTurn++) % pens.length] };
  },

  /* Go back to an earlier SECTION of the canvas (1, 2, …) to point at what is
     there: the camera moves to it, and marks and writing go into it. */
  look(o) {
    const n = Math.round(num(o.section) || 0);
    return n >= 1 ? { op: "look", section: n } : null;
  },

  underline(o) {
    if (typeof o.target !== "string") return null;
    return { op: "underline", id: idOf(o.id, "u"), target: o.target, words: str(o.words, 80), tone: tone(o.tone) || "orange" };
  },

  circle(o) {
    if (typeof o.target !== "string") return null;
    return { op: "circle", id: idOf(o.id, "c"), target: o.target, words: str(o.words, 80), tone: tone(o.tone) || "red" };
  },

  /* A FREE SKETCH: PrepBot's own lines and curves, in grid units (0–10, y up)
     or a graph's units. Only absolute M L C Q Z path commands are taken, so a
     sketch is lines and curves and nothing else can ride in on it. */
  sketch(o) {
    const on = typeof o.on === "string" && o.on !== "grid" ? o.on : "grid";
    const paths = (Array.isArray(o.paths) ? o.paths : []).slice(0, 14).map((p) => {
      const d = typeof p?.d === "string" ? p.d.trim().slice(0, 1600) : "";
      if (!d || !/^[MLCQZ0-9eE.,\s-]+$/.test(d) || !/^M/.test(d)) return null;
      const nums = d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
      if (nums.length < 2 || nums.length > 400) return null;
      return { d, tone: tone(p.tone) || "ink", fill: p.fill && p.fill !== "none" ? tone(p.fill) || null : null };
    }).filter(Boolean);
    if (!paths.length) return null;
    return { op: "sketch", id: idOf(o.id, "k"), on, paths, label: str(o.label, 40), ...(o.over ? { over: true } : {}) };
  },

  /* A PICTURE made by the image generator, for what no diagram or sketch can
     show; it takes a few seconds, so it fills in while PrepBot carries on. */
  picture(o) {
    const prompt = str(o.prompt, 300);
    if (!prompt) return null;
    const labels = (Array.isArray(o.labels) ? o.labels : []).slice(0, 8).map((l) => str(l, 40)).filter(Boolean);
    /* what the 3D library has is never painted a second time */
    const model = modelInWords(prompt);
    if (model) return { op: "model", id: idOf(o.id, "m"), name: model, title: "" };
    return { op: "picture", id: idOf(o.id, "pic"), prompt, labels };
  },

  /* A real 3D MODEL of the site's library, in the figure panel: turned, opened,
     walked into; its parts are named with "label" like a diagram's. */
  model(o) {
    const name = modelNamed(str(o.name, 40)), show = wordsOf(o.show); // only the parts these words mean
    if (name) return { op: "model", id: idOf(o.id, "m"), name, title: str(o.title, 40), ...(show && { show }) };
    const ready = readyNamed(str(o.name, 40)); // one of the ready builds
    return ready ? { op: "build", id: idOf(o.id, "m"), title: RECIPES[ready].title, parts: cleanParts(RECIPES[ready].parts), ...(show && { show }) } : null;
  },

  /* A 3D model PUT TOGETHER from clues (board/build3d.js), for what the library
     has not got. One that the library has is taken from there. */
  build(o) {
    const have = modelInWords(str(o.title || o.name, 40));
    if (have) return { op: "model", id: idOf(o.id, "m"), name: have, title: "" };
    const parts = cleanParts(o.parts), show = wordsOf(o.show), title = str(o.title || o.name, 60);
    /* only named: it is designed while the lesson goes on (POST /api/whiteboard/model) */
    if (!parts.length) {
      const ready = readyNamed(title);
      return !title ? null : ready ? SPEC.model({ name: ready, id: o.id, show: o.show }) : o.parts?.length ? null : { op: "build", id: idOf(o.id, "m"), title, parts: [] };
    }
    return parts.length ? { op: "build", id: idOf(o.id, "m"), title: str(o.title || o.name, 40), parts, ...(show && { show }) } : null;
  },

  /* Switch on more parts of a 3D model ("only": and the others off), or take some away. */
  show(o) {
    const parts = wordsOf(o.parts || o.part || o.show);
    return parts && typeof o.on === "string" ? { op: "show", id: idOf(o.id, "s"), on: o.on, parts, ...(o.only === true && { only: true }), ...(o.off === true && { off: true }) } : null;
  },

  /* What to do with a 3D model: walk in, open its cross section, let it run. */
  view(o) {
    const TO = ["whole", "inside", "open", "closed", "run", "still"];
    const ALIAS = { in: "inside", enter: "inside", outside: "whole", out: "whole", cut: "open", "cross section": "open", close: "closed", play: "run", start: "run", stop: "still", pause: "still" };
    const raw = str(o.to || o.do, 20).toLowerCase(), to = TO.includes(raw) ? raw : ALIAS[raw];
    return to && typeof o.on === "string" ? { op: "view", id: idOf(o.id, "v"), on: o.on, to } : null;
  },

  /* A drawn diagram from the site's own library, in the figure panel. */
  diagram(o) {
    const NAMES = ["plant-cell", "animal-cell", "heart", "brain", "brain-section", "ear", "eye", "skin", "skeleton"];
    const name = String(o.name || "").toLowerCase().replace(/\s+/g, "-");
    if (!NAMES.includes(name)) return null;
    /* steps: the panel starts empty and each part is drawn when it is named */
    return { op: "diagram", id: idOf(o.id, "d"), name, steps: o.steps === true || o.steps === "true" };
  },

  /* Draw ONE part of a step-by-step diagram, and name it. */
  part(o) {
    const part = str(o.part || o.name, 60);
    if (!part || typeof o.on !== "string") return null;
    return { op: "part", id: idOf(o.id, "pa"), on: o.on, part, text: str(o.text, 40) || part, tone: tone(o.tone) || "blue", label: o.label !== false };
  },

  /* Point at a named part of a diagram: an arrow to it and its name, drawn. */
  label(o) {
    const part = str(o.part, 60);
    if (!part || typeof o.on !== "string") return null;
    return { op: "label", id: idOf(o.id, "l"), on: o.on, part, text: str(o.text, 40) || part, tone: tone(o.tone) || "blue" };
  },

  /* An everyday OBJECT drawn properly (a bulb, a battery, a beaker…), on the
     grid or a graph; its parts can be labelled like a diagram's. */
  object(o) {
    let name = String(o.name || "").toLowerCase().replace(/[^a-z -]/g, "").trim();
    /* laboratory glass is never a flat drawing: it stands on the 3D bench */
    const glass = /^titration/.test(name) ? ["conical flask", "burette"] : [glassNamed(name)].filter(Boolean);
    if (glass.length) return SPEC.lab({ id: o.id, glass: glass.map((g, i) => ({ name: g, ...(liquidOf(o.liquid) && !i && { liquid: o.liquid }) })) });
    if (!objectNamed(name)) return null;
    /* an object standing in for something else ("apple" labelled "bag"): draw the thing the label names */
    const named = objectNamed(String(o.label || "").toLowerCase().replace(/[^a-z -]/g, "").trim());
    if (named && named.key !== objectNamed(name).key) name = named.key;
    const on = typeof o.on === "string" && o.on !== "grid" ? o.on : "grid";
    const n = num(o.size);
    return { op: "object", id: idOf(o.id, "o"), name, on, at: pair(o.at) || [5, 5], size: n === null ? 3 : Math.max(0.5, Math.min(9, Math.abs(n))),
      active: o.active === undefined ? undefined : !!o.active, steps: o.steps === true, label: str(o.label, 30), tone: tone(o.tone) || "ink", ...(liquidOf(o.liquid) ? { liquid: liquidOf(o.liquid) } : {}), ...(o.over ? { over: true } : {}) };
  },

  /* LABORATORY GLASS in 3D (board/glass3d.js) with real substances in it. `made`, what is seen in each,
     is put in by the lab's own rules (board/lab.js), never believed from the AI. */
  lab(o) {
    const glass = (Array.isArray(o.glass) ? o.glass : [o.glass || o]).map((g) => {
      const name = glassNamed(typeof g === "string" ? g : g?.name);
      if (!name) return null;
      const holds = (Array.isArray(g.holds) ? g.holds : g.holds ? [g.holds] : []).map((h) => str(h, 40)).filter(Boolean).slice(0, 4), liquid = liquidOf(g.liquid);
      return { name, ...(holds.length && { holds }), ...(liquid && !holds.length && { liquid }), ...(madeOf(g.made) && { made: madeOf(g.made) }) };
    }).filter(Boolean).slice(0, MOST_GLASS);
    return glass.length ? { op: "lab", id: idOf(o.id, "lab"), title: str(o.title, 40), glass } : null;
  },
  /* Something is added to a glass of the lab; without `add`, the burette over it is run until the colour turns. */
  mix(o) {
    if (typeof o.on !== "string") return null;
    const to = Math.round(num(o.to) || 0), made = madeOf(o.made), left = madeOf(o.left), drop = madeOf(o.drop);
    return { op: "mix", id: idOf(o.id, "x"), on: o.on, to: to >= 1 && to <= MOST_GLASS ? to : glassNamed(o.to) || 1, add: str(o.add, 40), much: ["drops", "excess"].includes(o.much) ? o.much : "",
      ...(made && drop && { made, drop: { rgb: drop.rgb, a: drop.a }, name: str(o.name, 50), kind: str(o.kind, 12), seen: str(o.seen, 160), eq: str(o.eq, 120), ...(left && { left, from: Math.round(num(o.from) || 2) }) }) };
  },

  /* What is in a glass changes colour (an indicator at its end point). */
  liquid(o) {
    const color = liquidOf(o.color || o.tone);
    return typeof o.on === "string" && color ? { op: "liquid", id: idOf(o.id, "lq"), on: o.on, color } : null;
  },

  /* A line rubbed out, or put right where it stands. */
  erase(o) { return typeof o.target === "string" ? { op: "erase", id: idOf(o.id, "er"), target: o.target } : null; },
  fix(o) {
    const text = unitPowers(looksLikeMaths(str(o.text, 180)));
    return typeof o.target === "string" && text ? { op: "fix", id: o.target, target: o.target, text } : null;
  },

  /* One of the site's TOOLS, put up on the page (and a sum worked on it). */
  tool(o) {
    const NAMES = ["column", "times", "criss", "shortdiv", "longdiv", "calculator", "barmodel", "linemodel", "graph", "gm", "note"];
    const ALIAS = { addition: "column", "column addition": "column", subtraction: "column", multiplication: "times", "long multiplication": "times",
      "short division": "shortdiv", "long division": "longdiv", division: "longdiv", "bar model": "barmodel", "number line": "linemodel",
      grapher: "graph", "algebra moves": "gm", algebra: "gm", sticky: "note" };
    const raw = String(o.name || "").toLowerCase().trim();
    const name = NAMES.includes(raw) ? raw : ALIAS[raw];
    if (!name) return null;
    const values = (Array.isArray(o.values) ? o.values : []).slice(0, 4).map((v) => str(String(v ?? ""), 40)).filter((v) => v !== "");
    return { op: "tool", name, values, work: o.work === true };
  },

  /* Other ways PrepBot could explain what it just taught: shown to the learner as pills. */
  suggest(o) {
    const pills = (Array.isArray(o.pills) ? o.pills : []).slice(0, 6).map((p) => str(String(p ?? ""), 28)).filter(Boolean);
    return pills.length ? { op: "suggest", pills } : null;
  },

  /* The PROBLEM the learner brought, stuck up as a note at the top. */
  sticky(o) {
    const text = mathsNumbers(looksLikeMaths(str(o.text, 420)));
    if (!text) return null;
    return { op: "sticky", id: idOf(o.id, "q"), text, tone: tone(o.tone) || "ink" };
  },

  /* A BAR MODEL (box method): one row of equal units per quantity. */
  bars(o) {
    const rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, 5).map((r, i) => {
      if (!r || typeof r !== "object") return null;
      const units = Math.round(num(r.units) ?? 1);
      if (!(units >= 1 && units <= 12)) return null;
      const out = { name: str(r.name, 18) || `Row ${i + 1}`, units };
      const sh = num(r.shade);
      if (sh) out.shade = Math.max(0, Math.min(units, Math.round(sh)));
      if (r.tone) out.tone = tone(r.tone);
      if (Array.isArray(r.texts)) out.texts = r.texts.slice(0, units).map((t) => str(String(t ?? ""), 8));
      if (r.more && typeof r.more === "object") {
        const w = num(r.more.w ?? r.more.units);
        if (w) out.more = { w: Math.max(0.2, Math.min(6, Math.abs(w))), text: str(String(r.more.text ?? ""), 10) };
      }
      return out;
    }).filter(Boolean);
    if (!rows.length) return null;
    return { op: "bars", id: idOf(o.id, "b"), rows };
  },

  /* A curly brace on a bar model: what a stretch of it is (or "?"). */
  brace(o) {
    if (typeof o.on !== "string") return null;
    const side = ["above", "below", "right"].includes(o.side) ? o.side : "above";
    const out = { op: "brace", id: idOf(o.id, "br"), on: o.on, side, text: str(String(o.text ?? ""), 16), tone: tone(o.tone) || null };
    if (side === "right") out.rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, 5).map((r) => (typeof r === "number" ? r : str(r, 18))).filter((r) => r !== "");
    else {
      out.row = typeof o.row === "number" ? o.row : str(o.row, 18) || 0;
      const f = num(o.from), t = num(o.to);
      if (f !== null) out.from = f;
      if (t !== null) out.to = t;
    }
    return out;
  },

  /* Things MOVING: particles travelling into a cell, or turned away from it. */
  move(o) {
    const EDGES = ["left", "right", "top", "bottom"];
    const end = (v) => (typeof v === "string" ? (EDGES.includes(v) ? v : str(v, 60) || null) : pair(v));
    const from = end(o.from), to = end(o.to);
    if (!from || !to || typeof from === "string" && !EDGES.includes(from)) return null;
    const on = typeof o.on === "string" && o.on !== "grid" ? o.on : "grid";
    const c = num(o.count), sz = num(o.size);
    return { op: "move", id: idOf(o.id, "m"), on, from, to, blocked: o.blocked === true, count: c === null ? 1 : Math.max(1, Math.min(6, Math.round(c))),
      size: sz === null ? 0.35 : Math.max(0.1, Math.min(1.5, Math.abs(sz))), shape: ["dot", "square", "triangle"].includes(o.shape) ? o.shape : "dot",
      label: str(o.label, 24), tone: tone(o.tone) || "orange" };
  },

  /* A fresh board. The old one is kept in the lesson's history. */
  clear() {
    return { op: "clear" };
  },
};

export const OP_NAMES = Object.keys(SPEC);

/** One op, made safe — or null when it cannot be drawn. */
export function cleanOp(raw) {
  if (!raw || typeof raw !== "object") return null;
  const fn = SPEC[raw.op];
  if (!fn) return null;
  try {
    return fn(raw);
  } catch {
    return null;
  }
}

/** One beat, made safe — or null when it has nothing to say or draw. */
export function cleanBeat(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.end === true) return { end: true, say: str(raw.say, 300), do: [] };
  /* what is SAID never carries maths markup: "$g$" is spoken as "g" */
  const spoken = (v) => str(v, 300).replace(/\$/g, "");
  const ask = spoken(raw.ask);
  const say = ask || spoken(raw.say);
  const ops = (Array.isArray(raw.do) ? raw.do : []).slice(0, 8).map(cleanOp).filter(Boolean);
  if (!say && !ops.length) return null;
  const beat = { say, do: ops };
  if (ask) beat.ask = true;
  return beat;
}

/**
 * What is on the board, for the NEXT turn's prompt: the model has to be able to
 * point back at what it wrote ("underline w3"), so each item carries its id,
 * its kind and the words or equation it holds — and nothing it does not need.
 */
export function boardSummary(items, max = 40) {
  return items.slice(-max).map((it) => {
    const out = { id: it.id, kind: it.op };
    if (it.text) out.text = it.text;
    if (it.expr) out.expr = it.expr;
    if (it.on) out.on = it.on;
    if (it.op === "graph") { out.x = it.x; out.y = it.y; }
    if (it.label && typeof it.label === "string") out.label = it.label;
    if (it.op === "diagram") { out.name = it.name; if (it.steps) out.steps = true; }
    if (it.op === "object" || it.op === "model") out.name = it.name;
    if (it.liquid || it.color) out.liquid = it.liquid || it.color;
    if (it.op === "lab") out.glass = it.glass.map((g, i) => `${i + 1}: ${g.name}${g.holds ? " with " + g.holds.join(" and ") : ""}`);
    if (it.op === "mix") { out.to = it.to; out.added = it.name || it.add; if (it.seen) out.seen = it.seen; }
    if (it.op === "build") { out.title = it.title; out.parts = [...new Set(it.parts.map((p) => p.name).filter(Boolean))]; }
    if (it.op === "model" && it.show) out.show = it.show;
    if (it.op === "show") { out.parts = it.parts; if (it.only) out.only = true; if (it.off) out.off = true; }
    if (it.op === "view") out.to = it.to;
    if (it.op === "bars") out.rows = it.rows.map((r) => `${r.name}:${r.units}${r.more ? "+" + r.more.w : ""}`);
    if (it.op === "brace") { out.side = it.side; if (it.text) out.text = it.text; }
    if (it.op === "move") { out.from = it.from; out.to = it.to; }
    if (it.part) out.part = it.part;
    return out;
  });
}
