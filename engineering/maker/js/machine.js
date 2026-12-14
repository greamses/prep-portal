/* WHAT HAS BEEN BUILT, AND WHAT IT DOES. Looks at whatever is joined together on the table and
   says what will happen when it is switched on: which wheels are driven and how fast, what a
   winch can lift, what is loose, and what is wrong. No template is needed: a truck nobody has
   planned drives by the same rules. Nothing here knows about the screen.
   Lengths are centimetres, masses kilograms, forces newtons. */
import { simulate, setSupplies } from "../../circuit-bench/js/circuit.js";
import { KINDS, add, along, dot, extent, holesOf, inside, into, lowest, massOf, meshes, overPulley, roundOf, sub, threaded, turn, unit, whole } from "./world.js";

const of = (w, id) => w.items.find((t) => t.id === id);

/* ── the circuit ─────────────────────────────────────────────────
   Every terminal is a column of a breadboard of its own, so the Circuit Bench's solver can
   say what flows. closed: switch id → true, or 1 / −1 for an up-and-down switch. */
const bared = (w) => w.items.filter((t) => t.kind === "wire" && t.ends.every((e) => e.t) && t.bare.every(Boolean));
export function flow(w, closed = {}) {
  const cells = w.items.filter((t) => t.kind === "battery"), cols = new Map(), used = new Map(), nothing = { short: false, motors: {}, bulbs: {} };
  if (!cells.length) return nothing;
  setSupplies([{ id: "", kind: "board" }, ...cells.map((c, i) => ({ id: i ? String(i) : "", kind: "battery" }))]);
  const hole = (id, term) => {
    const t = of(w, id), key = `${id}:${term}`;
    if (t.kind === "battery") { const i = cells.indexOf(t); return `${i ? `${i}/` : ""}bat${term === "p" ? "+" : "-"}`; }
    if (!cols.has(key)) cols.set(key, cols.size + 1);
    const n = used.get(key) || 0;
    used.set(key, n + 1);
    return `${"abcde"[n % 5]}${cols.get(key)}`;
  };
  const parts = [];
  for (const t of w.items) {
    if (t.kind === "motor") parts.push({ id: t.id, type: "motor", a: hole(t.id, "r"), b: hole(t.id, "k") });
    if (t.kind === "bulb") parts.push({ id: t.id, type: "lamp", a: hole(t.id, "a"), b: hole(t.id, "b") });
    if (t.kind === "switch") parts.push({ id: t.id, type: "switch", a: hole(t.id, "a"), b: hole(t.id, "b"), on: !!closed[t.id] });
    if (t.kind === "rocker" && closed[t.id]) for (const [a, b] of closed[t.id] > 0 ? [["a", "c"], ["b", "d"]] : [["a", "d"], ["b", "c"]]) parts.push({ id: `${t.id}${a}`, type: "wire", a: hole(t.id, a), b: hole(t.id, b) });
  }
  for (const t of bared(w)) parts.push({ id: t.id, type: "wire", a: hole(...t.ends[0].t), b: hole(...t.ends[1].t) });
  if ([...cols.values()].some((c) => c > 30)) return nothing;
  const r = simulate(parts, new Set(), {});
  if (r.short) return { ...nothing, short: true };
  const level = (id) => { const l = r.loads.get(id); return l ? l.spin ?? l.level ?? l.power ?? 0 : 0; };
  return { short: false, motors: Object.fromEntries(w.items.filter((t) => t.kind === "motor").map((t) => [t.id, level(t.id)])), bulbs: Object.fromEntries(w.items.filter((t) => t.kind === "bulb").map((t) => [t.id, level(t.id)])) };
}
/** Switched on every way there is: what is to be said of the wires, for one motor. */
export function judge(w, motor) {
  const keys = w.items.filter((t) => t.kind === "switch" || t.kind === "rocker"), on = Object.fromEntries(keys.map((t) => [t.id, 1])), down = Object.fromEntries(keys.map((t) => [t.id, t.kind === "rocker" ? -1 : 1]));
  const up = flow(w, on), off = flow(w, {}), rev = flow(w, down), wires = w.items.filter((t) => t.kind === "wire");
  const spin = up.motors[motor] || 0, back = rev.motors[motor] || 0;
  if (up.short || off.short || rev.short) return { why: "Short circuit: the battery's + runs straight to its −, with nothing in between. Take one of those wires off." };
  if (!w.items.some((t) => t.kind === "battery")) return { why: "There is no battery." };
  if (!spin) {
    const hidden = wires.find((t) => t.ends.every((e) => e.t) && !t.bare.every(Boolean));
    return { why: hidden ? "A wire still has plastic on its end. Strip it." : wires.length ? "No current gets to the motor. Follow the wires round from the battery's + and back to its −: there is a gap." : "The motor is not wired to anything." };
  }
  if (off.motors[motor]) return { spin, back, always: true };
  return { spin, back, rocker: Math.sign(back) !== Math.sign(spin) };
}

