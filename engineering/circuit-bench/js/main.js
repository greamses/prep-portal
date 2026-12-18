/* The page: the tray of parts, placing and moving them, Simulate, and what
   the bench says back. */
import { mountTooltips } from "/utils/components/tooltip.js";
import { UI } from "/utils/components/ui-icons.js";
import { lineMotors, simulate, step, explain, isPost, nodeOf, working, wiper, needleAt, dmmText, fxOf, localOf, inFx, kindOfHole, METERS, DMM, CHALLENGES, PROJECTS, buildSteps, COLS, legHoles, legsOf as legPins, chipSpan, setSupplies, familyOf, boardKind, isCut, stacks, cellOf, inner, setServos, SERVO, SCOPE, PSU, FGEN, SOLAR, THERMO, rainWord, tempOfPart, thermWord, thermOhms, setClock } from "./circuit.js";
const ohmsText = (r) => (r >= 1000 ? `${+(r / 1000).toFixed(1)} kΩ` : `${Math.round(r)} Ω`);
import { ARDUINO, floats } from "./arduino.js";
import { run } from "./program.js";
import { LANGS, toBlocks, CodeError } from "./languages.js";
import { createBlocks } from "./blocks.js";
import { createBench, shift, offset, spot } from "./bench.js";
import { FIXTURES, LINE, PLUGS, LOOSE, OUTLETS_OF, AIR, SHOWER_Y, FAN, headOf, headY } from "./models.js";
import { FLOWS } from "./weather.js";
import { drawDiagram, drawSchematic } from "./diagram.js";

const BABYLON_URL = "https://cdn.jsdelivr.net/npm/babylonjs@7/babylon.js";
const KEY = "circuit-bench";
const SPAN = { scope: 2, probe: 2, pnp: 2, nmos: 2, ccap: 1, ecap: 2, coil: 3, zener: 4, servo: 2, piezo: 2, solenoid: 3, bicolor: 1, rgbcc: 3, rgbca: 3, spdt: 2, slide: 2, breaker: 3, solar: 4, ntc: 2, ptc: 2, rain: 3, resistor: 4, led: 1, switch: 2, wire: 5, lamp: 3, buzzer: 2, motor: 4, button: 2, diode: 4, knob: 2, ldr: 1, voltmeter: 4, ammeter: 4, galvanometer: 4, pot: 2, fuse: 3, dmm: 4, npn: 2 };
/* the parts whose legs are fixed in a row: they move whole */
/* the parts that can be clipped on a pair of leads and stood anywhere: two legs, and nothing to
   gain by being in the board */
const LEADABLE = ["rain", "ntc", "ptc", "ldr", "led", "bicolor", "lamp", "buzzer", "motor", "switch", "button", "solar", "piezo", "solenoid", "knob"];
const RIGID = ["scope", "probe", "pot", "npn", "pnp", "nmos", "chip", "spdt", "slide", "dpdt", "rgbcc", "rgbca", "seg7", "matrix", "servo", "relay", "opto", "xup", "xdown"];
/* parts that sit across the middle gap (legs in rows e and f), and how many columns long */
const STRADDLE = { chip: (v) => chipSpan(v.chip), dpdt: () => 3, seg7: () => 5, matrix: () => 7, relay: () => 3, opto: () => 2, xup: () => 3, xdown: () => 3 };
const straddles = (type) => type in STRADDLE;
/* parts a tap fits new once they have burnt out or tripped */
const TIMED = ["ccap", "ecap", "coil", "xup", "xdown"]; // parts whose state runs on in time
const RENEW = ["fuse", "chip", "npn", "pnp", "nmos", "breaker", "servo", "ecap"];
const TURNS = [100, 1000, 4700, 10000]; // what the dimmer knob clicks through
const SIDED = ["led", "buzzer", "diode"];
const IDLE = "Drag a part onto the board. For power, drop a wire on a battery stud, then drag its other end into a hole.";
const TOOLS = {
  lead: "A pair of leads: wires with a clip at one end. Tap a part on the board (a sensor, an LED, a buzzer...) and it comes off onto them, still joined to the same holes. Then drag it anywhere: the table, the roof of the clothes line. Tap it again to put it back.",
  wire: "Drag the wire onto the board, or tap where it starts and where it ends.",
  resistor: "Drag it onto the board, or tap two holes for its legs.",
  led: "Drag it onto the board, or tap the hole for the + leg and then the − leg.",
  switch: "Drag it on. Once it is on the board, tap it to switch it.",
  button: "Drag it on. Once it is on the board, press and hold it.",
  lamp: "A filament bulb. It works either way round.",
  buzzer: "Its first leg is +. It sounds when current goes through.",
  motor: "It spins when current goes through, and the other way if you swap its legs.",
  diode: "Current can only go one way through it: toward the silver band.",
  knob: "Once it is on the board, tap it to turn up its resistance.",
  ldr: "A light sensor. Once it is on the board, tap it to cover it.",
  voltmeter: "A voltmeter goes ACROSS a part: one lead each side of it. Red + toward the battery's +. It reads the volts the part uses.",
  ammeter: "An ammeter goes IN the path of the current (in series): break the loop and let the current go through the meter. Red + toward the battery's +.",
  galvanometer: "A galvanometer shows tiny currents, and which way they go: its zero is in the middle. Put it in the path of the current.",
  pot: "A potentiometer has three legs. The middle one, the wiper, slides along the track between the ends. Tap it to turn the knob.",
  fuse: "A fuse goes in the path of the current. If more than 1 amp goes through, its thin wire melts and the circuit opens.",
  dmm: "A digital multimeter. Tap it to turn its dial: V goes across a part, mA in the path of the current, Ω across a part with the power off. Red lead is +.",
  board: "A breadboard: a–e of each column are joined underneath, so are f–j, and each long + and − rail. Tap it to swap your board for one, or drag it onto the table for another.",
  strip: "A stripboard: a copper strip runs the whole length of each column, joining every hole in it. Cut a strip with the track cutter to break it. Tap it to swap your board for one, or drag it onto the table for another.",
  perf: "A perfboard: every hole has its own copper pad and nothing joins them. Solder each leg with the soldering iron, then bridge pads side by side with solder, or with a wire. Tap it to swap your board for one, or drag it onto the table for another.",
  pcb: "A printed circuit board: gold pads under a green mask. Its + rails are joined by one copper layer inside the board (VCC) and its − rails by another (GND); every other pad is on its own, so join them with wires. Tap it to swap your board for one.",
  snap: "A peg board: every peg is a join of its own, and many leads may clip onto one peg: they are all joined there. Tap it to swap your board for one.",
  spring: "A spring-terminal board: push leads between a spring's coils. Every lead in one spring is joined; springs are joined only by wires. Tap it to swap your board for one.",
  logic: "A logic trainer: a breadboard with its own 5 V on the rails, four switches (IN 1–4) that make a post high (5 V, 1) or low (0 V, 0), and four lamps (OUT 1–4) that light when their post is high. Tap a switch to flip it. Tap it to swap your board for one.",
  cells: "A holder for four AA cells in a row: 1.5 V each, so 6 V with all four. Tap it on the table to take a cell out or put one back (1 to 4 cells: 1.5 to 6 V).",
  iron: "The soldering iron, in your hand (the hottest one on the table), for a perfboard: it must be hot first. Tap a hole to solder the leg in it to its copper pad (tap again to take the solder off). Drag it from one hole to the hole next to it to run a solder bridge, which joins the two pads. A leg that is not soldered touches nothing.",
  cutter: "The track cutter: tap a hole on a stripboard to drill the copper away round it, so the strip stops there. Tap a cut again to mend it. Tap a chip's leg to cut the strip in the middle, under the chip.",
  battery: "Another 9 V battery. Drag it onto the table, or tap it to put it in a space. Two in a row (+ of one to − of the next) give 18 V.",
  uno: "Another controller board. Drag it onto the table, or tap it to put it in a space. Your code runs on every controller.",
  esp: "A 3.3 V controller board: its pins switch between 0 and 3.3 V, not 5 V. Drag it onto the table, or tap it to put it in a space. Your code runs on it too.",
  aa3: "A pack of three AA cells: 1.5 V each, 4.5 V together. Just right for chips, which take 2 to 6 volts.",
  coin: "A 3 V coin cell. Its insides have about 30 ohms, so it cannot push much current: it can light an LED with no resistor.",
  spdt: "An SPDT switch (single pole, double throw): three legs. The middle one (C, common) is joined to A or to B, never both: one switch chooses between two paths. Tap it to flip it.",
  slide: "A slide switch, SPDT: slide the knob and the middle leg is joined to one end leg or the other. Tap it to slide it.",
  dpdt: "A DPDT switch (double pole, double throw): two SPDT switches worked by one lever, one in row e and one in row f across the middle gap. It can swap the + and − to a motor to turn it the other way. Tap it to flip it.",
  breaker: `A resettable circuit breaker: like a fuse it opens when too much current goes through (more than ${0.5} A), but it is not spoilt: tap its button to reset it.`,
  psu: "A bench power supply: tap it to turn its VOLTAGE knob (0 to 12 V). Its display shows the volts and the amps it gives. Asked for more than 1 A it holds the current at 1 A (CC lamp) instead of burning things.",
  fgen: "A function generator: it makes AC, a voltage that swings from + to − and back. Its screen draws the wave. Tap it to change the wave (sine, square, triangle) and how fast it swings. Its output has 50 Ω inside, as a real one has.",
  solar: "A solar panel: light makes electricity in its blue cells, about 5.5 V in full sun (its red lead is +). Tap it to put it under cloud or cover it.",
  ntc: "An NTC thermistor: a resistor that changes with temperature. 10 kΩ at room temperature; warmer, its resistance FALLS. Tap it to cool it or warm it.",
  ptc: "A PTC thermistor: a resistor that changes with temperature. 1 kΩ at room temperature; once it gets hot its resistance shoots UP. Tap it to cool it or warm it.",
  rain: "A rain sensor: two combs of copper laced together but not touching. Dry, nothing joins them; water lets current across. Rain on it with the shower (in Weather), or tap it to put water on it.",
  bicolor: "A bi-colour LED: a red LED and a green one in one dome, facing opposite ways. Current one way lights it red, the other way green. On AC it flickers between the two.",
  rgbcc: "An RGB LED, common cathode: red, green and blue LEDs in one dome. Legs: R, the long common one (−), G, B. Feed each colour from + through its own resistor; mix them to make other colours (all three: white).",
  rgbca: "An RGB LED, common anode: red, green and blue LEDs in one dome. Legs: R, the long common one (+), G, B. Join each colour's leg to − through its own resistor; mix them to make other colours (all three: white).",
  seg7: "A 7-segment display, common cathode: seven LED bars a to g (and a decimal point) make any figure. It sits across the middle gap. Its middle legs (−) go to −; light a segment by feeding its leg from + through a resistor.",
  matrix: "A 5×7 dot matrix: 35 LEDs in rows and columns. It sits across the middle gap. The front legs are the 7 rows (+), the back legs the 5 columns (−): feed a row through a resistor and join a column to −, and that dot lights.",
  ccap: "A ceramic capacitor, 100 nF (marked 104: 10 and four noughts, in pF). It stores a little charge; either way round. So small it fills in a blink, so its job is smoothing fast wiggles.",
  ecap: "An electrolytic capacitor, 1000 µF: it stores charge, filling through a resistor over about R × C seconds and emptying the same way. The stripe marks the − leg: put it the wrong way round and it bursts.",
  coil: "A coil (inductor, 1 H): wire wound on an iron core. The current in it cannot change in an instant: switch it off and it kicks back a high voltage to keep the current going for a moment.",
  xup: "A step-up transformer (1 : 2): two coils on one iron core, across the middle gap. Primary at the front, secondary at the back. Only CHANGING current in the primary makes volts in the secondary, twice as many: feed it AC.",
  xdown: "A step-down transformer (2 : 1): two coils on one iron core, across the middle gap. Primary at the front, secondary at the back. AC in the primary gives AC at half the volts in the secondary.",
  zener: "A 5.1 V zener diode: forward it is an ordinary diode. Put it in backward (its band toward +) with a resistor and it holds 5.1 V across itself, a steady voltage from a bigger one.",
  servo: "A servo: a motor with a gearbox and a sensor that turns its arm to an angle (0 to 180°) and holds it there. Legs: − (brown), + (red, 4 to 7 V: the 5 V pin), S (the signal). The angle comes from pulses on S: use the turn servo block in Code.",
  piezo: "A piezo speaker: a brass disc with a crystal layer that bends when volts are put across it. A steady voltage only bends it once; it clicks each time the volts change, so it needs AC, or a pin switched on and off.",
  solenoid: "A solenoid: a coil of wire round a steel plunger. Enough current (about 0.12 A) makes the coil a magnet that snaps the plunger in; a spring pushes it out again. Door locks and pinball flippers work like this.",
  relay: "A relay: a switch worked by a magnet. It sits across the middle gap. Its coil legs are the two outer front legs; current there (3.75 V or more) pulls the switch from NC over to NO, with a click. COM is the middle front leg; NC and NO are at the back.",
  opto: "An optocoupler (PC817): an infrared LED (A +, K −, front legs) shining on a phototransistor (C, E, back legs), sealed in one package. One circuit switches another with no wire between them, only light.",
  scope: "A mini oscilloscope: its screen draws volts against time, so you can SEE a signal change. Three leads: GND (black) to −, CH1 (yellow) and CH2 (blue) to whatever you want to watch. Tap it to switch to a logic analyser, which shows each channel as 1s and 0s.",
  probe: "A logic probe: clip red to + and black to − of the circuit, then put its tip on any leg. It lights HIGH for a 1, LOW for a 0, and PULSE when the signal keeps changing.",
  pnp: "A PNP transistor (BC327), the NPN's mirror image: legs C, B, E. Its emitter (E) goes to +, and pulling its base (B) about 0.7 V BELOW the emitter, through a resistor, lets current out of its collector (C) to the load and on to −.",
  nmos: "An N-channel MOSFET (2N7000): legs S (source), G (gate), D (drain). S goes to −, the load between + and D. Its gate takes no current at all: 2 V or more on G (above S) joins D to S. A 10 kΩ from G to S keeps it off when nothing drives the gate.",
  npn: "An NPN transistor: a switch worked by current. A small current into its base (B, the middle leg) lets a much bigger one in at the collector (C) and out at the emitter (E). Always put a resistor in the base wire.",
};
/* what each chip is, said when it is picked up */
const CHIP_TOOLS = {
  and: "An AND gate chip (74HC08): four gates, each with inputs A and B and an output Y. Y is on only when A AND B are both on. It sits across the gap down the middle of the board. Wire VCC to + and GND to −: 2 to 6 volts.",
  or: "An OR gate chip (74HC32): Y is on when A OR B (or both) is on. It sits across the middle gap. Wire VCC to + and GND to −: 2 to 6 volts.",
  nand: "A NAND gate chip (74HC00): Y is off only when A and B are both on. Every other gate can be made from NANDs. Wire VCC to + and GND to −: 2 to 6 volts.",
  xor: "An XOR gate chip (74HC86): Y is on when A and B are DIFFERENT, one on and one off. Same legs as the AND chip. Wire VCC to + and GND to −: 2 to 6 volts.",
  nor: "A NOR gate chip (74HC02): Y is on only when A and B are both off. Careful: its legs go Y, A, B (the output comes first). Wire VCC to + and GND to −: 2 to 6 volts.",
  t555: "A 555 timer chip: legs GND, TRIG, OUT, RESET at the front, VCC, DIS, THR, CTRL at the back. With two resistors and a capacitor it blinks by itself: OUT goes high while the capacitor fills through both resistors, low while it empties through DIS. RESET to + to let it run.",
  amp: "An op-amp chip (LM358, two op-amps): each one moves its OUT until its − input matches its + input, as far as its supply lets it (0 V to 1.5 V under VCC). Wire OUT to IN− and it copies IN+ (a follower); leave it open and it compares the two inputs.",
  a741: "An op-amp chip (LM741, one op-amp): its OUT moves until IN− matches IN+, as far as its supply lets it. VCC is leg 7, GND leg 4; the two NULL legs are for fine trimming and can be left alone.",
  bcd: "A BCD to 7-segment decoder (74HC4511): four inputs D C B A (A counts 1, B 2, C 4, D 8) light the segments a to g of a common-cathode display to show that digit. LT and BL to +, LE to −. Put a resistor on each segment line.",
  not: "A NOT gate chip (74HC04): six gates, each turning its input A the other way round at Y. Wire VCC to + and GND to −: 2 to 6 volts.",
  mcu: "A microcontroller chip: a tiny computer. Give it power (VCC to +, GND to −, 3 to 5.5 volts) and the code you make with blocks runs on its pins 2, 3, 4 and 5.",
  nano: "A Nano board, pushed into the breadboard. Its USB lead powers it: it gives 5 V from its 5V leg, and your code runs on its pins 2, 3, 4 and 5.",
};
const toolText = (name, value = {}) => (name === "chip" ? CHIP_TOOLS[value.chip] : TOOLS[name]) || IDLE;
const DMM_WORDS = { V: "volts (V): put its leads across a part", mA: "milliamps (mA): put it in the path of the current", ohm: "ohms (Ω): put its leads across a part with the power off" };

const $ = (id) => document.getElementById(id);
const canvas = $("bench");
const tray = $("tray");

