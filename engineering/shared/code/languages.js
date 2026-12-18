/* The controller's program written out as real code, and real code read back in.

   A program is program.js's list of steps. Each language here can WRITE a program
   and READ one: so a learner can build with blocks and see the code, or type the
   code and see the blocks. Reading takes the same few things the blocks can say
   (turn a pin on or off, wait, repeat, forever, if a pin gets power, turn a servo);
   anything else is pointed at by its line number. No DOM here, so node can test it.

   - Arduino: the language every Arduino board is programmed in, which is C++ with
     Arduino's own functions (digitalWrite, delay...).
   - MicroPython: Python made small enough for a microcontroller (ESP32, Raspberry Pi Pico).
   - JavaScript: as Espruino boards run it. An Uno cannot run Python or JavaScript;
     those two are for the boards that can. */
import { toArduino } from "./program.js";

export class CodeError extends Error {
  constructor(line, message) { super(message); this.line = line; }
}

/* What a board offers the code. uno: the Circuit Bench's Arduino, pins 2 to 5 both ways.
   motors: the Maker Workshop's robot board for grades 10 to 12, which is told which pins to power:
   2 and 3 drive the left motor (forward, back), 4 and 5 the right one, and 6 reads the front sensor.
   moves: the same board for grades 7 to 9, told where to go: forward, back, left, right, wall ahead. */
export const KITS = {
  uno: { outs: [2, 3, 4, 5], ins: [2, 3, 4, 5], servo: true },
  motors: { outs: [2, 3, 4, 5], ins: [6], board: "robot" },
  moves: { moves: true, board: "robot" },
};
const kitOf = (kit) => (typeof kit === "string" ? KITS[kit] : kit) || KITS.uno;
const PIN = (n, line, kit = KITS.uno, role = "any") => {
  const k = +n, outs = kit.outs || [], ins = kit.ins || [];
  if (kit.board === "robot") {
    if (![...outs, ...ins].includes(k)) throw new CodeError(line, `The robot board has pins 2 and 3 for the left motor, 4 and 5 for the right one, and 6 for the front sensor, not ${n}.`);
    if (role === "out" && !outs.includes(k)) throw new CodeError(line, `Pin ${k} is the front sensor: it can be read, not turned on.`);
    if (role === "in" && !ins.includes(k)) throw new CodeError(line, `Pins 2 to 5 drive the motors. The pin to read is 6, the front sensor.`);
  } else if (!(k >= 2 && k <= 5)) throw new CodeError(line, `The bench's controller has pins 2, 3, 4 and 5, not ${n}.`);
  return `u${k}`;
};
const ON = (word) => ["HIGH", "1", "true", "True"].includes(word);
const walk = (steps, fn) => steps.forEach((s) => { fn(s); for (const k of ["body", "then", "else"]) if (s[k]) walk(s[k], fn); });
const num = (n) => String(+(+n).toFixed(3));
/* nothing after a forever loop ever runs */
const tidy = (steps) => {
  const at = steps.findIndex((s) => s.type === "forever");
  return at < 0 ? steps : steps.slice(0, at + 1);
};

