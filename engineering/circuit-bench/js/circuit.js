/* The circuit itself: which holes are joined, what current flows, and what to
   tell the child about it. No DOM and no 3D here, so node can test it.

   A bench is a list of parts: { id, type, a, b } where a and b are hole ids.
     "a5" … "j5"           the board: a–e of a column are joined, so are f–j
     "tp5" "tn5" "bp5" "bn5"  the long + and − strips, top and bottom
     "bat+" "bat-"         the battery's two posts
     "u5v" "ugnd"          the controller board's 5 V and ground
     "u2" … "u5"           its pins, driven or read by the code
   LED, buzzer, diode: a is the + leg. Switch and button: on = pressed.
   Resistor and dimmer knob: ohms. LED: colour. Light sensor: dark = covered.
   Meters: voltmeter (across a part), ammeter and galvanometer (in the path of the
   current); a is the red + lead. Potentiometer: a third leg, its wiper, in the
   hole between a and b; turn 0..1 is how far the wiper is from a toward b.
   Fuse: a thin wire that melts when too much current goes through it.
   Multimeter (dmm): mode "V" (across a part), "mA" (in its path) or "ohm" (its
   own small battery pushes a current through what is between its leads).

   A bench may have more than one board, battery and controller. The first of each
   names its holes as above; any other one puts its own name in front: "2/a5",
   "3/bat+", "4/u2". The code drives the same pins on every controller.

   Batteries come in kinds (a 9 V PP3, a 4.5 V pack of three AA cells, a 3 V coin
   cell) and so do controllers (5 V and 3.3 V); setSupplies() is told which is which.
   Some parts have more than two legs: a transistor (C, B, E in a row, like the
   potentiometer) and chips, which sit across the gap down the middle of the board
   with one row of legs in row e and the other in row f (legsOf says where).

   Boards come in three kinds, all with the same holes:
     board   a breadboard: a–e of a column are joined, so are f–j, and each long rail
     strip   a stripboard: a copper strip runs the whole length of each column, from
             one edge to the other, until a cut (fixture.cuts) breaks it at a hole, or at
             "m5", the middle of column 5, under a chip
     perf    a perfboard: every hole is a pad of its own; only wires and legs join them
     pcb     a printed circuit board: the + rails (tp, bp) are one inner copper layer, the
             − rails (tn, bn) another; every other hole is a pad of its own
     snap    a peg board, and
     spring  a spring-terminal board: every peg or spring is its own join, and it takes
             as many legs as are pushed into it (they are all joined there)
     logic   a logic trainer: a breadboard with its own 5 V on its rails, four input
             switches (posts "ls1".."ls4") and four indicator lamps ("ll1".."ll4")
   The multicell holder ("cells") takes 1 to 4 AA cells (fixture.cells). The bench
   power supply ("psu") gives fixture.volts, up to PSU.limit amps: asked for more, it
   holds the current at its limit and lets the volts fall (constant current, CC).
   Switches: SPDT and slide switch (three legs in a row: A, COM in the middle, B;
   on = COM to B), DPDT (two such poles, one in row e and one in row f, across the
   gap, worked together). A circuit breaker opens above BREAKER.trips amps and stays
   open until its button is pressed. */

export const COLS = 30;
export const VOLTS = 9;
const R_WIRE = 0.01;
/* the batteries: their volts, and the resistance of their insides */
export const CELLS = {
  battery: { volts: 9, ohms: 1, name: "9 V" },
  aa3: { volts: 4.5, ohms: 0.6, name: "4.5 V" },
  coin: { volts: 3, ohms: 30, name: "3 V" },
  cells: { volts: 6, ohms: 0.8, name: "6 V" },
};
/* the controllers: the volts their pins switch to */
export const LOGIC = { uno: 5, esp: 3.3 };
const FAMILY = { board: "board", strip: "board", perf: "board", pcb: "board", snap: "board", spring: "board", logic: "board",
  battery: "battery", aa3: "battery", coin: "battery", cells: "battery", psu: "battery", fgen: "battery", uno: "uno", esp: "uno",
  airer: "tool", fan: "tool", socket: "tool", wall: "tool", station: "tool", cordless: "tool", feeder: "tool", shower: "tool", dryer: "tool" };
/* the bench power supply: the volts its knob steps through, and its current limit */
export const PSU = { steps: [0, 1.5, 3, 4.5, 5, 6, 9, 12], limit: 1, ohms: 0.02 };
/* The function generator: an AC output, +5 V to −5 V, behind 50 ohms as a real one has.
   Slow on purpose (half a swing to two a second) so the eye can follow it; a real one
   goes up to millions a second. Its MODES are what a tap steps through. */
export const FGEN = { amp: 5, ohms: 50, modes: [["sine", 1], ["square", 1], ["triangle", 1], ["sine", 0.5], ["square", 2]] };
/** where a wave is, from −1 to 1, at time t */
export const waveAt = (wave, hz, t) => {
  const ph = (((t * hz) % 1) + 1) % 1;
  return wave === "square" ? (ph < 0.5 ? 1 : -1) : wave === "triangle" ? (ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph) : Math.sin(2 * Math.PI * ph);
};
let CLOCK = 0; // seconds since the bench started running: the generator's waves follow it
/** set the time the generators' waves are read at */
export const setClock = (t) => { CLOCK = t; };
/* A small solar panel: about 5.5 V in full sun, and the current it can give falls with
   the light (80 ohms inside in sun: about 70 mA into a short). */
export const SOLAR = { volts: 5.5, ohms: 80, levels: [1, 0.35, 0], words: ["in full sun", "under cloud", "covered"] };
/* Thermistors: their resistance moves with temperature. NTC 10 kΩ at 25 °C, B = 3950
   (warmer → less); PTC 1 kΩ that climbs steeply past about 60 °C (warmer → more). */
export const THERMO = { temps: [0, 25, 37, 80], words: ["ice cold, 0 °C", "room warm, 25 °C", "hand warm, 37 °C", "hot, 80 °C"] };
/** how warm a thermistor is: what it was tapped to, or (`c`) what the dryer has made it */
export const tempOfPart = (p) => p.c ?? THERMO.temps[p.temp ?? 1];
export const thermWord = (p) => (p.c == null ? THERMO.words[p.temp ?? 1] : `at ${Math.round(p.c)} °C`);
const ohms = (r) => (r >= 1000 ? `${+(r / 1000).toFixed(1)} kΩ` : `${Math.round(r)} Ω`);
export const thermOhms = (type, c) => (type === "ntc" ? 10000 * Math.exp(3950 * (1 / (c + 273.15) - 1 / 298.15))
  : c < 60 ? 1000 * (1 + 0.005 * (c - 25)) : 1175 * Math.exp((c - 60) * 0.2));
/* A rain sensor's plate: two combs of copper, not touching. Dry, nothing joins them;
   water lets a little current across, more the wetter it is. */
export const RAIN = { ohms: [1e7, 20000, 2000], words: ["dry", "wet with a few drops", "soaked"] };
/* a plate's `wet` runs from 0 (dry) through 1 (a few drops) to 2 (soaked), anywhere between */
export const rainOhms = (wet = 0) => {
  // the first drop to bridge two combs changes it most: at 0.2, where the plate counts as
  // "wet with a few drops", it already passes enough to turn a transistor on
  const k = Math.max(0, Math.min(2, wet)), at = [[0, RAIN.ohms[0]], [0.2, 28000], [1, RAIN.ohms[1]], [2, RAIN.ohms[2]]];
  const i = k < 0.2 ? 0 : k < 1 ? 1 : 2, [[x0, r0], [x1, r1]] = [at[i], at[i + 1]];
  return r0 * (r1 / r0) ** ((k - x0) / (x1 - x0));
};
export const rainWord = (wet = 0) => RAIN.words[wet < 0.2 ? 0 : wet < 1.5 ? 1 : 2];
/* A hobby servo (SG90 size): it takes 4 to 7 V between + and −, and turns its arm to the
   angle the pulses on its signal wire ask for (the controller's servo block sends them). */
export const SERVO = { ohms: 500, min: 4, max: 7.5, signal: 1e5 };
/* A small push-pull solenoid: a 30 ohm coil; past about 0.12 A it pulls its plunger in. */
export const SOLENOID = { ohms: 30, pulls: 0.12 };
/* A 5 V relay: a 70 ohm coil that pulls its switch over past 3.75 V and lets it go
   below 1.5 V; the common contact joins NC (normally closed) or NO (normally open). */
export const RELAY = { ohms: 70, pull: 3.75, drop: 1.5 };
/* An optocoupler (PC817): an infrared LED shining on a phototransistor in one sealed
   package. Past about 1 mA through the LED, the transistor side conducts. */
export const OPTO = { on: 0.0008, off: 0.0005, ohms: 100 };
let SERVO_CMD = {}; // a controller pin → the angle the code's servo block last asked for
/** what the code has asked the servos for: { u3: 90 } */
export const setServos = (cmd) => { SERVO_CMD = { ...cmd }; };
export const askedServos = () => SERVO_CMD;
/* Capacitors store charge: the current into one is C × how fast its volts change, so
   it charges through a resistor over about R × C seconds. Ceramic: 100 nF (marked
   104), either way round. Electrolytic: 100 µF or 1000 µF, + and − (reversed it
   bursts). On a still bench (no time passing) a capacitor is a gap. */
export const CAPS = { ccap: 100e-9, ecap: 1000e-6 };
export const capOf = (p) => (p.type === "ecap" ? (p.uf ?? 1000) * 1e-6 : CAPS.ccap);
/* A coil (a 1 H choke, 20 ohms of wire): its current cannot change in an instant, so
   cut it off and it kicks back a high voltage to keep the current going. */
export const COIL = { henry: 1, ohms: 20 };
/* A small transformer: two coils on one iron core. Only a CHANGING current in the
   primary makes volts in the secondary, n times as many (n: turns ratio): a steady
   (DC) current gives nothing once it has settled. ratio 2: step up; 0.5: step down. */
export const XFMR = { primary: 50, ratio: { xup: 2, xdown: 0.5 }, settle: 0.6, secondary: 10 };
/* A 5.1 V zener diode: forward it is an ordinary diode (0.7 V); backward it holds
   5.1 V across itself and lets the rest of the current through. */
export const ZENER = { volts: 5.1, ohms: 5 };
export const BREAKER = { ohms: 0.05, trips: 0.5, name: "0.5 A" };
const SPDT = new Set(["spdt", "slide"]);
/* boards whose holes take more than one leg, all joined there */
export const STACKS = new Set(["snap", "spring"]);
/* the logic trainer: its supply, and its input switches and indicator lamps */
export const TRAINER = { volts: 5, ohms: 0.5, inputs: ["ls1", "ls2", "ls3", "ls4"], lamps: ["ll1", "ll2", "ll3", "ll4"], lampOhms: 100e3 };
/* a stripboard's column, front edge to back edge: one strip of copper through all of them
   ("m" is no hole: it is the bare stretch across the middle, between e and f, where
   the strips under a chip are cut) */
export const STRIP_ROWS = ["bn", "bp", "a", "b", "c", "d", "e", "m", "f", "g", "h", "i", "j", "tp", "tn"];
/** which family a kind of fixture belongs to: "board", "battery" or "uno" */
export const familyOf = (kind) => FAMILY[kind] || kind;
let SUPPLY = new Map(); // "battery:2" → "aa3"
let CUTS = new Map(); // a stripboard's id → the holes where its strips are cut
let COUNT = new Map(); // a multicell holder's id → how many cells are in it
let PSU_V = new Map(); // a power supply's id → the volts it is set to
let FGEN_M = new Map(); // a function generator's id → which of FGEN.modes it is on
let INPUTS = new Map(); // a logic trainer's id → its four switches, on or off
let JOINTS = new Map(); // a perfboard's id → the holes that have been soldered
let PADS = new Map(); // a perfboard's id → hole → the pad it is bridged to (one hole stands for each joined group)
/** Which kind each board, battery and controller on the table is: [{ id, kind, cuts }]. */
export function setSupplies(fixtures) {
  SUPPLY = new Map(fixtures.map((f) => [`${familyOf(f.kind)}:${f.id}`, f.kind]));
  CUTS = new Map(fixtures.filter((f) => f.kind === "strip").map((f) => [f.id, new Set(f.cuts || [])]));
  COUNT = new Map(fixtures.filter((f) => f.kind === "cells").map((f) => [f.id, f.cells ?? 4]));
  PSU_V = new Map(fixtures.filter((f) => f.kind === "psu").map((f) => [f.id, f.volts ?? 5]));
  FGEN_M = new Map(fixtures.filter((f) => f.kind === "fgen").map((f) => [f.id, f.mode ?? 0]));
  INPUTS = new Map(fixtures.filter((f) => f.kind === "logic").map((f) => [f.id, f.inputs || [false, false, false, false]]));
  TRAINERS = fixtures.filter((f) => f.kind === "logic").map((f) => f.id);
  JOINTS = new Map(fixtures.filter((f) => f.kind === "perf").map((f) => [f.id, new Set(f.joints || [])]));
  PADS = new Map(fixtures.filter((f) => f.kind === "perf").map((f) => {
    const boss = new Map(), find = (h) => { while (boss.has(h) && boss.get(h) !== h) h = boss.get(h); return h; };
    for (const pair of f.bridges || []) { const [a, b] = pair.split("|"); const x = find(a), y = find(b); if (x !== y) boss.set(x, y); }
    return [f.id, new Map([...boss.keys()].map((h) => [h, find(h)]))];
  }));
}
/** a hole on a perfboard: a leg in it joins nothing until it is soldered */
export const needsSolder = (hole) => !isPost(hole) && boardKind(hole) === "perf";
export const isSoldered = (hole) => !!JOINTS.get(fxOf(hole))?.has(localOf(hole));
/* the parts, with each leg resting unsoldered in a perfboard hole marked as touching nothing */
function dried(parts) {
  if (!JOINTS.size) return parts;
  return parts.map((p) => {
    const dry = new Set(rawLegs(p).map((l) => l.hole).filter((h) => needsSolder(h) && !isSoldered(h)));
    if (!dry.size) return p;
    const q = { ...p, dry };
    return { ...q, a: dryMark(q, p.a), b: p.b && dryMark(q, p.b) };
  });
}
/** which kind of board a hole is on: "board", "strip" or "perf" */
export const boardKind = (hole) => SUPPLY.get(`board:${fxOf(hole)}`) || "board";
/** is this hole one where the strip has been cut away? */
export const isCut = (hole) => !isPost(hole) && !!CUTS.get(fxOf(hole))?.has(localOf(hole));
let TRAINERS = [];
export const cellKind = (fx) => SUPPLY.get(`battery:${fx}`) || "battery";
/** a battery's volts, the resistance of its insides and its name */
export const cellOf = (fx) => {
  if (cellKind(fx) === "fgen") {
    const [wave, hz] = FGEN.modes[FGEN_M.get(fx) ?? 0] || FGEN.modes[0];
    return { volts: FGEN.amp * waveAt(wave, hz, CLOCK), ohms: FGEN.ohms, name: `${hz} Hz ${wave}`, fgen: true, wave, hz };
  }
  if (cellKind(fx) === "psu") { const v = PSU_V.get(fx) ?? 5; return { volts: v, ohms: PSU.ohms, name: `${v} V`, psu: true }; }
  if (cellKind(fx) !== "cells") return CELLS[cellKind(fx)] || CELLS.battery;
  const n = COUNT.get(fx) ?? 4;
  return { volts: 1.5 * n, ohms: Math.max(0.05, 0.2 * n), name: `${+(1.5 * n).toFixed(1)} V` };
};
/** may this hole take another leg? (a peg or spring takes several) */
export const stacks = (hole) => !isPost(hole) && STACKS.has(boardKind(hole));
const logicOf = (fx) => LOGIC[SUPPLY.get(`uno:${fx}`)] || 5;

/* An NPN transistor: once its base is 0.7 V above its emitter, current flows in
   at the base, and beta times as much may flow in at the collector, both leaving
   by the emitter. When the collector cannot take that much (the load in its way
   is too big), it is "saturated": fully on, with only 0.1 V left across it. */
export const NPN = { vbe: 0.7, rbe: 50, beta: 100, vsat: 0.1, rsat: 1, maxC: 1, maxB: 0.1, name: "BC337" };
/* A PNP (BC327) is an NPN turned inside out: its emitter goes to +, and pulling its
   base 0.7 V BELOW the emitter lets current out of its collector. */
const BJTS = new Set(["npn", "pnp"]);
const pol = (p) => (p.type === "pnp" ? -1 : 1);
/* An N-channel MOSFET (2N7000; legs S, G, D): its gate takes no current at all; a
   gate 2 V or more above the source opens the drain to the source (a few ohms). */
export const NMOS = { vth: 2, ohms: 2, maxD: 0.5, name: "2N7000" };
/* An op-amp (LM358, two in one chip): its output moves to make + and − inputs
   equal (as far as its supply lets it: from 0 V to 1.5 V under VCC). */
export const OPAMP = { gain: 1e5, ohms: 50, headroom: 1.5 };
/* A mini oscilloscope (legs GND, CH1, CH2): each input looks into 1 MΩ, so it barely
   disturbs what it measures. A logic probe (legs −, +, TIP) runs from the circuit's
   own supply: HIGH over 70 % of it, LOW under 30 %, and nothing in between. */
export const SCOPE = { ohms: 1e6, seconds: 2 };
export const PROBE = { ohms: 10000, tip: 1e6, high: 0.7, low: 0.3 };
/* A 555 timer: a flip-flop set when TRIG falls under 1/3 of VCC (OUT high), reset when
   THR rises over 2/3 (OUT low, DIS joined to GND). RESET low holds OUT low. */