let parts = [], burnt = new Set(), done = new Set();
let project = null; // the project being built, if one is picked
try { project = sessionStorage.getItem("circuit-bench:project"); sessionStorage.removeItem("circuit-bench:project"); } catch { /* the list, then */ }
let pview = "circuit"; // its card shows the circuit diagram, a picture of it built, or the guide
/* the boards, batteries and controllers on the table: the first of each has no name ("") */
const HOME = () => ["board", "battery", "uno"].map((kind) => ({ id: "", kind, dx: 0, dz: 0 }));
let fixtures = HOME(), nextFx = 2;
const fxKey = (f) => `${f.kind}:${f.id}`;
let tool = null, variant = {}, first = null, running = false, nextId = 1;
let bench = null;
let program = [], blocks = null; // the code's steps, and the saved workspace
let lang = "ino", typing = false; // the language the code is shown in; the typed code is showing
let trainerNow = new Map(); // a logic trainer's lamp post → lit
let psusNow = new Map(); // a power supply → { volts, amps, cc }
/* the oscilloscopes' memories: id → [{ t, a, b }] over the last couple of seconds; the logic probes' last levels */
const scopeBuf = new Map(), probeSeen = new Map();
let scopeTime = 0, scopeWait = 0;
function scopesLook(res, dt) {
  const scopes = parts.filter((p) => p.type === "scope");
  if (!scopes.length || !bench) return;
  scopeTime += dt;
  for (const p of scopes) {
    const list = scopeBuf.get(p.id) || [];
    const r = res?.scopes?.get(p.id);
    if (r) list.push({ t: scopeTime, a: r.ch1, b: r.ch2 });
    while (list.length && list[0].t < scopeTime - SCOPE.seconds) list.shift();
    scopeBuf.set(p.id, list);
  }
  if ((scopeWait -= dt) > 0) return;
  scopeWait = 0.1;
  bench.trace(new Map(scopes.map((p) => [p.id, { mode: p.mode || "scope", now: scopeTime, samples: running ? scopeBuf.get(p.id) || [] : [] }])));
}
/* a logic probe lights HIGH or LOW, and PULSE for a moment whenever its level flips */
function probesLook(res) {
  const changed = [];
  for (const p of parts) {
    if (p.type !== "probe") continue;
    const level = running ? res?.probes?.get(p.id)?.level || "off" : "off", was = probeSeen.get(p.id);
    const pulse = was && was.level !== level && ["high", "low"].includes(was.level) && ["high", "low"].includes(level) ? performance.now() : was?.pulse || 0;
    const lit = { level, pulse: performance.now() - pulse < 400 };
    if (!was || was.level !== level || was.lit !== lit.pulse) changed.push(p.id);
    probeSeen.set(p.id, { level, pulse, lit: lit.pulse });
    leds.set(p.id, lit);
  }
  return changed;
}
let pins = {}, servos = {}, runner = null, timer = null, wasLit = false, blinks = 0;

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) {
    parts = saved.parts;
    burnt = new Set(saved.burnt);
    done = new Set(saved.done);
    nextId = saved.nextId;
    program = saved.program || [];
    blocks = saved.blocks || null;
    if (LANGS[saved.lang]) lang = saved.lang;
    typing = !!saved.typing;
    if (saved.fixtures) fixtures = saved.fixtures.map((f) => ({ ...f, ...(f.flow && !saved.weather ? { flow: 0 } : {}), ...(f.air && !saved.weather ? { air: 0 } : {}) })); // the tap and the dryer are off when you come back
    nextFx = saved.nextFx || 2;
  }
} catch { /* a fresh bench */ }

/* the buzzer's voice */
let audio = null, tone = null;
function buzz(on) {
  if (on === !!tone || (on && !audio)) return;
  if (!on) { tone.stop(); tone = null; return; }
  tone = audio.createOscillator();
  const soft = audio.createGain();
  tone.type = "square";
  tone.frequency.value = 2300;
  soft.gain.value = 0.04;
  tone.connect(soft).connect(audio.destination);
  tone.start();
}

/* a short click: a piezo bending as its volts change, or a relay's contacts slamming over */
function click(kind) {
  if (!audio) return;
  const now = audio.currentTime, osc = audio.createOscillator(), soft = audio.createGain();
  osc.type = kind === "relay" ? "triangle" : "square";
  osc.frequency.value = kind === "relay" ? 700 : 3200;
  soft.gain.setValueAtTime(kind === "relay" ? 0.12 : 0.05, now);
  soft.gain.exponentialRampToValueAtTime(0.0001, now + (kind === "relay" ? 0.03 : 0.012));
  osc.connect(soft).connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.04);
}
const heard = { piezo: new Map(), relays: new Set() };
function listen(res) {
  for (const [id, v] of res.piezos || []) {
    if (Math.abs(v - (heard.piezo.get(id) ?? 0)) > 1) click("piezo");
    heard.piezo.set(id, v);
  }
  const now = res.relays || new Set();
  if ([...now].some((id) => !heard.relays.has(id)) || [...heard.relays].some((id) => !now.has(id))) click("relay");
  heard.relays = new Set(now);
}

/* all that is on the bench (what has been ticked off belongs to the learner, not the bench) */
const snapshot = () => ({ parts, burnt: [...burnt], nextId, program, blocks, lang, typing, fixtures, nextFx });
let leaving = false; // a saved project is being opened: what is on the bench now is not to be kept over it
const keep = () => {
  if (leaving) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...snapshot(), done: [...done] }));
  } catch { /* storage full or off */ }
};

const say = (text, tone = "info") => {
  const note = $("message");
  if (note.textContent === text && note.dataset.tone === tone) return;
  note.textContent = text;
  note.dataset.tone = tone;
  note.title = "";
  // a new note nudges once; it stays one line unless it was opened (or it is a warning)
  note.classList.toggle("is-open", tone === "warn" || note.classList.contains("is-pinned"));
  note.classList.remove("is-new");
  void note.offsetWidth;
  note.classList.add("is-new");
};
$("message").addEventListener("click", () => {
  const note = $("message"), open = !note.classList.contains("is-open");
  note.classList.toggle("is-open", open);
  note.classList.toggle("is-pinned", open); // opened by hand: later notes come open too, until it is tapped shut
});

/* the holes a part's legs are in: a potentiometer has a third, its wiper */
const legsOf = legHoles;
/* a board hole takes one leg; a battery post takes any number of wires */
const taken = (hole, except) => !isPost(hole) && !stacks(hole)
  && parts.some((p) => p.id !== except && legsOf(p).includes(hole));
const reading = new Map(); // meter id → what it reads now
const dmmNow = new Map(); // multimeter id → what it measures now (V, mA or ohms)
let dmmClock = 0;
/* A multimeter's window is refreshed a few times a second, and its last figure
   flickers by a count or so, as a real one's does. Off while nothing is running. */
function dmmShow() {
  bench?.display(new Map(parts.filter((p) => p.type === "dmm").map((p) => {
    if (!running || !dmmNow.has(p.id)) return [p.id, { digits: "", unit: "" }];
    let v = dmmNow.get(p.id);
    if (Number.isFinite(v) && Math.abs(v) > 1e-4) v *= 1 + (Math.random() - 0.5) * 0.0008;
    return [p.id, dmmText(p.mode || "V", v)];
  })));
}
const fmt = (type, v) => `${Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)} ${METERS[type].unit}`;

/* Bulbs take a moment to warm up and to cool, motors to get up to speed and to
   run down: this is how they are right now. */
let dyn = { temps: new Map(), spins: new Map() }, leds = new Map(), glowing = "";
const glowOf = (heat) => (heat < 0.3 ? 0 : Math.min(1, ((heat - 0.3) / 0.7) ** 1.6));
function lampsLook() {
  for (const p of parts) if (p.type === "lamp") leds.set(p.id, { brightness: glowOf(dyn.temps.get(p.id) || 0) });
  // redrawn only when a bulb has visibly changed
  glowing = parts.filter((p) => p.type === "lamp").map((p) => Math.round(leds.get(p.id).brightness * 12)).join();
}
let clock = 0, redrawWait = 0;
const ledsDrawn = new Map(); // an LED → how bright it was last drawn, in steps
/* the LEDs' look from a result */
function ledsFrom(res) {
  for (const [id, s] of res.leds) {
    const brightness = s.current > 0.0005 ? Math.min(1, 0.2 + 0.8 * Math.sqrt(s.current / 0.021)) : 0;
    leds.set(id, { brightness, burnt: burnt.has(id) });
  }
  gather();
}
/* a part with many LEDs inside (bi-colour, RGB, displays): one look, with each inner LED's brightness */
function gather() {
  for (const p of parts) {
    const inside = inner(p);
    if (!inside) continue;
    const look = { brightness: 0, burnt: false, inner: {} };
    for (const q of inside) {
      if (q.type !== "led") continue;
      const l = leds.get(q.id) || { brightness: 0, burnt: burnt.has(q.id) };
      look.inner[q.key] = l.brightness || 0;
      look.brightness = Math.max(look.brightness, l.brightness || 0);
      look.burnt ||= !!l.burnt;
    }
    leds.set(p.id, look);
  }
}
/* everything the circuit is made of: the parts, and the motor in each clothes line */
const wired = () => (fixtures.some((f) => f.kind === "airer") ? [...parts, ...lineMotors(fixtures)] : parts);
/* The washing goes where its cord is pulled: the motor winds it in, and with the motor off
   the weight draws it out again. Gives whether anything is still moving. */
let lineAt = performance.now();
function linesStep() {
  const now = performance.now(), dt = Math.max(0.001, Math.min(0.25, (now - lineAt) / 1000)); // real time, however few pictures a second
  lineAt = now;
  let busy = false;
  for (const f of fixtures) {
    if (f.kind !== "airer") continue;
    const spin = running ? dyn.spins.get(`airer:${f.id}`) || 0 : 0, was = f.in || 0;
    const v = spin > 0.1 ? spin * 0.34 : spin < -0.1 ? spin * 0.34 : -0.2;
    f.in = Math.max(0, Math.min(1, was + v * dt));
    if (bench.moveLine(fxKey(f), f.in, f.wet, dt) || f.in !== was) busy = true;
    if (f.in !== was && (f.in === 0 || f.in === 1)) {
      keep();
      const damp = Math.max(0, ...(f.wet || []));
      if (f.in === 1) say(`The washing is in, under the roof, ${damp < 0.15 ? "and still dry" : "though some of it got wet first"}. The motor holds it there for as long as the sensor is wet.`, "good");
      else if (running) say("The sensor is dry and the motor is off, so the weight has drawn the washing out into the sun again.");
    }
  }
  return busy;
}
function live(dt) {
  if (!bench) return false;
  const pulling = linesStep(), stormy = weatherStep() || pulling;
  const waving = running && (fixtures.some((f) => f.kind === "fgen") || parts.some((p) => TIMED.includes(p.type)));
  if (running && fixtures.some((f) => f.kind === "fgen")) setClock(clock += dt);
  dyn.dt = Math.min(dt, 0.05); // capacitors and coils step on with the frames
  for (const p of parts) if (p.type === "lamp" && !dyn.temps.has(p.id)) dyn.temps.set(p.id, 0); // a new bulb starts cold
  const all = wired(), now = running ? simulate(all, burnt, pins, dyn) : null;
  const next = step(all, now, dyn, dt);
  if (waving && now && !now.short) listen(now);
  scopesLook(now, dt);
  const probing = probesLook(now);
  if (probing.length) bench.relight(parts, { leds, pins, trainer: trainerNow, psus: psusNow }, probing);
  if (waving && now && !now.short) {
    // the generator has moved on: the LEDs follow its wave
    ledsFrom(now);
    // only the LEDs that have visibly changed are redrawn, at most about seven times a second
    if ((redrawWait -= dt) <= 0) {
      const changed = [...new Set([...now.leds].filter(([id, l]) => ledsDrawn.get(id) !== Math.round(Math.min(1, l.current / 0.021) * 4)).map(([id, l]) => l.of || id))];
      if (changed.length) {
        redrawWait = 0.14;
        for (const [id, l] of now.leds) ledsDrawn.set(id, Math.round(Math.min(1, l.current / 0.021) * 4));
        bench.relight(parts, { leds, pins, trainer: trainerNow, psus: psusNow }, changed);
      }
    }
  }
  dyn = next.dyn;
  bench.spin(new Map(parts.filter((p) => p.type === "motor").map((p) => [p.id, dyn.spins.get(p.id) || 0])));
  const was = glowing;
  if (now) {
    reading.clear(); for (const [id, v] of now.meters) reading.set(id, v);
    dmmNow.clear(); for (const [id, v] of now.dmms) dmmNow.set(id, v);
  }
  if ((dmmClock += dt) > 0.33) { dmmClock = 0; dmmShow(); }
  metersLook();
  lampsLook();
  if (glowing !== was) bench.show(parts, { leds, pins, trainer: trainerNow, psus: psusNow });
  return stormy || next.moving || waving || (running && parts.some((p) => p.type === "scope" || p.type === "probe"));
}

/* what the meters say, in words */
function meterWords(res) {
  const out = [];
  for (const p of parts) {
    if (p.type === "dmm" && dmmNow.has(p.id)) {
      const mode = p.mode || "V", t = dmmText(mode, dmmNow.get(p.id));
      if (t.digits === "OL") out.push(mode === "ohm" ? "The multimeter shows OL: nothing joins its leads, or the resistance is too big for it." : "The multimeter shows OL: that is more than it can measure.");
      else out.push(`The multimeter reads ${t.digits} ${t.unit}.`);
      if (mode === "ohm" && powered(p)) out.push("(Measure ohms with the power off: the battery's current spoils the reading. Take a battery wire out.)");
      if (mode === "mA" && Math.abs(dmmNow.get(p.id)) < 0.001 && parts.some((q) => q.type !== "dmm" && q.type !== "wire")) out.push("(On mA it has to be IN the loop: the current must go through the meter.)");
      continue;
    }
    if (!(p.type in METERS) || !reading.has(p.id)) continue;
    const v = reading.get(p.id);
    const name = { voltmeter: "voltmeter", ammeter: "ammeter", galvanometer: "galvanometer" }[p.type];
    if (p.type === "galvanometer") out.push(Math.abs(v) < 0.01 ? "The galvanometer is at zero: no current through it." : `The galvanometer reads ${fmt(p.type, v)}${v < 0 ? ": the current goes through it the other way" : ""}${Math.abs(v) > METERS.galvanometer.full ? " (off its scale: the needle is hard against the stop, too much for so sensitive a meter)" : ""}.`);
    else if (v < -0.01) out.push(`The ${name} reads backwards: swap its leads, red + toward the battery's +.`);
    else out.push(`The ${name} reads ${fmt(p.type, v)}${v > METERS[p.type].full ? " (off its scale: the needle is hard against the stop)" : ""}.`);
  }
  return out.length ? ` ${out.join(" ")}` : "";
}
/* is a battery or a controller joined, through anything at all, to this part's leads? */
function powered(part) {
  const links = new Map();
  const link = (x, y) => { for (const [m, n] of [[x, y], [y, x]]) (links.get(m) || links.set(m, []).get(m)).push(n); };
  for (const q of parts) if (q !== part) { const [first, ...rest] = legsOf(q).map(nodeOf); rest.forEach((n) => link(first, n)); }
  const seen = new Set(), todo = [nodeOf(part.a), nodeOf(part.b)];
  while (todo.length) {
    const n = todo.pop();
    if (seen.has(n)) continue;
    seen.add(n);
    if (isPost(n) && kindOfHole(n) !== "tool") return true;
    todo.push(...(links.get(n) || []));
  }
  return false;
}
/* where the current through each meter's coil pushes its needle */
function metersLook() {
  bench?.aim(new Map(parts.filter((p) => p.type in METERS)
    .map((p) => [p.id, { at: needleAt(p.type, reading.get(p.id)), rest: needleAt(p.type, 0) }])));
}

function update({ quiet = false, only = null } = {}) {
  setSupplies(fixtures);
  setServos(servos);
  leds = new Map();
  let res = null;
  if (running) {
    res = simulate(wired(), burnt, pins);
    trainerNow = res.short ? new Map() : res.trainer;
    psusNow = res.psus;
    listen(res);
    // a servo turns to the angle its pulses ask for, and stays there
    for (const p of parts) {
      const sv = res.servos.get(p.id);
      if (sv && sv.angle != null && sv.volts >= SERVO.min) p.angle = sv.angle;
    }
    res.burntNow.forEach((id) => burnt.add(id));
    ledsFrom(res);
    probeSeen.clear();
    probesLook(res);
    if (!running) { scopeBuf.clear(); scopeWait = 0; scopesLook(null, 0); }
    for (const p of parts) if (p.type === "solenoid") leds.set(p.id, { pulled: working(res, "solenoid").some((l) => res.loads.get(p.id) === l) });
    for (const p of parts) if (p.type === "relay") leds.set(p.id, { on: res.relays.has(p.id) });
    reading.clear();
    for (const [id, v] of res.meters) reading.set(id, v);
    dmmNow.clear();
    for (const [id, v] of res.dmms) dmmNow.set(id, v);
    for (const c of CHALLENGES) if (!res.short && c.met(wired(), res, burnt, pins)) done.add(c.id);
    const pj = theProject();
    if (pj && !res.short && !done.has(`pj:${pj.id}`)) {
      const was = pj.uno && floats(pj.id);
      if (pj.works(wired(), burnt, pins, program)) { done.add(`pj:${pj.id}`); drawProjects(); }
      else if (pj.uno && floats(pj.id) !== was) drawProjects(); // the card says why not
    }
    // blinking: the light going out twice while the code is driving a pin
    const isLit = [...leds.values()].some((l) => l.brightness);
    if (wasLit && !isLit && Object.keys(pins).length && ++blinks >= 2) done.add("blink");
    wasLit = isLit;
    const note = explain(wired(), res, burnt, pins), sky = fixtures.filter((f) => f.kind === "shower");
    for (const f of fixtures) {
      const l = f.kind === "airer" && res.loads.get(`airer:${f.id}`);
      if (l && Math.abs(l.spin) > 0.1) note.text = note.text.replace(/^The motor spins!/, l.spin > 0 ? "The motor winds the washing in!" : "The line's motor turns the wrong way, and lets the cord out: swap the two wires on its terminals.");
    }
    if (sky.length) note.text = note.text.replace("Put the shower over it and open the tap, or just tap the plate to put water on it.", sky.some((f) => f.flow)
      ? "The rain is on: if none lands on the sensor, drag the shower's head over it." : "The shower's tap is shut: tap the brass tap on its stand to open it, or just tap the plate to put water on it.");
    const text = note.text + (res.short ? "" : meterWords(res)), figures = /[\d.]+/g, shown = $("message");
    if (only && shown.dataset.tone === note.tone && shown.textContent.replace(figures, "") === text.replace(figures, "")) shown.textContent = text; // only a figure has moved: no nudge
    else say(text, note.tone);
  } else {
    trainerNow = new Map();
    heard.piezo.clear();
    heard.relays = new Set();
    psusNow = new Map(fixtures.filter((f) => f.kind === "psu").map((f) => [f.id, { volts: f.volts ?? 5, amps: 0, cc: false }]));
    reading.clear();
    dmmNow.clear();
    for (const id of burnt) leds.set(id, { brightness: 0, burnt: true });
    gather();
    if (!quiet) say(toolText(tool, variant));
  }
  for (const c of CHALLENGES) {
    const li = document.querySelector(`[data-challenge="${c.id}"]`);
    li.classList.toggle("is-done", done.has(c.id));
  }
  buzz(!!res && working(res, "buzzer").length > 0);
  for (const p of parts) if (RENEW.includes(p.type)) leds.set(p.id, { burnt: burnt.has(p.id) });
  metersLook();
  lampsLook();
  if (only && !fixtures.some((f) => f.kind === "psu" || f.kind === "logic")) return bench.relight(parts, { leds, pins, trainer: trainerNow, psus: psusNow }, only(leds));
  bench?.show(parts, { leds, pins, trainer: trainerNow, psus: psusNow });
  dmmShow();
  sketch();
  guideFollow();
  keep();
}

