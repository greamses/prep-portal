/* The circuit diagram: the bench drawn with the symbols a textbook uses.

   Each part's symbol sits where the part sits, seen from above, so the diagram
   and the bench can be compared side by side. The holes that are joined under
   the board (a–e of a column, f–j, a long rail) are drawn as the conductor they
   really are: a line through the legs in them. A dot marks where three or more
   conductors meet. Readings and values are written beside their symbols. */
import { nodeOf, wiper, isPost, kindOfHole, fxOf, inFx, legHoles, legsOf, familyOf, CELLS, CHIPS, cellOf } from "./circuit.js";
import { PINS } from "./models.js";

const SIZE = { ccap: 1, ecap: 1.2, coil: 1.9, zener: 1.2, piezo: 1.4, solenoid: 1.9, bicolor: 1.5, solar: 1.6, ntc: 1.9, ptc: 1.9, rain: 1.8, spdt: 1.6, slide: 1.6, breaker: 1.6, npn: 1.6, resistor: 2, knob: 2, pot: 2, led: 1.25, diode: 1.25, lamp: 1.3, buzzer: 1.4, motor: 1.4, ldr: 1.7, switch: 1.7, button: 1.7, voltmeter: 1.5, ammeter: 1.5, galvanometer: 1.5, dmm: 1.5, fuse: 1.6, wire: 0 };
const LED_FILL = { red: "#e03131", yellow: "#f2b705", green: "#2f9e44", blue: "#1c7ed6" };
const PAPER = "var(--surface-primary, #fffdf8)";
const r2 = (n) => Math.round(n * 100) / 100;
const ohms = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(1)} kΩ` : `${n} Ω`);

/**
 * svg: the element to draw into.
 * bench: { parts, fixtures, spot(hole) → {x,z}, leds: id → {brightness, burnt}, burnt: Set,
 *          words: id → the reading to write beside a meter (or nothing) }
 */
export function drawDiagram(svg, { parts, fixtures, spot, leds, burnt, words }) {
  /* Where things are, with the empty stretches closed up and the crowded ones
     opened out: across and down, holes side by side are drawn 1.7 apart (room for
     a symbol each), a wide gap no more than GAP. Things in a line stay in a line,
     so the board's joined holes are still straight conductors. */
  const used = new Set(parts.flatMap((p) => [p.a, p.b]).filter(isPost).map((h) => `${kindOfHole(h)}:${fxOf(h)}`));
  const holes = parts.flatMap(legHoles);
  const fam = (f) => familyOf(f.kind);
  for (const f of fixtures) {
    if (!used.has(`${fam(f)}:${f.id}`)) continue;
    if (fam(f) === "battery") holes.push(inFx(f.id, "bat+"), inFx(f.id, "bat-"));
    if (fam(f) === "uno") PINS.forEach(([id]) => holes.push(inFx(f.id, id)));
  }
  const GAP = 3.2;
  const squeeze = (values) => {
    const list = [...new Set(values.map(r2))].sort((a, b) => a - b), to = new Map();
    let run = 0;
    list.forEach((v, i) => { if (i) { const d = v - list[i - 1]; run += d < 1.01 ? 1.7 : Math.min(d * 1.25, GAP); } to.set(v, run); });
    return (v) => to.get(r2(v)) ?? v;
  };
  const X = squeeze(holes.map((h) => spot(h).x)), Y = squeeze(holes.map((h) => -spot(h).z));
  const near = (hole) => { const s = spot(hole); return [X(s.x), Y(-s.z)]; };

  /* Circuits that are not joined at all (one on each board, say) are drawn side by
     side, left to right, rather than wherever their boards happen to be. */
  const boss = new Map();
  const find = (n) => { while (boss.has(n) && boss.get(n) !== n) n = boss.get(n); return n; };
  const join = (a, b) => { const x = find(a), y = find(b); if (x !== y) boss.set(x, y); };
  for (const p of parts) { const [first, ...rest] = legHoles(p).map(nodeOf); rest.forEach((n) => join(first, n)); }
  for (const f of fixtures) {
    if (fam(f) === "battery") join(inFx(f.id, "bat+"), inFx(f.id, "bat-"));
    if (fam(f) === "uno") PINS.forEach(([id]) => join(inFx(f.id, "ugnd"), inFx(f.id, id)));
  }
  const boxes = new Map();
  for (const h of holes) {
    const c = find(nodeOf(h)), [x, y] = near(h);
    const b = boxes.get(c) || { x0: x, x1: x, y0: y, y1: y };
    if (kindOfHole(h) === "uno") b.x0 = Math.min(b.x0, x - 4.4); // the controller's box is drawn to the left of its pins
    boxes.set(c, { x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), y0: Math.min(b.y0, y), y1: Math.max(b.y1, y) });
  }
  const shiftOf = new Map();
  let cursor = 0;
  for (const [c, b] of [...boxes].sort((p, q) => p[1].y0 - q[1].y0 || p[1].x0 - q[1].x0)) {
    shiftOf.set(c, [cursor - b.x0, -b.y0]);
    cursor += b.x1 - b.x0 + 6;
  }
  const at = (hole) => { const [x, y] = near(hole), [dx, dy] = shiftOf.get(find(nodeOf(hole))) || [0, 0]; return [x + dx, y + dy]; };
  const nodes = new Map(); // node → Map("x,y" → { x, y, deg })
  const touch = (node, [x, y], deg = 1) => {
    if (!nodes.has(node)) nodes.set(node, new Map());
    const k = `${r2(x)},${r2(y)}`;
    const pt = nodes.get(node).get(k) || { x, y, deg: 0 };
    pt.deg += deg;
    nodes.get(node).set(k, pt);
  };
  const out = { wires: [], parts: [], dots: [], text: [] };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const grow = (x, y, m = 0) => { x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); y0 = Math.min(y0, y - m); y1 = Math.max(y1, y + m); };

  const MANY = ["chip", "dpdt", "rgbcc", "rgbca", "seg7", "matrix", "servo", "relay", "opto", "xup", "xdown", "scope", "probe"];
  for (const p of parts) for (const h of (MANY.includes(p.type) ? legHoles(p) : [p.a, p.b])) touch(nodeOf(h), at(h));

  /* the batteries and controllers that something is wired to */
  for (const f of fixtures) {
    if (!used.has(`${fam(f)}:${f.id}`)) continue;
    if (fam(f) === "battery") {
      const A = at(inFx(f.id, "bat+")), Z = at(inFx(f.id, "bat-"));
      touch(inFx(f.id, "bat+"), A);
      touch(inFx(f.id, "bat-"), Z);
      out.parts.push(group(A, Z, cellOf(f.id).fgen ? acSource(Math.hypot(Z[0] - A[0], Z[1] - A[1])) : cell(Math.hypot(Z[0] - A[0], Z[1] - A[1]))));
      const mid = [(A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2];
      out.text.push(label(mid[0], mid[1] - 1.05, cellOf(f.id).name));
      out.text.push(label(A[0] + 0.15, A[1] - 0.55, "+", "start"));
      grow(mid[0], mid[1], 1.6);
    } else if (fam(f) === "uno") {
      const pins = PINS.map(([id, name]) => ({ id: inFx(f.id, id), name: f.kind === "esp" && id === "u5v" ? "3V3" : name, pt: at(inFx(f.id, id)) }));
      const top = Math.min(...pins.map((q) => q.pt[1])) - 1.1, bottom = Math.max(...pins.map((q) => q.pt[1])) + 0.9;
      const right = pins[0].pt[0] - 0.7, left = right - 3.4;
      out.parts.push(`<rect x="${r2(left)}" y="${r2(top)}" width="3.4" height="${r2(bottom - top)}" fill="${PAPER}" stroke="currentColor" stroke-width="0.09"/>`);
      out.text.push(label(left + 1.7, top + 0.62, "Controller"));
      for (const q of pins) {
        out.parts.push(line([right, q.pt[1]], q.pt));
        out.text.push(label(right - 0.2, q.pt[1] + 0.2, q.name, "end"));
        touch(q.id, q.pt);
      }
      grow(left, top);
      grow(right + 1, bottom);
    }
  }

  /* a potentiometer's wiper comes off the side of its track, toward the rest of its column */
  const wipers = new Map();
  for (const p of parts) {
    if (!["pot", "npn", "pnp", "nmos", "spdt", "slide"].includes(p.type)) continue;
    const A = at(p.a), Z = at(p.b), len = Math.hypot(Z[0] - A[0], Z[1] - A[1]) || 1;
    const n = [-(Z[1] - A[1]) / len, (Z[0] - A[0]) / len];
    const mid = [(A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2];
    const others = [...(nodes.get(nodeOf(wiper(p)))?.values() || [])];
    const lean = others.reduce((t, q) => t + (q.x - mid[0]) * n[0] + (q.y - mid[1]) * n[1], 0);
    const side = lean > 0 ? 1 : -1;
    const W = [mid[0] + n[0] * side * 1.1, mid[1] + n[1] * side * 1.1];
    wipers.set(p.id, { W, side });
    touch(nodeOf(wiper(p)), W);
  }

  /* the joined holes: a straight line through the legs in them */
  for (const pts of nodes.values()) {
    const list = [...pts.values()];
    list.forEach((q) => grow(q.x, q.y, 0.5));
    if (list.length < 2) continue;
    const upright = list.every((q) => Math.abs(q.x - list[0].x) < 0.01);
    list.sort((a, b) => (upright ? a.y - b.y : a.x - b.x || a.y - b.y));
    out.wires.push(`<polyline points="${list.map((q) => `${r2(q.x)},${r2(q.y)}`).join(" ")}" fill="none" stroke="currentColor" stroke-width="0.09" stroke-linejoin="round"/>`);
    list.forEach((q, i) => { q.deg += i === 0 || i === list.length - 1 ? 1 : 2; });
  }
  for (const pts of nodes.values()) {
    for (const q of pts.values()) if (q.deg >= 3) out.dots.push(`<circle cx="${r2(q.x)}" cy="${r2(q.y)}" r="0.17" fill="currentColor"/>`);
  }

  /* the parts */
  for (const p of parts) {
    if (p.type === "chip") { chipBox(p, at, out, grow, burnt.has(p.id)); continue; }
    if (p.type === "dpdt") { dpdtSymbol(p, at, out, grow); continue; }
    if (["rgbcc", "rgbca", "seg7", "matrix", "servo", "relay", "opto", "xup", "xdown", "scope", "probe"].includes(p.type)) { pinBox(p, at, out, grow, { rgbcc: "RGB (CC)", rgbca: "RGB (CA)", seg7: "7-SEG", matrix: "5×7 DOTS", servo: "SERVO", relay: "RELAY", opto: "OPTO", xup: "1 : 2", xdown: "2 : 1", scope: "SCOPE", probe: "PROBE" }[p.type]); continue; }
    const A = at(p.a), Z = at(p.b);
    const len = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
    const s = p.type === "wire" ? 0 : Math.min(SIZE[p.type] || 1.4, Math.max(len - 0.25, 0.8));
    const look = leds.get(p.id) || {};
    out.parts.push(group(A, Z, symbol(p, len, s, look, burnt.has(p.id), wipers.get(p.id))));
    // what it is, or what it reads, beside it
    const mid = [(A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2];
    const across = Math.abs(Z[0] - A[0]) >= Math.abs(Z[1] - A[1]);
    // values above, readings under, and a wiper's side kept clear
    const side = wipers.has(p.id) && across ? -wipers.get(p.id).side : words.has(p.id) ? 1 : -1;
    const note = p.type === "resistor" || p.type === "knob" ? ohms(p.ohms) : p.type === "pot" ? "10 kΩ" : p.type === "fuse" ? "1 A" : p.type === "breaker" ? "0.5 A" : p.type === "ntc" ? "NTC" : p.type === "ptc" ? "PTC" : p.type === "rain" ? "rain" : p.type === "npn" ? "NPN" : p.type === "pnp" ? "PNP" : p.type === "nmos" ? "N-FET" : p.type === "ccap" ? "100 nF" : p.type === "ecap" ? "1000 µF" : p.type === "coil" ? "1 H" : p.type === "zener" ? "5.1 V" : words.get(p.id) || "";
    const body = ["resistor", "knob", "pot", "fuse"].includes(p.type) ? s * 0.18 : ["led", "diode", "switch", "button", "buzzer"].includes(p.type) ? s * 0.35 : s / 2;
    if (note) out.text.push(across ? label(mid[0], mid[1] + side * (body + 0.18) + (side > 0 ? 0.42 : 0), note) : label(mid[0] + body + 0.3, mid[1] + 0.2, note, "start"));
    grow(mid[0], mid[1], s / 2 + 1);
  }

  if (!parts.length) {
    svg.setAttribute("viewBox", "0 0 30 6");
    svg.innerHTML = `<text x="15" y="3.4" text-anchor="middle" font-size="0.9" fill="currentColor" font-family="var(--font-mono, monospace)">Put parts on the board to see their circuit diagram.</text>`;
    return;
  }
  const pad = 1.2;
  svg.setAttribute("viewBox", `${r2(x0 - pad)} ${r2(y0 - pad)} ${r2(x1 - x0 + 2 * pad)} ${r2(y1 - y0 + 2 * pad)}`);
  svg.innerHTML = [...out.wires, ...out.parts, ...out.dots, ...out.text].join("");
}

/* a DPDT switch: two changeover switches, each pole's blade from its common leg to A or
   B, the two blades tied by a dashed line (they move together) */
function dpdtSymbol(p, at, out, grow) {
  const legs = legsOf(p).map((l) => ({ ...l, pt: at(l.hole) })), pt = (pin) => legs.find((l) => l.pin === pin).pt;
  const mids = [];
  for (const pole of ["1", "2"]) {
    const A = pt(`${pole}A`), C = pt(`${pole}COM`), Bp = pt(`${pole}B`), other = pt(`${pole === "1" ? "2" : "1"}COM`);
    const toward = Math.sign(other[1] - C[1]) || 1, piv = [C[0], C[1] + toward * 0.7];
    const T = p.on ? Bp : A, tip = [T[0] + (piv[0] - T[0]) * 0.12, T[1] + toward * 0.6];
    out.parts.push(line(C, piv), line(piv, tip));
    for (const q of [A, Bp]) out.parts.push(line(q, [q[0], q[1] + toward * 0.6]), `<circle cx="${r2(q[0])}" cy="${r2(q[1] + toward * 0.6)}" r="0.13" fill="${PAPER}" stroke="currentColor" stroke-width="0.09"/>`);
    out.parts.push(`<circle cx="${r2(piv[0])}" cy="${r2(piv[1])}" r="0.13" fill="${PAPER}" stroke="currentColor" stroke-width="0.09"/>`);
    mids.push([(piv[0] + tip[0]) / 2, (piv[1] + tip[1]) / 2]);
    legs.forEach((l) => grow(l.pt[0], l.pt[1], 0.6));
  }
  out.parts.push(`<line x1="${r2(mids[0][0])}" y1="${r2(mids[0][1])}" x2="${r2(mids[1][0])}" y2="${r2(mids[1][1])}" stroke="currentColor" stroke-width="0.07" stroke-dasharray="0.18 0.14"/>`);
  out.text.push(label(Math.max(...legs.map((l) => l.pt[0])) + 0.9, (mids[0][1] + mids[1][1]) / 2 + 0.2, "DPDT", "start"));
  grow(Math.max(...legs.map((l) => l.pt[0])) + 4, (mids[0][1] + mids[1][1]) / 2);
}

/* a part with many LEDs inside (RGB LED, displays): a box with its legs named, the
   legs off its bottom edge (one row) or top and bottom (across the gap) */
function pinBox(p, at, out, grow, name) {
  const legs = legsOf(p).map((l) => ({ ...l, pt: at(l.hole) }));
  const xs = legs.map((l) => l.pt[0]), ys = legs.map((l) => l.pt[1]);
  const lo = Math.min(...ys), hi = Math.max(...ys), oneRow = hi - lo < 0.01;
  const x0 = Math.min(...xs) - 0.7, x1 = Math.max(...xs) + 0.7;
  const top = oneRow ? lo - 2.2 : lo + 0.55, bottom = oneRow ? lo - 0.6 : hi - 0.55;
  out.parts.push(`<rect x="${r2(x0)}" y="${r2(top)}" width="${r2(x1 - x0)}" height="${r2(bottom - top)}" fill="${PAPER}" stroke="currentColor" stroke-width="0.09"/>`);
  for (const l of legs) {
    const edge = oneRow || l.pt[1] > (top + bottom) / 2 ? bottom : top;
    out.parts.push(line(l.pt, [l.pt[0], edge]));
    // in one row the names fit inside; across the gap the box is thin, so they go outside, by the leg
    const y = oneRow ? bottom - 0.2 : edge === bottom ? l.pt[1] + 0.62 : l.pt[1] - 0.3;
    out.text.push(`<text x="${r2(l.pt[0] + (oneRow ? 0 : 0.28))}" y="${r2(y)}" text-anchor="${oneRow ? "middle" : "start"}" font-size="0.4" font-weight="700" fill="currentColor" font-family="var(--font-mono, monospace)">${l.pin}</text>`);
  }
  out.text.push(`<text x="${r2((x0 + x1) / 2)}" y="${r2((top + bottom) / 2 + (oneRow ? -0.1 : 0.16))}" text-anchor="middle" font-size="${oneRow ? 0.5 : 0.42}" font-weight="800" fill="currentColor" font-family="var(--font-mono, monospace)">${name}</text>`);
  grow(x0, Math.min(top, ...ys) - 0.6, 0.5);
  grow(x1, Math.max(bottom, ...ys) + 0.8, 0.5);
}

/* a chip: a box between its two rows of legs, each leg's name inside by it, its notch at the left */
function chipBox(p, at, out, grow, broken) {
  const spec = CHIPS[p.chip] || CHIPS.and;
  const legs = legsOf(p).map((l) => ({ ...l, pt: at(l.hole) }));
  const xs = legs.map((l) => l.pt[0]), ys = legs.map((l) => l.pt[1]);
  const front = Math.max(...ys), back = Math.min(...ys);
  const x0 = Math.min(...xs) - 0.7, x1 = Math.max(...xs) + 0.7, top = back + 0.55, bottom = front - 0.55;
  out.parts.push(`<rect x="${r2(x0)}" y="${r2(top)}" width="${r2(x1 - x0)}" height="${r2(bottom - top)}" fill="${PAPER}" stroke="currentColor" stroke-width="0.09"/>`
    + `<path d="M${r2(x0)} ${r2((top + bottom) / 2 - 0.3)}A0.3 0.3 0 0 1 ${r2(x0)} ${r2((top + bottom) / 2 + 0.3)}" fill="none" stroke="currentColor" stroke-width="0.09"/>`);
  for (const l of legs) {
    const edge = l.pt[1] > (top + bottom) / 2 ? bottom : top;
    out.parts.push(line(l.pt, [l.pt[0], edge]));
    const y = edge === bottom ? bottom - 0.2 : top + 0.5;
    out.text.push(`<text x="${r2(l.pt[0])}" y="${r2(y)}" text-anchor="middle" font-size="0.4" font-weight="700" fill="currentColor" font-family="var(--font-mono, monospace)">${l.pin}</text>`);
  }
  out.text.push(`<text x="${r2((x0 + x1) / 2)}" y="${r2((top + bottom) / 2 + 0.2)}" text-anchor="middle" font-size="0.55" font-weight="800" fill="${broken ? "#c92a2a" : "currentColor"}" font-family="var(--font-mono, monospace)">${spec.name}</text>`);
  grow(x0, top, 0.5);
  grow(x1, bottom, 0.5);
}

