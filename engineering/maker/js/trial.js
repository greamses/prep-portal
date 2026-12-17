/* TRYING IT OUT. machine.js has said what was built; this puts it on the hurdle course or by its
   crate, gives it the right controls, and moves it. A truck gets a key and pedals (and in the yard
   a steering wheel), a crane two sticks, and anything else with a motor just a switch. course.js
   has the hurdles; what happens at them is reported through k.course(event). */
import { UI } from "/utils/components/ui-icons.js";
import { panel } from "./console.js";
import { hum } from "./sound.js";
import * as M from "./machine.js";
import * as C from "./course.js";
import { createBots } from "./bots.js";
import { createDeeds } from "./deeds.js";
import { createScenery, DECK, SHIFT } from "./scenery.js";
import { along, sub, turn, rodOf } from "./world.js";
import { kept, peelAdvice, peeled } from "./tapes.js";

/* k: { stage, T, look, root, nodes (id → entry), say, host (the panel's element), drawKeys, redraw,
        course({ start | pass | done | fail: … }) } */
export function createTrial(k) {
  let run = null, place = "course"; // a truck runs the course or drives about in the yard
  const scenery = createScenery(k.stage, k.T);
  const V3 = (a) => k.stage.V(a[0], a[1], a[2]);
  const pivot = (name, at, parent) => k.T.group(name, parent, V3(at));
  /* things go along with `parent`, which stands at the place `from` on the table */
  const take = (set, parent, from = [0, 0, 0]) => set.forEach((t) => { const n = k.nodes.get(t.id)?.node; if (n) { n.parent = parent; n.position = V3(sub(t.p, from)); } });
  const bring = (list, parent, from = [0, 0, 0]) => list.forEach((n) => { n.parent = parent; n.position = V3(from.map((x) => -x)); });
  const about = (node, axis, a) => { node.rotationQuaternion = k.stage.B.Quaternion.RotationAxis(V3(axis), a); };
  /* things that are only lying there come off and land on the table */
  function shed(list) {
    list.forEach((t, i) => {
      const n = k.nodes.get(t.id)?.node;
      if (!n) return;
      n.setParent(k.root);
      const from = n.position.clone(), side = i % 2 ? 1 : -1, to = V3([from.x - 1 + i * 1.5, 0.9, side * (8.5 + i)]);
      k.move(0.8, (s) => { n.position = k.stage.B.Vector3.Lerp(from, to, s); n.position.y += Math.sin(s * Math.PI) * 2.5; n.rotate(V3([0, 0, 1]), side * 0.05); });
    });
  }

  const bots = createBots(k, { V3, pivot, take, bring, about, shed, scenery, switches: (way) => switches(way) });
  const deeds = createDeeds(k, { V3, take, bring, about, pivot, shed });

  /* ── on the road ── */
  function truck(s) {
    const { T, stage } = k, yard = place === "yard", floor = T.group("floor"), scene = yard ? scenery.yard(floor) : scenery.course(floor);
    const rig = T.group("rig"), hold = T.group("hold", rig), from = [s.at[0], s.low, s.at[2]]; // the middle of its weight stands over the rig, and it looks along the road
    take(s.set, hold, from);
    bring([...k.wires(), ...k.strings()], hold, from);
    about(hold, [0, 1, 0], Math.atan2(s.ahead[2], s.ahead[0]));
    // what turns
    const turns = [];
    const way = s.roll[0].d[2] < 0 ? s.roll[0].d.map((x) => -x) : s.roll[0].d;
    const spinner = (body, c, axis, of) => { const n = pivot("turning", sub(c, from), hold); take((s.A.bodies.get(body) || []).filter((t) => t.kind !== "motor"), n, c); turns.push({ n, axis, of }); };
    const done = new Set();
    for (const a of s.axles) { done.add(a.b); spinner(a.b, a.c, way, () => -run.r.turned / a.r - (s.drive?.axle === a ? (run.r.spun || 0) * s.drive.sign : 0)); }
    if (s.drive) { const { speed, axis } = s.drive.motor, d = s.drive, same = axis[0] * way[0] + axis[2] * way[2] > 0 ? 1 : -1; for (const [b, v] of speed) if (!done.has(b)) { const t = (s.A.bodies.get(b) || [])[0]; if (t) spinner(b, t.p, axis, () => ((-run.r.turned / d.axle.r - (run.r.spun || 0) * d.sign) * same * v) / d.each); } }
    const p = panel(k.host, "Truck controls"), m = C.measure(s);
    run = { kind: "truck", yard, s, m, r: yard ? C.newDrive() : C.newRun(), floor, scene, rig, turns, on: false, gas: 0, brake: 0, steer: 0, back: false, panel: p, still: false, arm: 0 };
    run.key = p.ignition({ on: "Turn the key on", off: "Turn the key off", key: "k", turn: turnKey });
    if (yard) p.wheel({ name: "Steering wheel: drag left and right", label: "steer", keys: { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 }, on: (v) => { if (run) { run.steer = v; wake(); } } });
    run.speed = p.dial({ max: 80, unit: "cm/s", step: 20 });
    run.screen = p.screen({ rows: yard ? ["driven", "cones hit", "load"] : ["hurdle", "slope", "load"] });
    if (yard && s.drive?.motor.rocker) p.button({ name: "Forward or backward: the up-and-down switch", label: "reverse", key: "r", icon: UI.reflectX, press() { run.back = !run.back; if (run.on) switches(run.back ? -1 : 1); k.say(run.back ? "The switch is down: it drives the other way." : "The switch is up again."); wake(); } });
    p.pedal({ kind: "stop", name: "Brake (hold)", label: "brake", key: ["ArrowDown", "s"], on: (v) => { run && ((run.brake = v), wake()); } });
    p.pedal({ kind: "go", name: "Accelerator (hold)", label: "go", key: ["ArrowUp", "w"], on: (v) => { if (!run) return; run.gas = v; if (v > 0.2) pressed(); wake(); } });
    stage.cast(rig);
    if (yard) scenery.castCones(scene.cones, stage);
    stand();
    k.course({ start: "truck", yard });
    k.say(s.why[0] || (yard ? "The yard is yours. Turn the key, press the right-hand pedal, and steer with the wheel." : "Nine hurdles, one clean run. Turn the key, then press the right-hand pedal to go and the left one to stop."), s.why.length ? "warn" : "info");
  }
  const wake = () => { if (run) run.still = false; k.stage.wake(); };
  const going = () => { const m = run.s.drive?.motor; return m && !m.why ? (run.back ? m.back : m.spin) || 0 : 0; };
  const spin = () => (run.on && run.gas && !run.over ? going() * run.gas : 0);
  function pressed() {
    if (run.over) return;
    if (!run.on) { if (!run.nagged) { run.nagged = true; k.say("Nothing happens: turn the key first.", "warn"); } return; }
    if (!going()) fail("still");
  }
  function turnKey() {
    if (run.over && !run.on) again(true);
    run.on = !run.on;
    run.key.set(run.on);
    switches(run.on ? (run.back ? -1 : 1) : 0);
    run.nagged = true;
    wake();
    if (!run.on) { hum(0); return k.say("Switched off."); }
    const { drive } = run.s;
    k.say(!going() ? run.s.why[0] || "The motor is not driving the wheels." : going() * drive.sign < 0 ? "The key is on. The current goes through the motor the other way, so it will drive backwards." : "The key is on. Press the right-hand pedal to go.", going() && going() * drive.sign > 0 ? "info" : "warn");
  }
  const off = () => { if (run.on) { run.on = false; run.key.set(false); switches(0); } hum(0); };
  /* it has gone as far as it can: say why, and what to change */
  function fail(kind) {
    const { s, r, m } = run, tip = C.advice(kind, s, r, m);
    run.over = true;
    off();
    if (kind === "loose") { run.lost = true; shed(s.loose); }
    k.say(tip.title + ".", "warn");
    k.course({ fail: tip, at: r.at });
  }
  function stand() {
    const { r, s, yard } = run, bob = Math.max(...s.roll.map((a) => a.rough)) * Math.sin(r.turned / s.roll[0].r), at = yard ? [r.x, 0.08, r.z] : [r.x - SHIFT, DECK + 0.02 + r.up, 0];
    run.rig.position = V3([at[0], at[1] + bob * 0.5 + (s.one ? 0.2 : 0), at[2]]);
    run.rig.rotation.y = yard ? -r.way : 0;
    run.rig.rotation.z = (yard ? 0 : r.lean) - (s.one ? 0.12 : 0);
    run.turns.forEach((t) => about(t.n, t.axis, t.of()));
    k.follow(yard ? r.way : null);
    run.speed.set(Math.abs(r.v));
    run.screen.set(yard ? [`${(r.far / 100).toFixed(1)} m`, `${r.down.length}`, `${s.load * 100} g`] : [`${Math.min(r.at + 1, C.HURDLES.length)} of ${C.HURDLES.length}`, `${Math.round((r.lean * 180) / Math.PI)}°`, `${s.load * 100} g`]);
  }
  function ride(dt) {
    const { r, s, m, yard } = run, pw = spin();
    const what = yard ? C.cruise(r, dt, s, pw, run.brake, run.steer, m) : C.roll(r, dt, s, pw, run.brake, m);
    stand();
    if (r.open && run.arm < 1.35) { run.arm = Math.min(1.35, run.arm + dt * 2.2); run.scene.arm(run.arm); }
    hum(pw ? 0.15 + 0.85 * Math.min(1, Math.abs(r.v) / 60) * Math.max(run.gas, 0.3) : 0, pw ? Math.max(0, 1 - Math.abs(r.v) / 40) : 0);
    if (!what) return;
    if (what.fail) return fail(what.fail);
    if (what.open) return k.say("Well stopped. The barrier is up: on to the finish.", "good");
    if (what.done) { run.over = true; off(); k.course({ pass: what.pass, at: r.at }); return k.course({ done: "truck", time: r.time, gold: s.load >= C.GOLD, load: s.load }); }
    if (what.pass) { k.course({ pass: what.pass, at: r.at }); const next = C.HURDLES[r.at]; return k.say(`${what.pass.name}: done. Next, the ${next.name.toLowerCase()}${next.id === "stop" ? ". Let go of the pedal and brake inside the white box" : ""}.`, "good"); }
    // the yard
    if (what.loose) { r.place = "bend"; return fail("loose"); }
    if (what.cone !== undefined) { scenery.knock(run.scene.cones[what.cone], r.way, k.move); k.say("There goes a cone. A long truck needs a wide turn.", "warn"); }
    if (what.parked) k.say(r.down.length ? "Parked. Now try it without touching a cone." : "Parked, and every cone still standing. That is good driving.", "good");
    if (what.wall && !run.bumped) { run.bumped = true; k.say("That is the wall. Keep the wheel turned and it will come round.", "warn"); }
  }

  /* ── at the crate ── */
  function crane(s) {
    const { T, stage } = k, floor = T.group("yard"), all = T.group("crane"), w = k.world(), c = M.newLift(s), hoist = s.type === "hoist";
    const base = T.group("base", all, V3([0, 0.14, 0])), head = T.group("head", all, V3(s.pin ? [s.pin[0], 0, s.pin[2]] : [0, 0, 0])), top = T.group("top", head, V3(s.pin ? [-s.pin[0], 0.14, -s.pin[2]] : [0, 0.14, 0])), on = s.pin ? top : base;
    take(s.base, base);
    take(s.head, on);
    const shaft = pivot("shaft", s.spool.p, on);
    take([s.spool], shaft, s.spool.p);
    bring(k.wires(), on);
    k.strings().forEach((n) => n.setEnabled(false)); // it is drawn again here, so that it can move
    k.look.string(w, s.string, on, null, false);
    const fall = T.cyl(0.12, 1, V3([0, 0, 0]), T.string(), floor, null), fall2 = s.falls > 1 ? T.cyl(0.12, 1, V3([0, 0, 0]), T.string(), floor, null) : null, hook = k.nodes.get(s.hook.id).node;
    hook.parent = floor;
    if (c.platform) T.platform(floor, c.platform).position.y = 0.1;
    const p = panel(k.host, "Crane controls");
    run = { kind: s.type, jobs: !hoist ? C.JOBS : C.HOISTS.map((j, i, l) => (i === l.length - 1 && s.falls > 1 ? { ...j, blocks: C.GOLD, say: "This hook shares the load between two strings. Lift 400 g." } : j)), s, c, floor, rig: all, head, shaft, fall, fall2, hook, wind: 0, swing: 0, blocks: 2, panel: p, axis: turn(s.spool.q, [0, 0, 1]), wound: 0, job: 0 };
    run.blocks = run.jobs[0].blocks;
    if (s.pin) p.stick({ name: "Turn the crane: left and right", label: "turn", y: false, keys: { ArrowLeft: "left", ArrowRight: "right", a: "left", d: "right" }, on: (x) => { if (run) { run.swing = x; wake(); } } });
    run.screen = p.screen({ rows: ["load", "height", "tipping"], bar: true });
    run.off = p.button({ name: "Let go of the crate", label: "let go", key: " ", icon: UI.arrowDown, press: letGo });
    p.stick({ name: "Wind the string: up and down", label: "hook", x: false, keys: { ArrowUp: "up", ArrowDown: "down", w: "up", s: "down" }, on: (x, y) => { if (run) { if (Math.sign(run.wind) !== Math.sign(y)) switches(Math.sign(y)); run.wind = y; wake(); } } });
    crate();
    stage.cast(all); stage.cast(floor);
    lift(0);
    k.course({ start: s.type });
    k.say(s.why[0] || `${run.jobs.length} jobs. First: lower the hook to the crate and lift it clear of the table.`, s.why.length ? "warn" : "info");
  }
  function crate() { run.crate?.dispose(false, false); run.crate = k.T.crate(run.blocks, run.floor); k.stage.cast(run.crate); lift(0); }
  const wrong = (kind) => { const tip = C.craneAdvice(kind, run.s, run.blocks); hum(0); k.say(tip.title + ".", "warn"); k.course({ fail: tip, at: run.job }); };
  /* has that finished the job in hand? Then the next crate is brought */
  function did(what) {
    const job = run.jobs[run.job];
    if (!job || !(job.want === what || (job.want === "off" && what === "placed")) || !run.lifted) return false;
    k.course({ pass: job, at: run.job += 1 });
    const next = run.jobs[run.job];
    if (!next) { k.course({ done: run.kind, load: job.blocks, gold: run.kind === "hoist" && job.blocks >= C.GOLD }); return true; }
    k.say(`${job.name}: done. ${next.say}`, "good");
    run.next = next;
    if (!run.c.held) bringNext();
    return true;
  }
  function bringNext() {
    const { next, s, c } = run;
    if (!next) return;
    run.next = null;
    if (next.want === "placed" && !s.pin) return wrong("pin");
    if (next.want === "placed" && !c.platform) return wrong("short");
    k.move(0.9, () => {}, () => { if (!run || run.c !== c || c.held) return; run.blocks = next.blocks; run.lifted = false; c.crate = [s.at[0], s.at[2], 0]; c.let = true; crate(); wake(); });
  }
  function winding() {
    const m = run.s.motor, y = run.wind;
    if (!y || !m || m.why) return 0;
    const v = y > 0 ? m.spin : m.back;
    return m.rocker || y > 0 ? (m.rocker ? Math.sign(y) : 1) * Math.abs(v) * Math.abs(y) : Math.abs(m.spin) * Math.abs(y);
  }
  function lift(dt) {
    const { c, s } = run, pw = winding(), was = c.hook, what = dt ? M.work(c, dt, s, pw, run.swing, run.blocks) : null, at = M.hookAt(c, s), B = k.stage.B;
    if (run.wind && (!s.motor || s.motor.why) && !run.told) { run.told = true; wrong("still"); }
    if (run.wind < 0 && s.motor && !s.motor.why && !s.motor.rocker && !run.told) { run.told = true; wrong("oneway"); }
    run.wound += (was - c.hook) * s.falls;
    run.head.rotation.y = c.turn;
    about(run.shaft, run.axis, run.wound / 0.6);
    const top = at[1] + 0.14, hy = c.hook + 0.14, end = hy + (s.falls > 1 ? 2.75 : 1.65), rope = (m, x) => { m.scaling.y = Math.max(0.05, top - end); m.position = V3([x, (top + end) / 2, at[2]]); };
    run.hook.position = V3([at[0], hy, at[2]]);
    run.hook.rotationQuaternion = B.Quaternion.RotationAxis(V3([0, 1, 0]), c.turn);
    rope(run.fall, at[0]); if (run.fall2) rope(run.fall2, at[0] - 0.9);
    if (run.crate) run.crate.position = V3([c.crate[0], c.crate[2] + 0.14, c.crate[1]]);
    if (c.edge && c.tip > 0) tip(c.over ? Math.min(1.35, run.fallen || 0.3) : c.tip);
    else if (run.tipped) { tip(0); run.tipped = false; }
    run.screen.set([c.held ? `${run.blocks * 100} g` : "none", `${Math.max(0, c.held ? c.crate[2] : c.hook).toFixed(0)} cm`, `${Math.min(999, Math.round((c.strain || 0) * 100))}%`], c.strain || 0);
    run.off.set(c.held && c.crate[2] <= M.floorAt(c, c.crate[0], c.crate[1]) + 0.05);
    if (!dt) return;
    hum(pw ? 0.5 : 0, c.held ? 0.5 : 0);
    if (what === "hooked") k.say("The hook has caught the crate. Lift it.", "good");
    if (what === "up") run.lifted = true;
    if (what === "up" && !did("up")) k.say("Up it comes.");
    if (what === "stall") wrong("stall");
    if (what === "bump") k.say("Mind out: lift it higher before you swing it round.", "warn");
    if (what === "down") k.say("It is on the platform. Let go of it.", "good");
    if (what === "tip") { wrong("tip"); k.move(0.9, (t) => { if (run) { run.fallen = 0.3 + t * t * 1.05; lift(0); } }); }
  }
  function tip(a) {
    const { a: p, b: q } = run.c.edge, d = [q[0] - p[0], 0, q[1] - p[1]], L = Math.hypot(...d), u = d.map((x) => x / L), B = k.stage.B;
    const Q = B.Quaternion.RotationAxis(V3(u), -a), e = V3([p[0], 0.14, p[1]]), moved = e.clone();
    e.rotateByQuaternionToRef(Q, moved);
    run.rig.rotationQuaternion = Q;
    run.rig.position = e.subtract(moved);
    run.tipped = true;
  }
  function letGo() { const what = M.unhook(run.c); if (!what) return k.say("Put it down on something first.", "warn"); if (!(run.next && (bringNext(), true)) && !did(what)) k.say(what === "placed" ? "Set down on the platform." : "Let go.", "good"); wake(); lift(0); }

  /* ── anything else with a motor ── */
  function motor(s) {
    const { T, stage } = k, w = k.world(), turns = [], done = new Set(), root = T.group("rig", null, V3([0, 0.14, 0])), set = along(w, s.motors[0].id), fast = kept(w, s.motors[0].id);
    take(set, root); bring([...k.wires(), ...k.strings()], root);
    for (const m of s.motors) for (const [b, v] of m.speed) if (!done.has(b)) { done.add(b); const on = (s.A?.bodies.get(b) || []).filter((t) => t.kind !== "motor"), t = on[0]; if (!t) continue; const r = s.A?.rods.find((q) => s.A.find(s.A.end(q)) === b), c = r ? rodOf(w.items.find((q) => q.id === r.rod)).c : t.p, n = pivot("turning", c, root); /* round its rod, whichever part was made first */ take(on, n, c); turns.push({ n, axis: m.axis, v, m, a: 0 }); }
    const p = panel(k.host, "Switch"), bad = s.motors.find((m) => m.why);
    run = { kind: "motor", s, turns, on: false, panel: p, rig: root, floor: T.group("floor"), loose: w.items.filter((t) => t.p && !fast.has(t.id)), job: 0, ran: 0 };
    run.key = p.ignition({ on: "Switch it on", off: "Switch it off", key: "k", turn() {
      run.on = !run.on; run.key.set(run.on); switches(run.on ? 1 : 0); hum(run.on && s.motors.some((m) => m.spin) ? 0.6 : 0); wake();
      if (run.on && bad) return wrongly({ title: "It does not run", why: bad.why, fix: [] });
      if (!run.on && s.motors.some((m) => m.always)) return wrongly({ title: "It will not switch off", why: "The current has a way round that misses the switch.", fix: ["Run the battery's + to the switch, and the switch to the motor. Take any other wire from the battery to the motor off."] });
      if (!run.on && run.job === 1) { step(); if (!turns.length) return wrongly({ title: "It runs, but it does nothing", why: "Nothing is on the motor's shaft.", fix: ["Push a wheel, a gear or a fan cut from card onto the shaft."] }); step(); return; }
      k.say(run.on ? (turns.length ? "Round it goes." : "The motor runs, but there is nothing on its shaft.") : "Switched off.");
    } });
    p.button({ name: "Shake it", label: "shake", key: " ", icon: UI.move, press() {
      if (run.job < 3) return k.say(C.RUNS[run.job]?.say || "Do the other tests first.", "warn");
      k.move(1.2, (t) => { if (run) { root.position.x = Math.sin(t * 40) * 0.5 * (1 - t); root.rotation.z = Math.sin(t * 34) * 0.05 * (1 - t); } }, () => {
        if (!run || run.kind !== "motor") return;
        if (!run.loose.length) return step();
        shed(run.loose);
        const names = [...new Set(run.loose.map((t) => k.look.nameOf(t)))].join(", the ");
        wrongly(peelAdvice(peeled(w, run.loose)) || { title: "It fell to pieces", why: `The ${names} ${run.loose.length > 1 ? "were" : "was"} only lying there.`, fix: ["Glue or screw everything to one piece of card, the battery and the switch too."] });
        run.over = true;
      });
    } });
    const wrongly = (tip) => { k.say(tip.title + ".", "warn"); k.course({ fail: tip, at: run.job }); };
    const step = () => { const job = C.RUNS[run.job]; run.job += 1; k.course({ pass: job, at: run.job }); const next = C.RUNS[run.job]; if (!next) return k.course({ done: "motor" }); k.say(`${job.name}: done. ${next.say || ""}`, "good"); };
    run.step = step;
    stage.cast(root);
    stage.wake();
    k.course({ start: "motor" });
    k.say(s.why[0] || "Four tests. Turn the key and let it run.", s.why.length ? "warn" : "info");
  }
  /* the switches on the thing itself move, and its bulbs light */
  function switches(way) {
    const w = k.world(), on = Object.fromEntries(w.items.filter((t) => t.kind === "switch" || t.kind === "rocker").map((t) => [t.id, t.kind === "rocker" ? way : !!way])), f = M.flow(w, on);
    for (const t of w.items) { const e = k.nodes.get(t.id); if (t.kind === "switch" || t.kind === "rocker") e?.set?.(t.kind === "rocker" ? way : !!way); if (t.kind === "bulb") e?.light?.(f.bulbs[t.id] || 0); }
    k.stage.wake();
  }
  function again(quiet) {
    if (!run) return;
    if (run.kind !== "truck" || run.lost) { stop(); k.redraw(); start(M.study(k.world())); return; }
    off();
    if (run.yard) run.scene.cones.forEach((c, i) => { c.rotationQuaternion = null; c.position = V3([C.YARD.cones[i][0], 0.08, C.YARD.cones[i][1]]); }); else { run.arm = 0; run.scene.arm(0); }
    Object.assign(run, { r: run.yard ? C.newDrive() : C.newRun(), over: false, bumped: false });
    k.course({ start: "truck", yard: run.yard });
    stand();
    wake();
    if (!quiet) k.say(run.yard ? "Back where you began, with the cones stood up." : "Back at the start line.");
  }
  function go(where) { place = where; if (run) { stop(); k.redraw(); start(M.study(k.world())); } }
  function start(s) {
    if (s.type === "robot" || s.type === "drone") run = bots[s.type](s, place === "yard"); else if (deeds[s.type]) run = deeds[s.type](s); else if (s.type === "truck") truck(s); else if (s.type === "crane" || s.type === "hoist") crane(s); else if (s.type === "motor") motor({ ...s, A: M.anatomy(k.world()) });
    k.drawKeys();
    return !!run;
  }
  function stop() { if (!run) return; hum(0); const r = run; r.gone = true; r.panel.letGo(); run = null; r.floor.dispose(false, false); r.rig.dispose(false, false); k.host.innerHTML = ""; }

  return {
    start, stop, again,
    get kind() { return run?.kind; }, get state() { return run?.state || run?.r; }, get panel() { return run?.panel; },
    go,
    get place() { return place; },
    /** Where to stand: beside the truck on the course, behind it in the yard. */
    view() {
      if (run?.view) return run.view();
      if (run?.kind !== "truck") return null;
      const { x, z, way, up = 0 } = run.r;
      return run.yard ? { target: [x, 2, z], alpha: way + Math.PI, beta: 1.06, across: 19, deep: 9 } : { target: [x - SHIFT + 3, DECK + 2.2 + up / 2, 0], alpha: -Math.PI / 2 - 0.42, beta: 1.12, across: 18, deep: 8.5 };
    },
    keys: () => [
      { id: "again", icon: UI.again, name: run?.kind === "truck" ? (run.yard ? "Start again" : "Back to the start line") : "Start again", press: () => again() },
      ...(run?.yard !== undefined ? [run.yard ? { id: "course", icon: UI.trophy, name: { truck: "Run the hurdle course", robot: "Run the maze", drone: "Fly the course" }[run.kind], press: () => go("course") } : { id: "yard", icon: UI.steer, name: run.kind === "drone" ? "Fly anywhere you like, in the yard" : "Drive anywhere you like, in the yard", press: () => go("yard") }] : []),
    ],
    tick(dt) {
      if (!run) return false;
      if (run.tick) return run.tick(dt);
      if (run.kind === "truck") {
        if (run.still) return false;
        for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n && run; i++) ride(dt / n);
        const q = run?.r, waits = q && ((q.wait && !q.open) || (q.open && run.arm < 1.35) || (q.parked && !q.bay)); // the barrier, or a parking place, is making up its mind
        if (run && Math.abs(q.v) < 0.05 && !(run.on && run.gas) && !waits) { run.still = true; hum(0); }
        return true;
      }
      if (run.c) {
        if (!run.wind && !run.swing && !run.c.tip) { hum(0); return false; }
        for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n && run; i++) lift(dt / n);
        return true;
      }
      const going = run.on && run.s.motors.some((m) => m.spin);
      if (going && run.job === 0 && (run.ran += dt) > 4) run.step();
      if (going) for (const t of run.turns) { t.a += (t.m.spin || 0) * t.v * 16 * dt; about(t.n, t.axis, t.a); }
      return going;
    },
  };
}
