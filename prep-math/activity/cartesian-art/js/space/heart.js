/* A human heart to walk through, 2.9 cm to a unit (about 12 cm from top to tip, 9 to 10 across and 6 to 7 deep), seen from the front, so its own right side is on the left.
   Each chamber is a ball or an egg with openings (`holes`) where a valve or a vessel joins it. The places
   of the valves are worked out here, on the line from one chamber to the next, so that everything meets.
   A(t) is the beat: 1 while the ventricles squeeze, 0 while they fill. */
import { add, at, cells, long, n, on, pipe, side, straight, tie, unit, way, RING } from "./pipes.js";
const LIFT = 2.6, rad = 180 / Math.PI;
// it was laid out in a ball; a real heart is longer, narrower and flatter
const SHAPE = [0.92, 0.8, 1.12], sq = (p) => p.map((c, k) => +(c * SHAPE[k]).toFixed(4));
const shaped = (text) => text.replace(/^\((.*?), D\((.*),0\), (.*)\)$/s, (_, x, y, z) => `(${SHAPE[0]}(${x}), D(${SHAPE[1]}(${y}),0), ${SHAPE[2]}(${z}))`);
// middle, half sizes, and how far the lower end leans to the reader's right
export const ROOMS = {
  ra: { mid: sq([-1, 0.1, 0.6]), size: sq([0.7, 0.7, 0.7]), lean: 0 },
  rv: { mid: [-0.27, -0.42, -0.62], size: [0.49, 0.44, 0.94], lean: 0.3 },
  la: { mid: [0.58, 0.8, 1.09], size: [0.6, 0.53, 0.74], lean: 0 },
  lv: { mid: [0.86, 0.21, -0.53], size: [0.6, 0.54, 1.12], lean: 0.3 },
};
/** Into a chamber's own directions. */
const own = ({ lean }, [x, y, z]) => { const c = Math.sqrt(1 - lean * lean); return [c * x + lean * z, y, c * z - lean * x]; };
/** The place on its wall that lies this way from its middle. */
const wallAt = (r, d) => add(r.mid, unit(d), 1 / long(own(r, unit(d)).map((c, k) => c / r.size[k])));
export const deep = (r, p) => long(own(r, add(p, r.mid, -1)).map((c, k) => c / r.size[k])); // below 1 inside
/** The same, but on the ridges that stand on the wall. */
const face = (r, d) => add(r.mid, add(wallAt(r, d), r.mid, -1), 0.955);
const { ra, rv, la, lv } = ROOMS;
const midway = (a, b) => { const p = wallAt(a, way(a.mid, b.mid)), q = wallAt(b, way(b.mid, a.mid)); return add(p, add(q, p, -1), 0.5); };
const V = {
  tri: { at: midway(ra, rv), way: way(ra.mid, rv.mid), r: 0.37 },
  mit: { at: midway(la, lv), way: way(la.mid, lv.mid), r: 0.34 },
  pul: { at: wallAt(rv, [0.17, -0.27, 0.8]), way: unit([0.17, -0.27, 0.8]), r: 0.28 },
  aor: { at: wallAt(lv, [-0.16, -0.3, 0.86]), way: unit([-0.16, -0.3, 0.86]), r: 0.30 },
};
// the big vessels: cubic curves through four points
const from = (v, d) => add(v.at, v.way, d);
const AORTA = [V.aor.at, from(V.aor, 2.67), [1.23, 2.4, 4.75], [0.78, 1.72, -1.9]];
const TRUNK = [V.pul.at, from(V.pul, 1.24), [1.53, -1.21, 2.64], [1.95, 0.35, 1.96]];
const FORK = [add(on(TRUNK, 0.88), [0.03, 0.17, -0.12]), [1.93, 0.84, 1.45], [0.04, 0.83, 2.53], [-1.8, 0.99, 2.12]]; // under the arch of the aorta
const TOPS = [0.34, 0.41, 0.48].map((v) => on(AORTA, v)); // the three branches stand here
const SVC = [[-1, 0.17, 1.2], [-0.95, 0.22, 2.75]].map(sq), IVC = [[-1.1, 0.36, 0.05], [-1.12, 0.42, -2.2]].map(sq);
// four veins: left and right, upper and lower
const VEINS = [[1, 0.18, 0.36], [1, 0.24, -0.3], [-1, 0.3, 0.32], [-1, 0.36, -0.26]].map((d) => { const p = wallAt(la, d); return [add(p, unit(d), -0.06), [d[0] > 0 ? 2.15 : -1.9, p[1] + 0.32, p[2] + (d[2] > 0 ? 0.22 : -0.12)]]; });
// where the spark of each beat begins, and the dent left by a window between the two atria that shuts at birth
const NODE = add(wallAt(ra, [0.62, 0.35, 0.72]), unit([0.62, 0.35, 0.72]), -0.02), OVAL = { at: add(wallAt(ra, [0.72, 0.66, 0.1]), unit([0.72, 0.66, 0.1]), -0.045), way: unit([-0.72, -0.66, -0.1]) };
const svcAt = (v) => add(SVC[0], add(SVC[1], SVC[0], -1), v), ivcAt = (v) => add(IVC[0], add(IVC[1], IVC[0], -1), v);
/** A place on the hem of a valve, where its leaves hang and hardly move. */
const hem = (v, dir, k = 0.86) => { const d = dir.reduce((s, c, i) => s + c * v.way[i], 0); return add(add(v.at, unit(add(dir, v.way, -d)), v.r * k), v.way, v.r * 0.06); };
/** A place on the outside of the muscle, as its formula has it. */
const skinAt = (u, v) => { const w = (Math.sin(Math.PI * v) + 1e-4) ** 0.62 * (0.84 + 0.16 * Math.min(1, 2.6 * v)); return sq([0.18 + 0.72 * (1 - v) ** 2 + 1.53 * w * Math.sin(u), -0.15 - 1.27 * w * Math.cos(u), -2.02 + 1.32 * (1 - Math.cos(Math.PI * v)) + 0.1 * Math.sin(u) * w * Math.min(1, Math.max(0, 3 * v - 1.5))]); };
const hole = (p, r) => [at(p), n(r)], ball = (v, more = 0.02) => hole(v.at, v.r + more);

