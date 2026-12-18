/* The Arduino projects: a build on the breadboard AND the sketch that runs it. No DOM
   here, so node can test it.

   Like circuit.js's PROJECTS, plus:
     uno     true: powered and driven by the controller board, no battery
     code    the sketch, as program.js's steps
     shot    the pins held still for its picture (tools/pjshots.mjs), where the sketch
             itself keeps changing them
   works(parts, burnt, pins, program) runs the LEARNER'S own sketch on the LEARNER'S own
   build, in fast-forward: it presses the button, covers the light sensor or wets the rain
   plate itself, and watches what the lights and the servo do. So any wiring and any sketch
   that does the job passes, whichever pins it uses. */
import { simulate, working, lit, setServos, askedServos, SERVO } from "./circuit.js";
import { run } from "../../shared/code/program.js";

/* ── running a sketch in fast-forward ──
   A pin that is read but joined to nothing drifts on a real board, high or low as it likes;
   the solver calls it 0 V. So a build is tried with a very weak pull on those pins, first up,
   then down (100 kΩ: the 10 kΩ of a real pull-down beats it easily): it must do its job both times. */
let drift = null;
const readPins = (steps) => steps.flatMap((s) => [...(s.type === "if" ? [s.pin] : []), ...["body", "then", "else"].flatMap((k) => (s[k] ? readPins(s[k]) : []))]);
const MOST = 6000; // steps: a sketch that never waits must not hold the page up
/** What the bench does over `seconds`: [{ t, d, leds, sound, angle }], one for each time
 *  anything changed. input(t) → the learner's parts as they are at time t is given by
 *  `feel`: { pick(part), set(value) → what changes on it, at(t) → value }. */
export function watch(bench, burnt, program, seconds, feel = null) {
  const parts = drift ? [...bench, ...[...new Set(readPins(program))].map((b) => ({ id: `drift:${b}`, type: "resistor", a: drift, b, ohms: 1e5 }))] : bench;
  const was = askedServos(), pins = {}, servos = {}, seen = new Map(), out = [];
  let t = 0;
  const look = () => {
    const v = feel ? feel.at(t) : null, key = JSON.stringify([v, pins, servos]);
    if (!seen.has(key)) {
      setServos(servos);
      const now = feel ? parts.map((p) => (feel.pick(p) ? { ...p, ...feel.set(v) } : p)) : parts;
      const res = simulate(now, burnt, pins);
      const arm = [...res.servos.values()].find((s) => s.angle != null && s.volts >= SERVO.min);
      const on = now.filter((p) => p.type === "led" && res.leds.get(p.id)?.current > 0.0005);
      seen.set(key, { high: res.high, short: res.short, ids: on.map((p) => p.id), leds: [...new Set(on.map((p) => p.colour || "red"))].sort().join(" "),
        any: lit(res).length > 0, sound: working(res, "buzzer").length > 0, angle: arm ? arm.angle : null, key });
    }
    return seen.get(key);
  };
  try {
    const going = run(program, pins, (pin) => look().high[pin], servos);
    for (let n = 0; n < MOST && t < seconds; n++) {
      const step = going.next(), s = look();
      if (s.short) return [];
      const d = step.done ? seconds - t : Math.max(0.02, step.value), last = out[out.length - 1];
      // a servo stays where it was last put
      const angle = s.angle ?? last?.angle ?? null;
      if (last && last.key === s.key) last.d += d;
      else out.push({ ...s, angle, t, d });
      if (step.done) break;
      t += d;
    }
  } finally { setServos(was); }
  return out;
}
/* the same question is asked many times a second while the bench runs: answer it once */
const answers = new Map();
const once = (id, ask) => (parts, burnt, pins, program = []) => {
  if (!program.length) return false;
  const key = JSON.stringify([parts.map(({ angle, wet, c, on, dark, ...p }) => p), [...burnt], program]), old = answers.get(id);
  if (old?.key === key) return old.ok;
  const seems = !!ask(parts, burnt, program);
  let ok = seems;
  try {
    for (drift of ["u5v", "ugnd"]) ok &&= !!ask(parts, burnt, program);
  } finally { drift = null; }
  answers.set(id, { key, ok, loose: seems && !ok });
  return ok;
};
/** the last build tried did its job only because nothing happened to push a floating pin */
export const floats = (id) => !!answers.get(id)?.loose;
const at = (list, t) => list.find((s) => t >= s.t && t < s.t + s.d) || list[list.length - 1];
/* what is showing, one thing after another: "green", "yellow", "red"... */
const turns = (list, f = (s) => s.leds) => list.map(f).filter((x, i, all) => i === 0 || x !== all[i - 1]);
const during = (from, to) => (t) => t >= from && t < to;
const press = (when) => ({ pick: (p) => p.type === "button" || p.type === "switch", set: (on) => ({ on }), at: when });
const shade = (when) => ({ pick: (p) => p.type === "ldr", set: (dark) => ({ dark }), at: when });
const soak = (when) => ({ pick: (p) => p.type === "rain", set: (v) => ({ wet: v ? 2 : 0 }), at: when });
const has = (parts, type) => parts.some((p) => p.type === type);