/* ── the C-like ones (Arduino C++, JavaScript): statements, braces and semicolons ── */
function readBraces(text, rules, kit = KITS.uno) {
  // comments out, but kept as spaces so every index stays on its line
  const src = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));
  let i = 0;
  const lineAt = (k) => src.slice(0, k).split("\n").length;
  const gap = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const take = (re) => { re.lastIndex = i; const m = re.exec(src); if (m) i = re.lastIndex; return m; };
  const ctx = { line: () => lineAt(i), take, gap, block: null, names: new Map(), kit };
  function statement(list) {
    gap();
    const at = i;
    for (const r of rules) {
      const m = take(r.re);
      if (m) { r.do(m, list, ctx, lineAt(at)); return; }
    }
    const shown = src.slice(at).split("\n")[0].trim();
    throw new CodeError(lineAt(at), `The bench cannot run this yet: ${shown.length > 40 ? shown.slice(0, 40) + "..." : shown}`);
  }
  ctx.block = () => {
    const list = [], from = i;
    for (;;) {
      gap();
      if (i >= src.length) throw new CodeError(lineAt(from), "A { here is never closed with a }.");
      if (src[i] === "}") { i++; return list; }
      statement(list);
    }
  };
  const list = [];
  for (;;) {
    gap();
    if (i >= src.length) return tidy(list);
    if (src[i] === "}") throw new CodeError(lineAt(i), "This } closes nothing.");
    statement(list);
  }
}
const y = (s) => new RegExp(s, "y");
const S = "\\s*";
const FOR = (decl) => y(`for${S}\\(${S}(?:(?:${decl})\\s+)?(\\w+)${S}=${S}0${S};${S}\\1${S}<${S}(\\d+)${S};${S}(?:\\1${S}\\+\\+|\\+\\+${S}\\1|\\1${S}\\+=${S}1)${S}\\)${S}\\{`);
const IF = (pin) => y(`if${S}\\(${S}(!${S})?digitalRead${S}\\(${S}${pin}${S}\\)${S}(?:={2,3}${S}(HIGH|LOW|1|0|true|false)${S})?\\)${S}\\{`);
function ifRule(m, list, ctx, line) {
  let then = ctx.block(), other = [];
  if (ctx.take(y(`${S}else${S}\\{`))) other = ctx.block();
  // "if it reads LOW" (or "if not") is the same as the blocks' if with the two halves swapped
  if (!!m[1] !== (m[3] !== undefined && !ON(m[3]))) [then, other] = [other, then];
  list.push({ type: "if", pin: PIN(m[2], line, ctx.kit, "in"), then, else: other });
}
const repeatRule = (m, list, ctx) => list.push({ type: "repeat", n: +m[2], body: ctx.block() });
const foreverRule = (m, list, ctx) => list.push({ type: "forever", body: ctx.block() });
const skip = () => {};

const ARDUINO_RULES = [
  { re: y("#include\\s*<[^>\\n]*>"), do: skip },
  { re: y(`Servo${S}\\w+${S};`), do: skip },
  { re: y(`void${S}setup${S}\\(${S}\\)${S}\\{`), do: (m, list, ctx) => list.push(...ctx.block()) },
  { re: y(`void${S}loop${S}\\(${S}\\)${S}\\{`), do: (m, list, ctx) => { const body = ctx.block(); if (body.length) list.push({ type: "forever", body }); } },
  { re: y(`pinMode${S}\\(${S}\\d+${S},${S}\\w+${S}\\)${S};`), do: skip },
  { re: y(`(\\w+)\\.attach${S}\\(${S}(\\d+)${S}\\)${S};`), do: (m, list, ctx, line) => ctx.names.set(m[1], PIN(m[2], line, ctx.kit, "out")) },
  { re: y(`digitalWrite${S}\\(${S}(\\d+)${S},${S}(HIGH|LOW|1|0|true|false)${S}\\)${S};`), do: (m, list, ctx, line) => list.push({ type: "set", pin: PIN(m[1], line, ctx.kit, "out"), on: ON(m[2]) }) },
  { re: y(`delay${S}\\(${S}(\\d+(?:\\.\\d+)?)${S}\\)${S};`), do: (m, list) => list.push({ type: "wait", s: +m[1] / 1000 }) },
  {
    re: y(`(\\w+)\\.write${S}\\(${S}(\\d+)${S}\\)${S};`),
    do: (m, list, ctx, line) => {
      const pin = ctx.names.get(m[1]) || (/\d+$/.exec(m[1]) ? PIN(/\d+$/.exec(m[1])[0], line, ctx.kit, "out") : null);
      if (!pin) throw new CodeError(line, `${m[1]} is not attached to a pin: write ${m[1]}.attach(3); in setup first.`);
      list.push({ type: "servo", pin, angle: Math.min(180, +m[2]) });
    },
  },
  { re: FOR("int"), do: repeatRule },
  { re: y(`while${S}\\(${S}(?:true|1)${S}\\)${S}\\{`), do: foreverRule },
  { re: IF("(\\d+)"), do: ifRule },
];

