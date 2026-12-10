/* The circuit itself: which holes are joined, what current flows, and what to
   tell the child about it. No DOM and no 3D here, so node can test it.

   A bench is a list of parts: { id, type, a, b } where a and b are hole ids.
     "a5" … "j5"           the board: a–e of a column are joined, so are f–j
     "tp5" "tn5" "bp5" "bn5"  the long + and − strips, top and bottom
     "bat+" "bat-"         the battery's two posts
   LED: a is the + leg (anode). Switch: on = pressed. Resistor: ohms. */

export const COLS = 30;
export const VOLTS = 9;
const R_BATTERY = 1, R_WIRE = 0.01, LED_DROP = 2, R_LED = 10;
export const LED_MAX = 0.03; // amps; more than this and it burns out

export function nodeOf(hole) {
  if (hole === "bat+" || hole === "bat-") return hole;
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

function voltages(parts, on) {
  const index = new Map();
  const at = (node) => {
    if (node === "bat-") return -1;
    if (!index.has(node)) index.set(node, index.size);
    return index.get(node);
  };
  at("bat+");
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
  for (const p of parts) {
    const x = at(nodeOf(p.a)), y = at(nodeOf(p.b));
    if (p.type === "wire" || (p.type === "switch" && p.on)) join(x, y, 1 / R_WIRE);
    else if (p.type === "resistor") join(x, y, 1 / p.ohms);
    else if (p.type === "led" && on.has(p.id)) {
      join(x, y, 1 / R_LED);
      feed(x, LED_DROP / R_LED);
      feed(y, -LED_DROP / R_LED);
    }
  }
  const v = gauss(G, I);
  return (node) => (node === "bat-" ? 0 : v[index.get(node)] ?? 0);
}

/** One steady state. LEDs in `burnt` are broken (open). */
function steady(parts, burnt) {
  const leds = parts.filter((p) => p.type === "led" && !burnt.has(p.id));
  const on = new Set();
  let V;
  for (let pass = 0; pass < 24; pass++) {
    V = voltages(parts, on);
    let changed = false;
    // one change at a time, so two LEDs side by side cannot chase each other
    for (const p of leds) {
      const drop = V(nodeOf(p.a)) - V(nodeOf(p.b));
      const should = on.has(p.id) ? drop > LED_DROP : drop > LED_DROP + 1e-6;
      if (should === on.has(p.id)) continue;
      if (should) on.add(p.id); else on.delete(p.id);
      changed = true;
      break;
    }
    if (!changed) break;
  }
  const state = new Map();
  for (const p of parts.filter((q) => q.type === "led")) {
    const drop = V(nodeOf(p.a)) - V(nodeOf(p.b));
    const current = on.has(p.id) ? (drop - LED_DROP) / R_LED : 0;
    state.set(p.id, { current, reversed: drop < -0.5, burnt: burnt.has(p.id) });
  }
  return { leds: state, battery: (VOLTS - V("bat+")) / R_BATTERY };
}

/** Run the bench. Returns the state of every LED, the battery current, whether
 *  it is a short circuit, and the ids of LEDs that burnt out just now. */
export function simulate(parts, burnt = new Set()) {
  const broken = new Set(burnt);
  const fresh = [];
  let res = steady(parts, broken);
  for (;;) {
    // the one carrying the most goes first
    const worst = [...res.leds].filter(([, s]) => s.current > LED_MAX).sort((a, b) => b[1].current - a[1].current)[0];
    if (!worst) break;
    broken.add(worst[0]);
    fresh.push(worst[0]);
    res = steady(parts, broken);
  }
  return { ...res, burntNow: fresh, short: res.battery > 1 };
}

const lit = (res) => [...res.leds.values()].filter((s) => s.current > 0.0005);
const setSwitches = (parts, on) => parts.map((p) => (p.type === "switch" ? { ...p, on } : p));

/** What to tell the child: { tone: "good" | "warn" | "info", text }. */
export function explain(parts, res, burnt = new Set()) {
  const say = (tone, text) => ({ tone, text });
  if (res.short) return say("warn", "Short circuit! The current can go straight from + back to − with nothing in the way. Take that wire out: a real battery would get very hot.");
  if (res.burntNow.length || [...res.leds.keys()].some((id) => burnt.has(id))) {
    return say("warn", "The LED burnt out: far too much current went through it. Remove it, put in a new one, and give the current a resistor to pass through.");
  }
  const on = lit(res);
  if (on.length) {
    const ma = Math.max(...on.map((s) => s.current)) * 1000;
    return say("good", `It lights! ${ma.toFixed(0)} mA is going through the LED. ${ma < 9 ? "A big resistor lets only a little through, so it is dim." : "A smaller resistance would make it brighter, a bigger one dimmer."}`);
  }
  const wired = (post) => parts.some((p) => p.a === post || p.b === post);
  if (!wired("bat+") || !wired("bat-")) return say("info", "Start at the battery: run one wire from + and one from − to the board.");
  if (!res.leds.size) return say("info", "Now add an LED so you can see the electricity.");
  if (parts.some((p) => p.type === "switch" && !p.on)) {
    const closed = simulate(setSwitches(parts, true), burnt);
    if (lit(closed).length || closed.burntNow.length) return say("info", "The switch is off. Choose Move, then tap the switch to press it.");
  }
  if ([...res.leds.values()].some((s) => s.reversed)) return say("warn", "The LED is the wrong way round. It only lets current in at its + leg and out at its − leg.");
  return say("info", "No light yet. Follow the path with your finger: from + through every part and back to −. Where is the gap? Holes a to e in one column are joined, and so are f to j.");
}

export const CHALLENGES = [
  { id: "light", title: "Light the LED", met: (parts, res) => lit(res).length > 0 },
  {
    id: "switch", title: "Turn it on and off with a switch",
    met: (parts, res, burnt) => parts.some((p) => p.type === "switch")
      && lit(simulate(setSwitches(parts, true), burnt)).length > 0
      && lit(simulate(setSwitches(parts, false), burnt)).length === 0,
  },
  { id: "dim", title: "Make a dim light", met: (parts, res) => lit(res).length > 0 && lit(res).every((s) => s.current < 0.009) },
];
