/* The circuit itself: which holes are joined, what current flows, and what to
   tell the child about it. No DOM and no 3D here, so node can test it.

   A bench is a list of parts: { id, type, a, b } where a and b are hole ids.
     "a5" … "j5"           the board: a–e of a column are joined, so are f–j
     "tp5" "tn5" "bp5" "bn5"  the long + and − strips, top and bottom
     "bat+" "bat-"         the battery's two posts
     "u5v" "ugnd"          the controller board's 5 V and ground
     "u2" … "u5"           its pins, driven or read by the code
   LED, buzzer, diode: a is the + leg. Switch and button: on = pressed.
   Resistor and dimmer knob: ohms. LED: colour. Light sensor: dark = covered. */

export const COLS = 30;
export const VOLTS = 9;
const R_BATTERY = 1, R_WIRE = 0.01;
/* the one-way parts: the volts they use up before they let current by, then their resistance */
const LED_DROPS = { red: 2, yellow: 2.1, green: 2.2, blue: 3 };
const oneWay = (p) => (p.type === "led" ? [LED_DROPS[p.colour] || 2, 10]
  : p.type === "diode" ? [0.7, 1] : p.type === "buzzer" ? [1.5, 200] : null);
export const LDR = { light: 300, dark: 50000 };
const ohmsOf = (p) => (p.type === "resistor" || p.type === "knob" ? p.ohms
  : p.type === "lamp" ? 120 : p.type === "motor" ? 60 : p.type === "ldr" ? (p.dark ? LDR.dark : LDR.light) : null);
const closes = (p) => p.type === "wire" || ((p.type === "switch" || p.type === "button") && p.on);
const R_PIN = 25, PIN_VOLTS = 5, SIGNAL = ["u2", "u3", "u4", "u5"];
export const isPost = (hole) => hole.startsWith("bat") || hole.startsWith("u");
export const LED_MAX = 0.03; // amps; more than this and it burns out