const T555 = { low: 1 / 3, high: 2 / 3 };
/* A 4511 decoder: the four BCD inputs (D C B A, A the 1s) become the seven segment
   lines for a common-cathode display. LT low lights all; BL low blanks. */
const SEGMENTS = ["a", "b", "c", "d", "e", "f", "g"];
const DIGITS = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "cdefg", "abc", "abcdefg", "abcfg"];

/* Chips. front: the legs along row e, left to right (pin 1 is at the left, by
   the notch); back: the legs along row f, left to right. A logic chip works on
   2 to 6 volts between VCC and GND; its outputs switch to one or the other. */
const QUAD_FRONT = ["1A", "1B", "1Y", "2A", "2B", "2Y", "GND"], QUAD_BACK = ["VCC", "4B", "4A", "4Y", "3B", "3A", "3Y"];
export const CHIPS = {
  and: { name: "74HC08", title: "AND gate chip", gate: "and", front: QUAD_FRONT, back: QUAD_BACK },
  or: { name: "74HC32", title: "OR gate chip", gate: "or", front: QUAD_FRONT, back: QUAD_BACK },
  nand: { name: "74HC00", title: "NAND gate chip", gate: "nand", front: QUAD_FRONT, back: QUAD_BACK },
  xor: { name: "74HC86", title: "XOR gate chip", gate: "xor", front: QUAD_FRONT, back: QUAD_BACK },
  nor: { name: "74HC02", title: "NOR gate chip", gate: "nor", front: ["1Y", "1A", "1B", "2Y", "2A", "2B", "GND"], back: ["VCC", "4Y", "4B", "4A", "3Y", "3B", "3A"] },
  t555: { name: "NE555", title: "555 timer chip", front: ["GND", "TRIG", "OUT", "RESET"], back: ["VCC", "DIS", "THR", "CTRL"] },
  amp: { name: "LM358", title: "Op-amp chip (two op-amps)", front: ["1OUT", "1IN−", "1IN+", "GND"], back: ["VCC", "2OUT", "2IN−", "2IN+"], amps: [["1OUT", "1IN−", "1IN+"], ["2OUT", "2IN−", "2IN+"]] },
  a741: { name: "LM741", title: "Op-amp chip (one op-amp)", front: ["NULL", "IN−", "IN+", "GND"], back: ["NC", "VCC", "OUT", "NULL"], amps: [["OUT", "IN−", "IN+"]] },
  bcd: { name: "74HC4511", title: "BCD to 7-segment decoder", front: ["B", "C", "LT", "BL", "LE", "D", "A", "GND"], back: ["VCC", "f", "g", "a", "b", "c", "d", "e"] },
  not: { name: "74HC04", title: "NOT gate chip", gate: "not", front: ["1A", "1Y", "2A", "2Y", "3A", "3Y", "GND"], back: ["VCC", "6A", "6Y", "5A", "5Y", "4A", "4Y"] },
  mcu: { name: "PREP-8", title: "Microcontroller chip", front: ["2", "3", "4", "GND"], back: ["VCC", "NC", "NC", "5"] },
  nano: { name: "PREP NANO", title: "Nano board", front: ["2", "3", "4", "5", "NC", "GND"], back: ["5V", "NC", "NC", "NC", "NC", "GND"] },
};
export const CHIP_VOLTS = { min: 1.8, max: 6.5 };
const R_OUT = 25; // a chip's output, switched to VCC or to GND
const GATES = { and: (a, b) => a && b, or: (a, b) => a || b, nand: (a, b) => !(a && b), not: (a) => !a, xor: (a, b) => a !== b, nor: (a, b) => !(a || b) };
const GATE_WORDS = { and: "AND", or: "OR", nand: "NAND", not: "NOT", xor: "XOR", nor: "NOR" };
/** a chip's gates: [output pin, its input pins…] */
export const gatesOf = (spec) => {
  const all = [...spec.front, ...spec.back];
  return spec.gate ? all.filter((n) => n.endsWith("Y")).sort().map((y) => [y, ...all.filter((n) => n[0] === y[0] && n !== y).sort()]) : [];
};
export const chipSpan = (chip) => (CHIPS[chip] || CHIPS.and).front.length;
const holeAt = (h) => /^([a-z]+)(\d+)$/.exec(localOf(h || "").split("~")[0]);
/* A leg resting in a perfboard hole that has not been soldered touches nothing: inside
   the solver it is given a hole of its own, "<hole>~<part id>" (see dried, nodeOf). */
const dryMark = (p, hole) => { const base = hole.split("~")[0]; return p.dry?.has(base) ? `${base}~${p.id}` : base; };
/** every leg of a part: [{ hole, pin }] (pin: its name on a chip; C, B, E on a transistor) */
export function legsOf(p) {
  const legs = rawLegs(p);
  return p.dry ? legs.map((l) => ({ ...l, hole: dryMark(p, l.hole) })) : legs;
}
function rawLegs(p) {
  if (p.type === "chip") {
    const spec = CHIPS[p.chip] || CHIPS.and, m = holeAt(p.a), fx = fxOf(p.a);
    if (!m) return [];
    const c = +m[2], back = String.fromCharCode(m[1].charCodeAt(0) + 1);
    return [...spec.front.map((pin, i) => ({ hole: inFx(fx, m[1] + (c + i)), pin })),
      ...spec.back.map((pin, i) => ({ hole: inFx(fx, back + (c + i)), pin }))];
  }
  if (BJTS.has(p.type)) return [{ hole: p.a, pin: "C" }, { hole: wiper(p), pin: "B" }, { hole: p.b, pin: "E" }];
  if (p.type === "nmos") return [{ hole: p.a, pin: "S" }, { hole: wiper(p), pin: "G" }, { hole: p.b, pin: "D" }];
  if (SPDT.has(p.type)) return [{ hole: p.a, pin: "A" }, { hole: wiper(p), pin: "COM" }, { hole: p.b, pin: "B" }];
  if (p.type === "dpdt") {
    const m = holeAt(p.a), fx = fxOf(p.a);
    if (!m) return [];
    const c = +m[2], back = String.fromCharCode(m[1].charCodeAt(0) + 1);
    return ["1A", "1COM", "1B"].map((pin, i) => ({ hole: inFx(fx, m[1] + (c + i)), pin }))
      .concat(["2A", "2COM", "2B"].map((pin, i) => ({ hole: inFx(fx, back + (c + i)), pin })));
  }
  if (p.type === "pot") return [{ hole: p.a }, { hole: p.b }, { hole: wiper(p) }];
  if (p.type === "servo") return [{ hole: p.a, pin: "−" }, { hole: wiper(p), pin: "+" }, { hole: p.b, pin: "S" }];
  if (p.type === "scope") return [{ hole: p.a, pin: "GND" }, { hole: wiper(p), pin: "CH1" }, { hole: p.b, pin: "CH2" }];
  if (p.type === "probe") return [{ hole: p.a, pin: "−" }, { hole: wiper(p), pin: "+" }, { hole: p.b, pin: "TIP" }];
  if (p.type === "xup" || p.type === "xdown") {
    const m = holeAt(p.a), fx = fxOf(p.a);
    if (!m) return [];
    const c = +m[2], back = String.fromCharCode(m[1].charCodeAt(0) + 1);
    return [{ hole: inFx(fx, m[1] + c), pin: "P1" }, { hole: inFx(fx, m[1] + (c + 2)), pin: "P2" }, { hole: inFx(fx, back + c), pin: "S1" }, { hole: inFx(fx, back + (c + 2)), pin: "S2" }];
  }
  if (p.type === "relay" || p.type === "opto") {
    const m = holeAt(p.a), fx = fxOf(p.a);
    if (!m) return [];
    const c = +m[2], back = String.fromCharCode(m[1].charCodeAt(0) + 1);
    const [front, rear] = p.type === "relay" ? [["L1", "COM", "L2"], ["NC", null, "NO"]] : [["A", "K"], ["C", "E"]];
    return [...front.map((pin, i) => ({ hole: inFx(fx, m[1] + (c + i)), pin })), ...rear.map((pin, i) => ({ hole: inFx(fx, back + (c + i)), pin }))].filter((l) => l.pin);
  }
  if (RGB.has(p.type)) {
    // four legs in a row: R, the common (the longest leg), G, B
    const m = holeAt(p.a), fx = fxOf(p.a);
    if (!m) return [];
    return ["R", p.type === "rgbca" ? "+" : "−", "G", "B"].map((pin, i) => ({ hole: inFx(fx, m[1] + (+m[2] + i)), pin }));
  }
  if (p.type in DISPLAYS) {
    const m = holeAt(p.a), fx = fxOf(p.a);
    if (!m) return [];
    const c = +m[2], back = String.fromCharCode(m[1].charCodeAt(0) + 1), d = DISPLAYS[p.type];
    return [...d.front.map((pin, i) => ({ hole: inFx(fx, m[1] + (c + i)), pin })),
      ...d.back.map((pin, i) => ({ hole: inFx(fx, back + (c + i)), pin }))].filter((l) => l.pin !== "NC");
  }
  return [{ hole: p.a }, { hole: p.b }];
}
const RGB = new Set(["rgbcc", "rgbca"]);
/* Displays that sit across the middle gap like a chip: which leg is which, front row
   (row e) then back row (row f). A 7-segment display, common cathode: each segment an
   LED from its leg to the common (−). The dot matrix, 5 columns × 7 rows: each dot an LED
   from its row's leg (+, R1–R7 along the front) to its column's leg (−, C1–C5 at the back). */
export const DISPLAYS = {
  seg7: { front: ["e", "d", "−", "c", "dp"], back: ["g", "f", "−", "a", "b"], name: "7-SEG" },
  matrix: { front: ["R1", "R2", "R3", "R4", "R5", "R6", "R7"], back: ["NC", "C1", "C2", "C3", "C4", "C5", "NC"], name: "5×7" },
};
/** The LEDs inside a part that has more than one (bi-colour, RGB, displays), each as an
 *  LED of its own with an id "part:key"; a display's two common legs are joined inside. */
export function inner(p) {
  const led = (key, a, b, colour) => ({ id: `${p.id}:${key}`, type: "led", a, b, colour, of: p.id, key });
  if (p.type === "bicolor") return [led("r", p.a, p.b, "red"), led("g", p.b, p.a, "green")];
  if (RGB.has(p.type)) {
    const legs = legsOf(p), com = legs[1].hole;
    return [["r", 0, "red"], ["g", 2, "green"], ["b", 3, "blue"]].map(([key, i, colour]) =>
      (p.type === "rgbcc" ? led(key, legs[i].hole, com, colour) : led(key, com, legs[i].hole, colour)));
  }
  if (p.type === "seg7") {
    const legs = legsOf(p), at = (pin) => legs.find((l) => l.pin === pin)?.hole, coms = legs.filter((l) => l.pin === "−");
    return [...["a", "b", "c", "d", "e", "f", "g", "dp"].map((k) => led(k, at(k), coms[0].hole, "red")),
      { id: `${p.id}:com`, type: "wire", a: coms[0].hole, b: coms[1].hole, of: p.id }];
  }
  if (p.type === "zener") return [{ id: `${p.id}:f`, type: "diode", a: p.a, b: p.b, of: p.id }, { id: `${p.id}:z`, type: "zen", a: p.b, b: p.a, of: p.id }];
  if (p.type === "scope" || p.type === "probe") {
    // what the inputs (and the probe's own electronics) draw
    const [a, m, b] = legsOf(p).map((l) => l.hole);
    return p.type === "scope"
      ? [{ id: `${p.id}:1`, type: "resistor", a: m, b: a, ohms: SCOPE.ohms, of: p.id }, { id: `${p.id}:2`, type: "resistor", a: b, b: a, ohms: SCOPE.ohms, of: p.id }]
      : [{ id: `${p.id}:p`, type: "resistor", a: m, b: a, ohms: PROBE.ohms, of: p.id }, { id: `${p.id}:t`, type: "resistor", a: b, b: a, ohms: PROBE.tip, of: p.id }];
  }
  if (p.type === "servo") {
    // inside, its motor and driver between + and −; its signal input barely takes any current
    const legs = legsOf(p);
    return [{ id: `${p.id}:m`, type: "resistor", a: legs[1].hole, b: legs[0].hole, ohms: SERVO.ohms, of: p.id },
      { id: `${p.id}:s`, type: "resistor", a: legs[2].hole, b: legs[0].hole, ohms: SERVO.signal, of: p.id }];
  }
  if (p.type === "opto") {
    // the infrared LED, and the phototransistor it shines on (kept under the part's own id)
    const legs = legsOf(p), at = (pin) => legs.find((l) => l.pin === pin).hole;
    return [led("ir", at("A"), at("K"), "ir"), p];
  }
  if (p.type === "matrix") {
    const legs = legsOf(p), at = (pin) => legs.find((l) => l.pin === pin)?.hole, out = [];
    for (let r = 1; r <= 7; r++) for (let c = 1; c <= 5; c++) out.push(led(`${r},${c}`, at(`R${r}`), at(`C${c}`), "red"));
    return out;
  }
  return null;
}
/** the bench with every many-LED part opened up into its LEDs */
const opened = (parts) => parts.flatMap((p) => inner(p) || [p]);
/** the holes a part's legs are in */
export const legHoles = (p) => legsOf(p).map((l) => l.hole);
/* the one-way parts: the volts they use up before they let current by, then their resistance */
const LED_DROPS = { red: 2, yellow: 2.1, green: 2.2, blue: 3, ir: 1.2 };
const oneWay = (p) => (p.type === "led" ? [LED_DROPS[p.colour] || 2, 10]
  : p.type === "diode" ? [0.7, 1] : p.type === "zen" ? [ZENER.volts, ZENER.ohms] : p.type === "buzzer" ? [1.5, 200] : null);
export const LDR = { light: 300, dark: 50000 };
/* A filament's resistance climbs about tenfold as it heats, so a cold bulb lets a
   rush of current through. hot: 1 is the bulb on 9 V. */
export const LAMP = { cold: 12, hot: 120, watts: (9 * 9) / 120, settle: 0.09 };
const lampOhms = (heat) => LAMP.cold + (LAMP.hot - LAMP.cold) * heat;
/* A turning motor pushes back against the battery (back-EMF), so it draws a lot
   of current to start and much less once it is up to speed. spin 1 ≈ 210 rpm. */
export const MOTOR = { ohms: 60, emf: 8, push: 10.2, drag: 0.333, start: 0.012, rub: 0.06 };
const ohmsOf = (p, dyn) => (meterOhms(p) ?? (p.type === "dmm" ? DMM.ohms[p.mode || "V"] : p.type === "resistor" || p.type === "knob" ? p.ohms
  : p.type === "lamp" ? lampOhms(dyn.temps.get(p.id) ?? 1) : p.type === "motor" ? MOTOR.ohms
    : p.type === "ldr" ? (p.dark ? LDR.dark : LDR.light) : p.type === "solenoid" ? SOLENOID.ohms : p.type === "piezo" ? 1e6
      : p.type === "solar" ? (SOLAR.levels[p.light ?? 0] ? SOLAR.ohms / SOLAR.levels[p.light ?? 0] : 1e7)
        : p.type === "ntc" || p.type === "ptc" ? thermOhms(p.type, tempOfPart(p))
          : p.type === "rain" ? rainOhms(p.wet) : null));
const emfOf = (p, dyn) => (p.type === "motor" ? MOTOR.emf * (dyn.spins.get(p.id) || 0)
  : p.type === "solar" ? (SOLAR.levels[p.light ?? 0] ? SOLAR.volts * (0.85 + 0.15 * SOLAR.levels[p.light ?? 0]) : 0)
  : p.type === "dmm" && p.mode === "ohm" ? DMM.test : 0);
/* A digital multimeter. On volts it barely takes any current (10 megohms); on mA
   the current goes through a 1 ohm shunt; on ohms its own 3 V pushes a current
   through 10 kilohms and whatever is between the leads, red + to black −, and it
   works the resistance out from how the volts divide. It shows up to 6000 counts. */
export const DMM = { modes: ["V", "mA", "ohm"], ohms: { V: 10e6, mA: 1, ohm: 10000 }, test: 3 };
/** what a multimeter shows for a reading: { digits, unit }; "OL" when it is over its range */
export function dmmText(mode, v) {
  const counts = (x) => { const a = Math.abs(x); return a < 6 ? x.toFixed(3) : a < 60 ? x.toFixed(2) : a < 600 ? x.toFixed(1) : x.toFixed(0); };
  if (v == null || Number.isNaN(v)) return { digits: "", unit: "" };
  if (mode === "ohm") {
    if (!Number.isFinite(v) || v > 60e6 || v < 0) return { digits: "OL", unit: "MΩ" };
    return v < 600 ? { digits: counts(v), unit: "Ω" } : v < 600e3 ? { digits: counts(v / 1e3), unit: "kΩ" } : { digits: counts(v / 1e6), unit: "MΩ" };
  }
  if (mode === "mA") return Math.abs(v) >= 600 ? { digits: "OL", unit: "mA" } : { digits: counts(v), unit: "mA" };
  if (Math.abs(v) >= 600) return { digits: "OL", unit: "V" };
  return Math.abs(v) < 0.6 ? { digits: counts(v * 1000), unit: "mV" } : { digits: counts(v), unit: "V" };
}
/* Moving-coil meters, as a school has them. A voltmeter takes a little current
   (20 kilohms for each volt of its range); an ammeter has a little resistance (its
   shunt); a galvanometer is a sensitive ammeter with its zero in the middle.
   steps: the small marks on the scale, every 5th longer, every 10th numbered. */
