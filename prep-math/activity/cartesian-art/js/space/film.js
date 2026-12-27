/* "Build it": a film of up to a minute in which a model is made from its equations. The equations
   are written out one sign at a time, properly set, and the surface each one describes is traced as
   it is written. planFilm() decides what is shown and when; at(s) answers for one moment. */
import { readSurface } from "./forms.js";
import { createModel } from "./model.js";
import { mathSpan } from "/utils/components/box-math-input.js";

export const END = 4.5; // seconds for the finished model
const BIG = 23, FAIR = 17, SMALL = 11; // the largest and smallest writing, in units of the layout
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) => a + (b - a) * k;

/** Cut a formula where a line may be broken: before a + or − that no bracket holds and, when
    `factors` is asked for, also between two things multiplied. */
function pieces(text, factors) {
  const out = [""];
  let depth = 0;
  for (const [n, c] of [...text].entries()) {
    if (c === "(") depth++;
    const before = text.slice(0, n);
    const cut = depth === (c === "(" ? 1 : 0) && n && (((c === "+" || c === "-") && !/[\^*/(=,+-]\s*$/.test(before))
      || (factors && /\)\s*$/.test(before) && /[a-zA-Z(*]/.test(c) && !/=/.test(c)));
    if (c === ")") depth--;
    if (cut) out.push("");
    out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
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
    signs.push({ path, right: (m.a * (box.x + box.width) + m.e - view.x) / 1000 });
  }
  return { signs, wide: view.width / 1000, up: -view.y / 1000, down: (view.height + view.y) / 1000 };
}

/** One equation in lines that fit: broken where it may be, then written smaller. Null when it cannot be read. */
async function set(desk, text, across) {
  const measure = async (factors) => {
    const parts = [];
    for (const p of pieces(text, factors)) {
      const o = await outlines(desk, p);
      if (!o) return null;
      parts.push({ ...o, gap: parts.length && !/^[+-]/.test(p) ? 0.08 : 0.25 });
    }
    const whole = parts.reduce((n, p) => n + p.wide + p.gap, 0), widest = Math.max(...parts.map((p, n) => p.wide + (n ? 1.2 : 0)));
    // on one line if that can be read with ease, else broken
    return { parts, size: Math.min(BIG, across / whole >= FAIR ? across / whole : Math.min(FAIR, across / widest)) };
  };
  let best = await measure(false);
  if (best && best.size < FAIR) best = await measure(true);
  if (!best || best.size < SMALL) return null;
  const { parts, size } = best;
  const rows = [];
  for (const p of parts) {
    let row = rows.at(-1);
    if (!row || row.wide + p.gap + p.wide > across / size + 0.01) rows.push((row = { put: [], wide: rows.length ? 1.2 : 0, up: 0.7, down: 0.25 }));
    else row.wide += p.gap;
    row.put.push({ x: row.wide, signs: p.signs });
    row.wide += p.wide;
    row.up = Math.max(row.up, p.up);
    row.down = Math.max(row.down, p.down);
  }
  return { rows, size, tall: rows.reduce((n, r) => n + r.up + r.down + 0.32, 0), count: parts.reduce((n, p) => n + p.signs.length, 0) };
}

/** Where the model and the writing go, for each shape of video. */
export function areas(w, h) {
  if (w > h) return { model: [0, 0, w - 330, h], words: [w - 330, 0, 330, h] };
  const high = Math.round(h * (h > w ? 0.38 : 0.44));
  return { model: [0, 0, w, h - high], words: [0, h - high, w, high] };
}

export async function planFilm(doc, title, w, h, seconds, stale) {
  const { model: [, , mw, mh], words: [wx, wy, ww, wh] } = areas(w, h);
  const across = ww - 44, foot = h > w ? 46 : 30, room = wh - 58 - foot;
  const desk = document.createElement("div");
  desk.style.cssText = "position:fixed;left:-9999px;top:0;font-size:20px;visibility:hidden";
  document.body.append(desk);
  const known = new Map(); // text → set(text)
  const ready = async (text) => { if (!known.has(text)) known.set(text, await set(desk, text, across)); return known.get(text); };
  const functions = new Map((doc.functions || "").split("\n").filter(Boolean).map((l) => [l.trim()[0], l.trim()]));
  const last = doc.steps.length - 1, told = new Set(), steps = [];
  try {
    for (let k = 0; k <= last; k++) {
      const mine = doc.nodes.filter((n) => n.eq && !n.hidden && Math.min(n.stage ?? 0, last) === k), cards = [];
      for (const n of mine) {
        if (cards.length === 3) break;
        const s = readSurface(n.eq), names = s.form === "height" ? ["z"] : ["x", "y", "z"];
        const lines = [];
        for (const [j, p] of s.parts.entries()) lines.push(await ready(`${names[j]} = ${p}`));
        if (stale()) return null;
        if (lines.some((l) => !l)) continue; // too long to be read on a phone
        // one size for the whole card: that of its longest line
        const fits = (list) => list.reduce((sum, l) => sum + l.tall, 0) * Math.min(...list.map((l) => l.size)) <= room;
        if (!fits(lines)) continue;
        // the functions it leans on come first, once each, where there is room
        for (const f of new Set(n.eq.match(/[A-Z](?=\()/g) || [])) {
          if (!functions.has(f) || told.has(f)) continue;
          const line = await ready(functions.get(f));
          if (!line || line.size < 14 && lines.every((l) => l.size > line.size) || !fits([line, ...lines])) continue;
          lines.unshift(line);
          told.add(f);
        }
        cards.push({ id: n.id, name: n.name, lines, size: Math.min(...lines.map((l) => l.size)), count: lines.reduce((sum, l) => sum + l.count, 0) });
      }
      steps.push({ cards, all: mine.map((n) => n.id) });
    }
  } finally { desk.remove(); }

  // one equation for each step, then second and third ones while there is time to read them
  const most = Math.floor((seconds - END) / 4.5), shown = steps.map((s) => s.cards.slice(0, 1));
  for (const n of [1, 2]) for (const [k, s] of steps.entries())
    if (s.cards[n] && shown.reduce((sum, c) => sum + Math.max(1, c.length), 0) < most) shown[k].push(s.cards[n]);
  const scenes = shown.flatMap((cards, k) => {
    const list = cards.length ? cards : [{ lines: [], count: 0 }];
    return list.map((card, n) => ({
      ...card, step: k, first: n === 0,
      // a part with no equation on show is drawn along with the one before it
      ids: [card.id, ...(n === list.length - 1 ? steps[k].all.filter((id) => !cards.some((c) => c.id === id)) : [])].filter(Boolean),
      weight: 1.6 + Math.min(150, card.count) / 38,
    }));
  });
  const sum = scenes.reduce((n, s) => n + s.weight, 0);
  let at = 0;
  for (const s of scenes) { s.from = at; s.long = (s.weight / sum) * (seconds - END); at += s.long; }

  const prepare = createModel(), ranges = new Map();
  const whole = prepare({ ...doc, step: last });
  for (const p of whole.patches || []) ranges.set(p.id, p.range);
  const seen = (k) => {
    const v = doc.views?.[k];
    return v ? { size: v[0], z: v[1], yaw: v[2], pitch: 5, zoom: 1 } : { size: doc.view.size, z: doc.view.z, yaw: doc.view.yaw, pitch: doc.view.pitch, zoom: doc.view.zoom };
  };

  return {
    width: mw, height: mh,
    /** Move each change of scene to the nearest beat of the music. */
    snap(beat) {
      for (const x of scenes.slice(1)) x.from = Math.round(x.from / beat) * beat;
      for (const [n, x] of scenes.entries()) x.long = Math.max(0.2, (scenes[n + 1]?.from ?? seconds - END) - x.from);
    },
    /** What there is to hear: a scene begins, an equation is written, its part is whole. */
    marks: () => scenes.map((x) => ({ from: x.from, typed: x.count ? [x.from + 0.04 * x.long, x.from + 0.74 * x.long] : null, done: x.count ? x.from + 0.78 * x.long : 0 })),
    at(s) {
      const now = s * seconds, over = now >= seconds - END;
      const n = over ? scenes.length - 1 : Math.max(0, scenes.findLastIndex((x) => x.from <= now)), scene = scenes[n];
      const inside = over ? 1 : clamp((now - scene.from) / scene.long);
      const written = scene.count ? clamp((inside - 0.04) / 0.7) : 1;
      // in small steps, so that a frame that changes nothing costs nothing
      const drawn = over ? 1 : Math.round(120 * ease(clamp((inside - 0.1) / 0.68))) / 120;
      const later = new Set(scenes.slice(n + 1).flatMap((x) => x.ids));
      const nodes = drawn === 1 && !later.size ? doc.nodes : doc.nodes.map((node) => {
        if (later.has(node.id)) return { ...node, hidden: true };
        if (drawn === 1 || !scene.ids.includes(node.id) || !ranges.has(node.id)) return node;
        if (!drawn) return { ...node, hidden: true };
        const [a, b, c, d] = ranges.get(node.id);
        return { ...node, range: [a, b, c, mix(c, d, drawn)].map((x) => x.toFixed(5)) };
      });
      const before = scenes[Math.max(0, n - 1)], k = ease(clamp((now - scene.from) / 1.3));
      const from = seen(before.step), to = seen(scene.step), view = { ...doc.view };
      for (const key of Object.keys(to)) view[key] = mix(from[key], to[key], k);
      if (over) {
        // the whole of it, as the reader left it
        const rest = ease(clamp((now - (seconds - END)) / 1.6));
        for (const key of ["size", "z", "pitch", "zoom"]) view[key] = mix(view[key], doc.view[key], rest);
        view.yaw = mix(view.yaw, doc.view.yaw, rest);
      }
      view.yaw += 100 * (s - 1); // always turning a little, and home at the end
      return { nodes, key: over ? "end" : n + ":" + drawn, step: scene.step, view, scene, written, over };
    },
    /** The words' side of the picture. g is in units of the layout. */
    write(g, moment, { ink, soft, accent, display, mono, parts }) {
      const { scene, written, over } = moment;
      g.fillStyle = soft;
      g.fillRect(wx, wy, ww, wh);
      g.textBaseline = "alphabetic";
      g.textAlign = "left";
      g.fillStyle = ink;
      const fit = (words, weight, size, face, room) => {
        do g.font = `${weight} ${size}px ${face}`; while (g.measureText(words).width > room && --size > 9);
      };
      if (over) {
        g.textAlign = "center";
        fit(title, 900, 28, display, ww - 40);
        g.fillText(title, wx + ww / 2, wy + wh / 2 - 8);
        const count = `${parts.toLocaleString("en")} ${parts === 1 ? "part, made with an equation" : "parts, all made with equations"}`;
        fit(count, 600, 14, mono, ww - 40);
        g.fillText(count, wx + ww / 2, wy + wh / 2 + 18);
        return;
      }
      const name = doc.steps[scene.step][0];
      fit(name, 700, 18, display, across);
      g.fillText(name, wx + 22, wy + 32);
      if (!scene.name) return;
      let y = wy + 48, left = Math.floor(written * scene.count), pen = null;
      for (const line of scene.lines) for (const row of line.rows) {
        const { size } = scene, base = y + (row.up + 0.16) * size;
        for (const { x, signs } of row.put) for (const sign of signs) {
          if (left-- <= 0) break;
          g.save();
          g.translate(wx + 22 + x * size, base);
          g.scale(size / 1000, size / 1000);
          g.fill(sign.path);
          g.restore();
          pen = [wx + 22 + (x + sign.right) * size + 3, base, size];
        }
        y += (row.up + row.down + 0.32) * size;
      }
      if (pen && written < 1) {
        g.fillStyle = accent;
        g.fillRect(pen[0], pen[1] - 0.72 * pen[2], 2, 0.95 * pen[2]);
      }
    },
  };
}