/* ── what turns with what ── */
export function anatomy(w) {
  const boss = new Map(), find = (x) => { while (boss.has(x)) x = boss.get(x); return x; }, unite = (a, b) => { const [x, y] = [find(a), find(b)]; if (x !== y) boss.set(x, y); };
  const rods = threaded(w), things = w.items.filter((t) => t.p), end = (r) => (of(w, r.rod).kind === "motor" ? `${r.rod}#` : r.rod); // a motor's shaft is apart from its can
  for (const j of w.joints) if (j.k !== "bolt") unite(j.a, j.b);
  for (const r of rods) if (r.how === "grip") unite(end(r), r.on);
  const bodies = new Map();
  for (const t of things) { const b = find(t.id); bodies.set(b, [...(bodies.get(b) || []), t]); }
  return { find, rods, end, bodies, mass: (b) => (bodies.get(b) || []).reduce((s, t) => s + massOf(t), 0) };
}
/* everything a motor's shaft turns, through gears: body → how fast, for each turn of the shaft */
function train(w, A, motor) {
  const speed = new Map([[A.find(`${motor}#`), 1]]), todo = [...speed.keys()], m = meshes(w).filter((x) => Math.abs(x.gap) < 0.13);
  const axis = turn(of(w, motor).q, [0, 0, 1]);
  while (todo.length) {
    const b = todo.pop();
    for (const x of m) for (const [g, o] of [[x.a, x.b], [x.b, x.a]]) if (A.find(g) === b && !speed.has(A.find(o))) { speed.set(A.find(o), (-speed.get(b) * KINDS[of(w, g).kind].teeth) / KINDS[of(w, o).kind].teeth); todo.push(A.find(o)); }
  }
  return { speed, axis };
}

/** What is this? → { type: "truck" | "crane" | "motor" | null, why: [what is wrong], … } */
export function study(w) {
  const things = w.items.filter((t) => t.p), A = anatomy(w), why = [];
  if (!things.length) return { type: null, why: ["There is nothing on the table yet."] };
  const motors = things.filter((t) => t.kind === "motor"), live = motors.map((m) => ({ id: m.id, ...judge(w, m.id), ...train(w, A, m.id) }));
  return winch(w, A, live) || truck(w, A, live) || (motors.length ? { type: "motor", why: live.filter((m) => m.why).map((m) => m.why).concat(why), motors: live } : { type: null, why: [things.some((t) => roundOf(t) && t.piece.holes.length) ? "Nothing can roll yet. Wheels go on an axle, and the axle turns in a straw that is glued to something." : things.length < 3 ? "There is not much here to try out yet." : "Nothing here moves by itself. Wheels on axles will roll, and a motor with a battery will turn things."] });
}

