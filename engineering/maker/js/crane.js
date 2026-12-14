/* THE CARDBOARD CRANE, without its looks: the pieces, the steps of the build, its wiring, and
   how it lifts, swings and tips over. Nothing here knows about the screen. Lengths are
   centimetres, masses kilograms, forces newtons.

   The crane stands at the middle of the table. Its arm (the jib) points along +x when it
   has not been turned; the string hangs down on the near side of the arm. */
import { simulate, setSupplies } from "../../circuit-bench/js/circuit.js";
import { CARD } from "./cut.js";

export const DISC = 3.6;
export const PIECES = {
  base: { w: 15, d: 12 },
  tower: { w: 4, h: 14, tube: true },
  jib: { w: 17, d: 4.4, h: 1.4, net: true },
  discs: { r: DISC, two: true },
};

/* ── where everything goes: y = 0 is the middle of the base's card ── */
const FOOT = CARD / 2 + CARD * 4; // the top of the two discs, where the tower stands
export const JIB = { x: 3.5, y: FOOT + 14 + 1.4 + CARD / 2, from: -5, to: 12 };
const DECK = JIB.y + CARD / 2; // the top of the arm
export const MOTOR = { x: -1.2, y: DECK + 1.0, z: -0.6 };
export const LINE_Z = -2.9; // how far to the near side of the arm the string runs
export const SPOOL = 0.55;
export const TROLLEY = { in: 5.5, out: 11, y: DECK + 0.95, r: 0.75 };
export const PLACES = {
  disc0: [0, CARD / 2 + CARD, 0], disc1: [0, CARD / 2 + CARD * 3, 0],
  tower: [0, FOOT + 7, 0], jib: [JIB.x, JIB.y, 0],
  motor: [MOTOR.x, MOTOR.y, MOTOR.z], spool: [MOTOR.x, MOTOR.y, LINE_Z],
  trolley: [9, DECK, 0], tray: [-3.9, DECK + 0.1, 0],
  battery: [0, 9.4, -2 - CARD / 2 - 0.8], rocker: [0, 5.6, -2 - CARD / 2 - 0.35],
};
export const SPOTS = {
  base: [0, 1, 2].map((k) => [Math.cos(k * 2.1 - 1.2) * (DISC + 0.15), CARD / 2 + 0.05, Math.sin(k * 2.1 - 1.2) * (DISC + 0.15)]),
  tower: [[-2.1, FOOT, -2.1], [2.1, FOOT, -2.1], [-2.1, FOOT, 2.1], [2.1, FOOT, 2.1]],
  jib: [[-2.2, FOOT + 13.8, -2.2], [2.2, FOOT + 13.8, -2.2], [-2.2, FOOT + 13.8, 2.2], [2.2, FOOT + 13.8, 2.2]],
};
export const BOLTS = [[0, FOOT + 0.1, 0]];
export const SCREWS = [[MOTOR.x + 0.1, DECK + 0.12, MOTOR.z - 1.5], [MOTOR.x + 0.1, DECK + 0.12, MOTOR.z + 1.5]];

/* ── the wiring: an up-and-down switch has two ways in, two ways out, and crosses them over
      inside when it is pushed down ── */
export const TERMINALS = {
  bp: { name: "the battery's +", at: [-2.75, 9.9, -2.85], node: "bat+" }, bn: { name: "the battery's −", at: [-2.75, 8.9, -2.85], node: "bat-" },
  r1: { name: "the switch's + tag", at: [-0.6, 4.75, -2.6], node: "a2" }, r2: { name: "the switch's − tag", at: [0.6, 4.75, -2.6], node: "a6" },
  r3: { name: "the switch's red motor tag", at: [-0.6, 6.45, -2.6], node: "a10" }, r4: { name: "the switch's black motor tag", at: [0.6, 6.45, -2.6], node: "a14" },
  m1: { name: "the motor's red tag", at: [MOTOR.x - 0.4, MOTOR.y + 0.2, MOTOR.z + 1.95], node: "a18" }, m2: { name: "the motor's black tag", at: [MOTOR.x + 0.4, MOTOR.y + 0.2, MOTOR.z + 1.95], node: "a22" },
};
export const WIRES = 4;
/** way: 1 the switch pushed up, −1 down, 0 in the middle. → { spin: + winds the string in, − lets it out; short } */
export function drive(wires, way = 1) {
  setSupplies([{ id: "", kind: "board" }, { id: "", kind: "battery" }]);
  const row = (h, k) => (h.startsWith("bat") ? h : "bcde"[k % 4] + h.slice(1));
  const inside = way > 0 ? [["a2", "a10"], ["a6", "a14"]] : way < 0 ? [["a2", "a14"], ["a6", "a10"]] : [];
  const parts = [{ id: "M", type: "motor", a: "a18", b: "a22" },
    ...inside.map(([a, b], i) => ({ id: `s${i}`, type: "wire", a, b })),
    ...wires.map(([a, b], i) => ({ id: `w${i}`, type: "wire", a: row(TERMINALS[a].node, i), b: row(TERMINALS[b].node, i) }))];
  const r = simulate(parts, new Set(), {});
  return { spin: r.short ? 0 : r.loads.get("M")?.spin || 0, short: !!r.short };
}
/** What is to be said of these wires: { ok, short, why } */
export function judge(wires) {
  const up = drive(wires, 1), down = drive(wires, -1), off = drive(wires, 0);
  if (up.short || down.short || off.short) return { short: true };
  if (off.spin) return { why: "The motor runs whatever the switch does. The current must go through the switch, so that it can cut it off and turn it round." };
  return { ok: !!up.spin && !!down.spin && Math.sign(up.spin) !== Math.sign(down.spin) };
}