/* ── the builds ── GND feeds the front − rail and 5V the front + rail, as on a real one */
const W = (id, a, b) => ({ id, type: "wire", a, b });
const GND = W("g", "ugnd", "bn1"), FIVE = W("v", "u5v", "bp1");
/* an LED on a pin: the pin's wire, its resistor, the LED, and back to the − rail */
const lamp = (k, pin, colour, c) => [{ id: `R${k}`, type: "resistor", a: `b${c}`, b: `b${c + 4}`, ohms: 330 }, { id: `D${k}`, type: "led", a: `c${c + 4}`, b: `c${c + 5}`, colour },
  W(`p${k}`, `u${pin}`, `a${c}`), W(`n${k}`, `a${c + 5}`, `bn${c + 5}`)];
/* a push button: pressed, it joins its pin to 5 V; let go, the 10 kΩ holds the pin at 0 V */
const BUTTON = [{ id: "B", type: "button", a: "d2", b: "d4" }, { id: "R0", type: "resistor", a: "b4", b: "b8", ohms: 10000 },
  W("s1", "bp2", "a2"), W("s2", "a8", "bn8"), W("s3", "u5", "a4")];
const servoAt = (pin, c) => [{ id: "M", type: "servo", a: `d${c}`, b: `d${c + 2}` }, W("m1", `bn${c}`, `a${c}`), W("m2", `bp${c + 1}`, `a${c + 1}`), W("m3", `u${pin}`, `a${c + 2}`)];

/* ── the sketches ── */
const pin = (n, on) => ({ type: "set", pin: `u${n}`, on });
const on = (n) => pin(n, true), off = (n) => pin(n, false);
const wait = (s) => ({ type: "wait", s });
const turn = (n, angle) => ({ type: "servo", pin: `u${n}`, angle });
const repeat = (n, ...body) => ({ type: "repeat", n, body });
const forever = (...body) => ({ type: "forever", body });
const when = (n, then, other = []) => ({ type: "if", pin: `u${n}`, then, else: other });

/* ── the diagrams: the Arduino on the left, a row for each pin, GND down the right ── */
const P = (...path) => ({ path });
/* sense: the part between 5 V and pin 5. rows: [pin, part, part] or [pin, "servo"] */
function wiring(rows, sense = null) {
  const items = [], names = [], end = 10, ends = [];
  let y = 0;
  if (sense) {
    names.push(["5V", 0], ["5", 2.6]);
    items.push(P([0, 0], [1, 0]), P([1, 0], [2, 0]), { ...sense, a: [2, 0], b: [6, 0] }, { type: "resistor", ohms: 10000, a: [6, 0], b: [end, 0] }, P([0, 2.6], [6, 2.6], [6, 0]));
    ends.push(0);
    y = 5.8;
  }
  for (const [n, ...list] of rows) {
    names.push([n, y]);
    if (list[0] === "servo") {
      items.push(P([0, y], [4, y]), P([1, 0], [1, y - 0.9], [4, y - 0.9]), { type: "servo", box: [4, y - 1.5, 4, 2.1], pins: [["+", y - 0.9], ["S", y]] }, P([8, y], [end, y]));
    } else {
      items.push(P([0, y], [2, y]));
      list.forEach((it, i) => items.push({ ...it, a: [2 + i * 4, y], b: [6 + i * 4, y] }));
      if (list.length === 1) items.push(P([6, y], [end, y]));
    }
    ends.push(y);
    y += 3;
  }
  names.push(["GND", y - 0.6]);
  ends.slice(1).forEach((to, i) => items.push(P([end, ends[i]], [end, to])));
  items.push(P([end, ends[ends.length - 1]], [end, y - 0.6], [0, y - 0.6]));
  return [{ type: "uno", box: [-5.5, -1.4, 5.5, y + 2], pins: names }, ...items];
}
const R330 = { type: "resistor", ohms: 330 }, L = (colour) => ({ type: "led", colour });

