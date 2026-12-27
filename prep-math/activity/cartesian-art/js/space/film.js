/* "Build it": a film of up to a minute in which a model is made from its equations. They are typed
   into a list like the grapher's own, and each part appears when its row is finished. No equation is
   left out: a long one slides along while it is typed. planFilm() decides what is shown and when;
   at(s) answers for one moment, and write() draws the list and the caption. */
import { camera, createModel, followed } from "./model.js";
import { pick } from "./pick.js";
import { mathSpan } from "/utils/components/box-math-input.js";

export const ENDING = 4.5; // seconds from the last chord of the music to the end
const ROW = 34.8, STEP = 37.2, SIZE = 13.5, FADE = 4 / 24; // sizes in units of the layout, FADE in seconds
const BLUE = "#2d70b3", PURPLE = "#6042a6"; // the dots of a function and of a number
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) => a + (b - a) * k;
const tidy = (v) => String(Number(v.toFixed(2))).replace("-", "\u2212");
const middle = { x: 0, y: 0, rise: 0 };

/** A slider on its way to both ends and home again, `p` from 0 to 1. */
export function swing([value, low, high, by], p) {
  const place = clamp((value - low) / (high - low || 1));
  const now = low + (high - low) * (0.5 - 0.5 * Math.cos(2 * Math.PI * p + Math.acos(1 - 2 * place)));
  return [Number((by >= 1 ? Math.round(now / by) * by : now).toFixed(4)), low, high, by]; // a count stays whole
}

/** The signs of a formula as outlines, in the order they are written, for writing one unit high. */
async function outlines(desk, text) {
  const span = mathSpan(text);
  desk.replaceChildren(span);
  for (let n = 0; n < 80 && !span.querySelector("svg"); n++) await new Promise((r) => setTimeout(r, 100));
  const svg = span.querySelector("svg");
  if (!svg) return null;
  const home = svg.getScreenCTM().inverse(), view = svg.viewBox.baseVal, signs = [];
  for (const leaf of svg.querySelectorAll("path, use, rect")) {
    if (leaf.closest("defs")) continue;
    let shape;
    if (leaf.localName === "rect") {
      shape = new Path2D();
      shape.rect(...["x", "y", "width", "height"].map((k) => leaf[k].baseVal.value));
    } else {
      const at = leaf.localName === "use" ? document.getElementById((leaf.getAttribute("href") || leaf.getAttribute("xlink:href")).slice(1)) || svg.querySelector(leaf.getAttribute("href") || leaf.getAttribute("xlink:href")) : leaf;
      if (!at?.getAttribute("d")) continue;
      shape = new Path2D(at.getAttribute("d"));
    }
    const m = home.multiply(leaf.getScreenCTM()), box = leaf.getBBox();
    const path = new Path2D();
    path.addPath(shape, new DOMMatrix([m.a, m.b, m.c, m.d, m.e - view.x, m.f]).scaleSelf(1));
    signs.push({ path, right: (m.a * (box.x + box.width) + m.e - view.x) / 1000, long: (m.a * box.width) / 1000 });
  }
  return { signs, wide: view.width / 1000, up: -view.y / 1000, down: (view.height + view.y) / 1000 };
}

/** Room on the page, out of sight, where the signs are measured. */
async function atDesk(work) {
  const desk = document.createElement("div");
  desk.style.cssText = "position:fixed;left:-9999px;top:0;font-size:20px;visibility:hidden";
  document.body.append(desk);
  try { return await work(desk); } finally { desk.remove(); }
}
export const setLine = (text) => atDesk((desk) => outlines(desk, text));

/** One row of the list. `typed` runs from 0 to 1; `slid` is how much of the slide to the end of a long
    equation is kept, 1 while it is typed and 0 when it is read from its beginning. */