const JS_RULES = [
  { re: y(`(?:const|let|var)\\s+(?:sleep|servo)${S}=[^;\\n]*;?`), do: skip },
  { re: y(`async\\s+function\\s+main${S}\\(${S}\\)${S}\\{`), do: (m, list, ctx) => list.push(...ctx.block()) },
  { re: y(`main${S}\\(${S}\\)${S};?`), do: skip },
  { re: y(`pinMode${S}\\(${S}D?\\d+${S},${S}["'][\\w-]+["']${S}\\)${S};?`), do: skip },
  { re: y(`digitalWrite${S}\\(${S}D?(\\d+)${S},${S}(HIGH|LOW|1|0|true|false)${S}\\)${S};?`), do: (m, list, ctx, line) => list.push({ type: "set", pin: PIN(m[1], line, ctx.kit, "out"), on: ON(m[2]) }) },
  { re: y(`await\\s+sleep${S}\\(${S}(\\d+(?:\\.\\d+)?)${S}\\)${S};?`), do: (m, list) => list.push({ type: "wait", s: +m[1] / 1000 }) },
  { re: y(`servo${S}\\(${S}D?(\\d+)${S},${S}(\\d+)${S}\\)${S};?`), do: (m, list, ctx, line) => list.push({ type: "servo", pin: PIN(m[1], line, ctx.kit, "out"), angle: Math.min(180, +m[2]) }) },
  { re: FOR("let|var"), do: repeatRule },
  { re: y(`while${S}\\(${S}(?:true|1)${S}\\)${S}\\{`), do: foreverRule },
  { re: IF("D?(\\d+)"), do: ifRule },
];