export const ARDUINO = [
  {
    id: "blink", uno: true, title: "Blink",
    does: "The first sketch everybody writes. The Arduino switches pin 2 on, waits a second, switches it off, waits again, and does that for ever.",
    tryIt: "watch the LED: one second on, one second off. Then change a delay in the code and see it blink faster",
    draw: wiring([["2", R330, L("red")]]),
    parts: [...lamp(1, 2, "red", 4), GND],
    code: [forever(on(2), wait(1), off(2), wait(1))],
    shot: [on(2)],
    works: once("blink", (parts, burnt, program) => turns(watch(parts, burnt, program, 40), (s) => s.any).filter(Boolean).length >= 3),
  },
  {
    id: "traffic", uno: true, title: "Traffic lights",
    does: "Red, green, yellow and back to red, each for as long as the sketch says. Three pins, three LEDs, and never green and red together.",
    tryIt: "watch two full turns of the lights: green must always go through yellow before it gets to red",
    draw: wiring([["2", R330, L("red")], ["3", R330, L("yellow")], ["4", R330, L("green")]]),
    parts: [...lamp(1, 2, "red", 3), ...lamp(2, 3, "yellow", 12), ...lamp(3, 4, "green", 21), GND],
    code: [forever(on(2), wait(5), off(2), on(4), wait(5), off(4), on(3), wait(2), off(3))],
    shot: [on(2)],
    works: once("traffic", (parts, burnt, program) => {
      const seq = turns(watch(parts, burnt, program, 90).filter((s) => s.leds));
      const after = (colour, next) => seq.every((s, i) => s !== colour || i === seq.length - 1 || seq[i + 1] === next);
      return seq.filter((s) => s === "green").length >= 2 && !seq.some((s) => /green/.test(s) && s !== "green") && after("green", "yellow") && after("yellow", "red");
    }),
  },
  {
    id: "sos", uno: true, title: "An SOS beacon",
    does: "Three short, three long, three short: SOS in Morse code, flashed on an LED and beeped on a buzzer. A long is three times as long as a short.",
    tryIt: "look and listen: three short, three long, three short, then a rest",
    draw: wiring([["2", R330, L("red")], ["3", { type: "buzzer" }]]),
    parts: [...lamp(1, 2, "red", 3), { id: "Z", type: "buzzer", a: "d13", b: "d15" }, W("p2", "u3", "a13"), W("n2", "a15", "bn15"), GND],
    code: [forever(...[0.2, 0.6, 0.2].flatMap((s) => [repeat(3, on(2), on(3), wait(s), off(2), off(3), wait(0.2)), wait(0.4)]), wait(1.2))],
    shot: [on(2), on(3)],
    works: once("sos", (parts, burnt, program) => {
      if (!has(parts, "buzzer") || !has(parts, "led")) return false;
      // how long each flash that comes with a beep lasts
      const beeps = [];
      let going = false;
      for (const s of watch(parts, burnt, program, 60)) {
        const now = s.any && s.sound;
        if (now && going) beeps[beeps.length - 1] += s.d;
        else if (now) beeps.push(s.d);
        going = now;
      }
      return beeps.some((_, i) => {
        const nine = beeps.slice(i, i + 9), short = [...nine.slice(0, 3), ...nine.slice(6)], long = nine.slice(3, 6);
        return nine.length === 9 && Math.max(...short) * 2 <= Math.min(...long) + 0.01;
      });
    }),
  },
  {
    id: "binary", uno: true, title: "Count in binary",
    does: "Three LEDs count from 0 to 7 the way a computer does. The right one is worth 1, the middle one 2 and the left one 4: add up the ones that are lit.",
    tryIt: "count along: none lit is 0, the right one alone is 1, the middle one alone is 2, both of those 3, and all three make 7",
    draw: wiring([["4", R330, L("red")], ["3", R330, L("yellow")], ["2", R330, L("green")]]),
    parts: [...lamp(1, 4, "red", 3), ...lamp(2, 3, "yellow", 12), ...lamp(3, 2, "green", 21), GND],
    code: [forever(wait(1), on(2), wait(1), off(2), on(3), wait(1), on(2), wait(1), off(2), off(3), on(4), wait(1), on(2), wait(1), off(2), on(3), wait(1), on(2), wait(1), off(2), off(3), off(4))],
    shot: [on(2), on(4)],
    works: once("binary", (parts, burnt, program) => {
      const seen = turns(watch(parts, burnt, program, 120), (s) => s.ids.join()), ids = [...new Set(seen.flatMap((s) => s.split(",")))].filter(Boolean);
      if (ids.length !== 3) return false;
      // whichever LED the learner made the 1, the 2 and the 4
      return [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].some((worth) => {
        const n = seen.map((s) => ids.reduce((sum, id, i) => sum + (s.split(",").includes(id) ? 2 ** worth[i] : 0), 0));
        return n.some((_, i) => [0, 1, 2, 3, 4, 5, 6, 7].every((k) => n[i + k] === k));
      });
    }),
  },
  {
    id: "timerlight", uno: true, title: "A light that turns itself off",
    does: "Press the button and the light comes on; five seconds later it goes off by itself, like the lights on a hotel staircase. The 10 kΩ resistor holds the pin at 0 V until the button joins it to 5 V.",
    tryIt: "press the push button and let go: the LED stays lit, then goes off by itself",
    draw: wiring([["2", R330, L("yellow")]], { type: "button", note: "push" }),
    parts: [...BUTTON, ...lamp(1, 2, "yellow", 12), GND, FIVE],
    code: [forever(when(5, [on(2), wait(5), off(2)]))],
    works: once("timerlight", (parts, burnt, program) => {
      if (!has(parts, "button")) return false;
      const idle = watch(parts, burnt, program, 20, press(() => false)), used = watch(parts, burnt, program, 90, press(during(5, 5.6)));
      return idle.length > 0 && !idle.some((s) => s.any) && at(used, 7).any && !at(used, 89).any;
    }),
  },
  {
    id: "crossing", uno: true, title: "A pedestrian crossing",
    does: "The cars have green until somebody presses the button. Then the lights go to yellow, to red while people cross, and back to green. The sketch keeps asking pin 5 whether the button is pressed.",
    tryIt: "wait: the light stays green. Now press the push button, let go, and cross on red",
    draw: wiring([["2", R330, L("red")], ["3", R330, L("yellow")], ["4", R330, L("green")]], { type: "button", note: "push" }),
    parts: [...BUTTON, ...lamp(1, 2, "red", 11), ...lamp(2, 3, "yellow", 18), ...lamp(3, 4, "green", 25), GND, FIVE],
    code: [forever(on(4), when(5, [wait(1), off(4), on(3), wait(2), off(3), on(2), wait(5), off(2)]))],
    shot: [on(2)],
    works: once("crossing", (parts, burnt, program) => {
      if (!has(parts, "button")) return false;
      const idle = turns(watch(parts, burnt, program, 30, press(() => false)).filter((s) => s.leds && s.t + s.d > 1));
      const used = turns(watch(parts, burnt, program, 120, press(during(5, 5.6))).filter((s) => s.leds && s.t + s.d > 1));
      return idle.join() === "green" && used.join() === "green,yellow,red,green";
    }),
  },
  {
    id: "streetlamp", uno: true, title: "A street lamp",
    does: "It comes on when it gets dark, but waits three seconds first to be sure: a passing bird's shadow does not fool it. In the light the LDR lets 5 V through to pin 5; in the dark the 10 kΩ resistor pulls the pin down.",
    tryIt: "tap the LDR to cover it and count to three: the lamp comes on. Tap it again to let the light in",
    draw: wiring([["2", R330, L("yellow")]], { type: "ldr" }),
    parts: [{ id: "S", type: "ldr", a: "c3", b: "c4", dark: false }, { id: "R0", type: "resistor", a: "b4", b: "b8", ohms: 10000 }, W("s1", "bp3", "a3"), W("s2", "a8", "bn8"), W("s3", "u5", "a4"),
      ...lamp(1, 2, "yellow", 12), GND, FIVE],
    code: [forever(when(5, [off(2)], [wait(3), when(5, [], [on(2)])]))],
    shot: [on(2)],
    works: once("streetlamp", (parts, burnt, program) => {
      if (!has(parts, "ldr")) return false;
      const day = watch(parts, burnt, program, 20, shade(() => false)), bird = watch(parts, burnt, program, 30, shade(during(5, 6)));
      const night = watch(parts, burnt, program, 90, shade(during(5, 50)));
      return day.length > 0 && !day.some((s) => s.any) && !bird.some((s) => s.any) && at(night, 45).any && !at(night, 89).any;
    }),
  },
  {
    id: "barrier", uno: true, title: "A car park barrier",
    does: "Press the button and a servo lifts the arm, the light turns from red to green, and four seconds later it all goes back. A servo turns to the exact angle its pin asks for.",
    tryIt: "press the push button and let go: the arm swings to 90°, the green LED lights, and then it comes down again",
    draw: wiring([["3", "servo"], ["2", R330, L("red")], ["4", R330, L("green")]], { type: "button", note: "push" }),
    parts: [...BUTTON, ...lamp(1, 2, "red", 11), ...lamp(2, 4, "green", 18), ...servoAt(3, 26), GND, FIVE],
    code: [turn(3, 0), forever(on(2), when(5, [turn(3, 90), off(2), on(4), wait(4), off(4), on(2), turn(3, 0)]))],
    shot: [turn(3, 90), on(4)],
    works: once("barrier", (parts, burnt, program) => {
      if (!has(parts, "servo") || !has(parts, "button")) return false;
      const idle = watch(parts, burnt, program, 20, press(() => false)), used = watch(parts, burnt, program, 90, press(during(5, 5.6)));
      const shut = at(idle, 15), open = used.find((s) => s.t >= 5 && s.angle != null && Math.abs(s.angle - shut.angle) >= 45), end = used[used.length - 1];
      return shut?.angle != null && turns(idle.filter((s) => s.t > 1), (s) => s.angle).length <= 1 && shut.leds === "red"
        && !!open && open.d >= 0.5 && open.leds === "green" && end.angle === shut.angle && end.leds === "red";
    }),
  },
  {
    id: "rainwindow", uno: true, tools: ["shower", "dryer"], title: "A window that shuts in the rain",
    does: "A rain sensor and a servo. When the plate is soaked, pin 5 gets power and the servo turns the window shut; when it has dried, the window opens again. The blue LED says it is raining.",
    tryIt: "open the shower's tap over the rain plate, or tap the plate until it is soaked: the servo swings shut and the blue LED lights. Dry the plate and the window opens",
    draw: wiring([["3", "servo"], ["2", R330, L("blue")]], { type: "rain" }),
    parts: [{ id: "S", type: "rain", a: "a4", b: "a7", wet: 0 }, { id: "R0", type: "resistor", a: "d7", b: "d11", ohms: 10000 }, W("s1", "bp1", "d4"), W("s2", "a11", "bn11"), W("s3", "u5", "e7"),
      ...lamp(1, 2, "blue", 15), ...servoAt(3, 24), GND, W("v", "u5v", "bp10")],
    code: [forever(when(5, [turn(3, 0), on(2)], [turn(3, 90), off(2)]), wait(0.5))],
    works: once("rainwindow", (parts, burnt, program) => {
      if (!has(parts, "servo") || !has(parts, "rain")) return false;
      const list = watch(parts, burnt, program, 90, soak(during(10, 40))), dry = at(list, 9), wet = at(list, 39), after = at(list, 89);
      return dry?.angle != null && wet.angle != null && Math.abs(dry.angle - wet.angle) >= 45 && after.angle === dry.angle
        && !dry.any && wet.any && !after.any;
    }),
  },
];