/** The wall of a chamber; `out` is how thick it is, `ribs` how deep its ridges. The cut (see cutaways.js) lies at k. */
function wall({ mid, size, lean }, out, ribs, squeeze, k) {
  const c = Math.sqrt(1 - lean * lean), s = size.map((x) => n(x + out));
  const part = `(1-${n(ribs)}R(u,v))(1-${n(squeeze)}A(t)S(.7+cos(pi v)))`;
  const x = `${s[0]}sin(pi v)sin(u)`, z = `-${s[2]}cos(pi v)`;
  return `(${n(mid[0])}+${part}(${n(c)}(${x})-${n(lean)}(${z})), D(${n(mid[1])}-${part}${s[1]}sin(pi v)cos(u),${k}), ${n(mid[2])}+${part}(${n(lean)}(${x})+${n(c)}(${z})))`;
}
/** A point of a valve's own directions, in those of the heart: turned as `seat` turns it. */
const seated = (v, [x, y, z]) => { const a = Math.acos(v.way[2]), b = Math.atan2(v.way[1], v.way[0]), p = x * Math.cos(a) + z * Math.sin(a); return add(v.at, [p * Math.cos(b) - y * Math.sin(b), p * Math.sin(b) + y * Math.cos(b), z * Math.cos(a) - x * Math.sin(a)], v.r); };
const unseated = (v, p) => { const a = Math.acos(v.way[2]), b = Math.atan2(v.way[1], v.way[0]), [x, y, z] = add(p, v.at, -1).map((c) => c / v.r), q = x * Math.cos(b) + y * Math.sin(b); return [q * Math.cos(a) - z * Math.sin(a), y * Math.cos(b) - x * Math.sin(b), z * Math.cos(a) + q * Math.sin(a)]; };
/** Half way along the first string, and on the first pillar, while the heart rests. */
const stringAt = (v, count) => { const a = (2 * Math.PI / count) * 0.14, b = (2 * Math.PI / count) * 0.5, q = 0.6; return seated(v, [((1 - q) * 0.78 + 0.42 * q) * ((1 - q) * Math.cos(a) + q * Math.cos(b)), ((1 - q) * 0.78 + 0.42 * q) * ((1 - q) * Math.sin(a) + q * Math.sin(b)), (1 - q) * 0.95 + (count === 3 ? 2 : 3) * q]); };
const pillarAt = (v, count, far) => { const b = Math.PI / count, q = 0.35, r = 0.4 + 0.45 * q - (0.05 + 0.11 * q); return seated(v, [r * Math.cos(b), r * Math.sin(b), far + 2.1 * q]); };
// the vessels that lie on the muscle: from (u, v) to (u, v) of its formula, across it or along it, vein or artery
const VESSELS = [
  ["coronary", "Left coronary artery, front branch", [0.15, 0.45], [0.75, 0.12]], ["corb", "Its side branch", [0.27, 1.12], [0.60, 0.26]], ["corc", "Its lower side branch", [0.33, 1.1], [0.42, 0.18]],
  ["corr", "Right coronary artery", [-0.3, -1.75], [0.75, 0.63], true], ["corm", "Branch along the right edge", [-1.15, -0.35], [0.69, 0.27]], ["corx", "Branch round the left side", [0.4, 1.9], [0.75, 0.65], true],
  ["cardvein", "Great cardiac vein", [0.42, 0.07], [0.15, 0.76], false, true], ["cardveinb", "Small cardiac vein", [-0.05, -1.35], [0.2, 0.61], false, true],
];
const onMuscle = (p, q) => { const w = `(1.53W(${q})(1-.03A(t))+(.040-.020v)cos(u))`; return `(.92(.18+.72(1-${q})^2+${w}sin(${p})), max(.8(-.15-.83${w}cos(${p})), 2.9c-2.05), 1.12(-2.02+1.32(1-cos(pi*${q}))+.10sin(${p})W(${q})S(3${q}-1.5)))`; };
export function heart() {
  const three = (k) => { const [a, b, c] = TOPS.map((p) => p[k]); return `(${n(a)}+${n(b - a)}i(2-i)+${n(c - a)}i(i-1)/2)`; };
  const round = ["0", "2pi", "0", "1"];
  const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, parent: "heart", range: round, bump: 0, rough: 0.35, ...more });
  /** A valve has its own directions: z is the way the blood goes, and its ring has radius 1. */
  const seat = (id, name, v) => ({ id, name, stage: 2, parent: "heart", move: at(v.at), turn: `0, ${n(Math.acos(v.way[2]) * rad)}, ${n(Math.atan2(v.way[1], v.way[0]) * rad)}`, scale: [v.r, v.r, v.r].map(n).join(", ") });
  const leaf = (count, open) => `((1-v)(1-${open})cos(2pi/${count}*(i+u))+${open}(1-.22v)cos(2pi/${count}*(i+u)), (1-v)(1-${open})sin(2pi/${count}*(i+u))+${open}(1-.22v)sin(2pi/${count}*(i+u)), v(.42(1-${open})+1.15${open})(.35+.65(sin(pi u)+.0001)^.6)+.04sin(9u+5v)v)`;
  const string = (count, far) => { const a = `(2pi/${count}*(floor(i/6)+.14+.144(i-6floor(i/6))))`, b = `(2pi/${count}*(floor(i/6)+.5))`, r = "((1-v)(.78(1-A(t))+.14A(t))+.42v)"; return `(${r}((1-v)cos(${a})+v cos(${b}))+.016cos(u), ${r}((1-v)sin(${a})+v sin(${b}))+.016sin(u), (1-v)(.95-.45A(t))+${far}v)`; };
  const pillar = (count, far) => `((.40+.45v+(.05+.11v)sqrt(S(12v))cos(u))cos(2pi/${count}*(i+.5))-(.05+.11v)sqrt(S(12v))sin(u)sin(2pi/${count}*(i+.5)), (.40+.45v+(.05+.11v)sqrt(S(12v))cos(u))sin(2pi/${count}*(i+.5))+(.05+.11v)sqrt(S(12v))sin(u)cos(2pi/${count}*(i+.5)), ${far}+2.1v)`;
  const label = (id, text, stage, p, dx, dy, about, stand, look) => ({ id: "l" + id, text, stage, at: at(p), dx, dy, near: 1.8, about, parent: "heart", behind: true, size: "s", color: "#2d70b3", room: stand ? (/^(svc|ivc|ra|pa|vein|aorta|arch)$/.test(id) ? "only" : true) : false, // "only": it has a name outside as well
    ...(stand && { stand: at(stand) }), ...(look && { look: at(look) }) });
  const inner = { fine: [200, 110], rough: 0.22 }, flesh = "mix(#a8413c,#d98577,R(u,v))", cap = (inside, cut) => `mix(${inside},${cut},C(y,.02))`;
  const lifted = (p) => add(p, [0, 0, LIFT]);
  const joints = { v: add(rv.mid, [0.05, 0, -0.2]), l: add(lv.mid, lv.mid.map((_, k) => [0.12, 0, -0.38][k])), top: sq([-1, 0.16, 1.25]) };
  const roads = [
    [ra.mid, ra.mid, 0.42], [ra.mid, joints.top, 0.15], [joints.top, SVC[1], 0.13], [ra.mid, IVC[0], 0.15], [IVC[0], IVC[1], 0.14],
    [ra.mid, V.tri.at, 0.2], [V.tri.at, joints.v, 0.2], [joints.v, joints.v, 0.36], [joints.v, V.pul.at, 0.14],
    ...[0.2, 0.4, 0.6, 0.8, 0.97].map((v, k, all) => [k ? on(TRUNK, all[k - 1]) : V.pul.at, on(TRUNK, v), 0.12]),
    [la.mid, la.mid, 0.4], ...VEINS.flatMap(([p, q]) => [[la.mid, p, 0.08], [p, add(p, add(q, p, -1), 0.9), 0.07]]),
    [la.mid, V.mit.at, 0.18], [V.mit.at, joints.l, 0.17], [joints.l, joints.l, 0.34], [joints.l, V.aor.at, 0.13],
    ...[0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8, 0.9, 0.98].map((v, k, all) => [k ? on(AORTA, all[k - 1]) : V.aor.at, on(AORTA, v), 0.13]),
  ].map(([a, b, r]) => [lifted(a), lifted(b), r]);
  return {
    view: { size: 7.2, z: 2.95, yaw: 14, pitch: 10, zoom: 1, detail: "3" },
    vars: { c: [0, 0, 1, 0.01], r: [66, 30, 180, 1] },
    cut: "c",
    room: {
      middle: lifted(ra.mid), reach: 0.7, stop: 0.12, door: { yaw: 152, pitch: 84 }, ways: roads, tint: "#3a0d0e", alive: true, step: 2, first: "lra",
      between: "Through the lungs, for fresh air",
      hint: "Drag to look round. Tap or scroll to walk. The arrows on the card go the way of the blood.",
      film: { at: lifted(on(TRUNK, 0.5)), look: lifted(on(TRUNK, 0.95)) },
    },
    functions: [
      "S(q) = max(0, min(1, q))",
      "D(y,k) = max(y, 2.9c-2.65-k)", "C(y,k) = S(1-60(y-2.9c+2.65+k))",
      "B(p) = S(9p)S(4.2-9p)", "U(q) = q - floor(q)",
      "A(t) = B(U(t r/60))",
      "R(u,v) = (.5+.5sin(6u+2.6sin(7v)+1.4sin(3u+9v)))S(4sin(pi v)-.6)", // the ridges of muscle on the walls
      ...RING,
      "W(v) = (sin(pi v)+.0001)^.62*(.84+.16S(2.6v))", // how wide the heart is, from its tip to its top
      "X(q) = exp(34(cos(q)-1))", // the grooves that the arteries lie in, padded with fat
      "Q(i,t) = U(i/36+.13t*r/66)", "V(v) = 1-abs(2v-1)^3",
    ].join("\n"),
    steps: [
      ["Shape the muscle", "Your heart is about as big as your fist, some $12$ cm from top to tip. Here one step on the axes is $2.9$ cm. It is a muscle that never rests, and it squeezes about $100000$ times a day."],
      ["Join the pipes", "Veins bring blood in at the top and arteries take it out. Blue is blood that has given its oxygen away, red is blood that is full of it."],
      ["Open four rooms", "Zoom in and ride down with the blood. There are two rooms on the right and two on the left, with a wall between the two sides."],
      ["Hang the doors", "Four valves let the blood go one way only. Press play, and slide $r$ to change how many times it beats in a minute."],
      ["Tie them down", "Strings hold the big valves, as the cords hold a parachute, so that they do not turn inside out."],
      ["Send the blood", "Follow it: right side, lungs, left side, body. One trip round takes about a minute."],
    ],
    views: [[7.2, 2.95, 14, 1], [7.2, 2.95, 24, 1], [7.2, 2.95, 6, 1.36, "lra"], [7.2, 2.95, 6, 1.36, "ltri"], [7.2, 2.95, 6, 1.36, "lcord"], [7.2, 2.95, 10, 1.36, "lrv"]],
    nodes: [
      { id: "heart", name: "Heart", stage: 0, move: `0, 0, ${LIFT}` },
      part("muscle", "Muscle", 0, shaped("(.18+.72(1-v)^2+1.53W(v)(1-.03A(t))sin(u), D(-.15-1.27W(v)(1-.03A(t))cos(u),0), -2.02+1.32(1-cos(pi v))+.10sin(u)W(v)S(3v-1.5))"),
        "mix(mix(mix(#8f2a26,#b84a3e,.5+.5sin(3u+9v)sin(5u-7v)),#e8cd92,.85S(.12sin(37v+9sin(5u))-.25+1.5X(u-.15-.36(.75-v))S(9v-.9)+1.4S(13v-9.2))),#a63c36,C(y,0))",
        { fine: [240, 150], rough: 0.28, holes: [hole(ra.mid, 0.69), hole(la.mid, 0.65), hole(V.tri.at, 0.47), hole(V.mit.at, 0.43), hole(add(V.pul.at, V.pul.way, 0.2), 0.32), hole(add(V.aor.at, V.aor.way, 0.25), 0.33), hole(add(V.pul.at, V.pul.way, 0.42), 0.31), hole(add(V.pul.at, V.pul.way, -0.02), 0.28), hole(add(V.aor.at, V.aor.way, 0.02), 0.30), hole(sq([-1.1, 0.37, -0.3]), 0.34), hole(sq([-1.1, 0.38, -0.75]), 0.34)] }),
      part("raout", "Right atrium", 0, wall(ra, 0.08, 0.03, 0.02, "0"), "mix(mix(#a43a38,#c65f50,.5+.5sin(5u+6v)),#a63c36,C(y,0))", { fine: [140, 90], rough: 0.28, holes: [ball(V.tri, 0.12), hole(SVC[0], 0.31), hole(add(IVC[0], [0, 0, -0.08]), 0.34)] }),
      part("laout", "Left atrium", 0, wall(la, 0.08, 0.03, 0.02, "0"), "mix(mix(#a43a38,#c65f50,.5+.5sin(5u+6v)),#a63c36,C(y,0))", { fine: [140, 90], rough: 0.28, holes: [ball(V.mit, 0.12), ...VEINS.map(([p]) => hole(p, 0.17))] }),
      part("flap", "Auricles", 0, "((2i-1)(.80+.42i)+(.30-.06i)sin(pi v)(1+.10sin(5u))cos(u)+(1-2i)(.34)v, D(-.50+.18i-.20sin(pi v)(1+.10sin(5u))sin(u)-.16sin(pi v),.02), 1.02+.10i-(.34+.05sin(7v))cos(pi v)*.75+.05sin(9v+u))", "mix(mix(#a43a38,#cf6c5a,.5+.5sin(11v+2u)),#a63c36,C(y,0))", { repeat: 2, fine: [70, 50], rough: 0.3 }),
      ...VESSELS.map(([id, name, [a, b], [c, d], across, blue]) => part(id, name, 0, onMuscle(`(${a}+${n(b - a)}v+.05sin(9v+${n(10 * a)})${across ? "" : "+(.034-.020v)sin(u)"})`, `(${c}+${n(d - c)}v+.008sin(8v+${n(10 * c)})${across ? "+(.013-.006v)sin(u)" : ""})`), blue ? "#4a68b8" : "#d0312d", { fine: [10, 70], rough: 0.2, holes: [hole(add(V.pul.at, V.pul.way, 0.2), 0.40), hole(add(V.aor.at, V.aor.way, 0.25), 0.38), hole(V.tri.at, 0.47), hole(V.mit.at, 0.43)] })),
      part("node", "Pacemaker", 2, `(${at(NODE).split(", ")[0]}+.13sin(pi v)cos(u), D(${at(NODE).split(", ")[1]}+.05sin(pi v)sin(u),.03), ${at(NODE).split(", ")[2]}+.09cos(pi v)*(1+.12A(t)))`, "mix(#ffd23c,#ff9d2e,.5+.5sin(5u+9v))", { fine: [30, 20], glow: 0.35 }),
      { id: "ovalseat", name: "Seat of the oval dent", stage: 2, parent: "heart", move: at(OVAL.at), turn: `0, ${n(Math.acos(OVAL.way[2]) * rad)}, ${n(Math.atan2(OVAL.way[1], OVAL.way[0]) * rad)}`, scale: ".15, .15, .15" },
      part("oval", "Oval dent", 2, "((1.15-1.15v)cos(u), (1.0-1.0v)sin(u), .38exp(-((v-.28)/.13)^2)-.9S(1-7v)+.10)", "mix(#e8a79a,#8d3440,v)", { parent: "ovalseat", fine: [50, 16] }),
      part("aorta", "Aorta", 1, pipe(AORTA, "(.36-.05v)"), "mix(#d8453f,#ee8a78,.5+.5sin(3u)sin(24v))", { fine: [60, 150], rough: 0.25, holes: TOPS.map((p) => hole(add(p, [0, 0, 0.34]), 0.10)) }),
      part("arch", "Branches of the arch", 1, `(${three(0)}+.10v(i-1)+(.115-.02i(2-i))cos(u), ${three(1)}+(.115-.02i(2-i))sin(u), ${three(2)}+.31+.76v)`, "#d8453f", { repeat: 3, fine: [26, 12], rough: 0.25 }),
      part("trunk", "Pulmonary artery", 1, pipe(TRUNK, "(.32-.04v)"), "mix(#3f63b8,#7f9be0,.5+.5sin(3u)sin(19v))", { fine: [60, 110], rough: 0.25, holes: [hole(FORK[0], 0.19)] }),
      part("fork", "Its right branch", 1, pipe(FORK, ".20"), "mix(#3f63b8,#7f9be0,.5+.5sin(3u)sin(19v))", { fine: [44, 90], rough: 0.25 }),
      part("svc", "Superior vena cava", 1, pipe(straight(SVC), ".32"), "mix(#3b57a6,#6f88cf,.5+.5sin(3u)sin(13v))", { fine: [44, 50], rough: 0.25 }),
      part("ivc", "Inferior vena cava", 1, pipe(straight(IVC), ".36"), "mix(#3b57a6,#6f88cf,.5+.5sin(3u)sin(13v))", { fine: [44, 50], rough: 0.25 }),
      ...VEINS.map((p, k) => part("vein" + k, "Pulmonary vein " + (k + 1), 1, pipe(straight(p), ".15"), "#d9544c", { fine: [36, 30], rough: 0.25 })),
      part("ra", "Room 1: right atrium", 2, wall(ra, 0, 0.05, 0.03, ".02"), cap("mix(#9b3b44,#cf7f7c,R(u,v))", "#5b78c9"), { ...inner, holes: [ball(V.tri), hole(SVC[0], 0.30), hole(IVC[0], 0.32)] }),
      part("rv", "Room 2: right ventricle", 2, wall(rv, 0, 0.10, 0.10, ".02"), cap("mix(#93333c,#cc7672,R(u,v))", "#5b78c9"), { ...inner, holes: [ball(V.tri), ball(V.pul)] }),
      part("la", "Room 3: left atrium", 2, wall(la, 0, 0.02, 0.03, ".02"), cap("mix(#c5544c,#eba394,R(u,v))", "#e0564f"), { ...inner, holes: [ball(V.mit), ...VEINS.map(([p]) => hole(p, 0.15))] }),
      part("lv", "Room 4: left ventricle", 2, wall(lv, 0, 0.09, 0.12, ".02"), cap(flesh, "#e0564f"), { ...inner, holes: [ball(V.mit), ball(V.aor)] }),
      ...[["tri", "Tricuspid valve"], ["mit", "Mitral valve"], ["pul", "Pulmonary valve"], ["aor", "Aortic valve"]].flatMap(([id, name]) => [
        seat("s" + id, name, V[id]),
        part("ring" + id, "Ring", 2, "((1.03+.09cos(v))cos(u), (1.03+.09cos(v))sin(u), .55sin(v))", "#e0a184", { parent: "s" + id, range: ["0", "2pi", "0", "2pi"], fine: [72, 20], rough: 0.3 }),
        ...(id === "tri" || id === "mit" ? [part("fat" + id, "Fat round the valve", 0, "((1.52+.36cos(v)+.05sin(7u))cos(u), (1.52+.36cos(v)+.05sin(7u))sin(u), .62sin(v)+.05sin(9u+v))", "mix(#e9cf95,#cf9a5c,.5+.5sin(11u+3v))", { parent: "s" + id, range: ["0", "2pi", "0", "2pi"], fine: [80, 24], rough: 0.4, holes: ["pul", "aor"].map((k) => [at(unseated(V[id], add(V[k].at, V[k].way, 0.1))), n(0.46 / V[id].r)]).concat([0.05, 0.25, 0.45].map((v) => [at(unseated(V[id], ivcAt(v))), n(0.38 / V[id].r)])) })] : []),
        part("leaf" + id, "Leaves", 3, leaf(id === "mit" ? 2 : 3, id === "tri" || id === "mit" ? "(1-A(t))" : "A(t)"), "mix(#fbe7d2,#eab99b,.5+.5sin(14u)v)", { parent: "s" + id, repeat: id === "mit" ? 2 : 3, range: ["0", "1", "0", "1"], fine: [40, 24], rough: 0.2 }),
      ]),
      ...[["tri", 3, "2.0"], ["mit", 2, "3.0"]].flatMap(([id, count, far]) => [
        part("cord" + id, "Strings", 4, string(count, far), "#fff3df", { parent: "s" + id, repeat: 6 * count, fine: [6, 16], rough: 0.3 }),
        part("pillar" + id, "Pillars of muscle", 4, pillar(count, far), "mix(#b04a44,#dc8d7e,.5+.5sin(5u+4v))", { parent: "s" + id, repeat: count, fine: [40, 40], rough: 0.25 }),
      ]),
      part("bluein", "Blood without oxygen, coming in", 5, cells([sq([-0.97, 0.2, 2.5]), sq([-1.0, 0.15, 0.2]), add(V.tri.at, V.tri.way, -0.25), joints.v], 0.13, 0.55), "mix(#7a1f3a,#4a2a7a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
      part("blueout", "Blood on its way to the lungs", 5, cells([joints.v, add(V.pul.at, V.pul.way, -0.55), add(V.pul.at, V.pul.way, 0.45), on(TRUNK, 0.75)], 0.13, 0.55), "mix(#7a1f3a,#4a2a7a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
      part("redin", "Blood full of oxygen", 5, cells([VEINS[0][1], la.mid, add(V.mit.at, V.mit.way, -0.2), joints.l], 0.06, 0.55), "mix(#e3262e,#ff5a4a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
      part("redout", "Blood on its way to the body", 5, cells([joints.l, add(V.aor.at, V.aor.way, -0.6), add(V.aor.at, V.aor.way, 0.6), on(AORTA, 0.36)], 0.13, 0.55), "mix(#e3262e,#ff5a4a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
    ],
    labels: tie([
      { ...label("muscle", "Heart muscle", 0, skinAt(0.85, 0.36), 90, 10, "It has its own electric spark, so it goes on beating by itself."), shut: true },
      { ...label("coronary", "Coronary artery", 0, skinAt(0.29, 0.45), 110, -10, "The heart feeds itself first. This one runs down the groove between the two ventricles. When it is blocked, a person has a heart attack."), shut: true },
      { ...label("cardvein", "Cardiac vein", 0, skinAt(-0.55, 0.33), -110, 50, "Blue veins carry the used blood of the heart muscle back to the right atrium."), shut: true },
      label("fat", "Fat", 0, skinAt(0.75, 0.83), 120, -26, "A little fat fills the grooves. It cushions the arteries that lie in them."),
      label("tip", "Apex", 0, skinAt(0.3, 0.07), 90, 24, "The tip points down and to the left. Put your hand there, between two ribs, and you feel the beat."),
      label("raout", "Right atrium", 0, add(wallAt(ra, [-0.8, -0.6, -0.1]), unit([-0.8, -0.6, -0.1]), 0.08), -96, 0, "The room where the blood from the body comes in."),
      label("flap", "Auricle", 0, [-0.8, -0.83, 1.0], -120, -26, "A small pouch, shaped like an ear. It stretches when more blood comes in."),
      label("svcout", "Superior vena cava", 1, sq([-0.96, -0.2, 2.3]), -90, -10, "The big vein from the head and arms."),
      label("ivcout", "Inferior vena cava", 1, add(ivcAt(0.85), [-0.1, -0.35, 0]), -100, 10, "The big vein from the legs and the belly."),
      label("paout", "Pulmonary artery", 1, side((v) => on(TRUNK, v), 0.45, [0, -1, 0.2], 0.31), 110, 20, "It takes blood to the lungs. It is the only artery whose blood is short of oxygen."),
      label("aortaout", "Aorta", 1, side((v) => on(AORTA, v), 0.34, [0, -1, 0], 0.345), 60, -40, "The biggest artery, 2.5 to 3 cm wide where it leaves the heart."),
      label("archout", "To the head and arms", 1, add(TOPS[0], [-0.12, -0.11, 0.8]), -110, -20, "Three arteries leave the arch: one for the right arm and the right side of the head, one for the left side of the head, one for the left arm."),
      label("veinout", "Pulmonary vein", 1, add(add(VEINS[0][0], add(VEINS[0][1], VEINS[0][0], -1), 0.85), [0, -0.15, 0]), 84, 10, "Four of these bring blood from the lungs. They are the only veins whose blood is full of oxygen."),
      // the way of the blood
      label("svc", "Superior vena cava", 2, side(svcAt, 0.4, [0, 1, 0], 0.31), 60, 40, "Blood from the head and arms comes in here. It has given its oxygen away.", sq([-0.95, -0.2, 0.42]), svcAt(0.1)),
      label("node", "Pacemaker", 2, add(NODE, unit([0.62, 0.35, 0.72]), -0.05), 70, -30, "The sinoatrial node. It gives the spark that starts each beat. It is drawn in yellow here; in a real heart you could hardly see it.", add(ra.mid, [-0.25, -0.22, -0.15])),
      label("ivc", "Inferior vena cava", 2, side(ivcAt, 0.12, [0, 1, 0], 0.34), 60, 30, "Blood from the legs and the belly comes up through this floor.", add(ra.mid, [0, -0.12, 0.26]), ivcAt(0.12)),
      label("ra", "Right atrium", 2, wallAt(ra, [-0.8, 0.3, 0.1]), -30, -46, "Room 1. Blood from the whole body gathers here. The word atrium means hall.", sq([-0.8, -0.2, 0.85])),
      label("oval", "Oval dent", 2, add(OVAL.at, OVAL.way, 0.017), 60, -40, "The oval fossa. Before you were born, there was a window here, and blood could go round the lungs. It shuts after the first breath.", add(ra.mid, [-0.3, -0.2, 0])),
      label("tri", "Tricuspid valve", 3, hem(V.tri, [0, 0, 1]), 70, -50, "The first door. Tricuspid means three points: it has three leaves. When it shuts, you hear the first sound of the heartbeat, lub.", add(V.tri.at, V.tri.way, -0.62), V.tri.at),
      label("rv", "Right ventricle", 2, face(rv, [-0.94, -0.27, 0.23]), -60, -40, "Room 2. When this room squeezes, it pushes the blood up to the lungs. Its walls are thinner than those on the left, for the lungs are near.", add(joints.v, [0.05, 0.28, 0.1])),
      label("cord", "Heart strings", 4, stringAt(V.tri, 3), 80, -40, "They hold the leaves of the valve, and pull tight just before the room squeezes.", add(V.tri.at, V.tri.way, 0.98)),
      label("pillar", "Papillary muscle", 4, pillarAt(V.tri, 3, 2.0), 70, 40, "A short pillar of muscle that pulls on the strings.", add(joints.v, [0.02, -0.1, 0.24])),
      label("septum", "Septum", 2, face(rv, [0.68, -0.08, 0.73]), 50, -50, "The wall between the right and the left side. The left ventricle is behind it. No blood goes through.", add(joints.v, [-0.3, -0.15, 0.05])),
      label("pul", "Pulmonary valve", 3, hem(V.pul, [-1, 0, 0]), 70, 30, "The door to the lungs. It opens when the room squeezes and snaps shut when it rests.", add(V.pul.at, V.pul.way, -0.72), V.pul.at),
      label("pa", "Pulmonary artery", 2, side((v) => on(TRUNK, v), 0.62, [0, 0, 1], 0.295), -60, -50, "On to the lungs. There the blood lets go of carbon dioxide and takes in oxygen.", on(TRUNK, 0.3), on(TRUNK, 0.72)),
      label("fork", "To the right lung", 2, side((v) => on(FORK, v), 0.06, [0, 0, 1], 0.2), 50, -40, "Here the artery splits in two. This branch goes to the right lung, the other goes on to the left lung.", on(TRUNK, 0.66), FORK[0]),
      label("vein", "Pulmonary vein", 2, add(add(VEINS[0][0], add(VEINS[0][1], VEINS[0][0], -1), 0.08), [0, 0, 0.145]), -50, -46, "Welcome back. Four veins bring the blood here from the lungs, bright red and full of oxygen.", add(la.mid, [-0.32, -0.1, -0.05]), VEINS[0][0]),
      label("la", "Left atrium", 2, wallAt(la, [-0.2, 0.9, 0.35]), -50, -40, "Room 3. A small room with smooth walls.", add(la.mid, [0.2, -0.32, -0.08])),
      label("mit", "Mitral valve", 3, hem(V.mit, [1, 0, 0.3]), 80, -40, "It has two leaves and is named after the pointed hat of a bishop, a mitre.", add(V.mit.at, V.mit.way, -0.6), V.mit.at),
      label("lv", "Left ventricle", 2, face(lv, [0.9, -0.15, 0.1]), -70, -40, "Room 4, the strongest. Its wall is about three times as thick as the one on the right, because it pushes blood round the whole body.", add(joints.l, [-0.2, -0.12, 0.2])),
      label("aor", "Aortic valve", 3, hem(V.aor, [1, 0, 0]), 70, 40, "The last door. When it shuts, you hear the second sound of the heartbeat, dub.", add(V.aor.at, V.aor.way, -0.75), V.aor.at),
      label("aorta", "Aorta", 2, side((v) => on(AORTA, v), 0.24, [-1, 0, 0], 0.34), -60, -30, "Out to the body, faster than you can walk.", on(AORTA, 0.08), on(AORTA, 0.24)),
      label("arch", "To the head and arms", 2, add(TOPS[0], [0.02, 0.10, 0.42]), 70, -30, "Three pipes leave the arch here. The rest of the blood goes down to the belly and the legs.", on(AORTA, 0.2), add(TOPS[0], [0, 0, 0.2])),
    ], "muscle:muscle coronary:coronary cardvein:cardveinb fat:muscle tip:muscle raout:raout flap:flap svcout:svc ivcout:ivc paout:trunk aortaout:aorta archout:arch veinout:vein0 svc:svc node:node ivc:ivc ra:ra oval:oval tri:leaftri rv:rv cord:cordtri pillar:pillartri septum:rv pul:leafpul pa:trunk fork:fork vein:vein0 la:la mit:leafmit lv:lv aor:leafaor aorta:aorta arch:arch"),
  };
}