const line = (A, Z) => `<line x1="${r2(A[0])}" y1="${r2(A[1])}" x2="${r2(Z[0])}" y2="${r2(Z[1])}" stroke="currentColor" stroke-width="0.09" stroke-linecap="round"/>`;
const label = (x, y, text, anchor = "middle") =>
  `<text x="${r2(x)}" y="${r2(y)}" text-anchor="${anchor}" font-weight="700" fill="currentColor" font-family="var(--font-mono, monospace)">${text}</text>`;

/* a symbol drawn along +x, centred, turned and moved onto the line from A to Z */
function group(A, Z, inner) {
  const deg = (Math.atan2(Z[1] - A[1], Z[0] - A[0]) * 180) / Math.PI;
  return `<g transform="translate(${r2((A[0] + Z[0]) / 2)} ${r2((A[1] + Z[1]) / 2)}) rotate(${r2(deg)})" stroke="currentColor" stroke-width="0.09" stroke-linecap="round" stroke-linejoin="round" fill="none">${inner(deg)}</g>`;
}

/* the leads out to the holes, either side of a body `h` long each way */
const leads = (len, h) => (len / 2 > h ? `<path d="M${r2(-len / 2)} 0H${r2(-h)}M${r2(h)} 0H${r2(len / 2)}"/>` : "");
/* writing inside a symbol stays upright however the symbol is turned */
const letter = (text, deg, size = 0.62) =>
  `<text transform="rotate(${r2(-deg)})" y="${r2(size * 0.36)}" text-anchor="middle" font-size="${size}" font-weight="800" fill="currentColor" stroke="none" font-family="var(--font-mono, monospace)">${text}</text>`;