export function drawRow(g, row, [x, y, wide], { typed = 1, slid = 0, current = false, number, look }) {
  g.save();
  g.beginPath();
  g.rect(x, y, wide, ROW);
  g.clip();
  g.fillStyle = current ? look.now : look.row;
  g.fillRect(x, y, wide, ROW);
  const mid = y + ROW / 2, from = x + 27, room = wide - 27 - 8;
  g.textBaseline = "middle";
  if (number) {
    g.fillStyle = look.quiet;
    g.font = `400 7.5px ${look.mono}`;
    g.textAlign = "right";
    g.fillText(number, x + 13, mid);
  }
  g.fillStyle = row.tone;
  g.beginPath();
  g.arc(x + 19.5, mid, 3, 0, 7);
  g.fill();
  g.beginPath();
  g.rect(from - 1, y, room + 2, ROW);
  g.clip();
  g.fillStyle = look.ink;
  g.textAlign = "left";
  let pen = 0;
  if (row.signs) {
    const size = Math.min(SIZE, (ROW - 5) / (row.up + row.down)), left = Math.round(typed * row.signs.length);
    for (const s of row.signs.slice(0, left)) pen = Math.max(pen, s.right * size);
    const shift = slid * Math.max(0, pen - room + 4);
    const base = mid + ((row.up - row.down) * size) / 2;
    for (const s of row.signs.slice(0, left)) {
      const end = s.right * size - shift;
      if (end < -2 || end - s.long * size > room + 2) continue;
      g.save();
      g.translate(from - shift, base);
      g.scale(size / 1000, size / 1000);
      g.fill(s.path);
      g.restore();
    }
    pen -= shift;
  } else {
    g.font = row.italic ? `italic 400 16px ${look.serif}` : `400 10px ${look.mono}`;
    const text = row.italic ? row.text : row.text.slice(0, Math.round(typed * row.text.length));
    pen = g.measureText(text).width;
    const shift = slid * Math.max(0, pen - room + 4);
    g.fillText(text, from - shift, mid + 0.5);
    pen -= shift;
  }
  if (current) {
    g.fillStyle = look.pen;
    g.fillRect(from + pen + 2, mid - 9, 1.2, 18);
  }
  g.restore();
}

/** A short line on a pale plate at the foot of the model. */
export function drawCaption(g, words, cx, y, room, look) {
  if (!words) return;
  let size = 19;
  g.textAlign = "center";
  g.textBaseline = "middle";
  do g.font = `700 ${size}px ${look.serif}`; while (g.measureText(words).width > room - 24 && --size > 10);
  const wide = g.measureText(words).width + 22;
  g.globalAlpha = 0.88;
  g.fillStyle = look.paper;
  g.fillRect(cx - wide / 2, y - 16, wide, 32);
  g.globalAlpha = 1;
  g.fillStyle = look.ink;
  g.fillText(words, cx, y);
}

/** Where the model, the name and the list go, for each shape of video. */
export function areas(w, h) {
  if (w > h) return { model: [320, 0, w - 320, h], list: [16, 58, 296], rows: Math.floor((h - 58 - 14) / STEP), head: [164, 34, 17] };
  const rows = h > w ? 5 : 3, top = 36 + rows * STEP + 5;
  return { model: [0, top, w, h - top], list: [12, 36, w - 24], rows, head: [w / 2, 21, 14.5] };
}