/* a tray key is armed for tapping two holes; tapping it again puts it down */
const variantOf = (key) => (key.dataset.ohms ? { ohms: +key.dataset.ohms } : key.dataset.colour ? { colour: key.dataset.colour } : key.dataset.chip ? { chip: key.dataset.chip } : {});
function pick(name, value = {}) {
  // the soldering iron is for a perfboard: picking it up with none on the table swaps the board for one
  let swapped = "";
  if (name === "iron" && bench && !fixtures.some((f) => f.kind === "perf")) {
    swapBoard("perf");
    if (!fixtures.some((f) => f.kind === "perf")) return; // it could not be swapped: swapBoard has said why
    swapped = "Your board is now a perfboard, every part in the same holes. ";
  }
  if (name === "iron" && bench && !ironsOn().length) {
    power();
    setDown("station");
    layPlugs();
    bench.setFixtures(fixtures);
    fitStage();
    swapped += "A soldering station is on the table. Drag the extension's white plug into the wall outlet and the station's black plug into the extension, tap the red switch, and wait for the station's light to turn green. ";
  }
  // the iron in use leaves its stand while it is in the hand
  const hand = name === "iron" ? ironInHand() : null;
  if (ironsOn().some((f) => !!f.inHand !== (f === hand))) {
    for (const f of ironsOn()) f.inHand = f === hand;
    bench?.setFixtures(fixtures);
  }
  if (name !== "iron") bench?.handIron(null);
  tool = name;
  variant = value;
  first = null;
  bench?.mark(null);
  bench?.preview(null);
  allKeys().forEach((b) => b.setAttribute("aria-pressed",
    String(b.dataset.tool === name && Object.entries(variantOf(b)).every(([k, v]) => value[k] === v))));
  say(swapped + toolText(name, value));
}

const defaults = (type) => ({
  resistor: { ohms: 330 }, led: { colour: "red" }, switch: { on: false }, button: { on: false },
  knob: { ohms: TURNS[0] }, ldr: { dark: false }, servo: { angle: 90 }, solar: { light: 0 }, ntc: { temp: 1 }, ptc: { temp: 1 }, rain: { wet: 0 }, pot: { turn: 0.5 }, dmm: { mode: "V" }, chip: { chip: "and" },
}[type] || {});
const newPart = (type, a, b, extra = variant) => ({ id: `p${nextId}`, type, a, b, ...defaults(type), ...extra });

/* a hole that is really on a board (not off its end) */
const realHole = (h) => { const m = /^([a-j]|[tb][pn])(\d+)$/.exec(localOf(h || "")); return !!m && +m[2] >= 1 && +m[2] <= COLS; };
/* why a part cannot sit with its legs in a and b, or null if it can */
function refusal(type, a, b, except, extra = variant) {
  if (!a || !b || a === b) return "A part needs two different holes.";
  const legs = legHoles({ type, a, b, ...defaults(type), ...extra });
  if (straddles(type) && !/^e\d+$/.test(localOf(a))) return `A ${type === "chip" ? "chip" : "DPDT switch"} sits across the gap down the middle of the board: one row of legs in row e, the other in row f.`;
  if (RIGID.includes(type) && !legs.every(realHole)) return "It does not fit there: some of its legs would be off the board.";
  if (legs.some((h) => isCut(h))) return "That hole has been cut: the copper round it is drilled away, so nothing there would join anything. Use another hole, or tap the cut with the track cutter to mend it.";
  if (legs.some((h) => taken(h, except))) return takenWords(legs.find((h) => taken(h, except)));
  if (type !== "wire" && (isPost(a) || isPost(b))) return "Only wires go to the battery and the controller. Run a wire to the board first.";
  const hit = bench?.bump({ ...defaults(type), ...extra, type, a, b, id: except ?? "new" }, parts);
  return hit ? bumpWords(type, hit) : null;
}

/* two things cannot be in the same place: what is in the way, and what to do */
function plain(p) {
  const n = PART_NAMES[p.type];
  if (n) return (typeof n === "function" ? n(p) : n).replace(/^an? /, "");
  // the rest are called what their tray key is called
  const key = allKeys().find((k) => k.dataset.tool === p.type && (!p.chip || k.dataset.chip === p.chip));
  return (key?.getAttribute("aria-label") || "part").replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
}
function bumpWords(type, hit) {
  if (hit.fixture) return `It does not fit there: the ${IRON_NAMES[hit.fixture.kind] || "battery or controller beside the board"} is in the way. Move one of them.`;
  const other = hit.part.type === "wire" ? "the plug of a wire" : `the ${plain(hit.part)}`;
  return type === "wire" ? `The wire's plug does not fit there: ${other} is in the way. Use another hole in the same column: they are joined.`
    : `It does not fit there: ${other} is in the way. Put it a hole or two further off.`;
}
function takenWords(hole) {
  const kind = hole ? boardKind(hole) : "board";
  return kind === "perf" ? "There is already a leg in that hole. On a perfboard each hole is on its own: use another one, and join them with a wire."
    : kind === "strip" ? "There is already a leg in that hole. Any other hole along the same copper strip (the same column) is joined to it."
    : "There is already a leg in that hole. Use another one in the same column: they are joined.";
}

function place(type, a, b) {
  const no = refusal(type, a, b, undefined, variant);
  if (no) return say(no, "warn");
  parts.push(newPart(type, a, b));
  nextId++;
  update();
}

/* ── boards, batteries and controllers ───────────────────────── */
const room = (f) => {
  const F = FIXTURES[f.kind];
  return { x0: F.x + f.dx - F.w / 2, x1: F.x + f.dx + F.w / 2, z0: F.z + f.dz - F.d / 2, z1: F.z + f.dz + F.d / 2 };
};
/* would it sit on top of another one? */
const clash = (f) => fixtures.some((o) => fxKey(o) !== fxKey(f) && (() => {
  const a = room(f), b = room(o), gap = 0.4;
  return a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.z0 < b.z1 + gap && b.z0 < a.z1 + gap;
})());
/* can all these points be seen (and so tapped) from where the bench is looked at? */
const seen = (pts) => pts.every((p) => bench.clearView(p.x, p.y, p.z));
/* a plug set down where it can be seen and picked up: near its tool, on nothing, behind
   nothing. One the learner has put down somewhere stays there. */
function layPlug(f) {
  if (f.plugged || !LOOSE[f.kind] || (f.loose && !f.loose.auto)) return;
  const bare = ({ x, z }) => { const X = f.dx + x, Z = f.dz + z; return !fixtures.some((o) => { if (o === f) return false; const r = room(o); return X > r.x0 - 1.8 && X < r.x1 + 1.8 && Z > r.z0 - 1.8 && Z < r.z1 + 1.8; }); };
  const shown = ({ x, z }) => seen([[0, 0], [-1.2, 0], [1.2, 0], [0, 1.2], [0, -1.2]].map(([a, b]) => ({ x: f.dx + x + a, y: 1.3, z: f.dz + z + b })));
  const first = LOOSE[f.kind], F = FIXTURES[f.kind];
  if (f.loose && bare(f.loose) && shown(f.loose)) return;
  delete f.loose;
  if (bare(first) && shown(first)) return;
  const spots = [];
  for (let x = -26; x <= 26; x += 1) for (let z = -16; z <= 16; z += 1) if (Math.abs(x - F.x) > F.w / 2 + 2 || Math.abs(z - F.z) > F.d / 2 + 2) spots.push({ x, z });
  spots.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z));
  const at = spots.filter(bare).slice(0, 250).find(shown);
  if (at) f.loose = { ...at, auto: true };
}
/* what has to be in sight of an extension or a wall for it to be any use */
const FACES = { socket: [...OUTLETS_OF.socket.flatMap((o) => [o, { ...o, z: -2 }, { ...o, z: 2 }]), { x: 4.5, y: 2.9, z: 0 }, { x: 4.5, y: 2.9, z: -1 }], wall: OUTLETS_OF.wall.flatMap((o) => [o, { ...o, x: o.x - 1.2 }, { ...o, x: o.x + 1.2 }, { ...o, y: 2.4 }]) };
/* the free place nearest the middle of what is already on the table */
function freeSpot(kind) {
  const F = FIXTURES[kind], all = fixtures.map(room);
  const cx = all.length ? (Math.min(...all.map((r) => r.x0)) + Math.max(...all.map((r) => r.x1))) / 2 : 0;
  const cz = all.length ? (Math.min(...all.map((r) => r.z0)) + Math.max(...all.map((r) => r.z1))) / 2 : 0;
  const tries = [];
  for (let x = -90; x <= 90; x += 1) for (let z = -70; z <= 70; z += 1) tries.push([x, z]);
  // a tall stand goes behind things, where it hides nothing
  const tall = kind === "shower" || kind === "dryer" || kind === "wall" || kind === "airer" || kind === "fan", far = ([x, z]) => Math.hypot(x - cx, (z - cz) * 1.4) + (tall && z < cz + 4 ? 40 : 0);
  tries.sort((p, q) => far(p) - far(q));
  let spare = null, looks = 0; // the nearest place of all, if none is in plain sight
  for (const [x, z] of tries) {
    const f = { id: "?", kind, dx: x - F.x, dz: z - F.z };
    if (clash(f)) continue;
    if (!FACES[kind] || !bench || seen(FACES[kind].map((p) => ({ x: p.x + f.dx, y: p.y, z: p.z + f.dz })))) return f;
    spare ||= f;
    if (++looks > 500) break;
  }
  return spare;
}
/* put one in the nearest free place */
function setDown(kind, more = {}) {
  const free = freeSpot(kind);
  if (!free) return null;
  const f = { id: String(nextFx++), kind, dx: free.dx, dz: free.dz, ...more };
  fixtures.push(f);
  return f;
}
/* loose plugs, laid out in sight (the bench is drawn first, so that it can look) */
function layPlugs() {
  if (!bench) return;
  bench.setFixtures(fixtures);
  fitStage();
  bench.look();
  fixtures.forEach(layPlug);
  bench.setFixtures(fixtures);
  fitStage();
}
/* the mains on the table: an extension socket, and a wall outlet for its plug */
function power() {
  if (!sockets().length) { setDown("socket"); bench?.setFixtures(fixtures); bench?.look(); }
  if (walls().length * 2 < sockets().length) setDown("wall");
}
function addFixture(kind, dx, dz) {
  const f = { id: String(nextFx), kind, dx, dz };
  if (clash(f)) return say("There is something there already. Put it in an empty space on the table.", "warn");
  nextFx++;
  fixtures.push(f);
  bench.setFixtures(fixtures);
  if (kind === "shower" || kind === "dryer" || kind === "fan") hang(f);
  if (familyOf(kind) === "tool") {
    fitStage();
    bench.look();
    if (kind === "dryer" || kind === "fan" || kind === "socket") power(); // it works on the mains
    layPlugs(); // all of it in view, the plugs too
  }
  update({ quiet: true });
  say({ fan: "A standing fan is on the table. Drag the extension's white plug into the wall outlet and the fan's black plug into the extension, and tap the red switch. Then tap the fan's head for low, medium and high, and drag it to point it.",
    airer: "A clothes line is on the table. It has a motor of its own: wire the red terminal and the black one into a circuit. When the motor runs it winds the washing in under the roof; when it stops, the weight draws it out again.",
    shower: "A shower is on the table. Tap its tap for a drizzle, again for a steady shower, again for a downpour, and once more to turn it off. Drag its head to aim the rain. Only the rain sensor is made to get wet.",
    dryer: "A hair dryer is on the table. Drag the extension's white plug into the wall outlet and the dryer's black plug into the extension, and tap the red switch. Then tap the dryer for cool air, and again for hot.", board: "Another breadboard is on the table. Its holes work just like the first one's.",
    strip: "A stripboard is on the table: each column is one long copper strip. Use the track cutter to break a strip.", perf: "A perfboard is on the table: every hole is on its own. Solder the legs with the soldering iron and bridge the pads.",
    pcb: "A printed circuit board is on the table: its + rails are VCC, its − rails GND.", snap: "A peg board is on the table.", spring: "A spring-terminal board is on the table.",
    logic: "A logic trainer is on the table: 5 V on its rails, four switches and four lamps.", fgen: "A function generator is on the table, making a 1 Hz sine wave. Wire its + and − posts to a board, with a resistor and an LED. Tap it to change the wave.", psu: "A bench power supply is on the table, set to 5 V. Tap it to turn the knob; wire its red + and black − posts to a board.", cells: "A holder of four AA cells (6 V) is on the table. Tap it to take cells out.", battery: "Another battery is on the table. Wire its + and − to a board to use it.", uno: "Another controller is on the table. Your code runs on it too.",
    esp: "A 3.3 V controller is on the table. Your code runs on it too: its pins switch to 3.3 V.", aa3: "A 4.5 V pack of AA cells is on the table. Wire its + and − to a board to use it.", coin: "A 3 V coin cell is on the table. Wire its + and − to a board to use it.",
    socket: "An extension socket is on the table, with two outlets for tools. It has no power of its own: drag its white plug into the wall outlet, then tap its red switch.",
    wall: "A piece of wall with two outlets is on the table: 230 volts from the mains, always live. Drag a plug into it. It is for tools, never for the circuit.",
    station: "A soldering station is on the table: about 48 watts from the mains. A 9 V battery holds about half a watt-hour, so it would run this iron for under a minute; that is why it plugs into the wall. Drag its plug into an outlet.",
    cordless: "A cordless iron is on the table, in its dock, with its own battery. Tap the button on its handle to switch it on. When the battery runs flat, plug the dock into a socket to charge it.",
    feeder: "An auto-feed iron is on the table: it carries its own reel of solder, and a trigger feeds the wire down to the tip, so one hand holds the iron and the other is free. It works on the mains: drag its plug into an outlet." }[kind]);
}
/* the shower's head or the dryer hung over what it is for: a rain plate (or, for the
   dryer, a thermistor), else the middle of the board; a little aside if something is in the way */
function hang(f) {
  const line = f.kind === "fan" && fixtures.find((x) => x.kind === "airer");
  if (line) { Object.assign(f, { hx: snapHalf(line.dx + LINE.k * (LINE.wash[1] - LINE.slide * (line.in || 0)) - f.dx), hz: snapHalf(line.dz - f.dz) }); return bench.setFixtures(fixtures); } // at the washing
  const plate = parts.find((p) => p.type === "rain"), wants = f.kind === "dryer" ? parts.find((p) => p.type === "ntc" || p.type === "ptc") || plate : plate;
  const board = fixtures.find((x) => familyOf(x.kind) === "board");
  const at = wants && bench.whereIs(wants), mid = wants ? { x: at[0], z: at[2] } : board ? { x: board.dx, z: board.dz } : { x: f.dx, z: f.dz - 8 };
  for (const [ox, oz] of [[0, 0], [0, 2], [2, 0], [-2, 0], [0, -2], [3, 3], [-3, 3], [5, 0], [-5, 0], [8, 2], [-8, 2]]) {
    Object.assign(f, reach(f, mid.x + ox - f.dx, mid.z + oz - f.dz));
    bench.setFixtures(fixtures);
    if (!bench.fixtureBump(fxKey(f), parts)) return;
  }
}
/* its arm only goes so far */
function reach(f, hx, hz) {
  const far = Math.hypot(hx, hz), k = far > AIR.reach ? AIR.reach / far : 1;
  const x = snapHalf(hx * k), z = snapHalf(hz * k);
  if (f.kind === "fan") return { hx: x, hz: z };
  // its arm lifts the head over whatever is under it
  const top = bench.topAt(f.dx + x, f.dz + z, f.kind === "shower" ? 2.4 : 1, fxKey(f)), low = f.kind === "shower" ? SHOWER_Y : AIR.y;
  return { hx: x, hz: z, hy: snapHalf(Math.max(low, top + (f.kind === "shower" ? 5 : 1.8)) * 2) / 2 };
}

/* ── what the weather does ───────────────────────────────────────
   Each drop that lands on a rain plate wets it a little more; it dries by itself,
   faster in moving air, fastest in hot air. The dryer warms (or cools) a thermistor in
   its wind. `follow` then works the circuit out again, without drawing everything afresh. */
