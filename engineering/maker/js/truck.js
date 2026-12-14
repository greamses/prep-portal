/* THE CARDBOARD TRUCK, without its looks: the pieces and their outlines, the steps of the
   build, what is joined to what, and how it drives. Nothing here knows about the screen, so
   it can all be checked in node. Lengths are centimetres, masses kilograms. */
import { simulate, setSupplies } from "../../circuit-bench/js/circuit.js";
import { CARD } from "./cut.js";

export const WHEEL = 1.9;

/* ── the pieces ──────────────────────────────────────────────────
   A box is cut flat, as a net: its middle (w along, d across) and four sides (h) to fold up. */
const box = (w, d, h) => ({ w, d, h, net: true });
export const PIECES = {
  chassis: { w: 17, d: 6.4 },
  bed: box(9.4, 6, 2.6),
  cab: box(4.6, 6, 4.8),
  wheels: { r: WHEEL, two: true },
  fin: { w: 6.5, h: 4, foot: 3, free: true }, // a shape of your own
};

/* ── where everything goes, on the truck ─────────────────────────
   x runs to the front, y up, z to the right-hand side; y = 0 is the middle of the chassis. */
export const AXLE = { x: [-5.5, 5.5], y: -CARD / 2 - 0.3, half: 4.5 };
export const MOTOR = { x: -4.06, y: -1.15, z: 1.2 };
export const GEARS = { // both pairs are the same distance apart, so either fits
  fast: { motor: 16, axle: 16, ratio: 1, name: "16 and 16 teeth", what: "fast, but weak" },
  strong: { motor: 8, axle: 24, ratio: 3, name: "8 and 24 teeth", what: "three times slower, and three times stronger" },
};
export const toothR = (n) => n * 0.05;
export const PLACES = {
  straw0: [AXLE.x[0], AXLE.y, 0], straw1: [AXLE.x[1], AXLE.y, 0],
  axle0: [AXLE.x[0], AXLE.y, 0], axle1: [AXLE.x[1], AXLE.y, 0],
  wheel0: [AXLE.x[0], AXLE.y, -4.15], wheel1: [AXLE.x[0], AXLE.y, 4.15], wheel2: [AXLE.x[1], AXLE.y, -4.15], wheel3: [AXLE.x[1], AXLE.y, 4.15],
  motor: [MOTOR.x, MOTOR.y, MOTOR.z], battery: [1.2, -CARD / 2 - 0.85, -0.6], switch: [1.2, -CARD / 2 - 0.3, 2.4],
  bed: [-3.6, CARD, 0], cab: [5.7, CARD / 2 + 4.8, 0], fin: [5.5, CARD + 4.85, 0],
};
/* glue goes on in blobs: where each joint wants them */
/* the fin, if somebody has an old truck without one of their own */
export const FIN = [[-2.4, 0], [2.4, 0], [1.4, 1.3], [0.2, 2.3], [-0.8, 2.4], [-1.8, 1.5]];
export const SPOTS = {
  straws: [-5.5, 5.5].flatMap((x) => [-2, 0, 1.7].map((z) => [x + 0.35, -CARD / 2 - 0.12, z])),
  bed: [[-8.3, 0.2, -2.6], [1.1, 0.2, -2.6], [-8.3, 0.2, 2.6], [1.1, 0.2, 2.6]],
  fin: [[4.6, 5.2, -0.3], [6.4, 5.2, -0.3]],
  cab: [[3.4, 0.2, -2.7], [8, 0.2, -2.7], [3.4, 0.2, 2.7], [8, 0.2, 2.7]],
};
export const SCREWS = [[MOTOR.x - 0.1, -CARD / 2 - 0.1, -0.55], [MOTOR.x - 0.1, -CARD / 2 - 0.1, 2.65]];

