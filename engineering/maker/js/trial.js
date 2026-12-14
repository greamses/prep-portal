/* TRYING IT OUT. machine.js has said what was built; this puts it on the test track or by its
   crate, gives it the right controls, and moves it. A truck gets a key and pedals, a crane two
   sticks, and anything else with a motor just a switch. */
import { UI } from "/utils/components/ui-icons.js";
import { panel } from "./console.js";
import { hum } from "./sound.js";
import * as M from "./machine.js";
import { sub, turn } from "./world.js";

/* k: { stage, T, look, root, nodes (id → entry), say, dash, pass, host (the panel's element), drawKeys, redraw } */
export function createTrial(k) {
  let run = null;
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

  /* ── on the track ── */
  function truck(s) {
    const { T, stage } = k, floor = T.group("track");
    T.track(floor);
    const rig = T.group("rig"), hold = T.group("hold", rig), from = [s.at[0], s.low, s.at[2]]; // the middle of its weight stands over the rig, and it looks along the track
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
    const p = panel(k.host, "Truck controls");
    run = { kind: "truck", s, r: M.newRun(), floor, rig, turns, on: false, gas: 0, brake: 0, panel: p, still: false };
    run.key = p.ignition({ on: "Turn the key on", off: "Turn the key off", key: "k", turn: turnKey });
    run.speed = p.dial({ max: 80, unit: "cm/s", step: 20 });
    run.screen = p.screen({ rows: ["gone", "slope", "load"] });
    p.pedal({ kind: "stop", name: "Brake (hold)", label: "brake", key: ["ArrowDown", "s"], on: (v) => { run && ((run.brake = v), wake()); } });
    p.pedal({ kind: "go", name: "Accelerator (hold)", label: "go", key: ["ArrowUp", "w"], on: (v) => { if (!run) return; run.gas = v; if (v > 0.2 && !run.on && !run.nagged) { run.nagged = true; k.say("Nothing happens: turn the key first.", "warn"); } wake(); } });
    stage.cast(rig); stage.cast(floor);
    ride(0);
    k.say(s.why[0] || "Turn the key, then press the right-hand pedal to go and the left one to stop.", s.why.length ? "warn" : "info");
  }
  const wake = () => { if (run) run.still = false; k.stage.wake(); };
  const spin = () => (run.on && run.gas && run.s.drive ? (run.s.drive.motor.spin || 0) * run.gas : 0);
  function turnKey() {
    run.on = !run.on;
    run.key.set(run.on);
    switches(run.on ? 1 : 0);
    run.nagged = true;
    wake();
    if (!run.on) { hum(0); return k.say("Switched off."); }
    if (run.r.home || run.r.x <= -8 || run.lost) again(true);
    const { drive } = run.s;
    k.say(!drive ? run.s.why[0] || "The motor is not driving the wheels." : !drive.motor.spin ? drive.motor.why : drive.motor.spin * drive.sign < 0 ? "The key is on. The current goes through the motor the other way, so it will drive backwards." : "The key is on. Press the right-hand pedal to go.", drive?.motor.spin * drive?.sign > 0 ? "info" : "warn");
  }
  function ride(dt) {
    const { r, s } = run, what = dt ? M.roll(r, dt, s, spin(), run.brake) : (M.roll(r, 0, s, 0, 0), null);
    const bob = Math.max(...s.roll.map((a) => a.rough)) * Math.sin(r.turned / s.roll[0].r);
    run.rig.position = V3([r.x, 0.16 + r.up + bob * 0.5 + (s.one ? 0.2 : 0), 0]);
    run.rig.rotation.z = r.lean - (s.one ? 0.12 : 0);
    run.turns.forEach((t) => about(t.n, t.axis, t.of()));
    k.follow(r.x, (r.up || 0) / 2);
    run.speed.set(Math.abs(r.v));
    run.screen.set([`${Math.max(0, r.x).toFixed(0)} cm`, `${Math.round((r.lean * 180) / Math.PI)}°`, `${s.load * 100} g`]);
    if (!dt) return;
    const pw = spin();
    hum(pw ? 0.15 + 0.85 * Math.min(1, Math.abs(r.v) / 60) * Math.max(run.gas, 0.3) : 0, pw ? Math.max(0, 1 - Math.abs(r.v) / 40) : 0);
    if (r.x > M.TRACK.bumps[1] + 8 && !run.lost) k.pass("bumps");
    if (r.v > 45) k.pass("quick");
    if (what === "loose") { run.lost = true; shed(s.loose); k.say(`The ${k.look.nameOf(s.loose[0])}${s.loose.length > 1 ? " and more" : ""} shook off: nothing was holding ${s.loose.length > 1 ? "them" : "it"}. Glue or screw everything that matters, and carry loads in a box with sides.`, "warn"); }
    if (what === "back") { turnKey(); k.say("It has run backwards to the end of the road. Swap the motor's two wires over and it will go the other way.", "warn"); }
    if (what === "stall") k.say(s.drive.ratio < 2.5 ? "It has stalled: the motor is not strong enough for this slope. Let a small gear turn a big one: slower, but stronger." : "It has stalled: the load is too heavy. Take some blocks off.", "warn");
    if (what === "slip") k.say(s.drive.axle.tyre ? "The wheels are slipping: there is not enough weight on them." : "The wheels are slipping on the card. Give them rubber bands for tyres.", "warn");
    if (what === "flag") {
      turnKey();
      if (!run.lost) { k.pass("flag"); if (s.load >= 4) k.pass("load"); }
      k.say(run.lost ? "It reached the flag, but not in one piece. Fix it better and go again." : `It is at the flag${s.load ? `, carrying ${s.load * 100} g` : ""}! ${s.load >= 4 ? "That is a proper truck." : "Now put some blocks in it and try again."}`, run.lost ? "warn" : "good");
    }
  }

  /* ── at the crate ── */
  function crane(s) {
    const { T, stage } = k, floor = T.group("yard"), all = T.group("crane"), w = k.world(), c = M.newLift(s);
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
    run = { kind: "crane", s, c, floor, rig: all, head, shaft, fall, fall2, hook, wind: 0, swing: 0, blocks: 2, panel: p, axis: turn(s.spool.q, [0, 0, 1]), wound: 0 };
    if (s.pin) p.stick({ name: "Turn the crane: left and right", label: "turn", y: false, keys: { ArrowLeft: "left", ArrowRight: "right", a: "left", d: "right" }, on: (x) => { if (run) { run.swing = x; wake(); } } });
    run.screen = p.screen({ rows: ["load", "height", "tipping"], bar: true });
    run.off = p.button({ name: "Let go of the crate", label: "let go", key: " ", icon: UI.arrowDown, press: letGo });
    p.stick({ name: "Wind the string: up and down", label: "hook", x: false, keys: { ArrowUp: "up", ArrowDown: "down", w: "up", s: "down" }, on: (x, y) => { if (run) { if (Math.sign(run.wind) !== Math.sign(y)) switches(Math.sign(y)); run.wind = y; wake(); } } });
    crate();
    stage.cast(all); stage.cast(floor);
    lift(0);
    k.say(s.why[0] || (s.pin ? "Lower the hook to the crate, lift it, and swing it over to the platform." : "Lower the hook to the crate and lift it. Nothing lets this one turn: a bolt through two discs would."), s.why.length ? "warn" : "info");
  }
  function crate() { run.crate?.dispose(false, false); run.crate = k.T.crate(run.blocks, run.floor); k.stage.cast(run.crate); lift(0); }
  function winding() {
    const m = run.s.motor, y = run.wind;
    if (!y || !m || m.why) return 0;
    const v = y > 0 ? m.spin : m.back;
    return m.rocker || y > 0 ? (m.rocker ? Math.sign(y) : 1) * Math.abs(v) * Math.abs(y) : Math.abs(m.spin) * Math.abs(y);
  }
  function lift(dt) {
    const { c, s } = run, pw = winding(), was = c.hook, what = dt ? M.work(c, dt, s, pw, run.swing, run.blocks) : null, at = M.hookAt(c, s), B = k.stage.B;
    if (run.wind && s.motor?.why && !run.told) { run.told = true; k.say(s.motor.why, "warn"); }
    if (run.wind < 0 && s.motor && !s.motor.why && !s.motor.rocker && !run.told) { run.told = true; k.say("This switch can only turn the motor one way, so the hook only winds up. An up-and-down switch would let it down again.", "warn"); }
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
    if (what === "up") { k.pass("lift"); if (run.blocks >= 4) k.pass("heavy"); k.say("Up it comes."); }
    if (what === "stall") k.say("The motor cannot lift that much on one string. Use a hook with a pulley of its own, and two strings share the load.", "warn");
    if (what === "bump") k.say("Mind out: lift it higher before you swing it round.", "warn");
    if (what === "down") k.say("It is on the platform. Let go of it.", "good");
    if (what === "tip") { hum(0); k.say("It has tipped over! Make the base wider, put weights behind the tower, or lift less.", "warn"); k.move(0.9, (t) => { if (run) { run.fallen = 0.3 + t * t * 1.05; lift(0); } }); }
  }
  function tip(a) {
    const { a: p, b: q } = run.c.edge, d = [q[0] - p[0], 0, q[1] - p[1]], L = Math.hypot(...d), u = d.map((x) => x / L), B = k.stage.B;
    const Q = B.Quaternion.RotationAxis(V3(u), -a), e = V3([p[0], 0.14, p[1]]), moved = e.clone();
    e.rotateByQuaternionToRef(Q, moved);
    run.rig.rotationQuaternion = Q;
    run.rig.position = e.subtract(moved);
    run.tipped = true;
  }
  function letGo() { const what = M.unhook(run.c); if (!what) return k.say("Put it down on something first.", "warn"); if (what === "placed") k.pass("placed"); k.say(what === "placed" ? "Set down on the platform. That is what cranes are for." : "Let go.", "good"); wake(); lift(0); }

  /* ── anything else with a motor ── */
  function motor(s) {
    const { T, stage } = k, turns = [], done = new Set();
    for (const m of s.motors) for (const [b, v] of m.speed) if (!done.has(b)) { done.add(b); const set = (s.A?.bodies.get(b) || []).filter((t) => t.kind !== "motor"), t = set[0]; if (!t) continue; const n = pivot("turning", t.p, k.root); take(set, n, t.p); turns.push({ n, axis: m.axis, v, m, a: 0 }); }
    const p = panel(k.host, "Switch");
    run = { kind: "motor", s, turns, on: false, panel: p, rig: T.group("rig"), floor: T.group("floor") };
    run.key = p.ignition({ on: "Switch it on", off: "Switch it off", key: "k", turn() { run.on = !run.on; run.key.set(run.on); switches(run.on ? 1 : 0); hum(run.on && s.motors.some((m) => m.spin) ? 0.6 : 0); wake(); const bad = s.motors.find((m) => m.why); k.say(run.on ? (bad ? bad.why : turns.length ? "Round it goes." : "The motor runs, but there is nothing on its shaft.") : "Switched off.", run.on && bad ? "warn" : "info"); } });
    stage.wake();
    k.say(s.why[0] || "Turn the key.", s.why.length ? "warn" : "info");
  }
  /* the switches on the thing itself move, and its bulbs light */
  function switches(way) {
    const w = k.world(), on = Object.fromEntries(w.items.filter((t) => t.kind === "switch" || t.kind === "rocker").map((t) => [t.id, t.kind === "rocker" ? way : !!way])), f = M.flow(w, on);
    for (const t of w.items) { const e = k.nodes.get(t.id); if (t.kind === "switch" || t.kind === "rocker") e?.set?.(t.kind === "rocker" ? way : !!way); if (t.kind === "bulb") e?.light?.(f.bulbs[t.id] || 0); }
    k.stage.wake();
  }
  function again(quiet) {
    if (!run) return;
    const { on } = run;
    if (run.kind !== "truck" || run.lost) { stop(); k.redraw(); start(M.study(k.world())); if (on && run?.kind === "truck") { run.on = true; run.key.set(true); switches(1); } return; }
    run.r = M.newRun();
    ride(0);
    if (!quiet) k.say("Back at the start line.");
  }
  function start(s) {
    if (s.type === "truck") truck(s); else if (s.type === "crane") crane(s); else if (s.type === "motor") motor({ ...s, A: M.anatomy(k.world()) });
    k.drawKeys();
    return !!run;
  }
  function stop() { if (!run) return; hum(0); const r = run; r.panel.letGo(); run = null; r.floor.dispose(false, false); r.rig.dispose(false, false); k.host.innerHTML = ""; }

  return {
    start, stop, again,
    get kind() { return run?.kind; }, get panel() { return run?.panel; },
    view: () => (run?.kind === "truck" ? { target: [2, 2.6, 0], alpha: -Math.PI / 2 + 0.42, beta: 1.12, across: 17, deep: 8 } : null),
    keys: () => [
      { id: "again", icon: UI.undo, name: run?.kind === "truck" ? "Back to the start line" : "Start again", press: () => again() },
      ...(run?.kind === "crane" ? [{ id: "load", icon: UI.box, name: "Another block in the crate", press() { if (!run || run.c.held) return k.say("Put the crate down and let go of it first.", "warn"); run.blocks = run.blocks >= M.CRATE.most ? 1 : run.blocks + 1; crate(); k.say(`${run.blocks} block${run.blocks > 1 ? "s" : ""} in the crate: ${run.blocks * 100} g.`); } }] : []),
    ],
    tick(dt) {
      if (!run) return false;
      if (run.kind === "truck") {
        if (run.still) return false;
        for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n && run; i++) ride(dt / n);
        if (run && Math.abs(run.r.v) < 0.05 && !(run.on && run.gas)) { run.still = true; hum(0); }
        return true;
      }
      if (run.kind === "crane") {
        if (!run.wind && !run.swing && !run.c.tip) { hum(0); return false; }
        for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n && run; i++) lift(dt / n);
        return true;
      }
      const going = run.on && run.turns.some((t) => t.m.spin);
      if (going) for (const t of run.turns) { t.a += (t.m.spin || 0) * t.v * 16 * dt; about(t.n, t.axis, t.a); }
      return going;
    },
  };
}