const DROP = 0.0055; // how much wetter one drop makes a plate (0 dry, 2 soaked)
let envAt = performance.now(), wakeEnv = 0;
const envSaid = new Map();
const stir = () => { wakeEnv = performance.now() + 500; };
/* the push of the wind at a place: which way along the table, and how hard (about 0 to 1.2) */
function windAt(x, y, z) {
  let wx = 0, wz = 0;
  for (const f of fixtures) {
    if (!f.live || !f.air) continue;
    const h = headOf(f);
    if (f.kind === "fan") {
      const far = Math.hypot(h.x, h.z) || 1, ux = h.x / far, uz = h.z / far, along = (x - f.dx) * ux + (z - f.dz) * uz, off = Math.hypot((x - f.dx) * uz - (z - f.dz) * ux, (y - FAN.y) * 0.5);
      if (along < 1 || along > FAN.reach) continue;
      const s = (f.air / 3) * 1.25 * (1 - along / FAN.reach) ** 0.6 * Math.max(0, Math.min(1, 1.5 - off / (4.5 + along * 0.22)));
      wx += ux * s; wz += uz * s;
    } else if (f.kind === "dryer") {
      const s = Math.max(0, 1.1 - Math.hypot(f.dx + h.x - x, f.dz + h.z - z, (headY(f) - y) * 0.6) / 9), flat = Math.hypot(AIR.u.x, AIR.u.z);
      wx -= (AIR.u.x / flat) * s; wz -= (AIR.u.z / flat) * s;
    }
  }
  return { x: wx, z: wz };
}
/* how squarely the dryer's wind is on this part: 0 to 1, and whether it is hot */
function windOn(p) {
  const [x, y, z] = bench.whereIs(p), w = windAt(x, y + 1, z);
  let best = { air: Math.min(0.7, Math.hypot(w.x, w.z) * 0.6), hot: false }; // a fan dries too, but more slowly
  for (const f of fixtures) {
    if (f.kind !== "dryer" || !f.live || !f.air) continue;
    const h = headOf(f), air = Math.max(0, Math.min(1, 1.35 - Math.hypot(f.dx + h.x - x, f.dz + h.z - z, Math.max(0, Math.abs(headY(f) - y) - 3)) / 4.5));
    if (air > best.air) best = { air, hot: f.air === 2 };
  }
  return best;
}
function weatherStep() {
  const now = performance.now(), dt = Math.min(0.4, (now - envAt) / 1000); // a slow computer draws fewer pictures, but its rain falls no slower
  envAt = now;
  if (dt <= 0) return false;
  const hits = new Map(), goes = Math.ceil(dt / 0.05);
  let moving = false;
  for (let k = 0; k < goes; k++) {
    const w = bench.weather(dt / goes, parts, windAt);
    w.hits.forEach((v, id) => hits.set(id, (hits.get(id) || 0) + v));
    moving = w.moving;
  }
  const changed = [];
  for (const p of parts) {
    if (p.type === "rain") {
      const was = p.wet ?? 0, { air, hot } = windOn(p);
      if (!was && !hits.get(p.id)) continue;
      const wet = Math.max(0, Math.min(2, was + (hits.get(p.id) || 0) * DROP - dt * (0.004 + air * (hot ? 0.4 : 0.13))));
      p.wet = wet < 0.02 && !hits.get(p.id) ? 0 : wet;
      if (Math.abs(p.wet - was) > 1e-5) bench.wetPlate(p.id, p.wet);
      if (Math.round(p.wet * 10) !== Math.round(was * 10)) changed.push(p.id);
      const word = rainWord(p.wet);
      if (envSaid.get(p.id) !== word) { keep(); if (envSaid.has(p.id) && !running) say(`The rain sensor is ${word} now.`); envSaid.set(p.id, word); }
    } else if (p.type === "ntc" || p.type === "ptc") {
      const { air, hot } = windOn(p), was = tempOfPart(p);
      if (!air && p.c == null) continue;
      const to = air && hot ? 25 + 55 * air : 25, c = was + (to - was) * (1 - Math.exp(-dt / (air ? 2.2 : 7)));
      if (!air && Math.abs(c - 25) < 0.6) { delete p.c; p.temp = 1; } else p.c = c;
      if (Math.round(was / 2) !== Math.round(tempOfPart(p) / 2) || p.c == null) changed.push(p.id);
    }
  }
  // the washing: rain that lands on it soaks in, and it dries slowly, or quickly in the wind
  for (const f of fixtures) {
    if (f.kind !== "airer") continue;
    f.wet ||= [0, 0, 0];
    const K = LINE.k, places = LINE.wash.map((x) => [f.dx + K * (x - LINE.slide * (f.in || 0)), K * (LINE.y - 2.5), f.dz]), winds = places.map((q) => windAt(...q));
    bench.blow(fxKey(f), winds.map((w, k) => ({ x: w.x * (1 - 0.5 * f.wet[k]), z: w.z * (1 - 0.5 * f.wet[k]) }))); // wet cloth is heavy
    LINE.wash.forEach((_, k) => {
      const got = hits.get(`cloth:${k}:${fxKey(f)}`) || 0;
      if (!got && !f.wet[k]) return;
      const was = f.wet[k], wind = Math.hypot(winds[k].x, winds[k].z);
      f.wet[k] = Math.max(0, Math.min(1, was + got * 0.007 - dt * (0.006 + wind * 0.14)));
      if (was < 0.15 && f.wet[k] >= 0.15) say(`The ${["shirt", "towel", "dress"][k]} on the line is getting wet!`, "warn");
    });
  }
  if (changed.length) follow(changed);
  whoosh();
  return moving || now < wakeEnv || fixtures.some((f) => f.flow || (f.live && f.air)) || parts.some((p) => p.c != null);
}
function follow(ids) {
  const before = new Map([...leds].map(([id, l]) => [id, `${Math.round((l.brightness || 0) * 10)}${!!l.burnt}`]));
  update({ quiet: true, only: (now) => [...new Set([...ids.filter((id) => parts.find((p) => p.id === id)?.type !== "rain"), ...parts.filter((p) => now.has(p.id) && before.get(p.id) !== `${Math.round((now.get(p.id).brightness || 0) * 10)}${!!now.get(p.id).burnt}`).map((p) => p.id)])] });
}
/* the sound of them: a hiss of noise, deep for the dryer, bright for the rain */
let hiss = null;
function whoosh() {
  const rain = Math.max(0, ...fixtures.map((f) => f.flow || 0)), wind = Math.max(0, ...fixtures.map((f) => (f.live ? Math.min(2, f.air || 0) : 0)));
  if (!audio || (!hiss && !rain && !wind)) return;
  if (!hiss) {
    const len = audio.sampleRate * 2, buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    hiss = [["highpass", 2600], ["lowpass", 700]].map(([type, hz]) => {
      const src = audio.createBufferSource(), shape = audio.createBiquadFilter(), soft = audio.createGain();
      src.buffer = buf; src.loop = true; shape.type = type; shape.frequency.value = hz; soft.gain.value = 0;
      src.connect(shape).connect(soft).connect(audio.destination);
      src.start();
      return soft.gain;
    });
  }
  hiss[0].setTargetAtTime([0, 0.006, 0.016, 0.034][rain], audio.currentTime, 0.15);
  hiss[1].setTargetAtTime([0, 0.05, 0.06][wind], audio.currentTime, 0.25);
}

/* A tap on a board in the tray swaps the board on the table for that kind. The holes
   are the same on every kind, so every part stays where it is; only what joins them changes. */
const BOARD_NAMES = { board: "breadboard", strip: "stripboard", perf: "perfboard", pcb: "printed circuit board", snap: "peg board", spring: "spring-terminal board", logic: "logic trainer" };
const STACKED = new Set(["snap", "spring"]);
function swapBoard(kind) {
  pick(null);
  const boards = fixtures.filter((f) => familyOf(f.kind) === "board");
  if (!boards.length) {
    const f = bench && freeSpot(kind);
    if (!f) return say("There is no room left on the table.", "warn");
    return addFixture(kind, f.dx, f.dz);
  }
  const f = boards.find((b) => b.kind !== kind) || boards[0];
  if (f.kind === kind) return say(`That is a ${BOARD_NAMES[kind]} already. ${TOOLS[kind]}`);
  const was = f.kind, keep = { ...f };
  f.kind = kind;
  if (clash(f)) { Object.assign(f, keep); return say(`The ${BOARD_NAMES[kind]} is bigger and would sit on top of something else. Move things apart, or drag it onto an empty space.`, "warn"); }
  if (kind !== "strip") delete f.cuts;
  if (kind !== "perf") { delete f.joints; delete f.bridges; }
  if (kind !== "logic") delete f.inputs;
  // a leg left in a stacked board's peg with another leg is fine there, but not on other boards
  if (STACKED.has(was) && !STACKED.has(kind)) {
    const seen = new Set(), clashes = parts.some((p) => legsOf(p).some((h) => fxOf(h) === f.id && !isPost(h) && (seen.has(h) || !seen.add(h))));
    if (clashes) { Object.assign(f, keep); return say("Some holes have two legs in them: that is fine on a peg or spring board, but not on this one. Move them apart first.", "warn"); }
  }
  bench.setFixtures(fixtures);
  update({ quiet: true });
  say(`The ${BOARD_NAMES[was]} is swapped for a ${BOARD_NAMES[kind]}, and every part is in the same holes. ${{
    board: "Now a–e of each column are joined, so are f–j, and the long rails.",
    strip: "Now every hole down a column is joined by its copper strip, right across the middle: cut strips with the track cutter where they must not join.",
    perf: "Now no two holes are joined: solder each leg with the soldering iron, and bridge the pads that must meet.",
    pcb: "Now the + rails are all one (VCC) and the − rails all one (GND); every other pad is on its own.",
    snap: "Now every peg is its own join, and leads clipped on the same peg are joined.",
    spring: "Now every spring is its own join, and leads pushed into the same spring are joined.",
    logic: "It has its own 5 V on the rails, four input switches and four lamps.",
  }[kind]}`);
}


/* ── soldering irons: power, heat, a battery ─────────────────────
   An iron works only hot. A mains iron (the station, the auto-feed one) heats while it
   is plugged into a socket that is switched on; the cordless one while it is switched
   on and its battery has charge, which runs down as it works and fills up again in its
   dock, the dock plugged into a switched-on socket. Heat climbs toward the iron's own
   temperature and falls back to the room's, each the way a real one does (a curve that
   slows as it gets near). */
const IRON_KINDS = ["station", "cordless", "feeder"];
const IRON_NAMES = { airer: "clothes line", station: "soldering station", cordless: "cordless iron", feeder: "auto-feed iron", socket: "extension socket", wall: "wall outlet", shower: "shower", dryer: "hair dryer", fan: "fan" };
const HEATS = { station: { set: 350, tau: 3 }, feeder: { set: 330, tau: 4 }, cordless: { set: 320, tau: 1.6 } };
const ROOM = 25, MELTS = 190, GOOD = 250, READY = 300;
const heat = new Map(); // a fixture's key → { T, at, on }: its heat when last it changed
const ironsOn = () => fixtures.filter((f) => IRON_KINDS.includes(f.kind));
const sockets = () => fixtures.filter((f) => f.kind === "socket");
const walls = () => fixtures.filter((f) => f.kind === "wall");
/* what a plug is in: `at` is the fixture's id and which of its outlets, "3|0" */
const holderOf = (f) => (f.plugged && f.at && fixtures.find((s) => s.id === f.at.split("|")[0] && OUTLETS_OF[s.kind])) || null;
/* the outlets this plug could go in: any free one, but an extension goes only in the wall */
function freeOutlets(f) {
  const taken = new Set(fixtures.filter((x) => x !== f && x.plugged && x.at).map((x) => x.at));
  return (f.kind === "socket" ? walls() : [...sockets(), ...walls()]).flatMap((s) => OUTLETS_OF[s.kind].map((_, i) => `${s.id}|${i}`)).filter((at) => !taken.has(at));
}
/* power comes from the wall: straight, or through an extension that is plugged in and switched on */
const socketLive = (f) => { const s = holderOf(f); return !!s && (s.kind === "wall" || (!!s.on && holderOf(s)?.kind === "wall")); };
/* why a plug in an outlet has no power, in a few words */
const noPower = (f) => { const s = holderOf(f); return s && !holderOf(s) ? "the extension's own plug is not in the wall. Drag its white plug into the wall outlet" : "the extension is switched off. Tap its red switch"; };
/* plugs whose outlet has gone are out; a bench saved before plugs had a place gets its wall and its places */
function settlePlugs() {
  for (const s of sockets()) if (s.plugged === undefined && s.on !== undefined) { if (walls().length * 2 < sockets().length) setDown("wall"); s.plugged = true; }
  if (sockets().length) power();
  for (const f of fixtures) {
    if (!PLUGS.includes(f.kind) || !f.plugged) continue;
    if (!f.at) f.at = freeOutlets(f)[0];
    if (!holderOf(f)) { f.plugged = false; delete f.at; }
  }
}
const ironPowered = (f) => (f.kind === "cordless" ? !!f.on && (f.charge ?? 100) > 0 : !!f.plugged && socketLive(f));
function tempOf(f, now = performance.now()) {
  const h = heat.get(fxKey(f)) || { T: ROOM, at: now, on: false }, spec = HEATS[f.kind];
  const target = h.on ? spec.set : ROOM, tau = h.on ? spec.tau : 15;
  return target + (h.T - target) * Math.exp(-(now - h.at) / 1000 / tau);
}
/* the iron in the hand: the hottest on the table (the first, when all are cold) */
const ironInHand = () => ironsOn().reduce((best, f) => (!best || tempOf(f) > tempOf(best) ? f : best), null);
let heatTick = performance.now();
function heatStep() {
  const now = performance.now(), dt = (now - heatTick) / 1000;
  heatTick = now;
  let redraw = false;
  for (const f of ironsOn()) {
    const key = fxKey(f), T = tempOf(f, now), on = ironPowered(f), h = heat.get(key);
    if (!h || h.on !== on) heat.set(key, { T, at: now, on });
    const look = [f.state, f.charging, Math.ceil((f.charge ?? 100) / 25)].join();
    if (f.kind === "cordless") {
      f.charge ??= 100;
      if (f.on) {
        f.charge = Math.max(0, f.charge - dt * 0.8); // a minute and a bit of work on a full battery (a real one: about half an hour)
        if (f.charge === 0) { f.on = false; say("The cordless iron's battery is flat, and it has gone cold. Put it back in its dock and plug the dock into a socket that is on, to charge it.", "warn"); }
      }
      f.charging = !f.on && !!f.plugged && socketLive(f) && f.charge < 100;
      if (f.charging) f.charge = Math.min(100, f.charge + dt * 6);
    }
    f.state = on ? (tempOf(f, now) >= READY ? "ready" : "heating") : "off";
    if ([f.state, f.charging, Math.ceil((f.charge ?? 100) / 25)].join() !== look) redraw = true;
  }
  for (const f of fixtures) {
    if (f.kind !== "dryer" && f.kind !== "fan" && f.kind !== "socket") continue;
    const live = socketLive(f);
    if (!!f.live !== live) { f.live = live; redraw = true; }
  }
  if (redraw && bench) { bench.setFixtures(fixtures); keep(); }
}
setInterval(heatStep, 250);
/* why the iron in the hand will not solder yet, or null when it will */
function ironNotReady() {
  const f = ironInHand();
  if (!f) return "There is no soldering iron on the table. Pick one from Soldering, in the parts.";
  const T = Math.round(tempOf(f));
  if (T >= GOOD) return null;
  const name = IRON_NAMES[f.kind], cold = T < 40 ? "It is cold" : `It is only ${T} °C`;
  if (f.kind === "cordless") {
    if ((f.charge ?? 100) <= 0) return `${cold}: the cordless iron's battery is flat. Plug its dock into a socket that is switched on, and let it charge.`;
    if (!f.on) return `${cold}: the cordless iron is switched off. Tap the black button on its handle to switch it on; it heats on its own battery.`;
  } else {
    if (!sockets().length && !walls().length) return `${cold}: the ${name} works on mains electricity, so it needs a socket. Put one on the table (Soldering, in the parts).`;
    if (!f.plugged) return `${cold}: the ${name} is not plugged in. Drag its plug into an outlet.`;
    if (!socketLive(f)) return `${cold}: the ${name} is plugged in, but ${noPower(f)}.`;
  }
  return `The ${name} is heating: ${T} °C. Solder melts at about ${MELTS} °C, and a good joint needs the iron at about ${READY} °C: wait for its light to turn green.`;
}
/* a plug put in an outlet (`at`), or pulled out and left lying at `loose` (from its tool) */
function plugInto(f, at, loose = null) {
  const was = f.plugged ? f.at : null;
  f.plugged = !!at;
  if (at) { f.at = at; delete f.loose; } else {
    delete f.at;
    // not on top of anything: then it goes back to where it lay at first
    const x = loose && f.dx + loose.x, z = loose && f.dz + loose.z;
    if (loose && Math.hypot(loose.x, loose.z) < 34 && !fixtures.some((o) => { const r = room(o); return x > r.x0 - 1.6 && x < r.x1 + 1.6 && z > r.z0 - 1.2 && z < r.z1 + 1.2; })) f.loose = { x: snapHalf(loose.x), z: snapHalf(loose.z) };
    else { delete f.loose; layPlug(f); }
  }
  heatStep();
  bench.setFixtures(fixtures);
  keep();
  const what = f.kind === "cordless" ? "The dock" : f.kind === "socket" ? "The extension" : `The ${IRON_NAMES[f.kind]}`;
  if (!at) return say(was ? `${what} is unplugged.` : "The plug is not in an outlet yet. Drag it onto one of the green rings.", was ? "info" : "warn");
  if (f.kind === "socket") return say(f.on ? "The extension is plugged into the wall and switched on: its light is lit, and its outlets have power." : "The extension is plugged into the wall. Tap its red switch to turn it on.");
  if (!socketLive(f)) return say(`${what} is plugged in, but ${noPower(f)}.`);
  say(`${what} is plugged in and has power${f.kind === "cordless" ? ": the iron charges in it while it is switched off." : f.kind === "dryer" ? ". Tap the dryer to blow cool air, and again for hot." : f.kind === "fan" ? ". Tap its head for low, again for medium, and again for high." : ": it is heating. Wait for its light to turn green."}`);
}
/* a tap on a socket or an iron on the table */
function workTool(f, act) {
  if (f.kind === "airer") return say("The clothes line's motor winds the washing in under the roof while current goes in at its red terminal and out at its black one. With no current, the weight on the far end pulls the washing out again. Wire it like a motor.");
  if (f.kind === "wall") return say("The wall outlet is the house's own supply: 230 volts, always live. Drag a plug into it. Mains electricity can kill, so it only ever goes to tools, never to the circuit on the board.");
  if (f.kind === "socket" && act !== "plug") {
    f.on = !f.on;
    const n = fixtures.filter((x) => holderOf(x) === f).length;
    if (f.on && !socketLive(f)) say("The switch is pressed, but its light stays off: no power reaches the extension. Drag its white plug into the wall outlet.", "warn");
    else say(f.on ? `The extension is on, and its light shows it: 230 volts from the wall${n ? `, and ${n === 1 ? "what is plugged in has" : "both plugs have"} power` : ". Drag a plug into it"}. Mains electricity can kill, so it only ever goes to tools like these, never to the circuit on the board.` : "The extension is off: nothing plugged into it has power.");
  } else if (f.kind === "shower") {
    f.flow = ((f.flow || 0) + 1) % FLOWS.length;
    stir();
    say(f.flow ? `The tap is open: ${FLOWS[f.flow].name}. Drag the shower head to move the rain; tap the tap again to ${f.flow === FLOWS.length - 1 ? "turn it off" : "open it further"}.` : "The tap is off. Water left on things dries slowly by itself, or quickly under the hair dryer.");
  } else if (f.kind === "fan" && act === "head") {
    if (!f.plugged || !socketLive(f)) return say(!f.plugged ? "The fan is not plugged in. Drag its black plug into an outlet." : `The fan is plugged in, but ${noPower(f)}.`, "warn");
    f.air = ((f.air || 0) + 1) % 4;
    stir();
    say(["The fan is off.", "The fan is on low: a gentle breeze.", "The fan is on medium.", "The fan is on high: a strong wind. It blows rain sideways, too."][f.air] + (f.air ? " Drag its head to point it." : ""));
  } else if (f.kind === "dryer" && act === "head") {
    if (!f.plugged || !socketLive(f)) return say(!f.plugged ? "The hair dryer is not plugged in. Drag its black plug into an outlet." : `The hair dryer is plugged in, but ${noPower(f)}.`, "warn");
    f.air = ((f.air || 0) + 1) % 3;
    stir();
    say(["The hair dryer is off.", "The hair dryer blows cool air: moving air carries the water away, so things dry faster. Drag it to point it somewhere else; tap it again for heat.", "The hair dryer blows hot air, about 80 °C: heat and wind together dry a wet plate in seconds. Point it at a thermistor and that warms up too. Tap it again to switch it off."][f.air]);
  } else if (f.kind === "cordless" && act === "switch") {
    if (!f.on && (f.charge ?? 100) <= 0) return say("The battery is flat: it will not switch on. Charge it in its dock first.", "warn");
    f.on = !f.on;
    say(f.on ? `The cordless iron is on, heating on its own battery (${Math.round(f.charge ?? 100)}% full; the lamps on the dock show how full). It is small, so it is hot within a few seconds, but the battery runs down while it works.` : "The cordless iron is off, and cooling.");
  } else {
    // a tap on a plug (or the tool's own body) does what dragging it would: into the first free outlet, or out
    const at = f.plugged ? null : freeOutlets(f)[0];
    if (!f.plugged && !at) return say(f.kind === "socket" ? "There is no free wall outlet. Put another on the table: it is in Soldering, in the parts." : "There is no free outlet. Put another socket on the table (Soldering, in the parts), or pull a plug out.", "warn");
    return plugInto(f, at);
  }
  heatStep();
  bench.setFixtures(fixtures);
  keep();
}

