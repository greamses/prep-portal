/* A human heart to walk through, 2 cm to a unit, seen from the front, so its own right side is on the left.
   Each chamber is a ball or an egg with openings (`holes`) where a valve or a vessel joins it. The places
   of the valves are worked out here, on the line from one chamber to the next, so that everything meets.
   A(t) is the beat: 1 while the ventricles squeeze, 0 while they fill. */
const LIFT = 2.5, rad = 180 / Math.PI;
const n = (x) => String(+x.toFixed(3)), at = (p) => p.map(n).join(", ");
const add = (p, d, k = 1) => p.map((c, i) => c + d[i] * k), long = (d) => Math.hypot(...d), unit = (d) => d.map((c) => c / long(d)), way = (a, b) => unit(add(b, a, -1));
// middle, half sizes, and how far the lower end leans to the reader's right
export const ROOMS = {
  ra: { mid: [-1, 0.1, 0.6], size: [0.7, 0.7, 0.7], lean: 0 },
  rv: { mid: [-0.2, -0.46, -0.5], size: [0.64, 0.58, 0.86], lean: 0.3 },
  la: { mid: [0.6, 0.85, 1.0], size: [0.66, 0.66, 0.66], lean: 0 },
  lv: { mid: [0.95, 0.3, -0.5], size: [0.62, 0.6, 1.05], lean: 0.3 },
};
/** Into a chamber's own directions. */
const own = ({ lean }, [x, y, z]) => { const c = Math.sqrt(1 - lean * lean); return [c * x + lean * z, y, c * z - lean * x]; };
/** The place on its wall that lies this way from its middle. */
const wallAt = (r, d) => add(r.mid, unit(d), 1 / long(own(r, unit(d)).map((c, k) => c / r.size[k])));
export const deep = (r, p) => long(own(r, add(p, r.mid, -1)).map((c, k) => c / r.size[k])); // below 1 inside
const { ra, rv, la, lv } = ROOMS;
const midway = (a, b) => { const p = wallAt(a, way(a.mid, b.mid)), q = wallAt(b, way(b.mid, a.mid)); return add(p, add(q, p, -1), 0.5); };
const V = {
  tri: { at: midway(ra, rv), way: way(ra.mid, rv.mid), r: 0.35 },
  mit: { at: midway(la, lv), way: way(la.mid, lv.mid), r: 0.32 },
  pul: { at: wallAt(rv, [0.42, -0.1, 0.9]), way: unit([0.42, -0.1, 0.9]), r: 0.24 },
  aor: { at: wallAt(lv, [-0.45, -0.28, 0.85]), way: unit([-0.45, -0.28, 0.85]), r: 0.25 },
};
// the big vessels: cubic curves through four points
const from = (v, d) => add(v.at, v.way, d);
const AORTA = [V.aor.at, from(V.aor, 3.1), [1.4, 2.25, 3.6], [0.85, 1.95, -1.7]];
const TRUNK = [V.pul.at, from(V.pul, 1.25), [0.95, -0.35, 2.0], [2.0, 0.4, 1.8]];
const FORK = [[0.9, -0.2, 1.62], [0.88, 0.35, 1.82], [0.2, 0.55, 1.82], [-1.95, 0.72, 1.72]];
const on = ([a, b, c, d], v) => a.map((_, i) => (1 - v) ** 3 * a[i] + 3 * v * (1 - v) ** 2 * b[i] + 3 * v * v * (1 - v) * c[i] + v ** 3 * d[i]);
const SVC = [[-1, 0.17, 1.2], [-0.95, 0.22, 2.75]], IVC = [[-1.1, 0.36, 0.05], [-1.12, 0.42, -2.2]];
// four veins: left and right, upper and lower
const VEINS = [[1, 0.18, 0.36], [1, 0.24, -0.3], [-1, 0.3, 0.32], [-1, 0.36, -0.26]].map((d) => { const p = wallAt(la, d); return [add(p, unit(d), -0.06), [d[0] > 0 ? 2.15 : -1.9, p[1] + 0.32, p[2] + (d[2] > 0 ? 0.22 : -0.12)]]; });
const hole = (p, r) => [at(p), n(r)], ball = (v, more = 0.02) => hole(v.at, v.r + more);