export const METERS = {
  voltmeter: { ohms: 200e3, unit: "V", full: 10, from: 0, steps: 50, name: "DC VOLTS", note: "20 kΩ/V" },
  ammeter: { ohms: 1, unit: "mA", full: 100, from: 0, scale: 1000, steps: 50, name: "DC mA", note: "1 Ω" },
  galvanometer: { ohms: 50, unit: "mA", full: 1, from: -1, scale: 1000, steps: 40, name: "GALVANOMETER", note: "50 Ω" },
};
/** where a reading puts the needle: 0 at the left of the scale, 1 at the right */
export const needleAt = (type, v) => ((v || 0) - METERS[type].from) / (METERS[type].full - METERS[type].from);
export const POT = 10000; // ohms, end to end
export const FUSE = { ohms: 0.1, blows: 1 }; // amps
const meterOhms = (p) => (p.type in METERS ? METERS[p.type].ohms : p.type === "fuse" ? FUSE.ohms : p.type === "breaker" ? BREAKER.ohms : null);
/** the hole a potentiometer's wiper sits in: half way between its two ends */
export function wiper(p) {
  const m = holeAt(p.a), n = holeAt(p.b);
  return m && n ? dryMark(p, inFx(fxOf(p.a), m[1] + Math.round((+m[2] + +n[2]) / 2))) : null;
}
const closes = (p) => p.type === "wire" || ((p.type === "switch" || p.type === "button") && p.on);
const R_PIN = 25, PIN_VOLTS = 5, SIGNAL = ["u2", "u3", "u4", "u5"];
/* the parts that burn out and are left open: LEDs are handled on their own */
const BREAKS = new Set(["fuse", "chip", "npn", "pnp", "nmos", "breaker", "servo", "ecap"]);
/* which board, battery or controller a hole is on ("" for the first), and its name there */
export const fxOf = (hole) => { const i = hole.indexOf("/"); return i < 0 ? "" : hole.slice(0, i); };
export const localOf = (hole) => hole.slice(hole.indexOf("/") + 1);
export const inFx = (fx, local) => (fx ? `${fx}/${local}` : local);
export const isPost = (hole) => /^(bat|u|l[sl]\d|m[pn]$)/.test(localOf(hole)); // (mp, mn: the terminals of the clothes line's motor)
/** what a hole belongs to: "battery", "uno" or "board" (a logic trainer's posts are on its board) */
export const kindOfHole = (hole) => (/^m[pn]$/.test(localOf(hole)) ? "tool" : localOf(hole).startsWith("bat") ? "battery" : /^l[sl]\d/.test(localOf(hole)) || !isPost(hole) ? "board" : "uno");
export const LED_MAX = 0.03; // amps; more than this and it burns out

/* a clothes line has a motor of its own between its two terminals: to the circuit it is a
   motor like any other */
export const lineMotors = (fixtures) => fixtures.filter((f) => f.kind === "airer").map((f) => ({ id: `airer:${f.id}`, type: "motor", a: inFx(f.id, "mp"), b: inFx(f.id, "mn") }));

export function nodeOf(hole) {
  if (hole.includes("~")) return `dry:${hole}`; // an unsoldered leg: on its own
  if (isPost(hole)) return hole;
  const fx = fxOf(hole), h = localOf(hole), kind = boardKind(hole);
  // a perfboard's pads are each on their own, unless a solder bridge joins them
  if (kind === "perf") return inFx(fx, `P${PADS.get(fx)?.get(h) || h}`);
  if (kind === "snap" || kind === "spring") return inFx(fx, `P${h}`);
  if (kind === "pcb") {
    const plane = /^([tb])([pn])\d+$/.exec(h);
    return plane ? inFx(fx, plane[2] === "p" ? "VCC" : "GND") : inFx(fx, `P${h}`);
  }
  if (kind === "logic") {
    // the trainer's two rails of each sign are joined to its supply
    const rail = /^[tb]([pn])\d+$/.exec(h);
    if (rail) return inFx(fx, rail[1] === "p" ? "L+" : "L-");
  }
  if (kind === "strip") {
    const m = /^([a-z]+)(\d+)$/.exec(h), cuts = CUTS.get(fx);
    if (cuts?.has(h)) return inFx(fx, `X${h}`); // the copper round a cut hole is gone: it joins nothing
    const at = STRIP_ROWS.indexOf(m[1]);
    // which piece of the column's strip: how many cuts lie in front of it
    let piece = 0;
    for (let k = 0; k < at; k++) if (cuts?.has(STRIP_ROWS[k] + m[2])) piece++;
    return inFx(fx, `S${m[2]}.${piece}`);
  }
  const rail = /^([tb][pn])\d+$/.exec(h);
  if (rail) return inFx(fx, rail[1]);
  const m = /^([a-j])(\d+)$/.exec(h);
  return inFx(fx, (m[1] <= "e" ? "B" : "T") + m[2]);
}

/* the batteries and controllers the parts are wired to; the first of each is always there */
function sources(parts) {
  const cells = new Set([""]), unos = new Set([""]);
  for (const p of parts) for (const h of [p.a, p.b]) if (isPost(h) && !["board", "tool"].includes(kindOfHole(h))) (kindOfHole(h) === "battery" ? cells : unos).add(fxOf(h));
  return { cells: [...cells], unos: [...unos] };
}

/* Solve G·v = i by elimination. The battery's − post is the 0 V reference. */
function gauss(G, i) {
  const n = i.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(G[r][c]) > Math.abs(G[p][c])) p = r;
    [G[c], G[p]] = [G[p], G[c]];
    [i[c], i[p]] = [i[p], i[c]];
    for (let r = c + 1; r < n; r++) {
      const f = G[r][c] / G[c][c];
      if (!f) continue;
      for (let k = c; k < n; k++) G[r][k] -= f * G[c][k];
      i[r] -= f * i[c];
    }
  }
  const v = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = i[r];
    for (let k = r + 1; k < n; k++) s -= G[r][k] * v[k];
    v[r] = s / G[r][r];
  }
  return v;
}

function voltages(parts, on, pins, dyn, st = { npn: new Map(), outs: new Map() }) {
  const index = new Map();
  const at = (node) => {
    if (node === "bat-") return -1;
    if (!index.has(node)) index.set(node, index.size);
    return index.get(node);
  };
  const { cells, unos } = sources(parts);
  for (const fx of cells) { at(inFx(fx, "bat+")); at(inFx(fx, "bat-")); }
  for (const fx of unos) for (const pin of ["u5v", "ugnd", ...SIGNAL]) at(inFx(fx, pin));
  for (const fx of TRAINERS) for (const pin of ["L+", "L-", ...TRAINER.inputs, ...TRAINER.lamps]) at(inFx(fx, pin));
  for (const p of parts) for (const l of legsOf(p)) at(nodeOf(l.hole));
  const n = index.size;
  const G = Array.from({ length: n }, () => new Array(n).fill(0));
  const I = new Array(n).fill(0);
  for (let k = 0; k < n; k++) G[k][k] = 1e-9;
  const join = (x, y, g) => {
    if (x >= 0) G[x][x] += g;
    if (y >= 0) G[y][y] += g;
    if (x >= 0 && y >= 0) { G[x][y] -= g; G[y][x] -= g; }
  };
  const feed = (x, amps) => { if (x >= 0) I[x] += amps; };

  const source = (x, gnd, volts, ohms) => {
    join(x, gnd, 1 / ohms);
    feed(x, volts / ohms);
    feed(gnd, -volts / ohms);
  };
  // each battery: its volts behind the resistance of its insides (the first one's − is the 0 V everything is measured from)
  for (const fx of cells) {
    const plus = at(inFx(fx, "bat+")), minus = at(inFx(fx, "bat-"));
    if (st.cc?.has(fx)) {
      // a power supply on its current limit: a steady PSU.limit amps out of +, whatever the volts
      join(plus, minus, 1e-6);
      feed(plus, PSU.limit);
      feed(minus, -PSU.limit);
    } else source(plus, minus, cellOf(fx).volts, cellOf(fx).ohms);
  }
  // each controller: its 5 V (or 3.3 V), and each pin either driven by the code or listening
  for (const fx of unos) {
    const gnd = at(inFx(fx, "ugnd")), volts = logicOf(fx);
    source(at(inFx(fx, "u5v")), gnd, volts, 1);
    for (const pin of SIGNAL) {
      if (pin in pins) source(at(inFx(fx, pin)), gnd, pins[pin] ? volts : 0, R_PIN);
      else join(at(inFx(fx, pin)), gnd, 1e-6);
    }
  }
  // each logic trainer: 5 V on its rails, its switches driving their posts, its lamps listening
  for (const fx of TRAINERS) {
    const plus = at(inFx(fx, "L+")), gnd = at(inFx(fx, "L-"));
    source(plus, gnd, TRAINER.volts, TRAINER.ohms);
    const ins = INPUTS.get(fx) || [];
    TRAINER.inputs.forEach((pin, k) => source(at(inFx(fx, pin)), gnd, ins[k] ? TRAINER.volts : 0, R_PIN));
    for (const pin of TRAINER.lamps) join(at(inFx(fx, pin)), gnd, 1 / TRAINER.lampOhms);
  }
  const add = (r, c, g) => { if (r >= 0 && c >= 0) G[r][c] += g; };
  for (const p of parts) {
    if (BJTS.has(p.type)) {
      // (a PNP is the same with every voltage and current turned round: sg = −1)
      const c = at(nodeOf(p.a)), b = at(nodeOf(wiper(p))), e = at(nodeOf(p.b)), mode = st.npn.get(p.id) || "off", sg = pol(p);
      if (mode === "off") continue;
      // the base to the emitter: a one-way gate, like a diode
      join(b, e, 1 / NPN.rbe);
      feed(b, sg * NPN.vbe / NPN.rbe);
      feed(e, -sg * NPN.vbe / NPN.rbe);
      if (mode === "active") {
        // the collector current is beta times the base current: k (Vb − Ve − 0.7), from C to E
        const k = NPN.beta / NPN.rbe;
        add(c, b, k); add(c, e, -k); add(e, b, -k); add(e, e, k);
        feed(c, sg * k * NPN.vbe);
        feed(e, -sg * k * NPN.vbe);
      } else {
        join(c, e, 1 / NPN.rsat);
        feed(c, sg * NPN.vsat / NPN.rsat);
        feed(e, -sg * NPN.vsat / NPN.rsat);
      }
      continue;
    }
    if (p.type === "nmos") {
      join(at(nodeOf(p.b)), at(nodeOf(p.a)), st.mos?.has(p.id) ? 1 / NMOS.ohms : 1e-9);
      continue;
    }
    if (p.type === "chip") {
      const legs = legsOf(p), node = (name) => legs.filter((l) => l.pin === name).map((l) => at(nodeOf(l.hole)));
      // legs with the same name are joined inside it
      for (const name of new Set(legs.map((l) => l.pin))) {
        if (name === "NC") continue;
        const [n0, ...more] = node(name);
        more.forEach((n) => join(n0, n, 1 / R_WIRE));
      }
      const gnd = node("GND")[0];
      if (p.chip === "nano") {
        // powered by its USB lead: 5 V out of its 5V leg, and the code on its pins
        source(node("5V")[0], gnd, PIN_VOLTS, 1);
        for (const pin of SIGNAL) {
          const n = node(pin.slice(1))[0];
          if (pin in pins) source(n, gnd, pins[pin] ? PIN_VOLTS : 0, R_PIN);
          else join(n, gnd, 1e-6);
        }
        continue;
      }
      const vcc = node("VCC")[0], outs = st.outs.get(p.id);
      join(vcc, gnd, 1e-5); // what it takes to run, a tiny current
      // an input left joined to nothing reads as off (a real one would wander)
      for (const l of legs) if (l.pin !== "VCC" && l.pin !== "GND" && l.pin !== "NC" && !outs?.has(l.pin)) join(at(nodeOf(l.hole)), gnd, 1e-7);
      if (outs) for (const [pin, high] of outs) if (high !== null) join(node(pin)[0], high ? vcc : gnd, 1 / R_OUT);
      // each op-amp: its output pulled toward gain × (+ − −) above GND, or against a rail
      for (const [o, minus, plus] of (CHIPS[p.chip] || {}).amps || []) {
        const mode = st.amp?.get(`${p.id}:${o}`) || "lin", out = node(o)[0], g = 1 / OPAMP.ohms;
        if (mode === "hi") { join(out, vcc, g); feed(out, -OPAMP.headroom * g); feed(vcc, OPAMP.headroom * g); }
        else if (mode === "lo") join(out, gnd, g);
        else {
          // the current out of the output: g (Vout − Vgnd − gain (V+ − V−)), and back in at GND
          const k = g * OPAMP.gain, ip = node(plus)[0], im = node(minus)[0];
          add(out, out, g); add(out, gnd, -g); add(out, ip, -k); add(out, im, k);
          add(gnd, out, -g); add(gnd, gnd, g); add(gnd, ip, k); add(gnd, im, -k);
        }
      }
      continue;
    }
    if (p.type === "xup" || p.type === "xdown") {
      // the primary draws current; the secondary gives n × the primary's change (a step behind)
      const legs = legsOf(p), node = (pin) => at(nodeOf(legs.find((l) => l.pin === pin).hole));
      const n = XFMR.ratio[p.type], hp = dyn.xf?.get(p.id)?.hp || 0;
      join(node("P1"), node("P2"), 1 / XFMR.primary);
      source(node("S1"), node("S2"), n * hp, XFMR.secondary * n * n);
      continue;
    }
    if (p.type === "relay" || p.type === "opto") {
      const legs = legsOf(p), node = (pin) => at(nodeOf(legs.find((l) => l.pin === pin).hole));
      if (p.type === "relay") {
        join(node("L1"), node("L2"), 1 / RELAY.ohms); // the coil
        join(node("COM"), node(st.relay?.has(p.id) ? "NO" : "NC"), 1 / R_WIRE);
      } else join(node("C"), node("E"), st.opto?.has(p.id) ? 1 / OPTO.ohms : 1e-9);
      continue;
    }
    if (SPDT.has(p.type) || p.type === "dpdt") {
      // the common leg of each pole joined to A when off, to B when on
      const legs = legsOf(p), node = (pin) => at(nodeOf(legs.find((l) => l.pin === pin).hole));
      for (const pole of p.type === "dpdt" ? ["1", "2"] : [""]) join(node(`${pole}COM`), node(`${pole}${p.on ? "B" : "A"}`), 1 / R_WIRE);
      continue;
    }
    const x = at(nodeOf(p.a)), y = at(nodeOf(p.b));
    if (p.type in CAPS) {
      // backward Euler: a conductance C/dt with the charge it had pushing back
      if (dyn.dt) { const g = capOf(p) / dyn.dt, v0 = dyn.caps?.get(p.id) || 0; join(x, y, g); feed(x, g * v0); feed(y, -g * v0); }
      else join(x, y, 1e-9);
      continue;
    }
    if (p.type === "coil") {
      // its wire's resistance in series with L: the current it carried keeps going
      if (dyn.dt) { const g = 1 / (COIL.ohms + COIL.henry / dyn.dt), i0 = dyn.coils?.get(p.id) || 0, keep = g * (COIL.henry / dyn.dt) * i0; join(x, y, g); feed(x, -keep); feed(y, keep); }
      else join(x, y, 1 / COIL.ohms);
      continue;
    }
    if (p.type === "pot") {
      // the track from end to end, cut in two where the wiper touches it
      const w = at(nodeOf(wiper(p))), t = p.turn ?? 0.5;
      join(x, w, 1 / Math.max(1, POT * t));
      join(w, y, 1 / Math.max(1, POT * (1 - t)));
    }
    else if (closes(p)) join(x, y, 1 / R_WIRE);
    else if (ohmsOf(p, dyn)) {
      const r = ohmsOf(p, dyn), e = emfOf(p, dyn);
      join(x, y, 1 / r);
      feed(x, e / r);
      feed(y, -e / r);
    }
    else if (oneWay(p) && on.has(p.id)) {
      const [drop, r] = oneWay(p);
      join(x, y, 1 / r);
      feed(x, drop / r);
      feed(y, -drop / r);
    }
  }
  const v = gauss(G, I);
  const volts = (node) => (node === "bat-" ? 0 : v[index.get(node)] ?? 0);
  volts.cells = cells;
  volts.unos = unos;
  return volts;
}

/** One steady state. LEDs in `burnt` are broken (open). */
/* what a transistor does next: "off", "active" or "sat" */
function npnMode(p, V, mode) {
  const sg = pol(p), vb = sg * V(nodeOf(wiper(p))), vc = sg * V(nodeOf(p.a)), ve = sg * V(nodeOf(p.b));
  if (mode === "off") return vb - ve > NPN.vbe + 1e-6 ? "active" : "off";
  const ib = (vb - ve - NPN.vbe) / NPN.rbe;
  if (ib < -1e-9) return "off";
  if (mode === "active") return vc - ve < NPN.vsat - 1e-6 ? "sat" : "active";
  return (vc - ve - NPN.vsat) / NPN.rsat > NPN.beta * ib * 1.0001 + 1e-9 ? "active" : "sat";
}
/* a chip's volts, and what its outputs would be: null when it has no power */
function chipState(p, V, pins, latch = null) {
  const legs = legsOf(p), v = (name) => V(nodeOf(legs.find((l) => l.pin === name).hole));
  const spec = CHIPS[p.chip] || CHIPS.and;
  if (p.chip === "nano") return { supply: v("5V") - v("GND"), outs: null, gates: [] };
  const supply = v("VCC") - v("GND");
  if (supply < CHIP_VOLTS.min) return { supply, outs: null, gates: [] };
  const high = (name) => v(name) - v("GND") > supply / 2;
  const outs = new Map(), gates = [];
  const up = (name) => (v(name) - v("GND")) / supply;
  if (p.chip === "mcu") {
    for (const pin of SIGNAL) if (pin in pins) outs.set(pin.slice(1), !!pins[pin]);
  } else if (p.chip === "t555") {
    // set below a third, reset above two thirds, otherwise it remembers
    let q = latch ?? false;
    if (up("THR") > T555.high) q = false;
    if (up("TRIG") < T555.low) q = true;
    if (up("RESET") < 0.3) q = false;
    outs.set("OUT", q);
    outs.set("DIS", q ? null : false);
  } else if (p.chip === "bcd") {
    const n = (high("D") ? 8 : 0) + (high("C") ? 4 : 0) + (high("B") ? 2 : 0) + (high("A") ? 1 : 0);
    const lit = !high("LT") ? "abcdefg" : !high("BL") ? "" : DIGITS[n] || ""; // 10 to 15: blank
    for (const k of SEGMENTS) outs.set(k, lit.includes(k));
    gates.push({ bcd: n, lit });
  } else if (spec.amps) {
    // the op-amps' outputs are stamped in voltages(); nothing digital here
  } else {
    for (const [y, ...ins] of gatesOf(spec)) {
      const bits = ins.map(high), out = !!GATES[spec.gate](...bits);
      outs.set(y, out);
      gates.push({ y, ins, bits, out });
    }
  }
  return { supply, outs, gates };
}
const sameOuts = (a, b) => (!a || !b ? !a === !b : a.size === b.size && [...a].every(([k, v]) => b.get(k) === v));