/* the soldering iron on a perfboard hole: solder it, or take the solder off */
const perfOf = (hole) => !isPost(hole) && fixtures.find((x) => x.id === fxOf(hole) && x.kind === "perf");
function solderAt(hole) {
  const f = perfOf(hole);
  if (!f) return say("The soldering iron is for the perfboard's holes. Swap your board for a perfboard first (the boards are in the parts).", "warn");
  const at = localOf(hole), joints = new Set(f.joints || []);
  if (joints.has(at)) {
    joints.delete(at);
    f.bridges = (f.bridges || []).filter((b) => !b.split("|").includes(at)); // the bridges were solder too
  } else joints.add(at);
  const on = joints.has(at);
  f.joints = [...joints];
  bench.setFixtures(fixtures);
  update({ quiet: true });
  const leg = taken(hole);
  if (!running) say(on ? (leg ? `Hole ${at} is soldered: the leg in it is joined to its copper pad. Drag the iron to a hole beside it to bridge the two pads.` : `Pad ${at} has solder on it, but no leg. Bridge it to a pad beside it, or put a leg in it.`) : `The solder is off hole ${at}${leg ? ": its leg is loose and touches nothing" : ""}.`);
}
function bridgeAt(from, to) {
  const f = perfOf(from);
  if (!f || !to || perfOf(to) !== f) return say("A solder bridge joins two holes side by side on the perfboard.", "warn");
  if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([c, r]) => shift(from, c, r) === to)) return say("A solder bridge only reaches the hole right next to it. For a longer join, bridge hole by hole, or use a wire.", "warn");
  const a = localOf(from), b = localOf(to), key = [a, b].sort().join("|");
  const joints = new Set(f.joints || []), bridges = new Set(f.bridges || []);
  const off = bridges.has(key);
  if (off) bridges.delete(key);
  else { bridges.add(key); joints.add(a); joints.add(b); } // a bridge is solder on both pads
  f.joints = [...joints];
  f.bridges = [...bridges];
  bench.setFixtures(fixtures);
  update({ quiet: true });
  if (!running) say(off ? `The bridge between ${a} and ${b} is gone: the two pads are apart again.` : `A solder bridge joins pads ${a} and ${b}: whatever is soldered in one is joined to the other.`);
}

/* the track cutter on a stripboard hole: cut the copper there, or mend a cut */
function cutAt(hole) {
  const f = fixtures.find((x) => x.id === fxOf(hole) && familyOf(x.kind) === "board");
  if (isPost(hole) || !f) return say("The track cutter works on a stripboard's holes.", "warn");
  if (f.kind !== "strip") return say(`This is a ${BOARD_NAMES[f.kind]}: it has no copper strips to cut. Swap it for a stripboard first.`, "warn");
  let at = localOf(hole);
  // a leg in the hole: a chip's leg is cut under the chip, in the middle; anything else is in the way
  if (taken(hole)) {
    const m = /^[ef](\d+)$/.exec(at);
    if (!m) return say("There is a leg in that hole. Cut a hole with nothing in it, or the middle under a chip.", "warn");
    at = `m${m[1]}`;
  }
  const cuts = new Set(f.cuts || []);
  const mend = cuts.has(at);
  if (mend) cuts.delete(at); else cuts.add(at);
  f.cuts = [...cuts];
  bench.setFixtures(fixtures);
  update({ quiet: true });
  const where = at.startsWith("m") ? `the middle of column ${at.slice(1)}, under the chip` : `hole ${at}`;
  say(mend ? `The strip at ${where} is mended: it is joined right through again.` : `The strip is cut at ${where}: the holes on either side are no longer joined.`);
}

/* off the table, and every part plugged into it with it */
function dropFixture(key) {
  const f = fixtures.find((x) => fxKey(x) === key);
  if (!f) return;
  const on = (h) => fxOf(h) === f.id && kindOfHole(h) === familyOf(f.kind);
  for (const p of parts) if (legsOf(p).some(on)) burnt.delete(p.id);
  parts = parts.filter((p) => !legsOf(p).some(on));
  for (const p of parts) if (p.far?.on === key) p.far = { ...p.far, x: p.far.x + f.dx, z: p.far.z + f.dz, y: 0, n: [0, 1, 0], on: null };
  fixtures = fixtures.filter((x) => x !== f);
  bench.setFixtures(fixtures);
  update({ quiet: true });
  for (const x of fixtures) if (x.plugged && !holderOf(x)) { x.plugged = false; delete x.at; } // its plugs are out
  heatStep();
  bench.setFixtures(fixtures);
  if (familyOf(f.kind) === "tool") { heat.delete(key); return say(`The ${IRON_NAMES[f.kind]} is off the table.`); }
  say({ board: "The board is off the table, with everything that was on it.", uno: "The controller is off the table." }[familyOf(f.kind)] || "The battery is off the table.");
}
/* ── leads ──────────────────────────────────────────────────────
   Clipped on, a part leaves the board and stands where it is put, joined to the same holes. */
const bodyName = (p) => plain(p);
function clipOn(p) {
  if (p.type === "wire") return say("That is a wire already. Leads clip onto the legs of a part.", "warn");
  if (!LEADABLE.includes(p.type)) return say(`The leads have two clips, and the ${bodyName(p)} needs to sit in the board.`, "warn");
  if (p.far) {
    const { far, ...back } = p, span = SPAN[p.type], home = !refusal(p.type, p.a, p.b, p.id, { ...back, far: undefined }) && Math.abs((offset(p.a, p.b) || [99])[0]) <= span + 1 ? [p.a, p.b] : landing(p.type, p.a, back);
    if (!home || refusal(p.type, ...home, p.id, { ...back, far: undefined })) return say(`There is no room for the ${bodyName(p)} at its holes. Move its plugs to a clear place first.`, "warn");
    delete p.far;
    [p.a, p.b] = home;
    update();
    return say(`The ${bodyName(p)} is back in the board.`);
  }
  // the nearest clear patch of table in front of its board
  const board = fixtures.find((f) => familyOf(f.kind) === "board" && f.id === fxOf(p.a)), [x0] = bench.whereIs(p), front = board ? room(board).z0 : -9;
  for (let k = 0; k < 60; k++) {
    const far = { x: Math.round(x0 + (k % 2 ? 1 : -1) * Math.ceil((k % 12) / 2) * 3), y: 0, z: Math.round(front - 4 - Math.floor(k / 12) * 4), n: [0, 1, 0], on: null, span: SPAN[p.type] };
    const inWay = fixtures.some((o) => { const r = room(o); return far.x > r.x0 - 2.5 && far.x < r.x1 + 2.5 && far.z > r.z0 - 2 && far.z < r.z1 + 2; });
    if (inWay || bench.bump({ ...p, far }, parts)) continue;
    p.far = far;
    update();
    fitStage();
    return say(`The ${bodyName(p)} is on leads now, joined to the same two holes. Drag it where you want it: on the table, or on top of something.`, "good");
  }
  say("There is no clear space in front of the board to stand it.", "warn");
}
const snapHalf = (v) => Math.round(v * 2) / 2;

function remove(id) {
  parts = parts.filter((p) => p.id !== id);
  burnt.delete(id);
  update();
}

/* ── the finger on the bench ─────────────────────────────────── */
let down = null;

/* where a held part would land if let go over `hole`: centred under the finger */
function landing(type, hole, extra = variant) {
  if (!hole) return null;
  if (straddles(type)) {
    // across the middle gap, centred on the column under the finger
    const n = STRADDLE[type](extra), m = /^([a-z]+)(\d+)$/.exec(localOf(hole));
    if (isPost(hole) || !m || /^[tb]/.test(m[1])) return null;
    const c = Math.max(1, Math.min(COLS - n + 1, +m[2] - Math.floor((n - 1) / 2)));
    return [inFx(fxOf(hole), `e${c}`), inFx(fxOf(hole), `f${c + n - 1}`)];
  }
  if (isPost(hole)) {
    if (type !== "wire") return null;
    // the other end waits in a handy hole on the nearest board, to be dragged where it is wanted
    const here = spot(hole);
    const board = fixtures.filter((f) => familyOf(f.kind) === "board")
      .sort((f, g) => Math.hypot(f.dx - here.x, f.dz - here.z) - Math.hypot(g.dx - here.x, g.dz - here.z))[0];
    if (!board) return null;
    const row = { "bat+": "tp", "bat-": "tn", u5v: "bp", ugnd: "bn" }[localOf(hole)] || "a";
    for (let c = 1; c <= 30; c++) if (!refusal("wire", hole, inFx(board.id, row + c), undefined, {})) return [hole, inFx(board.id, row + c)];
    return null;
  }
  const half = Math.floor(SPAN[type] / 2);
  const a = shift(hole, -half) || shift(hole, 1 - +hole.replace(/\D/g, ""));
  const b = a && shift(a, SPAN[type]);
  return b ? [a, b] : shift(hole, -SPAN[type]) ? [shift(hole, -SPAN[type]), hole] : null;
}

/* where the part being carried would end up: one end, or the whole of it */
function moved(part, from, end, to) {
  if (!to) return null;
  if (end && RIGID.includes(part.type)) { from = part[end]; end = null; } // its legs are fixed in a row: it moves whole
  if (end) return { ...part, [end]: to };
  const step = from && offset(from, to);
  if (!step) return null;
  if (straddles(part.type)) step[1] = 0; // a chip stays across the gap: it slides along it
  // carried from one board to another, the legs on the first go to the same holes of the second
  const go = (h) => (isPost(h) ? h : shift(fxOf(h) === fxOf(from) ? inFx(fxOf(to), localOf(h)) : h, ...step));
  const [a, b] = [go(part.a), go(part.b)];
  return a && b ? { ...part, a, b } : null;
}

const over = (e, selector) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.(selector);

/* the mouse over the bench: light up the part (or battery, controller...) it is over */
let hoverSoon = 0, hoverAt = null, hoverKey = "";
function hoverOver(e) {
  if (!bench || e.pointerType === "touch" || e.target !== canvas) {
    if (hoverKey) { hoverKey = ""; bench?.glow(null); canvas.style.cursor = ""; }
    return;
  }
  hoverAt = e;
  if (hoverSoon) return;
  hoverSoon = requestAnimationFrame(() => {
    hoverSoon = 0;
    const hit = bench.at(hoverAt.clientX, hoverAt.clientY);
    if (tool === "iron") bench.handIron(ironInHand()?.kind || null, hit.hole && !isPost(hit.hole) ? hit.hole : null);
    const fx = !hit.part && hit.fixture && familyOf(hit.fixture.split(":")[0]) !== "board" ? hit.fixture : null;
    const key = hit.part ? `p:${hit.part}` : fx ? `f:${fx}` : "";
    if (key === hoverKey) return;
    hoverKey = key;
    bench.glow(hit.part ? { part: hit.part } : fx ? { fixture: fx } : null);
    const part = hit.part && parts.find((p) => p.id === hit.part);
    canvas.style.cursor = !key ? "" : part?.type === "button" ? "pointer" : "grab";
  });
}

function pointerDown(e) {
  if (!bench || e.button > 0) return;
  const hit = bench.at(e.clientX, e.clientY);
  down = { x: e.clientX, y: e.clientY, hit, moved: false };
  // the soldering iron works on the hole, whatever is in it: a tap solders, a drag to the next hole bridges
  if (tool === "iron" && hit.hole && !isPost(hit.hole)) { down.iron = hit.hole; bench.hold(true); bench.handIron(ironInHand()?.kind || null, hit.hole); return; }
  if (hit.act === "plug" && hit.fixture) { down.plug = hit.fixture; bench.hold(true); return; }
  if (!hit.part && hit.fixture) {
    // a board, battery or controller is picked up to be moved
    const f = fixtures.find((x) => fxKey(x) === hit.fixture), g = bench.ground(e.clientX, e.clientY);
    if (f && g) { down.fixture = { key: hit.fixture, from: g, dx: f.dx, dz: f.dz, act: hit.act };
      if (hit.act === "head") { const h = headOf(f), y = headY(f) + (f.kind === "dryer" ? 5 : f.kind === "fan" ? FAN.y - FAN.aim : 0); down.fixture.head = { ...h, y, from: bench.ground(e.clientX, e.clientY, y) }; } bench.hold(true); }
    return;
  }
  if (!hit.part && hit.hole && !tool && !first) {
    /* a board is all holes, and a drag across them turns the bench; so a board is
       picked up by holding a finger still on it for a moment, then carried */
    const f = fixtures.find((x) => familyOf(x.kind) === "board" && x.id === fxOf(hit.hole)), d = down;
    if (f) d.lift = setTimeout(() => {
      const g = bench.ground(d.x, d.y);
      if (down !== d || d.moved || !g) return;
      d.fixture = { key: fxKey(f), from: g, dx: f.dx, dz: f.dz };
      d.moved = true;
      bench.hold(true);
      say("You have the board. Move it, or drag it onto the parts to take it off the table.");
    }, 450);
    return;
  }
  if (!hit.part) return;
  bench.hold(true); // do not turn the bench while carrying
  const part = parts.find((p) => p.id === hit.part);
  if (part?.type === "button" && !tool) {
    part.on = true; // down for as long as the finger is
    down.button = true;
    update();
    if (!running) say("The button is pressed, but nothing runs yet: press Simulate (the play key), then hold the button.");
  }
}

