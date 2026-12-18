/* PICTURE MAPS: things worth making, each as a finished model the page can draw whole, pulled
   apart, or half built. They are there to be followed or not: nothing on the bench depends on
   them. Nothing here knows about the screen.

   pieces: card to cut, with the plan of each. model(): the finished thing, standing on the table,
   its ids being the names used below. map: numbered parts, where they go. steps: one way to
   build it, `show` what is there by then, `done(look)` whether the bench has got that far. */
import { FLIP, HALF, card, part, wire } from "./kit.js";
import { MORE } from "./shelf.js";
import { STILL, about, meshes, sizes, roundOf, threaded, touch } from "./world.js";
import { holds } from "./tapes.js";

const truckPieces = {
  chassis: { name: "Chassis", plan: { w: 17, d: 6.4 } },
  bed: { name: "Load bed", plan: { w: 9.4, d: 5.4, h: 2.6, net: true } },
  cab: { name: "Cab", plan: { w: 4.6, d: 6, h: 4.8, net: true } },
  wheels: { name: "Wheels", plan: { r: 1.9, two: true }, count: 4 },
};
const cranePieces = {
  base: { name: "Base", plan: { w: 15, d: 12 } },
  tower: { name: "Tower", plan: { w: 4, h: 14, tube: true } },
  jib: { name: "Arm", plan: { w: 17, d: 5, h: 1.4, net: true } },
  discs: { name: "Turntable discs", plan: { r: 3.6, two: true }, count: 2 },
  tray: { name: "Tray for weights", plan: { w: 3.5, d: 4, h: 1.2, net: true } },
};

const robotPieces = {
  base: { name: "Base", plan: { w: 14, d: 8 } },
  wheels: { name: "Wheels", plan: { r: 3, two: true }, count: 2 },
  head: { name: "Head", plan: { w: 4.4, d: 6, h: 4, net: true } },
};
const dronePieces = {
  arms: { name: "Arms", plan: { w: 18, d: 2.2 }, count: 2 },
};

/** Does a piece on the bench fit a plan? */
export function fits(piece, plan) {
  if (plan.two) { const r = roundOf({ kind: "card", piece }); return !!r && Math.abs(r.r - plan.r) < 0.3; }
  const n = plan.tube ? 4 : plan.net ? 5 : 1, want = plan.tube ? [plan.w, plan.h] : [plan.w, plan.d], got = sizes(piece), near = (a, b) => Math.abs(a - b) < 0.45;
  return piece.faces.length === n && ((near(got[0], want[0]) && near(got[1], want[1])) || (near(got[1], want[0]) && near(got[0], want[1])));
}
/* questions a step asks of the bench */
export function looker(w, pieces) {
  const all = (kind) => w.items.filter((t) => t.kind === kind && (t.p || kind === "wire" || kind === "string")), cards = (name) => w.items.filter((t) => t.kind === "card" && fits(t.piece, pieces[name].plan));
  const pick = (x) => (pieces[x] ? cards(x) : all(x));
  const tied = (a, b, k) => w.joints.some((j) => (!k || (k === "bolt" ? j.k === k : j.k !== "bolt")) && holds(w, j) && ((a.id === j.a && b.id === j.b) || (a.id === j.b && b.id === j.a)));
  return {
    n: (x) => pick(x).length,
    fixed: (x, y, k) => { let n = 0; for (const a of pick(x)) if (pick(y).some((b) => b !== a && tied(a, b, k))) n++; return n; },
    holed: (x) => cards(x).filter((t) => t.piece.holes.length).length, tyres: () => w.items.filter((t) => t.tyre).length,
    folded: (x) => cards(x).some((t) => t.up.every(Boolean)),
    on: (x, rod) => { const r = threaded(w); let n = 0; for (const a of pick(x)) if (r.some((q) => q.on === a.id && w.items.find((t) => t.id === q.rod).kind === rod)) n++; return n; },
    in: (rod, x) => { const r = threaded(w), ok = new Set(pick(x).map((t) => t.id)); return new Set(r.filter((q) => ok.has(q.on) && w.items.find((t) => t.id === q.rod).kind === rod).map((q) => q.rod)).size; },
    meet: (n = 1) => meshes(w).filter((m) => Math.abs(m.gap) < 0.13).length >= n, // pairs of gears, tooth to tooth
    near: (x, y) => pick(x).some((a) => pick(y).some((b) => a !== b && touch(a, b).length)),
    wired: (n) => w.items.filter((t) => t.kind === "wire" && t.ends.every((e) => e.t) && t.bare.every(Boolean)).length >= n,
    strung: () => w.items.some((t) => t.kind === "string"),
    done: (id) => w.badge?.kind === id,
  };
}

