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
   "3/bat+", "4/u2". The code drives the same pins on every controller. */

export const COLS = 30;
export const VOLTS = 9;
const R_BATTERY = 1, R_WIRE = 0.01;
/* the one-way parts: the volts they use up before they let current by, then their resistance */
const LED_DROPS = { red: 2, yellow: 2.1, green: 2.2, blue: 3 };
const oneWay = (p) => (p.type === "led" ? [LED_DROPS[p.colour] || 2, 10]
  : p.type === "diode" ? [0.7, 1] : p.type === "buzzer" ? [1.5, 200] : null);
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
    : p.type === "ldr" ? (p.dark ? LDR.dark : LDR.light) : null));
const emfOf = (p, dyn) => (p.type === "motor" ? MOTOR.emf * (dyn.spins.get(p.id) || 0)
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
const meterOhms = (p) => (p.type in METERS ? METERS[p.type].ohms : p.type === "fuse" ? FUSE.ohms : null);
/** the hole a potentiometer's wiper sits in: half way between its two ends */
export function wiper(p) {
  const m = /^([a-z]+)(\d+)$/.exec(localOf(p.a)), n = /^([a-z]+)(\d+)$/.exec(localOf(p.b));
  return m && n ? inFx(fxOf(p.a), m[1] + Math.round((+m[2] + +n[2]) / 2)) : null;
}
const closes = (p) => p.type === "wire" || ((p.type === "switch" || p.type === "button") && p.on);
const R_PIN = 25, PIN_VOLTS = 5, SIGNAL = ["u2", "u3", "u4", "u5"];
/* which board, battery or controller a hole is on ("" for the first), and its name there */
export const fxOf = (hole) => { const i = hole.indexOf("/"); return i < 0 ? "" : hole.slice(0, i); };
export const localOf = (hole) => hole.slice(hole.indexOf("/") + 1);
export const inFx = (fx, local) => (fx ? `${fx}/${local}` : local);
export const isPost = (hole) => /^(bat|u)/.test(localOf(hole));
/** what a hole belongs to: "battery", "uno" or "board" */
export const kindOfHole = (hole) => (localOf(hole).startsWith("bat") ? "battery" : isPost(hole) ? "uno" : "board");
export const LED_MAX = 0.03; // amps; more than this and it burns out

export function nodeOf(hole) {
  if (isPost(hole)) return hole;
  const fx = fxOf(hole), h = localOf(hole);
  const rail = /^([tb][pn])\d+$/.exec(h);
  if (rail) return inFx(fx, rail[1]);
  const m = /^([a-j])(\d+)$/.exec(h);
  return inFx(fx, (m[1] <= "e" ? "B" : "T") + m[2]);
}

/* the batteries and controllers the parts are wired to; the first of each is always there */
function sources(parts) {
  const cells = new Set([""]), unos = new Set([""]);
  for (const p of parts) for (const h of [p.a, p.b]) if (isPost(h)) (kindOfHole(h) === "battery" ? cells : unos).add(fxOf(h));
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

function voltages(parts, on, pins, dyn) {
  const index = new Map();
  const at = (node) => {
    if (node === "bat-") return -1;
    if (!index.has(node)) index.set(node, index.size);
    return index.get(node);
  };
  const { cells, unos } = sources(parts);
  for (const fx of cells) { at(inFx(fx, "bat+")); at(inFx(fx, "bat-")); }
  for (const fx of unos) for (const pin of ["u5v", "ugnd", ...SIGNAL]) at(inFx(fx, pin));
  for (const p of parts) { at(nodeOf(p.a)); at(nodeOf(p.b)); if (p.type === "pot") at(nodeOf(wiper(p))); }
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
  // each battery: 9 V behind its own 1 ohm (the first one's − is the 0 V everything is measured from)
  for (const fx of cells) source(at(inFx(fx, "bat+")), at(inFx(fx, "bat-")), VOLTS, R_BATTERY);
  // each controller: its 5 V, and each pin either driven by the code or listening
  for (const fx of unos) {
    const gnd = at(inFx(fx, "ugnd"));
    source(at(inFx(fx, "u5v")), gnd, PIN_VOLTS, 1);
    for (const pin of SIGNAL) {
      if (pin in pins) source(at(inFx(fx, pin)), gnd, pins[pin] ? PIN_VOLTS : 0, R_PIN);
      else join(at(inFx(fx, pin)), gnd, 1e-6);
    }
  }
  for (const p of parts) {
    const x = at(nodeOf(p.a)), y = at(nodeOf(p.b));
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
function steady(all, burnt, pins, dyn) {
  const parts = all.filter((p) => !(p.type === "fuse" && burnt.has(p.id))); // a blown fuse is a gap
  const valves = parts.filter((p) => oneWay(p) && !burnt.has(p.id));
  const on = new Set();
  let V;
  for (let pass = 0; pass < 32; pass++) {
    V = voltages(parts, on, pins, dyn);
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
  const state = new Map(), loads = new Map(), meters = new Map(), fuses = new Map(), dmms = new Map();
  for (const p of parts) {
    const across = V(nodeOf(p.a)) - V(nodeOf(p.b));
    const valve = oneWay(p);
    const current = valve ? (on.has(p.id) ? (across - valve[0]) / valve[1] : 0)
      : ohmsOf(p, dyn) ? (across - emfOf(p, dyn)) / ohmsOf(p, dyn) : 0;
    if (p.type in METERS) meters.set(p.id, p.type === "voltmeter" ? across : current * METERS[p.type].scale);
    else if (p.type === "fuse") fuses.set(p.id, current);
    else if (p.type === "dmm") {
      const mode = p.mode || "V";
      dmms.set(p.id, mode === "V" ? across : mode === "mA" ? current * 1000
        : across >= DMM.test * 0.99999 ? Infinity : (across * DMM.ohms.ohm) / (DMM.test - across));
    }
    if (p.type === "led") state.set(p.id, { current, reversed: across < -0.5, burnt: burnt.has(p.id) });
    else if (["lamp", "motor", "buzzer", "diode"].includes(p.type)) {
      loads.set(p.id, { type: p.type, current, reversed: across < -0.5, heat: dyn.temps.get(p.id) ?? 0, spin: dyn.spins.get(p.id) || 0 });
    }
  }
  const above = (fx, pin) => V(inFx(fx, pin)) - V(inFx(fx, "ugnd"));
  const supply = Math.max(...V.unos.map((fx) => PIN_VOLTS - above(fx, "u5v"))); // amps, through its 1 ohm
  const pinShort = V.unos.some((fx) => SIGNAL.some((pin) => pins[pin] && (PIN_VOLTS - above(fx, pin)) / R_PIN > 0.1));
  return {
    leds: state,
    loads, meters, fuses, dmms,
    // the hardest-worked battery
    battery: Math.max(...V.cells.map((fx) => (VOLTS - (V(inFx(fx, "bat+")) - V(inFx(fx, "bat-")))) / R_BATTERY)),
    supply, pinShort,
    high: Object.fromEntries(SIGNAL.map((pin) => [pin, V.unos.some((fx) => above(fx, pin) > 2.5)])),
  };
}

/* How hot each bulb and how fast each motor, a short time `dt` later. */
export function step(parts, res, dyn, dt) {
  let moving = false;
  const temps = new Map(dyn.temps), spins = new Map(dyn.spins);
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
  return { dyn: { temps, spins }, moving };
}

function motorStep(s, amps, dt) {
  if (Math.abs(s) < 0.02 && Math.abs(amps) < MOTOR.start) return 0; // too little to get it going
  const turning = Math.sign(s || amps);
  const next = s + dt * (MOTOR.push * amps - MOTOR.drag * s - MOTOR.rub * turning);
  return Math.sign(next) !== turning && Math.abs(MOTOR.push * amps) < MOTOR.rub ? 0 : next;
}

/** Where every bulb and motor ends up if the bench is left as it is. */
export function settle(parts, burnt = new Set(), pins = {}) {
  let dyn = { temps: new Map(), spins: new Map() };
  if (!parts.some((p) => p.type === "lamp" || p.type === "motor")) return dyn;
  for (let k = 0; k < 600; k++) {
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
    const fuse = [...res.fuses].filter(([, a]) => Math.abs(a) > FUSE.blows).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    const worst = fuse || [...res.leds].filter(([, s]) => s.current > LED_MAX).sort((a, b) => b[1].current - a[1].current)[0];
    if (!worst) break;
    broken.add(worst[0]);
    fresh.push(worst[0]);
    res = steady(parts, broken, pins, dyn);
  }
  return { ...res, burntNow: fresh, short: res.battery > 1 || res.supply > 1 || res.pinShort };
}

const lit = (res) => [...res.leds.values()].filter((s) => s.current > 0.0005);
const isSwitch = (p) => p.type === "switch" || p.type === "button";
const setSwitches = (parts, on) => parts.map((p) => (isSwitch(p) ? { ...p, on } : p));
/** The loads of one kind that have enough current to do their job. */
export const working = (res, type) => [...res.loads.values()]
  .filter((l) => l.type === type && (type === "motor" ? Math.abs(l.spin) > 0.1 : type === "lamp" ? l.heat > 0.4 : Math.abs(l.current) > 0.004));

/** What to tell the child: { tone: "good" | "warn" | "info", text }. */
export function explain(parts, res, burnt = new Set(), pins = {}) {
  const say = (tone, text) => ({ tone, text });
  const fuseGone = parts.some((p) => p.type === "fuse" && (burnt.has(p.id) || res.burntNow.includes(p.id)));
  if (res.short && parts.some((p) => p.type === "dmm" && p.mode === "mA" && Math.abs(res.dmms.get(p.id) || 0) > 1000)) {
    return say("warn", "Short circuit through the multimeter! On mA it has almost no resistance, so it must go in the path of the current (in series). To measure volts, turn its dial to V first.");
  }
  if (res.short && parts.some((p) => p.type === "ammeter" && Math.abs(res.meters.get(p.id) || 0) > 1000)) {
    return say("warn", "Short circuit through the ammeter! An ammeter has almost no resistance, so it goes in the path of the current (in series), never straight across the battery or across a part. To measure volts across something, use the voltmeter.");
  }
  if (res.short) return say("warn", "Short circuit! The current can go straight from + back to − with nothing in the way. Take that wire out: a real battery would get very hot.");
  if (fuseGone) return say("warn", "The fuse blew! Far more current than 1 amp tried to go through it, so its thin wire melted and opened the circuit before anything else could get hot. Find the short, then tap the fuse to fit a new one.");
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
  const wired = (post) => parts.some((p) => localOf(p.a) === post || localOf(p.b) === post);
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
  const weak = (type) => [...res.loads.values()].some((l) => l.type === type && Math.abs(l.current) > 0.004);
  if (weak("lamp")) return say("info", "Current is going round, but too little to heat the filament until it glows. A bulb needs far more current than an LED: try a smaller resistor, or none.");
  if (weak("motor")) return say("info", "Current is going round, but too little to start the motor turning: it only hums. Try a smaller resistor, or none.");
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
  { id: "volts", title: "Measure the volts across a part with the voltmeter", met: (parts, res) => [...res.meters].some(([id, v]) => parts.find((p) => p.id === id)?.type === "voltmeter" && v > 0.5)
    || [...res.dmms].some(([id, v]) => parts.find((p) => p.id === id)?.mode === "V" && v > 0.5) },
  { id: "amps", title: "Measure the current with an ammeter in series", met: (parts, res) => !res.short && [...res.meters].some(([id, v]) => parts.find((p) => p.id === id)?.type === "ammeter" && v > 1) },
  { id: "ohms", title: "Measure a resistor's resistance with the multimeter on Ω", met: (parts, res) => [...res.dmms].some(([id, v]) => parts.find((p) => p.id === id)?.mode === "ohm" && Number.isFinite(v) && v > 50) },
  { id: "half", title: "Turn a potentiometer until the voltmeter reads half the battery", met: (parts, res) => parts.some((p) => p.type === "pot") && [...res.meters].some(([id, v]) => parts.find((p) => p.id === id)?.type === "voltmeter" && v > 4 && v < 5) },
];