function pointerMove(e) {
  if (!down) return hoverOver(e);
  // a finger wobbles: holding a button down, it may wander further before it counts as a drag
  const slack = down.button ? (e.pointerType === "touch" ? 24 : 14) : 8;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > slack) { down.moved = true; clearTimeout(down.lift); }
  if (down.iron) return;
  if (down.plug) {
    const f = down.moved && fixtures.find((x) => fxKey(x) === down.plug);
    if (f) down.into = bench.holdPlug(down.plug, e.clientX, e.clientY, freeOutlets(f));
    return;
  }
  if (down.fixture && down.moved) {
    const F = down.fixture, f = fixtures.find((x) => fxKey(x) === F.key), g = bench.ground(e.clientX, e.clientY, F.head?.y);
    if (!f || !g) return;
    if (F.head) {
      // the head is aimed, its foot staying where it is; it stops at whatever is in its way
      const was = { hx: f.hx, hz: f.hz, hy: f.hy }, next = reach(f, F.head.x + g.x - F.head.from.x, F.head.z + g.z - F.head.from.z);
      if (next.hx === f.hx && next.hz === f.hz) return;
      Object.assign(f, next);
      bench.setFixtures(fixtures);
      if (bench.fixtureBump(F.key, parts)) { Object.assign(f, was); bench.setFixtures(fixtures); }
      return;
    }
    f.dx = snapHalf(F.dx + g.x - F.from.x);
    f.dz = snapHalf(F.dz + g.z - F.from.z);
    bench.moveFixture(F.key, f.dx, f.dz);
    $("parts").classList.toggle("is-home", !!over(e, ".cb-rail--left"));
    redrawSoon();
    return;
  }
  const { hit } = down;
  if (!down.moved || !hit.part) return;
  const home = !!over(e, ".cb-rail--left");
  $("parts").classList.toggle("is-home", home);
  const part = parts.find((p) => p.id === hit.part);
  if (part?.type === "button" && part.on) { part.on = false; update(); }
  if (part?.far && !hit.end) {
    const s = bench.surface(e.clientX, e.clientY), next = s && { ...part, far: { ...part.far, ...s } };
    return bench.preview(!home && next && !bench.bump(next, parts) ? next : null, parts);
  }
  const next = part && moved(part, hit.hole, hit.end, bench.at(e.clientX, e.clientY).hole);
  bench.preview(next && !refusal(next.type, next.a, next.b, next.id, next) ? next : null, parts.filter((p) => p.id !== part.id));
}

function pointerUp(e) {
  if (!down) return;
  const { hit, moved: dragged, fixture: carried, iron, plug, into } = down;
  clearTimeout(down.lift);
  down = null;
  bench.hold(false);
  bench.preview(null);
  $("parts").classList.remove("is-home");
  if (plug) {
    const f = fixtures.find((x) => fxKey(x) === plug), g = bench.ground(e.clientX, e.clientY);
    bench.dropPlug();
    if (f) return dragged ? plugInto(f, into || null, g && { x: g.x - f.dx, z: g.z - f.dz }) : workTool(f, "plug");
    return;
  }
  if (iron) {
    const to = dragged ? bench.at(e.clientX, e.clientY).hole : iron;
    const why = ironNotReady();
    if (why) return say(why, "warn");
    bench.feedWire(to === iron || !to ? iron : to, ironInHand().kind);
    return to === iron ? solderAt(iron) : bridgeAt(iron, to);
  }
  if (carried) {
    const f = fixtures.find((x) => fxKey(x) === carried.key);
    if (!dragged && f && familyOf(f.kind) === "tool") return workTool(f, carried.act);
    if (!dragged && f?.kind === "fgen") {
      f.mode = ((f.mode ?? 0) + 1) % FGEN.modes.length;
      bench.setFixtures(fixtures);
      update({ quiet: true });
      const [wave, hz] = FGEN.modes[f.mode];
      if (!running) say(`The function generator makes a ${wave} wave now, ${hz === 1 ? "once" : hz === 2 ? "twice" : hz} a second. Tap it again for another.`);
      return;
    }
    if (!dragged && f?.kind === "psu") {
      const steps = PSU.steps, at = steps.indexOf(f.volts ?? 5);
      f.volts = steps[(at + 1) % steps.length];
      bench.setFixtures(fixtures);
      update({ quiet: true });
      if (!running) say(`The power supply is set to ${f.volts} V.${f.volts === 0 ? " At 0 V it gives nothing." : ""} Tap it again to turn the knob further.`);
      return;
    }
    if (!dragged && f?.kind === "cells") {
      f.cells = ((f.cells ?? 4) % 4) + 1;
      bench.setFixtures(fixtures);
      update({ quiet: true });
      return say(`The holder has ${f.cells} cell${f.cells > 1 ? "s" : ""} in a row now: ${f.cells} × 1.5 V = ${cellOf(f.id).name}. Cells in a row (in series) add their volts.`);
    }
    if (!dragged || !f) return dragged ? null : say("Drag it to move it, or drag it onto the parts to take it off the table.");
    if (carried.head) { update({ quiet: true }); return; }
    if (over(e, ".cb-rail--left")) return dropFixture(carried.key);
    if (clash(f) || (familyOf(f.kind) !== "board" && bench.fixtureBump(carried.key, parts))) {
      Object.assign(f, { dx: carried.dx, dz: carried.dz });
      bench.moveFixture(carried.key, f.dx, f.dz);
      say("It would sit on top of something else. Put it in an empty space.", "warn");
    }
    update({ quiet: true });
    return;
  }
  const part = parts.find((p) => p.id === hit.part);
  if (part && dragged) {
    if (over(e, ".cb-rail--left")) return remove(part.id); // dragged back to the parts
    if (part.far && !hit.end) {
      const s = bench.surface(e.clientX, e.clientY), next = s && { ...part, far: { ...part.far, ...s } };
      if (!next) return say("It would slide off there. Find somewhere flatter.", "warn");
      const bump = bench.bump(next, parts);
      if (bump) return say(bumpWords(part.type, bump), "warn");
      part.far = next.far;
      update();
      const under = s.on && fixtures.find((f) => fxKey(f) === s.on);
      if (!running && under) say(`The ${bodyName(part)} stands on the ${under.kind === "airer" && s.y > 12 ? "roof of the clothes line" : IRON_NAMES[under.kind] || "board"} now. Its leads reach back to the same holes.`);
      return;
    }
    const next = moved(part, hit.hole, hit.end, bench.at(e.clientX, e.clientY).hole);
    if (!next) return;
    const no = refusal(next.type, next.a, next.b, next.id, next);
    if (no) return say(no, "warn");
    Object.assign(part, { a: next.a, b: next.b });
    update();
    return;
  }
  if (dragged) return; // they were turning the bench
  if (part && tool === "lead") return clipOn(part);
  if (part && !first) {
    // a tap works the part: switch it, turn it, cover it
    const worked = ["scope", "switch", "button", "knob", "ldr", "pot", "dmm", "spdt", "slide", "dpdt", "solar", "ntc", "ptc", "rain"].includes(part.type) || (RENEW.includes(part.type) && burnt.has(part.id));
    if (["switch", "spdt", "slide", "dpdt"].includes(part.type)) part.on = !part.on;
    else if (part.type === "button") part.on = false;
    else if (part.type === "knob") part.ohms = TURNS[(TURNS.indexOf(part.ohms) + 1) % TURNS.length];
    else if (part.type === "ldr") part.dark = !part.dark;
    else if (part.type === "solar") part.light = ((part.light ?? 0) + 1) % SOLAR.levels.length;
    else if (part.type === "ntc" || part.type === "ptc") { part.temp = ((part.temp ?? 1) + 1) % THERMO.temps.length; delete part.c; }
    else if (part.type === "rain") part.wet = part.wet >= 1.5 ? 0 : part.wet >= 0.6 ? 2 : 1;
    else if (part.type === "pot") part.turn = Math.round(((part.turn ?? 0.5) + 0.1) * 10) % 11 / 10;
    else if (RENEW.includes(part.type)) burnt.delete(part.id); // a new one in its place (a breaker: reset)
    else if (part.type === "scope") { part.mode = part.mode === "logic" ? "scope" : "logic"; scopeBuf.delete(part.id); }
    else if (part.type === "dmm") part.mode = DMM.modes[(DMM.modes.indexOf(part.mode || "V") + 1) % DMM.modes.length];
    if (worked) {
      update();
      if (part.type === "knob" && !running) say(`The knob is at ${part.ohms} ohms.`);
      if (part.type === "pot" && !running) say(`The wiper is ${Math.round(part.turn * 100)}% of the way along the track: ${Math.round(part.turn * 10000)} ohms from its first leg, ${Math.round((1 - part.turn) * 10000)} from its last.`);
      if (part.type === "fuse" && !running) say("A new fuse is in the clips.");
      if (part.type === "chip" && !running) say("A new chip is in its place.");
      if (part.type === "solar" && !running) say(`The solar panel is ${SOLAR.words[part.light ?? 0]}.`);
      if ((part.type === "ntc" || part.type === "ptc") && !running) say(`The thermistor is ${thermWord(part)}: it has ${ohmsText(thermOhms(part.type, tempOfPart(part)))} now.`);
      if (part.type === "rain" && !running) say(`The rain sensor is ${rainWord(part.wet)}.`);
      if (part.type === "breaker" && !running) say("The breaker is reset: its button is pushed back in and the circuit is closed again.");
      if (["spdt", "slide"].includes(part.type) && !running) say(`The middle leg is joined to ${part.on ? "B" : "A"} now.`);
      if (part.type === "dpdt" && !running) say(`Both middle legs are joined to their ${part.on ? "B" : "A"} legs now.`);
      if (["npn", "pnp", "nmos"].includes(part.type) && !running) say("A new transistor is in its place.");
      if (part.type === "servo" && !running) say("A new servo is in its place.");
      if (part.type === "scope") say(part.mode === "logic" ? "Logic analyser: each channel is drawn as a 1 (over half of 5 V) or a 0, the way a chip reads it. Tap again for the oscilloscope." : "Oscilloscope: the volts on CH1 (yellow) and CH2 (blue) against time, the last 2 seconds. Tap again for the logic analyser.");
      if (part.type === "dmm" && !running) say(`The multimeter is on ${DMM_WORDS[part.mode]}. Press Simulate to switch it on.`);
      return;
    }
  }
  if (!tool && !first && /^ls\d$/.test(localOf(hit.hole || ""))) {
    const f = fixtures.find((x) => x.kind === "logic" && x.id === fxOf(hit.hole)), k = +localOf(hit.hole).slice(2) - 1;
    if (f) {
      f.inputs = [...(f.inputs || [false, false, false, false])];
      f.inputs[k] = !f.inputs[k];
      bench.setFixtures(fixtures);
      update({ quiet: true });
      if (!running) say(`Input ${k + 1} is ${f.inputs[k] ? "high: 1, 5 V" : "low: 0, 0 V"}. Press Simulate to see what the circuit does with it.`);
      return;
    }
  }
  if (!tool || !hit.hole) return;
  if (tool === "cutter") return cutAt(hit.hole);
  if (straddles(tool)) {
    const ends = landing(tool, hit.hole);
    if (!ends) return say("It sits across the gap down the middle of the board: tap a hole near the middle.", "warn");
    return place(tool, ...ends);
  }
  if (!first) {
    if (taken(hit.hole)) return say(takenWords(hit.hole), "warn");
    first = hit.hole;
    bench.mark(first);
    say(SIDED.includes(tool) ? "Now tap the hole for the − leg." : "Now tap the second hole.");
    return;
  }
  const a = first;
  first = null;
  bench.mark(null);
  if (a !== hit.hole) place(tool, a, hit.hole);
  else say(toolText(tool, variant));
}

/* ── out of the tray and onto the board ──────────────────────── */
let carry = null; // { type, x, y, out, ghost }

function keyDown(e) {
  const key = e.target.closest("[data-tool]");
  const type = key?.dataset.tool;
  if (!key || !(SPAN[type] || FIXTURES[type] || straddles(type) || type === "lead") || !bench || e.button > 0) return;
  carry = { type, fixture: !!FIXTURES[type], variant: variantOf(key), key, x: e.clientX, y: e.clientY, out: false, ghost: null };
}
/* where a board, battery or controller being carried out of the tray would go */
function fixtureAt(type, e) {
  const g = bench.ground(e.clientX, e.clientY);
  if (!g) return null;
  const F = FIXTURES[type], f = { id: "?", kind: type, dx: snapHalf(g.x - F.x), dz: snapHalf(g.z - F.z) };
  return clash(f) ? null : f;
}

document.addEventListener("pointermove", (e) => {
  if (!carry) return;
  if (!carry.out) {
    if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 10) return;
    carry.out = true;
    shutFlies();
    pick(null, carry.variant);
    carry.ghost = carry.key.querySelector("img").cloneNode();
    carry.ghost.className = "cb-ghost";
    document.body.appendChild(carry.ghost);
  }
  const onBoard = e.target === canvas || document.elementFromPoint(e.clientX, e.clientY) === canvas;
  if (carry.fixture) {
    const f = onBoard && fixtureAt(carry.type, e);
    bench.ghostFixture(carry.type, f ? f.dx : null, f ? f.dz : null);
    carry.ghost.hidden = !!f;
    carry.ghost.style.left = `${e.clientX}px`;
    carry.ghost.style.top = `${e.clientY}px`;
    return;
  }
  if (carry.type === "lead") { // its picture goes along until it is let go on a part
    carry.ghost.style.left = `${e.clientX}px`;
    carry.ghost.style.top = `${e.clientY}px`;
    return;
  }
  const ends = onBoard && landing(carry.type, bench.at(e.clientX, e.clientY).hole, carry.variant);
  const fits = ends && !refusal(carry.type, ...ends, undefined, carry.variant);
  // over the board it is the model itself, snapped to the holes; elsewhere, its picture
  bench.preview(fits ? newPart(carry.type, ...ends, carry.variant) : null, parts);
  carry.ghost.hidden = !!fits;
  carry.ghost.style.left = `${e.clientX}px`;
  carry.ghost.style.top = `${e.clientY}px`;
});

function letGo(e) {
  const c = carry;
  carry = null;
  if (!c?.out) return;
  c.ghost.remove();
  bench.preview(null);
  bench.ghostFixture(null);
  c.swallow = true;
  toFront(c.key);
  if (e.type !== "pointerup" || document.elementFromPoint(e.clientX, e.clientY) !== canvas) return;
  if (c.fixture) {
    const f = fixtureAt(c.type, e);
    if (f) addFixture(c.type, f.dx, f.dz);
    else say("There is something there already. Put it in an empty space on the table.", "warn");
    return;
  }
  if (c.type === "lead") { const p = parts.find((q) => q.id === bench.at(e.clientX, e.clientY).part); return p ? clipOn(p) : say("Let go over a part: the leads clip onto its two legs.", "warn"); }
  const ends = landing(c.type, bench.at(e.clientX, e.clientY).hole, c.variant);
  if (ends) { variant = c.variant; place(c.type, ...ends); }
}
document.addEventListener("pointerup", letGo);
document.addEventListener("pointercancel", letGo);
function keyClick(e) {
  const key = e.target.closest("[data-tool]");
  if (!key) return;
  shutFlies();
  setTimeout(() => toFront(key), 0);
  const type = key.dataset.tool;
  if (FIXTURES[type] && familyOf(type) === "board") return swapBoard(type);
  if (FIXTURES[type]) {
    // a tap puts another one in the nearest free space, and shows the whole table
    pick(null);
    const f = bench && freeSpot(type);
    if (!f) return say(bench ? "There is no room left on the table." : "The bench is still setting up.", "warn");
    addFixture(type, f.dx, f.dz);
    fitStage();
    return;
  }
  pick(key.getAttribute("aria-pressed") === "true" ? null : type, variantOf(key));
}

/* ── the tray's families: one key showing, the rest in a flyout ─
   Like the workbook's rail: each family shows the part last reached for, and the
   corner arrow opens the others beside the rail. The flyouts hang off the page,
   not the rail, because the rail scrolls and would cut them away. */
const ARROW = '<svg viewBox="0 0 8 8" width="7" height="7" aria-hidden="true"><path d="M8 8H2.6L8 2.6Z" fill="currentColor"/></svg>';
const flies = new Map(); // family → its flyout
for (const fam of tray.querySelectorAll(".cb-fam")) {
  const slots = [...fam.querySelectorAll(":scope > .cb-slot")];
  if (slots.length < 2) continue;
  const name = fam.dataset.name;
  const fly = document.createElement("div");
  fly.className = "cb-fly pp-receipt";
  fly.hidden = true;
  fly.innerHTML = `<div class="pp-receipt__paper cb-flypaper" role="toolbar" aria-label="${name}"></div>`;
  fly.firstElementChild.append(...slots.slice(1));
  document.querySelector(".cb").append(fly);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "pp-plain cb-more";
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-label", `More: ${name.toLowerCase()}`);
  more.dataset.tip = `More: ${name.toLowerCase()}`;
  more.innerHTML = ARROW;
  fam.append(more);
  flies.set(fam, fly);
}
function allKeys() { return [tray, ...flies.values()].flatMap((root) => [...root.querySelectorAll(".cb-part[data-tool]")]); }
function shutFlies() {
  flies.forEach((fly, fam) => { fly.hidden = true; fam.querySelector(".cb-more").setAttribute("aria-expanded", "false"); });
}
/* the one picked out of a flyout comes to the front of its family */
function toFront(key) {
  const slot = key?.closest(".cb-slot"), fly = slot?.closest(".cb-fly");
  if (!fly) return;
  const fam = [...flies].find(([, f]) => f === fly)?.[0];
  const face = fam?.querySelector(":scope > .cb-slot");
  if (!face) return;
  const mark = document.createComment("");
  slot.replaceWith(mark);
  mark.replaceWith(face);
  fam.prepend(slot);
}
tray.addEventListener("click", (e) => {
  const more = e.target.closest(".cb-more");
  if (!more) return;
  e.stopPropagation();
  const fam = more.closest(".cb-fam"), fly = flies.get(fam);
  const opening = fly.hidden;
  shutFlies();
  if (!opening) return;
  // beside the rail, level with its family, and never off the bottom of the window
  const rail = $("parts").querySelector(".pp-receipt").getBoundingClientRect(), row = fam.getBoundingClientRect();
  fly.hidden = false;
  fly.style.left = `${Math.round(rail.right + 8)}px`;
  fly.style.top = `${Math.round(row.top)}px`;
  const past = fly.getBoundingClientRect().bottom - (window.innerHeight - 8);
  if (past > 0) fly.style.top = `${Math.round(Math.max(8, row.top - past))}px`;
  more.setAttribute("aria-expanded", "true");
});
document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".cb-fam, .cb-fly")) shutFlies(); });
for (const root of [tray, ...[...flies.values()].map((f) => f.firstElementChild)]) {
  root.addEventListener("pointerdown", keyDown);
  root.addEventListener("click", keyClick);
  /* a finger that began on a key keeps its events there: let them go */
  root.addEventListener("gotpointercapture", (e) => e.target.releasePointerCapture(e.pointerId));
}

