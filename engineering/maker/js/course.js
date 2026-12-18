/* THE HURDLE COURSE AND FREE DRIVING. What the ground does to a truck, which hurdle asks what of
   a design, and what to say when one is too much for it. Any truck the bench can recognise
   (machine.js) can run it. Nothing here knows about the screen.
   Lengths are centimetres, masses kilograms, forces newtons. x is measured along the road. */
import { CARTS, HOISTS, LAMPS, STANDS } from "./plain.js";
import { FLIGHT, PADS, SEEK } from "./robotics.js";
import { extent, massOf, nameOf } from "./world.js";
import { peelAdvice } from "./tapes.js";

const RAD = Math.PI / 180, cm = (v) => `${Math.round(v * 10) / 10} cm`;
export const BUMPS = { at: [28, 38], high: 0.5, wide: 3 };
export const COBBLES = { from: 54, to: 78, high: 0.12, every: 2.4 };
export const GATE = { at: 94, tall: 9.5, wide: 11.5 };
export const DITCH = { at: 114, wide: 2.4 };
export const SAND = { from: 128, to: 150 };
export const KERB = { from: 166, to: 180, high: 0.7 };
export const HILL = { from: 196, up: 24, deck: 12, slope: 15 * RAD };
HILL.high = Math.tan(HILL.slope) * HILL.up; HILL.top = HILL.from + HILL.up; HILL.over = HILL.top + HILL.deck; HILL.to = HILL.over + HILL.up;
export const STOP = { from: 274, to: 290 }; // the front has to stand still between these; a barrier is at the far one
export const FINISH = 306, END = 326, BEGIN = -14;
/* in the order they are met: what each is called, what it tests, and where it is behind you */
export const HURDLES = [
  { id: "bumps", name: "Speed bumps", tests: "strong joints", to: BUMPS.at[1] + 2 },
  { id: "cobbles", name: "Cobbles", tests: "a load that stays put", to: COBBLES.to },
  { id: "gate", name: "Low bridge", tests: "height and width", to: GATE.at + 2 },
  { id: "ditch", name: "Ditch", tests: "big enough wheels", to: DITCH.at + 2 },
  { id: "sand", name: "Sand", tests: "grip and pulling power", to: SAND.to },
  { id: "kerb", name: "Kerb", tests: "wheels that climb", to: KERB.to + 1 },
  { id: "hill", name: "Hill", tests: "gears that pull", to: HILL.to },
  { id: "stop", name: "Stop line", tests: "brakes", to: STOP.to + 1 },
  { id: "finish", name: "Finish", tests: "one clean run", to: FINISH },
];
export const GOLD = 4; // blocks carried the whole way

/** How high a wheel of radius r stands at x. */
export function ground(x, r = 2) {
  for (const b of BUMPS.at) if (Math.abs(x - b) < BUMPS.wide / 2) return BUMPS.high * Math.cos(((x - b) / BUMPS.wide) * Math.PI) ** 2;
  if (x > COBBLES.from && x < COBBLES.to) return COBBLES.high * Math.abs(Math.sin(((x - COBBLES.from) / COBBLES.every) * Math.PI));
  const d = Math.abs(x - DITCH.at), h = DITCH.wide / 2;
  if (d < h) return -(r > h ? r - Math.sqrt(r * r - h * h) : h) * (1 - (d / h) ** 2);
  if (x > SAND.from && x < SAND.to) return -0.12;
  if (x > KERB.from - 1 && x < KERB.to + 1) return KERB.high * Math.min(1, (x - KERB.from + 1) / 1, (KERB.to + 1 - x) / 1);
  if (x > HILL.from && x < HILL.to) return x < HILL.top ? Math.tan(HILL.slope) * (x - HILL.from) : x < HILL.over ? HILL.high : Math.tan(HILL.slope) * (HILL.to - x);
  return 0;
}
/** What matters about a truck on the road, measured off what study() found. */
export function measure(t) {
  const side = [-t.ahead[2], 0, t.ahead[0]], r = t.roll.map((a) => a.r);
  return { tall: extent(t.set, [0, 1, 0]) - t.low, wide: extent(t.set, side) + extent(t.set, side.map((v) => -v)), wheel: Math.min(...r), base: Math.max(4, t.roll[t.roll.length - 1].x - t.roll[0].x) };
}