function truck(w, A, live) {
  const wheels = w.items.filter((t) => t.p && roundOf(t) && t.piece.holes.length), axles = new Map(), why = [], stuck = [];
  for (const t of wheels) {
    const b = A.find(t.id), hole = holesOf(t)[0];
    if (Math.abs(hole.d[1]) > 0.3) continue; // lying flat
    const rod = A.rods.find((r) => r.on === t.id && r.how === "grip");
    if (!rod) continue;
    const bear = A.rods.find((r) => r.how === "free" && A.find(r.rod) === b), m = of(w, rod.rod).kind === "motor" ? rod.rod : null;
    const holder = bear ? A.find(bear.on) : m ? A.find(m) : null;
    if (!holder) continue;
    if (holder === b) { stuck.push(t); continue; }
    if (!axles.has(b)) axles.set(b, { b, holder, c: hole.c, d: hole.d, wheels: [] });
    axles.get(b).wheels.push(t);
  }
  if (!axles.size) return stuck.length ? { type: null, why: ["The axles are stuck fast, so the wheels cannot turn. Glue the straw, never the axle in it."] } : null;
  // the body is whatever holds the most axles
  const n = new Map();
  for (const a of axles.values()) n.set(a.holder, (n.get(a.holder) || 0) + 1);
  const body = [...n].sort((a, b) => b[1] - a[1] || A.mass(b[0]) - A.mass(a[0]))[0][0], on = [...axles.values()].filter((a) => a.holder === body);
  const set = along(w, A.bodies.get(body)[0].id), low = lowest(set), ids = new Set(set.map((t) => t.id)), fast = new Set(whole(w, A.bodies.get(body)[0].id).map((t) => t.id));
  for (const a of on) { const r = a.wheels.map((t) => roundOf(t)); a.r = Math.min(...r.map((x) => x.r)); a.rough = Math.max(...r.map((x) => x.rough)); a.tyre = a.wheels.every((t) => t.tyre); a.down = a.c[1] - a.r < low + 0.35 + a.rough; a.wide = a.wheels.length; }
  const down = on.filter((a) => a.down);
  if (!down.length) return { type: null, why: ["Its wheels are in the air. Turn it over, so that it stands on them."] };
  // it is driven toward the right-hand side of the table
  const d0 = down[0].d, way = unit(d0[2] < 0 ? [d0[0], 0, d0[2]].map((x) => -x) : [d0[0], 0, d0[2]]), ahead = [way[2], 0, -way[0]];
  const mid = set.reduce((s, t) => add(s, t.p, massOf(t)), [0, 0, 0]), mass = set.reduce((s, t) => s + massOf(t), 0), at = mid.map((x) => x / mass);
  const roll = down.filter((a) => Math.abs(dot(unit(a.d), way)) > 0.97);
  if (roll.length < down.length) why.push("Its axles point different ways, so the wheels fight each other.");
  for (const a of on) a.x = dot(sub(a.c, at), ahead);
  roll.sort((a, b) => a.x - b.x);
  const xs = roll.map((a) => a.x), one = xs[xs.length - 1] - xs[0] < 1.5;
  if (one) why.push("It stands on one axle only, so its end drags on the ground.");
  else if (xs[0] > 0.3 || xs[xs.length - 1] < -0.3) why.push("Its weight is not between its axles, so it tips up on its end.");
  if (roll.some((a) => a.wheels.length < 2)) why.push("One of its axles has a wheel at one end only, so it leans over.");
  if (stuck.length) why.push("One axle is stuck fast with glue, so its wheels only slide.");
  let drive = null;
  for (const m of live) if (ids.has(m.id)) for (const a of roll) {
    const v = m.speed.get(a.b);
    if (v === undefined) continue;
    drive = { motor: m, axle: a, each: v, sign: -dot(m.axis, way) * Math.sign(v), ratio: 1 / Math.abs(v) };
  }
  const motor = live.find((m) => ids.has(m.id));
  if (!motor) why.push("It rolls, but it has no motor to drive it.");
  else if (!drive) {
    const near = meshes(w).find((x) => Math.abs(x.gap) >= 0.13), shaft = A.rods.some((r) => r.rod === motor.id);
    why.push(near ? `Two of the gears ${near.gap > 0 ? "do not reach each other" : "are jammed together"}. Move the motor until their teeth just meet.` : shaft ? "The motor is not turning any wheels. Put a gear on the axle that meets the one on the motor." : "The motor is not turning any wheels. Put a gear on its shaft and one on the axle.");
  } else if (drive.motor.why) why.push(drive.motor.why);
  const held = motor && w.joints.filter((j) => j.k !== "bolt" && (j.a === motor.id || j.b === motor.id)).reduce((s, j) => s + (j.k === "screw" ? 3 : j.at.length), 0);
  if (drive && !held) { why.push("The motor is not fixed to anything, so it jumps out of the way instead of turning the wheels. Screw it down."); drive = null; }
  const weak = set.filter((t) => t.id !== motor?.id && KINDS[t.kind] && !KINDS[t.kind].load && !fast.has(t.id) && !isBoxed(w, set, t));
  const spill = set.filter((t) => KINDS[t.kind].load && !fast.has(t.id) && !isBoxed(w, set, t));
  return { type: "truck", A, why, set, body: A.bodies.get(body), at, mass, ahead, axles: on, roll, drive, one, loose: [...weak, ...spill], load: set.filter((t) => t.kind === "block").length, low, back: lowestEnd(set, at, ahead, -1), front: lowestEnd(set, at, ahead, 1) };
}
const lowestEnd = (set, at, n, s) => extent(set, n.map((x) => x * s)) - dot(at, n) * s;
/* has it something on three sides or more, to stop it sliding off? */
function isBoxed(w, set, t) {
  let walls = 0;
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { let hit = false; for (let k = 0.5; k < 11 && !hit; k += 0.2) { const p = add(t.p, d, k); hit = set.some((o) => o !== t && !KINDS[o.kind].load && Math.hypot(...into(o, p)) < 22 && insideNear(o, p)); } if (hit) walls++; }
  return walls >= 3;
}
const insideNear = (o, p) => inside(o, into(o, p), 0.05);