/* ── the wiring: six terminals, joined by whatever wires the maker puts on ── */
export const TERMINALS = { // name, where it is, and the hole it stands for in the circuit solver
  bp: { name: "the battery's +", at: [-1.35, -1.0, -1.1], node: "bat+" }, bn: { name: "the battery's −", at: [-1.35, -1.0, -0.1], node: "bat-" },
  s1: { name: "one leg of the switch", at: [0.6, -0.95, 2.4], node: "a2" }, s2: { name: "the other leg of the switch", at: [1.8, -0.95, 2.4], node: "a4" },
  m1: { name: "the motor's red tag", at: [MOTOR.x - 0.4, MOTOR.y - 0.15, -0.75], node: "a10" }, m2: { name: "the motor's black tag", at: [MOTOR.x + 0.4, MOTOR.y - 0.15, -0.75], node: "a14" },
};
export const WIRES = 3;
/** How the motor turns with these wires: 0 not at all, + forward, − backward; and whether the battery is shorted. */
export function drive(wires, on = true) {
  setSupplies([{ id: "", kind: "board" }, { id: "", kind: "battery" }]);
  const row = (h, k) => (h.startsWith("bat") ? h : "bcde"[k % 4] + h.slice(1));
  const parts = [{ id: "S", type: "switch", a: "a2", b: "a4", on }, { id: "M", type: "motor", a: "a10", b: "a14" },
    ...wires.map(([a, b], i) => ({ id: `w${i}`, type: "wire", a: row(TERMINALS[a].node, i), b: row(TERMINALS[b].node, i) }))];
  const r = simulate(parts, new Set(), {});
  return { spin: r.short ? 0 : r.loads.get("M")?.spin || 0, short: !!r.short };
}

/** What is to be said of these wires: { ok, short, why } */
export function judge(wires) {
  const run = drive(wires), off = drive(wires, false);
  if (run.short || off.short) return { short: true };
  if (run.spin && off.spin) return { why: "The motor runs, but the switch cannot stop it: the current goes round without it. Put the switch in the loop." };
  return { ok: !!run.spin };
}

/* ── the steps ───────────────────────────────────────────────────
   kind: cut · punch · place (things dragged on) · glue · screw · choose · strip · wire · fold · test
   up: the truck stands on its wheels (false: on its back, to work underneath) */