/* ── the push and the drag ── */
const G = 9.8, STALL = 1.8, FREE = 34; // a motor's twist (N at 1 cm) held still, and how fast it turns (radians a second) with no load
/** The force along the road. lean: the slope; soft: 0..1 in sand; → { F, drag, slips, push } */
function force(t, v, spin, brake, lean = 0, soft = 0) {
  const D = t.drive, push = D ? Math.max(-1, Math.min(1, spin / 0.8)) * D.sign : 0, N = t.mass * G, rad = D?.axle.r || t.roll[0].r;
  let engine = push ? ((STALL * D.ratio) / rad) * (push - v / ((FREE * rad) / D.ratio)) : 0;
  // the wheels can only push as hard as they grip, and only with the weight that is on them
  const grip = (D?.axle.tyre ? 0.95 : 0.4) * (1 - soft * 0.25) * N * (t.one ? 0.6 : 0.55) * (t.roll.length > 2 ? 0.75 : 1), slips = Math.abs(engine) > grip;
  if (slips) engine = Math.sign(engine) * grip * 0.9;
  const rough = Math.max(...t.roll.map((a) => a.rough));
  const drag = N * (0.035 + soft * 0.19 + Math.min(0.2, rough * 0.4) + (t.one ? 0.22 : 0) + (t.axles.length > t.roll.length ? 0.04 : 0)) + (push ? 0 : D ? 0.12 * D.ratio ** 0.5 + 0.006 * D.ratio * Math.abs(v) : 0) + brake * Math.min(1.6, N * 0.6);
  return { F: engine - N * Math.sin(lean), drag, slips, push };
}
function speedUp(v, dt, t, f) {
  if (Math.abs(v) < 0.4 && Math.abs(f.F) <= f.drag) return 0;
  const way = Math.sign(v || f.F), next = v + ((f.F - way * f.drag) / t.mass) * 100 * dt;
  return Math.abs(v) >= 0.4 && Math.sign(next) !== Math.sign(v) && Math.abs(f.F) <= f.drag ? 0 : next; // rubbing stops a thing; it never sends it back
}

/* ── along the course ── */
export const newRun = () => ({ x: 0, v: 0, turned: 0, spun: 0, lean: 0, up: 0, stuck: 0, at: 0, time: 0, open: false, wait: 0, over: null });
/** One moment. spin: −1..1; brake: 0..1. r is changed.
    → null, { pass: hurdle }, { open: true }, or { fail: kind } (the run is over), or { done: true } */
export function roll(r, dt, t, spin, brake, m = measure(t)) {
  const b = t.roll[0], f = t.roll[t.roll.length - 1], fx = t.one ? b.x + 6 : f.x, set = () => { const lo = ground(r.x + b.x, b.r), hi = ground(r.x + fx, f.r); r.lean = Math.atan2(hi - lo, fx - b.x); r.up = lo - Math.tan(r.lean) * b.x; };
  set();
  if (r.over) return null;
  const wheels = t.roll.map((a) => r.x + a.x), soft = wheels.filter((x) => x > SAND.from && x < SAND.to).length / wheels.length, q = force(t, r.v, spin, brake, r.lean, soft);
  // the face of the kerb takes some climbing
  if (r.v > 0 && wheels.some((x) => x > KERB.from - 1.2 && x < KERB.from)) q.drag += t.mass * G * 0.1 * (KERB.high / m.wheel);
  r.v = speedUp(r.v, dt, t, q);
  const was = r.x, end = (kind) => { r.v = 0; r.over = kind; r.where = kind === "back" || kind === "still" ? 0 : r.at; set(); return { fail: kind }; };
  if (dt) r.time += r.v || r.x ? dt : 0;
  r.x += r.v * dt;
  if (r.x < BEGIN + 6) { r.x = BEGIN + 6; return end("back"); }
  const front = r.x + t.front, tail = r.x - t.back, crossed = (x, off) => was + off <= x && r.x + off > x;
  // what is in the way
  if (crossed(GATE.at, t.front) && (m.tall > GATE.tall || m.wide > GATE.wide)) { r.x = GATE.at - t.front - 0.05; return end(m.tall > GATE.tall ? "tall" : "wide"); }
  for (const a of t.roll) {
    if (a.r < DITCH.wide * 0.6 && crossed(DITCH.at, a.x)) { r.x = DITCH.at - a.x; return end("ditch"); }
    if (a.r < KERB.high * 2 && crossed(KERB.from - 1, a.x)) { r.x = KERB.from - 1 - a.x; return end("kerb"); }
  }
  if (!r.open && front >= STOP.to) { r.hit = r.v; r.x = STOP.to - t.front; return end("crash"); }
  r.turned += r.x - was; // each wheel turns by this over its radius
  if (q.slips) r.spun += q.push * FREE * 0.4 * dt;
  set();
  // shaken, whatever is not fixed comes off
  const rough = t.roll.some((a) => { const x = r.x + a.x; return BUMPS.at.some((c) => Math.abs(x - c) < 1) || (x > COBBLES.from && x < COBBLES.to) || Math.abs(x - DITCH.at) < 1 || Math.abs(x - KERB.from) < 1; });
  if (t.loose.length && Math.abs(r.v) > 4 && (rough || Math.abs(r.lean) > 0.15)) return end("loose");
  r.stuck = q.push && Math.abs(r.v) < 1 ? r.stuck + dt : 0;
  if (r.stuck > 1.2) return end(q.slips ? "slip" : "stall");
  if (!r.open) { const on = front > STOP.from && front < STOP.to && Math.abs(r.v) < 0.5; r.wait = on ? r.wait + dt : 0; if (r.wait > 0.8) { r.open = true; return { open: true }; } }
  const h = HURDLES[r.at];
  if (h && tail > h.to) { r.at += 1; if (h.id === "finish") { r.over = "done"; return { pass: h, done: true }; } return { pass: h }; }
  return null;
}

