/* ============================================================================
   PrepBoard — laboratory glass, out of equations
   ----------------------------------------------------------------------------
   A piece of glassware is a curve turned round an axis. So each piece here is
   ONE formula: its radius at every height z, in centimetres, at its real size
   (only the burette is drawn shorter than life). The glass, the liquid in it,
   the solid on its floor, the bubbles and the marks on its side all follow
   from that formula, so a liquid can never leave its glass.

   The document is the same as any model of the 3D graph (cartesian-art/js/space)
   and is shown by the same viewer. What happens is moved by sliders (how high
   the liquid stands, how high the solid lies) and by colours, never by new
   formulas, so nothing is built again while it happens. What happens is not
   decided here: lab.js asks the Chemistry Bench.

   Pure: no DOM — node-testable (scripts/check-whiteboard.mjs).
   ========================================================================== */

const n = (x) => String(+Number(x).toFixed(3));
/* a floor with a round corner c wide, then the wall */
const flat = (r, c) => `${n(r - c)}+sqrt(max(0,${n(c * c)}-(${n(c)}-min(${n(c)},z))^2))`;

/* r: the radius at height z. h: how tall. w: half its greatest width. deep: the highest a liquid is put.
   marks: [the first, the next one so much higher, how many]. foot: half the width of a foot. open: no floor. */
export const GLASS = {
  "test tube": { r: "sqrt(max(0,.9025-(.95-min(.95,z))^2))", h: 12.5, w: 0.95, deep: 8, round: true },
  "boiling tube": { r: "sqrt(max(0,1.69-(1.3-min(1.3,z))^2))", h: 15, w: 1.3, deep: 9, round: true },
  beaker: { r: flat(3.5, 0.6), h: 9.5, w: 3.5, deep: 6.6, marks: [1.6, 1.3, 5] },
  "conical flask": { r: `min(${flat(4.2, 0.7)},max(1.45,4.55-.33z))`, h: 14.5, w: 4.2, deep: 6, marks: [2, 1.2, 4], also: "flask, erlenmeyer flask, erlenmeyer" },
  "round-bottom flask": { r: "max(1.3min(1,z/.3),sqrt(max(0,17.64-(4.2-min(8,z))^2)))", h: 15, w: 4.2, deep: 5.5, round: true, also: "round bottom flask, round bottomed flask, boiling flask" },
  "volumetric flask": { r: "min(3.4+sqrt(max(0,.36-(.6-min(.6,z))^2)),max(.75,sqrt(max(0,18-(3-min(7.2,z))^2))))", h: 17, w: 4, deep: 6, also: "standard flask" },
  "measuring cylinder": { r: flat(1.4, 0.3), h: 20, w: 1.4, deep: 15, marks: [2, 1.4, 11], foot: 3, also: "graduated cylinder, cylinder" },
  "gas jar": { r: flat(2.6, 0.3), h: 18, w: 2.6, deep: 5, foot: 3.4 },
  "evaporating dish": { r: "1.1+3.1min(1,z/3.2)^.6", h: 3.2, w: 4.2, deep: 2, china: true, also: "evaporating basin, dish" },
  crucible: { r: "1.2+1.1min(1,z/4)^.7", h: 4, w: 2.3, deep: 2.4, china: true },
  "watch glass": { r: ".3+3.7min(1,z/1.1)^.5", h: 1.1, w: 4, deep: 0.7 },
  funnel: { r: "max(.4,.4+.9(z-6))", h: 10.4, w: 4.4, deep: 0.1, open: true, also: "filter funnel" },
  pipette: { r: "max(.35min(1,.35+z),1.2sqrt(max(0,1-((z-13)/3.6)^2)))", h: 30, w: 1.2, deep: 21, open: true, also: "volumetric pipette" },
  burette: { r: "min(.7,.16+.6max(0,z-2.6))", h: 23, w: 0.7, deep: 21.6, marks: [4.6, 0.66, 26], open: true, stand: true },
};
/** The piece a word means, or null. */
export function glassNamed(word) {
  const w = String(word || "").toLowerCase().replace(/[^a-z -]/g, " ").replace(/\s+/g, " ").trim();
  if (!w) return null;
  const all = Object.entries(GLASS).flatMap(([k, g]) => [k, ...(g.also || "").split(", ")].filter(Boolean).map((a) => [a.replace(/-/g, " "), k]));
  const plain = w.replace(/-/g, " ").replace(/s$/, "");
  return (all.find(([a]) => a === plain) || all.sort((a, b) => b[0].length - a[0].length).find(([a]) => ` ${plain} `.includes(` ${a} `)))?.[1] || null;
}

