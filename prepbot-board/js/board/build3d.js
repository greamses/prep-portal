/* ============================================================================
   PrepBoard — a 3D model put together from clues
   ----------------------------------------------------------------------------
   For what the library of 3D models does not have (a water molecule, a bridge,
   a DNA ladder), PrepBot says what it is made of: a ball here, a rod from here
   to there, six of these in a ring. This file turns the clues into the same
   document a model of the 3D graph is (cartesian-art/js/space), so it is drawn,
   lit, turned and labelled by the same viewer, and every part is a formula.

   Clues come from a language model: every number is clamped, every word is
   looked up, and only a "sheet" may bring a formula of its own.

   Pure: no DOM — node-testable (scripts/check-whiteboard.mjs).
   ========================================================================== */

export const FORMS = ["ball", "rod", "cylinder", "cone", "box", "ring", "disc", "cup", "tube", "spiral", "sheet", "pyramid", "wedge"];
const COLOURS = {
  red: "#d94a3d", blue: "#3b82c4", green: "#4c9a4e", yellow: "#f2c230", orange: "#ec8a2c", purple: "#8457b8", pink: "#e884a8", brown: "#8a5a38",
  white: "#f4f1ea", grey: "#9aa3ab", gray: "#9aa3ab", black: "#33363b", gold: "#e0a528", silver: "#c3cad1", copper: "#c2703d", skin: "#e0ac86", cream: "#f3e2bd",
  teal: "#2f9c95", cyan: "#58bfd6", water: "#6db8dd", glass: "#cfe6ee", wood: "#a8713f", leaf: "#5b9f3f", sky: "#9ccbe8", stone: "#a39e93", steel: "#9fabb6", lava: "#f0602a",
};
const PAINTS = ["#d94a3d", "#3b82c4", "#4c9a4e", "#f2c230", "#8457b8", "#ec8a2c", "#2f9c95", "#e884a8"];
export const MOST = 26; // clues to one model