/* ── what went wrong, and what to do about it ── */
const names = (l) => { const n = [...new Set(l.map((t) => nameOf(t)))]; return n.length > 1 ? `${n.slice(0, -1).join(", the ")} and the ${n[n.length - 1]}` : n[0]; };
/** → { title, why, fix: [things to try, the likeliest first] } */
export function advice(kind, t, r, m = measure(t)) {
  const D = t.drive, where = r.place || HURDLES[r.at]?.name.toLowerCase() || "finish", load = t.load, pull = D ? (STALL * D.ratio) / D.axle.r : 0, fix = [], soft = HURDLES[r.at]?.id === "sand";
  const need = t.mass * G * (soft ? 0.3 : Math.sin(HILL.slope) + 0.06);
  switch (kind) {
    case "loose": {
      const tape = peelAdvice(t.peel, `by the ${where}`);
      if (tape) return tape;
      const cargo = t.loose.filter((x) => /block|coin/.test(x.kind)), parts = t.loose.filter((x) => !cargo.includes(x));
      if (parts.length) fix.push(`Glue or screw down the ${names(parts)}. Two or three blobs hold better than one.`);
      if (cargo.length) fix.push("Carry the load in a box with sides on all four edges, folded up and glued to the chassis.");
      return { title: "Something fell off", why: `The ${names(t.loose)} ${t.loose.length > 1 ? "were" : "was"} only lying there, and the ${where} shook ${t.loose.length > 1 ? "them" : "it"} loose.`, fix };
    }
    case "stall":
      if (D.ratio < 2.9) fix.push(`Change the gears. ${D.ratio <= 1 ? "Now the axle turns as fast as the motor, or faster" : `Now the motor turns ${Math.round(D.ratio * 10) / 10} times for each turn of the axle`}. Put 8 teeth on the motor and 24 on the axle, and it pulls harder.`);
      if (load) fix.push(`Take some blocks off. It is carrying ${load * 100} g and weighs ${Math.round(t.mass * 1000)} g in all.`);
      if (D.axle.r > 2.2) fix.push(`Fit smaller driven wheels. A radius of ${cm(D.axle.r)} is hard to turn: a smaller wheel pushes harder.`);
      if (!fix.length) fix.push("Make it lighter: use less card, or a smaller bed.");
      return { title: `It stalled at the ${where}`, why: `The motor is pushing as hard as it can, and that is not enough ${soft ? "in soft sand" : "here"}. It can push with ${pull.toFixed(1)} newtons, and needs about ${need.toFixed(1)}.`, fix };
    case "slip":
      if (!D.axle.tyre) fix.push("Stretch rubber bands round the driven wheels. Bare card slides; rubber grips.");
      fix.push("Put more weight over the driven axle: move the battery or the load nearer to it.");
      if (t.roll.length > 2) fix.push("Two axles are enough. A third takes weight off the wheels that push.");
      return { title: `The wheels are slipping at the ${where}`, why: "The motor is strong enough, but the wheels spin round without gripping.", fix };
    case "tall": return { title: "Too tall for the bridge", why: `It stands ${cm(m.tall)} high, and the bridge is ${cm(GATE.tall)}.`, fix: [`Lose ${cm(m.tall - GATE.tall + 0.3)}: a lower cab, or the load spread out in the bed and not piled up.`, "Smaller wheels bring all of it down, but keep them over 1.5 cm for the ditch."] };
    case "wide": return { title: "Too wide for the bridge", why: `It is ${cm(m.wide)} across, and the gap is ${cm(GATE.wide)}.`, fix: ["Slide the wheels in along the axles, nearer to the chassis.", "Turn a wide piece round so that it points along the truck."] };
    case "ditch": return { title: "A wheel dropped into the ditch", why: `The ditch is ${cm(DITCH.wide)} across, and the smallest wheel has a radius of ${cm(m.wheel)}. It falls in where a bigger one rolls over.`, fix: [`Cut every wheel with a radius of ${cm(DITCH.wide * 0.6 + 0.1)} or more. 1.9 cm is a good size.`] };
    case "kerb": return { title: "The kerb stopped it", why: `The kerb is ${cm(KERB.high)} high. A wheel with a radius of ${cm(m.wheel)} bumps into it and cannot climb.`, fix: ["Cut bigger wheels: the radius should be at least twice the height of the kerb."] };
    case "crash": return { title: "It went through the stop line", why: `It hit the barrier at ${Math.round(r.hit)} cm a second. A truck has to be able to stop.`, fix: ["Let go of the accelerator at the bottom of the hill, and press the brake before the white box.", ...(r.hit > 35 ? ["It is a fast one. Gears that turn the axle more slowly make it easier to stop."] : []), ...(load > 3 ? ["A heavy load takes longer to stop. Brake earlier."] : [])] };
    case "back": return { title: "It went backwards", why: "The current goes through the motor the wrong way round, so the axle turns the wrong way.", fix: ["Swap the two wires on the motor's tags.", "Or turn the battery's two wires round."] };
    default: return { title: "It cannot set off", why: t.why[0] || "Nothing is driving the wheels.", fix: t.why.slice(1) };
  }
}