/** A cubic curve and its direction, as formulas of v (or of w). */
function curve([a, b, c, d], v = "v") {
  const poly = (k) => `(${n(k[0])}+${v}*(${n(k[1])}+${v}*(${n(k[2])}+${v}*(${n(k[3] || 0)}))))`;
  const ks = a.map((_, i) => [a[i], 3 * (b[i] - a[i]), 3 * (a[i] - 2 * b[i] + c[i]), d[i] - a[i] + 3 * (b[i] - c[i])]);
  return { place: ks.map(poly), way: ks.map((k) => poly([k[1], 2 * k[2], 3 * k[3]])) };
}
/** A pipe of radius r along a curve. E, F and G put the ring round it square to its way. */
function pipe(points, r) {
  const { place: [x, y, z], way: [a, b, c] } = curve(points), ring = `${a},${b},${c},u`;
  return `(${x}+${r}E(${ring}), ${y}+${r}G(${ring}), ${z}+${r}F(${ring}))`;
}
const straight = ([a, b]) => [a, add(a, add(b, a, -1), 1 / 3), add(a, add(b, a, -1), 2 / 3), b];
/** The wall of a chamber; `out` is how thick it is, `ribs` how deep its ridges. The cut (see cutaways.js) lies at k. */
function wall({ mid, size, lean }, out, ribs, squeeze, k) {
  const c = Math.sqrt(1 - lean * lean), s = size.map((x) => n(x + out));
  const part = `(1-${n(ribs)}R(u,v))(1-${n(squeeze)}A(t)S(.7+cos(pi v)))`;
  const x = `${s[0]}sin(pi v)sin(u)`, z = `-${s[2]}cos(pi v)`;
  return `(${n(mid[0])}+${part}(${n(c)}(${x})-${n(lean)}(${z})), D(${n(mid[1])}-${part}${s[1]}sin(pi v)cos(u),${k}), ${n(mid[2])}+${part}(${n(lean)}(${x})+${n(c)}(${z})))`;
}
/** Red cells along a curve, tumbling, each a little to one side of it. */
function cells(points, wide = 0.13) {
  const w = "Q(i,t)", { place } = curve(points, w), side = (k) => `${wide}sin(${k}i)`;
  return `(${place[0]}+${side("12.9")}+.036V(v)cos(u)cos(i+2t)-.012sin(2pi v)sin(i+2t), ${place[1]}+${side("7.7")}+.036V(v)sin(u), ${place[2]}+${side("4.3")}+.036V(v)cos(u)sin(i+2t)+.012sin(2pi v)cos(i+2t))`;
}