const arrow = (x0, y0, x1, y1) => {
  const a = Math.atan2(y1 - y0, x1 - x0), k = 0.24;
  return `<path d="M${r2(x0)} ${r2(y0)}L${r2(x1)} ${r2(y1)}M${r2(x1 - k * Math.cos(a - 0.5))} ${r2(y1 - k * Math.sin(a - 0.5))}L${r2(x1)} ${r2(y1)}L${r2(x1 - k * Math.cos(a + 0.5))} ${r2(y1 - k * Math.sin(a + 0.5))}"/>`;
};

/* an AC source: a circle with one swing of a sine wave in it */
const acSource = (len) => () => leads(len, 0.6) + `<circle r="0.6" fill="${PAPER}"/><path d="M-0.38 0C-0.25 -0.45 -0.08 -0.45 0 0S0.25 0.45 0.38 0"/>`;

/* a battery of two cells: the long thin plate is +, the short thick one − */
const cell = (len) => () => {
  const plates = [[-0.45, 0.62, 0.09], [-0.18, 0.32, 0.2], [0.18, 0.62, 0.09], [0.45, 0.32, 0.2]];
  return leads(len, 0.45) + plates.map(([x, h, w]) => `<path d="M${x} ${-h}V${h}" stroke-width="${w}" stroke-linecap="butt"/>`).join("")
    + `<path d="M-0.18 0H0.18" stroke-dasharray="0.08 0.08"/>`;
};