/* ── anywhere you like: the yard ── */
export const YARD = { x: 66, z: 46, bay: { x: 44, z: 28, w: 16, d: 24 }, cones: [[-36, -8], [-22, -8], [-8, -8], [6, -8], [20, -8], [34, -8], [-44, 22], [-44, 34], [2, 20], [2, 34]] };
export const newDrive = () => ({ x: -50, z: -22, way: 0, v: 0, turned: 0, spun: 0, steer: 0, far: 0, down: [], parked: 0 });
/** One moment of driving about. steer: −1 left, 1 right. → { cone: n } | { parked: true } | { wall: true } | { loose: true } | null */
export function cruise(c, dt, t, spin, brake, steer, m = measure(t)) {
  const q = force(t, c.v, spin, brake);
  c.v = speedUp(c.v, dt, t, q);
  c.steer += Math.max(-dt * 5, Math.min(dt * 5, steer - c.steer)); // a wheel takes a moment to turn
  const bend = Math.tan(c.steer * 0.55) / m.base; // a long truck turns in a wide circle
  c.way -= c.v * bend * dt;
  c.x += Math.cos(c.way) * c.v * dt; c.z += Math.sin(c.way) * c.v * dt; c.turned += c.v * dt; c.far += Math.abs(c.v * dt);
  if (q.slips) c.spun += q.push * FREE * 0.4 * dt;
  const r = Math.max(m.wide, t.front + t.back) / 2, X = YARD.x - r, Z = YARD.z - r, hit = Math.abs(c.x) > X || Math.abs(c.z) > Z;
  if (hit) { c.x = Math.max(-X, Math.min(X, c.x)); c.z = Math.max(-Z, Math.min(Z, c.z)); c.v *= 0.9; if (!c.wall) { c.wall = true; return { wall: true }; } } else c.wall = false;
  if (t.loose.length && !c.lost && Math.abs(c.v) > 4 && (Math.abs(bend * c.v * c.v) > 8 || c.far > 60)) { c.lost = true; return { loose: true }; }
  for (let i = 0; i < YARD.cones.length; i++) if (!c.down.includes(i)) {
    const dx = YARD.cones[i][0] - c.x, dz = YARD.cones[i][1] - c.z, l = dx * Math.cos(c.way) + dz * Math.sin(c.way), s = -dx * Math.sin(c.way) + dz * Math.cos(c.way);
    if (l < t.front + 0.9 && l > -t.back - 0.9 && Math.abs(s) < m.wide / 2 + 0.9) { c.down.push(i); return { cone: i }; }
  }
  const b = YARD.bay, on = Math.abs(c.x - b.x) < b.w / 2 - m.wide / 2 + 2 && Math.abs(c.z - b.z) < b.d / 2 - (t.front + t.back) / 2 + 2 && Math.abs(Math.sin(c.way)) > 0.94 && Math.abs(c.v) < 0.5;
  c.parked = on ? c.parked + dt : 0;
  if (c.parked > 0.7 && !c.bay) { c.bay = true; return { parked: true }; }
  if (!on) c.bay = false;
  return null;
}