export function nodeOf(hole) {
  if (isPost(hole)) return hole;
  const rail = /^([tb][pn])\d+$/.exec(hole);
  if (rail) return rail[1];
  const m = /^([a-j])(\d+)$/.exec(hole);
  return (m[1] <= "e" ? "B" : "T") + m[2];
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

function voltages(parts, on, pins) {
  const index = new Map();
  const at = (node) => {
    if (node === "bat-") return -1;
    if (!index.has(node)) index.set(node, index.size);
    return index.get(node);
  };
  at("bat+");
  at("u5v");
  at("ugnd");
  SIGNAL.forEach(at);
  for (const p of parts) { at(nodeOf(p.a)); at(nodeOf(p.b)); }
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

  join(at("bat+"), -1, 1 / R_BATTERY);
  feed(at("bat+"), VOLTS / R_BATTERY);
  // the controller: its 5 V, and each pin either driven by the code or listening
  const gnd = at("ugnd");
  const source = (x, volts, ohms) => {
    join(x, gnd, 1 / ohms);
    feed(x, volts / ohms);
    feed(gnd, -volts / ohms);
  };
  source(at("u5v"), PIN_VOLTS, 1);
  for (const pin of SIGNAL) {
    if (pin in pins) source(at(pin), pins[pin] ? PIN_VOLTS : 0, R_PIN);
    else join(at(pin), gnd, 1e-6);
  }
  for (const p of parts) {
    const x = at(nodeOf(p.a)), y = at(nodeOf(p.b));
    if (closes(p)) join(x, y, 1 / R_WIRE);
    else if (ohmsOf(p)) join(x, y, 1 / ohmsOf(p));
    else if (oneWay(p) && on.has(p.id)) {
      const [drop, r] = oneWay(p);
      join(x, y, 1 / r);
      feed(x, drop / r);
      feed(y, -drop / r);
    }
  }
  const v = gauss(G, I);
  return (node) => (node === "bat-" ? 0 : v[index.get(node)] ?? 0);
}

/** One steady state. LEDs in `burnt` are broken (open). */
function steady(parts, burnt, pins) {
  const valves = parts.filter((p) => oneWay(p) && !burnt.has(p.id));
  const on = new Set();
  let V;
  for (let pass = 0; pass < 32; pass++) {
    V = voltages(parts, on, pins);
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
    if (!changed) break;
  }
  const state = new Map(), loads = new Map();
  for (const p of parts) {
    const across = V(nodeOf(p.a)) - V(nodeOf(p.b));
    const valve = oneWay(p);
    const current = valve ? (on.has(p.id) ? (across - valve[0]) / valve[1] : 0) : ohmsOf(p) ? across / ohmsOf(p) : 0;
    if (p.type === "led") state.set(p.id, { current, reversed: across < -0.5, burnt: burnt.has(p.id) });
    else if (["lamp", "motor", "buzzer", "diode"].includes(p.type)) loads.set(p.id, { type: p.type, current, reversed: across < -0.5 });
  }
  const above = (post) => V(post) - V("ugnd");
  const supply = PIN_VOLTS - above("u5v"); // amps, through its 1 ohm
  const pinShort = SIGNAL.some((pin) => pins[pin] && (PIN_VOLTS - above(pin)) / R_PIN > 0.1);
  return {
    leds: state,
    loads,
    battery: (VOLTS - V("bat+")) / R_BATTERY,
    supply, pinShort,
    high: Object.fromEntries(SIGNAL.map((pin) => [pin, above(pin) > 2.5])),
  };
}

/** Run the bench. Returns the state of every LED, the battery current, whether
 *  it is a short circuit, and the ids of LEDs that burnt out just now. */
export function simulate(parts, burnt = new Set(), pins = {}) {
  const broken = new Set(burnt);
  const fresh = [];
  let res = steady(parts, broken, pins);
  for (;;) {
    // the one carrying the most goes first
    const worst = [...res.leds].filter(([, s]) => s.current > LED_MAX).sort((a, b) => b[1].current - a[1].current)[0];
    if (!worst) break;
    broken.add(worst[0]);
    fresh.push(worst[0]);
    res = steady(parts, broken, pins);
  }
  return { ...res, burntNow: fresh, short: res.battery > 1 || res.supply > 1 || res.pinShort };
}

const lit = (res) => [...res.leds.values()].filter((s) => s.current > 0.0005);
const isSwitch = (p) => p.type === "switch" || p.type === "button";
const setSwitches = (parts, on) => parts.map((p) => (isSwitch(p) ? { ...p, on } : p));
/** The loads of one kind that have enough current to do their job. */
export const working = (res, type) => [...res.loads.values()]
  .filter((l) => l.type === type && Math.abs(l.current) > (type === "motor" ? 0.02 : type === "lamp" ? 0.012 : 0.004));

/** What to tell the child: { tone: "good" | "warn" | "info", text }. */
export function explain(parts, res, burnt = new Set(), pins = {}) {
  const say = (tone, text) => ({ tone, text });
  if (res.short) return say("warn", "Short circuit! The current can go straight from + back to − with nothing in the way. Take that wire out: a real battery would get very hot.");
  if (res.burntNow.length || [...res.leds.keys()].some((id) => burnt.has(id))) {
    return say("warn", "The LED burnt out: far too much current went through it. Remove it, put in a new one, and give the current a resistor to pass through.");
  }
  const on = lit(res);
  if (on.length) {
    const ma = Math.max(...on.map((s) => s.current)) * 1000;
    return say("good", `It lights! ${ma.toFixed(0)} mA is going through the LED. ${ma < 7.5 ? "A big resistor lets only a little through, so it is dim." : "A smaller resistance would make it brighter, a bigger one dimmer."}`);
  }
  const doing = [["lamp", "The bulb glows"], ["motor", "The motor spins"], ["buzzer", "The buzzer sounds"]]
    .filter(([type]) => working(res, type).length).map(([, text]) => text);
  if (doing.length) return say("good", `${doing.join(". ")}! The current has a whole loop to go round.`);
  const wired = (post) => parts.some((p) => p.a === post || p.b === post);
  const battery = wired("bat+") && wired("bat-");
  const board = wired("ugnd") && ["u5v", ...SIGNAL].some(wired);
  if (!battery && !board) return say("info", "Start with power: wire + and − from the battery to the board, or a pin and GND from the controller.");
  if (!res.leds.size && ![...res.loads.values()].some((l) => l.type !== "diode")) return say("info", "Now add something that uses the electricity: an LED, a bulb, a buzzer or a motor.");
  if (parts.some((p) => isSwitch(p) && !p.on)) {
    const closed = simulate(setSwitches(parts, true), burnt, pins);
    if (lit(closed).length || closed.burntNow.length || ["lamp", "motor", "buzzer"].some((t) => working(closed, t).length)) {
      return say("info", parts.some((p) => p.type === "button") ? "Press and hold the button to close the gap." : "The switch is off. Tap it to press it.");
    }
  }
  if ([...res.loads.values()].some((l) => l.type === "buzzer" && l.reversed)) return say("warn", "The buzzer is the wrong way round. Its + leg goes toward the battery's +.");
  if ([...res.leds.values()].some((s) => s.reversed)) return say("warn", "The LED is the wrong way round. It only lets current in at its + leg and out at its − leg.");
  if (!battery && !wired("u5v") && !Object.values(pins).some(Boolean)) return say("info", "Your pin is off. The light comes on when your code turns it on.");
  return say("info", "No light yet. Follow the path with your finger: from + through every part and back to −. Where is the gap? Holes a to e in one column are joined, and so are f to j.");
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
];