function steady(all, burnt, pins, dyn) {
  all = dried(all);
  const parts = opened(all.filter((p) => !(BREAKS.has(p.type) && burnt.has(p.id)))); // a blown fuse, a burnt chip: a gap
  const valves = parts.filter((p) => oneWay(p) && !burnt.has(p.id));
  const npns = parts.filter((p) => BJTS.has(p.type)), mosfets = parts.filter((p) => p.type === "nmos"), chips = parts.filter((p) => p.type === "chip" && p.chip !== "nano");
  const on = new Set(), st = { npn: new Map(), outs: new Map(), cc: new Set(), relay: new Set(), opto: new Set(), mos: new Set(), amp: new Map() };
  const amps = parts.filter((p) => p.type === "chip" && CHIPS[p.chip]?.amps);
  // a 555 remembers whether it was set: from the last moment (dyn), then as it settles now
  const latchOf = (p) => (st.outs.has(p.id) ? st.outs.get(p.id).get("OUT") : dyn.latch?.get(p.id) ?? false);
  const relays = parts.filter((p) => p.type === "relay"), optos = parts.filter((p) => p.type === "opto");
  const psus = sources(parts).cells.filter((fx) => cellOf(fx).psu);
  let V, settled = false;
  for (let pass = 0; pass < 80 + 2 * valves.length; pass++) {
    V = voltages(parts, on, pins, dyn, st);
    let changed = false;
    // one change at a time, so two LEDs side by side cannot chase each other
    for (const p of valves) {
      const across = V(nodeOf(p.a)) - V(nodeOf(p.b));
      const [drop] = oneWay(p);
      const should = on.has(p.id) ? across > drop : across > drop + 1e-6;
      if (should === on.has(p.id)) continue;
      if (should) on.add(p.id); else on.delete(p.id);
      changed = true;
      break;
    }
    if (!changed) {
      for (const p of npns) {
        const was = st.npn.get(p.id) || "off", next = npnMode(p, V, was);
        if (next === was) continue;
        st.npn.set(p.id, next);
        changed = true;
        break;
      }
    }
    if (!changed) {
      for (const p of chips) {
        const next = chipState(p, V, pins, latchOf(p)).outs;
        if (sameOuts(st.outs.get(p.id), next)) continue;
        if (next) st.outs.set(p.id, next); else st.outs.delete(p.id);
        changed = true;
      }
    }
    if (!changed) {
      // a MOSFET's gate opens it past its threshold (a little lower to close again)
      for (const p of mosfets) {
        const vgs = V(nodeOf(wiper(p))) - V(nodeOf(p.a)), was = st.mos.has(p.id);
        const now = was ? vgs > NMOS.vth - 0.1 : vgs > NMOS.vth;
        if (now === was) continue;
        if (now) st.mos.add(p.id); else st.mos.delete(p.id);
        changed = true;
        break;
      }
    }
    if (!changed) {
      // an op-amp's output runs into a rail, or comes back off it
      for (const p of amps) {
        const legs = legsOf(p), v = (pin) => V(nodeOf(legs.find((l) => l.pin === pin).hole)), gnd = v("GND"), top = v("VCC") - gnd - OPAMP.headroom;
        for (const [o, minus, plus] of CHIPS[p.chip].amps) {
          const key = `${p.id}:${o}`, mode = st.amp.get(key) || "lin", want = OPAMP.gain * (v(plus) - v(minus));
          const next = mode === "lin" ? (v(o) - gnd > top + 1e-6 ? "hi" : v(o) - gnd < -1e-6 ? "lo" : "lin")
            : mode === "hi" ? (want < top ? "lin" : "hi") : (want > 0 ? "lin" : "lo");
          if (next === mode) continue;
          st.amp.set(key, next);
          changed = true;
        }
        if (changed) break;
      }
    }
    if (!changed) {
      // a relay pulls in past its pull-in volts and lets go below its drop-out volts
      for (const p of relays) {
        const legs = legsOf(p), v = (pin) => V(nodeOf(legs.find((l) => l.pin === pin).hole));
        const across = Math.abs(v("L1") - v("L2")), was = st.relay.has(p.id);
        const next = was ? across > RELAY.drop : across > RELAY.pull;
        if (next === was) continue;
        if (next) st.relay.add(p.id); else st.relay.delete(p.id);
        changed = true;
        break;
      }
    }
    if (!changed) {
      // an optocoupler's transistor conducts while its LED shines
      for (const p of optos) {
        const legs = legsOf(p), v = (pin) => V(nodeOf(legs.find((l) => l.pin === pin).hole));
        const ir = on.has(`${p.id}:ir`) ? (v("A") - v("K") - LED_DROPS.ir) / 10 : 0, was = st.opto.has(p.id);
        const next = was ? ir > OPTO.off : ir > OPTO.on;
        if (next === was) continue;
        if (next) st.opto.add(p.id); else st.opto.delete(p.id);
        changed = true;
        break;
      }
    }
    if (!changed) {
      // a supply asked for more than its limit holds its current; one whose load lets go goes back to its set volts
      for (const fx of psus) {
        const across = V(inFx(fx, "bat+")) - V(inFx(fx, "bat-")), c = cellOf(fx);
        const next = st.cc.has(fx) ? across < c.volts : (c.volts - across) / c.ohms > PSU.limit;
        if (next === st.cc.has(fx)) continue;
        if (next) st.cc.add(fx); else st.cc.delete(fx);
        changed = true;
        break;
      }
    }
    if (!changed) { settled = true; break; }
  }
  if (!settled) V = voltages(parts, on, pins, dyn, st); // the volts as the parts were left
  const stamped = st.outs;
  const state = new Map(), loads = new Map(), meters = new Map(), fuses = new Map(), dmms = new Map(), piezos = new Map();
  // capacitors' volts, coils' currents, transformers' primary volts: what step() carries on from
  const caps = new Map(), coils = new Map(), xfIn = new Map(), zeners = new Map();
  for (const p of parts) {
    if (p.type in CAPS) caps.set(p.id, V(nodeOf(p.a)) - V(nodeOf(p.b)));
    if (p.type === "coil") {
      const across = V(nodeOf(p.a)) - V(nodeOf(p.b));
      coils.set(p.id, dyn.dt ? (across + (COIL.henry / dyn.dt) * (dyn.coils?.get(p.id) || 0)) / (COIL.ohms + COIL.henry / dyn.dt) : across / COIL.ohms);
    }
    if (p.type === "xup" || p.type === "xdown") { const legs = legsOf(p), v = (pin) => V(nodeOf(legs.find((l) => l.pin === pin).hole)); xfIn.set(p.id, { p: v("P1") - v("P2"), s: v("S1") - v("S2") }); }
  }
  for (const p of all) if (p.type === "zener" && !burnt.has(p.id)) zeners.set(p.id, V(nodeOf(p.b)) - V(nodeOf(p.a)));
  // which nodes are joined by wires (and closed switches): one piece of metal
  const root = new Map(), find = (n) => { while (root.has(n) && root.get(n) !== n) n = root.get(n); return n; };
  for (const p of parts) if (closes(p)) root.set(find(nodeOf(p.a)), find(nodeOf(p.b)));
  const same = (x, y) => find(x) === find(y);
  // each servo: the volts it is given, and the angle its signal asks for (null: no pulses)
  const servos = new Map(all.filter((p) => p.type === "servo" && !burnt.has(p.id)).map((p) => {
    const legs = legsOf(p), node = (i) => nodeOf(legs[i].hole);
    const volts = V(node(1)) - V(node(0));
    const pin = Object.keys(SERVO_CMD).find((k) => sources(parts).unos.some((fx) => same(nodeOf(inFx(fx, k)), node(2))));
    return [p.id, { volts, angle: pin ? SERVO_CMD[pin] : null }];
  }));
  for (const p of parts) {
    const across = V(nodeOf(p.a)) - V(nodeOf(p.b));
    const valve = oneWay(p);
    const current = valve ? (on.has(p.id) ? (across - valve[0]) / valve[1] : 0)
      : ohmsOf(p, dyn) ? (across - emfOf(p, dyn)) / ohmsOf(p, dyn) : 0;
    if (p.type in METERS) meters.set(p.id, p.type === "voltmeter" ? across : current * METERS[p.type].scale);
    else if (p.type === "fuse" || p.type === "breaker") fuses.set(p.id, current);
    else if (p.type === "dmm") {
      const mode = p.mode || "V";
      dmms.set(p.id, mode === "V" ? across : mode === "mA" ? current * 1000
        : across >= DMM.test * 0.99999 ? Infinity : (across * DMM.ohms.ohm) / (DMM.test - across));
    }
    if (p.type === "led") state.set(p.id, { current, reversed: across < -0.5, burnt: burnt.has(p.id), of: p.of, ir: p.colour === "ir" });
    if (p.type === "piezo") piezos.set(p.id, across);
    else if (["lamp", "motor", "buzzer", "diode", "solenoid"].includes(p.type)) {
      loads.set(p.id, { type: p.type, current, reversed: across < -0.5, heat: dyn.temps.get(p.id) ?? 0, spin: dyn.spins.get(p.id) || 0 });
    }
  }
  const above = (fx, pin) => V(inFx(fx, pin)) - V(inFx(fx, "ugnd"));
  const supplies = V.unos.map((fx) => logicOf(fx) - above(fx, "u5v")); // amps, through its 1 ohm
  let pinShort = V.unos.some((fx) => SIGNAL.some((pin) => pins[pin] && (logicOf(fx) - above(fx, pin)) / R_PIN > 0.1));
  const high = Object.fromEntries(SIGNAL.map((pin) => [pin, V.unos.some((fx) => above(fx, pin) > logicOf(fx) / 2)]));
  // the transistors: how much goes in at the base and at the collector
  const npnsNow = new Map();
  for (const p of npns) {
    const sg = pol(p), mode = st.npn.get(p.id) || "off", vb = sg * V(nodeOf(wiper(p))), vc = sg * V(nodeOf(p.a)), ve = sg * V(nodeOf(p.b));
    const ib = mode === "off" ? 0 : Math.max(0, (vb - ve - NPN.vbe) / NPN.rbe);
    const ic = mode === "off" ? 0 : mode === "active" ? NPN.beta * ib : (vc - ve - NPN.vsat) / NPN.rsat;
    npnsNow.set(p.id, { mode, ib, ic, vbe: vb - ve, vce: vc - ve });
  }
  // the chips: their volts, their gates, and the code on their pins
  const mosNow = new Map(mosfets.map((p) => {
    const vs = V(nodeOf(p.a)), vd = V(nodeOf(p.b)), on = st.mos.has(p.id);
    return [p.id, { on, vgs: V(nodeOf(wiper(p))) - vs, id: on ? (vd - vs) / NMOS.ohms : 0 }];
  }));
  const latches = new Map();
  const scopes = new Map(), probes = new Map();
  for (const p of all) {
    if (p.type !== "scope" && p.type !== "probe") continue;
    const [a, m, b] = legsOf(p).map((l) => V(nodeOf(l.hole)));
    if (p.type === "scope") scopes.set(p.id, { ch1: m - a, ch2: b - a });
    else {
      const supply = m - a, tip = b - a;
      const tipNode = nodeOf(legsOf(p)[2].hole), held = all.some((q) => q !== p && !q.of && legHoles(q).some((h) => nodeOf(h) === tipNode));
      probes.set(p.id, { supply, tip, level: supply < 2 ? "off" : !held ? "float" : tip > PROBE.high * supply ? "high" : tip < PROBE.low * supply ? "low" : "float" });
    }
  }
  const chipsNow = new Map();
  for (const p of parts.filter((q) => q.type === "chip")) {
    const now = chipState(p, V, pins, latchOf(p)), legs = legsOf(p), v = (name) => V(nodeOf(legs.find((l) => l.pin === name).hole));
    chipsNow.set(p.id, now);
    if (p.chip === "t555" && now.outs) latches.set(p.id, now.outs.get("OUT"));
    if (p.chip === "nano") {
      supplies.push(PIN_VOLTS - now.supply);
      for (const pin of SIGNAL) {
        const up = v(pin.slice(1)) - v("GND");
        if (up > PIN_VOLTS / 2) high[pin] = true;
        if (pins[pin] && (PIN_VOLTS - up) / R_PIN > 0.1) pinShort = true;
      }
      continue;
    }
    const outs = stamped.get(p.id); // what its outputs are really doing
    if (!outs) continue;
    for (const [pin, on] of outs) {
      if (on === null) continue;
      const out = v(pin) - v("GND");
      if ((on ? now.supply - out : out) / R_OUT > 0.1) pinShort = true; // an output joined straight to + or −
    }
    if (p.chip === "mcu") for (const pin of SIGNAL) if (v(pin.slice(1)) - v("GND") > now.supply / 2) high[pin] = true;
  }
  // the hardest-worked battery, and whether that is as hard as it can be worked
  const drawn = V.cells.map((fx) => ({ fx, amps: st.cc.has(fx) ? PSU.limit : (cellOf(fx).volts - (V(inFx(fx, "bat+")) - V(inFx(fx, "bat-")))) / cellOf(fx).ohms }));
  return {
    leds: state,
    loads, meters, fuses, dmms, piezos, servos, relays: st.relay, optos: st.opto, caps, coils, xfIn, zeners,
    relayCoils: new Map(relays.map((p) => { const legs = legsOf(p), v = (pin) => V(nodeOf(legs.find((l) => l.pin === pin).hole)); return [p.id, Math.abs(v("L1") - v("L2"))]; })),
    battery: Math.max(...drawn.map((d) => d.amps)),
    cellShort: drawn.some((d) => !cellOf(d.fx).psu && !cellOf(d.fx).fgen && d.amps > Math.min(1, 0.8 * cellOf(d.fx).volts / cellOf(d.fx).ohms)),
    // each power supply: the volts and amps on its meters, and whether it is holding its current limit
    psus: new Map(psus.map((fx) => [fx, { volts: V(inFx(fx, "bat+")) - V(inFx(fx, "bat-")), amps: drawn.find((d) => d.fx === fx).amps, cc: st.cc.has(fx) }])),
    supply: Math.max(...supplies), pinShort, high, settled,
    npns: npnsNow, chips: chipsNow, mos: mosNow, latches, scopes, probes,
    ampOut: new Map(amps.flatMap((p) => { const legs = legsOf(p), v = (pin) => V(nodeOf(legs.find((l) => l.pin === pin).hole)); return CHIPS[p.chip].amps.map(([o]) => [`${p.id}:${o}`, v(o) - v("GND")]); })),
    // a trainer's lamp lights when its post is above half its 5 V
    trainer: new Map(TRAINERS.flatMap((fx) => TRAINER.lamps.map((pin) => [inFx(fx, pin), V(inFx(fx, pin)) - V(inFx(fx, "L-")) > TRAINER.volts / 2]))),
    trainerShort: TRAINERS.some((fx) => (TRAINER.volts - (V(inFx(fx, "L+")) - V(inFx(fx, "L-")))) / TRAINER.ohms > 1.5),
  };
}

/* How hot each bulb and how fast each motor, a short time `dt` later. */
export function step(parts, res, dyn, dt) {
  let moving = false;
  const temps = new Map(dyn.temps), spins = new Map(dyn.spins);
  const caps = new Map(dyn.caps || []), coils = new Map(dyn.coils || []), xf = new Map(dyn.xf || []), latch = new Map(dyn.latch || []);
  for (const [id, q] of res?.latches || []) latch.set(id, q);
  if (res) {
    for (const [id, v] of res.caps || []) { if (Math.abs(v - (caps.get(id) || 0)) > 0.005) moving = true; caps.set(id, v); }
    for (const [id, i] of res.coils || []) { if (Math.abs(i - (coils.get(id) || 0)) > 1e-4) moving = true; coils.set(id, i); }
    // a transformer passes change: its memory fades over XFMR.settle seconds
    const a = XFMR.settle / (XFMR.settle + dt);
    for (const [id, v] of res.xfIn || []) {
      const was = xf.get(id) || { vin: v.p, hp: 0 }, hp = a * (was.hp + v.p - was.vin);
      if (Math.abs(hp) > 0.01 || Math.abs(hp - was.hp) > 0.01) moving = true;
      xf.set(id, { vin: v.p, hp });
    }
  }
  for (const p of parts) {
    const load = res?.loads.get(p.id);
    const amps = load ? load.current : 0;
    if (p.type === "lamp") {
      const was = temps.get(p.id) || 0;
      // the volts across it hold while it warms, so the hotter it is the less it takes
      const volts = amps * (load ? lampOhms(load.heat) : 0);
      let t = was;
      for (let k = 0; k < 8; k++) {
        const watts = volts * volts / lampOhms(t) / LAMP.watts;
        // it loses heat by glowing (fast when white hot) and down its supports
        const change = (dt / 8) * (watts - (0.4 * t + 0.6 * t ** 4)) / LAMP.settle;
        t = Math.max(0, t + Math.max(-0.2, Math.min(0.2, change)));
      }
      if (t < 0.003 && !amps) t = 0;
      if (Math.abs(t - was) > 2e-4) moving = true;
      temps.set(p.id, t);
    } else if (p.type === "motor") {
      const s = spins.get(p.id) || 0;
      const next = motorStep(s, amps, dt);
      if (Math.abs(next - s) > 1e-4) moving = true;
      spins.set(p.id, next);
    }
  }
  return { dyn: { temps, spins, caps, coils, xf, latch, dt: dyn.dt }, moving };
}