/* bits of the bench redrawn while something is being carried, once a frame at most */
let soon = false;
function redrawSoon() {
  if (soon) return;
  soon = true;
  requestAnimationFrame(() => { soon = false; bench.show(parts, { leds, pins, trainer: trainerNow, psus: psusNow }); sketch(); });
}

/* ── the projects: a circuit diagram to build from ───────────── */
const PART_NAMES = { nmos: "a MOSFET (2N7000)", ptc: "a PTC thermistor", solar: "a solar panel", switch: "a switch", button: "a push button", resistor: (p) => `a ${p.ohms >= 1000 ? p.ohms / 1000 + "k" : p.ohms} Ω resistor`, led: (p) => `a ${p.colour} LED`,
  buzzer: "a buzzer", motor: "a motor", pot: "a potentiometer", ldr: "an LDR (light sensor)", npn: "an NPN transistor", rain: "a rain sensor", ntc: "an NTC thermistor", spdt: "an SPDT switch", lamp: "a bulb" };
PART_NAMES.servo = "a servo";
const ALL = [...PROJECTS, ...ARDUINO]; // the battery ones, then the ones an Arduino runs
function theProject() { return ALL.find((x) => x.id === project); }
/* a project's card shows its circuit diagram, or a picture of it built and working
   (img/projects/<id>.jpg, rendered from the reference build) with the holes each part goes in */
const RAIL = /^([tb])([pn])(\d+)$/;
const holeWords = (h) => (localOf(h) === "u5v" ? "the Arduino's 5V" : localOf(h) === "ugnd" ? "the Arduino's GND" : /^u\d$/.test(localOf(h)) ? `the Arduino's pin ${localOf(h)[1]}`
  : RAIL.test(localOf(h)) ? localOf(h).replace(RAIL, (_, side, sign, n) => `the ${side === "b" ? "front" : "back"} ${sign === "p" ? "+" : "−"} rail (hole ${n})`) : localOf(h) === "mp" ? "the clothes line's red terminal" : localOf(h) === "mn" ? "the clothes line's black terminal" : h === "bat+" ? "the battery's +" : h === "bat-" ? "the battery's −" : h);
function holesOf(pj) {
  const name = (p) => { const n = PART_NAMES[p.type]; const s = typeof n === "function" ? n(p) : n || p.type; return s.replace(/^an? /, ""); };
  const rows = pj.parts.map((p) => {
    if (p.type === "wire") return `A wire from ${holeWords(p.a)} to ${holeWords(p.b)}`;
    const legs = legPins(p);
    if (p.type === "led") return `The ${name(p)}: long + leg in ${p.a}, short − leg in ${p.b}`;
    if (legs.length > 2 && legs.every((l) => l.pin)) return `The ${name(p)}: ${legs.map((l) => `${l.pin} in ${l.hole}`).join(", ")}`;
    return `The ${name(p)}: legs in ${legs.map((l) => l.hole).join(" and ")}`;
  });
  const perf = pj.fixtures?.find((f) => f.kind === "perf");
  if (perf) rows.push(`Solder ${perf.joints.join(", ")}; bridge ${perf.bridges.map((b) => b.replace("|", " to ")).join(", ")}`);
  return rows;
}
/* the guide: one step at a time, with a picture of the build so far and a tick when the bench matches it */
const guideAt = new Map(); // a project's id → the step it is on
const sameLegs = (p, q) => p.type === q.type && (() => {
  // on whichever board, from whichever battery: the hole's own name is what counts
  // (and any hole of a long rail is as good as another)
  const hole = (h) => localOf(h).replace(RAIL, "$1$2");
  const a = legHoles(p).map(hole).join(), b = legHoles(q).map(hole);
  return a === b.join() || (p.type === "wire" && b.reverse().join() === a);
})();
function stepWords(pj, st) {
  const p = st.add && pj.parts.find((x) => x.id === st.add);
  const name = (q) => { const n = PART_NAMES[q.type]; const s = typeof n === "function" ? n(q) : n || q.type; return s.replace(/^an? /, ""); };
  const perf = pj.fixtures?.find((f) => f.kind === "perf");
  if (st.kind === "part") {
    const legs = legPins(p);
    if (p.type === "led") return `Put the ${name(p)} in: its long + leg in ${p.a}, its short − leg in ${p.b}. The long leg goes toward +.`;
    if (legs.length > 2 && legs.every((l) => l.pin)) return `Put the ${name(p)} in: ${legs.map((l) => `${l.pin} in ${l.hole}`).join(", ")}.`;
    return `Put the ${name(p)} in holes ${legs.map((l) => l.hole).join(" and ")}.`;
  }
  if (st.kind === "wire" || st.kind === "pin") return `Run a wire from ${holeWords(p.a)} to ${holeWords(p.b)}.${RAIL.test(p.b) || RAIL.test(p.a) ? " Any hole along that rail will do: they are all joined." : ""}`;
  if (st.kind === "supply") return p.a === "ugnd" ? `Run a wire from the Arduino's GND to ${holeWords(p.b)}. Now everything on that rail has its way back.`
    : `Last wire: from the Arduino's 5V to ${holeWords(p.b)}. Power goes on once every part is in its place.`;
  if (st.kind === "code") return "Now the sketch, which is what makes it work. Open the code (the chip key under the bench) and build this with blocks or type it. Or press the chip key below to put it in the Arduino, then change it and see what happens.";
  if (st.kind === "power") {
    const plus = p.a === "bat+" || p.b === "bat+", hole = holeWords(isPost(p.a) ? p.b : p.a);
    const power = buildSteps(pj).filter((x) => x.kind === "power").map((x) => x.add), at = power.indexOf(p.id);
    if (at === 0) return `Now the power. Run a wire from the battery's + (the red stud) to ${hole}. Power goes on last, once every part is in its place.`;
    if (at === power.length - 1) return `Last, a wire from ${hole} back to the battery's − (the black stud). That closes the loop.`;
    return plus ? `Another wire from the battery's + (the red stud), to ${hole}.` : `A wire from ${hole} to the battery's − (the black stud).`;
  }
  if (st.kind === "stand") return `Put the ${IRON_NAMES[pj.stand]} on the table (in Weather, in the parts). It has a motor of its own, with a red terminal and a black one.`;
  if (st.kind === "tools") {
    const rain = "Put the shower on the table (in Weather, in the parts): its head hangs over the rain sensor. Tap its brass tap to let the rain fall, and again for more";
    const wind = `Put the hair dryer on the table${pj.tools.length > 1 ? " too" : " (in Weather, in the parts)"}. An extension socket and a wall outlet come with it. Drag the extension's white plug into the wall and the dryer's black plug into the extension, tap the red switch, then tap the dryer for cool air and again for hot. Drag it to aim it at the ${pj.parts.some((p) => p.type === "ntc" || p.type === "ptc") ? "thermistor" : "sensor"}`;
    return `${[pj.tools.includes("shower") && rain, pj.tools.includes("dryer") && wind].filter(Boolean).join(". ")}.`;
  }
  if (st.kind === "iron") return "Pick up the soldering iron. Drag the extension's white plug into the wall outlet and the station's black plug into the extension, tap the red switch, and wait for the station's light to turn green.";
  if (st.kind === "solder") return `Solder every hole with a leg or a wire end in it: tap ${perf.joints.join(", ")} with the iron. Each gets a bead of solder.`;
  if (st.kind === "bridge") return `Join the pads with solder bridges: drag the iron from ${perf.bridges.map((b) => b.replace("|", " to ")).join(", from ")}.`;
  return `Press Simulate (the play key), then ${pj.tryIt}.`;
}
function stepDone(pj, st) {
  if (st.kind === "try") return done.has(`pj:${pj.id}`);
  if (st.kind === "code") return done.has(`pj:${pj.id}`) || JSON.stringify(program) === JSON.stringify(pj.code);
  if (st.kind === "stand") return fixtures.some((f) => f.kind === pj.stand);
  if (st.kind === "tools") return pj.tools.every((k) => fixtures.some((f) => f.kind === k));
  if (st.kind === "iron") return ironsOn().some((f) => f.state === "ready");
  const perfOn = fixtures.find((f) => f.kind === "perf"), want = pj.fixtures?.find((f) => f.kind === "perf");
  if (st.kind === "solder") return !!perfOn && want.joints.every((j) => perfOn.joints?.includes(j));
  if (st.kind === "bridge") return !!perfOn && want.bridges.every((b) => perfOn.bridges?.includes(b));
  const p = pj.parts.find((x) => x.id === st.add);
  return parts.some((q) => sameLegs(p, q));
}
function guideHtml(pj) {
  const steps = buildSteps(pj), n = Math.min(guideAt.get(pj.id) || 0, steps.length - 1), st = steps[n];
  const ok = stepDone(pj, st);
  return `<div class="cb-guide">
    <img class="cb-pphoto" data-tip="Tap to see it big" src="img/projects/${pj.id}/${n + 1}.jpg" width="1000" height="600" alt="Step ${n + 1}: ${stepWords(pj, st).replace(/"/g, "")}" />
    <p class="cb-gstep"><b>Step ${n + 1} of ${steps.length}</b>${ok ? `<span class="cb-gok">${UI.check(14)} done on your bench</span>` : ""}</p>
    <p class="cb-gwords">${stepWords(pj, st)}</p>${st.kind === "code" ? sketchHtml(pj) : ""}
    <div class="cb-gnav">
      <button type="button" class="pp-plain cb-pview" data-gstep="-1" aria-label="The step before" data-tip="The step before"${n === 0 ? " disabled" : ""}>${UI.chevronLeft(18)}</button>
      <span class="cb-gdots" aria-hidden="true">${steps.map((s, i) => `<i class="${i === n ? "is-at" : ""}${stepDone(pj, s) ? " is-done" : ""}"></i>`).join("")}</span>
      <button type="button" class="pp-plain cb-pview" data-gstep="1" aria-label="The next step" data-tip="The next step"${n === steps.length - 1 ? " disabled" : ""}>${UI.chevronRight(18)}</button>
    </div>
  </div>`;
}
/* the guide's ticks follow the bench: redrawn only when one of them changes */
let guideSeen = "";
function guideFollow() {
  const pj = pview === "guide" && theProject();
  if (!pj) return;
  const now = buildSteps(pj).map((s) => +stepDone(pj, s)).join("");
  if (now !== guideSeen) drawProjects();
}
/* an Arduino project's sketch, in the language the code sheet is set to */
const sketchHtml = (pj) => `<pre class="cb-psketch" tabindex="0" aria-label="The sketch, in ${LANGS[lang].name}">${LANGS[lang].write(pj.code).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>
    <button type="button" class="pp-plain cb-pview cb-pload" data-load aria-label="Put this sketch in the Arduino" data-tip="Put this sketch in the Arduino">${UI.cpu(18)}</button>`;
let pgroup = "battery"; // which list is showing
let loadTwice = ""; // a sketch of the learner's own would be lost: they have been told so once
async function loadSketch(pj) {
  const now = JSON.stringify(program), known = ["[]", ...ALL.filter((x) => x.code).map((x) => JSON.stringify(x.code))];
  if (!known.includes(now) && loadTwice !== now) {
    loadTwice = now;
    return say("The Arduino already has a sketch of yours, and this one would replace it. Press the key again to go ahead.", "warn");
  }
  if (loading) await loading; // the block editor is on its way: it must not put the old blocks back
  blocks = toBlocks(pj.code);
  editor?.load(blocks);
  useProgram(structuredClone(pj.code));
  openCode(true);
  showView();
  drawProjects();
}
function drawProjects() {
  const box = $("projects");
  const pj = theProject();
  if (!pj) {
    const list = (some) => `<div class="cb-plist">${some.map((x) => `<button type="button" class="pp-plain pp-receipt pj-card${done.has(`pj:${x.id}`) ? " is-done" : ""}" data-project="${x.id}" aria-label="${x.title}${done.has(`pj:${x.id}`) ? ", built" : ""}" data-tip="${(x.does || x.title).replace(/"/g, "")}"><span class="pp-receipt__paper pj-card__paper"><img src="img/projects/${x.id}.jpg" alt="" width="1000" height="600" loading="lazy" /><b>${x.title}</b>${done.has(`pj:${x.id}`) ? `<i class="pj-card__done">${UI.check(14)}</i>` : ""}</span></button>`).join("")}</div>`;
    box.innerHTML = `<div class="cb-pgroups" role="group" aria-label="Which projects">${[["battery", "Battery"], ["uno", "Arduino"]].map(([k, name]) => `<button type="button" class="pp-plain cb-pgroup" data-pgroup="${k}" aria-pressed="${pgroup === k}">${name}</button>`).join("")}</div>${list(pgroup === "uno" ? ARDUINO : PROJECTS)}`;
    return;
  }
  pgroup = pj.uno ? "uno" : "battery";
  if (pview === "sketch" && !pj.uno) pview = "circuit";
  const need = new Map();
  for (const p of pj.parts) {
    if (p.type === "wire") continue;
    const n = PART_NAMES[p.type], name = typeof n === "function" ? n(p) : n || p.type;
    need.set(name, (need.get(name) || 0) + 1);
  }
  const list = [...need].map(([n, k]) => (k > 1 ? `${k} × ${n.replace(/^an? /, "")}s` : n));
  const built = done.has(`pj:${pj.id}`);
  box.innerHTML = `<div class="cb-pcard">
    <div class="cb-pcard__top"><button type="button" class="pp-plain cb-pback" id="pback" aria-label="All the projects" data-tip="All the projects">${UI.chevronLeft(20)}</button><h3>${pj.title}</h3></div>
    <div class="cb-pviews" role="group" aria-label="How to show it">
      <button type="button" class="pp-plain cb-pview" data-pview="circuit" aria-pressed="${pview === "circuit"}" aria-label="Circuit diagram" data-tip="Circuit diagram">${UI.circuit(18)}</button>
      <button type="button" class="pp-plain cb-pview" data-pview="photo" aria-pressed="${pview === "photo"}" aria-label="Picture of it built on the board" data-tip="Picture of it built on the board">${UI.image(18)}</button>
      <button type="button" class="pp-plain cb-pview" data-pview="guide" aria-pressed="${pview === "guide"}" aria-label="Build it step by step" data-tip="Build it step by step">${UI.steps(18)}</button>
      ${pj.uno ? `<button type="button" class="pp-plain cb-pview" data-pview="sketch" aria-pressed="${pview === "sketch"}" aria-label="The sketch (its code)" data-tip="The sketch (its code)">${UI.keyboard(18)}</button>` : ""}
    </div>
    ${pview === "guide" ? guideHtml(pj) : pview === "sketch" ? sketchHtml(pj) : pview === "photo" ? `<img class="cb-pphoto" data-tip="Tap to see it big" src="img/projects/${pj.id}.jpg" width="1000" height="600" alt="${pj.title}, built on the ${pj.board === "perf" ? "perfboard" : "breadboard"} and working" />
    <ul class="cb-pholes">${holesOf(pj).map((r) => `<li>${r}</li>`).join("")}</ul>`
    : `<svg class="cb-pdraw" id="pdraw" role="img" aria-label="Circuit diagram of ${pj.title.toLowerCase()}" xmlns="http://www.w3.org/2000/svg"></svg>`}
    <p>You need ${pj.uno ? "the Arduino (the blue-green controller board), " : pj.parts.some((p) => [p.a, p.b].some((h) => h && isPost(h))) ? "the 9 V battery, " : ""}wires${pj.board === "perf" ? ", a perfboard, the soldering iron" : ""} and ${[...(pj.stand ? [`the ${IRON_NAMES[pj.stand]}`] : []), ...list].join(", ")}${pj.tools ? `; and to try it, ${pj.tools.map((k) => `the ${IRON_NAMES[k]}`).join(" and ")}` : ""}.</p>
    ${pj.steps ? `<ol class="cb-psteps">${pj.steps.map((s) => `<li>${s}</li>`).join("")}</ol>` : ""}
    <div class="cb-pstate${built ? " is-done" : ""}"><p>${built ? `Built, and it works.${finished() ? " Save it in your folders to keep it." : ""}` : pj.uno && running && floats(pj.id) ? "Nearly. It works here, but on a real Arduino a pin joined to nothing drifts between on and off. Join the pin you read to GND through the 10 kΩ resistor."
      : pj.uno ? "Build it, put the sketch in the Arduino, then press Simulate and try it."
        : `Build it from the ${pview === "photo" ? "picture" : pview === "guide" ? "steps" : "diagram"}, then press Simulate and try it.`}</p>${finished() ? `<button type="button" class="pp-plain cb-pview" id="psave" aria-label="Save it in My projects" data-tip="Save it in My projects">${UI.savePlus(18)}</button>` : ""}</div>
  </div>`;
  if (pview === "guide") guideSeen = buildSteps(pj).map((s) => +stepDone(pj, s)).join("");
  if (pview !== "circuit") return;
  drawSchematic($("pdraw"), pj.draw);
  // the writing stays readable however small the drawing is
  const svg = $("pdraw"), [, , w] = svg.getAttribute("viewBox").split(" ").map(Number);
  svg.style.fontSize = `${Math.max(0.5, Math.min(1, 10 / ((svg.clientWidth || 250) / w)))}px`;
}
$("projects").addEventListener("click", (e) => {
  const pick = e.target.closest("[data-project]");
  if (pick) project = pick.dataset.project;
  else if (e.target.closest("[data-pgroup]")) {
    pgroup = e.target.closest("[data-pgroup]").dataset.pgroup;
    drawProjects();
    return $("projects").querySelector(`[data-pgroup="${pgroup}"]`).focus();
  }
  else if (e.target.closest("#pback")) project = null;
  else if (e.target.closest("[data-gstep]")) guideAt.set(project, Math.max(0, (guideAt.get(project) || 0) + +e.target.closest("[data-gstep]").dataset.gstep));
  else if (e.target.closest("[data-load]")) return loadSketch(theProject());
  else if (e.target.closest("[data-pview]")) pview = e.target.closest("[data-pview]").dataset.pview;
  else if (e.target.closest("#psave")) return myProjects(true);
  else if (e.target.closest(".cb-pphoto")) return showBig(e.target.closest(".cb-pphoto"));
  else return;
  drawProjects();
});
drawProjects();
/* ── My projects: what is on the bench, kept under a name, in folders ──
   The same window and the same shelf as My workbooks. A finished project shows its own
   picture; anything else the learner has made, a little board. */