export function heart() {
  const round = ["0", "2pi", "0", "1"];
  const part = (id, name, stage, eq, color, more = {}) => ({ id, name, stage, eq, color, parent: "heart", range: round, bump: 0, rough: 0.35, ...more });
  /** A valve has its own directions: z is the way the blood goes, and its ring has radius 1. */
  const seat = (id, name, v) => ({ id, name, stage: 2, parent: "heart", move: at(v.at), turn: `0, ${n(Math.acos(v.way[2]) * rad)}, ${n(Math.atan2(v.way[1], v.way[0]) * rad)}`, scale: [v.r, v.r, v.r].map(n).join(", ") });
  const leaf = (count, open) => `((1-v)(1-${open})cos(2pi/${count}*(i+u))+${open}(1-.22v)cos(2pi/${count}*(i+u)), (1-v)(1-${open})sin(2pi/${count}*(i+u))+${open}(1-.22v)sin(2pi/${count}*(i+u)), v(.42(1-${open})+1.15${open})(.35+.65(sin(pi u)+.0001)^.6)+.04sin(9u+5v)v)`;
  const string = (count, far) => { const a = `(2pi/${count}*(floor(i/6)+.14+.144(i-6floor(i/6))))`, b = `(2pi/${count}*(floor(i/6)+.5))`, r = "((1-v)(.78(1-A(t))+.14A(t))+.42v)"; return `(${r}((1-v)cos(${a})+v cos(${b}))+.016cos(u), ${r}((1-v)sin(${a})+v sin(${b}))+.016sin(u), (1-v)(.95-.45A(t))+${far}v)`; };
  const pillar = (count, far) => `((.40+.45v+(.05+.11v)sqrt(S(12v))cos(u))cos(2pi/${count}*(i+.5))-(.05+.11v)sqrt(S(12v))sin(u)sin(2pi/${count}*(i+.5)), (.40+.45v+(.05+.11v)sqrt(S(12v))cos(u))sin(2pi/${count}*(i+.5))+(.05+.11v)sqrt(S(12v))sin(u)cos(2pi/${count}*(i+.5)), ${far}+2.1v)`;
  const label = (id, text, stage, p, dx, dy, about, stand) => ({ id: "l" + id, text, stage, at: at(p), dx, dy, near: 1.8, about, parent: "heart", behind: true, size: "s", color: "#2d70b3", room: stand ? (/^(svc|pa|aorta)$/.test(id) ? "only" : true) : false, // "only": it has a name outside as well
    ...(stand && { stand: at(stand) }) });
  const inner = { fine: [200, 110], rough: 0.22 }, flesh = "mix(#a8413c,#d98577,R(u,v))", cap = (inside, cut) => `mix(${inside},${cut},C(y,.02))`;
  const lifted = (p) => add(p, [0, 0, LIFT]);
  const joints = { v: add(rv.mid, [0.05, 0, -0.2]), l: add(lv.mid, lv.mid.map((_, k) => [0.12, 0, -0.38][k])), top: [-1, 0.16, 1.25] };
  const roads = [
    [ra.mid, ra.mid, 0.42], [ra.mid, joints.top, 0.15], [joints.top, SVC[1], 0.13], [ra.mid, IVC[0], 0.15], [IVC[0], IVC[1], 0.14],
    [ra.mid, V.tri.at, 0.2], [V.tri.at, joints.v, 0.2], [joints.v, joints.v, 0.36], [joints.v, V.pul.at, 0.14],
    ...[0.2, 0.4, 0.6, 0.8, 0.97].map((v, k, all) => [k ? on(TRUNK, all[k - 1]) : V.pul.at, on(TRUNK, v), 0.12]),
    [la.mid, la.mid, 0.4], ...VEINS.flatMap(([p, q]) => [[la.mid, p, 0.08], [p, add(p, add(q, p, -1), 0.9), 0.07]]),
    [la.mid, V.mit.at, 0.18], [V.mit.at, joints.l, 0.17], [joints.l, joints.l, 0.34], [joints.l, V.aor.at, 0.13],
    ...[0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8, 0.9, 0.98].map((v, k, all) => [k ? on(AORTA, all[k - 1]) : V.aor.at, on(AORTA, v), 0.13]),
  ].map(([a, b, r]) => [lifted(a), lifted(b), r]);
  return {
    view: { size: 6.6, z: 2.7, yaw: 14, pitch: 10, zoom: 1, detail: "3" },
    vars: { c: [0, 0, 1, 0.01], r: [66, 30, 180, 1] },
    cut: "c",
    room: {
      middle: lifted(ra.mid), reach: 0.7, stop: 0.12, door: { yaw: 152, pitch: 84 }, ways: roads, tint: "#3a0d0e", alive: true, first: "lra",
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
      "H(a,c) = sqrt(a^2+c^2)+.0001", "N(a,b,c) = sqrt(a^2+b^2+c^2)+.0001",
      "E(a,b,c,u) = (a b sin(u)/N(a,b,c)-c cos(u))/H(a,c)", "F(a,b,c,u) = (b c sin(u)/N(a,b,c)+a cos(u))/H(a,c)", "G(a,b,c,u) = -H(a,c)sin(u)/N(a,b,c)",
      "W(v) = (sin(pi v)+.0001)^.62", // how wide the heart is, from its tip to its top
      "Q(i,t) = U(i/36+.13t*r/66)", "V(v) = 1-abs(2v-1)^3",
    ].join("\n"),
    steps: [
      ["Shape the muscle", "Your heart is about as big as your fist. It is a muscle that never rests, and it squeezes about $100000$ times a day."],
      ["Join the pipes", "Veins bring blood in at the top and arteries take it out. Blue is blood that has given its oxygen away, red is blood that is full of it."],
      ["Open four rooms", "Zoom in and ride down with the blood. There are two rooms on the right and two on the left, with a wall between the two sides."],
      ["Hang the doors", "Four valves let the blood go one way only. Press play, and slide $r$ to change how many times it beats in a minute."],
      ["Tie them down", "Strings hold the big valves, as the cords hold a parachute, so that they do not turn inside out."],
      ["Send the blood", "Follow it: right side, lungs, left side, body. One trip round takes about a minute."],
    ],
    views: [[6.6, 2.7, 14, 1], [6.6, 2.7, 24, 1], [6.6, 2.7, 6, 1.36, "lra"], [6.6, 2.7, 6, 1.36, "ltri"], [6.6, 2.7, 6, 1.36, "lcord"], [6.6, 2.7, 10, 1.36, "lrv"]],
    nodes: [
      { id: "heart", name: "Heart", stage: 0, move: `0, 0, ${LIFT}` },
      part("muscle", "Muscle", 0, "(.36+.72(1-v)^2-.10+1.46W(v)(1-.03A(t))sin(u), D(-.10-1.24W(v)(1-.03A(t))cos(u),0), -2.02+1.32(1-cos(pi v))+.10sin(u)W(v)S(3v-1.5))",
        "mix(mix(mix(#8f2a26,#b84a3e,.5+.5sin(3u+9v)sin(5u-7v)),#e9c46a,S(1.7sin(2u+1.1+5v)*sin(3u-4v+.4)-.55+1.6S(5v-3.6))),#a63c36,C(y,0))",
        { fine: [240, 150], rough: 0.28, holes: [hole(ra.mid, 0.745), hole(la.mid, 0.705), hole(V.tri.at, 0.46), hole(V.mit.at, 0.42), hole(add(V.pul.at, V.pul.way, 0.2), 0.24), hole(add(V.aor.at, V.aor.way, 0.25), 0.25), hole([-1.1, 0.37, -0.3], 0.27), hole([-1.1, 0.38, -0.75], 0.27)] }),
      part("raout", "Right atrium", 0, wall(ra, 0.08, 0.03, 0.02, "0"), "mix(mix(#a43a38,#c65f50,.5+.5sin(5u+6v)),#a63c36,C(y,0))", { fine: [140, 90], rough: 0.28, holes: [ball(V.tri, 0.12), hole(SVC[0], 0.25), hole(add(IVC[0], [0, 0, -0.08]), 0.27)] }),
      part("laout", "Left atrium", 0, wall(la, 0.08, 0.03, 0.02, "0"), "mix(mix(#a43a38,#c65f50,.5+.5sin(5u+6v)),#a63c36,C(y,0))", { fine: [140, 90], rough: 0.28, holes: [ball(V.mit, 0.12), ...VEINS.map(([p]) => hole(p, 0.17))] }),
      part("coronary", "Coronary arteries", 0, "(.26+.72(1-(.93-.72v))^2+(1.47W(.93-.72v)(1-.03A(t))+.035cos(u))sin(-.5+1.0i+.35sin(4v+i)+.10sin(19v)), max(-.10-(1.25W(.93-.72v)(1-.03A(t))+.035cos(u))cos(-.5+1.0i+.35sin(4v+i)+.10sin(19v)), 2.9c-2.66), -2.02+1.32(1-cos(pi*(.93-.72v)))+.045sin(u))", "#d0312d", { repeat: 3, fine: [10, 110], rough: 0.2 }),
      part("aorta", "Aorta", 1, pipe(AORTA, ".26"), "mix(#d8453f,#ee8a78,.5+.5sin(3u)sin(24v))", { fine: [60, 150], rough: 0.25 }),
      part("arch", "Branches of the arch", 1, "(.31+.17i+.10v(i-1)+.085cos(u), .22+.27i+.085sin(u), 2.42+.10i-.13i^2+.75v)", "#d8453f", { repeat: 3, fine: [26, 12], rough: 0.25 }),
      part("trunk", "Pulmonary artery", 1, pipe(TRUNK, "(.25-.05v)"), "mix(#3f63b8,#7f9be0,.5+.5sin(3u)sin(19v))", { fine: [60, 110], rough: 0.25, holes: [hole(FORK[0], 0.19)] }),
      part("fork", "Its right branch", 1, pipe(FORK, ".18"), "mix(#3f63b8,#7f9be0,.5+.5sin(3u)sin(19v))", { fine: [44, 90], rough: 0.25 }),
      part("svc", "Superior vena cava", 1, pipe(straight(SVC), ".24"), "mix(#3b57a6,#6f88cf,.5+.5sin(3u)sin(13v))", { fine: [44, 50], rough: 0.25 }),
      part("ivc", "Inferior vena cava", 1, pipe(straight(IVC), ".26"), "mix(#3b57a6,#6f88cf,.5+.5sin(3u)sin(13v))", { fine: [44, 50], rough: 0.25 }),
      ...VEINS.map((p, k) => part("vein" + k, "Pulmonary vein " + (k + 1), 1, pipe(straight(p), ".15"), "#d9544c", { fine: [36, 30], rough: 0.25 })),
      part("ra", "Room 1: right atrium", 2, wall(ra, 0, 0.05, 0.03, ".02"), cap("mix(#9b3b44,#cf7f7c,R(u,v))", "#5b78c9"), { ...inner, holes: [ball(V.tri), hole(SVC[0], 0.24), hole(IVC[0], 0.25)] }),
      part("rv", "Room 2: right ventricle", 2, wall(rv, 0, 0.10, 0.10, ".02"), cap("mix(#93333c,#cc7672,R(u,v))", "#5b78c9"), { ...inner, holes: [ball(V.tri), ball(V.pul)] }),
      part("la", "Room 3: left atrium", 2, wall(la, 0, 0.02, 0.03, ".02"), cap("mix(#c5544c,#eba394,R(u,v))", "#e0564f"), { ...inner, holes: [ball(V.mit), ...VEINS.map(([p]) => hole(p, 0.15))] }),
      part("lv", "Room 4: left ventricle", 2, wall(lv, 0, 0.09, 0.12, ".02"), cap(flesh, "#e0564f"), { ...inner, holes: [ball(V.mit), ball(V.aor)] }),
      ...[["tri", "Tricuspid valve"], ["mit", "Mitral valve"], ["pul", "Pulmonary valve"], ["aor", "Aortic valve"]].flatMap(([id, name]) => [
        seat("s" + id, name, V[id]),
        part("ring" + id, "Ring", 2, "((1.03+.09cos(v))cos(u), (1.03+.09cos(v))sin(u), .55sin(v))", "#ecc9ae", { parent: "s" + id, range: ["0", "2pi", "0", "2pi"], fine: [72, 20], rough: 0.3 }),
        part("leaf" + id, "Leaves", 3, leaf(id === "mit" ? 2 : 3, id === "tri" || id === "mit" ? "(1-A(t))" : "A(t)"), "mix(#fbe7d2,#eab99b,.5+.5sin(14u)v)", { parent: "s" + id, repeat: id === "mit" ? 2 : 3, range: ["0", "1", "0", "1"], fine: [40, 24], rough: 0.2 }),
      ]),
      ...[["tri", 3, "2.0"], ["mit", 2, "3.0"]].flatMap(([id, count, far]) => [
        part("cord" + id, "Strings", 4, string(count, far), "#fff3df", { parent: "s" + id, repeat: 6 * count, fine: [6, 16], rough: 0.3 }),
        part("pillar" + id, "Pillars of muscle", 4, pillar(count, far), "mix(#b04a44,#dc8d7e,.5+.5sin(5u+4v))", { parent: "s" + id, repeat: count, fine: [40, 40], rough: 0.25 }),
      ]),
      part("bluein", "Blood without oxygen, coming in", 5, cells([[-0.97, 0.2, 2.5], [-1.0, 0.15, 0.2], add(V.tri.at, V.tri.way, -0.25), joints.v]), "mix(#7a1f3a,#4a2a7a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
      part("blueout", "Blood on its way to the lungs", 5, cells([joints.v, add(V.pul.at, V.pul.way, -0.55), add(V.pul.at, V.pul.way, 0.45), on(TRUNK, 0.75)]), "mix(#7a1f3a,#4a2a7a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
      part("redin", "Blood full of oxygen", 5, cells([VEINS[0][1], la.mid, add(V.mit.at, V.mit.way, -0.2), joints.l], 0.06), "mix(#e3262e,#ff5a4a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
      part("redout", "Blood on its way to the body", 5, cells([joints.l, add(V.aor.at, V.aor.way, -0.6), add(V.aor.at, V.aor.way, 0.6), on(AORTA, 0.36)]), "mix(#e3262e,#ff5a4a,.5+.5sin(i))", { repeat: 36, fine: [28, 16], rough: 0.25 }),
    ],
    labels: [
      label("muscle", "Heart muscle", 0, [0.35, -1.34, -0.7], -120, 20, "It has its own electric spark, so it goes on beating by itself."),
      label("coronary", "Coronary artery", 0, [0.9, -1.22, -0.35], 110, -10, "The heart feeds itself first. When one of these pipes is blocked, a person has a heart attack."),
      label("svcout", "Superior vena cava", 1, [-0.96, -0.03, 2.3], -90, -10, "The big vein from the head and arms."),
      label("paout", "Pulmonary artery", 1, add(on(TRUNK, 0.45), [0, -0.24, 0]), 110, 20, "It takes blood to the lungs. It is the only artery whose blood is short of oxygen."),
      label("aortaout", "Aorta", 1, add(on(AORTA, 0.3), [0, -0.27, 0]), 60, -60, "The biggest artery, about as wide as a garden hose."),
      // the way of the blood
      label("svc", "Superior vena cava", 2, [-0.99, 0.18, 1.35], 60, 40, "Blood from the head and arms comes in here. Blood from the legs comes up through the floor behind you. It has given its oxygen away.", [-0.95, -0.2, 0.42]),
      label("ra", "Right atrium", 2, [-1.5, 0.3, 0.35], -30, -46, "Room 1. Blood from the whole body gathers here. The word atrium means hall.", [-0.8, -0.2, 0.85]),
      label("tri", "Tricuspid valve", 3, V.tri.at, 70, -50, "The first door. Tricuspid means three points: it has three leaves. When it shuts, you hear the first sound of the heartbeat, lub.", add(V.tri.at, V.tri.way, -0.62)),
      label("rv", "Right ventricle", 2, [-0.35, -0.98, -0.75], -60, -40, "Room 2. When this room squeezes, it pushes the blood up to the lungs. Its walls are thinner than those on the left, for the lungs are near.", add(joints.v, [0.05, 0.28, 0.1])),
      label("cord", "Heart strings", 4, add(V.tri.at, V.tri.way, 0.52), 80, -40, "They hold the leaves of the valve. Short pillars of muscle pull them tight just before the room squeezes.", add(V.tri.at, V.tri.way, 0.98)),
      label("septum", "Septum", 2, wallAt(rv, [0.8, 0.5, -0.1]), 50, -50, "The wall between the right and the left side. The left ventricle is behind it. No blood goes through.", add(joints.v, [-0.3, -0.15, 0.05])),
      label("pul", "Pulmonary valve", 3, V.pul.at, 70, 30, "The door to the lungs. It opens when the room squeezes and snaps shut when it rests.", add(V.pul.at, V.pul.way, -0.72)),
      label("pa", "Pulmonary artery", 2, on(TRUNK, 0.72), -60, -50, "On to the lungs. There the blood lets go of carbon dioxide and takes in oxygen.", on(TRUNK, 0.3)),
      label("vein", "Pulmonary veins", 2, VEINS[0][0], -50, -46, "Welcome back. Four veins bring the blood here from the lungs, bright red and full of oxygen.", add(la.mid, [-0.32, -0.1, -0.05])),
      label("la", "Left atrium", 2, wallAt(la, [-0.2, 0.9, 0.35]), -50, -40, "Room 3. A small room with smooth walls.", add(la.mid, [0.2, -0.32, -0.08])),
      label("mit", "Mitral valve", 3, V.mit.at, 80, -40, "It has two leaves and is named after the pointed hat of a bishop, a mitre.", add(V.mit.at, V.mit.way, -0.6)),
      label("lv", "Left ventricle", 2, wallAt(lv, [0.75, 0.4, -0.55]), -70, -40, "Room 4, the strongest. Its wall is about three times as thick as the one on the right, because it pushes blood round the whole body.", add(joints.l, [-0.2, -0.12, 0.2])),
      label("aor", "Aortic valve", 3, V.aor.at, 70, 40, "The last door. When it shuts, you hear the second sound of the heartbeat, dub.", add(V.aor.at, V.aor.way, -0.75)),
      label("aorta", "Aorta", 2, on(AORTA, 0.33), 70, -20, "Out to the body, faster than you can walk. Pipes branch off to the head and arms, and the rest goes down to the legs.", on(AORTA, 0.1)),
    ],
  };
}
