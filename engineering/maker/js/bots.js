/* TRYING OUT A ROBOT OR A DRONE. robotics.js has the rules; this gives each its own controls and
   moves what is seen. In the maze the robot runs the program written on the code sheet (the one the
   Circuit Bench's Arduino uses): moves for grades 7 to 9, motor pins for 10 to 12. In the yard it is
   driven by hand, with a keypad; a drone is flown with two sticks. Each comes back as a run for
   trial.js: { kind, rig, floor, panel, yard, tick(dt), view() }. */
import { UI } from "/utils/components/ui-icons.js";
import { panel } from "./console.js";
import { hum } from "./sound.js";
import * as R from "./robotics.js";
import { YARD } from "./course.js";
import { sub } from "./world.js";
import { run as runCode } from "../../shared/code/program.js";

const SIGN = { F: "↑", L: "←", R: "→", B: "↓" }, DOES = { F: "forward", B: "back", L: "turn left", R: "turn right" };
const secs = (v) => `${v.toFixed(2)} s`;

/* k: as trial.js has it; h: { V3, pivot, take, bring, about, shed, scenery, switches } */
export function createBots(k, h) {
  const { V3, pivot, take, bring, about, shed, scenery, switches } = h;
  /* the thing itself, standing on a rig whose x is ahead; what turns goes on nodes of its own */
  function stand(s) {
    const rig = k.T.group("rig"), hold = k.T.group("hold", rig), from = [s.at[0], s.low, s.at[2]];
    take(s.set, hold, from);
    bring([...k.wires(), ...k.strings()], hold, from);
    about(hold, [0, 1, 0], Math.atan2(s.ahead[2], s.ahead[0]));
    const turner = (body, c) => { const n = pivot("turning", sub(c, from), hold); take((s.A.bodies.get(body) || []).filter((t) => t.kind !== "geared" && t.kind !== "mini"), n, c); return n; };
    k.stage.cast(rig);
    return { rig, turner };
  }

  function robot(s, yard) {
    // a robot with a distance sensor gets a new maze every run, and three in a row to get out of
    const seek = !!s.eye, kind = seek ? "seeker" : "robot", list = seek ? R.SEEK : R.PADS;
    let M = seek ? R.newMaze() : R.MAZE;
    const floor = k.T.group("floor"), { rig, turner } = stand(s), p = panel(k.host, yard ? "Robot keypad" : "Robot board"), Y = YARD;
    let scene = yard ? scenery.yard(floor) : scenery.maze(floor, M);
    const wheels = s.wheels.map((q) => ({ q, n: turner(q.b, q.c) })), r = yard ? { x: -50, z: -22, way: 0, turned: { l: 0, r: 0 } } : R.newRover(M, list);
    function fresh() { M = R.newMaze(); scene.node.dispose(false, false); scene = scenery.maze(floor, M); k.stage.wake(); }
    let todo = "", doing = 0, going = false, rest = 0, held = null, v = [0, 0], over = false, down = 0;
    const run = { kind: "robot", yard, s, rig, floor, panel: p };
    const code = k.code?.() || { program: [], kit: "moves" }, pinned = code.kit === "motors", speed = R.pace(s);
    let gen = null, pins = {}, ran = false, prog = [];
    if (yard) p.keypad({
      name: "Keypad: hold a key to drive", label: "hold to drive",
      keys: [
        { id: "L", icon: UI.rotateLeft, name: "Turn left", key: ["ArrowLeft", "a"] }, { id: "F", icon: UI.arrowUp, name: "Go forward", key: ["ArrowUp", "w"] }, { id: "R", icon: UI.rotateRight, name: "Turn right", key: ["ArrowRight", "d"] },
        null, { id: "B", icon: UI.arrowDown, name: "Go back", key: ["ArrowDown", "s"] }, null,
      ],
      down(id) { if (over) return; held = id; if (s.bad) fail("still"); k.stage.wake(); },
      up(id) { if (held === id) held = null; },
    });
    else {
      p.button({ name: "Run the program from the start", label: "run", key: "Enter", icon: UI.play, press: start });
      p.button({ name: "Stop it", label: "stop", key: "Escape", icon: UI.stop || UI.close, press() { if (going) halt("Stopped. Change the program, and run it again from the start."); } });
      p.button({ name: "Write the program", label: "code", icon: UI.cpu, press: () => k.openCode?.() });
    }
    /* what the program's if and while ask: a wall ahead (moves), or the front sensor on pin 6 (pins) */
    const read = (what) => (what === "wall" ? R.wallAhead(r) : what === "u6" ? R.sees(r, s) : !!pins[what]);
    function start() {
      if (over) return;
      const now = k.code?.() || code;
      if (!now.program.length) return k.say("There is no program yet. Open the code sheet and write one.", "warn");
      // every run starts from the start, with every pad still to reach
      for (const q of ["over", "sill", "door", "hump", "still"]) delete r[q];
      if (seek) fresh();
      Object.assign(r, R.newRover(M, list)); scene.next?.(0); k.course({ start: kind, yard: false });
      prog = now.program; gen = runCode(prog, (pins = {}), read); going = true; ran = true; rest = 0; doing = 0; todo = "";
      switches(1); next(); show(); place(); k.stage.wake();
    }
    function halt(words, tone = "warn") { going = false; gen = null; pins = {}; r.cmd = null; hum(0); switches(0); show(); if (words) k.say(words, tone); }
    /* run the program on to its next move (or wait): what it does between costs no time */
    function next() {
      for (let n = 0; n < 400; n++) {
        const x = gen?.next();
        if (!x || x.done) { gen = null; return pinned ? null : halt("The program is finished, and it is not on the pad yet. Change it and run it again.", "info"); }
        if (x.value?.move) { R.order(r, x.value.move); todo = x.value.move; doing++; return show(); }
        if (x.value > 0) { rest = x.value; return show(); }
      }
      halt("The program goes round its loop without moving the robot. Look at the loops: something in each must move it.");
    }
    const screen = p.screen({ rows: yard ? ["driven", "cones hit"] : [pinned ? "pins on" : "doing", seek ? "maze" : "next pad"] });
    let far = 0;
    function show() {
      if (yard) return screen.set([`${(far / 100).toFixed(1)} m`, `${down}`]);
      const on = Object.keys(pins).filter((q) => pins[q]).map((q) => q.slice(1)).join(" ");
      screen.set([!going ? (ran ? "stopped" : "ready") : pinned ? on || "none" : rest > 0 ? "waiting" : `${SIGN[todo] || ""} ${DOES[todo] || ""}`, `${Math.min(r.at + 1, list.length)} of ${list.length}`]);
    }
    function place() {
      const c = Math.cos(r.way), n = Math.sin(r.way), high = (x, z) => (yard ? 0.08 : 0.12 + R.mazeFloor(x, z, M)), a = high(r.x, r.z), far_ = Math.max(4, s.front - 1), b = high(r.x + c * far_, r.z + n * far_);
      rig.position = V3([r.x, a, r.z]);
      rig.rotation.y = -r.way;
      rig.rotation.z = Math.atan2(b - a, far_);
      wheels.forEach(({ q, n: node }, i) => about(node, q.axis, (i ? r.turned.r : r.turned.l) / q.r * -Math.sign(q.axis[0] * -s.ahead[2] + q.axis[2] * s.ahead[0])));
      k.follow(yard ? r.way : null);
    }
    function fail(kind) {
      const tip = R.robotAdvice(kind, s);
      over = true; going = false; hum(0); switches(0);
      if (kind === "loose") shed(s.loose);
      k.say(`${tip.title}.`, "warn");
      k.course({ fail: tip, at: r.at || 0 });
    }
    function step(dt) {
      if (yard) {
        const want = held ? R.wheelsDo(s, R.ORDERS[held]) : [0, 0];
        v = v.map((x, i) => x + (want[i] - x) * Math.min(1, dt * 9));
        if (Math.hypot(...v) < 0.2 && !held) { v = [0, 0]; hum(0); return false; }
        r.turned.l += v[0] * dt; r.turned.r += v[1] * dt;
        r.way += ((v[1] - v[0]) / s.track) * dt;
        const m = (v[0] + v[1]) / 2, X = Y.x - 8, Z = Y.z - 8;
        r.x = Math.max(-X, Math.min(X, r.x + Math.cos(r.way) * m * dt)); r.z = Math.max(-Z, Math.min(Z, r.z + Math.sin(r.way) * m * dt));
        far += Math.abs(m) * dt;
        scene.cones.forEach((c, i) => { if (c.down) return; const dx = Y.cones[i][0] - r.x, dz = Y.cones[i][1] - r.z, l = dx * Math.cos(r.way) + dz * Math.sin(r.way), e = -dx * Math.sin(r.way) + dz * Math.cos(r.way); if (l < s.front + 0.8 && l > -s.back - 0.8 && Math.abs(e) < s.wide / 2 + 0.8) { c.down = true; down++; scenery.knock(c, r.way, k.move); } });
        if (s.loose.length && far > 40) fail("loose");
        hum(0.5, 0.3); place(); show();
        return true;
      }
      if (!going) return false;
      if (pinned) return pinStep(dt);
      if (rest > 0) { rest -= dt; hum(0); if (rest <= 0) next(); return true; }
      const what = R.rove(r, dt, s);
      hum(0.45, 0.35); place();
      if (!what) return true;
      if (what.fail) { fail(what.fail); return true; }
      if (what.bump) { bump(); return true; }
      if (passed(what)) return true;
      rest = 0.12; // a moment between moves
      return true;
    }
    function passed(what) {
      if (what.pass) {
        k.course({ pass: what.pass, at: r.at });
        if (seek && !what.done) { // out: on to a new maze, from its start, and the program from its top
          fresh(); const { at, time, turned } = r; Object.assign(r, R.newRover(M, list), { at, time, turned }); place();
          gen = runCode(prog, (pins = {}), read); rest = 0;
          k.say(`Out of maze ${r.at}. Here is a new one, and the program starts again from the top.`, "good");
        } else if (!what.done) { scene.next(r.at); k.say(`${what.pass.name}: done. Now the pad with ${r.at + 1} on it.`, "good"); }
      }
      if (what.done) { over = true; halt(); k.course({ done: kind, time: r.time, load: s.load }); return true; }
      return false;
    }
    function bump() {
      halt("Bump! That is a wall. Change the program and run it again: it starts from the start each time.");
      const a = [r.x, r.z, r.way]; R.backToPad(r); const b = [r.x, r.z, r.way];
      k.move(0.9, (t) => { if (run.gone) return; [r.x, r.z, r.way] = a.map((x, i) => x + (b[i] - x) * t); place(); });
    }
    /* grades 10 to 12: the pins say what each motor does, all the time, until the program changes them */
    function pinStep(dt) {
      // a wait ends where it ends, not at the end of the moment: the moment is split there, or every turn is long
      for (let left = dt; left > 1e-9 && going; ) {
        if (rest <= 0 && gen) { next(); if (!going) return true; }
        const span = gen && rest > 0 ? Math.min(left, rest) : left;
        rest -= span; left -= span;
        const want = [(pins.u2 ? 1 : 0) - (pins.u3 ? 1 : 0), (pins.u4 ? 1 : 0) - (pins.u5 ? 1 : 0)], moving = want[0] || want[1];
        if (!gen && !moving) { halt(r.at < list.length ? "The program is finished and both motors are off. It is not on the pad yet: change the program and run it again." : "", "info"); return true; }
        const what = R.drive(r, span, s, want);
        hum(moving ? 0.45 : 0, 0.35);
        if (!what) continue;
        place(); show();
        if (what.fail) { fail(what.fail); return true; }
        if (what.bump) { bump(); return true; }
        if (passed(what)) return true;
      }
      place(); show();
      return true;
    }
    run.tick = (dt) => { let on = false; for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n && !over; i++) on = step(dt / n) || on; return on; };
    run.view = () => (yard ? { target: [r.x, 3, r.z], alpha: r.way + Math.PI, beta: 1, across: 19, deep: 10 } : { target: [r.x * 0.45, 0, r.z * 0.35], alpha: -Math.PI / 2, beta: 0.62, across: window.innerWidth < 760 ? 34 : 50, deep: 34 });
    run.chase = yard;
    if (yard) scenery.castCones(scene.cones, k.stage);
    place(); show();
    k.course({ start: kind, yard });
    k.say(s.why[0] || (yard ? "Hold the arrow keys to drive it about."
      : s.eye && !s.eye.ok ? s.eye.why
      : seek && pinned ? `Pins 2 and 3 drive the left motor forward and back, 4 and 5 the right one, and pin 6 is on when the sensor sees a wall ahead. A square takes ${secs(speed.square)} flat out, a quarter turn ${secs(speed.quarter)}. Every run is a new maze, so the program has to feel its way: a rule that always works is to keep one hand on a wall. Get to the far corner, three mazes in a row.`
      : seek ? "Every run is a new maze, so the program has to feel its way: a rule that always works is to keep one hand on a wall. Get to the far corner, three mazes in a row. Write the program, then press run."
      : pinned ? `Pins 2 and 3 drive the left motor forward and back, 4 and 5 the right one; pin 6 reads a sensor, and this robot has none. Flat out it goes ${Math.round(speed.v)} cm a second: a square (16 cm) takes about ${secs(speed.square)}, a quarter turn about ${secs(speed.quarter)}. Pad 1 is three squares ahead. Write the program, then press run.`
        : "Write the program on the code sheet: forward, back, left, right, and what to do if there is a wall. Pad 1 is three squares ahead. Then press run."), s.why.length ? "warn" : "info");
    return run;
  }

  function drone(s, yard) {
    const floor = k.T.group("floor"), scene = yard ? scenery.yard(floor) : scenery.sky(floor), { rig, turner } = stand(s), p = panel(k.host, "Drone controls"), r = R.newFlight(), c = { up: 0, turn: 0, ahead: 0, right: 0 };
    if (yard) { r.x = -40; r.z = -22; }
    const rotors = s.rotors.filter((q) => q.b).map((q) => { const n = turner(q.b, q.c), blur = k.T.cyl(6, 0.02, V3([0, 0, 0]), k.T.mat("#ffffff", { alpha: 0.2 }), n); blur.rotation.x = Math.PI / 2; blur.isPickable = false; return { ...q, n, blur }; });
    let on = false, angle = 0, told = false;
    const run = { kind: "drone", yard, s, rig, floor, panel: p, chase: true };
    const key = p.ignition({ on: "Switch it on", off: "Switch it off", key: "k", turn() { if (r.over) return; on = !on; key.set(on); switches(on ? 1 : 0); k.stage.wake(); k.say(on ? s.why[0] || "It is on. Push the left stick up to climb." : "Switched off.", on && s.why.length ? "warn" : "info"); } });
    const stick = (o) => p.stick({ ...o, on: (x, y) => { o.set(x, y); if (y > 0.2 && o.lifts && !on && !told && !r.over) { told = true; k.say("Nothing happens: switch it on with the key first.", "warn"); } k.stage.wake(); } });
    stick({ name: "Left stick: up and down, and turn", label: "up · turn", lifts: true, keys: { w: "up", s: "down", a: "left", d: "right" }, set(x, y) { c.turn = x; c.up = y; } });
    const screen = p.screen({ rows: ["height", "speed", "weight"] });
    stick({ name: "Right stick: forward, back, left and right", label: "fly", keys: { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }, set(x, y) { c.right = x; c.ahead = y; } });
    function place() {
      rig.position = V3([r.x, 0.16 + r.y, r.z]);
      const f = s.faults[0], tip = r.tip ? Math.min(1.9, r.tip) : 0;
      rig.rotation.y = -r.way;
      rig.rotation.z = -r.nose - (f ? Math.sign(f.f) * tip * 0.7 : 0);
      rig.rotation.x = -r.roll + (f ? Math.sign(f.l) * tip * 0.7 : 0);
      if (tip) rig.position.y += tip * 3;
      rotors.forEach((q) => { about(q.n, [0, 1, 0], angle * q.spin); q.blur.setEnabled(r.spin > 0.5); });
      k.follow(r.way);
      screen.set([`${r.y.toFixed(0)} cm`, `${Math.hypot(r.vx, r.vz).toFixed(0)} cm/s`, `${Math.round(s.mass * 1000)} g`]);
    }
    function fail(kind) {
      const tip = R.droneAdvice(kind, s), from = r.y;
      on = false; key.set(false); switches(0); hum(0);
      if (kind === "loose") shed(s.loose);
      if (from > 1) k.move(0.35 + from / 70, (t) => { if (run.gone) return; r.y = from * (1 - t * t); r.nose = kind === "hoop" ? -t * 0.5 : t * 0.12; r.spin = 1 - t; place(); }); else r.spin = 0;
      k.say(`${tip.title}.`, "warn");
      k.course({ fail: tip, at: r.at });
    }
    function step(dt) {
      const what = R.fly(r, dt, s, on, c, yard);
      angle += r.spin * 37 * dt;
      hum(r.spin > 0.05 ? 0.35 + r.spin * 0.65 : 0, Math.max(0, c.up) * 0.6);
      if (!what) return;
      if (what.fail) return fail(what.fail);
      if (what.bump) return k.say(`It knocked the hoop. Let go, line up and try again. ${what.bump > 1 ? "One more knock is all right." : "The next knock brings it down."}`, "warn");
      k.course({ pass: what.pass, at: r.at });
      if (what.done) { on = false; key.set(false); switches(0); r.spin = 0; hum(0); return k.course({ done: "drone", time: r.time, gold: s.load >= 0.049, load: s.load * 10 }); }
      scene.next(r.at);
      k.say(`${what.pass.name}: done. ${{ hover: "Now let go of both sticks and let it hang still for three seconds.", hoop: "Fly straight ahead through the hoop with 1 on it.", high: "The next hoop is higher: climb first.", side: "Hoop 3 faces sideways, to the left. Fly past it, then turn or slide through.", wind: "Hoop 4 is in front of a fan. Lean into the wind.", land: "Land gently on the round pad." }[R.FLIGHT[r.at].id] || ""}`, "good");
    }
    run.tick = (dt) => {
      if (r.over) return false;
      for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n && !r.over; i++) step(dt / n);
      place();
      return on || r.y > 0 || r.spin > 0.02;
    };
    run.view = () => ({ target: [r.x + Math.cos(r.way) * 5, r.y + 4, r.z + Math.sin(r.way) * 5], alpha: r.way + Math.PI, beta: 1.22, across: 24, deep: 14 });
    run.state = r;
    place();
    k.course({ start: "drone", yard });
    k.say(s.why[0] || (yard ? "The sky is yours. Switch it on and push the left stick up." : "Seven stages. Switch it on with the key, then push the left stick up."), s.why.length ? "warn" : "info");
    return run;
  }
  return { robot, drone };
}