/* ── the robot told where to go (grades 7 to 9): forward(2); left(); if (wallAhead()) {...} ── */
const MOVE = { forward: "F", back: "B", backward: "B", left: "L", right: "R" };
const SENSE = `(!${S})?(?:robot\\.)?wallAhead${S}\\(${S}\\)`;
const MOVES_RULES = (js) => [
  ...(js ? [{ re: y(`(?:import|const|let|var)\\b[^;\\n]*;?`), do: skip }, { re: y(`async\\s+function\\s+main${S}\\(${S}\\)${S}\\{`), do: (m, list, ctx) => list.push(...ctx.block()) }, { re: y(`main${S}\\(${S}\\)${S};?`), do: skip }]
    : [{ re: y("#include\\s*<[^>\\n]*>"), do: skip }, { re: y(`void${S}setup${S}\\(${S}\\)${S}\\{`), do: (m, list, ctx) => list.push(...ctx.block()) }, { re: y(`void${S}loop${S}\\(${S}\\)${S}\\{`), do: (m, list, ctx) => { const body = ctx.block(); if (body.length) list.push({ type: "forever", body }); } }]),
  { re: y(`(?:await\\s+)?(?:robot\\.)?(forward|backward|back|left|right)${S}\\(${S}(\\d*)${S}\\)${S}${js ? ";?" : ";"}`), do: (m, list) => list.push({ type: "move", k: MOVE[m[1]], n: m[2] ? Math.max(1, +m[2]) : 1 }) },
  { re: y(js ? `await\\s+sleep${S}\\(${S}(\\d+(?:\\.\\d+)?)${S}\\)${S};?` : `delay${S}\\(${S}(\\d+(?:\\.\\d+)?)${S}\\)${S};`), do: (m, list) => list.push({ type: "wait", s: +m[1] / 1000 }) },
  { re: y(`if${S}\\(${S}${SENSE}${S}\\)${S}\\{`), do: (m, list, ctx) => { const then = ctx.block(); let other = []; if (ctx.take(y(`${S}else${S}\\{`))) other = ctx.block(); list.push({ type: "if", sense: "wall", not: !!m[1], then, else: other }); } },
  { re: y(`while${S}\\(${S}${SENSE}${S}\\)${S}\\{`), do: (m, list, ctx) => list.push({ type: "while", sense: "wall", not: !!m[1], body: ctx.block() }) },
  { re: FOR(js ? "let|var" : "int"), do: repeatRule },
  { re: y(`while${S}\\(${S}(?:true|1)${S}\\)${S}\\{`), do: foreverRule },
];
const WORD = { F: "forward", B: "back", L: "left", R: "right" };
const moveCall = (s, py = false) => `${WORD[s.k]}(${s.k === "F" || s.k === "B" || s.n > 1 ? s.n || 1 : ""})`;
const wallTest = (s, py) => (py ? `${s.not ? "not " : ""}wall_ahead()` : `${s.not ? "!" : ""}wallAhead()`);
function movesBraces(steps, js) {
  let depth = 0;
  const lines = (list, pad) => list.flatMap((s) => {
    if (s.type === "move") return [`${pad}${js ? "await " : ""}${moveCall(s)};`];
    if (s.type === "wait") return [`${pad}${js ? "await sleep" : "delay"}(${Math.round(s.s * 1000)});`];
    if (s.type === "repeat") {
      const i = "ijkmn"[depth++ % 5], body = lines(s.body, `${pad}  `);
      depth--;
      return [`${pad}for (${js ? "let" : "int"} ${i} = 0; ${i} < ${s.n}; ${i}++) {`, ...body, `${pad}}`];
    }
    if (s.type === "if") return [`${pad}if (${wallTest(s)}) {`, ...lines(s.then, `${pad}  `), ...(s.else.length ? [`${pad}} else {`, ...lines(s.else, `${pad}  `)] : []), `${pad}}`];
    if (s.type === "while") return [`${pad}while (${wallTest(s)}) {`, ...lines(s.body, `${pad}  `), `${pad}}`];
    return [`${pad}while (true) {`, ...lines(s.body, `${pad}  `), `${pad}}`];
  });
  if (js) return ["// JavaScript for the robot board. Its own functions: forward, back, left, right and wallAhead", "", "async function main() {", ...lines(steps, "  "), "}", "main();"].join("\n");
  const at = steps.findIndex((s) => s.type === "forever"), once = at < 0 ? steps : steps.slice(0, at);
  return ["#include <Robot.h> // the robot board's own functions: forward, back, left, right and wallAhead", "", "void setup() {", ...lines(once, "  "), "}", "", "void loop() {", ...(at < 0 ? [] : lines(steps[at].body, "  ")), "}"].join("\n");
}
function movesPython(steps) {
  const lines = (list, pad) => {
    const got = list.flatMap((s) => {
      if (s.type === "move") return [`${pad}${moveCall(s, true)}`];
      if (s.type === "wait") return [`${pad}sleep(${num(s.s)})`];
      if (s.type === "repeat") return [`${pad}for i in range(${s.n}):`, ...lines(s.body, `${pad}    `)];
      if (s.type === "if") return [`${pad}if ${wallTest(s, true)}:`, ...lines(s.then, `${pad}    `), ...(s.else.length ? [`${pad}else:`, ...lines(s.else, `${pad}    `)] : [])];
      if (s.type === "while") return [`${pad}while ${wallTest(s, true)}:`, ...lines(s.body, `${pad}    `)];
      return [`${pad}while True:`, ...lines(s.body, `${pad}    `)];
    });
    return got.length ? got : [`${pad}pass`];
  };
  let waits = false;
  walk(steps, (s) => { if (s.type === "wait") waits = true; });
  return ["# Python for the robot board, with its own module of moves", "from robot import forward, back, left, right, wall_ahead", ...(waits ? ["from time import sleep"] : []), "", ...(steps.length ? lines(steps, "") : [])].join("\n");
}

/* ── JavaScript, written the way an Espruino board runs it ── */
function toJs(steps) {
  const out = new Set();
  walk(steps, (s) => { if (s.type === "set") out.add(s.pin.slice(1)); });
  let depth = 0;
  const lines = (list, pad) => list.flatMap((s) => {
    if (s.type === "set") return [`${pad}digitalWrite(D${s.pin.slice(1)}, ${s.on ? 1 : 0});`];
    if (s.type === "wait") return [`${pad}await sleep(${Math.round(s.s * 1000)});`];
    if (s.type === "servo") return [`${pad}servo(D${s.pin.slice(1)}, ${s.angle});`];
    if (s.type === "repeat") {
      const i = "ijkmn"[depth++ % 5];
      const body = lines(s.body, `${pad}  `);
      depth--;
      return [`${pad}for (let ${i} = 0; ${i} < ${s.n}; ${i}++) {`, ...body, `${pad}}`];
    }
    if (s.type === "if") {
      const other = s.else.length ? [`${pad}} else {`, ...lines(s.else, `${pad}  `)] : [];
      return [`${pad}if (digitalRead(D${s.pin.slice(1)})) {`, ...lines(s.then, `${pad}  `), ...other, `${pad}}`];
    }
    return [`${pad}while (true) {`, ...lines(s.body, `${pad}  `), `${pad}}`];
  });
  return [
    "// JavaScript, as an Espruino board runs it: its pins are D2 to D5",
    "const sleep = (ms) => new Promise((done) => setTimeout(done, ms));",
    "const servo = (pin, angle) => analogWrite(pin, (1 + angle / 180) / 20, { freq: 50 });",
    "",
    "async function main() {",
    ...[...out].map((p) => `  pinMode(D${p}, "output");`),
    ...lines(steps, "  "),
    "}",
    "main();",
  ].join("\n");
}