const FUNCTIONS = [
  "S(q) = sin(12.9898q+4.1)*4375.85-floor(sin(12.9898q+4.1)*4375.85)", // a scatter that looks random and never changes
  "W(q) = q-floor(q)",
];
export const CM = 0.25; // a centimetre in the viewer, which is made for things a few units tall
export const EMPTY = 0.01;
const KEYS = "abcdhklm"; // two sliders to a piece; q and w are the dropper's
export const MOST_GLASS = 4;
const PALE = "#8fb0bd"; // the glass itself: a grey blue, dark enough to be seen on cream paper
const DIP = 1.6, DROPPER = 6.4 - DIP; // the dropper's tip is inside the mouth; how far above the rim the rest of it reaches

const turned = (r, z) => `((${r})cos(u), (${r})sin(u), ${z})`;
const clearly = (alpha, more) => ({ stuff: "jelly", alpha, rough: 0.05, bump: 0, ...more });

function pieceOf(name, { id, x, z = 0, k }) {
  const g = GLASS[name], parent = id, fine = [72, 90];
  const at = (h) => g.r.replace(/([\d.)]?)\bz\b|(\d)z(?![a-z])/g, (_, a, b) => { const lead = a || b || ""; return `${lead}${lead ? "*" : ""}(${h})`; });
  const wall = `${n(g.h)}v^${g.round ? 1.7 : g.open ? 1.15 : 1.35}`;
  const inside = (l, top = "") => turned(`.94(${at(`${l}*min(1,v/.86)`)})*min(1,(1.0001-v)/.12)`, `.07+${l}*min(1,v/.86)${top}`);
  const flows = (speed, l) => `(${l}*W(${speed}t*(.7+.6S(3i))+S(i)))`; // each one at a height of its own, coming round again
  const loose = (size, h, k = 1) => `(.8${k}(${at(h)})sqrt(S(7i))cos(40i)+${size}cos(u)sin(pi v), .8(${at(h)})sqrt(S(7i))sin(40i)+${size}sin(u)sin(pi v), .12+${h}-${size}cos(pi v))`.replace("8" + k + "(", "8(");
  const nodes = [
    { id, name, parent: "bench", move: `${n(x)}, 0, ${n(z)}` },
    { id: id + "s", name: "Solid", parent, eq: inside(k[1], "+.05sin(5u+3)sin(9v)*min(1,3v)"), color: "#eeeeee", fine, rough: 0.9, bump: 0.35, hidden: true },
    { id: id + "c", name: "Pieces of solid", parent, repeat: 7, eq: `((1+.16sin(3u+4v+i))cos(u)sin(pi v), (1+.16sin(2u+5v+2i))sin(u)sin(pi v), -(1+.1sin(3u+i))cos(pi v))`, move: `${n(0.5 * (g.round ? 0.7 : g.w))}sqrt(S(i))cos(2.4i), ${n(0.5 * (g.round ? 0.7 : g.w))}sqrt(S(i))sin(2.4i), .42+.3floor(i/3)`, turn: "50i,30i,70i", scale: ".32,.26,.24", color: "#c8ccd2", fine: [24, 16], rough: 0.4, bump: 0.3, hidden: true },
    { id: id + "f", name: "Cloud", parent, repeat: 90, eq: loose("(.05+.05S(5i))", `(${k[0]}*S(11i))`), move: "0,0,0", color: "#eeeeee", fine: [8, 6], rough: 0.9, bump: 0, glow: 0.3, hidden: true },
    { id: id + "b", name: "Bubbles", parent, repeat: 34, eq: loose(`(${n(0.03 + 0.03 * g.w ** 0.5)}+${n(0.06 + 0.05 * g.w ** 0.5)}S(5i))`, flows(0.55, k[0])), color: "#8dbccd", fine: [14, 10], ...clearly(0.6, { glow: 0.25 }), hidden: true },
    { id: id + "l", name: "Liquid", parent, eq: inside(k[0]), color: "#cfe6f0", fine, ...clearly(0.4, { glow: 0.22, rough: 0.1 }), hidden: true },
    { id: id + "g", name: "Glass", parent, eq: turned(at(wall), wall), fine, ...(g.china ? { color: "#eceae4", rough: 0.25, bump: 0 } : { color: PALE, ...clearly(0.2) }) },
    { id: id + "r", name: "Rim", parent, eq: turned(`${at(n(g.h))}+.02+.09cos(2pi v)`, `${n(g.h)}+.09sin(2pi v)`), fine: [72, 12], ...(g.china ? { color: "#f6f4ee", rough: 0.25 } : { color: "#a9c3cd", ...clearly(0.6) }) },
  ];
  if (!g.round && !g.open) nodes.push({ id: id + "o", name: g.foot ? "Foot" : "Base", parent, eq: turned(`${n(g.foot || (g.china ? 1.15 : g.w - 0.5))}*min(1,min(9v,9-9v))`, `${g.foot ? "-.35+.4" : ".02+.1"}*min(1,max(0,(9v-1)/7))`), fine: [72, 36], ...(g.china ? { color: "#eceae4", rough: 0.25 } : { color: PALE, ...clearly(0.26) }) });
  if (g.marks) {
    const [from, step, many] = g.marks, h = `(${n(from)}+${n(step)}i+.07v)`;
    nodes.push({ id: id + "m", name: "Scale", parent, repeat: many, range: ["-1.9", "-1.35", "0", "1"], eq: `((.02+${at(h)})cos(u), (.02+${at(h)})sin(u), ${h})`, color: "#4e6470", fine: [14, 2], bump: 0 });
  }
  if (name === "burette") nodes.push(
    { id: id + "t", name: "Tap", parent, eq: "(1.5(v-.5), (.2+.12max(0,abs(4v-2)-1))cos(u), 2.3+(.2+.12max(0,abs(4v-2)-1))sin(u))", color: "#c0504d", fine: [24, 24], rough: 0.35 },
    ...[["pole", "Stand", `(3.6+.28cos(u), .9+.28sin(u), ${n(-z)}+${n(z + 18)}v)`], ["clamp", "Clamp", "(.6+3.2v, .9v+.24cos(u), 13+.24sin(u))"], ["grip", "Clamp", "((.74+.14cos(2pi v))cos(u), (.74+.14cos(2pi v))sin(u), 13+.5sin(2pi v))"]].map(([q, label, eq]) => ({ id: id + q, name: label, parent, eq, color: "#7d8790", metal: 0.7, rough: 0.35, fine: [28, 24] })),
    { id: id + "foot", name: "Stand", parent, eq: `(1+5.6cos(u)max(abs(cos(u)),abs(sin(u)))^-1*min(1,min(9v,9-9v)), 5sin(u)max(abs(cos(u)),abs(sin(u)))^-1*min(1,min(9v,9-9v)), ${n(-z - 0.9)}+.6min(1,max(0,(9v-1)/7)))`, color: "#59636b", metal: 0.5, rough: 0.45, fine: [80, 36] },
  );
  return nodes.map((p) => ({ stage: 0, ...p }));
}