function symbol(p, len, s, look, broken, wipe) {
  const h = s / 2;
  return (deg) => {
    switch (p.type) {
      case "wire": return `<path d="M${r2(-len / 2)} 0H${r2(len / 2)}"/>`;
      case "resistor": return leads(len, h) + `<rect x="${r2(-h)}" y="${r2(-s * 0.18)}" width="${r2(s)}" height="${r2(s * 0.36)}" fill="${PAPER}"/>`;
      case "knob": return leads(len, h) + `<rect x="${r2(-h)}" y="${r2(-s * 0.18)}" width="${r2(s)}" height="${r2(s * 0.36)}" fill="${PAPER}"/>` + arrow(-h * 0.75, s * 0.38, h * 0.75, -s * 0.38);
      case "pot": {
        // the wiper: from its own hole (off to the side, local +y is that side) onto the track
        const d = wipe ? wipe.side : -1;
        return leads(len, h) + `<rect x="${r2(-h)}" y="${r2(-s * 0.18)}" width="${r2(s)}" height="${r2(s * 0.36)}" fill="${PAPER}"/>` + arrow(0, d * 1.1, 0, d * s * 0.2);
      }
      case "led": case "diode": {
        const fill = p.type === "led" ? (look.brightness ? LED_FILL[p.colour] || "#e03131" : PAPER) : "currentColor";
        let g = leads(len, h * 0.55) + `<path d="M${r2(-h * 0.55)} ${r2(-h * 0.55)}V${r2(h * 0.55)}L${r2(h * 0.55)} 0Z" fill="${fill}"/><path d="M${r2(h * 0.55)} ${r2(-h * 0.55)}V${r2(h * 0.55)}"/>`;
        if (p.type === "led") g += arrow(0, -h * 0.6, h * 0.45, -h * 1.05) + arrow(h * 0.35, -h * 0.45, h * 0.8, -h * 0.9);
        if (broken) g += `<path d="M${r2(-h * 0.7)} ${r2(-h * 0.7)}L${r2(h * 0.7)} ${r2(h * 0.7)}M${r2(-h * 0.7)} ${r2(h * 0.7)}L${r2(h * 0.7)} ${r2(-h * 0.7)}" stroke="#c92a2a"/>`;
        return g;
      }
      case "lamp": {
        const k = h * 0.7;
        return leads(len, h) + `<circle r="${r2(h)}" fill="${look.brightness ? "#ffe066" : PAPER}"/><path d="M${r2(-k)} ${r2(-k)}L${r2(k)} ${r2(k)}M${r2(-k)} ${r2(k)}L${r2(k)} ${r2(-k)}"/>`;
      }
      case "buzzer": return leads(len, h * 0.7) + `<path d="M${r2(-h * 0.7)} 0A${r2(h * 0.7)} ${r2(h * 0.7)} 0 0 1 ${r2(h * 0.7)} 0Z" fill="${PAPER}"/>`;
      case "motor": return leads(len, h) + `<circle r="${r2(h)}" fill="${PAPER}"/>` + letter("M", deg, h * 1.1);
      case "ldr": return leads(len, h) + `<circle r="${r2(h)}" fill="${PAPER}"/><rect x="${r2(-h * 0.6)}" y="${r2(-h * 0.2)}" width="${r2(h * 1.2)}" height="${r2(h * 0.4)}"/>`
        + arrow(-h * 1.3, -h * 1.35, -h * 0.55, -h * 0.6) + arrow(-h * 0.7, -h * 1.55, h * 0.05, -h * 0.8);
      case "switch": {
        const tip = p.on ? `${r2(h)} 0` : `${r2(h * 0.75)} ${r2(-h * 0.65)}`;
        return leads(len, h) + `<path d="M${r2(-h)} 0L${tip}"/><circle cx="${r2(-h)}" r="0.13" fill="${PAPER}"/><circle cx="${r2(h)}" r="0.13" fill="${PAPER}"/>`;
      }
      case "button": {
        const y = p.on ? -0.14 : -h * 0.45;
        return leads(len, h) + `<path d="M${r2(-h)} ${r2(y)}H${r2(h)}M0 ${r2(y)}V${r2(y - h * 0.45)}M${r2(-h * 0.25)} ${r2(y - h * 0.45)}H${r2(h * 0.25)}"/>`
          + `<circle cx="${r2(-h)}" r="0.13" fill="${PAPER}"/><circle cx="${r2(h)}" r="0.13" fill="${PAPER}"/>`;
      }
      case "voltmeter": case "ammeter": case "galvanometer": case "dmm": {
        const mark = p.type === "dmm" ? { V: "V", mA: "A", ohm: "Ω" }[p.mode || "V"] : { voltmeter: "V", ammeter: "A", galvanometer: "G" }[p.type];
        return leads(len, h) + `<circle r="${r2(h)}" fill="${PAPER}"/>` + letter(mark, deg, h * 1.05);
      }
      case "nmos": {
        // the gate plate apart from the channel; the source (a) and drain (b) come off the channel
        const d = wipe ? wipe.side : -1, ch = d * h * 0.25, gt = d * h * 0.5;
        let g = leads(len, h * 0.6) + `<circle r="${r2(h)}" fill="${PAPER}"/>`;
        g += `<path d="M${r2(-h * 0.5)} ${r2(ch)}H${r2(h * 0.5)}M${r2(-h * 0.4)} ${r2(gt)}H${r2(h * 0.4)}M0 ${r2(d * 1.1)}V${r2(gt)}"/>`;
        g += `<path d="M${r2(-h * 0.6)} 0H${r2(-h * 0.35)}V${r2(ch)}M${r2(h * 0.6)} 0H${r2(h * 0.35)}V${r2(ch)}"/>` + arrow(0, 0, 0, ch);
        if (broken) g += `<path d="M${r2(-h * 0.7)} ${r2(-h * 0.7)}L${r2(h * 0.7)} ${r2(h * 0.7)}M${r2(-h * 0.7)} ${r2(h * 0.7)}L${r2(h * 0.7)} ${r2(-h * 0.7)}" stroke="#c92a2a"/>`;
        return g;
      }
      case "pnp":
      case "npn": {
        // the bar is the base, fed from its own hole off to the side; the collector (a)
        // comes in at one end, the emitter (b) goes out at the other with its arrow
        const d = wipe ? wipe.side : -1, bar = d * h * 0.35;
        let g = leads(len, h * 0.6) + `<circle r="${r2(h)}" fill="${PAPER}"/>`;
        g += `<path d="M${r2(-h * 0.5)} ${r2(bar)}H${r2(h * 0.5)}M0 ${r2(d * 1.1)}V${r2(bar)}"/>`;
        // NPN: the emitter's arrow points out; PNP: in, toward the base
        g += `<path d="M${r2(-h * 0.6)} 0L${r2(-h * 0.25)} ${r2(bar)}"/>` + (p.type === "pnp" ? `<path d="M${r2(h * 0.6)} 0L${r2(h * 0.25)} ${r2(bar)}"/>` + arrow(h * 0.6, 0, h * 0.36, bar * 0.68) : arrow(h * 0.25, bar, h * 0.6, 0));
        if (broken) g += `<path d="M${r2(-h * 0.7)} ${r2(-h * 0.7)}L${r2(h * 0.7)} ${r2(h * 0.7)}M${r2(-h * 0.7)} ${r2(h * 0.7)}L${r2(h * 0.7)} ${r2(-h * 0.7)}" stroke="#c92a2a"/>`;
        return g;
      }
      case "ccap": case "ecap": {
        // two plates; the electrolytic's − plate is curved, and its + side marked
        const g = h * 0.22, k = h * 0.75;
        const minus = p.type === "ecap" ? `<path d="M${r2(g + 0.25)} ${r2(-k)}Q${r2(g)} 0 ${r2(g + 0.25)} ${r2(k)}"/>` : `<path d="M${r2(g)} ${r2(-k)}V${r2(k)}"/>`;
        return leads(len, g) + `<path d="M${r2(-g)} ${r2(-k)}V${r2(k)}"/>` + minus + (p.type === "ecap" ? `<g transform="translate(${r2(-g - 0.4)} ${r2(-k)})">${letter("+", deg, h * 0.6)}</g>` : "");
      }
      case "coil": {
        const n = 4, w = h * 0.8, r = w / n;
        let d = `M${r2(-w)} 0`;
        for (let k = 0; k < n; k++) d += `A${r2(r)} ${r2(r)} 0 0 1 ${r2(-w + (2 * k + 2) * r)} 0`;
        return leads(len, w) + `<path d="${d}"/>`;
      }
      case "zener": {
        // a diode whose bar has the two little bent ends
        const k = h * 0.55;
        return leads(len, k) + `<path d="M${r2(-k)} ${r2(-k)}V${r2(k)}L${r2(k)} 0Z" fill="currentColor"/><path d="M${r2(k + 0.18)} ${r2(-k - 0.12)}L${r2(k)} ${r2(-k)}V${r2(k)}L${r2(k - 0.18)} ${r2(k + 0.12)}"/>`;
      }
      case "piezo": {
        // the crystal between its two plates
        const w = h * 0.25;
        return leads(len, h * 0.5) + `<path d="M${r2(-h * 0.5)} ${r2(-h * 0.55)}V${r2(h * 0.55)}M${r2(h * 0.5)} ${r2(-h * 0.55)}V${r2(h * 0.55)}"/><rect x="${r2(-w)}" y="${r2(-h * 0.4)}" width="${r2(2 * w)}" height="${r2(h * 0.8)}" fill="${PAPER}"/>`;
      }
      case "solenoid": {
        // a coil (a row of loops) with the plunger's bar along it
        const n = 4, w = h * 0.8, r = w / n;
        let d = `M${r2(-w)} 0`;
        for (let k = 0; k < n; k++) d += `A${r2(r)} ${r2(r)} 0 0 1 ${r2(-w + (2 * k + 2) * r)} 0`;
        return leads(len, w) + `<path d="${d}"/><path d="M${r2(-w)} ${r2(r + 0.18)}H${r2(w * 1.2)}" stroke-width="0.14"/>`;
      }
      case "bicolor": {
        // two LEDs side by side, facing opposite ways
        const w = h * 0.4, o = h * 0.42;
        const one = (dir, y) => `<path d="M${r2(-w * dir)} ${r2(y - w)}L${r2(w * dir)} ${r2(y)}L${r2(-w * dir)} ${r2(y + w)}Z" fill="${PAPER}"/><path d="M${r2(w * dir)} ${r2(y - w)}V${r2(y + w)}"/>`;
        return leads(len, h * 0.6) + `<path d="M${r2(-h * 0.6)} 0V${r2(-o)}H${r2(h * 0.6)}V0M${r2(-h * 0.6)} 0V${r2(o)}H${r2(h * 0.6)}V0"/>` + one(1, -o) + one(-1, o)
          + arrow(h * 0.1, -o - h * 0.55, h * 0.55, -o - h * 1.0);
      }
      case "solar": {
        // a cell (long plate +, short −) in a circle, with the light coming in
        return leads(len, h * 0.7) + `<circle r="${r2(h * 0.7)}" fill="${PAPER}"/><path d="M${r2(-h * 0.12)} ${r2(-h * 0.42)}V${r2(h * 0.42)}"/><path d="M${r2(h * 0.12)} ${r2(-h * 0.22)}V${r2(h * 0.22)}" stroke-width="0.18"/>`
          + arrow(-h * 1.2, -h * 1.3, -h * 0.5, -h * 0.65) + arrow(-h * 0.55, -h * 1.5, h * 0.12, -h * 0.85);
      }
      case "ntc": case "ptc": {
        // a resistor with the slanted line and its hockey-stick foot: the value moves with temperature
        const w = h * 0.55;
        return leads(len, w) + `<rect x="${r2(-w)}" y="${r2(-h * 0.2)}" width="${r2(2 * w)}" height="${r2(h * 0.4)}" fill="${PAPER}"/>`
          + `<path d="M${r2(-w * 1.25)} ${r2(h * 0.5)}H${r2(-w * 0.8)}L${r2(w * 1.05)} ${r2(-h * 0.5)}"/>`;
      }
      case "rain": {
        // two combs facing each other, fingers laced, not touching
        const w = h * 0.5, f = [-0.3, 0, 0.3].map((k) => k * h);
        return leads(len, w) + `<path d="M${r2(-w)} ${r2(-h * 0.45)}V${r2(h * 0.45)}M${r2(w)} ${r2(-h * 0.45)}V${r2(h * 0.45)}"/>`
          + f.map((y, i) => (i % 2 ? `<path d="M${r2(w)} ${r2(y)}H${r2(-w * 0.55)}"/>` : `<path d="M${r2(-w)} ${r2(y)}H${r2(w * 0.55)}"/>`)).join("")
          + (p.wet ? `<path d="M0 ${r2(-h * 0.95)}q-0.18 0.3 0 0.36q0.18 -0.06 0 -0.36Z" fill="currentColor"/>` : "");
      }
      case "spdt": case "slide": {
        // the common leg comes in from the side to a pivot; its blade rests on A or on B
        const d = wipe ? wipe.side : -1, piv = [0, d * 0.45 * h];
        const to = p.on ? h : -h;
        return leads(len, h) + `<path d="M0 ${r2(d * 1.1)}V${r2(piv[1])}L${r2(to * 0.92)} ${r2(-d * 0.12)}"/>`
          + `<circle cx="${r2(-h)}" r="0.13" fill="${PAPER}"/><circle cx="${r2(h)}" r="0.13" fill="${PAPER}"/><circle cy="${r2(piv[1])}" r="0.13" fill="${PAPER}"/>`;
      }
      case "breaker": {
        // a switch that opens itself: a blade with a little hump (the thermal trip)
        const tip = broken ? `${r2(h * 0.75)} ${r2(-h * 0.7)}` : `${r2(h)} 0`;
        return leads(len, h) + `<path d="M${r2(-h)} 0L${tip}"/><path d="M${r2(-h * 0.2)} ${r2(broken ? -h * 0.6 : -h * 0.25)}q0.2 -0.5 0.4 0"/>`
          + `<circle cx="${r2(-h)}" r="0.13" fill="${PAPER}"/><circle cx="${r2(h)}" r="0.13" fill="${PAPER}"/>`;
      }
      case "fuse": {
        const g = leads(len, h) + `<rect x="${r2(-h)}" y="${r2(-s * 0.15)}" width="${r2(s)}" height="${r2(s * 0.3)}" fill="${PAPER}"/>`;
        return g + (broken ? `<path d="M${r2(-h)} 0H${r2(-h * 0.25)}M${r2(h * 0.25)} 0H${r2(h)}"/>` : `<path d="M${r2(-h)} 0H${r2(h)}"/>`);
      }
      default: return leads(len, h) + `<rect x="${r2(-h)}" y="${r2(-h * 0.4)}" width="${r2(s)}" height="${r2(h * 0.8)}" fill="${PAPER}"/>`;
    }
  };
}