/* ── one pulley or two ── */
export const RIGS = {
  one: { falls: 1, name: "One pulley", what: "quick, but the string carries the whole load" },
  two: { falls: 2, name: "Two pulleys", what: "half the speed, but two strings share the load, so it lifts nearly twice as much" },
};

export const STEPS = [
  { id: "draw-base", added: true, kind: "draw", piece: "base", tool: "pencil", title: "Mark out the base", say: "Draw the rectangle on the plan. Put the ruler on the card and run the pencil along its edge; a set square gives you true corners.", why: "A crane needs a wide foot. The wider it is, the harder it is to tip over." },
  { id: "cut-base", kind: "cut", piece: "base", tool: "knife", title: "Cut the base", say: "Press on a pencil line and the knife runs along the steel rule, or pull the blade along it yourself. The first stroke scores the card, the second goes through." },
  { id: "draw-tower", added: true, kind: "draw", piece: "tower", tool: "pencil", title: "Mark out the tower", say: "Draw one long rectangle, then three fold lines that share it into four equal panels.", why: "Flat card bends easily. Folded into a square tube, it stands up and holds weight." },
  { id: "cut-tower", kind: "cut", piece: "tower", tool: "knife", title: "Cut out the tower", say: "Press on a pencil line and the knife runs along the steel rule, or pull the blade along it yourself. The first stroke scores the card, the second goes through. Leave the three fold lines alone." },
  { id: "draw-jib", added: true, kind: "draw", piece: "jib", tool: "pencil", title: "Mark out the arm", say: "Draw this long net: the middle, then a side on each edge. It only just fits on the card, so start near the middle.", why: "The arm of a crane is called the jib. Its sides stop it bending." },
  { id: "cut-jib", kind: "cut", piece: "jib", tool: "knife", title: "Cut out the arm", say: "Press on a pencil line and the knife runs along the steel rule, or pull the blade along it yourself. The first stroke scores the card, the second goes through. Cut the outside lines only." },
  { id: "draw-discs", added: true, kind: "draw", piece: "discs", tool: "compass", title: "Mark out two discs", say: "Put the compass needle on the card and drag outward until it is open 3.6 cm. Draw two circles that do not touch.", why: "One will stay still and the other will turn on top of it: that is the crane's turntable." },
  { id: "cut-discs", kind: "cut", piece: "discs", tool: "scissors", title: "Cut two discs", say: "Press on a circle and the scissors follow it round, or lead them yourself." },
  { id: "punch", kind: "punch", count: 2, tool: "punch", title: "Punch the middles", say: "Press the hole punch on the cross in the middle of each disc.", why: "The bolt goes through both holes, so they have to be in the middle." },
  { id: "disc", kind: "place", things: ["disc0"], tool: "hand", title: "Lay the first disc", say: "Drag a disc onto the middle of the base." },
  { id: "glue-base", kind: "glue", joint: "base", tool: "glue", title: "Glue it down", say: "Put a blob of hot glue on each ring. The tip is hot, so fingers off.", why: "This disc must not turn, so it is glued. The next one must turn, so it is not." },
  { id: "top", kind: "place", things: ["disc1"], tool: "hand", title: "The disc that turns", say: "Drag the second disc on top of the first. No glue this time." },
  { id: "bolt", kind: "screw", at: "bolt", tool: "spanner", title: "Bolt the turntable", say: "Hold the spanner on the bolt until it is tight.", why: "The bolt is the axle: the top disc turns round it." },
  { id: "fold-tower", kind: "fold", piece: "tower", tool: "hand", title: "Fold the tower", say: "Tap each panel to fold it round into a square tube." },
  { id: "tower", kind: "place", things: ["tower"], tool: "hand", title: "Stand the tower up", say: "Drag the tower onto the turntable." },
  { id: "glue-tower", kind: "glue", joint: "tower", tool: "glue", title: "Glue the tower", say: "A blob of glue at each corner.", why: "The whole load pulls on this joint." },
  { id: "fold-jib", kind: "fold", piece: "jib", tool: "hand", title: "Fold the arm", say: "Tap each side to fold it." },
  { id: "jib", kind: "place", things: ["jib"], tool: "hand", title: "Put the arm on", say: "Drag the arm onto the top of the tower." },
  { id: "glue-jib", kind: "glue", joint: "jib", tool: "glue", title: "Glue the arm", say: "A blob at each corner of the tower's top." },
  { id: "motor", kind: "place", things: ["motor"], tool: "hand", title: "Fit the motor", say: "Drag the motor onto its mark on the arm." },
  { id: "screws", kind: "screw", at: "screws", tool: "screwdriver", title: "Screw the motor down", say: "Hold the screwdriver on each screw until it is tight.", why: "The string pulls on the motor as hard as the load does." },
  { id: "lift", kind: "place", things: ["spool", "trolley", "tray"], tool: "hand", title: "Spool, trolley and tray", say: "Push the spool onto the motor. Put the trolley with its pulley on the arm, and the tray for weights at the back.", why: "The spool winds the string in: with a motor turning it, that is a winch." },
  { id: "rig", kind: "choose", pick: "rig", tool: "hand", title: "One pulley or two?", say: "Tap the hook you want. You can change it later.", why: "With a second pulley on the hook, two pieces of string share the load." },
  { id: "thread", kind: "thread", tool: "hand", title: "Thread the string", say: "Tap the rings in order: from the spool, over the pulley, and down to the hook." },
  { id: "power", kind: "place", things: ["battery", "rocker"], tool: "hand", title: "Battery and switch", say: "Stick the battery and the up-and-down switch onto their marks on the tower.", why: "On the tower they turn with the crane, so the wires never twist." },
  { id: "strip", kind: "strip", count: WIRES, tool: "strippers", title: "Strip the wires", say: "Nip both ends of each wire with the wire strippers.", why: "Plastic does not carry current. Only bare copper makes a joint." },
  { id: "wire", kind: "wire", tool: "hand", title: "Wire it up", say: "Drag from one terminal to another. Battery + and − go to the switch's two lower tags; its two upper tags go to the motor's two tags, round the back of it. Tap a wire to take it off.", why: "Pushed the other way, this switch swaps + and − over, and that turns the motor backwards." },
  { id: "test", kind: "test", tool: "hand", title: "Work the crane", say: "Let the hook down to the crate, lift it, swing it round and set it on the platform. The left stick turns the crane and runs the trolley in and out; the right stick works the hook.", why: "Watch the base. If it starts to lift, put weights in the tray or bring the trolley in." },
];