function motorStep(s, amps, dt) {
  if (Math.abs(s) < 0.02 && Math.abs(amps) < MOTOR.start) return 0; // too little to get it going
  const turning = Math.sign(s || amps);
  const next = s + dt * (MOTOR.push * amps - MOTOR.drag * s - MOTOR.rub * turning);
  return Math.sign(next) !== turning && Math.abs(MOTOR.push * amps) < MOTOR.rub ? 0 : next;
}

/** Where every bulb and motor ends up if the bench is left as it is. */
export function settle(parts, burnt = new Set(), pins = {}) {
  const timed = parts.some((p) => p.type in CAPS || p.type === "coil" || p.type === "xup" || p.type === "xdown");
  const ticking = parts.some((p) => p.type === "chip" && p.chip === "t555"); // a 555 never settles: a few seconds is enough
  let dyn = { temps: new Map(), spins: new Map(), ...(timed ? { dt: 0.02 } : {}) };
  if (!timed && !parts.some((p) => p.type === "lamp" || p.type === "motor")) return dyn;
  for (let k = 0; k < (ticking ? 150 : 600); k++) {
    const res = steady(parts, burnt, pins, dyn);
    const next = step(parts, res, dyn, 0.02);
    dyn = next.dyn;
    if (!next.moving && k > 20) break;
  }
  return dyn;
}

/** Run the bench. Returns the state of every LED, the battery current, whether
 *  it is a short circuit, and the ids of LEDs that burnt out just now.
 *  dyn: how hot the bulbs are and how fast the motors turn; left out, as they
 *  would be once things have settled. */