const BENCH_SVG = `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M3 9h42v24H3z" fill="#fffdf6" stroke="#9fb8d8" stroke-width="2"/><path d="M6 13h36" stroke="#e05252" stroke-width="1.6"/><path d="M6 29h36" stroke="#4d8fd6" stroke-width="1.6"/><path d="M8 18h32M8 24h32" stroke="#6f675b" stroke-width="2" stroke-dasharray="2 2.6"/><path d="M14 18V8a6 6 0 0 1 12 0v10" fill="none" stroke="#2f9e44" stroke-width="2.4"/><circle cx="34" cy="17" r="4.4" fill="#f4cf6b" stroke="#d79b1e" stroke-width="1.6"/></svg>`;
function finished() { // the project whose card is open, if it stands on the bench and works
  const pj = theProject();
  return pj && parts.length && done.has(`pj:${pj.id}`) && pj.works(wired(), burnt, pins, program) ? pj : null;
}
const bare = () => JSON.stringify(parts.map(({ wet, c, ...p }) => p)); // the bench but for its weather
let savedAs = null, openTwice = ""; // what was last saved or opened; a file pressed once already
async function myProjects(focusSave) {
  const pj = finished(), { openMyWorkbooks } = await import("/utils/components/workbook/myworkbooks.js");
  openMyWorkbooks({
    wb: "circuit-bench", wbName: "Circuit Bench", store: KEY, focusSave,
    settings: () => JSON.stringify(snapshot()),
    count: () => parts.length,
    as: {
      title: "My projects", one: "project", many: "projects", counts: ["part", "parts"], icon: BENCH_SVG, name: pj?.title || "",
      url: () => `/engineering/circuit-bench/${pj ? `?project=${pj.id}` : ""}`,
      iconOf: (f) => { const id = /[?]project=([a-z]+)$/.exec(f.url || "")?.[1]; return ALL.some((x) => x.id === id) ? `<img src="img/projects/${id}.jpg" alt="" draggable="false" />` : BENCH_SVG; },
      saved: () => { savedAs = bare(); },
      open(file) {
        let was;
        try { was = JSON.parse(file.settings); } catch { was = null; }
        if (!Array.isArray(was?.parts) || !Array.isArray(was?.fixtures)) return "That project could not be read.";
        if (parts.length && savedAs !== bare() && openTwice !== file.id) {
          openTwice = file.id;
          return "What is on your bench now has not been saved, and this would replace it. Save it first, or open this one again to go ahead.";
        }
        // the page starts afresh with it, its code and all
        leaving = true;
        try {
          localStorage.setItem(KEY, JSON.stringify({ ...was, done: [...done] }));
          const id = /[?]project=([a-z]+)$/.exec(file.url || "")?.[1];
          if (id) sessionStorage.setItem("circuit-bench:project", id);
          sessionStorage.setItem("circuit-bench:opened", file.name);
        } catch { leaving = false; return "This browser will not keep the project."; }
        location.reload();
        return "";
      },
    },
  });
}
$("mine").addEventListener("click", () => myProjects(false));

/* the picture of a project, as big as the screen allows, to copy from */
function showBig(img) {
  const box = document.createElement("div");
  box.className = "cb-big";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", img.alt);
  box.innerHTML = `<img src="${img.src}" alt="${img.alt}" /><button type="button" class="pp-plain cb-big__shut" aria-label="Close" data-tip="Close">${UI.close(20)}</button>`;
  const shut = () => { box.remove(); document.removeEventListener("keydown", key); };
  const key = (e) => { if (e.key === "Escape") shut(); };
  box.addEventListener("click", shut);
  document.addEventListener("keydown", key);
  document.body.append(box);
  box.querySelector("button").focus();
}

/* ── the circuit diagram ─────────────────────────────────────── */
function sketch() {
  if ($("diagram").hidden) return;
  const words = new Map();
  for (const p of parts) {
    if (p.type in METERS && reading.has(p.id)) words.set(p.id, fmt(p.type, reading.get(p.id)));
    if (p.type === "dmm" && dmmNow.has(p.id)) { const t = dmmText(p.mode || "V", dmmNow.get(p.id)); words.set(p.id, `${t.digits} ${t.unit}`); }
  }
  const svg = $("schematic");
  drawDiagram(svg, { parts: wired().filter((p) => !p.id.startsWith("airer:") || parts.some((q) => [q.a, q.b].some((h) => h === p.a || h === p.b))), fixtures, spot, leds, burnt, words });
  // as big as fits: about 18 pixels to a hole's spacing, less if the window is small
  const [, , w, h] = svg.getAttribute("viewBox").split(" ").map(Number);
  const room = Math.min(window.innerWidth - 60, 46 * 16), tall = window.innerHeight * (narrow() ? 0.3 : 0.4);
  const scale = Math.min(18, room / w, tall / h);
  svg.style.width = `${Math.round(w * scale)}px`;
  svg.style.height = `${Math.round(h * scale)}px`;
  svg.style.fontSize = `${Math.max(0.55, Math.min(1, 11 / scale))}px`; // the writing stays readable when the drawing is small
}
function openDiagram(open) {
  $("diagram").hidden = !open;
  const name = open ? "Hide the circuit diagram" : "Show the circuit diagram";
  $("drawing").setAttribute("aria-pressed", String(open));
  $("drawing").setAttribute("aria-label", name);
  $("drawing").dataset.tip = name;
  sketch();
  fitStage();
}
$("drawing").addEventListener("click", () => openDiagram($("diagram").hidden));

/* ── the code ────────────────────────────────────────────────── */
function stopCode() {
  clearTimeout(timer);
  runner = null;
  pins = {};
  servos = {};
  wasLit = false;
  blinks = 0;
}

function startCode() {
  stopCode();
  if (!program.length) return;
  const mine = (runner = run(program, pins, (pin) => simulate(wired(), burnt, pins).high[pin], servos));
  const next = () => {
    if (runner !== mine) return;
    const step = mine.next();
    update();
    if (!step.done) timer = setTimeout(next, Math.max(20, step.value * 1000));
  };
  next();
}

/* ── the code sheet: blocks, or the same program typed in a real language ── */
let editor = null, loading = null;
const note = (text, bad = false) => { $("codeNote").textContent = text; $("codeNote").classList.toggle("is-bad", bad); };
const told = () => note(typing ? `${LANGS[lang].name}. Type here: the blocks follow what you write.` : "Blocks. Snap them together; the code key shows the same program as code.");
function useProgram(steps) {
  const changed = JSON.stringify(steps) !== JSON.stringify(program);
  program = steps;
  keep();
  if (changed && running) { startCode(); update(); }
}
function showView() {
  $("blocks").hidden = typing;
  $("script").hidden = !typing;
  $("lang").closest("label").hidden = !typing;
  for (const [id, on] of [["viewBlocks", !typing], ["viewText", typing]]) $(id).setAttribute("aria-pressed", String(on));
  if (typing) $("script").value = LANGS[lang].write(program);
  told();
  keep();
}
function openCode(open) {
  document.querySelector(".cb").classList.toggle("is-coding", open);
  $("code").setAttribute("aria-pressed", String(open));
  $("codePane").inert = !open;
  fitStage();
  if (!open) return;
  showView();
  if (editor || loading) return;
  loading = createBlocks($("blocks"), blocks, (steps, state) => {
    blocks = state;
    useProgram(steps);
  }).then((made) => { editor = made; }).catch(() => {
    loading = null;
    if (!typing) { typing = true; showView(); }
    note("The blocks could not load (no connection?), but you can still type the code here.", true);
  });
}
$("code").addEventListener("click", () => openCode(!document.querySelector(".cb").classList.contains("is-coding")));
$("codeShut").addEventListener("click", () => openCode(false));
$("viewBlocks").addEventListener("click", () => { typing = false; showView(); });
$("viewText").addEventListener("click", () => { typing = true; showView(); });
$("lang").value = lang;
$("lang").addEventListener("change", () => { lang = $("lang").value; showView(); if (theProject()?.uno) drawProjects(); });
/* typed code is read a moment after the typing stops: when it reads, it runs and the blocks follow */
let reading_ = 0;
$("script").addEventListener("input", () => {
  clearTimeout(reading_);
  reading_ = setTimeout(() => {
    try {
      const steps = LANGS[lang].read($("script").value);
      blocks = toBlocks(steps);
      editor?.load(blocks);
      useProgram(steps);
      told();
    } catch (e) {
      if (!(e instanceof CodeError)) throw e;
      note(`Line ${e.line}: ${e.message} Until it is fixed, the last working code runs.`, true);
    }
  }, 500);
});
$("script").addEventListener("keydown", (e) => {
  // Tab indents (Python needs it); Escape lets Tab move on again
  if (e.key === "Escape") return $("script").blur();
  if (e.key !== "Tab" || e.shiftKey) return;
  e.preventDefault();
  const t = $("script"), at = t.selectionStart;
  t.setRangeText(lang === "py" ? "    " : "  ", at, t.selectionEnd, "end");
  t.dispatchEvent(new Event("input"));
});

$("run").addEventListener("click", () => {
  running = !running;
  // a browser only lets a page make noise once a key has been pressed
  if (window.AudioContext) (audio ||= new AudioContext()).resume();
  if (running) startCode(); else stopCode();
  $("run").setAttribute("aria-pressed", String(running));
  face("run", running ? UI.pause : UI.play, running ? "Stop" : "Simulate");
  update();
});
$("clear").addEventListener("click", () => {
  if (parts.length && !confirm("Take every part off the board?")) return;
  parts = [];
  burnt = new Set();
  first = null;
  bench?.mark(null);
  update();
});
$("view").addEventListener("click", () => fitStage());

/* the tray shows the models themselves, but for these: drawn pictures (a flat socket shows only its side) */
const DRAWN_KEYS = ["lead", "cutter", "iron", "socket"];
const SAMPLES = () => allKeys().map((key, i) => {
  const type = key.dataset.tool;
  if (DRAWN_KEYS.includes(type)) return null; // drawn, not made in 3D
  if (FIXTURES[type]) return { key: i, fixture: type };
  if (straddles(type)) return { key: i, part: { ...newPart(type, "e12", `f${12 + STRADDLE[type](variantOf(key)) - 1}`, variantOf(key)), id: "sample" } };
  return { key: i, part: { ...newPart(type, "e12", `e${12 + (type === "wire" ? 3 : SPAN[type])}`, variantOf(key)), id: "sample" } };
});
/* Each key's picture is a saved file (img/tray/<name>.png, made by rendering the part
   once); one with no file yet is rendered here, as soon as the bench is up.
   ?fresh renders them all (to make the files again). */
const iconName = (key) => [key.dataset.tool, key.dataset.chip, key.dataset.colour, key.dataset.ohms].filter(Boolean).join("-");
async function paintTray() {
  const keys = allKeys(), fresh = new URLSearchParams(location.search).has("fresh");
  const missing = new Set();
  await Promise.all(keys.map((key, i) => new Promise((done) => {
    const img = key.querySelector("img");
    if (DRAWN_KEYS.includes(key.dataset.tool)) return done();
    if (fresh) { missing.add(i); return done(); }
    img.onload = () => done();
    img.onerror = () => { missing.add(i); done(); };
    img.src = `img/tray/${iconName(key)}.png`;
  })));
  const todo = SAMPLES().filter((s) => s && missing.has(s.key));
  if (todo.length) await bench.pictures(todo, (i, src) => { keys[i].querySelector("img").src = src; }); // each one as soon as it is ready
  document.body.dataset.trayPainted = "1";
}

/* ── the side rails: slid away behind their tabs, and back ───── */
const RAILS = "circuit-bench:rails";
const narrow = () => window.innerWidth < 760;

function fitStage() {
  const taken = (id) => {
    const rail = $(id);
    return rail.classList.contains("is-shut") ? 20 : rail.offsetWidth + 20;
  };
  bench?.frame({
    left: taken("parts"), right: taken("help"),
    top: $("message").offsetTop + $("message").offsetHeight + 8,
    bottom: $("actions").offsetHeight + 16 + ($("diagram").hidden ? 0 : $("diagram").offsetHeight + 8)
      + (document.querySelector(".cb").classList.contains("is-coding") ? $("codePane").offsetHeight : 0),
  });
}

function slide(id, away) {
  const rail = $(id);
  rail.classList.toggle("is-shut", away);
  const tab = rail.querySelector(".cb-rail__tab");
  const name = id === "parts" ? "parts" : "projects and challenges";
  tab.setAttribute("aria-expanded", String(!away));
  tab.setAttribute("aria-label", `${away ? "Bring back" : "Slide away"} the ${name}`);
  tab.dataset.tip = tab.getAttribute("aria-label");
  rail.querySelector(".pp-receipt").inert = away;
  if (!away && narrow()) {
    const other = id === "parts" ? "help" : "parts";
    if (!$(other).classList.contains("is-shut")) slide(other, true);
  }
  if (!narrow()) {
    try { localStorage.setItem(RAILS, JSON.stringify({ parts: $("parts").classList.contains("is-shut"), help: $("help").classList.contains("is-shut") })); } catch { /* not kept */ }
  }
  fitStage();
}

for (const id of ["parts", "help"]) {
  $(id).querySelector(".cb-rail__tab").addEventListener("click", () => slide(id, !$(id).classList.contains("is-shut")));
}

/* a key shows its picture only; the words are its tip */
function face(id, icon, name) {
  $(id).innerHTML = icon(24);
  $(id).setAttribute("aria-label", name);
  $(id).dataset.tip = name;
}
document.addEventListener("fullscreenchange", () => {
  const on = !!document.fullscreenElement;
  face("full", on ? UI.shrink : UI.expand, on ? "Leave full screen" : "Full screen");
});

$("full").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => say("This browser will not go full screen.", "warn"));
});

$("challenges").innerHTML = CHALLENGES.map((c) => `<li data-challenge="${c.id}">${c.title}</li>`).join("");
mountTooltips();
face("run", UI.play, "Simulate");
face("code", UI.cpu, "Code the controller");
face("viewBlocks", UI.puzzles, "Blocks");
face("viewText", UI.keyboard, "Type the code");
face("codeShut", UI.close, "Close the code");
face("drawing", UI.circuit, "Show the circuit diagram");
face("view", UI.recentre, "Look at the whole bench again");
face("clear", UI.trash, "Clear the board");
face("mine", UI.folder, "My projects");
face("full", UI.expand, "Full screen");
document.querySelector(".cb-back").innerHTML = UI.arrowLeft(22);
pick(null);
{
  let was = {};
  try { was = JSON.parse(localStorage.getItem(RAILS)) || {}; } catch { /* both open */ }
  slide("parts", !narrow() && !!was.parts);
  slide("help", narrow() || !!was.help);
}
update({ quiet: true });

const script = document.createElement("script");
script.src = BABYLON_URL;
script.onload = async () => {
  await document.fonts.ready; // the letters on the board are drawn once
  bench = createBench(canvas, window.BABYLON);
  settlePlugs();
  for (const f of fixtures) if (f.kind === "airer" && clash(f)) { const free = freeSpot("airer"); if (free) Object.assign(f, { dx: free.dx, dz: free.dz }); }
  bench.setFixtures(fixtures);
  bench.onTick(live);
  canvas.addEventListener("pointerdown", pointerDown);
  window.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", () => {
    const wasFixture = down?.fixture;
    if (down?.plug) bench.dropPlug();
    down = null; bench.hold(false); bench.preview(null); $("parts").classList.remove("is-home");
    if (wasFixture) update({ quiet: true });
  });
  $("loading").hidden = true;
  update({ quiet: true });
  if (fixtures.some((f) => PLUGS.includes(f.kind) && !f.plugged)) layPlugs();
  fitStage();
  {
    // a saved project has just been opened
    let name = null;
    try { name = sessionStorage.getItem("circuit-bench:opened"); sessionStorage.removeItem("circuit-bench:opened"); } catch { /* no matter */ }
    if (name) { savedAs = bare(); say(`"${name}" is open. Press Simulate to run it.`, "good"); }
  }
  await paintTray();
};
script.onerror = () => { $("loading").textContent = "The 3D bench could not load. Check your connection and reload."; };
document.head.appendChild(script);