/* ── lifting ─────────────────────────────────────────────────────── */
const G = 9.8;
export const STAND = CARD / 2 + 0.14; // the base's middle above the table
export const TOP = TROLLEY.y + STAND; // the trolley's pulley above the table
export const PULL = 2.6, WIND = 9; // the motor's hardest pull on the string (N), and how fast it winds with none (cm/s)
export const CRATE = { tall: 2.2, ring: 3.3, half: 1.8, each: 0.1, most: 5 };
export const COIN = { each: 0.05, most: 6 };
const SELF = 0.14; // the crane itself, over the middle of its base
const BACK = -PLACES.tray[0]; // how far back the weights sit
/** Where the hook hangs, on the table: [x, z] */
export const hookAt = (c) => {
  const x = c.trolley + TROLLEY.r, z = LINE_Z;
  return [x * Math.cos(c.turn) + z * Math.sin(c.turn), -x * Math.sin(c.turn) + z * Math.cos(c.turn)];
};
const place = (turn, trolley) => hookAt({ turn, trolley });
export const PICKUP = place(0, 9);
export const PLATFORM = { at: place(1.32, 9), half: 3.2, tall: 4 };
const over = (x, z, more = 0) => Math.abs(x - PLATFORM.at[0]) < PLATFORM.half + more && Math.abs(z - PLATFORM.at[1]) < PLATFORM.half + more;
export const floorAt = (x, z) => (over(x, z) ? PLATFORM.tall : 0);
export const newLift = () => ({ turn: 0, trolley: 9, hook: 11, held: false, crate: [...PICKUP, 0], tip: 0, falls: 0, done: {}, over: null });

