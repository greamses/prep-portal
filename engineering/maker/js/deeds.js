/* TRYING OUT THE THINGS WITHOUT A MOTOR: weights put on what stands, a cart given a push, and a
   lamp switched on and off. plain.js decides what happens; this shows it. Each returns a run
   that trial.js keeps, like the robot's and the drone's in bots.js. */
import { UI } from "/utils/components/ui-icons.js";
import { panel } from "./console.js";
import * as P from "./plain.js";

const LIFT = 0.14; // the top of the table
const ease = (t) => 1 - (1 - t) ** 3;

/* k: trial.js's own; h: { V3, take, bring, about, pivot, shed } */
export function createDeeds(k, h) {
  const { V3 } = h;
  function begin(s, kind, name, list) {
    const { T } = k, rig = T.group("rig", null, V3([0, LIFT, 0])), run = { kind, s, rig, floor: T.group("floor", null, V3([0, LIFT, 0])), panel: panel(k.host, name), job: 0, busy: false, tick: () => run.busy };
    h.take(s.set, rig);
    h.bring([...k.wires(), ...k.strings()], rig);
    const live = () => !run.gone;
    run.say = (text, tone) => live() && k.say(text, tone);
    run.fail = (tip) => { if (!live()) return; run.over = true; k.say(`${tip.title}.`, "warn"); k.course({ fail: tip, at: run.job }); };
    run.pass = (more) => { const job = list[run.job]; run.job += 1; k.course({ pass: job, at: run.job }); if (run.job === list.length) { run.over = true; k.course({ done: kind, ...(more || {}) }); return; } if (more?.say) run.say(`${job.name}: done. ${more.say}`, "good"); };
    run.move = (secs, step, end) => { run.busy = true; k.stage.wake(); k.move(secs, (t) => { if (live()) step(t); }, () => { run.busy = false; if (live()) end?.(); }); };
    /* shaken: whatever only lies there comes off */
    run.shake = (done) => run.move(1.2, (t) => { rig.position.x = Math.sin(t * 40) * 0.5 * (1 - t); rig.rotation.z = Math.sin(t * 34) * 0.05 * (1 - t); }, () => { rig.position.x = rig.rotation.z = 0; if (!s.loose.length) return done(); h.shed(s.loose); run.fail(P.plainAdvice("loose", s)); });
    k.stage.cast(rig);
    k.stage.wake();
    k.course({ start: kind });
    return run;
  }
  /* it goes over on the edge of its feet that it leans past */
  function topple(run, at, end) {
    const { feet } = run.s, B = k.stage.B, edges = feet.map((a, i) => { const b = feet[(i + 1) % feet.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { a, b, d: ((at[0] - a[0]) * (b[1] - a[1]) - (at[2] - a[1]) * (b[0] - a[0])) / L, u: [(b[0] - a[0]) / L, 0, (b[1] - a[1]) / L] }; }).sort((x, y) => y.d - x.d), e = edges[0];
    if (!e) return end();
    const from = run.rig.position.clone(), hinge = V3([e.a[0], 0, e.a[1]]);
    run.move(0.9, (t) => { const q = B.Quaternion.RotationAxis(V3(e.u), -1.4 * t * t), moved = hinge.clone(); hinge.rotateByQuaternionToRef(q, moved); run.rig.rotationQuaternion = q; run.rig.position = from.add(hinge.subtract(moved)); }, end);
  }

  function stand(s) {
    const run = begin(s, "stand", "Weights", P.STANDS), { T } = k;
    let load = null, on = 0;
    /* crates of 100 g blocks, put down from above */
    const put = (kg, then) => {
      load?.dispose(false, false);
      load = T.group("load", run.rig);
      for (let left = Math.round(kg * 10), i = 0; left > 0; left -= 5, i++) T.crate(Math.min(5, left), load).position.y = i * 2.3;
      const { at } = s.shelf || { at: [s.com[0], s.com[1] + 2, s.com[2]] };
      k.stage.cast(load);
      on = kg;
      run.move(0.7, (t) => { load.position = V3([at[0], at[1] + (1 - ease(t)) * 7, at[2]]); }, then);
    };
    const test = (kg, good) => put(kg, () => {
      const wrong = P.bear(s, kg), tip = wrong && P.plainAdvice(wrong, s, kg), at = s.shelf?.at;
      if (!wrong) return good();
      if (wrong === "tips") return topple(run, at, () => run.fail(tip));
      const card = s.shelf?.card && k.nodes.get(s.shelf.card.id)?.node, y0 = card?.position.y, y1 = load.position.y; // the card gives way under it
      run.move(0.6, (t) => { const d = Math.sin(t * Math.PI * 0.5) * 0.9; if (card && wrong !== "none") { card.position.y = y0 - d * 0.5; } load.position.y = y1 - d; load.rotation.z = -0.35 * t; }, () => run.fail(tip));
    });
    run.panel.button({
      name: "Put the next weight on", label: "load", key: "ArrowDown", icon: UI.arrowDown, press() {
        if (run.busy || run.over) return;
        if (!run.job) {
          if (P.bear(s, 0)) return topple(run, s.com, () => run.fail(P.plainAdvice("tips", s)));
          run.pass();
          return test(0.1, () => run.pass({ say: "Press again for 500 g." }));
        }
        if (run.job === 1) return test(0.1, () => run.pass({ say: "Press again for 500 g." }));
        if (run.job === 2) return test(0.5, () => run.pass({ say: "Now shake it. Or put 1 kg on first, for gold." }));
        if (on < P.EXTRA) return test(P.EXTRA, () => run.say("It holds a whole kilogram. Now shake it.", "good"));
        run.say("That is all the weights there are. Shake it.");
      },
    });
    run.panel.button({ name: "Shake it", label: "shake", key: " ", icon: UI.move, press() { if (run.busy || run.over) return; if (run.job < 3) return run.say("Put the weights on first.", "warn"); const most = on; load?.setEnabled(false); run.shake(() => run.pass({ gold: most >= P.EXTRA, load: Math.round(most * 10) })); } });
    k.say(`${P.STANDS.length} tests. ${P.STANDS[0].say}`);
    return run;
  }

  function cart(s) {
    const run = begin(s, "cart", "Push cart", P.CARTS), { T } = k, B = k.stage.B, ahead = s.ahead, turns = [], w = k.world();
    const way = s.roll[0].d[2] < 0 ? s.roll[0].d.map((x) => -x) : s.roll[0].d;
    for (const a of s.axles) { const n = h.pivot("turning", a.c, run.rig); h.take(s.A.bodies.get(a.b) || [], n, a.c); turns.push({ n, r: a.r }); }
    const side = [-ahead[2], 0, ahead[0]], level = LIFT, go = 10, front = s.roll[s.roll.length - 1], rear = s.roll[0], base = Math.max(3, front.x - rear.x);
    let step = null, load = null;
    const high = (x) => { const d = Math.abs(x - stepAt); return step ? P.STEP.high * Math.max(0, Math.min(1, 1.9 - d)) : 0; }, stepAt = front.x + 4;
    const place = (x, off = 0) => {
      const f = high(x + front.x), r = high(x + rear.x);
      run.rig.position = V3([ahead[0] * x + side[0] * off, level + (f + r) / 2, ahead[2] * x + side[2] * off]);
      run.rig.rotationQuaternion = B.Quaternion.RotationAxis(V3(side), Math.atan2(f - r, base) * -1).multiply(B.Quaternion.RotationAxis(V3([0, 1, 0]), off * -0.06));
      for (const t of turns) h.about(t.n, way, -x / t.r);
    };
    const rollTo = (far, end, curve = 0) => run.move(1.5, (t) => { const x = far * ease(t); place(x, curve * (x / go) ** 2); }, end), home = (then) => run.move(0.5, (t) => place(go * (1 - t)), then);
    const doorstep = () => { const c = s.at, x = stepAt; step = T.group("step", run.floor, V3([c[0] + ahead[0] * x, 0, c[2] + ahead[2] * x])); step.rotation.y = Math.atan2(-ahead[2], ahead[0]); T.box(1.8, P.STEP.high, 13, V3([0, P.STEP.high / 2, 0]), T.mat("#b98a5a", { rough: 0.8 }), step); k.stage.cast(step); };
    const blocks = () => { load = T.group("load", run.rig); const { at } = s.shelf; [-1.8, 0, 1.8].forEach((x, i) => { const n = T.thing({ id: `load${i}`, kind: "block", p: [0, 0, 0], q: [0, 0, 0, 1] }, load).node; n.position = V3([at[0] + ahead[0] * x, at[1] + 0.86, at[2] + ahead[2] * x]); }); k.stage.cast(load); };
    const words = ["Push it again: does it keep straight?", "Now there is a doorstep in its way. Push.", "Last, 300 g in it. Push."];
    run.panel.button({
      name: "Give it a push", label: "push", key: " ", icon: UI.arrowRight, press() {
        if (run.busy || run.over) return;
        const test = P.CARTS[run.job], wrong = P.push(s, test.id), tip = wrong && P.plainAdvice(wrong, s, 0.3);
        if (wrong === "stuck" || wrong === "none") return run.move(0.5, (t) => place(Math.sin(t * Math.PI) * 0.8), () => run.fail(tip));
        if (wrong === "veers") return rollTo(go, () => run.fail(tip), 5);
        if (wrong === "small") return rollTo(stepAt - front.x - 1.2 - front.r * 0.5, () => run.fail(tip));
        if (wrong === "loose") return rollTo(go, () => { h.shed(s.loose); run.fail(tip); });
        if (test.id === "carries" && !load) blocks();
        if (wrong === "open" || wrong === "sags") return rollTo(go * 0.5, () => run.move(0.6, (t) => { load.position.y = -3 * t * t; load.position.x = -5 * t; load.rotation.z = 0.9 * t; }, () => run.fail(tip)));
        if (wrong) return rollTo(go, () => run.fail(tip));
        rollTo(go, () => {
          const last = run.job === P.CARTS.length - 1;
          run.pass(last ? { load: 3 } : { say: words[run.job] });
          if (!last) home(() => { place(0); if (run.job === 2) doorstep(); if (run.job === 3) { step?.dispose(false, false); step = null; blocks(); } k.stage.wake(); });
        });
      },
    });
    if (s.loose.some((t) => !w.items.includes(t))) s.loose = [];
    place(0);
    k.say(s.why[0] || `${P.CARTS.length} tests. ${P.CARTS[0].say}`, s.why.length ? "warn" : "info");
    return run;
  }

  function lamp(s) {
    const run = begin(s, "lamp", "Switches", P.LAMPS), w = k.world(), on = Object.fromEntries(s.keys.map((t) => [t.id, false])), keys = new Map();
    const look = () => { const f = s.on(on); for (const b of s.bulbs) k.nodes.get(b.id)?.light?.(f.bulbs[b.id] || 0); for (const t of s.keys) k.nodes.get(t.id)?.set?.(on[t.id]); k.stage.wake(); return { ...f, lit: s.bulbs.filter((b) => f.bulbs[b.id] > 0.05).length }; };
    const judge = () => {
      const f = look(), all = s.keys.every((t) => on[t.id]), none = s.keys.every((t) => !on[t.id]), more = s.bulbs.length > 1;
      if (f.short || (all && s.keys.length && f.lit < s.bulbs.length)) return run.fail(P.dark(w, s));
      if (none && f.lit && s.keys.length) return run.fail(P.plainAdvice("always", s));
      if (!run.job && f.lit) run.pass({ say: more && f.lit < s.bulbs.length ? "Now light the others as well." : "Now switch it off." });
      if (run.job === 1 && f.lit === s.bulbs.length) run.pass({ say: "Now switch it off." });
      if (run.job === 2 && none && !f.lit && s.keys.length) run.pass({ say: "Now shake it." });
    };
    s.keys.slice(0, 4).forEach((t, i) => {
      const n = s.keys.length > 1 ? ` ${i + 1}` : "";
      keys.set(t.id, run.panel.ignition({ on: `Switch${n} on`, off: `Switch${n} off`, key: "klop"[i], turn() { if (run.over) return; on[t.id] = !on[t.id]; keys.get(t.id).set(on[t.id]); judge(); } }));
    });
    run.panel.button({ name: "Shake it", label: "shake", key: " ", icon: UI.move, press() { if (run.busy || run.over) return; if (run.job < 3) return run.say("Switch it on and off first.", "warn"); run.shake(() => run.pass()); } });
    k.say(`${P.LAMPS.length} tests. ${P.LAMPS[0].say}`);
    if (!s.keys.length) { // nothing to turn: it is on already, or never will be
      const f = look();
      if (f.lit === s.bulbs.length && !f.short) { run.pass(); run.pass(); run.fail({ title: "It has no switch", why: "It lights as soon as the battery is joined, and stays on until the battery is flat.", fix: ["Put a switch between the battery's + and the bulb."] }); } else run.fail(P.dark(w, s));
    } else judge();
    return run;
  }
  return { stand, cart, lamp };
}
