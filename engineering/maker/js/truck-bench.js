/* The truck on the bench: how it goes together out of its things, and the drive. The steps
   themselves (cutting, gluing, wiring...) are main.js's; the rules are truck.js's. */
import { UI } from "/utils/components/ui-icons.js";
import { CARD, holds } from "./cut.js";
import * as R from "./truck.js";
import { panel } from "./console.js";
import { hum } from "./sound.js";

const SVG = `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M3 12h25v15H3z" fill="#c9995f" stroke="#8a5f33" stroke-width="2"/><path d="M31 8h10l4 9v10H31z" fill="#dfb783" stroke="#8a5f33" stroke-width="2" stroke-linejoin="round"/><path d="M34 11h6l3 6h-9z" fill="#9fd8f0"/><path d="M3 27h42v3H3z" fill="#8a5f33"/><circle cx="12" cy="31" r="5.5" fill="#c9995f" stroke="#2a2723" stroke-width="2"/><circle cx="37" cy="31" r="5.5" fill="#c9995f" stroke="#2a2723" stroke-width="2"/><circle cx="12" cy="31" r="1.4" fill="#2a2723"/><circle cx="37" cy="31" r="1.4" fill="#2a2723"/></svg>`;

export const truck = {
  id: "truck", title: "Cardboard truck", saved: "My cardboard truck", what: "Axles, gears and a motor. Drive it up a ramp with a load.", svg: SVG, rules: R,
  fresh: { gears: null, load: 0 },
  names: { straw: "straw", axle: "axle", wheel: "wheel", motor: "motor", battery: "battery", switch: "switch", bed: "load bed", cab: "cab", fin: "fin" },
  done: {
    punch: "Four wheels, each with its hole in the middle.", straws: "Both straws are in place.", axles: "They spin freely in their straws.", wheels: "Four wheels on.", motor: "The motor sits beside the back axle.",
    screws: "Both screws are tight. The motor cannot move.", power: "Battery and switch are stuck down.", bed: "The bed is on. It still needs glue.", cab: "That looks like a truck. Now glue it.", fin: "Nobody else has one like it. Now glue it.",
  },
  create(k) {
    const { T, V } = k, { AXLE, MOTOR, GEARS, WHEEL } = R;
    const STAND = WHEEL - AXLE.y; // how high the chassis is on its wheels
    const now = () => k.now, state = () => k.state;
    let run = null, on = false, power = null, litter = [], dash = null, gas = 0, brake = 0, wired = null, still = true;

    function fitGears(which) {
      const n = now();
      n.gearSet?.forEach((g) => g.dispose(false, false));
      const g = GEARS[which], a = T.gear(g.motor, n.motor.shaft, null), b = T.gear(g.axle, n.axles[0], null);
      a.position.z = 3.5 - MOTOR.z;
      b.position.z = 3.5;
      n.gearSet = [a, b];
      k.cast();
    }

    /* ── the drive ── */
    const share = (j) => k.count(j)[0] / k.count(j)[1];
    /* the key lets the current through, and the pedal says for how much of the time */
    const spin = () => { if (!on || !gas) return 0; const s = (wired ??= R.drive(state().wires).spin); return Math.sign(s) * Math.min(0.8, Math.abs(s)) * gas; };
    const setup = () => ({ spin: spin(), brake, gear: state().gears || "fast", load: state().load, glue: { bed: share("bed"), cab: share("cab") }, round: state().neat.wheels ?? 0.8 });
    const sweep = () => { hum(0); litter.forEach((n) => n.dispose(false, false)); litter = []; };
    function start() {
      const n = now();
      on = false;
      wired = null;
      still = true;
      run = R.newRun();
      if (n.fallen) { sweep(); k.rebuild(); return; } // it is put together again (and this is called once more)
      n.blocks?.forEach((b) => b.dispose());
      n.blocks = Array.from({ length: state().load }, (_, i) => {
        const b = T.block(i, k.body);
        b.position = V(-6.6 + (i % 3) * 2.8, CARD * 1.5 + 0.87, i < 3 ? -1.35 : 1.35);
        return b;
      });
      k.cast();
      n.switch?.set(false);
      power = setup();
      ride(0);
      dash?.key.set(false);
      k.drawKeys();
    }
    function flip(to) {
      on = to;
      power = setup();
      now().switch?.set(on);
      dash?.key.set(on);
      still = false;
      k.wake();
      if (!on) hum(0);
    }
    /* the key turned: by hand */
    function turnKey() {
      if (!run) return;
      if (!on && (run.home || run.x <= -8 || now().fallen)) start();
      flip(!on);
      if (!on) return k.say("Switched off. It rolls to a stop.");
      k.say(spinsBack() ? "The key is on. It is wired the other way round, so the right-hand pedal will drive it backwards." : wired ? "The key is on. Press the right-hand pedal to go." : "The key is on, but the motor gets no current. Look at the wires again.", wired && !spinsBack() ? "info" : "warn");
    }
    const spinsBack = () => (wired ??= R.drive(state().wires).spin) < 0;
    function foot(which, v) {
      if (which === "gas") gas = v; else brake = v;
      if (!run) return;
      if (which === "gas" && v > 0.2 && !on && !run.nagged) { run.nagged = true; k.say("Nothing happens: turn the key first.", "warn"); }
      still = false;
      k.wake();
    }
    function ride(dt) {
      power = { ...power, spin: spin(), brake };
      const n = now(), t = power, what = dt ? R.roll(run, dt, t) : null;
      const back = R.ground(run.x + AXLE.x[0]), front = R.ground(run.x + AXLE.x[1]);
      k.rig.position.x = run.x;
      k.body.position.y = STAND + 0.07 + (back + front) / 2 + (1 - t.round) * 0.22 * Math.sin(run.turned);
      k.body.rotation.z = run.lean || 0;
      n.axles.forEach((a) => { a.rotation.z = -run.turned; });
      n.motor.shaft.rotation.z = run.turned * GEARS[t.gear].ratio;
      k.look(run.x, (back + front) / 4);
      k.dash(`${Math.abs(run.v).toFixed(0)} cm/s   ${Math.max(0, run.x).toFixed(0)} cm`);
      dash?.speed.set(Math.abs(run.v));
      const slope = Math.round(((run.lean || 0) * 180) / Math.PI);
      dash?.screen.set([`${Math.max(0, run.x).toFixed(0)} cm`, `${slope}°`, t.gear]);
      if (dt) hum(t.spin ? 0.15 + 0.85 * Math.min(1, Math.abs(run.v) / 60) * Math.max(gas, 0.3) : 0, t.spin ? Math.max(0, 1 - Math.abs(run.v) / 40) : 0);
      R.passed(run, t).forEach(k.pass);
      if (what === "bed" || what === "cab") fall(what);
      if (what === "back") { flip(false); k.say("It has run backwards to the end of the road. The current goes through the motor the other way round: turn the truck over and swap the motor's two wires.", "warn"); }
      if (what === "stall") k.say(t.load ? "It has stalled: the load is too heavy for these gears on this slope. Try the strong gears, or take some blocks off." : "It has stalled: not enough push for the slope. Try the strong gears.", "warn");
      if (what === "flag") {
        flip(false);
        const whole = !run.lost.cab && !run.lost.bed;
        k.say(!whole ? "It reached the flag, but not in one piece. Glue it better and go again."
          : `It is at the flag${state().load ? `, carrying ${Math.round(state().load * R.LOAD.each * 1000)} g` : ""}! ${state().load >= 4 ? "That is a proper truck." : "Now load it up and try again."}`, whole ? "good" : "warn");
      }
    }
    /* a badly glued piece comes off and lands beside the track, with whatever was in it */
    function fall(id) {
      const n = now(), off = id === "bed" ? [n.bed.node, ...n.blocks] : [n.cab.node, ...(n.fin ? [n.fin.node] : [])];
      n.fallen = true;
      if (id === "bed") n.blocks = [];
      off.forEach((x, i) => { litter.push(x); k.toss(x, (from) => V(from.x + i * 1.7 - 2, 1 + (i ? 0 : 0.8), (i % 2 ? 1 : -1) * (8 + i)), i); });
      k.say(`The ${id === "bed" ? "load bed" : "cab"} has shaken off! It had too little glue. Take it back and glue it properly.`, "warn");
      k.drawKeys();
    }

    return {
      tall: STAND,
      view: (s) => (s.kind === "test" ? { target: [2, 2.6, 0], alpha: -Math.PI / 2 + 0.42, beta: 1.12, across: 17, deep: 7.5 } : null),
      make(id, parent, meta) {
        if (id.startsWith("straw")) return { node: T.straw(parent, meta, id === "straw0") };
        if (id.startsWith("axle")) return { node: T.skewer(parent, meta) };
        if (id.startsWith("wheel")) return { node: T.wheel(parent, meta) };
        if (id === "motor") return T.motor(parent, meta);
        if (id === "battery") return { node: T.battery(parent, meta) };
        if (id === "switch") { const s = T.toggle(parent, meta); s.set(false); return s; }
        if (id === "fin") return { node: T.fin(state().shapes?.fin || R.FIN, parent, meta) };
        const b = T.net(id, parent, () => meta);
        for (let i = 0; i < 4; i++) b.fold(i, 1);
        if (id === "cab") b.node.rotation.x = Math.PI; // its open side goes down on the chassis
        return b;
      },
      blank: (parent, meta, o) => T.wheel(parent, meta, o),
      /* how high a thing lies when it is waiting on the mat, and how far apart they wait */
      lies: (id) => (id.startsWith("wheel") ? WHEEL : /^(straw|axle)/.test(id) ? 0.45 : id === "bed" ? 0.35 : id === "fin" ? 0.3 : id === "cab" ? 5.1 : 1.1),
      gap: (id) => (id.startsWith("wheel") ? 4.6 : 6.5),
      assemble(s) {
        const n = now(), { has, put, body } = k;
        T.flat("chassis", body, null);
        if (has("straws")) { put("straw0"); put("straw1"); }
        // what turns together hangs on its axle
        n.axles = AXLE.x.map((x) => {
          const g = T.group("turning", body, V(x, AXLE.y, 0));
          if (has("axles")) T.skewer(g, null);
          if (has("wheels")) for (const z of [-4.15, 4.15]) T.wheel(g, null).position.z = z;
          return g;
        });
        if (has("motor")) n.motor = put("motor");
        if (has("gears") && state().gears) fitGears(state().gears);
        if (has("power")) { put("battery"); n.switch = put("switch"); }
        if (has("screws")) for (const p of R.SCREWS) { const q = T.screw(body, null); q.position = V(...p); q.rotation.x = Math.PI; }
        if (has("bed")) n.bed = put("bed");
        if (has("cab")) n.cab = put("cab");
        if (has("fin") && state().shapes?.fin) n.fin = put("fin");
        void s;
      },
      glueOn: (joint) => k.has(`glue-${joint}`),
      cordSag: (i) => -0.9 - i * 0.3,
      screw(at, i) { const n = T.screw(k.body, { screw: i }), p = R.SCREWS[i]; n.position = V(...p); n.rotation.x = Math.PI; return { node: n, out: -0.8 }; },
      screws: () => R.SCREWS.length,
      choices() {
        Object.keys(GEARS).forEach((key, i) => {
          const n = T.group("pair", k.rig, V((i ? 1 : -1) * 4.6, 0.4, -7.6)), g = GEARS[key], meta = { choice: key };
          n.rotation.x = Math.PI / 2;
          T.gear(g.motor, n, meta).position.x = -1.5;
          T.gear(g.axle, n, meta).position.x = 0.5;
          T.box(6, 4, 0.3, V(0, 0, 0.2), T.mat("#ffffff", { alpha: 0.01 }), n, meta).visibility = 0.01;
        });
      },
      choose: fitGears,
      says: (key) => `${GEARS[key].name}: ${GEARS[key].what}.`,

      floor: (parent) => T.track(parent),
      start, sweep,
      tick(dt) {
        if (!run || still) return false;
        for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.02)); i < n; i++) ride(dt / n);
        if (Math.abs(run.v) < 0.05 && !(on && gas)) { still = true; hum(0); } // at rest, until something is pressed
        return true;
      },
      /* a driver's place: the key, the dials, and a pedal for each foot */
      console(host) {
        gas = brake = 0;
        const p = panel(host, "Truck controls");
        dash = { key: p.ignition({ on: "Turn the key on", off: "Turn the key off", key: "k", turn: turnKey }), speed: p.dial({ max: 80, unit: "cm/s", step: 20 }), screen: p.screen({ rows: ["gone", "slope", "gears"] }) };
        p.pedal({ kind: "stop", name: "Brake (hold)", label: "brake", key: ["ArrowDown", "s"], on: (v) => foot("brake", v) });
        p.pedal({ kind: "go", name: "Accelerator (hold)", label: "go", key: ["ArrowUp", "w"], on: (v) => foot("gas", v) });
        return p;
      },
      keys: () => [
        { id: "again", icon: UI.undo, name: "Back to the start line", press() { start(); k.say("Back at the start line."); } },
        { id: "load", icon: UI.box, name: "Put a block in the bed", press() {
          const s = state();
          s.load = s.load >= R.LOAD.most ? 0 : s.load + 1;
          k.keep();
          start();
          k.say(s.load ? `${s.load} block${s.load > 1 ? "s" : ""} in the bed: ${Math.round(s.load * R.LOAD.each * 1000)} g.` : "The bed is empty.");
        } },
        { id: "swap", icon: UI.gear, name: "Change the gears", press() {
          state().gears = state().gears === "fast" ? "strong" : "fast";
          k.keep();
          start();
          fitGears(state().gears);
          k.say(`${GEARS[state().gears].name}: ${GEARS[state().gears].what}.`);
        } },
        { id: "rewire", icon: UI.circuit, name: "Turn it over and change the wires", press() { sweep(); k.mend("wire"); } },
        ...(holds(...k.count("bed")) && holds(...k.count("cab")) ? [] : [{ id: "reglue", icon: UI.droplet, name: "Glue the body again", press() { sweep(); k.mend(`glue-${holds(...k.count("cab")) ? "bed" : "cab"}`); } }]),
      ],
    };
  },
};