/* ── MicroPython: lines, and indentation for what is inside what ── */
function toPython(steps) {
  const out = new Set(), input = new Set(), arms = new Set();
  walk(steps, (s) => {
    if (s.type === "set") out.add(s.pin.slice(1));
    if (s.type === "if") input.add(s.pin.slice(1));
    if (s.type === "servo") arms.add(s.pin.slice(1));
  });
  const lines = (list, pad) => {
    const got = list.flatMap((s) => {
      if (s.type === "set") return [`${pad}pin${s.pin.slice(1)}.${s.on ? "on" : "off"}()`];
      if (s.type === "wait") return [`${pad}sleep(${num(s.s)})`];
      if (s.type === "servo") return [`${pad}turn(servo${s.pin.slice(1)}, ${s.angle})`];
      if (s.type === "repeat") return [`${pad}for i in range(${s.n}):`, ...lines(s.body, `${pad}    `)];
      if (s.type === "if") {
        const other = s.else.length ? [`${pad}else:`, ...lines(s.else, `${pad}    `)] : [];
        return [`${pad}if pin${s.pin.slice(1)}.value():`, ...lines(s.then, `${pad}    `), ...other];
      }
      return [`${pad}while True:`, ...lines(s.body, `${pad}    `)];
    });
    return got.length ? got : [`${pad}pass`];
  };
  const head = [
    "# MicroPython, for a board that runs it (an ESP32 or a Raspberry Pi Pico)",
    arms.size ? "from machine import Pin, PWM" : "from machine import Pin",
    "from time import sleep",
    "",
    ...[...out].map((p) => `pin${p} = Pin(${p}, Pin.OUT)`),
    ...[...input].filter((p) => !out.has(p)).map((p) => `pin${p} = Pin(${p}, Pin.IN)`),
    ...[...arms].map((p) => `servo${p} = PWM(Pin(${p}), freq=50)`),
  ];
  const helper = arms.size ? ["", "def turn(servo, angle):", "    servo.duty_ns(1000000 + angle * 1000000 // 180)"] : [];
  return [...head, ...helper, "", ...(steps.length ? lines(steps, "") : [])].join("\n");
}

