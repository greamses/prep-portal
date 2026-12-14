/* The crane on the bench: how it goes together out of its things, threading its string, and
   working it. The steps themselves are main.js's; the rules are crane.js's. */
import { UI } from "/utils/components/ui-icons.js";
import { holds } from "./cut.js";
import * as R from "./crane.js";
import { panel } from "./console.js";
import { hum } from "./sound.js";

const SVG = `<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M8 34h22v4H8z" fill="#8a5f33"/><path d="M15 12h8v22h-8z" fill="#c9995f" stroke="#8a5f33" stroke-width="2"/><path d="M15 12l8 11M23 12l-8 11M15 23l8 11M23 23l-8 11" stroke="#8a5f33" stroke-width="1.4"/><path d="M4 6h40v6H4z" fill="#dfb783" stroke="#8a5f33" stroke-width="2"/><path d="M3 12h8v7H3z" fill="#868e96"/><circle cx="39" cy="12" r="2.6" fill="#f2b705"/><path d="M39 14v8" stroke="#2a2723" stroke-width="1.8"/><path d="M34 24h10v9H34z" fill="#e8590c"/></svg>`;

export const crane = {
  id: "crane", title: "Cardboard crane", saved: "My cardboard crane", what: "Pulleys, a winch and balance. Lift a crate without tipping over.", svg: SVG, rules: R,
  fresh: { rig: null, threaded: 0, blocks: 1, coins: 0 },
  names: { disc: "disc", tower: "tower", jib: "arm", motor: "motor", spool: "spool", trolley: "trolley", tray: "tray", battery: "battery", rocker: "switch" },
  done: {
    punch: "Both discs have their hole in the middle.", disc: "It sits in the middle. Now glue it.", top: "It turns on the first one. Now it needs its axle.", bolt: "Tight, and the top disc still turns.", tower: "It stands up. Glue it before it falls over.",
    jib: "There is the arm. Now glue it.", motor: "The motor sits on the arm.", screws: "Both screws are tight. The motor cannot move.", lift: "Winch, trolley and tray are on.", power: "Battery and switch are on the tower.", thread: "The string runs all the way from the spool to the hook.",
  },
  create(k) {
    const { T, V, B } = k;
    const now = () => k.now, state = () => k.state;
    let c = null, sticks = { turn: 0, slide: 0, wind: 0 }, cab = null, litter = [], upright = true, shown = 0;

    /* ── the string: from the spool, along the arm, over the trolley's pulley and down ── */
    const spoolTop = () => V(R.PLACES.spool[0], R.PLACES.spool[1] + R.SPOOL, R.LINE_Z);
    function stringPath(trolley, hook, upTo = 3) {
      const r = R.TROLLEY.r, y = R.TROLLEY.y, two = state().rig === "two", path = [spoolTop(), V(trolley, y + r, R.LINE_Z)];
      if (upTo < 2) return path.slice(0, 1 + upTo);
      for (let i = 1; i <= 6; i++) { const a = Math.PI / 2 - (i / 6) * (Math.PI / 2); path.push(V(trolley + Math.cos(a) * r, y + Math.sin(a) * r, R.LINE_Z)); }
      if (upTo < 3) return path;
      const x = trolley + r;
      if (!two) return [...path, V(x, hook + 1.65, R.LINE_Z)];
      const q = 0.6; // round under the hook's own pulley, and up to the trolley again
      for (let i = 0; i <= 8; i++) { const a = -(i / 8) * Math.PI; path.push(V(x - q + Math.cos(a) * q, hook + 2.15 + Math.sin(a) * q, R.LINE_Z)); }
      return [...path, V(x - 2 * q, y - 0.9, R.LINE_Z)];
    }
    function drawString(trolley, hook, upTo) {
      const n = now();
      n.string?.dispose();
      const path = stringPath(trolley, hook, upTo);
      n.string = path.length > 1 ? T.tube(path, 0.06, T.string(), n.turn, null, 6) : null;
      if (n.string) n.string.isPickable = false;
    }
    const hookOff = () => (state().rig === "two" ? -0.6 : 0); // two strings hang either side of its middle
    function hangHook() {
      const n = now();
      n.hook?.node.dispose(false, false);
      n.hook = T.hook(state().rig === "two", n.turn, null);
      n.hook.node.position = V(9 + R.TROLLEY.r + hookOff(), 9 - R.STAND, R.LINE_Z);
      k.cast();
    }

    /* ── working it ── */
    const share = (j) => k.count(j)[0] / k.count(j)[1];
    const setup = () => ({ rig: state().rig || "one", blocks: state().blocks, coins: state().coins, glue: { tower: share("tower"), jib: share("jib") } });
    const sweep = () => { hum(0); litter.forEach((n) => n.dispose(false, false)); litter = []; };
    function start() {
      const n = now();
      sticks = { turn: 0, slide: 0, wind: 0 };
      if (n.fallen) { sweep(); k.rebuild(); return; }
      c = R.newLift();
      upright = R.drive(state().wires, 1).spin > 0;
      n.crate?.dispose(false, false);
      n.crate = T.crate(state().blocks, k.floor);
      n.coins?.forEach((x) => x.dispose());
      n.coins = Array.from({ length: state().coins }, (_, i) => T.coin(n.tray.node, i));
      k.cast();
      show();
      k.drawKeys();
    }
    function show() {
      const n = now();
      n.turn.rotation.y = c.turn;
      n.trolley.node.position.x = c.trolley;
      const y = c.hook - R.STAND, x = c.trolley + R.TROLLEY.r;
      n.hook.node.position = V(x + hookOff(), y, R.LINE_Z);
      const wound = (c.hook * R.RIGS[state().rig].falls - c.trolley) / R.SPOOL;
      n.spool.turn.rotation.z = -wound;
      n.trolley.sheave.rotation.z = -wound * 0.7;
      if (n.hook.sheave) n.hook.sheave.rotation.z = wound * 0.5;
      drawString(c.trolley, y, 3);
      const off = hookOff(); // the hook's middle, seen from above
      n.crate.position = V(c.crate[0] + (c.held ? off * Math.cos(c.turn) : 0), c.crate[2], c.crate[1] - (c.held ? off * Math.sin(c.turn) : 0));
      n.crate.rotation.y = c.held ? c.turn : n.crate.rotation.y;
      // leaning over the edge of its base, toward the load
      const [hx, hz] = R.hookAt(c), far = Math.hypot(hx, hz) || 1, ux = hx / far, uz = hz / far, edge = Math.min(7.5 / Math.max(Math.abs(ux), 1e-6), 6 / Math.max(Math.abs(uz), 1e-6));
      const q = B.Quaternion.RotationAxis(V(uz, 0, -ux), c.tip), pivot = V(ux * edge, -R.STAND, uz * edge);
      k.body.rotationQuaternion = q;
      k.body.position = V(0, R.STAND, 0).add(pivot).subtract(rotate(q, pivot));
      const grams = Math.round(state().blocks * R.CRATE.each * 1000);
      cab?.screen.set([`${grams} g`, `${Math.round(c.trolley + R.TROLLEY.r)} cm`, `${Math.max(0, c.held ? c.crate[2] : c.hook - 0.6).toFixed(0)} cm`], c.strain || 0);
      cab?.let.set(c.held);
      k.dash(`${grams} g   ${c.strain ? `${Math.min(199, Math.round(c.strain * 100))}% to tipping` : c.held ? "on the hook" : "hook empty"}`);
    }
    const rotate = (q, v) => { const out = new B.Vector3(); v.rotateByQuaternionToRef(q, out); return out; };
    const SAYS = {
      hooked: ["The hook has caught the crate. Now lift.", "good"],
      stall: ["The motor has stalled: the string cannot pull that hard. Use two pulleys to share the load, or take blocks out.", "warn"],
      bump: ["That would knock into the platform. Lift higher first.", "warn"],
      down: ["It is standing on the platform. Unhook it.", "good"],
      tip: ["Over it goes! The load pulled harder than the crane's own weight could hold. Put weights in the tray, or bring the trolley in.", "warn"],
      jib: ["The arm has come off! Its joint had too little glue for that load. Take it back and glue it properly.", "warn"],
    };
    function work(dt) {
      const n = now(), on = sticks, way = Math.sign(on.wind);
      n.rocker.set(way);
      const raw = way ? (n.spins[way] ??= R.drive(state().wires, way).spin) : 0, spin = Math.sign(raw) * Math.min(0.8, Math.abs(raw)) * Math.abs(on.wind); // a little push, a little speed
      const what = R.work(c, dt, { ...on, wind: spin }, setup());
      show();
      hum(spin ? 0.25 + 0.6 * Math.abs(on.wind) : on.turn || on.slide ? 0.12 : 0, spin > 0 && c.held ? state().blocks / 8 : 0);
      Object.keys(c.done).forEach(k.pass);
      if (what === "tip") topple();
      if (what === "jib") loseJib();
      if (what && SAYS[what] && (what !== "bump" || performance.now() - shown > 1500)) { shown = performance.now(); k.say(...SAYS[what]); if (what !== "bump") k.drawKeys(); }
      else if (on.wind && !upright && !n.told) { n.told = true; k.say("Up lowers the hook and down lifts it: the motor is wired the other way round. You can work it like that, or swap the motor's two wires.", "warn"); }
      else if (c.strain > 0.85 && c.strain <= 1 && performance.now() - shown > 3500) { shown = performance.now(); k.say("Careful: the far side of the base is hardly touching the table.", "warn"); }
    }
    function topple() {
      const n = now(), from = c.tip, [hx, hz] = R.hookAt(c), far = Math.hypot(hx, hz), ux = hx / far, uz = hz / far, edge = Math.min(7.5 / Math.max(Math.abs(ux), 1e-6), 6 / Math.max(Math.abs(uz), 1e-6)), pivot = V(ux * edge, -R.STAND, uz * edge), top = n.crate.position.clone();
      n.fallen = true;
      sticks = { turn: 0, slide: 0, wind: 0 };
      k.move(0.8, (t) => {
        const q = B.Quaternion.RotationAxis(V(uz, 0, -ux), from + (1.35 - from) * t * t);
        k.body.rotationQuaternion = q;
        k.body.position = V(0, R.STAND, 0).add(pivot).subtract(rotate(q, pivot));
        n.crate.position = V(top.x + ux * 3 * t, Math.max(0, top.y * (1 - t * 2.2)), top.z + uz * 3 * t);
      });
    }
    function loseJib() {
      const n = now();
      n.fallen = true;
      sticks = { turn: 0, slide: 0, wind: 0 };
      n.string?.dispose();
      const loose = [n.jib.node, n.motor.node, n.spool.node, n.trolley.node, n.tray.node, n.hook.node];
      loose.forEach((x, i) => { litter.push(x); k.toss(x, (p) => V(p.x * 0.8 + i * 0.8, i ? 1.1 : 1, p.z + (i % 2 ? 6 : -7) - i * 0.4), i, 0.5); });
      n.cords?.forEach((x) => x.setEnabled(false));
      n.screwNodes?.forEach((x) => x.setEnabled(false));
      n.blobs?.jib?.forEach((x) => x.setEnabled(false));
    }
    const push = (which) => {
      if (c && c.over && Object.values(which).some(Boolean)) return k.say("Stand it up again first.", "warn");
      Object.assign(sticks, which);
      k.wake();
    };
    function unhook() {
      if (!c?.held) return k.say("There is nothing on the hook. Let it down onto the crate.", "warn");
      if (!R.unhook(c)) return k.say("Set it down on something first.", "warn");
      show();
      k.wake();
      Object.keys(c.done).forEach(k.pass);
      k.say(c.crate[2] > 1 ? "Delivered! The crate stands on the platform." : "The crate is off the hook.", "good");
    }

    const LOW = { target: [0, 1.4, -2.2], alpha: -Math.PI / 2, beta: 0.78, across: 11.5, deep: 8 };
    const HIGH = { target: [1.5, 8.2, -1.5], alpha: -Math.PI / 2 + 0.16, beta: 1.08, across: 13.5, deep: 11 };
    return {
      tall: R.STAND - 0.14,
      view(s) {
        if (s.kind === "test") return { target: [1.5, 7.6, -2], alpha: -Math.PI / 2 + 0.3, beta: 1.12, across: 15.5, deep: 11.5 };
        return k.has("fold-tower") && s.kind !== "fold" ? HIGH : LOW;
      },
      make(id, parent, meta) {
        if (id.startsWith("disc")) { const n = T.group("disc", parent), w = T.wheel(n, meta, { r: R.DISC }); w.rotation.x = Math.PI / 2; return { node: n }; }
        if (id === "motor") { const n = T.group("seat", parent), m = T.motor(n, meta); m.node.rotation.x = Math.PI; return { node: n, shaft: m.shaft }; } // strap down, shaft to the near side
        if (id === "spool") return T.spool(parent, meta);
        if (id === "trolley") return T.trolley(parent, meta);
        if (id === "tray") return { node: T.tray(parent, meta) };
        if (id === "battery") { const n = T.group("seat", parent), b = T.battery(n, meta); b.rotation.x = Math.PI / 2; return { node: n }; }
        if (id === "rocker") { const r = T.rocker(parent, meta); r.set(0); return r; }
        const b = id === "tower" ? T.tube4(id, parent, () => meta) : T.net(id, parent, () => meta);
        for (let i = 0; i < b.count; i++) b.fold(i, 1);
        if (id === "jib") b.node.rotation.x = Math.PI; // its open side goes down
        return b;
      },
      blank: (parent, meta, o) => T.wheel(parent, meta, { ...o, r: R.DISC }),
      lies: (id) => (id.startsWith("disc") ? 0.6 : id === "tower" ? 7.2 : id === "jib" ? 1.8 : id === "tray" ? 0.3 : id === "trolley" ? 1 : 1.3),
      gap: () => 7,
      frontOf: (id) => (id === "tower" || id === "jib" ? -9 : -8.4),
      near: (id) => (id === "jib" ? 5 : id === "tower" || id.startsWith("disc") ? 4 : 3),
      assemble() {
        const n = now(), { has, put, body } = k;
        T.flat("base", body, null);
        if (has("disc")) put("disc0");
        // all that turns is on the top disc
        n.turn = T.group("turntable", body);
        n.spins = {};
        if (has("top")) put("disc1", n.turn);
        if (has("bolt")) { const b = T.bolt(n.turn, null); b.position = V(...R.BOLTS[0]); }
        if (has("tower")) put("tower", n.turn);
        if (has("jib")) n.jib = put("jib", n.turn);
        if (has("motor")) n.motor = put("motor", n.turn);
        if (has("screws")) n.screwNodes = R.SCREWS.map((p) => { const q = T.screw(n.turn, null); q.position = V(...p); return q; });
        if (has("lift")) { n.spool = put("spool", n.turn); n.trolley = put("trolley", n.turn); n.tray = put("tray", n.turn); }
        if (has("power")) { put("battery", n.turn); n.rocker = put("rocker", n.turn); }
        if (has("rig") && state().rig) hangHook();
        if (has("thread")) drawString(9, 9 - R.STAND, 3);
      },
      frame: () => now().turn || k.body, // what things are put on: the part that turns
      glueOn: (joint) => k.has(`glue-${joint}`),
      cordSag: (i) => 0.5 + i * 0.12,
      cordOut: true,
      /* the motor's tags are round the back: up the near side of the tower, over the arm, and down to them */
      cordVia(a, b, i) {
        const to = [a, b].find((x) => x[0] === "m");
        if (!to || (a[0] === "m" && b[0] === "m")) return null;
        const t = R.TERMINALS[to].at, side = to === "m1" ? -2.9 : -2.5, way = [[side, 13.4, -3.1 - i * 0.12], [side, t[1] - 0.9, -2.7], [side, t[1] - 0.6, 1.2], [t[0] - 0.4, t[1], t[2] + 0.5]];
        return a[0] === "m" ? way.reverse() : way;
      },
      screw(at, i) {
        const bolt = at === "bolt", n = bolt ? T.bolt(k.frame(), { screw: i }) : T.screw(k.frame(), { screw: i });
        n.position = V(...(bolt ? R.BOLTS : R.SCREWS)[i]);
        return { node: n, out: 0.8 };
      },
      screws: (at) => (at === "bolt" ? 1 : R.SCREWS.length),
      choices() {
        Object.keys(R.RIGS).forEach((key, i) => {
          const h = T.hook(key === "two", k.rig, { choice: key }).node;
          h.position = V(i ? 10.5 : 6.5, 0.8, -8);
        });
      },
      choose() { hangHook(); },
      says: (key) => `${R.RIGS[key].name}: ${R.RIGS[key].what}.`,

      /* the string is led round, ring by ring */
      begin: {
        thread() {
          const n = now(), at = [spoolTop(), V(9, R.TROLLEY.y + R.TROLLEY.r, R.LINE_Z), V(9 + R.TROLLEY.r, 9 - R.STAND + 1.8, R.LINE_Z)];
          n.led = 0;
          n.rings = at.map((p, i) => T.ringAt(p, n.turn, { lead: i }, 1.5, ["#e8590c", "#f2b705", "#1c6fd1"][i]));
        },
      },
      press: {
        thread(hit) {
          const n = now();
          if (hit.lead === undefined || k.wrongTool()) return;
          if (hit.lead !== n.led) return k.say(["Start at the spool: that is where the string is.", "Next it goes over the pulley on the trolley.", "Now down to the hook."][n.led], "warn");
          n.rings[n.led].dispose(false, false);
          n.led++;
          drawString(9, 9 - R.STAND, n.led);
          k.wake();
          k.drawCard();
          if (n.led === 3) k.finish(crane.done.thread);
        },
      },
      progress: (s) => (s.kind === "thread" ? [now().led || 0, 3] : null),

      floor: (parent) => T.platform(parent),
      start, sweep,
      tick(dt) {
        if (!c || c.over || !now().crate) return false;
        const busy = Object.values(sticks).some(Boolean) || c.tip > 0 || (c.strain > 1);
        if (!busy) { if (now().resting !== true) { now().resting = true; now().rocker?.set(0); hum(0); } return false; }
        now().resting = false;
        for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.025)); i < n && !c.over; i++) work(dt / n);
        return true;
      },
      /* a crane driver's cab: a stick for each hand and the load's own gauge between them */
      console(host) {
        const p = panel(host, "Crane controls");
        sticks = { turn: 0, slide: 0, wind: 0 };
        p.stick({ name: "Left stick: turn the crane, and run the trolley out and in", label: "turn + trolley", keys: { a: "left", d: "right", w: "up", s: "down" }, on: (x, y) => push({ turn: -x, slide: y }) });
        cab = { screen: p.screen({ rows: ["load", "reach", "height"], bar: true }) };
        cab.let = p.button({ name: "Let go of the crate", label: "let go", icon: UI.dropPoint, key: " ", press: unhook });
        p.stick({ name: "Right stick: hook up and down", label: "hook", x: false, keys: { ArrowUp: "up", ArrowDown: "down" }, on: (x, y) => push({ wind: y }) });
        return p;
      },
      keys: () => [
        { id: "load", icon: UI.box, name: "Change the load", press() {
          const s = state();
          s.blocks = s.blocks >= R.CRATE.most ? 1 : s.blocks + 1;
          k.keep();
          start();
          k.say(`${s.blocks} block${s.blocks > 1 ? "s" : ""} in the crate: ${s.blocks * 100} g.`);
        } },
        { id: "coins", icon: UI.coin, name: "Put a weight in the tray", press() {
          const s = state();
          s.coins = s.coins >= R.COIN.most ? 0 : s.coins + 1;
          k.keep();
          if (c.over) start();
          else { now().coins.forEach((x) => x.dispose()); now().coins = Array.from({ length: s.coins }, (_, i) => T.coin(now().tray.node, i)); k.wake(); }
          k.say(s.coins ? `${s.coins} weight${s.coins > 1 ? "s" : ""} at the back: ${s.coins * 50} g. They pull the other way from the load.` : "The tray is empty.");
        } },
        { id: "swap", icon: UI.swap, name: "One pulley or two", press() {
          state().rig = state().rig === "one" ? "two" : "one";
          k.keep();
          if (!now().fallen) hangHook();
          start();
          k.say(`${R.RIGS[state().rig].name}: ${R.RIGS[state().rig].what}.`);
        } },
        { id: "again", icon: UI.undo, name: "Start again", press() { start(); k.say("Ready. Let the hook down to the crate."); } },
        { id: "rewire", icon: UI.circuit, name: "Change the wires", press() { sweep(); k.mend("wire"); } },
        ...(holds(...k.count("tower")) && holds(...k.count("jib")) ? [] : [{ id: "reglue", icon: UI.droplet, name: "Glue it again", press() { sweep(); k.mend(`glue-${holds(...k.count("jib")) ? "tower" : "jib"}`); } }]),
      ],
    };
  },
};