/** How near it is to tipping, 0 to 1 and beyond, with the crate on the hook. blocks, coins: how many. */
export function strain(c, blocks, coins) {
  const [x, z] = hookAt(c), far = Math.hypot(x, z), cos = Math.abs(x / far), sin = Math.abs(z / far);
  const edge = Math.min(PIECES.base.w / 2 / Math.max(cos, 1e-6), PIECES.base.d / 2 / Math.max(sin, 1e-6)); // from the middle to the edge it would tip over
  const pulls = blocks * CRATE.each * (far - edge), stands = SELF * edge + coins * COIN.each * (BACK + edge);
  return pulls / stands;
}
/**
 * One moment of work. keys: { wind: spin of the motor (+ winds in), turn, slide } ; t: { rig, blocks, coins, glue: { tower, jib } }
 * c is changed. → what happened: "hooked", "stall", "tip", "jib" (the arm came off), "bump", "down", or null.
 */
export function work(c, dt, keys, t) {
  if (c.over) return null;
  const falls = RIGS[t.rig].falls, load = c.held ? t.blocks * CRATE.each * G : 0;
  let what = null;
  // round, and in and out; the crate may not go through the platform
  if (keys.turn || keys.slide) {
    const was = { turn: c.turn, trolley: c.trolley };
    c.turn = Math.max(-1.9, Math.min(1.9, c.turn + keys.turn * 0.55 * dt));
    c.trolley = Math.max(TROLLEY.in, Math.min(TROLLEY.out, c.trolley + keys.slide * 3 * dt));
    const [x, z] = hookAt(c), low = c.held ? c.crate[2] : c.hook - 0.6;
    if (over(x, z, c.held ? CRATE.half * 0.8 : 0.3) && low < PLATFORM.tall - 0.05) { Object.assign(c, was); what = "bump"; }
  }
  const [x, z] = hookAt(c);
  const floor = c.held && over(x, z, CRATE.half * 0.5) ? PLATFORM.tall : floorAt(x, z), resting = c.held && c.crate[2] <= floor + 0.02;
  // up and down
  if (keys.wind) {
    const pull = resting && keys.wind < 0 ? 0 : load / falls / (falls > 1 ? 0.9 : 1); // a second pulley rubs a little
    const speed = keys.wind > 0 ? WIND * Math.max(0, 1 - pull / PULL) : WIND;
    if (keys.wind > 0 && pull >= PULL) { if (!c.told) { c.told = true; what = "stall"; } } else {
      c.told = false;
      c.hook += (Math.sign(keys.wind) * speed * Math.min(1, Math.abs(keys.wind) / 0.8) * dt) / falls;
    }
  }
  const least = c.held ? floor + CRATE.ring - 0.5 : floorAt(x, z) + 0.7, most = TOP - 2.4;
  c.hook = Math.max(least, Math.min(most, c.hook));
  if (c.held) {
    c.crate = [x, z, Math.max(floor, c.hook - CRATE.ring)];
    const up = c.crate[2] > floor + 0.02;
    if (resting && up) { // it has just left the ground: now everything takes the strain
      if (t.blocks >= 2 && (t.glue.jib < 0.6 || t.glue.tower < 0.6)) { c.over = "jib"; return "jib"; }
    }
    const s = up ? strain(c, t.blocks, t.coins) : 0;
    c.strain = s;
    if (s > 1) c.tip += dt * (0.25 + (s - 1) * 1.2); else c.tip = Math.max(0, c.tip - dt * 0.8);
    if (c.tip > 0.3) { c.over = "tip"; return "tip"; }
    if (!resting && !up && floor > 0) what = "down";
    if (up && c.crate[2] > floor + 2.5) { c.done.lift = true; if (t.blocks >= 4) c.done.heavy = true; if (t.blocks >= 3 && c.trolley > TROLLEY.out - 0.3) c.done.far = true; }
  } else {
    c.strain = 0;
    // the hook catches the crate's ring when it comes down on it
    if (Math.hypot(x - c.crate[0], z - c.crate[1]) < 1.5 && c.hook <= c.crate[2] + CRATE.ring + 0.1 && !c.let) { c.held = true; c.crate[0] = x; c.crate[1] = z; what = "hooked"; }
    if (c.hook > c.crate[2] + CRATE.ring + 1.2) c.let = false;
  }
  return what;
}
/** Take the crate off the hook, if it is standing on something. → true if it is off */
export function unhook(c) {
  if (!c.held || c.crate[2] > floorAt(c.crate[0], c.crate[1]) + 0.05) return false;
  c.held = false;
  c.let = true;
  c.tip = 0;
  c.hook = c.crate[2] + CRATE.ring + 0.3;
  if (over(c.crate[0], c.crate[1])) c.done.place = true;
  return true;
}

export const TESTS = [
  { id: "lift", title: "Lift the crate off the table" },
  { id: "place", title: "Set the crate on the platform" },
  { id: "heavy", title: "Lift 400 g: one pulley will not do it" },
  { id: "far", title: "Lift 300 g with the trolley right at the end, and stay standing" },
];