const TRUCK = {
  id: "truck", title: "Cardboard truck", does: "Two axles, gears and a motor. It carries a load over bumps and up a ramp.", tag: "truck",
  svg: `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M3 12h25v15H3z" fill="#c9995f" stroke="#8a5f33" stroke-width="2"/><path d="M31 8h10l4 9v10H31z" fill="#dfb783" stroke="#8a5f33" stroke-width="2" stroke-linejoin="round"/><path d="M34 11h6l3 6h-9z" fill="#9fd8f0"/><path d="M3 27h42v3H3z" fill="#8a5f33"/><circle cx="12" cy="31" r="5.5" fill="#c9995f" stroke="#2a2723" stroke-width="2"/><circle cx="37" cy="31" r="5.5" fill="#c9995f" stroke="#2a2723" stroke-width="2"/><circle cx="12" cy="31" r="1.4" fill="#2a2723"/><circle cx="37" cy="31" r="1.4" fill="#2a2723"/></svg>`,
  pieces: truckPieces,
  needs: "2 straws, 2 skewers, 4 rubber bands for tyres, a motor, gears with 8 and 24 teeth, a battery, a switch and 3 wires",
  model() {
    const y = 2.36, a = y - 0.45, P = truckPieces, W = P.wheels.plan, lie = about([1, 0, 0], HALF), wheel = (n, x, z) => card(`wheel${n}`, W, [x, a, z], lie, { hole: true, tyre: true });
    return {
      items: [
        card("chassis", P.chassis.plan, [0, y, 0]), card("bed", P.bed.plan, [-3.5, y + 0.3, 0]), card("cab", P.cab.plan, [5.5, y + 0.15 + 4.8, 0], FLIP),
        part("straw0", "straw", [-5.5, a, 0]), part("straw1", "straw", [5.5, a, 0]), part("axle0", "skewer", [-5.5, a, 0]), part("axle1", "skewer", [5.5, a, 0]),
        wheel(0, -5.5, -4.25), wheel(1, -5.5, 4.25), wheel(2, 5.5, -4.25), wheel(3, 5.5, 4.25),
        part("motor", "motor", [-5.5 + Math.sqrt(1.6 ** 2 - 0.72 ** 2), y - 0.15 - 1.02, 1], FLIP), part("small", "gear8", [-5.5 + Math.sqrt(1.6 ** 2 - 0.72 ** 2), y - 1.17, 3.5]), part("big", "gear24", [-5.5, a, 3.5]),
        part("battery", "battery", [1, y - 0.15 - 0.78, -0.5], FLIP), part("switch", "switch", [1, y - 0.15 - 0.28, 2], FLIP),
        wire("w1", "#d62828", ["battery", "p"], ["switch", "b"]), wire("w2", "#f2b705", ["switch", "a"], ["motor", "r"]), wire("w3", "#232126", ["motor", "k"], ["battery", "n"]),
      ],
      joints: [
        ...["straw0", "straw1"].map((s) => ({ a: s, b: "chassis", k: "glue", at: [[0, 0.28, -2], [0, 0.28, 0], [0, 0.28, 2]] })),
        { a: "motor", b: "chassis", k: "screw", at: [[0, -0.9, 1.72], [0, -0.9, -2.07]] }, { a: "battery", b: "chassis", k: "glue", at: [[2, -0.75, 0], [-1.6, -0.75, 0]] }, { a: "switch", b: "chassis", k: "glue", at: [[0.8, -0.3, 0]] },
        { a: "bed", b: "chassis", k: "glue", at: [[-4, -0.15, -2.3], [4, -0.15, -2.3], [-4, -0.15, 2.3], [4, -0.15, 2.3]] }, { a: "cab", b: "chassis", k: "glue", at: [[-2.2, 4.8, -2.8], [2.2, 4.8, -2.8], [-2.2, 4.8, 2.8], [2.2, 4.8, 2.8]] },
      ],
    };
  },
  /* pulled apart: how far each thing is drawn from its place */
  apart: { bed: [-1, 4.5, 0], cab: [1.5, 3.5, 0], straw0: [-2, -5, 0], straw1: [2.5, -5, 0], axle0: [-2, -5, -6], axle1: [2.5, -5, -6], wheel0: [-2, -5, -9], wheel1: [-2, -5, 3.5], wheel2: [2.5, -5, -9], wheel3: [2.5, -5, 3.5], motor: [1.2, -5, -5], small: [1.2, -5, -13], big: [-2, -5, -10.5], battery: [-0.5, -3.6, -1], switch: [1.5, -5.5, -7] },
  map: [
    { of: "chassis", name: "Chassis", where: "A flat piece, 17 by 6.4 cm." },
    { of: "straw1", name: "2 straws", where: "Glued underneath, 5.5 cm each way from the middle." },
    { of: "axle1", name: "2 skewers", where: "One through each straw, with no glue: they must turn." },
    { of: "wheel2", name: "4 wheels", where: "Rounds of 1.9 cm, a hole in the middle, a rubber band for a tyre." },
    { of: "motor", name: "Motor", where: "Screwed on underneath, beside the back axle, its shaft along it." },
    { of: "small", name: "Gear, 8 teeth", where: "On the end of the motor's shaft." },
    { of: "big", name: "Gear, 24 teeth", where: "On the back axle, clear of the chassis, meeting the small one." },
    { of: "battery", name: "Battery", where: "Glued underneath, in the middle." },
    { of: "switch", name: "Switch", where: "Beside the battery." },
    { of: "bed", name: "Load bed", where: "On top, 3.5 cm from the middle, at the motor's end." },
    { of: "cab", name: "Cab", where: "On top, open side down, 5.5 cm from the middle, away from the motor." },
  ],
  steps: [
    { say: "Cut the chassis: a rectangle 17 by 6.4 cm. Lay it on the table.", show: ["chassis"], done: (b) => b.n("chassis") > 0 },
    { say: "Lay a straw across it 5.5 cm each way from the middle. Put two or three blobs of glue along each one.", under: true, show: ["straw0", "straw1"], done: (b) => b.fixed("straw", "chassis", "glue") > 1 },
    { say: "Slide a skewer through each straw. No glue here: they have to turn.", under: true, show: ["axle0", "axle1"], done: (b) => b.in("skewer", "straw") > 1 },
    { say: "Cut four rounds with a radius of 1.9 cm. Punch each one in the middle, stretch a rubber band round it, and push it onto the end of an axle.", under: true, show: ["wheel0", "wheel1", "wheel2", "wheel3"], done: (b) => b.on("wheels", "skewer") > 3 && b.tyres() > 3 },
    { say: "Push the 24-tooth gear onto the back axle, between the wheel and the edge of the chassis. It must not touch the card, or it cannot turn.", under: true, show: ["big"], done: (b) => b.on("gear24", "skewer") > 0 },
    { say: "Push the 8-tooth gear onto the motor's shaft. Put the motor beside the back axle, where the two gears meet, and screw it down.", under: true, show: ["motor", "small"], done: (b) => b.on("gear8", "motor") > 0 && b.fixed("motor", "chassis") > 0 && b.meet() },
    { say: "Glue the battery and the switch to the middle of the chassis.", under: true, show: ["battery", "switch"], done: (b) => b.fixed("battery", "chassis") > 0 && b.fixed("switch", "chassis") > 0 },
    { say: "Strip both ends of three wires. Join the battery's + to the switch, the switch to the motor's red tag, and the motor's black tag back to the battery's −.", under: true, show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Turn the truck over onto its wheels. Cut the load bed, fold its four sides up, and glue it on 3.5 cm from the middle, toward the end with the motor under it.", show: ["bed"], done: (b) => b.folded("bed") && b.fixed("bed", "chassis") > 0 },
    { say: "Cut and fold the cab. Tip it over so that its open side is down, and glue it on 5.5 cm from the middle, at the other end from the motor.", show: ["cab"], done: (b) => b.folded("cab") && b.fixed("cab", "chassis") > 0 },
    { say: "Press the play key, turn the truck's own key and drive it over every hurdle to the finish.", show: [], done: (b) => b.done("truck") },
  ],
};

const CRANE = {
  id: "crane", title: "Cardboard crane", does: "A tower that turns, with a motor to wind the string. It lifts a crate and sets it down somewhere else.", tag: "crane",
  svg: `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M8 34h18v4H8z" fill="#8a5f33"/><path d="M14 12h6v22h-6z" fill="#dfb783" stroke="#8a5f33" stroke-width="2"/><path d="M14 33l6-7-6-7 6-7" fill="none" stroke="#8a5f33" stroke-width="1.4"/><path d="M3 7h41v5H3z" fill="#c9995f" stroke="#8a5f33" stroke-width="2"/><path d="M39 12v11" stroke="#2a2723" stroke-width="1.6"/><path d="M39 23a2.6 2.6 0 1 1-2.6 2.6" fill="none" stroke="#d62828" stroke-width="2"/><path d="M5 2h7v5H5z" fill="#868e96"/></svg>`,
  pieces: cranePieces,
  needs: "a bolt, a motor, a spool, a pulley, a hook, string, a battery, an up-and-down switch, 4 wires and some weights",
  model() {
    const P = cranePieces, top = 0.9 + 14 + 0.3, D = P.discs.plan;
    return {
      items: [
        card("base", P.base.plan, [0, 0.15, 0]), card("disc0", D, [0, 0.45, 0], STILL, { hole: true }), card("disc1", D, [0, 0.75, 0], STILL, { hole: true }),
        card("tower", P.tower.plan, [0, 7.9, 2], about([1, 0, 0], -HALF)), card("jib", P.jib.plan, [3.5, top - 0.15, 0], FLIP), card("tray", P.tray.plan, [-3, top + 0.15, 0]),
        part("motor", "motor", [0.5, top + 1.02, 0]), part("spool", "spool", [0.5, top + 1.02, 2.2]), part("pulley", "pulley", [11.5, top + 0.15, 2]), part("hook", "hook", [13.65, 9, 2]),
        part("battery", "battery", [4.5, top + 0.78, 0]), part("rocker", "rocker", [8.5, top + 0.3, -0.5]), part("coin0", "coin", [-3, top + 0.46, -0.9]), part("coin1", "coin", [-3, top + 0.46, 0.9]),
        { id: "string", kind: "string", path: ["spool", "pulley", "hook"], drop: 6 },
        wire("w1", "#d62828", ["battery", "p"], ["rocker", "a"]), wire("w2", "#232126", ["battery", "n"], ["rocker", "b"]), wire("w3", "#f2b705", ["rocker", "c"], ["motor", "r"]), wire("w4", "#1c6fd1", ["rocker", "d"], ["motor", "k"]),
      ],
      joints: [
        { a: "disc0", b: "base", k: "glue", at: [[3.6, 0, 0], [-1.8, 0, 3.1], [-1.8, 0, -3.1]] }, { a: "disc1", b: "disc0", k: "bolt", at: [[0, -0.15, 0]] },
        { a: "tower", b: "disc1", k: "glue", at: [[-2, 0.1, -7], [2, 0.1, -7], [-2, 4, -7], [2, 4, -7]] }, { a: "jib", b: "tower", k: "glue", at: [[1.5, 0.2, -2.1], [5.5, 0.2, -2.1], [1.5, 0.2, 2.1], [5.5, 0.2, 2.1]] },
        { a: "motor", b: "jib", k: "screw", at: [[0, -0.9, 1.72], [0, -0.9, -2.07]] }, { a: "pulley", b: "jib", k: "screw", at: [[-1.1, 0.15, 0.3], [-1.1, 0.15, -0.3]] }, { a: "tray", b: "jib", k: "glue", at: [[-1.7, -0.1, -2], [1.7, -0.1, 2]] },
        { a: "battery", b: "jib", k: "glue", at: [[-2, -0.75, 1.2], [2, -0.75, 1.2]] }, { a: "rocker", b: "jib", k: "glue", at: [[0, -0.3, 0.7]] },
      ],
    };
  },
  apart: { disc0: [0, 2.2, 0], disc1: [0, 4.6, 0], tower: [0, 7.2, 0], jib: [0, 10, 0], tray: [0, 15.5, 0], coin0: [0, 18, 0], coin1: [0, 18, 0], motor: [0, 13.5, 0], spool: [0, 13.5, 2.5], battery: [0, 13.5, 0], rocker: [0, 13.5, 0], pulley: [0, 12.5, 0], hook: [0, 9, 0] },
  map: [
    { of: "base", name: "Base", where: "A flat piece, 15 by 12 cm. The wider it is, the harder to tip." },
    { of: "disc0", name: "Lower disc", where: "Radius 3.6 cm with a hole in the middle, glued to the base." },
    { of: "disc1", name: "Upper disc", where: "The same again, held to the lower one by a bolt and no glue, so that it turns." },
    { of: "tower", name: "Tower", where: "Four panels, 4 by 14 cm, folded into a tube and glued on end." },
    { of: "jib", name: "Arm", where: "17 by 5 cm, sides folded, open side down, 3.5 cm ahead of the tower." },
    { of: "tray", name: "Tray", where: "Behind the tower, to hold the weights that balance the load." },
    { of: "motor", name: "Motor", where: "Screwed to the top of the arm, over the tower." },
    { of: "spool", name: "Spool", where: "On the motor's shaft. The string winds round it." },
    { of: "battery", name: "Battery", where: "On the arm." },
    { of: "rocker", name: "Up-and-down switch", where: "Beside the battery. It turns the current round." },
    { of: "pulley", name: "Pulley", where: "At the far end of the arm, its wheel sticking out." },
    { of: "hook", name: "Hook", where: "The string goes from the spool, over the pulley and down to it." },
  ],
  steps: [
    { say: "Cut the base: a rectangle 15 by 12 cm.", show: ["base"], done: (b) => b.n("base") > 0 },
    { say: "Cut two discs with a radius of 3.6 cm and punch each in the middle. Glue one to the middle of the base.", show: ["disc0"], done: (b) => b.holed("discs") > 1 && b.fixed("discs", "base", "glue") > 0 },
    { say: "Lay the other disc on top, hole over hole, and put a bolt through them with the spanner. No glue: it has to turn.", show: ["disc1"], done: (b) => b.fixed("discs", "discs", "bolt") > 0 },
    { say: "Cut the tower, fold it round into a tube, stand it on end in the middle of the disc and glue it.", show: ["tower"], done: (b) => b.folded("tower") && b.fixed("tower", "discs", "glue") > 0 },
    { say: "Cut the arm and fold its sides. Tip it over so that the open side is down, put it on the tower 3.5 cm ahead of the middle, and glue it.", show: ["jib"], done: (b) => b.folded("jib") && b.fixed("jib", "tower", "glue") > 0 },
    { say: "Screw the motor to the arm and push the spool onto its shaft.", show: ["motor", "spool"], done: (b) => b.on("spool", "motor") > 0 && b.fixed("motor", "jib") > 0 },
    { say: "Fix the pulley at the far end, with its wheel sticking out over the edge.", show: ["pulley"], done: (b) => b.fixed("pulley", "jib") > 0 },
    { say: "Take the string. Tap the spool, then the pulley, then the hook.", show: ["string", "hook"], done: (b) => b.strung() },
    { say: "Glue the battery and the up-and-down switch to the arm.", show: ["battery", "rocker"], done: (b) => b.fixed("battery", "jib") > 0 && b.fixed("rocker", "jib") > 0 },
    { say: "Strip four wires. Join the battery's + and − to one side of the switch, and the other side to the motor's two tags.", show: ["w1", "w2", "w3", "w4"], done: (b) => b.wired(4) },
    { say: "Cut and fold the tray, glue it behind the tower, and put some weights in it.", show: ["tray", "coin0", "coin1"], done: (b) => b.folded("tray") && b.fixed("tray", "jib") > 0 },
    { say: "Press the play key. Lower the hook to the crate, lift it, and do every job on the list.", show: [], done: (b) => b.done("crane") },
  ],
};
const ROBOT = {
  id: "robot", title: "Programmed robot", does: "Two motors, one for each side, and a board that follows your program. It finds its way through a maze.", tag: "robot",
  svg: `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M24 2v5" stroke="#2a2723" stroke-width="2"/><circle cx="24" cy="3" r="2" fill="#d62828"/><path d="M13 7h22v15H13z" fill="#dfb783" stroke="#8a5f33" stroke-width="2"/><circle cx="19" cy="14" r="3" fill="#fff" stroke="#2a2723" stroke-width="1.6"/><circle cx="29" cy="14" r="3" fill="#fff" stroke="#2a2723" stroke-width="1.6"/><path d="M7 24h34v5H7z" fill="#c9995f" stroke="#8a5f33" stroke-width="2"/><circle cx="14" cy="31" r="7" fill="#c9995f" stroke="#2a2723" stroke-width="2.4"/><circle cx="14" cy="31" r="1.5" fill="#2a2723"/><circle cx="36" cy="34" r="3.5" fill="#adb5bd" stroke="#2a2723" stroke-width="1.6"/></svg>`,
  pieces: robotPieces,
  needs: "2 geared motors, a caster, a robot board, 2 rubber bands for tyres, a battery, a switch and 7 wires",
  model() {
    const P = robotPieces, y = 4.05, under = y - 0.15 - 0.9, back = about([1, 0, 0], Math.PI), lie = about([1, 0, 0], HALF), wheel = (id, z) => card(id, P.wheels.plan, [-2.5, under, z], lie, { hole: true, tyre: true });
    return {
      items: [
        card("base", P.base.plan, [0, y, 0]), part("motorL", "geared", [-4.2, under, 2.8], FLIP), part("motorR", "geared", [-0.8, under, -2.8], back),
        wheel("wheelL", 4.45), wheel("wheelR", -4.45), part("caster", "caster", [5, y - 0.15 - 1.95, 0], FLIP),
        part("battery", "battery", [0.9, y + 0.15 + 0.78, -2.5]), part("switch", "switch", [0.9, y + 0.15 + 0.28, 2.6]), part("board", "driver", [5.2, y + 0.3, 0]), card("head", P.head.plan, [-4.6, y + 0.15 + 4, 0], FLIP),
        wire("w1", "#d62828", ["battery", "p"], ["switch", "b"]), wire("w2", "#d62828", ["switch", "a"], ["board", "p"]), wire("w3", "#232126", ["battery", "n"], ["board", "n"]),
        wire("w4", "#f2b705", ["board", "l1"], ["motorL", "r"]), wire("w5", "#1c6fd1", ["board", "l2"], ["motorL", "k"]), wire("w6", "#f2b705", ["board", "r1"], ["motorR", "k"]), wire("w7", "#1c6fd1", ["board", "r2"], ["motorR", "r"]),
      ],
      joints: [
        ...["motorL", "motorR"].map((a) => ({ a, b: "base", k: "glue", at: [[-1.8, -0.9, 0], [1.8, -0.9, 0]] })), { a: "caster", b: "base", k: "glue", at: [[0.6, -1.95, 0.6], [-0.6, -1.95, -0.6]] },
        { a: "battery", b: "base", k: "glue", at: [[-2, -0.75, 1.2], [2, -0.75, 1.2]] }, { a: "switch", b: "base", k: "glue", at: [[0.8, -0.3, 0]] }, { a: "board", b: "base", k: "glue", at: [[-1.5, -0.15, 1.8], [-1.5, -0.15, -1.8]] }, { a: "head", b: "base", k: "glue", at: [[2.1, 4, -2.8], [2.1, 4, 2.8], [-2.1, 4, 0]] },
      ],
    };
  },
  apart: { motorL: [0, -4, 2], motorR: [0, -4, -3], wheelL: [0, -4, 5.5], wheelR: [0, -4, -6.5], caster: [2.5, -4.5, 0], battery: [0, 4, -1], switch: [0, 4, 1.5], board: [2, 4, 0], head: [-2, 5, 0] },
  map: [
    { of: "base", name: "Base", where: "A flat piece, 14 by 8 cm." },
    { of: "motorL", name: "Left geared motor", where: "Glued underneath, its shaft out to the left, 2.5 cm behind the middle." },
    { of: "motorR", name: "Right geared motor", where: "The same on the right. It faces the other way, so its two wires are changed over." },
    { of: "wheelR", name: "2 wheels", where: "Rounds of 3 cm, a hole in the middle, a rubber band for a tyre, straight onto the motors' shafts." },
    { of: "caster", name: "Caster", where: "Glued underneath at the front. It only holds that end up, and slides any way." },
    { of: "battery", name: "Battery", where: "On top." },
    { of: "switch", name: "Switch", where: "On top, between the battery's + and the board." },
    { of: "board", name: "Robot board", where: "On top, its arrow to the front. It sends current to each motor, either way round." },
    { of: "head", name: "Head", where: "On top at the back, open side down." },
  ],
  steps: [
    { say: "Cut the base: a rectangle 14 by 8 cm. Lay it on the table.", show: ["base"], done: (b) => b.n("base") > 0 },
    { say: "Glue the two geared motors on it, with one shaft out to each side, 2.5 cm from the middle.", under: true, show: ["motorL", "motorR"], done: (b) => b.fixed("geared", "base", "glue") > 1 },
    { say: "Cut two rounds with a radius of 3 cm. Set the compass once for both. Punch each in the middle, stretch a rubber band round it, and push it onto a motor's shaft.", under: true, show: ["wheelL", "wheelR"], done: (b) => b.on("wheels", "geared") > 1 && b.tyres() > 1 },
    { say: "Glue the caster at the other end, in the middle.", under: true, show: ["caster"], done: (b) => b.fixed("caster", "base", "glue") > 0 },
    { say: "Turn it over onto its wheels. Glue the robot board on at the caster's end, its arrow pointing that way.", show: ["board"], done: (b) => b.fixed("driver", "base") > 0 },
    { say: "Glue the battery and the switch on behind it.", show: ["battery", "switch"], done: (b) => b.fixed("battery", "base") > 0 && b.fixed("switch", "base") > 0 },
    { say: "Strip three wires. Battery + to the switch, the switch to the board's +, and battery − to the board's −.", show: ["w1", "w2", "w3"], done: (b) => b.wired(3) },
    { say: "Four more wires. Left side + to the left motor's red tag and − to its black one. On the right side it is the other way about: + to black, − to red.", show: ["w4", "w5", "w6", "w7"], done: (b) => b.wired(7) },
    { say: "Cut and fold the head, tip it over, and glue it on at the back.", show: ["head"], done: (b) => b.folded("head") && b.fixed("head", "base") > 0 },
    { say: "Write its program: press the chip key for the code sheet, and snap together forward, turn and if there is a wall (or type it in Python). Then press the play key and run it to each pad in turn.", show: [], done: (b) => b.done("robot") },
  ],
};

const CORNER = 6; // how far each drone motor is from the middle, along and across
const DRONE = {
  id: "drone", title: "Cardboard drone", does: "Four motors, four propellers and a flight board that keeps it level. It flies through hoops.", tag: "drone",
  svg: `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M10 12l28 18M38 12L10 30" stroke="#8a5f33" stroke-width="5"/><path d="M10 12l28 18M38 12L10 30" stroke="#c9995f" stroke-width="2.5"/><path d="M17 15h14v12H17z" fill="#2f7d3b" stroke="#17301a" stroke-width="1.6"/><path d="M21 21h6M25 18l3 3-3 3" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M1 10h18M29 10h18" stroke="#f76707" stroke-width="3" stroke-linecap="round"/><path d="M1 31h18M29 31h18" stroke="#2a2723" stroke-width="3" stroke-linecap="round"/></svg>`,
  pieces: dronePieces,
  needs: "4 drone motors, 2 orange and 2 black propellers, a flight board, a battery and 6 wires",
  model() {
    const P = dronePieces, y0 = 1.56 + 0.15, up = about([1, 0, 0], -HALF), spot = { A: [1, 1, 0], B: [1, -1, 1], C: [-1, -1, 0], D: [-1, 1, 1] }; // (B and D are on the upper arm)
    return {
      items: [
        part("battery", "battery", [0.15, 0.78, 0], FLIP), card("arm0", P.arms.plan, [0, y0, 0], about([0, 1, 0], -Math.PI / 4)), card("arm1", P.arms.plan, [0, y0 + 0.3, 0], about([0, 1, 0], Math.PI / 4)), part("board", "pilot", [0, y0 + 0.6, 0]),
        ...Object.entries(spot).flatMap(([c, [x, z, top]]) => { const y = y0 + (top ? 0.3 : 0) + 0.15 + 1; return [part(`motor${c}`, "mini", [x * CORNER, y, z * CORNER], up), part(`prop${c}`, top ? "prop2" : "prop", [x * CORNER, y + 1.4, z * CORNER], up)]; }),
        wire("w1", "#d62828", ["battery", "p"], ["board", "p"]), wire("w2", "#232126", ["battery", "n"], ["board", "n"]),
        ...["A", "B", "C", "D"].map((c, i) => wire(`w${i + 3}`, ["#f2b705", "#1c6fd1", "#f2b705", "#1c6fd1"][i], ["board", c.toLowerCase()], [`motor${c}`, "j"])),
      ],
      joints: [
        { a: "battery", b: "arm0", k: "glue", at: [[0.8, -0.78, 0.8], [-0.8, -0.78, -0.8]] }, { a: "arm1", b: "arm0", k: "glue", at: [[0.9, -0.15, 0], [-0.9, -0.15, 0]] }, { a: "board", b: "arm1", k: "glue", at: [[0.7, -0.15, -0.7], [-0.7, -0.15, 0.7]] },
        ...Object.entries(spot).map(([c, [, , top]]) => ({ a: `motor${c}`, b: top ? "arm1" : "arm0", k: "glue", at: [[0.45, 0, -1], [-0.45, 0, -1]] })),
      ],
    };
  },
  apart: { battery: [0, -4, 0], arm1: [0, 2.5, 0], board: [0, 6, 0], motorA: [0, 5, 0], motorB: [0, 5, 0], motorC: [0, 5, 0], motorD: [0, 5, 0], propA: [0, 8, 0], propB: [0, 8, 0], propC: [0, 8, 0], propD: [0, 8, 0] },
  map: [
    { of: "arm0", name: "2 arms", where: "Flat strips, 18 by 2.2 cm, crossed in the middle and glued." },
    { of: "battery", name: "Battery", where: "Glued underneath, right in the middle. It is the heaviest part, so it decides the balance." },
    { of: "board", name: "Flight board", where: "On top of the crossing, its arrow to the front, between two arms." },
    { of: "motorB", name: "4 drone motors", where: "Standing up, one at each end of the arms." },
    { of: "propA", name: "2 orange propellers", where: "Front left (A) and back right (C)." },
    { of: "propD", name: "2 black propellers", where: "Front right (B) and back left (D). They are shaped the other way round." },
  ],
  steps: [
    { say: "Cut two strips, 18 by 2.2 cm. Keep them narrow: every gram has to be lifted.", show: ["arm0", "arm1"], done: (b) => b.n("arms") > 1 },
    { say: "Cross them in the middle, square to each other, and glue them.", show: ["arm0", "arm1"], done: (b) => b.fixed("arms", "arms", "glue") > 0 },
    { say: "Glue the flight board on the crossing. Its arrow points between two arms: that is the front.", show: ["board"], done: (b) => b.fixed("pilot", "arms", "glue") > 0 },
    { say: "Stand a drone motor at each of the four ends, and glue it.", show: ["motorA", "motorB", "motorC", "motorD"], done: (b) => b.fixed("mini", "arms", "glue") > 3 },
    { say: "Push the propellers on. Orange at the front left and back right, black at the front right and back left.", show: ["propA", "propB", "propC", "propD"], done: (b) => b.on("prop", "mini") > 1 && b.on("prop2", "mini") > 1 },
    { say: "Turn it over and glue the battery to the middle, underneath.", under: true, show: ["battery"], done: (b) => b.fixed("battery", "arms", "glue") > 0 },
    { say: "Strip six wires. Battery + to the board's +, and − to −. Then socket A to the front left motor, B to the front right, C to the back right and D to the back left.", show: ["w1", "w2", "w3", "w4", "w5", "w6"], done: (b) => b.wired(6) },
    { say: "Press the play key. Switch it on and push the left stick up.", show: [], done: (b) => b.done("drone") },
  ],
};
/* the same robot, with a distance sensor at the front on pin 6: its mazes are new every run, so it has to feel its way */
const SEEKER = {
  id: "seeker", grade: "10", tag: "seeker", title: "Sensor robot", does: "The programmed robot with a distance sensor at the front. Every run is a new maze, so it has to feel its way out.",
  svg: ROBOT.svg,
  pieces: { base: robotPieces.base, wheels: robotPieces.wheels },
  needs: "2 geared motors, a caster, a robot board, a distance sensor, 2 rubber bands for tyres, a battery, a switch and 10 wires",
  model() {
    const w = ROBOT.model(), y = 4.05;
    w.items = w.items.filter((t) => t.id !== "head");
    w.joints = w.joints.filter((j) => j.a !== "head");
    w.items.push(part("eye", "eye", [6.9, y + 0.15 + 1, 0]), wire("w8", "#d62828", ["eye", "p"], ["board", "p"]), wire("w9", "#232126", ["eye", "n"], ["board", "n"]), wire("w10", "#f8f9fa", ["eye", "s"], ["board", "s6"]));
    w.joints.push({ a: "eye", b: "base", k: "glue", at: [[0, -1, 1.6], [0, -1, -1.6]] });
    return w;
  },
  apart: { ...ROBOT.apart, head: undefined, eye: [3, 4, 0] },
  map: [...ROBOT.map.filter((q) => q.of !== "head"), { of: "eye", name: "Distance sensor", where: "Standing on the front edge, its two eyes looking forward. It times an echo off whatever is ahead." }],
  steps: [
    ...ROBOT.steps.slice(0, 8),
    { say: "Stand the distance sensor on the front edge, its two eyes looking forward, and glue it.", show: ["eye"], done: (b) => b.fixed("eye", "base") > 0 },
    { say: "Three more wires. The sensor's + to the board's +, its − to the board's −, and its signal to the board's pin 6.", show: ["w8", "w9", "w10"], done: (b) => b.wired(10) },
    { say: "Write its program, by its pins: 2 and 3 drive the left motor, 4 and 5 the right one, and pin 6 says if there is a wall ahead. Each run is a new maze, so times learnt for one maze will not do. Then press the play key and get out of three mazes in a row.", show: [], done: (b) => b.done("seeker") },
  ],
};
delete SEEKER.apart.head;

/** The school years, as bands: what is asked of the hands and the head grows with them. */
export const GRADES = [
  { id: "1", name: "1–3", about: "Card and glue" }, { id: "4", name: "4–6", about: "Folding, bulbs and motors" },
  { id: "7", name: "7–9", about: "Gears, loads and balance" }, { id: "10", name: "10–12", about: "Gearboxes, programs and flight" },
];
Object.assign(TRUCK, { grade: "7" }); Object.assign(CRANE, { grade: "7" }); Object.assign(ROBOT, { grade: "7" }); Object.assign(DRONE, { grade: "10" });
export const PROJECTS = [TRUCK, CRANE, ROBOT, DRONE, ...MORE, SEEKER];