/* ── driving along the track ─────────────────────────────────────
   x from the start line: flat, two bumps, a ramp, a platform with the flag on it. */
export const TRACK = { bumps: [30, 38], bump: 0.5, wide: 3, foot: 52, slope: (15 * Math.PI) / 180, run: 22, end: 98, flag: 88 };
const top = TRACK.foot + TRACK.run;
export const rise = Math.tan(TRACK.slope) * TRACK.run;
export function ground(x) {
  for (const b of TRACK.bumps) if (Math.abs(x - b) < TRACK.wide / 2) return TRACK.bump * Math.cos(((x - b) / TRACK.wide) * Math.PI) ** 2;
  if (x <= TRACK.foot) return 0;
  return x >= top ? rise : Math.tan(TRACK.slope) * (x - TRACK.foot);
}
const G = 9.8, STALL = 1.8, FREE = 34; // a motor's twist (N at 1 cm) held still, and how fast it turns (radians a second) with no load
export const newRun = () => ({ x: 0, v: 0, turned: 0, lean: 0, stuck: 0 });
/** One moment. t: what study() said; spin: −1..1; brake: 0..1. r is changed. → "loose" | "stall" | "slip" | "flag" | "back" | null */
export function roll(r, dt, t, spin, brake) {
  const b = t.roll[0], f = t.roll[t.roll.length - 1], back = ground(r.x + b.x), front = ground(r.x + (t.one ? b.x + 6 : f.x));
  r.lean = Math.atan2(front - back, (t.one ? 6 : f.x - b.x));
  r.up = back - Math.tan(r.lean) * b.x;
  const D = t.drive, push = D ? Math.max(-1, Math.min(1, spin / 0.8)) * D.sign : 0, N = t.mass * G, rad = D?.axle.r || b.r;
  let engine = 0;
  if (push) { const free = (FREE * rad) / D.ratio; engine = (STALL * D.ratio / rad) * (push - r.v / free); }
  // the wheels can only push as hard as they grip, and only with the weight that is on them
  const grip = (D?.axle.tyre ? 0.95 : 0.4) * N * (t.one ? 0.6 : 0.55) * (t.roll.length > 2 ? 0.75 : 1), slips = Math.abs(engine) > grip;
  if (slips) engine = Math.sign(engine) * grip * 0.9;
  const rough = Math.max(...t.roll.map((a) => a.rough)), drag = N * (0.035 + Math.min(0.2, rough * 0.4) + (t.one ? 0.22 : 0) + (t.axles.length > t.roll.length ? 0.04 : 0)) + (push ? 0 : D ? 0.12 * D.ratio ** 0.5 + 0.006 * D.ratio * Math.abs(r.v) : 0) + (brake || 0) * Math.min(1.6, N * 0.6);
  let F = engine - N * Math.sin(r.lean);
  if (Math.abs(r.v) < 0.4 && Math.abs(F) <= drag) { r.v = 0; F = 0; } else F -= Math.sign(r.v || F) * drag;
  r.v += (F / t.mass) * 100 * dt;
  const dx = r.v * dt;
  r.x = Math.max(-8, Math.min(TRACK.end - 10, r.x + dx));
  if (r.x === -8 || r.x === TRACK.end - 10) r.v = 0;
  r.turned += dx; // each wheel turns by this over its radius
  r.spun = (r.spun || 0) + (slips ? push * FREE * 0.4 * dt : 0);
  if (r.x === -8 && push < 0 && !r.told) { r.told = true; return "back"; }
  r.stuck = push && Math.abs(r.v) < 1 ? r.stuck + dt : 0;
  const shaken = Math.abs(r.v) > 4 && (TRACK.bumps.some((q) => Math.abs(r.x + b.x - q) < 1 || Math.abs(r.x + f.x - q) < 1) || r.lean > 0.15);
  if (shaken && t.loose.length && !r.lost) { r.lost = true; return "loose"; }
  if (r.stuck > 1.2 && !r.told) { r.told = true; return slips ? "slip" : "stall"; }
  if (!r.home && r.x >= TRACK.flag - 8) { r.home = true; return "flag"; }
  return null;
}