export const STEPS = [
  { id: "draw-chassis", added: true, kind: "draw", piece: "chassis", tool: "pencil", title: "Mark out the chassis", say: "Draw the rectangle on the plan. Put the ruler on the card and run the pencil along its edge; a set square gives you true corners.", why: "Measure twice, cut once. Draw the lines a little too long if you like: only what they close in is cut out." },
  { id: "cut-chassis", kind: "cut", piece: "chassis", tool: "knife", title: "Cut the chassis", say: "Press on a pencil line and the knife runs along the steel rule, or pull the blade along it yourself. The first stroke scores the card, the second goes through.", why: "The chassis is the flat base that everything else is fixed to." },
  { id: "draw-bed", added: true, kind: "draw", piece: "bed", tool: "pencil", title: "Mark out the load bed", say: "Draw this net: the middle first, then a side on each edge. The dashed lines are drawn too, but they will be folded.", why: "A flat shape that folds up into a box is called a net. Long lines that run right across save you measuring twice." },
  { id: "cut-bed", kind: "cut", piece: "bed", tool: "knife", title: "Cut out the load bed", say: "Press on a pencil line and the knife runs along the steel rule, or pull the blade along it yourself. The first stroke scores the card, the second goes through. Leave the fold lines alone.", why: "Cut a fold line and that side falls off." },
  { id: "draw-cab", added: true, kind: "draw", piece: "cab", tool: "pencil", title: "Mark out the cab", say: "Another net, taller this time. Draw its middle, its four sides and the folds.", why: "Five faces and no bottom: the chassis will be its floor." },
  { id: "cut-cab", kind: "cut", piece: "cab", tool: "knife", title: "Cut out the cab", say: "Press on a pencil line and the knife runs along the steel rule, or pull the blade along it yourself. The first stroke scores the card, the second goes through. Cut the outside lines only." },
  { id: "draw-wheels", added: true, kind: "draw", piece: "wheels", tool: "compass", title: "Mark out the wheels", say: "Put the compass needle on the card and drag outward until it is open 1.9 cm. Draw two circles that do not touch.", why: "The distance from the middle to the edge is the radius. A compass keeps it the same all the way round." },
  { id: "cut-wheels", kind: "cut", piece: "wheels", tool: "scissors", title: "Cut the wheels", say: "Press on a circle and the scissors follow it round, or lead them yourself. The card is doubled, so two cuts make four wheels.", why: "Scissors follow a curve better than a knife. The rounder the wheel, the smoother the ride." },
  { id: "punch", kind: "punch", count: 4, tool: "punch", title: "Punch the axle holes", say: "Press the hole punch on the cross in the middle of each wheel.", why: "If the hole is off the centre, the wheel goes up and down as it turns." },
  { id: "straws", kind: "place", things: ["straw0", "straw1"], tool: "hand", title: "Lay the straws", say: "The chassis is on its back. Drag the two straws onto the marks.", why: "The axles turn inside the straws: smooth plastic makes a good bearing." },
  { id: "glue-straws", kind: "glue", joint: "straws", tool: "glue", title: "Glue the straws", say: "Put a blob of hot glue on each ring. The tip is hot, so fingers off.", why: "Three blobs hold much better than one." },
  { id: "axles", kind: "place", things: ["axle0", "axle1"], tool: "hand", title: "Slide in the axles", say: "Drag a wooden skewer into each straw.", why: "The axle must turn freely, so no glue here." },
  { id: "wheels", kind: "place", things: ["wheel0", "wheel1", "wheel2", "wheel3"], tool: "hand", title: "Push on the wheels", say: "Drag a wheel onto each end of the axles.", why: "Wheel and axle turn together." },
  { id: "motor", kind: "place", things: ["motor"], tool: "hand", title: "Fit the motor", say: "Drag the motor onto its mark, beside the back axle.", why: "Its shaft has to lie alongside the axle for the gears to meet." },
  { id: "screws", kind: "screw", at: "screws", tool: "screwdriver", title: "Screw the motor down", say: "Hold the screwdriver on each screw until it is tight.", why: "The motor pushes back on its bracket as it turns the wheels. Glue alone would let go." },
  { id: "gears", kind: "choose", pick: "gears", tool: "hand", title: "Choose the gears", say: "Tap the pair of gears you want on the motor and the axle. You can change them later.", why: "A small gear turning a big one is slower but stronger." },
  { id: "power", kind: "place", things: ["battery", "switch"], tool: "hand", title: "Battery and switch", say: "Stick the battery and the switch onto their marks.", why: "The heavy battery sits low and in the middle, so the truck does not tip." },
  { id: "strip", kind: "strip", count: WIRES, tool: "strippers", title: "Strip the wires", say: "Nip both ends of each wire with the wire strippers.", why: "Plastic does not carry current. Only bare copper makes a joint." },
  { id: "wire", kind: "wire", tool: "hand", title: "Wire it up", say: "Drag from one terminal to another to join them. Battery + to the switch, the switch to the motor, and the motor back to battery −. Tap a wire to take it off.", why: "Current needs a whole loop to go round, with the switch in it." },
  { id: "fold-bed", kind: "fold", piece: "bed", tool: "hand", up: true, title: "Fold the load bed", say: "Tap each side to fold it up along the dashed line.", why: "Folded sides make thin card stiff." },
  { id: "bed", kind: "place", things: ["bed"], tool: "hand", up: true, title: "Put the bed on", say: "The truck is on its wheels now. Drag the bed onto the back." },
  { id: "glue-bed", kind: "glue", joint: "bed", tool: "glue", up: true, title: "Glue the bed", say: "A blob of glue on each corner.", why: "The bed carries the load, so it needs a good joint." },
  { id: "fold-cab", kind: "fold", piece: "cab", tool: "hand", up: true, title: "Fold the cab", say: "Tap each side to fold it." },
  { id: "cab", kind: "place", things: ["cab"], tool: "hand", up: true, title: "Put the cab on", say: "Drag the cab onto the front." },
  { id: "glue-cab", kind: "glue", joint: "cab", tool: "glue", up: true, title: "Glue the cab", say: "A blob on each corner.", why: "The bumps on the track will find out any weak joint." },
  { id: "draw-fin", added: true, kind: "draw", piece: "fin", tool: "pencil", up: true, title: "Design a roof fin", say: "This one is yours to design. Draw a straight side to glue it by, and curve the rest with the French curve.", why: "A French curve holds many bends in one shape. Slide it round until a part of it fits the curve you want." },
  { id: "cut-fin", added: true, kind: "cut", piece: "fin", tool: "scissors", up: true, title: "Cut out your fin", say: "Press on your line and the scissors follow it round." },
  { id: "fin", added: true, kind: "place", things: ["fin"], tool: "hand", up: true, title: "Fit your fin", say: "Drag the fin onto the roof of the cab." },
  { id: "glue-fin", added: true, kind: "glue", joint: "fin", tool: "glue", up: true, title: "Glue the fin", say: "A blob at each end, and your truck is built." },
  { id: "test", kind: "test", tool: "hand", up: true, title: "Drive it", say: "Turn the key, then press the right-hand pedal to go and the left one to stop. Load it up, change the gears, and try the ramp again.", why: "The pedal switches the motor on and off many times a second. The longer it is on each time, the faster it turns." },
];
export const stepAt = (id) => STEPS.findIndex((s) => s.id === id);