/* A circuit diagram laid out by hand, the way a textbook draws it: square corners, the
   battery up the left, the parts on straight runs. Used for the projects, where the
   diagram is what is built FROM, not a picture of the bench.
   items: { type, a: [x, y], b: [x, y], side, ...the part's own values }; a wire may instead
   carry path: [[x, y], ...]. A three-legged part's middle leg (a transistor's base, a
   changeover switch's common) comes off 1.1 to its side: side 1 is to the left of a → b. */
export function drawSchematic(svg, items) {
  const wires = [], body = [], text = [], spots = new Map();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x, y, m = 0) => { x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); y0 = Math.min(y0, y - m); y1 = Math.max(y1, y + m); };
  const meet = ([x, y]) => { const k = `${r2(x)},${r2(y)}`; spots.set(k, (spots.get(k) || 0) + 1); };
  for (const it of items) {
    if (it.path) {
      wires.push(`<polyline points="${it.path.map(([x, y]) => `${r2(x)},${r2(y)}`).join(" ")}" fill="none" stroke="currentColor" stroke-width="0.09" stroke-linejoin="round" stroke-linecap="round"/>`);
      it.path.forEach(([x, y]) => grow(x, y, 0.4));
      meet(it.path[0]);
      meet(it.path[it.path.length - 1]);
      for (const p of it.path.slice(1, -1)) if (it.tee?.some((q) => q[0] === p[0] && q[1] === p[1])) meet(p);
      continue;
    }
    if (it.box) {
      // the Arduino, or a servo: a box with its pins named where their wires come in
      const [x, y, w, h] = it.box, uno = it.type === "uno";
      body.push(`<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${PAPER}" stroke="currentColor" stroke-width="0.12"/>`);
      text.push(uno ? label(x + 0.35, y + h - 0.5, "ARDUINO", "start") : label(x + w - 0.25, y + h / 2 + 0.25, "servo", "end"));
      for (const [name, at] of it.pins) text.push(uno ? label(x + w - 0.3, at + 0.25, name, "end") : label(x + 0.25, at + 0.25, name, "start"));
      grow(x, y, 0.2);
      grow(x + w, y + h, 0.2);
      continue;
    }
    const A = it.a, Z = it.b, len = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
    const mid = [(A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2];
    meet(A);
    meet(Z);
    if (it.type === "battery") {
      body.push(group(A, Z, cell(len)));
      const up = Math.abs(Z[0] - A[0]) < Math.abs(Z[1] - A[1]);
      text.push(up ? label(mid[0] - 1, mid[1] + 0.2, it.name || "9 V", "end") : label(mid[0], mid[1] - 1.05, it.name || "9 V"));
      text.push(label(A[0] + (up ? -0.55 : 0.15), A[1] + (up ? 0.35 : -0.55), "+", up ? "end" : "start"));
      grow(mid[0], mid[1], 1.6);
      continue;
    }
    const s = Math.min(SIZE[it.type] || 1.4, Math.max(len - 0.25, 0.8));
    const side = it.side ?? -1;
    if (["npn", "pnp", "nmos", "spdt", "slide", "pot"].includes(it.type)) {
      const n = [-(Z[1] - A[1]) / len, (Z[0] - A[0]) / len];
      meet([mid[0] + n[0] * side * 1.1, mid[1] + n[1] * side * 1.1]);
    }
    body.push(group(A, Z, symbol(it, len, s, {}, false, { side })));
    const across = Math.abs(Z[0] - A[0]) >= Math.abs(Z[1] - A[1]);
    const note = it.note ?? (it.type === "resistor" ? ohms(it.ohms) : it.type === "pot" || it.type === "knob" ? "10 kΩ" : { ntc: "NTC", rain: "rain", npn: "NPN", ldr: "LDR", buzzer: "buzzer", motor: "", lamp: "", led: `${it.colour || "red"} LED` }[it.type] || "");
    const off = ["resistor", "knob", "pot"].includes(it.type) ? s * 0.18 : s / 2;
    if (note) text.push(across ? label(mid[0], mid[1] - off - 0.3, note) : label(mid[0] + (it.npnRight ? -off - 0.35 : off + 0.35), mid[1] + 0.2, note, it.npnRight ? "end" : "start"));
    grow(mid[0], mid[1], s / 2 + 0.8);
    if (note && !across) grow(mid[0] + off + 0.35 + note.length * 0.55, mid[1]);
  }
  const dots = [...spots].filter(([, k]) => k >= 3).map(([k]) => { const [x, y] = k.split(","); return `<circle cx="${x}" cy="${y}" r="0.17" fill="currentColor"/>`; });
  const pad = 0.8;
  svg.setAttribute("viewBox", `${r2(x0 - pad)} ${r2(y0 - pad)} ${r2(x1 - x0 + 2 * pad)} ${r2(y1 - y0 + 2 * pad)}`);
  svg.innerHTML = [...wires, ...body, ...dots, ...text].join("");
}