/** words: what the sliders are called, by letter. Null when `stale()`: something else was chosen meanwhile. */
export async function planFilm(doc, title, w, h, seconds, stale, words = {}) {
  const { model: [mx, my, mw, mh], list: [lx, ly, lw], rows: SEEN, head } = areas(w, h);
  const last = doc.steps.length - 1, whole = createModel()({ ...doc, step: last });
  const swatch = new Map((whole.patches || []).map((p) => [p.id, p.swatch])), byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const functions = new Map((doc.functions || "").split("\n").filter((l) => l.trim()).map((l) => [l.trim()[0], l.trim()]));
  const told = new Set(), rows = [];
  const add = (row) => { rows.push({ ids: [], ...row }); };
  /** The functions a formula leans on, those that they lean on first. */
  function lean(text, step, caption) {
    for (const f of new Set(String(text).match(/[A-Z](?=\()/g) || [])) {
      if (!functions.has(f) || told.has(f)) continue;
      told.add(f);
      const line = functions.get(f);
      lean(line.slice(line.indexOf("=")), step, caption);
      add({ kind: "function", math: line, tone: BLUE, step, caption });
    }
  }
  const uses = (letter, text) => new RegExp(`(?<![a-z])${letter}(?![a-z(])`).test(String(text).replace(/\b(sin|cos|tan|exp|abs|sqrt|floor|max|min|mix|hsv|sign|pi|log|ln)\b/g, " "));
  for (let k = 0; k <= last; k++) {
    const mine = doc.nodes.filter((n) => n.eq && !n.hidden && Math.min(n.stage ?? 0, last) === k);
    let begun = false; // whether this step has a row for its parts to appear with
    for (const n of mine) {
      const tone = swatch.get(n.id) || BLUE, copies = whole.nodes?.get(n.id)?.copies || 1;
      const caption = n.name + (copies > 1 ? ` \u00d7 ${copies}` : "");
      const all = [n.eq, n.color, n.move, n.turn, n.scale, n.repeat, ...(n.range || [])].join(" ; ");
      const fresh = !told.has(n.eq), painted = !fresh && /\(/.test(n.color || "") && !told.has(n.color);
      lean(all, k, caption);
      if (fresh || !begun && !painted) add({ kind: "part", math: n.eq, tone, step: k, caption, ids: [n.id] });
      else if (painted) add({ kind: "part", text: "colour = " + n.color, tone, step: k, caption, ids: [n.id] });
      else rows.findLast((r) => r.kind === "part").ids.push(n.id);
      begun = true;
      told.add(n.eq).add(n.color);
      // a group that mirrors or repeats what is in it does so on a row of its own
      for (let g = byId.get(n.parent); g; g = byId.get(g.parent)) {
        const place = g.repeat && g.repeat !== 1 && [g.scale, g.turn, g.move].find((v) => uses("i", v || ""));
        if (!place || told.has(g.id)) continue;
        told.add(g.id);
        lean(place, k, g.name);
        add({ kind: "group", math: `(${place})`, tone: PURPLE, step: k, caption: g.name, group: g.id });
      }
      const near = [all];
      for (let g = byId.get(n.parent); g; g = byId.get(g.parent)) near.push(g.move, g.turn, g.scale, g.repeat);
      const text = near.join(" ; ") + [...told].filter((f) => functions.has(f)).map((f) => functions.get(f).split("=").slice(1).join("=")).join(";");
      for (const letter of Object.keys(doc.vars)) if (!told.has("$" + letter) && uses(letter, text)) {
        told.add("$" + letter);
        add({ kind: "slider", letter, tone: PURPLE, step: k, caption: `One number: ${words[letter] || letter}` });
      }
    }
  }
  const done = await atDesk(async (desk) => {
    const known = new Map();
    for (const r of rows) {
      if (!r.math) continue;
      if (!known.has(r.math)) known.set(r.math, await outlines(desk, r.math));
      if (stale()) return false;
      const set = known.get(r.math);
      if (set) Object.assign(r, set);
      else r.text = r.math; // it could not be typeset: shown as it is typed
    }
    return true;
  });
  if (!done || stale()) return null;

  /* ── when ── */
  const typing = seconds - Math.max(6, 0.3 * seconds);
  for (const r of rows) r.weight = r.kind === "slider" ? 2.6 : 1 + Math.min(160, r.signs?.length || r.text.length) / 55;
  const steps = [];
  for (const r of rows) { if (steps.at(-1)?.step !== r.step) steps.push({ step: r.step, rows: [] }); steps.at(-1).rows.push(r); }
  const sum = rows.reduce((n, r) => n + r.weight, 0);
  function lay(beat) {
    let at = 0;
    for (const s of steps) { s.from = beat ? Math.round(at / beat) * beat : at; at += (s.rows.reduce((n, r) => n + r.weight, 0) / sum) * typing; }
    for (const [n, s] of steps.entries()) {
      const long = (steps[n + 1]?.from ?? typing) - s.from, all = s.rows.reduce((m, r) => m + r.weight, 0);
      let from = s.from;
      for (const r of s.rows) { r.from = from; r.long = Math.max(0.02, (r.weight / all) * long); r.done = r.from + 0.86 * r.long; from += r.long; }
    }
  }
  lay();

  /* ── the end: the whole model, a slider, a close look ── */
  const cam = camera(doc.view, mw, mh), near = doc.follow ? createModel()({ ...doc, step: last, vars: followed(doc, { ...doc.view, zoom: 2.4 * doc.view.zoom }) }) : whole; // as it is when the camera has come close
  const touch = near.error ? null : pick(near, cam, mw / 2, mh / 2);
  const sliders = Object.keys(doc.vars), runs = sliders.find((k) => !/colou?r/i.test(words[k] || "")) || sliders[0];
  const count = whole.parts || 0, detail = touch && Math.hypot(touch.at[0], touch.at[1], touch.at[2] - doc.view.z) < 0.8 * doc.view.size ? touch : null;
  const seen = (k) => {
    const v = doc.views?.[k];
    return v ? { ...middle, size: v[0], z: v[1], yaw: v[2], pitch: Math.max(5, doc.view.pitch), zoom: v[3] || 1 } : { ...middle, ...doc.view };
  };
  const numeric = ["size", "z", "yaw", "pitch", "zoom", "x", "y", "rise"];

  return {
    model: [mx, my, mw, mh], rows,
    /** Move the start of each step to the nearest beat of the music. */
    snap: lay,
    /** What there is to hear: a step begins, a row is typed, its part is there. */
    marks() {
      let bell = -2;
      return rows.map((r) => {
        const rings = r.ids.length > 0 && r.done - bell > 1.4;
        if (rings) bell = r.done;
        return { from: r === steps.find((s) => s.step === r.step).rows[0] ? r.from : 0, typed: [r.from, r.done], done: rings ? r.done : 0 };
      });
    },
    at(s) {
      const now = s * seconds, over = now >= typing, p = over ? (now - typing) / (seconds - typing) : 0;
      const n = over ? rows.length - 1 : Math.max(0, rows.findLastIndex((r) => r.from <= now)), row = rows[n];
      const typed = over ? 1 : clamp((now - row.from) / (row.done - row.from));
      let grown = -1; // the last row whose part has appeared
      for (let k = 0; k <= n; k++) if ((over || rows[k].done <= now) && (rows[k].ids.length || rows[k].group)) grown = k;
      const hidden = new Set(), single = new Set();
      for (let k = grown + 1; k < rows.length; k++) { for (const id of rows[k].ids) hidden.add(id); if (rows[k].group) single.add(rows[k].group); }
      const nodes = hidden.size || single.size ? doc.nodes.map((node) => (hidden.has(node.id) ? { ...node, hidden: true } : single.has(node.id) ? { ...node, repeat: 1 } : node)) : doc.nodes;
      // a number begins at its lowest, and its own row takes it to where it belongs
      const vars = { ...doc.vars };
      for (const [k, r] of rows.entries()) if (r.kind === "slider" && k >= n && !over) {
        const [value, low, high, by] = doc.vars[r.letter], q = k > n ? 0 : ease(clamp((typed - 0.1) / 0.9));
        if (value - low < 0.02 * (high - low)) { if (k === n) vars[r.letter] = swing(doc.vars[r.letter], q); continue; }
        const v = mix(low, value, q);
        vars[r.letter] = [Number((by >= 1 ? Math.round(v / by) * by : v).toFixed(4)), low, high, by];
      }
      const start = steps.findLast((x) => x.from <= now) || steps[0], before = steps[Math.max(0, steps.indexOf(start) - 1)];
      const k = ease(clamp((now - start.from) / 1.3)), from = seen(before.step), to = seen(start.step), view = { ...doc.view };
      for (const key of numeric) view[key] = mix(from[key], to[key], k);
      let caption = row.caption;
      if (over) {
        const home = { ...middle, ...doc.view }, rest = ease(clamp(p / 0.12));
        for (const key of numeric) view[key] = mix(view[key], home[key], rest);
        caption = `${title}: ${count.toLocaleString("en")} ${count === 1 ? "part" : "parts"}, all maths`;
        const ran = (p - 0.16) / 0.32;
        if (runs && ran > 0 && ran < 1) { vars[runs] = swing(doc.vars[runs], ran); caption = `One slider: ${words[runs] || runs}`; }
        const close = ease(clamp((p - 0.5) / 0.14)) * (1 - ease(clamp((p - 0.76) / 0.14)));
        if (detail && close) {
          view.zoom *= 2.4 ** close;
          for (const [key, at] of [["x", detail.at[0]], ["y", detail.at[1]], ["rise", detail.at[2] - doc.view.z]]) view[key] = mix(view[key], at, close);
          caption = byId.get(detail.id)?.name || caption;
        }
        if (p > (detail ? 0.82 : 0.6)) caption = "prepportal.com.ng";
      }
      view.yaw += 100 * (s - 1); // always turning a little, and home at the end
      // a slider that goes with the view, unless its own row or the slider at the end is moving it
      const tied = followed({ ...doc, vars }, view);
      for (const letter of Object.keys(doc.follow || {})) if (!(row.kind === "slider" && row.letter === letter && !over) && !caption.startsWith("One slider")) vars[letter] = tied[letter];
      const step = over ? last : grown < 0 ? 0 : rows[grown].step; // what a step takes away stays until its first new part is there
      return {
        nodes, vars, step, view, n, typed, over, caption, grown,
        key: [grown, step].join(),
        old: grown < 0 || over ? 0 : 1 - clamp((now - rows[grown].done) / FADE), // how much of the picture without the new part still shows
        // the list keeps the row being typed in view, and runs back to its top when all is written
        top: Math.max(0, n - SEEN + 1 - (over ? 0 : 1 - ease(clamp((now - row.from) / Math.min(0.25, row.long))))) * (over ? 1 - ease(clamp(p / 0.12)) : 1),
        now,
      };
    },
    /** The name, the list and the caption. g is in units of the layout. */
    write(g, m, look) {
      g.fillStyle = look.paper;
      if (mx) g.fillRect(0, 0, mx, h); else g.fillRect(0, 0, w, my);
      g.fillStyle = look.quiet;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `700 ${head[2]}px ${look.serif}`;
      g.fillText("Prep Portal", head[0], head[1]);
      g.save();
      g.beginPath();
      g.rect(lx, ly, lw, SEEN * STEP);
      g.clip();
      for (let k = Math.floor(m.top); k <= Math.min(m.n, Math.ceil(m.top) + SEEN); k++) {
        const r = rows[k], current = k === m.n && !m.over, text = r.kind === "slider" ? `${r.letter} = ${tidy(m.vars[r.letter][0])}` : r.text;
        drawRow(g, r.kind === "slider" ? { ...r, text, italic: true } : r, [lx, ly + (k - m.top) * STEP, lw],
          { typed: current ? m.typed : 1, slid: current ? 1 : m.over ? 0 : 1 - ease(clamp((m.now - r.from - r.long) / 0.3)), current, number: k + 1, look });
      }
      g.restore();
      drawCaption(g, m.caption, mx + mw / 2, h - 33, mw, look);
    },
  };
}