/** Pieces on the bench → { doc, pieces: [{ name, id, k, x, z, top }] }. A burette stands over the piece before it. */
export function benchOf(names) {
  const vars = {}, nodes = [{ id: "bench", name: "Bench", stage: 0, scale: `${CM}, ${CM}, ${CM}` }], pieces = [];
  const half = (g) => g.foot || g.w, GAP = 2.6;
  let x = 0, tall = 0;
  for (const name of names.slice(0, MOST_GLASS)) {
    const g = GLASS[name], i = pieces.length, k = [KEYS[2 * i], KEYS[2 * i + 1]], under = g.stand && pieces.findLast((p) => !GLASS[p.name].stand && !p.taken);
    if (under) under.taken = true;
    const piece = { name, id: "g" + i, k, x: under ? under.x : x + half(g), z: under ? GLASS[under.name].h - 1.2 : g.stand ? 9 : 0 };
    if (!under) x += 2 * half(g) + GAP;
    piece.top = piece.z + g.h;
    tall = Math.max(tall, piece.top);
    vars[k[0]] = [EMPTY, EMPTY, g.deep, 0.01];
    vars[k[1]] = [EMPTY, EMPTY, g.deep, 0.01];
    pieces.push(piece);
  }
  const wide = x - GAP, stand = pieces.some((p) => GLASS[p.name].stand);
  for (const p of pieces) { p.x -= wide / 2; delete p.taken; nodes.push(...pieceOf(p.name, p)); }
  /* the dropper that things are added from; it is only there while it is used */
  vars.q = [EMPTY, EMPTY, 40, 0.01];
  vars.w = [3, EMPTY, 3, 0.01];
  const tube = "min(.42,.12+.35z)".replace("z", "*(5v)");
  nodes.push({ id: "drop", name: "Dropper", parent: "bench", stage: 0, hidden: true, move: "0, 0, 0" },
    ...[
      { id: "dropl", name: "What is added", eq: turned(".85min(.42,.12+.35*(.05+w*min(1,v/.86)))*min(1,(1.0001-v)/.12)", ".05+w*min(1,v/.86)"), color: "#cfe6f0", fine: [30, 40], ...clearly(0.6, { glow: 0.2 }) },
      { id: "dropg", name: "Dropper", eq: turned("min(.42,.12+.35*(4.4v))", "4.4v"), color: PALE, fine: [36, 40], ...clearly(0.28) },
      { id: "dropb", name: "Bulb", eq: turned(".62sin(pi v^.7)^.6+.02", "4.2+2v"), color: "#b5483f", fine: [36, 30], rough: 0.55 },
      { id: "dropf", name: "Drops", eq: turned(".09+.03sin(18v+9t)", "-q*v"), color: "#cfe6f0", fine: [16, 40], ...clearly(0.8, { glow: 0.2 }) },
    ].map((p) => ({ stage: 0, parent: "drop", ...p })));
  const room = tall + (stand ? 1.5 : DROPPER + 0.3);
  const doc = {
    view: { size: 1.04 * CM * Math.max(room + 3, wide + (stand ? 7 : 3)), z: CM * (room / 2 - 1.4), yaw: 0, pitch: 12, zoom: 1, detail: "3" },
    vars, functions: FUNCTIONS.join("\n"), step: 0, steps: [["", ""]], nodes, labels: [],
  };
  return { doc, pieces };
}