const n = (x) => String(+Number(x).toFixed(3));
const num = (v, d, lo = -20, hi = 20) => { const x = typeof v === "string" && v.trim() ? Number(v) : v; return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const three = (v, d = [0, 0, 0]) => (Array.isArray(v) && v.length === 3 ? v.map((c, k) => num(c, d[k])) : d);
const word = (v, max = 30) => (typeof v === "string" ? v.replace(/[<>$\\]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);

/** One clue, made safe, or null. */
export function cleanPart(p, i = 0) {
  if (!p || typeof p !== "object") return null;
  const ALIAS = { sphere: "ball", egg: "ball", ellipsoid: "ball", stick: "rod", bar: "rod", line: "rod", bond: "rod", cube: "box", block: "box", cuboid: "box", torus: "ring", donut: "ring", plate: "disc", circle: "disc", bowl: "cup", beaker: "cup", glass: "cup", pipe: "tube", curve: "tube", wire: "tube", helix: "spiral", spring: "spiral", coil: "spiral", surface: "sheet", wave: "sheet", ramp: "wedge" };
  const said = word(p.form || p.shape || p.kind).toLowerCase(), form = FORMS.includes(said) ? said : ALIAS[said];
  if (!form) return null;
  const colour = word(p.color || p.colour).toLowerCase();
  const out = { form, name: word(p.name), color: hex(colour) || COLOURS[colour] || COLOURS[colour.split(" ").pop()] || PAINTS[i % PAINTS.length], at: three(p.at), turn: Array.isArray(p.turn) && p.turn.length === 3 ? p.turn.map((c) => num(c, 0, -360, 360)) : [0, 0, 0] };
  /* a size is one number across, or [wide, deep, high] */
  const one = num(p.size, null, 0.03, 20);
  out.size = Array.isArray(p.size) && p.size.length === 3 ? p.size.map((c) => num(c, 1, 0.03, 20)) : one ? [one, one, one] : [1, 1, 1];
  if (p.height !== undefined) out.size[2] = num(p.height, out.size[2], 0.03, 20);
  out.thick = num(p.thick ?? p.thickness, null, 0.01, 4);
  if (form === "rod" || form === "tube") {
    const pts = (Array.isArray(p.points) ? p.points : [p.from, p.to]).slice(0, 4).filter((q) => Array.isArray(q) && q.length === 3).map((q) => three(q));
    if (pts.length < 2 || pts.every((q) => Math.hypot(...q.map((c, k) => c - pts[0][k])) < 0.02)) return null;
    out.points = pts;
  }
  if (form === "spiral") out.turns = num(p.turns, 3, 0.25, 14);
  if (form === "sheet") {
    const z = String(p.z || p.expr || "").replace(/^\s*z\s*=\s*/, "").trim();
    if (!z || z.length > 120 || !/^[\w\s+\-*/^().,]+$/.test(z)) return null;
    out.z = z;
    out.reach = num(p.reach, 3, 0.5, 10);
  }
  out.count = Math.round(num(p.count, 1, 1, 60));
  if (out.count > 1) {
    out.ring = num(p.ring, 0, 0, 12);
    out.step = Array.isArray(p.step) ? three(p.step) : null;
    out.twist = num(p.twist, 0, -180, 180); // each copy turned this much further
    if (!out.ring && !out.step) out.step = [out.size[0] * 1.3, 0, 0];
  }
  if (p.orbit && typeof p.orbit === "object") out.orbit = { radius: num(p.orbit.radius, 2, 0.1, 12), speed: num(p.orbit.speed, 1, -6, 6), tilt: num(p.orbit.tilt, 0, -90, 90) };
  if (p.clear || p.alpha || colour === "glass") // (what was cleaned is cleaned again on the board)
    out.alpha = 0.35;
  if (p.metal || ["gold", "silver", "copper", "steel"].includes(colour)) out.metal = true;
  if (p.glow || colour === "lava") out.glow = true;
  return out;
}
export const cleanParts = (list) => (Array.isArray(list) ? list : []).slice(0, MOST).map(cleanPart).filter(Boolean);

/* the closed outline of a thing with a flat lid: out along the bottom, up, and in along the top.
   A crease takes a sliver of its own (2%), or the light of the wall would run across the lid. */
const RIM = "R(min(v,1-v))", UP = "U(v)", FLAT = [80, 40]; // rows of the lattice lie on the creases
const FUNCTIONS = [
  "H(a,c) = sqrt(a^2+c^2)+.0001",
  "N(a,b,c) = sqrt(a^2+b^2+c^2)+.0001",
  "E(a,b,c,u) = (a b sin(u)/N(a,b,c)-c cos(u))/H(a,c)",
  "F(a,b,c,u) = (b c sin(u)/N(a,b,c)+a cos(u))/H(a,c)",
  "G(a,b,c,u) = -H(a,c)sin(u)/N(a,b,c)",
  "R(v) = min(1,min(4.9v,.9+.4v))",
  "U(v) = max(0,min(1,min(.98+.4(v-.7),max(.4(v-.25),.02+2.4(v-.3)))))",
  "Q(u) = 1/max(abs(cos(u)),abs(sin(u)))", // the edge of a square, seen from its middle
];

/** A smooth curve through 2 to 4 points, as the four points of a cubic. */
function cubic(p) {
  const mix = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k);
  if (p.length === 2) return [p[0], mix(p[0], p[1], 1 / 3), mix(p[0], p[1], 2 / 3), p[1]];
  if (p.length === 3) { const m = p[1].map((c, i) => 2 * c - (p[0][i] + p[2][i]) / 2); return [p[0], mix(p[0], m, 2 / 3), mix(p[2], m, 2 / 3), p[2]]; }
  // through all four, met at a third and at two thirds of the way
  const [a, b, c, d] = p;
  return [a, a.map((_, i) => (-5 * a[i] + 18 * b[i] - 9 * c[i] + 2 * d[i]) / 6), a.map((_, i) => (2 * a[i] - 9 * b[i] + 18 * c[i] - 5 * d[i]) / 6), d];
}

/** One clue → { eq, range, reach: the corners it stays within, before it is put in its place }. */
function shape(p) {
  const [w, d, h] = p.size, a = n(w / 2), b = n(d / 2), c = n(h / 2);
  const box = (x, y, lo, hi) => [[-x, -y, lo], [x, y, hi]];
  switch (p.form) {
    case "ball": return { eq: `(${a}cos(u)sin(pi v), ${b}sin(u)sin(pi v), -${c}cos(pi v))`, reach: box(w / 2, d / 2, -h / 2, h / 2) };
    case "cylinder": return { fine: FLAT, eq: `(${a}cos(u)${RIM}, ${b}sin(u)${RIM}, ${n(h)}${UP}-${c})`, reach: box(w / 2, d / 2, -h / 2, h / 2) };
    case "disc": { const t = p.thick || Math.max(0.05, Math.min(w, d) * 0.05); return { fine: FLAT, eq: `(${a}cos(u)${RIM}, ${b}sin(u)${RIM}, ${n(t)}${UP}-${n(t / 2)})`, reach: box(w / 2, d / 2, -t / 2, t / 2) }; }
    case "cone": return { eq: `(${a}cos(u)min(12v,(12-12v)/11), ${b}sin(u)min(12v,(12-12v)/11), ${n(h)}max(0,(12v-1)/11)-${c})`, reach: box(w / 2, d / 2, -h / 2, h / 2) };
    case "box": return { fine: FLAT, eq: `(${a}Q(u)cos(u)${RIM}, ${b}Q(u)sin(u)${RIM}, ${n(h)}${UP}-${c})`, range: ["pi/4", "9pi/4", "0", "1"], reach: box(w / 2, d / 2, -h / 2, h / 2) };
    case "pyramid": return { eq: `(${a}Q(u)cos(u)min(12v,(12-12v)/11), ${b}Q(u)sin(u)min(12v,(12-12v)/11), ${n(h)}max(0,(12v-1)/11)-${c})`, range: ["pi/4", "9pi/4", "0", "1"], reach: box(w / 2, d / 2, -h / 2, h / 2) };
    case "wedge": return { fine: FLAT, eq: `(${a}Q(u)cos(u)${RIM}, ${b}Q(u)sin(u)${RIM}, ${n(h / 2)}${UP}(1+Q(u)cos(u)${RIM})-${c})`, range: ["pi/4", "9pi/4", "0", "1"], reach: box(w / 2, d / 2, -h / 2, h / 2) };
    case "cup": return { eq: `(${a}cos(u)min(1,7v), ${b}sin(u)min(1,7v), ${n(h)}max(0,(7v-1)/6)-${c})`, reach: box(w / 2, d / 2, -h / 2, h / 2) };
    case "ring": { const r = p.thick ? p.thick / 2 : w * 0.06; return { eq: `((${n(w / 2 - r)}+${n(r)}cos(2pi v))cos(u), (${n(d / 2 - r)}+${n(r)}cos(2pi v))sin(u), ${n(r)}sin(2pi v))`, reach: box(w / 2, d / 2, -r, r) }; }
    case "spiral": { const r = p.thick ? p.thick / 2 : 0.07; return { eq: `((${a}+${n(r)}cos(u))cos(${n(2 * p.turns)}pi v), (${b}+${n(r)}cos(u))sin(${n(2 * p.turns)}pi v), ${n(h)}v-${c}+${n(r)}sin(u))`, fine: [16, Math.min(420, Math.round(24 + 44 * p.turns))], reach: box(w / 2 + r, d / 2 + r, -h / 2 - r, h / 2 + r) }; }
    case "sheet": return { eq: `z = ${p.z}`, range: [n(-p.reach), n(p.reach), n(-p.reach), n(p.reach)], reach: box(p.reach, p.reach, -1, 1.5) };
    default: { // a rod or a tube: a pipe along a curve, its ends drawn in
      const r = p.thick ? p.thick / 2 : 0.08, still = (i) => p.points.every((s) => Math.abs(s[i] - p.points[0][i]) < 0.02);
      // one that runs exactly from front to back has no "across" to measure from (H is nothing): lean it a hair
      const q = cubic(still(0) && still(2) ? p.points.map((s, k) => [s[0] + 0.02 * k, s[1], s[2]]) : p.points);
      const poly = (k) => `(${n(k[0])}+v*(${n(k[1])}+v*(${n(k[2])}+v*(${n(k[3] || 0)}))))`;
      const ks = [0, 1, 2].map((i) => [q[0][i], 3 * (q[1][i] - q[0][i]), 3 * (q[0][i] - 2 * q[1][i] + q[2][i]), q[3][i] - q[0][i] + 3 * (q[1][i] - q[2][i])]);
      const way = ks.map((k) => poly([k[1], 2 * k[2], 3 * k[3]])).join(","), wide = `${n(r)}min(1,min(40v,40-40v))`;
      return { eq: `(${poly(ks[0])}+${wide}E(${way},u), ${poly(ks[1])}+${wide}G(${way},u), ${poly(ks[2])}+${wide}F(${way},u))`, reach: [0, 1].map((k) => [0, 1, 2].map((i) => (k ? Math.max : Math.min)(...p.points.map((s) => s[i])) + (k ? r : -r))) };
    }
  }
}

/* Going round something needs the time, and only a formula knows it (a place does not). */
function orbiting(eq, { radius, speed, tilt }) {
  const xyz = []; let deep = 0, from = 1;
  for (let i = 1; i < eq.length - 1; i++) { if (eq[i] === "(") deep++; else if (eq[i] === ")") deep--; else if (eq[i] === "," && !deep) { xyz.push(eq.slice(from, i)); from = i + 1; } }
  xyz.push(eq.slice(from, -1));
  if (xyz.length !== 3) return eq;
  const lean = (tilt * Math.PI) / 180, s = `${n(speed)}t`;
  return `(${xyz[0]}+${n(radius)}cos(${s}), ${xyz[1]}+${n(radius * Math.cos(lean))}sin(${s}), ${xyz[2]}+${n(radius * Math.sin(lean))}sin(${s}))`;
}

/** Clues (cleaned) → a model for the 3D viewer. */
export function buildModel(parts) {
  const nodes = [], labels = [], spots = [], low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  parts.forEach((p, k) => {
    const s = shape(p), id = "p" + k, own = p.form === "rod" || p.form === "tube";
    const reach = s.reach.map((q) => q.map((c, i) => c + p.at[i]));
    const bent = p.turn.some(Boolean), half = Math.hypot(...s.reach[1]);
    const ring = p.count > 1 && p.ring, far = p.count > 1 && !ring ? p.step.map((c) => c * (p.count - 1)) : [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const more = (ring && i < 2 ? ring : 0) + (p.orbit ? p.orbit.radius * (i < 2 ? 1 : Math.abs(Math.sin((p.orbit.tilt * Math.PI) / 180))) : 0);
      low[i] = Math.min(low[i], (bent ? p.at[i] - half : reach[0][i]) + Math.min(0, far[i]) - more);
      high[i] = Math.max(high[i], (bent ? p.at[i] + half : reach[1][i]) + Math.max(0, far[i]) + more);
    }
    const move = p.at.map((c, i) => {
      if (ring && i < 2) return `${n(c)}+${n(ring)}${i ? "sin" : "cos"}(2pi i/${p.count})`;
      return p.count > 1 && !ring && p.step[i] ? `${n(c)}+${n(p.step[i])}i` : n(c);
    });
    const turn = p.turn.map((c, i) => (i === 2 && (ring || p.twist) ? `${n(c)}+${n(ring ? 360 / p.count : p.twist)}i` : n(c)));
    nodes.push({
      id, name: p.name || p.form[0].toUpperCase() + p.form.slice(1), stage: 0, eq: p.orbit ? orbiting(s.eq, p.orbit) : s.eq, range: s.range || ["0", "2pi", "0", "1"], color: p.color,
      move: move.join(", "), turn: turn.join(", "), bump: 0.02, rough: p.metal ? 0.22 : 0.45, ...(p.metal && { metal: 0.8 }), ...(p.alpha && { alpha: p.alpha }), ...(p.glow && { glow: 0.7 }), ...(p.count > 1 && { repeat: p.count }), ...(s.fine && (s.fine !== FLAT || p.count < 7) && { fine: s.fine }),
    });
    if (!p.name || labels.some((l) => l.text === p.name)) return;
    // the name is tied to the top of the first of them; what goes round is named where it goes
    const top = own ? p.points[p.points.length > 2 ? 1 : 0].map((c, i) => (p.points.length > 2 ? c : (c + p.points[1][i]) / 2)) : { spiral: [s.reach[1][0], 0, s.reach[1][2]], ring: [0, s.reach[0][1], 0], cup: [0, s.reach[0][1], s.reach[1][2]], sheet: [0, 0, 0] }[p.form] || [0, 0, s.reach[1][2]];
    spots.push(p.at.map((c, i) => c + (p.orbit ? [p.orbit.radius, 0, 0] : top)[i] + (ring && !i ? ring : 0)));
    labels.push({ id: "l" + k, text: p.name, at: (p.orbit ? [p.orbit.radius, 0, 0] : top).map(n).join(", "), parent: id, dx: k % 2 ? 62 : -62, dy: -36, size: "s", color: "#2d70b3", still: true });
  });
  const middle = low.map((c, i) => (c + high[i]) / 2), wide = 1.12 * Math.max(high[0] - low[0], high[1] - low[1]), tall = high[2] - low[2];
  /* a wide flat thing (planets, an atom) is seen from higher up, and its names stand outside it */
  const across = high[0] - low[0], deep = high[1] - low[1], flat = Math.min(across, deep) > 0.45 * Math.max(across, deep) && tall < 0.5 * Math.max(across, deep);
  if (flat) labels.forEach((l, k) => {
    const [x, y] = spots[k].map((c, i) => c - middle[i]);
    if (Math.abs(x) > 0.08 * across) l.dx = x < 0 ? -56 : 56;
    l.dy = y < -0.05 * deep ? 38 : -38;
  });
  /* the reader turns it about its own middle */
  for (const node of nodes) { node.parent = "all"; }
  nodes.unshift({ id: "all", name: "Model", stage: 0, move: `${n(-middle[0])}, ${n(-middle[1])}, ${n(-middle[2])}` });
  const doc = { view: { size: Math.max(0.6, 1.2 * Math.max(wide * 0.9, tall, wide * (flat ? 0.72 : 0.42) + tall * 0.75)) * (flat ? 1.12 : 1), z: 0, yaw: flat ? 10 : 24, pitch: flat ? 44 : 18, zoom: 1, detail: "3" }, vars: {}, functions: FUNCTIONS.join("\n"), steps: [["", ""]], step: 0, nodes, labels };
  return doc;
}