/* ── jobs for a crane, and for anything else with a motor ────────
   Done in order, each with its own crate. `place` ones need a crane that turns. */
export const JOBS = [
  { id: "lift", name: "First lift", tests: "a motor and a string", blocks: 1, want: "up", say: "Lift the crate clear of the table." },
  { id: "gentle", name: "Gently down", tests: "a switch that turns both ways", blocks: 2, want: "off", say: "Lift 200 g, put it down again and let go." },
  { id: "placed", name: "Swing and set down", tests: "a crane that turns", blocks: 2, want: "placed", say: "Lift 200 g, swing it round and set it on the platform." },
  { id: "heavy", name: "The heavy one", tests: "pulleys and balance", blocks: 4, want: "placed", say: "Now 400 g, on to the platform." },
];
export const RUNS = [
  { id: "runs", name: "It runs", tests: "a circuit with no gaps", say: "Switch it on and let it run for four seconds." },
  { id: "stops", name: "It stops", tests: "a switch that works", say: "Now switch it off." },
  { id: "useful", name: "It turns something", tests: "a motor with a job" },
  { id: "shaken", name: "Shake test", tests: "strong joints", say: "Press the shake button." },
];
export { HOISTS };
export const COURSE = { truck: HURDLES, crane: JOBS, hoist: HOISTS, cart: CARTS, lamp: LAMPS, stand: STANDS, motor: RUNS, robot: PADS, seeker: SEEK, drone: FLIGHT };
/** What a crane did wrong. t: what study() found. */
export function craneAdvice(kind, t, blocks) {
  switch (kind) {
    case "stall": return { title: "Too heavy for one string", why: `The crate weighs ${blocks * 100} g, and the motor cannot wind that in.`, fix: t.falls > 1 ? ["The hook already has a pulley. Lift fewer blocks at a time."] : ["Swap the plain hook for the pulley hook: two strings share the load, so each pulls half as hard.", "It will lift half as fast. That is the price."] };
    case "tip": return { title: "It tipped over", why: `With ${blocks * 100} g on the hook, the crane's own weight could not hold it down.`, fix: ["Put coins or blocks in a tray behind the tower, to balance the load.", "Make the base wider on the side the load hangs over.", "Make the arm shorter: the further out the load hangs, the harder it pulls."] };
    case "oneway": return { title: "The hook only goes up", why: "This switch can only turn the motor one way, so the string winds in and never out.", fix: ["Take the switch off and fit the up-and-down switch. It turns the current round.", "Wire the battery to one side of it and the motor to the other."] };
    case "pin": return { title: "It cannot turn", why: "The next job is over on the platform, and nothing lets this crane swing round to it.", fix: ["Stand the tower on two discs with a bolt through the middle of both, and no glue between them."] };
    case "short": return { title: "It cannot reach", why: "The arm is too short for the hook to reach the platform past the crane's own base.", fix: ["Make the arm longer, or the base smaller."] };
    default: return { title: "It cannot lift yet", why: t.why[0] || "Something is missing.", fix: t.why.slice(1) };
  }
}

/* ── the badge ──────────────────────────────────────────────────
   It belongs to the design that earned it. Moving the whole thing about, or loading it, changes
   nothing; taking a part off, moving one or rewiring does. */
export function design(w) {
  const l = w.items.filter((t) => t.p && !/block|coin/.test(t.kind)), all = l.reduce((s, t) => s + massOf(t), 0) || 1, c = [0, 1, 2].map((i) => l.reduce((s, t) => s + t.p[i] * massOf(t), 0) / all);
  return {
    parts: Object.fromEntries(l.map((t) => [t.id, [Math.round(Math.hypot(...t.p.map((v, i) => v - c[i])) * 100) / 100, t.kind, t.tyre ? 1 : 0, t.kind === "card" ? `${t.up.map(Number).join("")}/${t.piece.holes.length}` : ""]])),
    joined: w.joints.map((j) => `${[j.a, j.b].sort().join()}${j.k}${j.at.length}`).sort().join(" "),
    wires: w.items.filter((t) => !t.p).map((t) => (t.ends ? `${t.ends.map((e) => (e.t ? e.t.join(".") : "-")).sort().join()}${t.bare.map(Number).join("")}` : t.path?.join())).sort().join(" "),
  };
}
export function sameDesign(a, b) {
  if (!a || !b || a.joined !== b.joined || a.wires !== b.wires) return false;
  const k = Object.keys(a.parts);
  return k.length === Object.keys(b.parts).length && k.every((id) => b.parts[id] && Math.abs(a.parts[id][0] - b.parts[id][0]) < 0.12 && a.parts[id].slice(1).join() === b.parts[id].slice(1).join());
}