/* ── what is in a glass, put into its document ────────────────────────────── */
export const hexOf = (rgb) => "#" + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, "0")).join("");
const mixed = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k);
/** made: { level (0 to 1 of what it holds), rgb, a, bed (cm), bedRgb, bits, bitsRgb, gas, cloud } */
export function fill(doc, piece, made) {
  const g = GLASS[piece.name], node = (s) => doc.nodes.find((p) => p.id === piece.id + s);
  const level = Math.max(EMPTY, (made.level || 0) * g.deep), bed = Math.max(EMPTY, Math.min(0.7 * g.deep, made.bed || 0));
  doc.vars[piece.k[0]][0] = level;
  doc.vars[piece.k[1]][0] = bed;
  if (made.a <= 0.25) made = { ...made, rgb: [216, 230, 235] }; // colourless is not pale blue
  Object.assign(node("l"), { hidden: level < 0.08, color: hexOf(made.rgb), alpha: +(0.26 + 0.5 * made.a).toFixed(3) });
  Object.assign(node("s"), { hidden: bed < 0.08, color: hexOf(made.bedRgb || [238, 238, 238]) });
  Object.assign(node("c"), { hidden: !made.bits, color: hexOf(made.bitsRgb || [200, 204, 210]) });
  node("b").hidden = !made.gas || level < 0.3;
  Object.assign(node("f"), { hidden: !(made.cloud > 0.02) || level < 0.3, color: hexOf(made.bedRgb || [238, 238, 238]), scale: Array(3).fill("1").join(",") });
}
/** Between two states of a glass. */
export function between(a, b, k) {
  const soft = k * k * (3 - 2 * k), num = (x, y, at = soft) => (x || 0) + ((y || 0) - (x || 0)) * at;
  return {
    level: num(a.level, b.level), a: num(a.a, b.a), rgb: mixed(a.level > 0.01 ? a.rgb : b.rgb, b.rgb, soft),
    bed: num(a.bed, b.bed, Math.max(0, (k - 0.45) / 0.55) ** 1.5), bedRgb: b.bedRgb || a.bedRgb,
    bits: b.bits || (a.bits && k < 0.97 ? a.bits : 0), bitsRgb: a.bitsRgb && b.bitsRgb ? mixed(a.bitsRgb, b.bitsRgb, soft) : b.bitsRgb || a.bitsRgb,
    gas: b.gas && k > 0.25 ? b.gas : null, cloud: (b.bed || 0) > (a.bed || 0) + 0.05 && k > 0.2 && k < 1 ? 1 : 0,
  };
}
/** The dropper over a piece (rgb: what is in it), or away (null). `left`: how much is still in it, 0 to 1. `tap`: the burette it falls from instead. */
export function dropper(doc, piece, rgb, left = 1, a = 0.3, tap = null) {
  const node = (id) => doc.nodes.find((p) => p.id === id), g = node("drop");
  g.hidden = !rgb;
  if (!rgb) return;
  for (const id of ["dropl", "dropg", "dropb"]) node(id).hidden = !!tap;
  const tip = tap ? tap.z : piece.top - DIP; // out of the dropper, or out of the burette
  g.move = `${n(piece.x)}, 0, ${n(tip)}`;
  doc.vars.w[0] = Math.max(EMPTY, 3 * left);
  doc.vars.q[0] = Math.max(EMPTY, Math.min(40, tip - piece.z - doc.vars[piece.k[0]][0]));
  for (const id of ["dropl", "dropf"]) Object.assign(node(id), { color: hexOf(rgb), alpha: +(0.45 + 0.4 * a).toFixed(3) });
  node("dropf").hidden = left <= 0.01 || left >= 0.999;
}