export function simulate(parts, burnt = new Set(), pins = {}, dyn = null) {
  const broken = new Set(burnt);
  const fresh = [];
  dyn ||= settle(parts, broken, pins);
  let res = steady(parts, broken, pins, dyn);
  for (;;) {
    // the one carrying the most goes first
    // a fuse melts before anything else can come to harm
    const fuse = [...res.fuses].filter(([id, a]) => Math.abs(a) > (parts.find((p) => p.id === id)?.type === "breaker" ? BREAKER.trips : FUSE.blows)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    // a chip with too many volts, or + and − the wrong way round; a transistor with too much current
    const chip = [...res.chips].find(([id, c]) => (parts.find((p) => p.id === id)?.chip !== "nano") && (c.supply > CHIP_VOLTS.max || c.supply < -0.5));
    const npn = [...res.npns].find(([, t]) => t.ic > NPN.maxC || t.ib > NPN.maxB) || [...res.mos].find(([, m]) => Math.abs(m.id) > NMOS.maxD);
    const servo = [...res.servos].find(([, v]) => v.volts > SERVO.max || v.volts < -0.5);
    const ecap = [...res.caps].find(([id, v]) => v < -1 && parts.find((p) => p.id === id)?.type === "ecap");
    const worst = fuse || chip || npn || servo || ecap || [...res.leds].filter(([, s]) => s.current > LED_MAX).sort((a, b) => b[1].current - a[1].current)[0];
    if (!worst) break;
    broken.add(worst[0]);
    fresh.push(worst[0]);
    res = steady(parts, broken, pins, dyn);
  }
  return { ...res, burntNow: fresh, short: res.cellShort || res.supply > 1 || res.pinShort || res.trainerShort };
}

export const lit = (res) => [...res.leds.values()].filter((s) => s.current > 0.0005 && !s.ir); // infrared: nobody sees it
const isSwitch = (p) => p.type === "switch" || p.type === "button";
const setSwitches = (parts, on) => parts.map((p) => (isSwitch(p) ? { ...p, on } : p));
/** The loads of one kind that have enough current to do their job. */
export const working = (res, type) => [...res.loads.values()]
  .filter((l) => l.type === type && (type === "motor" ? Math.abs(l.spin) > 0.1 : type === "lamp" ? l.heat > 0.4 : type === "solenoid" ? Math.abs(l.current) > SOLENOID.pulls : Math.abs(l.current) > 0.004));

/** What to tell the child: { tone: "good" | "warn" | "info", text }. */
/* what the gates and transistors are doing, in words */
function chipWords(parts, res) {
  const out = [], used = new Map();
  for (const p of parts) for (const h of legHoles(p)) { const n = nodeOf(h); used.set(n, (used.get(n) || 0) + 1); }
  for (const p of parts) {
    const now = res.chips?.get(p.id), spec = CHIPS[p.chip];
    if (p.type === "chip" && p.chip === "t555" && now?.outs) {
      out.push(now.outs.get("OUT") ? "The 555's output is high: it was set when TRIG fell under a third of the supply, and now waits for THR to pass two thirds." : "The 555's output is low, and DIS is emptying the capacitor until TRIG falls under a third of the supply.");
      continue;
    }
    if (p.type === "chip" && p.chip === "bcd" && now?.gates.length) {
      const g = now.gates[0];
      out.push(g.lit === "abcdefg" && g.bcd !== 8 ? "The decoder's LT (lamp test) is low, so it lights every segment. Join LT and BL to + to use it." : g.lit === "" ? (g.bcd > 9 ? `The inputs make ${g.bcd}, which is not one digit, so the decoder shows nothing.` : "The decoder's BL (blank) is low, so it shows nothing. Join BL to +.") : `The decoder reads D C B A as ${g.bcd.toString(2).padStart(4, "0")} (that is ${g.bcd}) and lights segments ${g.lit.split("").join(", ")}.`);
      continue;
    }
    if (p.type === "chip" && spec?.amps && now?.outs) {
      const legs = legsOf(p), wired = (pin) => used.get(nodeOf(legs.find((l) => l.pin === pin).hole)) > 1;
      for (const [o] of spec.amps) if (wired(o)) out.push(`${spec.amps.length > 1 ? `Op-amp ${o[0]}` : "The op-amp"}: its output stands at ${(res.ampOut?.get(`${p.id}:${o}`) ?? 0).toFixed(2)} V. It moves its output until its − input matches its + input, if its supply lets it.`);
      continue;
    }
    if (p.type === "chip" && now?.gates.length) {
      const legs = legsOf(p), wired = (pin) => used.get(nodeOf(legs.find((l) => l.pin === pin).hole)) > 1;
      for (const g of now.gates) {
        if (![g.y, ...g.ins].some(wired)) continue;
        const bits = g.bits.map(Number);
        const sum = spec.gate === "not" ? `${bits[0]} in gives ${+g.out}` : `${bits.join({ or: " or ", nor: " nor ", xor: " xor " }[spec.gate] || " and ")} gives ${+g.out}`;
        out.push(`${GATE_WORDS[spec.gate]} gate ${g.y[0]}: ${sum}.`);
      }
    }
    const t = res.npns?.get(p.id);
    if (t && t.mode !== "off" && t.ic > 1e-4) {
      out.push(`The transistor is on: ${(t.ib * 1000).toFixed(2)} mA into its base lets ${(t.ic * 1000).toFixed(0)} mA in at its collector${t.mode === "sat" ? " (all the load lets through: it is fully on)" : `, ${Math.round(t.ic / Math.max(t.ib, 1e-9))} times as much`}.`);
    } else if (t && legHoles(p).every((h) => used.get(nodeOf(h)) > 1)) {
      out.push(p.type === "pnp" ? "The PNP transistor is off: its base (B) must be about 0.7 V LOWER than its emitter (E, the leg to +) before current can go out of C. Pull the base down through a resistor."
        : "The transistor is off: its base (B, the middle leg) needs about 0.7 V more than its emitter (E) before current can go from C to E.");
    }
    const m = res.mos?.get(p.id);
    if (m && legHoles(p).every((h) => used.get(nodeOf(h)) > 1)) {
      out.push(m.on ? `The MOSFET is on: its gate is ${m.vgs.toFixed(1)} V above its source, so D and S are joined (${(m.id * 1000).toFixed(0)} mA). The gate itself takes no current at all: the volts alone switch it.`
        : `The MOSFET is off: its gate is only ${m.vgs.toFixed(1)} V above its source (S), and it needs ${NMOS.vth} V. A gate left joined to nothing can wander: give it a resistor to S.`);
    }
    if (p.type in CAPS && Math.abs(res.caps?.get(p.id) || 0) > 0.05) {
      const v = res.caps.get(p.id), uf = capOf(p) * 1e6;
      out.push(`The ${uf >= 1 ? `${uf} µF` : `${Math.round(uf * 1000)} nF`} capacitor has ${Math.abs(v).toFixed(2)} V across it${Math.abs(v) > 0.05 ? ": it is holding charge" : ""}. Current flows into a capacitor only while its volts are changing; once charged, it is a gap.`);
    }
    if (p.type === "zener" && res.zeners?.has(p.id)) {
      const v = res.zeners.get(p.id);
      if (v > ZENER.volts - 0.2) out.push(`The zener is holding ${v.toFixed(2)} V across itself: backward, it lets just enough current through to keep its 5.1 V. That is how it steadies a voltage.`);
    }
    if ((p.type === "xup" || p.type === "xdown") && res.xfIn?.has(p.id)) {
      const io = res.xfIn.get(p.id);
      out.push(Math.abs(io.s) > 0.2 ? `The transformer's secondary has ${io.s.toFixed(1)} V right now (its primary ${io.p.toFixed(1)} V): it steps the CHANGE ${p.type === "xup" ? "up, 1 : 2" : "down, 2 : 1"}.`
        : Math.abs(io.p) > 0.5 ? "The transformer's primary has a steady voltage, so its secondary has none: only a changing current makes the iron core's magnetism change, and only that makes volts in the other coil. Feed it AC from the function generator." : "");
    }
    if (p.type === "probe" && res.probes?.has(p.id)) {
      const pr = res.probes.get(p.id);
      out.push(pr.level === "off" ? "The logic probe has no power: clip its red lead (+) and black lead (−) to the circuit's own supply." : pr.level === "high" ? `The logic probe says HIGH: its tip has ${pr.tip.toFixed(1)} V, over 70 % of the supply. That is a 1.` : pr.level === "low" ? `The logic probe says LOW: its tip has ${pr.tip.toFixed(1)} V. That is a 0.` : "The logic probe lights nothing: its tip is joined to nothing, or the volts there are between a 0 and a 1, which a logic chip cannot read.");
    }
    if (p.type === "scope" && res.scopes?.has(p.id)) {
      const sc = res.scopes.get(p.id);
      out.push(`The oscilloscope draws the volts against time: CH1 has ${sc.ch1.toFixed(2)} V now${Math.abs(sc.ch2) > 0.01 ? `, CH2 ${sc.ch2.toFixed(2)} V` : ""}. A flat line is steady DC; a wave going up and down is AC. Tap it to switch to the logic analyser.`);
    }
    if (p.type === "relay" && res.relays) {
      const coil = res.relayCoils?.get(p.id) || 0;
      out.push(res.relays.has(p.id) ? "The relay has clicked over: current in its coil makes a magnet that pulls the switch, so COM is joined to NO now."
        : coil > 1 ? `The relay is resting: its coil gets only ${coil.toFixed(1)} V, and it needs 3.75 V to pull in. A controller pin cannot give the 70 mA a relay coil takes: let the pin switch a transistor, and the transistor switch the coil (with a diode across the coil, pointing to +, for the kick it gives when it lets go).`
          : "The relay is resting: no current in its coil, so COM is joined to NC.");
    }
    if (p.type === "opto" && res.optos) {
      out.push(res.optos.has(p.id) ? "Inside the optocoupler its infrared LED shines on the transistor, so C and E conduct; yet the two sides share no wire at all, only light." : "The optocoupler's transistor is off: its LED (A to K) has no current, so it is dark inside.");
    }
    const sv = res.servos?.get(p.id);
    if (sv) {
      out.push(sv.volts < SERVO.min ? `The servo has only ${Math.max(0, sv.volts).toFixed(1)} V: it needs 4 to 7 V between + and − (the 5 V pin is right).`
        : sv.angle == null ? "The servo has power but no pulses on its signal wire (S), so it holds still. Wire S to a controller pin and use the turn servo block in Code."
          : `The servo turns its arm to ${sv.angle}°: the controller sends a pulse 50 times a second, and how long each pulse lasts (1 to 2 thousandths of a second) is the angle.`);
    }
  }
  return out.length ? ` ${out.join(" ")}` : "";
}

export function explain(parts, res, burnt = new Set(), pins = {}) {
  const extra = res.settled === false ? "" : chipWords(parts, res);
  const say = (tone, text) => ({ tone, text: tone === "warn" ? text : (text + extra).trim() });
  const fuseGone = parts.some((p) => p.type === "fuse" && (burnt.has(p.id) || res.burntNow.includes(p.id)));
  const tripped = parts.some((p) => p.type === "breaker" && (burnt.has(p.id) || res.burntNow.includes(p.id)));
  const limited = [...(res.psus || [])].find(([, s]) => s.cc);
  if (res.short && parts.some((p) => p.type === "dmm" && p.mode === "mA" && Math.abs(res.dmms.get(p.id) || 0) > 1000)) {
    return say("warn", "Short circuit through the multimeter! On mA it has almost no resistance, so it must go in the path of the current (in series). To measure volts, turn its dial to V first.");
  }
  if (res.short && parts.some((p) => p.type === "ammeter" && Math.abs(res.meters.get(p.id) || 0) > 1000)) {
    return say("warn", "Short circuit through the ammeter! An ammeter has almost no resistance, so it goes in the path of the current (in series), never straight across the battery or across a part. To measure volts across something, use the voltmeter.");
  }
  const bridged = parts.find((p) => p.type === "chip" && boardKind(p.a) === "strip" && legsOf(p).some(({ hole }) => {
    const m = /^e(\d+)$/.exec(localOf(hole));
    return m && nodeOf(hole) === nodeOf(inFx(fxOf(hole), `f${m[1]}`));
  }));
  // legs resting unsoldered in a perfboard touch nothing: say so when nothing works
  const unsoldered = parts.flatMap(legHoles).filter((h) => needsSolder(h) && !isSoldered(h));
  const alive = lit(res).length || [...res.loads.values()].some((l) => Math.abs(l.current) > 0.001);
  if (unsoldered.length && !alive) return say("warn", `${unsoldered.length === 1 ? "1 leg on the perfboard is" : `${unsoldered.length} legs on the perfboard are`} not soldered: a leg just resting in a hole touches nothing. Pick the soldering iron and tap each hole with a leg in it. Then join pads side by side with a solder bridge: drag the iron from one hole to the next.`);
  if (bridged) return say("warn", `The ${CHIPS[bridged.chip].name} is on a stripboard, and each copper strip runs under the chip from a leg on one side to the leg opposite: every pair of legs is joined. Pick the track cutter and tap each of the chip's legs: it cuts the strip in the middle, under the chip, so the two sides are kept apart.`);
  if (!res.settled && parts.some((p) => p.type === "chip")) return say("info", "The gates keep switching each other on and off: an output is fed back round to its own input, so it never settles. A real circuit like this flickers far too fast to see.");
  if (res.short) return say("warn", "Short circuit! The current can go straight from + back to − with nothing in the way. Take that wire out: a real battery would get very hot.");
  if (tripped) return say("warn", `The circuit breaker tripped! More than ${BREAKER.trips} A went through it, so it sprang open (its white button popped up) and cut the circuit. Unlike a fuse it is not spoilt: find what drew so much, then tap its button to reset it.`);
  if (limited) return say("warn", `The power supply is on its current limit: the load wants more than ${PSU.limit} A, so it holds the current at ${PSU.limit} A and lets the volts fall to ${limited[1].volts.toFixed(2)} V (its CC lamp is on). A real bench supply does this to protect a short circuit. Look for the short, or turn the volts down.`);
  if (fuseGone) return say("warn", "The fuse blew! Far more current than 1 amp tried to go through it, so its thin wire melted and opened the circuit before anything else could get hot. Find the short, then tap the fuse to fit a new one.");
  const gone = parts.find((p) => (p.type === "chip" || BJTS.has(p.type) || p.type === "nmos") && (burnt.has(p.id) || res.burntNow.includes(p.id)));
  const gen = [...new Set(parts.flatMap((p) => legsOf(p).map(({ hole }) => hole)).filter((h) => isPost(h) && kindOfHole(h) === "battery" && cellOf(fxOf(h)).fgen).map(fxOf))].map(cellOf)[0];
  const popped = parts.find((p) => p.type === "ecap" && (burnt.has(p.id) || res.burntNow.includes(p.id)));
  if (popped) return say("warn", "The electrolytic capacitor burst! It was the wrong way round: its − leg (the side with the stripe) must go toward −. Backwards, the thin layer inside that makes it work breaks down, it heats and its top vents. Tap it to fit a new one, the right way round.");
  const servoGone = parts.find((p) => p.type === "servo" && (burnt.has(p.id) || res.burntNow.includes(p.id)));
  if (servoGone) return say("warn", "The servo burnt out: it takes 4 to 7 V, and that was too much (or + and − were swapped). Power it from the controller's 5 V pin, then tap it to fit a new one.");
  if (gone?.type === "nmos") return say("warn", "The MOSFET burnt out: more current went through it than its 0.5 A. Put the load (a bulb, a motor) between + and D, never D straight to +. Tap it to fit a new one.");
  if (BJTS.has(gone?.type)) return say("warn", "The transistor burnt out: far too much current went through it. Always put a resistor (1 kΩ or so) in the wire to its base, and never join its legs straight across the battery. Tap it to fit a new one.");
  if (gone) return say("warn", `The ${CHIPS[gone.chip].name} chip burnt out. Chips like it work on 2 to 6 volts between VCC and GND: a 9 V battery is too much, and + and − must not be swapped. Power it from the controller's 5 V or the 4.5 V battery pack, then tap the chip to fit a new one.`);
  if (res.burntNow.length || [...res.leds.keys()].some((id) => burnt.has(id))) {
    return say("warn", "The LED burnt out: far too much current went through it. Remove it, put in a new one, and give the current a resistor to pass through.");
  }
  const on = lit(res);
  if (gen && !res.burntNow.length) {
    const swing = `The function generator's ${gen.wave} wave swings from +${FGEN.amp} V to −${FGEN.amp} V and back ${gen.hz === 1 ? "once" : gen.hz === 2 ? "twice" : `${gen.hz} times`} a second: that is AC, alternating current, the current going one way then the other.`;
    const how = gen.wave === "square" ? "A square wave jumps straight from + to −." : gen.wave === "triangle" ? "A triangle wave climbs and falls at a steady rate." : "A sine wave rises and falls smoothly, like the mains.";
    if (res.leds.size) return say("good", `${swing} An LED only lets current through one way, so it lights on one half of each swing and is dark on the other: it flashes. ${how} Put a second LED beside it the other way round and the two take turns.`);
    return say("info", `${swing} ${how}`);
  }
  if (on.length) {
    const ma = Math.max(...on.map((s) => s.current)) * 1000;
    return say("good", `It lights! ${ma.toFixed(0)} mA is going through the LED. ${ma < 7.5 ? "A big resistor lets only a little through, so it is dim." : "A smaller resistance would make it brighter, a bigger one dimmer."}`);
  }
  const doing = [["lamp", "The bulb glows"], ["motor", "The motor spins"], ["buzzer", "The buzzer sounds"], ["solenoid", "The solenoid snaps its plunger in"]]
    .filter(([type]) => working(res, type).length).map(([, text]) => text);
  if (doing.length) return say("good", `${doing.join(". ")}! The current has a whole loop to go round.`);
  const wired = (post) => parts.some((p) => localOf(p.a) === post || localOf(p.b) === post);
  const dead = parts.find((p) => p.type === "chip" && p.chip !== "nano" && (res.chips?.get(p.id)?.supply ?? 0) < CHIP_VOLTS.min);
  if (dead) return say("info", `The ${CHIPS[dead.chip].name} has no power yet. A chip needs its own: wire its VCC leg (at the back, on the left) to + and its GND leg (at the front, on the right) to −.`);
  const battery = wired("bat+") && wired("bat-");
  const board = wired("ugnd") && ["u5v", ...SIGNAL].some(wired);
  const trainer = TRAINERS.length && parts.some((p) => legsOf(p).some(({ hole }) => boardKind(hole) === "logic" && !isPost(hole) && /^[tb][pn]/.test(localOf(hole)) || /^l[sl]\d/.test(localOf(hole))));
  const sun = parts.find((p) => p.type === "solar");
  if (sun && !battery && !board && (SOLAR.levels[sun.light ?? 0] ?? 0) === 0) return say("info", "The solar panel is covered, so it makes nothing. Tap it to let the sun shine on it.");
  if (!battery && !board && !trainer && !sun && !parts.some((p) => p.chip === "nano")) return say("info", "Start with power: wire + and − from the battery to the board, or a pin and GND from the controller.");
  const glowing = [...(res.trainer || [])].filter(([, on]) => on).map(([pin]) => +localOf(pin).slice(2));
  if (glowing.length && !res.leds.size && ![...res.loads.values()].some((l) => l.type !== "diode")) {
    return say("good", `The trainer's lamp${glowing.length > 1 ? "s" : ""} ${glowing.join(" and ")} ${glowing.length > 1 ? "are" : "is"} lit: ${glowing.length > 1 ? "those inputs are" : "that input is"} high (above 2.5 V). A lamp that is dark reads low (0).`);
  }
  const piezo = parts.find((p) => p.type === "piezo");
  if (piezo && !res.leds.size) return say("info", `The piezo speaker has ${Math.abs(res.piezos.get(piezo.id) || 0).toFixed(1)} V across it, but a piezo only clicks when the volts CHANGE: a steady voltage just bends its disc once and holds it. Feed it from the function generator, or switch a pin on and off with code, and it clicks with every change.`);
  if (parts.some((p) => ["servo", "relay", "opto"].includes(p.type)) && !res.leds.size && ![...res.loads.values()].some((l) => l.type !== "diode")) return say("info", extra ? "" : "Wire it up to power.");
  if (!res.leds.size && ![...res.loads.values()].some((l) => l.type !== "diode")) return say("info", "Now add something that uses the electricity: an LED, a bulb, a buzzer or a motor.");
  if (parts.some((p) => isSwitch(p) && !p.on)) {
    const closed = simulate(setSwitches(parts, true), burnt, pins);
    if (lit(closed).length || closed.burntNow.length || ["lamp", "motor", "buzzer"].some((t) => working(closed, t).length)) {
      return say("info", parts.some((p) => p.type === "button") ? "Press and hold the button to close the gap." : "The switch is off. Tap it to press it.");
    }
  }
  const weak = (type) => [...res.loads.values()].some((l) => l.type === type && Math.abs(l.current) > 0.004);
  if (weak("lamp")) return say("info", "Current is going round, but too little to heat the filament until it glows. A bulb needs far more current than an LED: try a smaller resistor, or none.");
  if (weak("solenoid")) return say("info", "Current goes through the solenoid's coil, but too little to pull the plunger in: it needs about 0.12 A. Try more volts, or no resistor.");
  if (weak("motor")) return say("info", "Current is going round, but too little to start the motor turning: it only hums. Try a smaller resistor, or none.");
  if ([...res.loads.values()].some((l) => l.type === "buzzer" && l.reversed)) return say("warn", "The buzzer is the wrong way round. Its + leg goes toward the battery's +.");
  const backwards = (p) => [...res.leds].some(([id, s]) => s.of === p.id && s.reversed) && ![...res.leds].some(([id, s]) => s.of === p.id && s.current > 0.0005);
  const many = parts.find((p) => (RGB.has(p.type) || p.type in DISPLAYS) && backwards(p));
  if (many) return say("warn", RGB.has(many.type)
    ? `This RGB LED is common ${many.type === "rgbcc" ? "cathode: its long leg (the second, −) goes to −, and each colour's leg to + through its own resistor" : "anode: its long leg (the second, +) goes to +, and each colour's leg to − through its own resistor"}. Red, green and blue are three LEDs in one, sharing that long leg.`
    : many.type === "seg7" ? "This 7-segment display is common cathode: its two middle legs (−) go to −, and each segment's leg to + through its own resistor. Each segment is an LED; light a, b and c and it shows 7."
      : "On the dot matrix each dot is an LED from its row to its column: the front legs (R1 to R7, the rows) are +, the back legs (C1 to C5, the columns) are −. Feed a row through a resistor and join a column to −, and the dot where they cross lights.");
  if ([...res.leds.values()].some((s) => s.reversed && !s.of)) return say("warn", "The LED is the wrong way round. It only lets current in at its + leg and out at its − leg.");
  if (!battery && !wired("u5v") && !Object.values(pins).some(Boolean)) return say("info", "Your pin is off. The light comes on when your code turns it on.");
  // a sensor holding the current back: say which, and how to change what it senses
  const trickle = [...res.leds.values()].some((l) => l.current > 2e-5);
  const therm = parts.find((p) => (p.type === "ntc" || p.type === "ptc") && thermOhms(p.type, tempOfPart(p)) > 5000);
  if (therm && trickle) return say("info", `A little current goes round, too little to light the LED: the ${therm.type.toUpperCase()} thermistor is ${thermWord(therm)}, and at that it has ${ohms(thermOhms(therm.type, tempOfPart(therm)))}. ${therm.type === "ntc" ? "An NTC's resistance falls as it warms" : "A PTC's resistance shoots up once it gets hot"}: tap it, or point the hot hair dryer at it, to change its temperature.`);
  const dry = parts.find((p) => p.type === "rain" && (p.wet ?? 0) < 2);
  if (dry) return say("info", `The rain sensor is ${rainWord(dry.wet)}: ${dry.wet >= 0.2 ? "the water lets only a tiny current across its copper combs" : "nothing joins its two combs of copper"}. Put the shower over it and open the tap, or just tap the plate to put water on it.`);
  const kinds = new Set(parts.flatMap((p) => legsOf(p).map(({ hole }) => hole)).filter((h) => !isPost(h)).map(boardKind));
  const how = kinds.size !== 1 ? "Holes a to e in one column are joined, and so are f to j." : {
    board: "Holes a to e in one column are joined, and so are f to j.",
    strip: "On a stripboard every hole down a column is joined by its copper strip, unless it has been cut.",
    perf: "On a perfboard no two pads are joined: solder each leg, then drag the soldering iron between pads side by side to bridge them (a wire can carry a joint further).",
    pcb: "On this PCB only the rails are joined (VCC, GND); every other pad needs a wire.",
    snap: "On a peg board, leads are joined only when they clip onto the same peg.",
    spring: "On a spring board, leads are joined only when they are pushed into the same spring.",
    logic: "Holes a to e in one column are joined, and so are f to j; the rails carry the trainer's 5 V.",
  }[[...kinds][0]];
  const full = [...(res.caps || new Map())].find(([, v]) => Math.abs(v) > 0.5);
  if (full) return say("info", `The capacitor has charged up to ${Math.abs(full[1]).toFixed(1)} V, so no more current flows: a full capacitor is a gap. While it was filling, current flowed (and an LED in the loop flashed, then faded). To see it empty, take away the battery's wire and join its end to where the battery's other wire was: the stored charge flows back out through the loop.`);
  return say("info", `No light yet. Follow the path with your finger: from + through every part and back to −. Where is the gap? ${how}`);
}

export const CHALLENGES = [
  { id: "light", title: "Light the LED", met: (parts, res) => lit(res).length > 0 },
  {
    id: "switch", title: "Turn it on and off with a switch",
    met: (parts, res, burnt, pins) => parts.some(isSwitch)
      && lit(simulate(setSwitches(parts, true), burnt, pins)).length > 0
      && lit(simulate(setSwitches(parts, false), burnt, pins)).length === 0,
  },
  { id: "bulb", title: "Make the bulb glow", met: (parts, res) => working(res, "lamp").length > 0 },
  { id: "motor", title: "Spin the motor", met: (parts, res) => working(res, "motor").length > 0 },
  { id: "buzz", title: "Sound the buzzer", met: (parts, res) => working(res, "buzzer").length > 0 },
  // met by watching it: main.js counts the light going off while code runs
  { id: "blink", title: "Make it blink with code", met: () => false },
  { id: "dim", title: "Make a dim light", met: (parts, res) => lit(res).length > 0 && lit(res).every((s) => s.current < 0.0075) },
  { id: "volts", title: "Measure the volts across a part with the voltmeter", met: (parts, res) => [...res.meters].some(([id, v]) => parts.find((p) => p.id === id)?.type === "voltmeter" && v > 0.5)
    || [...res.dmms].some(([id, v]) => parts.find((p) => p.id === id)?.mode === "V" && v > 0.5) },
  { id: "amps", title: "Measure the current with an ammeter in series", met: (parts, res) => !res.short && [...res.meters].some(([id, v]) => parts.find((p) => p.id === id)?.type === "ammeter" && v > 1) },
  { id: "ohms", title: "Measure a resistor's resistance with the multimeter on Ω", met: (parts, res) => [...res.dmms].some(([id, v]) => parts.find((p) => p.id === id)?.mode === "ohm" && Number.isFinite(v) && v > 50) },
  { id: "half", title: "Turn a potentiometer until the voltmeter reads half the battery", met: (parts, res) => parts.some((p) => p.type === "pot") && [...res.meters].some(([id, v]) => parts.find((p) => p.id === id)?.type === "voltmeter" && v > 4 && v < 5) },
  { id: "transistor", title: "Switch a bulb or a motor on with a transistor", met: (parts, res) => [...res.npns.values()].some((t) => t.ic > 0.03 && t.ib < t.ic / 5) && working(res, "lamp").length + working(res, "motor").length > 0 },
  { id: "gate", title: "Light an LED from the output of a logic gate chip", met: (parts, res, burnt, pins) => byChip(parts, res, burnt, pins, (c) => !!CHIPS[c].gate) },
  {
    id: "and", title: "AND gate: an LED that lights only when two buttons are both pressed",
    met: (parts, res, burnt, pins) => {
      const keys = parts.filter(isSwitch);
      if (keys.length < 2 || !parts.some((p) => p.type === "chip" && p.chip === "and")) return false;
      const with_ = (ids) => lit(simulate(parts.map((p) => (isSwitch(p) ? { ...p, on: ids.has(p.id) } : p)), burnt, pins)).length > 0;
      const all = new Set(keys.map((k) => k.id));
      return with_(all) && keys.every((k) => !with_(new Set([...all].filter((id) => id !== k.id)))) && !with_(new Set());
    },
  },
  { id: "mcu", title: "Run your code on the microcontroller chip, on the breadboard", met: (parts, res, burnt, pins) => Object.keys(pins).length > 0 && byChip(parts, res, burnt, pins, (c) => c === "mcu") },
  {
    id: "coin", title: "Light an LED straight from a coin cell, with no resistor",
    met: (parts, res) => lit(res).length > 0 && !parts.some((p) => ["resistor", "knob", "pot", "chip", "npn"].includes(p.type))
      && parts.some((p) => [p.a, p.b].some((h) => localOf(h).startsWith("bat") && cellKind(fxOf(h)) === "coin")),
  },
  {
    id: "changeover", title: "Use an SPDT switch to choose which of two LEDs lights",
    met: (parts, res, burnt, pins) => parts.filter((p) => SPDT.has(p.type)).some((sw) => {
      const litBy = (on) => lit(simulate(parts.map((p) => (p === sw ? { ...p, on } : p)), burnt, pins)).length
        && [...simulate(parts.map((p) => (p === sw ? { ...p, on } : p)), burnt, pins).leds].filter(([, l]) => l.current > 0.0005).map(([id]) => id).sort().join();
      const a = litBy(false), b = litBy(true);
      return a && b && a !== b;
    }),
  },
  {
    id: "reverse", title: "Run a motor one way, then the other, with a DPDT switch",
    met: (parts, res, burnt, pins) => parts.filter((p) => p.type === "dpdt").some((sw) => {
      const pushes = (on) => [...simulate(parts.map((p) => (p === sw ? { ...p, on } : p)), burnt, pins).loads.values()].filter((l) => l.type === "motor").map((l) => l.current);
      const a = pushes(false), b = pushes(true);
      return a.some((x, i) => Math.abs(x) > MOTOR.start && Math.abs(b[i]) > MOTOR.start && Math.sign(x) !== Math.sign(b[i]));
    }),
  },
  {
    id: "ac", title: "AC: two LEDs, opposite ways round, that take turns on the function generator",
    met: (parts, res, burnt, pins) => {
      const fx = [...new Set(parts.flatMap((p) => [p.a, p.b]).filter((h) => isPost(h) && kindOfHole(h) === "battery" && cellOf(fxOf(h)).fgen).map(fxOf))][0];
      if (fx == null) return false;
      const { hz } = cellOf(fx), was = CLOCK, at = (t) => { CLOCK = t; return new Set([...simulate(parts, burnt, pins).leds].filter(([, l]) => l.current > 0.0005).map(([id]) => id)); };
      const up = at(0.2 / hz), down = at(0.7 / hz);
      CLOCK = was;
      return up.size > 0 && down.size > 0 && [...up].every((id) => !down.has(id));
    },
  },
  { id: "sun", title: "Light an LED with nothing but a solar panel", met: (parts, res) => lit(res).length > 0 && parts.some((p) => p.type === "solar") && !parts.some((p) => [p.a, p.b].some(isPost)) },
  {
    id: "rain", title: "A rain alarm: an LED or buzzer that comes on only when the rain sensor is wet",
    met: (parts, res, burnt, pins) => parts.filter((p) => p.type === "rain").some((r) => {
      const on = (wet) => { const x = simulate(parts.map((p) => (p === r ? { ...p, wet } : p)), burnt, pins); return lit(x).length + working(x, "buzzer").length > 0; };
      return on(2) && !on(0);
    }),
  },
  { id: "white", title: "Mix red, green and blue light: make an RGB LED glow white", met: (parts, res) => parts.some((p) => RGB.has(p.type) && ["r", "g", "b"].every((k) => (res.leds.get(`${p.id}:${k}`)?.current || 0) > 0.002)) },
  {
    id: "seven", title: "Show the number 7 on the 7-segment display",
    met: (parts, res) => parts.some((p) => p.type === "seg7" && ["a", "b", "c", "d", "e", "f", "g"].every((k) => ((res.leds.get(`${p.id}:${k}`)?.current || 0) > 0.0005) === ["a", "b", "c"].includes(k))),
  },
  { id: "servo", title: "Turn a servo to 90 degrees with code", met: (parts, res) => [...(res.servos || new Map()).values()].some((v) => v.angle === 90 && v.volts >= SERVO.min) },
  {
    id: "relay", title: "Switch a bulb or motor on with a relay, from a controller pin",
    met: (parts, res, burnt, pins) => Object.keys(pins).length > 0 && (res.relays?.size || 0) > 0 && working(res, "lamp").length + working(res, "motor").length > 0,
  },
  { id: "opto", title: "Light an LED through an optocoupler: two circuits joined only by light", met: (parts, res) => (res.optos?.size || 0) > 0 && lit(res).length > 0 },
  { id: "scope", title: "See a wave on the oscilloscope: the function generator or a 555 on its CH1", met: (parts, res) => parts.some((p) => p.type === "scope") && [...(res.scopes || new Map()).values()].some((s) => Math.abs(s.ch1) > 0.5) && (parts.some((p) => p.type === "chip" && p.chip === "t555") || [...SUPPLY.values()].includes("fgen")) },
  { id: "probe", title: "Read a logic chip's output with the logic probe", met: (parts, res) => [...(res.probes || new Map()).values()].some((pr) => pr.level === "high" || pr.level === "low") && parts.some((p) => p.type === "chip") },
  { id: "blink555", title: "Blink an LED with a 555 timer and a capacitor, no code", met: (parts, res) => parts.some((p) => p.type === "chip" && p.chip === "t555") && parts.some((p) => p.type in CAPS) && !parts.some((p) => p.type === "chip" && ["mcu", "nano"].includes(p.chip)) && [...(res.latches || new Map()).values()].length > 0 && lit(res).length > 0 },
  { id: "digit", title: "Show a digit on a 7-segment display through the BCD decoder", met: (parts, res) => [...res.chips].some(([id, c]) => parts.find((p) => p.id === id)?.chip === "bcd" && c.gates?.[0]?.lit && c.gates[0].lit !== "abcdefg") && lit(res).some((l) => l.of && parts.find((p) => p.id === l.of)?.type === "seg7") },
  { id: "mosfet", title: "Switch a bulb or a motor with a MOSFET", met: (parts, res) => [...(res.mos || new Map()).values()].some((m) => m.on && m.id > 0.03) && working(res, "lamp").length + working(res, "motor").length > 0 },
  { id: "charge", title: "Charge a 1000 µF capacitor through a resistor until it holds over 5 V", met: (parts, res) => [...(res.caps || new Map())].some(([id, v]) => v > 5 && parts.find((p) => p.id === id)?.type === "ecap") },
  { id: "zener", title: "Steady a voltage: a zener holding 5.1 V, measured with a voltmeter", met: (parts, res) => [...(res.zeners || new Map()).values()].some((v) => v > 4.9 && v < 5.4) && [...res.meters].some(([id, v]) => parts.find((p) => p.id === id)?.type === "voltmeter" && v > 4.9 && v < 5.4) },
  { id: "breaker", title: "Trip the circuit breaker with too much current, then reset it", met: (parts, res, burnt) => parts.some((p) => p.type === "breaker" && (burnt.has(p.id) || res.burntNow.includes(p.id))) },
];

/* an LED is lit because of a chip of this kind: take the chip away and it goes out */
function byChip(parts, res, burnt, pins, kind) {
  const lights = lit(res).length;
  return lights > 0 && parts.some((p) => p.type === "chip" && kind(p.chip) && res.chips.get(p.id)?.outs
    && lit(simulate(parts.filter((q) => q !== p), burnt, pins)).length < lights);
}

/* ── projects: real things to make, each from a circuit diagram ──
   parts: a build that works (it is what the diagram is drawn from), on the first board
   and the 9 V battery. works: does the learner's own build do the job? It flips the
   build's input both ways (a switch, the dark, the rain, the heat) and watches. */
const W = (id, a, b) => ({ id, type: "wire", a, b });
const flipped = (parts, burnt, pins, pick, change) => {
  const set = (v) => simulate(parts.map((p) => (pick(p) ? { ...p, ...change(v) } : p)), burnt, pins);
  return [set(true), set(false)];
};
const sounds = (res) => working(res, "buzzer").length > 0;
const NPN_AT = [{ id: "T", type: "npn", a: "g10", b: "g12" }, W("e", "j12", "bat-")]; // C g10, B g11, E g12
const BUZZ_ON_C = [W("p", "bat+", "j14"), { id: "Z", type: "buzzer", a: "h14", b: "h16" }, W("z", "f16", "f10")];
const MOTOR_ON_C = [W("p", "bat+", "j14"), { id: "M", type: "motor", a: "i14", b: "i18" }, W("z", "f18", "f10")];
const spins = (res) => working(res, "motor").length > 0;
const winds = (res) => [...res.loads].some(([id, l]) => id.startsWith("airer:") && l.spin > 0.1); // the line's own motor, winding in
const soak = (v) => ({ wet: v ? 2 : 0 }), warm = (v) => ({ temp: v ? 3 : 1, c: undefined });
/* the diagrams, laid out by hand (diagram.js drawSchematic) */
const P = (...path) => ({ path });
// the battery up the left, the parts along the top, back along the bottom
const series = (...list) => {
  const end = 2 + list.length * 4;
  return [{ type: "battery", a: [0, 1.5], b: [0, 3.5] }, P([0, 1.5], [0, 0], [2, 0]),
    ...list.map((it, i) => ({ ...it, a: [2 + i * 4, 0], b: [6 + i * 4, 0] })), P([end, 0], [end, 5], [0, 5], [0, 3.5])];
};
// a transistor switch: a divider sets the base, the load hangs from + to the collector
const switched = (upper, lower, ...load) => [
  { type: "battery", a: [0, 3], b: [0, 7] }, P([0, 3], [0, 0], [4, 0]), P([4, 0], [8, 0]), P([0, 7], [0, 10], [4, 10]), P([4, 10], [8, 10]),
  { ...upper, a: [4, 0], b: [4, 7.5] }, { ...lower, a: [4, 7.5], b: [4, 10] }, P([4, 7.5], [6.9, 7.5]),
  { type: "npn", a: [8, 6], b: [8, 9], side: 1 }, P([8, 9], [8, 10]),
  ...(load.length === 1 ? [{ ...load[0], a: [8, 0], b: [8, 6] }] : [{ ...load[0], a: [8, 0], b: [8, 3] }, { ...load[1], a: [8, 3], b: [8, 6] }]),
];
/* an Arduino project: the parts, the wires between holes, the wires to the pins, then GND
   and 5 V, the sketch, and trying it (arduino.js has the projects) */
function unoSteps(pj) {
  const post = (p) => [p.a, p.b].map(localOf).find((h) => isPost(h));
  const rank = (p) => (p.type !== "wire" ? 0 : !post(p) ? 1 : post(p) === "ugnd" ? 3 : post(p) === "u5v" ? 4 : 2);
  const order = pj.parts.map((p, i) => [rank(p), i, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), shown = [];
  const steps = order.map(([k, , p]) => { shown.push(p.id); return { kind: ["part", "wire", "pin", "supply", "supply"][k], add: p.id, show: [...shown] }; });
  steps.push({ kind: "code", show: [...shown] });
  if (pj.tools) steps.push({ kind: "tools", show: [...shown] });
  return [...steps, { kind: "try", show: [...shown] }];
}
/* A project's build, one step at a time: the parts first, then the wires between holes,
   and the battery's wires last (power goes on when everything is in place); on a
   perfboard then the iron, the solder and the bridges; last, trying it. Each step says
   which parts are in by then (`show`), the one it adds, and for a perfboard whether the
   joints and bridges are on. The card's guide and its pictures (img/projects/<id>/<n>.jpg)
   both come from this. */
export function buildSteps(pj) {
  if (pj.uno) return unoSteps(pj);
  const toBat = (p) => p.type === "wire" && [p.a, p.b].some((h) => isPost(h) && kindOfHole(h) !== "tool");
  const plus = (p) => p.a === "bat+" || p.b === "bat+";
  const order = [...pj.parts.filter((p) => p.type !== "wire"), ...pj.parts.filter((p) => p.type === "wire" && !toBat(p)),
    ...pj.parts.filter((p) => toBat(p) && plus(p)), ...pj.parts.filter((p) => toBat(p) && !plus(p))];
  const steps = [], shown = [];
  if (pj.stand) steps.push({ kind: "stand", show: [] }); // a big thing on the table, before the parts
  for (const p of order) {
    shown.push(p.id);
    steps.push({ kind: toBat(p) ? "power" : p.type === "wire" ? "wire" : "part", add: p.id, show: [...shown] });
  }
  if (pj.board === "perf") {
    steps.push({ kind: "iron", show: [...shown] });
    steps.push({ kind: "solder", show: [...shown], joints: true });
    steps.push({ kind: "bridge", show: [...shown], joints: true, bridges: true });
  }
  if (pj.tools) steps.push({ kind: "tools", show: [...shown] }); // the weather to try it in
  steps.push({ kind: "try", show: [...shown], joints: true, bridges: true });
  return steps;
}
export const PROJECTS = [
  {
    id: "torch",
    tryIt: "flick the switch: the LED lights, and goes out when you flick it back",
    draw: series({ type: "switch" }, { type: "resistor", ohms: 330 }, { type: "led", colour: "red" }), title: "A torch",
    does: "A switch turns a bright LED on and off. The resistor keeps the current safe for the LED.",
    parts: [W("w1", "bat+", "a2"), { id: "S", type: "switch", a: "b2", b: "b4" }, { id: "R", type: "resistor", a: "c4", b: "c8", ohms: 330 },
      { id: "D", type: "led", a: "d8", b: "d9", colour: "red" }, W("w2", "a9", "bat-")],
    works: (parts, burnt, pins) => parts.some(isSwitch) && (([on, off]) => lit(on).length > 0 && !lit(off).length)(flipped(parts, burnt, pins, isSwitch, (on) => ({ on }))),
  },
  {
    /* the torch again, on a perfboard: every leg soldered, the pads bridged */
    id: "solder", board: "perf",
    tryIt: "flick the switch: the LED lights",
    draw: series({ type: "switch" }, { type: "resistor", ohms: 330 }, { type: "led", colour: "red" }), title: "Solder a torch",
    does: "The torch again, built the way a real one is: on a perfboard, every leg soldered to its pad and the pads joined with solder.",
    steps: [
      "Pick up the soldering iron (in Soldering, in the parts). Your board becomes a perfboard, with nothing on it joined, and a soldering station, an extension socket and a wall outlet come onto the table.",
      "Power the iron: drag the extension's white plug into the wall outlet and the station's black plug into the extension. Tap the red switch, and wait for the station's light to turn green. Solder only melts when the iron is hot.",
      "Put the switch, the resistor and the LED in a row along row a, with a hole between each one and the next. The LED's long + leg goes toward the resistor.",
      "Run a wire from the battery's + to the hole before the switch, and one from the hole after the LED to the battery's −.",
      "With the iron, tap every hole with a leg or a wire end in it. Each gets a bead of solder.",
      "Drag the iron from each leg to the hole beside it to run a solder bridge: + wire to switch, switch to resistor, resistor to LED, LED to − wire.",
      "Press Simulate and flick the switch.",
    ],
    fixtures: [{ id: "", kind: "perf", joints: ["a2", "a3", "a5", "a6", "a10", "a11", "a12", "a13"], bridges: ["a2|a3", "a5|a6", "a10|a11", "a12|a13"] }, { id: "", kind: "battery" }],
    parts: [W("w1", "bat+", "a2"), { id: "S", type: "switch", a: "a3", b: "a5" }, { id: "R", type: "resistor", a: "a6", b: "a10", ohms: 330 },
      { id: "D", type: "led", a: "a11", b: "a12", colour: "red" }, W("w2", "a13", "bat-")],
    works: (parts, burnt, pins) => parts.some(isSwitch) && parts.some((p) => p.type === "led")
      && parts.flatMap(legHoles).filter((h) => !isPost(h)).every((h) => boardKind(h) === "perf")
      && (([on, off]) => lit(on).length > 0 && !lit(off).length)(flipped(parts, burnt, pins, isSwitch, (on) => ({ on }))),
  },
  {
    id: "doorbell",
    tryIt: "press and hold the push button: the buzzer sounds while you hold it",
    draw: series({ type: "button", note: "push" }, { type: "buzzer" }), title: "A doorbell",
    does: "The buzzer sounds only while the push button is held down.",
    parts: [W("w1", "bat+", "d2"), { id: "B", type: "button", a: "b2", b: "b4" }, { id: "Z", type: "buzzer", a: "d4", b: "d6" }, W("w2", "a6", "bat-")],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "button") && (([on, off]) => sounds(on) && !sounds(off))(flipped(parts, burnt, pins, (p) => p.type === "button", (on) => ({ on }))),
  },
  {
    id: "fan",
    tryIt: "flick the switch: the motor spins",
    draw: series({ type: "switch" }, { type: "motor" }), title: "A desk fan",
    does: "A switch starts and stops a motor. Put a fan blade on its shaft and it blows air.",
    parts: [W("w1", "bat+", "a2"), { id: "S", type: "switch", a: "b2", b: "b4" }, { id: "M", type: "motor", a: "d4", b: "d8" }, W("w2", "a8", "bat-")],
    works: (parts, burnt, pins) => parts.some(isSwitch) && (([on, off]) => working(on, "motor").length > 0 && !working(off, "motor").length)(flipped(parts, burnt, pins, isSwitch, (on) => ({ on }))),
  },
  {
    id: "dimmer",
    tryIt: "tap the potentiometer to turn its knob: the LED gets brighter or dimmer",
    draw: series({ type: "knob", note: "pot" }, { type: "resistor", ohms: 330 }, { type: "led", colour: "yellow" }), title: "A dimmer",
    does: "Turning the potentiometer makes the LED brighter or dimmer: more resistance, less current.",
    parts: [W("w1", "bat+", "d2"), { id: "P", type: "pot", a: "b2", b: "b4", turn: 0.5 }, { id: "R", type: "resistor", a: "d3", b: "d7", ohms: 330 },
      { id: "D", type: "led", a: "c7", b: "c8", colour: "yellow" }, W("w2", "a8", "bat-")],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "pot") && (([lo, hi]) => {
      const amps = (r) => lit(r).reduce((n, s) => n + s.current, 0);
      return Math.min(amps(lo), amps(hi)) > 0.0005 && Math.abs(amps(lo) - amps(hi)) > 0.002;
    })(flipped(parts, burnt, pins, (p) => p.type === "pot", (v) => ({ turn: v ? 0.1 : 0.9 }))),
  },
  {
    id: "night",
    tryIt: "tap the LDR to cover it: in the dark the LED comes on by itself",
    draw: switched({ type: "resistor", ohms: 10000 }, { type: "ldr" }, { type: "resistor", ohms: 330 }, { type: "led", colour: "yellow" }), title: "A night light",
    does: "The LED comes on by itself when it gets dark. In the dark the LDR's resistance climbs, the volts at the transistor's base rise, and the transistor switches the LED on.",
    parts: [W("w1", "bat+", "a2"), { id: "R1", type: "resistor", a: "b2", b: "b6", ohms: 10000 }, { id: "L", type: "ldr", a: "c6", b: "c7", dark: false }, W("w2", "a7", "bat-"),
      W("b", "d6", "f11"), ...NPN_AT, W("p", "bat+", "j14"), { id: "R2", type: "resistor", a: "i14", b: "i18", ohms: 330 }, { id: "D", type: "led", a: "h18", b: "h19", colour: "yellow" }, W("c", "f19", "f10")],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "ldr") && (([dark, light]) => lit(dark).length > 0 && !lit(light).length)(flipped(parts, burnt, pins, (p) => p.type === "ldr", (dark) => ({ dark }))),
  },
  {
    id: "rainalarm", tools: ["shower", "dryer"],
    tryIt: "put the shower (in Weather, in the parts) over the rain plate and open its tap, or just tap the plate to wet it: the buzzer sounds. The hair dryer dries it again",
    draw: switched({ type: "rain" }, { type: "resistor", ohms: 10000 }, { type: "buzzer" }), title: "A rain alarm",
    does: "The buzzer sounds when rain falls on the sensor. Water joins its copper combs, current reaches the transistor's base, and the transistor turns the buzzer on.",
    parts: [W("w1", "bat+", "d2"), { id: "S", type: "rain", a: "a2", b: "a5", wet: 0 }, { id: "R1", type: "resistor", a: "d5", b: "d9", ohms: 10000 }, W("w2", "a9", "bat-"),
      W("b", "e5", "f11"), ...NPN_AT, ...BUZZ_ON_C],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "rain") && (([wet, dry]) => sounds(wet) && !sounds(dry))(flipped(parts, burnt, pins, (p) => p.type === "rain", (v) => ({ wet: v ? 2 : 0 }))),
  },
  {
    id: "firealarm", tools: ["dryer"],
    tryIt: "point the hot hair dryer (in Weather, in the parts) at the thermistor, or just tap it to heat it: the buzzer sounds",
    draw: switched({ type: "ntc" }, { type: "resistor", ohms: 330 }, { type: "buzzer" }), title: "A fire alarm",
    does: "The buzzer sounds when the thermistor gets hot. Heat lowers an NTC thermistor's resistance, so the volts at the transistor's base rise and it turns the buzzer on.",
    parts: [W("w1", "bat+", "a2"), { id: "N", type: "ntc", a: "b2", b: "b4", temp: 1 }, { id: "R1", type: "resistor", a: "c4", b: "c8", ohms: 330 }, W("w2", "a8", "bat-"),
      W("b", "d4", "f11"), ...NPN_AT, ...BUZZ_ON_C],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "ntc") && (([hot, room]) => sounds(hot) && !sounds(room))(flipped(parts, burnt, pins, (p) => p.type === "ntc", (v) => ({ temp: v ? 3 : 1, c: undefined }))),
  },
  {
    id: "stairs",
    tryIt: "flick either switch: each one turns the lamp on or off, whatever the other is doing",
    draw: [{ type: "battery", a: [0, 2], b: [0, 6] }, P([0, 2], [0, 0], [2.9, 0]),
      { type: "spdt", a: [4, -1.2], b: [4, 1.2], side: 1, note: "" }, { type: "spdt", a: [9, -1.2], b: [9, 1.2], side: -1, note: "" },
      P([4, -1.2], [4, -2.5], [9, -2.5], [9, -1.2]), P([4, 1.2], [4, 2.5], [9, 2.5], [9, 1.2]),
      P([10.1, 0], [12, 0]), { type: "lamp", a: [12, 0], b: [12, 6] }, P([12, 6], [0, 6])], title: "A stair light",
    does: "Two switches, one at the bottom of the stairs and one at the top: either one turns the light on or off, whatever the other is doing.",
    parts: [W("w1", "bat+", "a3"), { id: "S1", type: "spdt", a: "b2", b: "b4" }, { id: "S2", type: "spdt", a: "b10", b: "b12" },
      W("t1", "c2", "c10"), W("t2", "d4", "d12"), W("w3", "a11", "a15"), { id: "L", type: "lamp", a: "c15", b: "c18" }, W("w2", "a18", "bat-")],
    works: (parts, burnt, pins) => {
      const sw = parts.filter((p) => SPDT.has(p.type));
      if (sw.length < 2 || !parts.some((p) => p.type === "lamp")) return false;
      const [s1, s2] = sw, on = (a, b) => working(simulate(parts.map((p) => (p === s1 ? { ...p, on: a } : p === s2 ? { ...p, on: b } : p)), burnt, pins), "lamp").length > 0;
      const states = [[false, false], [false, true], [true, true], [true, false]].map(([a, b]) => on(a, b));
      return states.some(Boolean) && states.every((s, i) => s !== states[(i + 1) % 4]);
    },
  },
  {
    id: "fairy",
    tryIt: "flick the switch: both LEDs light together, each through its own resistor",
    draw: [{ type: "battery", a: [0, 2], b: [0, 6] }, P([0, 2], [0, 0], [2, 0]), { type: "switch", a: [2, 0], b: [6, 0] }, P([6, 0], [7, 0]), P([7, 0], [8, 0]), P([7, 0], [7, 3], [8, 3]),
      { type: "resistor", ohms: 330, a: [8, 0], b: [12, 0] }, { type: "led", colour: "red", a: [12, 0], b: [16, 0] },
      { type: "resistor", ohms: 330, a: [8, 3], b: [12, 3] }, { type: "led", colour: "green", a: [12, 3], b: [16, 3] },
      P([16, 0], [17, 0], [17, 3]), P([16, 3], [17, 3]), P([17, 3], [17, 6], [0, 6])], title: "Fairy lights",
    does: "Two LEDs side by side (in parallel), one switch for both. Each LED has its own path from + to −, so if one fails the other stays lit, the way a good string of fairy lights does.",
    parts: [W("w1", "bat+", "a2"), { id: "S", type: "switch", a: "b2", b: "b4" }, { id: "R1", type: "resistor", a: "c4", b: "c8", ohms: 330 }, { id: "D1", type: "led", a: "d8", b: "d9", colour: "red" }, W("w2", "a9", "bat-"),
      W("x", "e4", "f4"), { id: "R2", type: "resistor", a: "g4", b: "g8", ohms: 330 }, { id: "D2", type: "led", a: "h8", b: "h9", colour: "green" }, W("w3", "j9", "bat-")],
    works: (parts, burnt, pins) => parts.some(isSwitch) && (([on, off]) => lit(on).length >= 2 && !lit(off).length)(flipped(parts, burnt, pins, isSwitch, (on) => ({ on }))),
  },
  {
    id: "signal",
    tryIt: "flick the switch: red and green take turns, never both at once",
    draw: [{ type: "battery", a: [0, 2], b: [0, 6] }, P([0, 2], [0, 0], [2.9, 0]), { type: "spdt", a: [4, -1.2], b: [4, 1.2], side: 1, note: "" },
      P([4, -1.2], [4, -2.5], [6, -2.5]), { type: "resistor", ohms: 330, a: [6, -2.5], b: [10, -2.5] }, { type: "led", colour: "red", a: [10, -2.5], b: [14, -2.5] },
      P([4, 1.2], [4, 2.5], [6, 2.5]), { type: "resistor", ohms: 330, a: [6, 2.5], b: [10, 2.5] }, { type: "led", colour: "green", a: [10, 2.5], b: [14, 2.5] },
      P([14, -2.5], [15, -2.5], [15, 2.5]), P([14, 2.5], [15, 2.5]), P([15, 2.5], [15, 6], [0, 6])], title: "A railway signal",
    does: "A two-way switch sends the current down one path or the other: red for stop, green for go. The middle leg is joined to one side or the other, never both.",
    parts: [W("w1", "bat+", "a3"), { id: "S", type: "spdt", a: "b2", b: "b4" }, W("x", "d2", "g2"), { id: "R1", type: "resistor", a: "h2", b: "h6", ohms: 330 }, { id: "D1", type: "led", a: "i6", b: "i7", colour: "red" }, W("w3", "j7", "bat-"),
      { id: "R2", type: "resistor", a: "c4", b: "c8", ohms: 330 }, { id: "D2", type: "led", a: "d8", b: "d9", colour: "green" }, W("w2", "a9", "bat-")],
    works: (parts, burnt, pins) => parts.some((p) => SPDT.has(p.type)) && (([a, b]) => {
      const one = (r) => [...r.leds].filter(([, s]) => s.current > 0.0005).map(([id]) => id);
      return one(a).length === 1 && one(b).length === 1 && one(a)[0] !== one(b)[0];
    })(flipped(parts, burnt, pins, (p) => SPDT.has(p.type), (on) => ({ on }))),
  },
  {
    id: "dooralarm",
    tryIt: "flick the switch off, as if the door opens: the buzzer sounds. Flick it on (the door shut): quiet",
    draw: switched({ type: "resistor", ohms: 10000 }, { type: "switch", note: "door" }, { type: "buzzer" }), title: "A door alarm",
    does: "While the door is shut its switch is closed, and it holds the transistor's base at 0 V: quiet. Open the door, the switch opens, the 10 kΩ resistor lifts the base, and the buzzer sounds.",
    parts: [W("w1", "bat+", "a2"), { id: "R1", type: "resistor", a: "b2", b: "b6", ohms: 10000 }, { id: "S", type: "switch", a: "c6", b: "c8" }, W("w2", "a8", "bat-"),
      W("b", "d6", "f11"), ...NPN_AT, ...BUZZ_ON_C],
    works: (parts, burnt, pins) => parts.some(isSwitch) && (([shut, open]) => !sounds(shut) && sounds(open))(flipped(parts, burnt, pins, isSwitch, (on) => ({ on }))),
  },
  {
    id: "sunrise",
    tryIt: "tap the LDR to cover it: quiet in the dark. Tap it again to let the light in: the buzzer wakes you",
    draw: switched({ type: "ldr" }, { type: "resistor", ohms: 1000 }, { type: "buzzer" }), title: "A sunrise alarm",
    does: "The night light turned upside down: the LDR is on top now, so when light falls on it its resistance drops, the base volts rise and the buzzer sounds. In the dark it is quiet.",
    parts: [W("w1", "bat+", "a2"), { id: "L", type: "ldr", a: "b2", b: "b3", dark: false }, { id: "R1", type: "resistor", a: "c3", b: "c7", ohms: 1000 }, W("w2", "a7", "bat-"),
      W("b", "d3", "f11"), ...NPN_AT, ...BUZZ_ON_C],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "ldr") && (([dark, light]) => !sounds(dark) && sounds(light))(flipped(parts, burnt, pins, (p) => p.type === "ldr", (dark) => ({ dark }))),
  },
  {
    id: "solar",
    tryIt: "tap the solar panel to cover it: the light goes out. Tap it until the sun shines on it again",
    draw: [{ type: "solar", a: [0, 0], b: [0, 4] }, P([0, 0], [0, -1], [2, -1]), { type: "resistor", ohms: 100, a: [2, -1], b: [6, -1] }, { type: "led", colour: "yellow", a: [6, -1], b: [10, -1] },
      P([10, -1], [11, -1], [11, 5], [0, 5], [0, 4])], title: "A solar-powered light",
    does: "No battery at all: the solar panel turns sunlight into electricity. In full sun it lights the LED; under cloud it gives less, and covered it gives nothing.",
    parts: [{ id: "PV", type: "solar", a: "b2", b: "b4", light: 0 }, W("x", "e2", "g2"), { id: "R", type: "resistor", a: "h2", b: "h6", ohms: 100 },
      { id: "D", type: "led", a: "i6", b: "i7", colour: "yellow" }, W("y", "j7", "e4")],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "solar") && !parts.some((p) => [p.a, p.b].some(isPost))
      && (([sun, covered]) => lit(sun).length > 0 && !lit(covered).length)(flipped(parts, burnt, pins, (p) => p.type === "solar", (v) => ({ light: v ? 0 : 2 }))),
  },
  /* ── weather projects: tested with the shower and the hair dryer (`tools`) ── */
  {
    id: "wiper", tools: ["shower", "dryer"],
    tryIt: "open the shower's tap: the wiper motor starts by itself. Shut the tap and dry the plate with the hair dryer: it stops",
    draw: switched({ type: "rain" }, { type: "resistor", ohms: 10000 }, { type: "motor", note: "motor" }), title: "Automatic wipers",
    does: "A car's wipers that start themselves. Rain on the sensor lets current reach the transistor's base, and the transistor switches the motor on. Once the plate is dry the motor stops.",
    parts: [W("w1", "bat+", "d2"), { id: "S", type: "rain", a: "a2", b: "a5", wet: 0 }, { id: "R1", type: "resistor", a: "d5", b: "d9", ohms: 10000 }, W("w2", "a9", "bat-"),
      W("b", "e5", "f11"), ...NPN_AT, ...MOTOR_ON_C],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "rain") && (([wet, dry]) => spins(wet) && !spins(dry))(flipped(parts, burnt, pins, (p) => p.type === "rain", soak)),
  },
  {
    id: "coolfan", tools: ["dryer"],
    tryIt: "blow hot air on the thermistor: the fan starts by itself at about 50 °C. Switch the dryer to cool air: the fan stops again",
    draw: switched({ type: "ntc" }, { type: "resistor", ohms: 330 }, { type: "motor", note: "fan" }), title: "A fan that knows when it is hot",
    does: "The fan in a computer works like this. Heat lowers the NTC thermistor's resistance, the volts at the transistor's base rise, and the transistor starts the fan. When it has cooled, the fan stops.",
    parts: [W("w1", "bat+", "a2"), { id: "N", type: "ntc", a: "b2", b: "b4", temp: 1 }, { id: "R1", type: "resistor", a: "c4", b: "c8", ohms: 330 }, W("w2", "a8", "bat-"),
      W("b", "d4", "f11"), ...NPN_AT, ...MOTOR_ON_C],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "ntc") && (([hot, room]) => spins(hot) && !spins(room))(flipped(parts, burnt, pins, (p) => p.type === "ntc", warm)),
  },
  {
    id: "plant", tools: ["shower", "dryer"],
    tryIt: "the LED is on, because the plate is dry. Water it with the shower until it is soaked: the LED goes out. Dry it with the hair dryer and the LED asks for water again",
    draw: [...switched({ type: "resistor", ohms: 10000 }, { type: "rain" }, { type: "resistor", ohms: 330 }, { type: "led", colour: "red" }).filter((it) => it.type !== "npn"),
      { type: "nmos", a: [8, 9], b: [8, 6], side: -1, note: "MOSFET" }], title: "A thirsty plant light",
    does: "Push the sensor into a flower pot and the light comes on when the soil is dry. Dry, the 10 kΩ resistor lifts the MOSFET's gate and the LED lights; water joins the sensor's combs, pulls the gate down, and the LED goes out.",
    parts: [W("w1", "bat+", "a5"), { id: "R1", type: "resistor", a: "d5", b: "d9", ohms: 10000 }, { id: "S", type: "rain", a: "a9", b: "a12", wet: 0 }, W("w2", "d12", "bat-"),
      W("b", "e9", "f11"), { id: "T", type: "nmos", a: "g10", b: "g12" }, W("e", "j10", "bat-"), W("p", "bat+", "j14"), { id: "R2", type: "resistor", a: "i14", b: "i18", ohms: 330 },
      { id: "D", type: "led", a: "h18", b: "h19", colour: "red" }, W("c", "f19", "f12")],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "rain") && (([wet, dry]) => !lit(wet).length && lit(dry).length > 0)(flipped(parts, burnt, pins, (p) => p.type === "rain", soak)),
  },
  {
    id: "cutout", tools: ["dryer"],
    tryIt: "the LED is on. Blow hot air on the thermistor: past about 60 °C its resistance shoots up and the LED fades out. Cool air brings it back",
    draw: series({ type: "ptc", note: "PTC" }, { type: "resistor", ohms: 330 }, { type: "led", colour: "green" }), title: "An overheating cut-out",
    does: "Motors and chargers protect themselves this way. A PTC thermistor passes current while it is cool, but when it gets too hot its resistance shoots up and shuts the current off, with nothing to reset.",
    parts: [W("w1", "bat+", "a2"), { id: "P", type: "ptc", a: "b2", b: "b4", temp: 1 }, { id: "R", type: "resistor", a: "c4", b: "c8", ohms: 330 },
      { id: "D", type: "led", a: "d8", b: "d9", colour: "green" }, W("w2", "a9", "bat-")],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "ptc") && (([hot, room]) => !lit(hot).length && lit(room).length > 0)(flipped(parts, burnt, pins, (p) => p.type === "ptc", warm)),
  },
  {
    id: "station", tools: ["shower", "dryer"],
    tryIt: "rain on the plate with the shower: the blue LED lights. Blow hot air on the thermistor: the red one lights. Cool, dry weather: neither",
    draw: [...switched({ type: "ntc" }, { type: "resistor", ohms: 330 }, { type: "resistor", ohms: 330 }, { type: "led", colour: "red" }),
      P([8, 0], [15, 0]), { type: "rain", a: [15, 0], b: [15, 5] }, { type: "led", colour: "blue", a: [15, 5], b: [15, 10] }, P([15, 10], [8, 10])], title: "A little weather station",
    does: "Two warnings in one: blue for rain, red for heat. The wet rain plate lets enough current through to light the blue LED by itself; the thermistor needs a transistor's help to switch the red one.",
    parts: [W("w1", "bat+", "a2"), { id: "N", type: "ntc", a: "b2", b: "b4", temp: 1 }, { id: "R1", type: "resistor", a: "c4", b: "c8", ohms: 330 }, W("w2", "a8", "bat-"),
      W("b", "d4", "f11"), ...NPN_AT, W("p", "bat+", "j14"), { id: "R2", type: "resistor", a: "i14", b: "i18", ohms: 330 }, { id: "D1", type: "led", a: "h18", b: "h19", colour: "red" }, W("c", "f19", "f10"),
      W("w3", "bat+", "d20"), { id: "S", type: "rain", a: "a20", b: "a23", wet: 0 }, { id: "D2", type: "led", a: "c27", b: "c28", colour: "blue" }, W("d", "d23", "d27"), W("w4", "a28", "bat-")],
    works: (parts, burnt, pins) => {
      if (!parts.some((p) => p.type === "rain") || !parts.some((p) => p.type === "ntc")) return false;
      const at = (wet, hot) => lit(simulate(parts.map((p) => (p.type === "rain" ? { ...p, ...soak(wet) } : p.type === "ntc" ? { ...p, ...warm(hot) } : p)), burnt, pins)).length;
      return at(false, false) === 0 && at(true, false) === 1 && at(false, true) === 1 && at(true, true) === 2;
    },
  },
  {
    id: "clothesline", stand: "airer", tools: ["shower"],
    tryIt: "open the shower's tap over the sensor: the motor winds the washing in under the roof. Shut the tap and dry the sensor (with the hair dryer, or tap it until it is dry): the weight pulls the washing out again. For a real one, clip the leads onto the sensor and stand it on the roof, and let the fan blow on the washing",
    draw: switched({ type: "rain" }, { type: "resistor", ohms: 10000 }, { type: "motor", note: "line motor" }), title: "Washing that comes in from the rain",
    does: "A clothes line that looks after itself. Rain on the sensor lets current reach the transistor's base, the transistor switches the line's motor on, and the motor winds the washing in under a roof. When the sensor is dry the motor stops, and a weight on the cord draws the washing back out into the sun.",
    fixtures: [{ id: "", kind: "board" }, { id: "", kind: "battery" }, { id: "9", kind: "airer", dx: 13, dz: 18.5 }],
    parts: [W("w1", "bat+", "d2"), { id: "S", type: "rain", a: "a2", b: "a5", wet: 0 }, { id: "R1", type: "resistor", a: "d5", b: "d9", ohms: 10000 }, W("w2", "a9", "bat-"),
      W("b", "e5", "f11"), ...NPN_AT, W("p", "bat+", "9/mp"), W("z", "9/mn", "f10")],
    works: (parts, burnt, pins) => parts.some((p) => p.type === "rain") && (([wet, dry]) => winds(wet) && !winds(dry))(flipped(parts, burnt, pins, (p) => p.type === "rain", soak)),
  },
];