function readPython(text, kit = KITS.uno) {
  const rows = [];
  text.split("\n").forEach((raw, k) => {
    const code = raw.replace(/#.*$/, "").replace(/\s+$/, "");
    if (!code.trim()) return;
    if (/\t/.test(code.match(/^\s*/)[0])) throw new CodeError(k + 1, "Indent with spaces, not tabs.");
    rows.push({ pad: code.length - code.trimStart().length, text: code.trim(), line: k + 1 });
  });
  const pins = new Map(), arms = new Map();
  let i = 0;
  const pinOf = (name, line) => {
    if (pins.has(name)) return pins.get(name);
    throw new CodeError(line, `${name} is not a pin yet: write ${name} = Pin(2, Pin.OUT) above it.`);
  };
  function body(parent) {
    if (i >= rows.length || rows[i].pad <= parent.pad) throw new CodeError(parent.line, "The line after a : must be indented, to show it is inside.");
    return block(rows[i].pad);
  }
  function block(pad) {
    const list = [];
    while (i < rows.length && rows[i].pad >= pad) {
      const row = rows[i];
      if (row.pad > pad) throw new CodeError(row.line, "This line is indented more than the one before it.");
      i++;
      const t = row.text, line = row.line;
      let m;
      if (/^(from\s+\S+\s+)?import\s+.+$/.test(t) || t === "pass") continue;
      if ((m = /^def\s+(\w+)\s*\(.*\)\s*:$/.exec(t))) {
        if (m[1] !== "turn") throw new CodeError(line, "The bench only knows the turn(servo, angle) function.");
        while (i < rows.length && rows[i].pad > row.pad) i++; // its body is the bench's own
        continue;
      }
      if (kit.moves) {
        if ((m = /^(?:robot\.)?(forward|backward|back|left|right)\(\s*(\d*)\s*\)$/.exec(t))) { list.push({ type: "move", k: MOVE[m[1]], n: m[2] ? Math.max(1, +m[2]) : 1 }); continue; }
        if ((m = /^(if|while)\s+(not\s+)?(?:robot\.)?wall_ahead\(\s*\)\s*:$/.exec(t))) {
          if (m[1] === "while") { list.push({ type: "while", sense: "wall", not: !!m[2], body: body(row) }); continue; }
          const then = body(row);
          let other = [];
          if (i < rows.length && rows[i].pad === row.pad && /^else\s*:$/.test(rows[i].text)) { const e = rows[i++]; other = body(e); }
          list.push({ type: "if", sense: "wall", not: !!m[2], then, else: other });
          continue;
        }
      }
      if (!kit.moves && (m = /^(\w+)\s*=\s*Pin\(\s*(\d+)\s*(?:,\s*Pin\.(OUT|IN))?\s*(?:,[^)]*)?\)$/.exec(t))) { pins.set(m[1], PIN(m[2], line, kit, m[3] === "IN" ? "in" : m[3] === "OUT" ? "out" : "any")); continue; }
      if (!kit.moves && kit.servo && (m = /^(\w+)\s*=\s*PWM\(\s*Pin\(\s*(\d+)\s*\)\s*(?:,[^)]*)?\)$/.exec(t))) { arms.set(m[1], PIN(m[2], line, kit, "out")); continue; }
      if (!kit.moves && (m = /^(\w+)\.(on|off|high|low)\(\s*\)$/.exec(t))) { list.push({ type: "set", pin: PIN(pinOf(m[1], line).slice(1), line, kit, "out"), on: m[2] === "on" || m[2] === "high" }); continue; }
      if (!kit.moves && (m = /^(\w+)\.value\(\s*(1|0|True|False)\s*\)$/.exec(t))) { list.push({ type: "set", pin: PIN(pinOf(m[1], line).slice(1), line, kit, "out"), on: ON(m[2]) }); continue; }
      if ((m = /^(?:time\.)?sleep\(\s*(\d+(?:\.\d+)?)\s*\)$/.exec(t))) { list.push({ type: "wait", s: +m[1] }); continue; }
      if ((m = /^(?:time\.)?sleep_ms\(\s*(\d+)\s*\)$/.exec(t))) { list.push({ type: "wait", s: +m[1] / 1000 }); continue; }
      if (!kit.moves && (m = /^turn\(\s*(\w+)\s*,\s*(\d+)\s*\)$/.exec(t))) {
        if (!arms.has(m[1])) throw new CodeError(line, `${m[1]} is not a servo yet: write ${m[1]} = PWM(Pin(3), freq=50) above it.`);
        list.push({ type: "servo", pin: arms.get(m[1]), angle: Math.min(180, +m[2]) });
        continue;
      }
      if ((m = /^for\s+\w+\s+in\s+range\(\s*(\d+)\s*\)\s*:$/.exec(t))) { list.push({ type: "repeat", n: +m[1], body: body(row) }); continue; }
      if (/^while\s+(True|1)\s*:$/.test(t)) { list.push({ type: "forever", body: body(row) }); continue; }
      if (!kit.moves && (m = /^if\s+(not\s+)?(\w+)\.value\(\)\s*(?:==\s*(1|0|True|False)\s*)?:$/.exec(t))) {
        const pin = PIN(pinOf(m[2], line).slice(1), line, kit, "in");
        let then = body(row), other = [];
        if (i < rows.length && rows[i].pad === row.pad && /^else\s*:$/.test(rows[i].text)) { const e = rows[i++]; other = body(e); }
        if (!!m[1] !== (m[3] !== undefined && !ON(m[3]))) [then, other] = [other, then];
        list.push({ type: "if", pin, then, else: other });
        continue;
      }
      if (/^else\s*:$/.test(t)) throw new CodeError(line, "This else has no if just above it.");
      if (kit.moves && /\bPin\(|\.(on|off|value)\(/.test(t)) throw new CodeError(line, "This robot is told where to go, with forward(), back(), left() and right(). Its pins are for grades 10 to 12.");
      throw new CodeError(line, `The ${kit.board === "robot" ? "robot" : "bench"} cannot run this yet: ${t.length > 40 ? t.slice(0, 40) + "..." : t}`);
    }
    return list;
  }
  if (rows.length && rows[0].pad) throw new CodeError(rows[0].line, "The first line must start at the left edge.");
  return tidy(block(0));
}

/** Each language writes a program and reads one back, for a kit (a name in KITS, or one of them): uno by default. */
export const LANGS = {
  ino: { name: "Arduino (C++)", write: (steps, kit) => (kitOf(kit).moves ? movesBraces(steps, false) : toArduino(steps)), read: (text, kit) => (kitOf(kit).moves ? readBraces(text, MOVES_RULES(false), kitOf(kit)) : readBraces(text, ARDUINO_RULES, kitOf(kit))) },
  py: { name: "MicroPython", write: (steps, kit) => (kitOf(kit).moves ? movesPython(steps) : toPython(steps)), read: (text, kit) => readPython(text, kitOf(kit)) },
  js: { name: "JavaScript (Espruino)", write: (steps, kit) => (kitOf(kit).moves ? movesBraces(steps, true) : toJs(steps)), read: (text, kit) => (kitOf(kit).moves ? readBraces(text, MOVES_RULES(true), kitOf(kit)) : readBraces(text, JS_RULES, kitOf(kit))) },
};

/** The steps as Blockly's saved workspace, so typed code shows up as blocks. */
export function toBlocks(steps) {
  const one = (s) => {
    if (s.type === "set") return { type: "cb_set", fields: { PIN: s.pin, ON: s.on ? "1" : "0" } };
    if (s.type === "wait") return { type: "cb_wait", fields: { S: s.s } };
    if (s.type === "servo") return { type: "cb_servo", fields: { PIN: s.pin, ANGLE: s.angle } };
    if (s.type === "repeat") return { type: "cb_repeat", fields: { N: s.n }, inputs: chainIn("BODY", s.body) };
    if (s.type === "forever") return { type: "cb_forever", inputs: chainIn("BODY", s.body) };
    if (s.type === "move") return s.k === "F" || s.k === "B" ? [{ type: s.k === "F" ? "rb_forward" : "rb_back", fields: { N: s.n || 1 } }] : Array.from({ length: s.n || 1 }, () => ({ type: s.k === "L" ? "rb_left" : "rb_right" }));
    if (s.type === "while") return { type: "rb_while", fields: { TEST: s.not ? "clear" : "wall" }, inputs: chainIn("BODY", s.body) };
    if (s.sense) return { type: "rb_if", fields: { TEST: s.not ? "clear" : "wall" }, inputs: { ...chainIn("THEN", s.then), ...chainIn("ELSE", s.else) } };
    if (s.pin === "u6") return { type: "rb_sensor", inputs: { ...chainIn("THEN", s.then), ...chainIn("ELSE", s.else) } };
    return { type: "cb_if", fields: { PIN: s.pin }, inputs: { ...chainIn("THEN", s.then), ...chainIn("ELSE", s.else) } };
  };
  const chain = (list) => list.flatMap(one).reduceRight((next, b) => (next ? { ...b, next: { block: next } } : b), null);
  const chainIn = (name, list) => (list.length ? { [name]: { block: chain(list) } } : {});
  const top = chain(tidy(steps));
  return { blocks: { languageVersion: 0, blocks: top ? [{ ...top, x: 16, y: 16 }] : [] } };
}