/* ── the test track, and driving on it ───────────────────────────
   x from the start line: flat, two bumps, a ramp, a platform with the flag on it. */
export const TRACK = { bumps: [30, 38], bump: 0.5, wide: 3, foot: 52, slope: (15 * Math.PI) / 180, run: 22, end: 98, flag: 88 };
const top = TRACK.foot + TRACK.run;
export const rise = Math.tan(TRACK.slope) * TRACK.run;
export function ground(x) {
  for (const b of TRACK.bumps) if (Math.abs(x - b) < TRACK.wide / 2) return TRACK.bump * Math.cos(((x - b) / TRACK.wide) * Math.PI) ** 2;
  if (x <= TRACK.foot) return 0;
  return x >= top ? rise : Math.tan(TRACK.slope) * (x - TRACK.foot);
}
export const LOAD = { each: 0.1, most: 6 };
const BODY = 0.25, G = 9.8, STALL = 0.95, FREE = 64; // the motor's push at the wheels (N) standing still, and its speed (cm/s) with no load, 1:1
export const newRun = () => ({ x: 0, v: 0, turned: 0, lost: {}, slipped: false, stuck: 0 });
/**
 * One moment of driving. t: { spin (−1..1, already less for a pedal half pressed), brake (0..1), gear, load (blocks), glue: { bed, cab, straws } (share of blobs), round (0..1) }
 * r is changed. → what happened: "bed", "cab" (came off), "stall", "flag", "back", or null.
 */
export function roll(r, dt, t) {
  const ratio = GEARS[t.gear].ratio, m = BODY + (r.lost.bed ? 0 : t.load * LOAD.each);
  const back = ground(r.x + AXLE.x[0]), front = ground(r.x + AXLE.x[1]), lean = Math.atan2(front - back, AXLE.x[1] - AXLE.x[0]);
  const push = Math.min(1, Math.abs(t.spin) / 0.8) * Math.sign(t.spin);
  // a motor pushes hardest when it is held still, and not at all at its top speed
  const free = (FREE / ratio) * push, engine = push ? STALL * ratio * (push - r.v / (FREE / ratio)) : 0;
  const hill = -m * G * Math.sin(lean);
  const rub = m * G * (0.035 + (1 - t.round) * 0.05) + (push ? 0 : 0.12 * ratio ** 0.5 + 0.006 * ratio * Math.abs(r.v)) + (t.brake || 0) * 1.6; // switched off, the motor drags on the wheels
  let f = engine + hill;
  if (Math.abs(r.v) < 0.4 && Math.abs(f) <= rub) { r.v = 0; f = 0; } else f -= Math.sign(r.v || f) * rub;
  r.v += (f / m) * 100 * dt;
  const dx = r.v * dt;
  r.x = Math.max(-8, Math.min(TRACK.end - 10, r.x + dx));
  if (r.x === -8 || r.x === TRACK.end - 10) r.v = 0;
  if (r.x === -8 && push < 0) return r.told ? null : ((r.told = true), "back"); // off the start the wrong way
  r.turned += dx / WHEEL;
  r.lean = lean;
  r.stuck = push && Math.abs(r.v) < 1 ? r.stuck + dt : 0;
  // the bumps shake every joint
  const shaken = TRACK.bumps.some((b) => Math.abs(r.x + AXLE.x[0] - b) < 1 || Math.abs(r.x + AXLE.x[1] - b) < 1) && Math.abs(r.v) > 4;
  if (shaken) for (const j of ["cab", "bed"]) if (!r.lost[j] && t.glue[j] < 0.6) { r.lost[j] = true; return j; }
  if (r.stuck > 1.2 && !r.told) { r.told = true; return "stall"; }
  if (!r.home && r.x >= TRACK.flag - 8) { r.home = true; return "flag"; }
  return null;
}

export const TESTS = [
  { id: "bumps", title: "Get over the bumps in one piece" },
  { id: "ramp", title: "Climb the ramp to the flag" },
  { id: "load", title: "Carry 4 blocks or more up to the flag" },
  { id: "quick", title: "Go faster than 45 cm a second" },
];
export function passed(r, t) {
  const whole = !r.lost.cab && !r.lost.bed, out = [];
  if (r.x > TRACK.bumps[1] + 8 && whole) out.push("bumps");
  if (r.home && whole) out.push("ramp");
  if (r.home && whole && t.load >= 4) out.push("load");
  if (r.v > 45) out.push("quick");
  return out;
}