/* ── a winch, and a crane ────────────────────────────────────────── */
export const CRATE = { tall: 2.2, ring: 3.3, half: 1.8, each: 0.1, most: 5 };
export const PLATFORM = { half: 3.2, tall: 4 };
const PULL = 2.6, WIND = 9; // the hardest pull on a string wound on a spool (N), and how fast it winds with none (cm/s)
function winch(w, A, live) {
  const s = w.items.find((t) => t.kind === "string");
  if (!s) return null;
  const [spool, ...rest] = s.path.map((id) => of(w, id)), hook = rest[rest.length - 1], last = rest[rest.length - 2], why = [];
  if (!spool?.p || !hook?.p || !last?.p) return null;
  const motor = live.find((m) => m.speed.has(A.find(spool.id)) && A.rods.some((r) => r.on === spool.id)), head = A.find(last.id);
  // what turns: the bolt that stands upright, with the pulley above it
  const bolt = w.joints.find((j) => j.k === "bolt" && Math.abs(boltWay(w, j)[1]) > 0.97 && A.find(j.a) !== A.find(j.b) && [A.find(j.a), A.find(j.b)].includes(head));
  const base = bolt ? (A.find(bolt.a) === head ? A.find(bolt.b) : A.find(bolt.a)) : head;
  const loads = w.items.filter((t) => t.p && KINDS[t.kind].load), set = [...new Set([...whole(w, last.id), ...loads.filter((t) => along(w, last.id).includes(t))])].filter((t) => t !== hook), ids = new Set(set.map((t) => t.id));
  const top_ = along(w, last.id).filter((t) => ids.has(t.id)), headSet = bolt ? top_.filter((t) => !inBody(w, A, base, t)) : [], baseSet = set.filter((t) => !headSet.includes(t));
  if (!ids.has(spool.id)) why.push("The spool is not fixed to the crane.");
  if (!motor) why.push("Nothing turns the spool. Push it onto the motor's shaft.");
  else if (motor.why) why.push(motor.why);
  if (motor && !w.joints.some((j) => j.k !== "bolt" && (j.a === motor.id || j.b === motor.id))) why.push("The motor is not fixed down, so the string would pull it off. Screw it to the crane.");
  if (!w.joints.some((j) => j.k !== "bolt" && (j.a === last.id || j.b === last.id))) why.push("The pulley is not fixed to anything. Glue it or screw it down.");
  const low = lowest(set), feet = hull(set.flatMap((t) => (Math.abs(lowest([t]) - low) < 0.12 ? footprint(t) : [])));
  const at = overPulley(last), pin = bolt ? boltAt(w, bolt) : null, mass = set.reduce((m, t) => m + massOf(t), 0);
  const com = (l) => { const m = l.reduce((x, t) => x + massOf(t), 0) || 1e-6; return { m, c: l.reduce((x, t) => add(x, t.p, massOf(t) / m), [0, 0, 0]) }; };
  if (at[1] < 6) why.push("The pulley is too low to lift anything. Build the arm higher up.");
  const arm = feet.length ? edgeOut(feet, at) : 1;
  if (arm < 0.5) why.push("The string comes down on the crane's own foot. Reach further out.");
  return { type: "crane", A, why, string: s, hook, set, base: baseSet, head: headSet, pin, at, feet, falls: KINDS[hook.kind].falls, motor, spool, mass, whole: com(baseSet), top: com(headSet), ready: !!motor && !motor.why && at[1] >= 6 && why.length === 0 };
}
const inBody = (w, A, b, t) => A.find(t.id) === b;
const boltWay = (w, j) => { const t = of(w, j.a); return turn(t.q, holeWay(t)); };
const holeWay = (t) => { const h = holesOf(t)[0]; return h ? into({ p: [0, 0, 0], q: t.q }, h.d) : [0, 1, 0]; };
const boltAt = (w, j) => add(of(w, j.a).p, turn(of(w, j.a).q, j.at[0]));
const footprint = (t) => (t.kind === "card" && t.piece.faces.length < 2 ? t.piece.faces[0].poly.map(([x, z]) => { const p = add(t.p, turn(t.q, [x, 0, z])); return [p[0], p[2]]; }) : corners(t));
const corners = (t) => { const x1 = extent([t], [1, 0, 0]), x0 = -extent([t], [-1, 0, 0]), z1 = extent([t], [0, 0, 1]), z0 = -extent([t], [0, 0, -1]); return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; };
export function hull(p) { const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0]) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; }; return s.length < 3 ? s : [...half(s), ...half(s.reverse())]; }
/* how far outside the feet a place is, over the side it is furthest past (less than 0: inside) */
const edgeOut = (feet, at) => Math.max(...feet.map((a, i) => { const b = feet[(i + 1) % feet.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return ((at[0] - a[0]) * (b[1] - a[1]) - (at[2] - a[1]) * (b[0] - a[0])) / L; }));
const swung = (v, pin, a) => { if (!pin) return v; const x = v[0] - pin[0], z = v[2] - pin[2]; return [pin[0] + x * Math.cos(a) + z * Math.sin(a), v[1], pin[2] - x * Math.sin(a) + z * Math.cos(a)]; };
export const hookAt = (c, t) => swung(t.at, t.pin, c.turn);
/** How near it is to tipping, 0 to 1 and beyond, with this much on the hook; and which side it would go over. */
export function strain(c, t, kg) {
  const far = hookAt(c, t), top_ = swung(t.top.c, t.pin, c.turn);
  let worst = { s: 0 };
  t.feet.forEach((a, i) => {
    const b = t.feet[(i + 1) % t.feet.length], one = (v) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return ((v[0] - a[0]) * (b[1] - a[1]) - (v[2] - a[1]) * (b[0] - a[0])) / L; };
    const pulls = [[kg, one(far)], [t.whole.m, one(t.whole.c)], [t.top.m, one(top_)]], over = pulls.reduce((s, [m, d]) => s + (d > 0 ? m * d : 0), 0), stands = pulls.reduce((s, [m, d]) => s + (d < 0 ? -m * d : 0), 0), s = over / (stands || 1e-6);
    if (s > worst.s) worst = { s, a, b };
  });
  return worst;
}
export function newLift(t) {
  const c = { turn: 0, hook: Math.max(4.5, t.at[1] - 4), held: false, tip: 0, let: false }, far = t.pin ? Math.hypot(t.at[0] - t.pin[0], t.at[2] - t.pin[2]) : 0;
  c.crate = [t.at[0], t.at[2], 0];
  const p = t.pin && far > 4 ? swung(t.at, t.pin, 1.3) : null;
  c.platform = p && edgeOut(t.feet, p) > 1 ? [p[0], p[2]] : null;
  return c;
}
const over = (c, x, z, more = 0) => c.platform && Math.abs(x - c.platform[0]) < PLATFORM.half + more && Math.abs(z - c.platform[1]) < PLATFORM.half + more;
export const floorAt = (c, x, z) => (over(c, x, z) ? PLATFORM.tall : 0);
/** One moment. wind: the motor's spin (+ winds in); swing: −1..1. → "hooked" | "stall" | "tip" | "bump" | "down" | "up" | null */
export function work(c, dt, t, wind, swing, blocks) {
  if (c.over) return null;
  const load = c.held ? blocks * CRATE.each * G : 0, most = t.at[1] - (t.falls > 1 ? 3 : 2.2);
  let what = null;
  if (swing && t.pin) {
    const was = c.turn;
    c.turn = Math.max(-2.6, Math.min(2.6, c.turn + swing * 0.55 * dt));
    const [x, , z] = hookAt(c, t), low = c.held ? c.crate[2] : c.hook - 0.6;
    if ((over(c, x, z, c.held ? CRATE.half * 0.8 : 0.3) && low < PLATFORM.tall - 0.05) || (c.held && edgeOut(t.feet, [x, 0, z]) < CRATE.half * 0.7 && low < 1.5)) { c.turn = was; what = "bump"; }
  }
  const [x, , z] = hookAt(c, t), floor = c.held && over(c, x, z, CRATE.half * 0.5) ? PLATFORM.tall : floorAt(c, x, z), resting = c.held && c.crate[2] <= floor + 0.02;
  if (wind) {
    const pull = resting && wind < 0 ? 0 : load / t.falls / (t.falls > 1 ? 0.9 : 1); // a second pulley rubs a little
    if (wind > 0 && pull >= PULL) { if (!c.told) { c.told = true; what = "stall"; } } else {
      c.told = false;
      c.hook += (Math.sign(wind) * (wind > 0 ? WIND * Math.max(0, 1 - pull / PULL) : WIND) * Math.min(1, Math.abs(wind) / 0.8) * dt) / t.falls;
    }
  }
  c.hook = Math.max(c.held ? floor + CRATE.ring - 0.5 : floorAt(c, x, z) + 0.7, Math.min(most, c.hook));
  c.strain = 0;
  if (c.held) {
    c.crate = [x, z, Math.max(floor, c.hook - CRATE.ring)];
    const up = c.crate[2] > floor + 0.02, s = up ? strain(c, t, blocks * CRATE.each) : { s: 0 };
    c.strain = s.s;
    if (s.s > 1) { c.tip += dt * (0.25 + (s.s - 1) * 1.2); c.edge = s; } else c.tip = Math.max(0, c.tip - dt * 0.8);
    if (c.tip > 0.3) { c.over = true; return "tip"; }
    if (!resting && !up && floor > 0) what = "down";
    if (up && c.crate[2] > floor + 2.5 && !c.up) { c.up = true; what = "up"; }
    if (!up) c.up = false;
  } else {
    if (Math.hypot(x - c.crate[0], z - c.crate[1]) < 1.5 && c.hook <= c.crate[2] + CRATE.ring + 0.1 && !c.let) { c.held = true; c.crate[0] = x; c.crate[1] = z; what = "hooked"; }
    if (c.hook > c.crate[2] + CRATE.ring + 1.2) c.let = false;
  }
  return what;
}
/** Take the crate off the hook, if it is standing on something. → "off" | "placed" | null */
export function unhook(c) {
  if (!c.held || c.crate[2] > floorAt(c, c.crate[0], c.crate[1]) + 0.05) return null;
  Object.assign(c, { held: false, let: true, tip: 0, up: false, hook: c.crate[2] + CRATE.ring + 0.3 });
  return over(c, c.crate[0], c.crate[1]) ? "placed" : "off";
}
