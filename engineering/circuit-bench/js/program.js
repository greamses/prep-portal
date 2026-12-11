/* The code that runs the controller board. A program is a list of steps:
     { type: "set", pin: "u2", on: true }
     { type: "wait", s: 1 }
     { type: "repeat", n: 5, body: [] }
     { type: "forever", body: [] }
     { type: "if", pin: "u5", then: [], else: [] }
     { type: "servo", pin: "u3", angle: 90 }
   No DOM here, so node can test it. */

/** Runs the program a wait at a time. It writes into `pins` and asks `read(pin)`
 *  what a pin sees; each value yielded is how many seconds to wait. */
export function* run(steps, pins, read, servos = {}) {
  for (const s of steps) {
    if (s.type === "set") { pins[s.pin] = s.on; delete servos[s.pin]; }
    // a servo's pin sends pulses: low nearly all the time, so it counts as off for the rest of the circuit
    else if (s.type === "servo") { servos[s.pin] = Math.max(0, Math.min(180, Math.round(s.angle))); pins[s.pin] = false; }
    else if (s.type === "wait") yield s.s;
    else if (s.type === "repeat") for (let i = 0; i < s.n; i++) { yield* run(s.body, pins, read, servos); yield 0; }
    else if (s.type === "if") yield* run(read(s.pin) ? s.then : s.else, pins, read, servos);
    else if (s.type === "forever") for (;;) { yield* run(s.body, pins, read, servos); yield 0.05; } // never freeze the page
  }
}

const walk = (steps, fn) => steps.forEach((s) => {
  fn(s);
  for (const k of ["body", "then", "else"]) if (s[k]) walk(s[k], fn);
});

/** The same program as an Arduino sketch. */
export function toArduino(steps) {
  const out = new Set(), input = new Set(), arms = new Set();
  walk(steps, (s) => {
    if (s.type === "servo") arms.add(s.pin.slice(1));
    if (s.type === "set") out.add(s.pin.slice(1));
    if (s.type === "if") input.add(s.pin.slice(1));
  });
  let depth = 0;
  const lines = (list, pad) => list.flatMap((s) => {
    if (s.type === "set") return [`${pad}digitalWrite(${s.pin.slice(1)}, ${s.on ? "HIGH" : "LOW"});`];
    if (s.type === "wait") return [`${pad}delay(${Math.round(s.s * 1000)});`];
    if (s.type === "servo") return [`${pad}servo${s.pin.slice(1)}.write(${s.angle});`];
    if (s.type === "repeat") {
      const i = "ijkmn"[depth % 5];
      depth++;
      const body = lines(s.body, `${pad}  `);
      depth--;
      return [`${pad}for (int ${i} = 0; ${i} < ${s.n}; ${i}++) {`, ...body, `${pad}}`];
    }
    if (s.type === "if") {
      const other = s.else.length ? [`${pad}} else {`, ...lines(s.else, `${pad}  `)] : [];
      return [`${pad}if (digitalRead(${s.pin.slice(1)}) == HIGH) {`, ...lines(s.then, `${pad}  `), ...other, `${pad}}`];
    }
    return [`${pad}while (true) {`, ...lines(s.body, `${pad}  `), `${pad}}`];
  });
  const at = steps.findIndex((s) => s.type === "forever");
  const once = at < 0 ? steps : steps.slice(0, at);
  const setup = [
    ...[...arms].map((p) => `  servo${p}.attach(${p});`),
    ...[...out].map((p) => `  pinMode(${p}, OUTPUT);`),
    ...[...input].filter((p) => !out.has(p)).map((p) => `  pinMode(${p}, INPUT); // on a real board, add a 10k resistor to GND`),
    ...lines(once, "  "),
  ];
  const loop = at < 0 ? [] : lines(steps[at].body, "  ");
  const head = arms.size ? ["#include <Servo.h>", ...[...arms].map((p) => `Servo servo${p};`), ""] : [];
  return [...head, "void setup() {", ...setup, "}", "", "void loop() {", ...loop, "}"].join("\n");
}
