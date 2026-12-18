/* ROBOTS AND DRONES: what the two control boards make of what has been built round them, how it
   then moves, the maze and the flight test, and what to say when something is wrong.
   Nothing here knows about the screen. Lengths are centimetres, masses kilograms, forces newtons. */
import { KINDS, add, along, dot, extent, holesOf, lowest, massOf, nameOf, roundOf, sub, turn, unit } from "./world.js";
import { kept, peelAdvice, peeled } from "./tapes.js";

const cm = (v) => `${Math.round(v * 10) / 10} cm`, G = 9.8;
const of = (w, id) => w.items.find((t) => t.id === id);
const flat = (v) => unit([v[0], 0, v[2]]);

/* which terminals are joined by bare copper, with every switch on → same("a:p", "b:n") */
function nets(w) {
  const boss = new Map(), find = (x) => { while (boss.has(x)) x = boss.get(x); return x; }, unite = (a, b) => { const [x, y] = [find(a), find(b)]; if (x !== y) boss.set(x, y); };
  for (const t of w.items) {
    if (t.kind === "wire" && t.ends.every((e) => e.t) && t.bare.every(Boolean)) unite(t.ends[0].t.join(":"), t.ends[1].t.join(":"));
    if (t.kind === "switch") unite(`${t.id}:a`, `${t.id}:b`);
  }
  return (a, b) => find(a) === find(b);
}
/* does the board get its current? → null, or what is wrong */
function power(w, same, board) {
  const cells = w.items.filter((t) => t.kind === "battery" && t.p);
  if (!cells.length) return "There is no battery.";
  if (cells.some((c) => same(`${c.id}:p`, `${c.id}:n`))) return "Short circuit: the battery's + runs straight to its −. Take one of those wires off.";
  if (cells.some((c) => same(`${c.id}:p`, `${board}:p`) && same(`${c.id}:n`, `${board}:n`))) return null;
  if (cells.some((c) => same(`${c.id}:p`, `${board}:n`) && same(`${c.id}:n`, `${board}:p`))) return "The battery is on the board the wrong way round: + must go to + and − to −.";
  return "No current gets to the board. Run the battery's + (through a switch if you like) to the board's +, and its − to the board's −.";
}
const measured = (set, at, low, ahead, left) => { const end = (n) => extent(set, n) - dot(at, n); return { front: end(ahead), back: end(ahead.map((x) => -x)), wide: end(left) + end(left.map((x) => -x)), tall: extent(set, [0, 1, 0]) - low }; };
const middle = (set) => { const m = set.reduce((s, t) => s + massOf(t), 0); return { mass: m, com: set.reduce((s, t) => add(s, t.p, massOf(t) / m), [0, 0, 0]) }; };

/* ── a robot: a robot board with a motor for each side ── */
export function robot(w, A, boxed) {
  const board = w.items.find((t) => t.kind === "driver" && t.p), why = [];
  if (!board) return null;
  const ahead = flat(turn(board.q, [1, 0, 0])), left = [-ahead[2], 0, ahead[0]], set = along(w, board.id), low = lowest(set), fast = kept(w, board.id), same = nets(w);
  const base = { type: "robot", A, why, set, board, ahead, left, low, at: board.p, wheels: [], loose: [], load: 0, front: 5, back: 5, wide: 10, tall: 5, track: 8 };
  if (Math.abs(turn(board.q, [0, 1, 0])[1]) < 0.9) return { ...base, why: ["The robot board has to lie flat: its arrow says which way is forward."], bad: true };
  const wheels = [];
  for (const m of set.filter((t) => t.kind === "geared")) {
    const rod = A.rods.find((r) => r.rod === m.id && r.how === "grip" && roundOf(of(w, r.on))), t = rod && of(w, rod.on), axis = turn(m.q, [0, 0, 1]);
    if (!t) { why.push("One of the geared motors has no wheel on its shaft."); continue; }
    if (Math.abs(dot(axis, left)) < 0.9) { why.push("A motor points the wrong way. Their shafts must stick out to the two sides, square to the board's arrow."); continue; }
    const r = roundOf(t), c = holesOf(t)[0].c, red = (q) => same(`${m.id}:r`, `${board.id}:${q}`), black = (q) => same(`${m.id}:k`, `${board.id}:${q}`);
    let ch = null, way = 0;
    for (const q of ["l", "r"]) { if (red(`${q}1`) && black(`${q}2`)) [ch, way] = [q, 1]; if (red(`${q}2`) && black(`${q}1`)) [ch, way] = [q, -1]; }
    if (!ch) why.push("A motor is not joined to the board. Both its tags go to the same side of the board: one to +, one to −.");
    wheels.push({ id: t.id, b: A.find(t.id), c, r: r.r, rough: r.rough, tyre: !!t.tyre, side: dot(axis, left) > 0 ? "l" : "r", ch, way: way * Math.sign(dot(axis, left)), axis });
  }
  const L = wheels.filter((q) => q.side === "l"), R = wheels.filter((q) => q.side === "r"), dead = power(w, same, board.id);
  if (!L.length || !R.length) return { ...base, wheels, why: why.length ? why : ["A robot needs two geared motors, one sticking out on each side, with a wheel on each shaft."], bad: true };
  if (dead) why.push(dead);
  const pair = [L[0], R[0]], at = add(L[0].c, sub(R[0].c, L[0].c), 0.5), { mass, com } = middle(set), deep = Math.min(...pair.map((q) => q.c[1] - q.r));
  // a distance sensor, if it has one: fixed on at the front, looking forward, and wired to pin 6 with current of its own
  const e = set.find((q) => q.kind === "eye"), eye = e && { id: e.id, why: !fast.has(e.id) ? "The sensor is not fixed to the robot. Glue it on."
    : dot(flat(turn(e.q, [1, 0, 0])), ahead) < 0.9 ? "The sensor has to look forward: its two eyes the way the board's arrow points."
      : dot(sub(e.p, at), ahead) < 0 ? "The sensor is at the back. Fix it at the front, where the walls come."
        : !same(`${e.id}:s`, `${board.id}:s6`) ? "The sensor's signal pin is not joined to the board's pin 6, so the program cannot read it."
          : !(same(`${e.id}:p`, `${board.id}:p`) && same(`${e.id}:n`, `${board.id}:n`)) ? "The sensor has no current. Its + goes to the board's +, its − to the board's −." : null };
  if (eye) eye.ok = !eye.why;
  // what else it stands on: a caster, or it drags
  const feet = set.filter((t) => t.kind === "caster" && turn(t.q, [0, 1, 0])[1] < -0.9 && Math.abs(lowest([t]) - deep) < 0.6).map((t) => dot(sub(t.p, at), ahead)), lean = dot(sub(com, at), ahead);
  if (deep > low + 0.7) why.push("Its wheels do not reach the floor. Use bigger wheels, or turn it over onto them.");
  else if (!feet.length) why.push("It stands on two wheels only, so one end drags. Glue a caster underneath, as high as the wheels allow.");
  else if (!feet.some((f) => Math.sign(f) === Math.sign(lean) && Math.abs(f) > Math.abs(lean)) && Math.abs(lean) > 0.4) why.push("Its weight is on the wrong side of the wheels, so it tips up. Put the caster under the heavy end, or move the battery.");
  if (pair.some((q) => !fast.has(q.id))) why.push("The motors are not fixed to the same body as the board.");
  return { ...base, why, eye, wheels: pair, loose: set.filter((t) => !fast.has(t.id) && !boxed(t)), peel: peeled(w, set.filter((t) => !fast.has(t.id) && !boxed(t))), load: set.filter((t) => t.kind === "block").length, at, mass, track: Math.abs(dot(sub(L[0].c, R[0].c), left)), bad: why.length > 0, ...measured(set, at, low, ahead, left) };
}

/* the maze: tiles of 16 cm; pads to reach, in order. q: quarter turns to the left */
export const MAZE = {
  tile: 16, cols: 7, rows: 5, start: [0, 0],
  pads: [[3, 0], [3, 2], [5, 2], [5, 4], [2, 4], [0, 1]],
  walls: ["3,0|4,0", "2,0|2,1", "1,0|1,1", "0,0|0,1", "2,1|3,1", "3,1|4,1", "2,2|3,2", "3,2|3,3", "4,2|4,3", "5,2|6,2", "4,3|5,3", "5,3|6,3", "5,4|6,4", "4,3|4,4", "3,3|3,4", "1,4|2,4", "1,3|1,4", "2,2|2,3", "1,2|1,3", "0,1|1,1", "0,2|1,2"],
  sill: "4,2|5,2", door: "5,3|5,4", ridge: [3, 4], sillHigh: 0.8, ridgeHigh: 2.1, doorWide: 13.4, doorTall: 14,
};
export const PADS = [
  { id: "straight", name: "Straight line", tests: "two wheels the same size" },
  { id: "corner", name: "Round the corner", tests: "the right wires to each side" },
  { id: "sill", name: "Over the doorstep", tests: "wheels that climb, strong joints" },
  { id: "door", name: "Narrow door", tests: "how wide and tall it is" },
  { id: "ridge", name: "Over the hump", tests: "rubber tyres" },
  { id: "home", name: "The long way home", tests: "a program with no mistakes" },
];
export const tileAt = ([c, r]) => [(c - (MAZE.cols - 1) / 2) * MAZE.tile, (r - (MAZE.rows - 1) / 2) * MAZE.tile];
const edge = (a, b) => [a, b].map((q) => q.join()).sort().join("|");
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/* the sensor robot's mazes: a new one each time, every square in it joined to every other by one way only.
   Its one pad is the far corner. (seed: for tests) */
export const SEEK = [
  { id: "out", name: "Out of the maze", tests: "a program that feels for the walls" },
  { id: "again", name: "A new maze", tests: "the same program, with no times learnt for one maze" },
  { id: "third", name: "And a third", tests: "a rule that always works" },
];
export function newMaze(seed = Math.random() * 2 ** 32) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const { cols, rows, tile } = MAZE, open = new Set(), seen = new Set(["0,0"]), stack = [[0, 0]];
  while (stack.length) {
    const c = stack[stack.length - 1], next = WAYS.map(([dx, dz]) => [c[0] + dx, c[1] + dz]).filter((q) => !outside(q) && !seen.has(q.join()));
    if (!next.length) { stack.pop(); continue; }
    const q = next[Math.floor(rnd() * next.length)];
    open.add(edge(c, q)); seen.add(q.join()); stack.push(q);
  }
  const walls = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) for (const q of [[i + 1, j], [i, j + 1]]) if (!outside(q) && !open.has(edge([i, j], q))) walls.push(edge([i, j], q));
  return { tile, cols, rows, start: [0, 0], pads: [[cols - 1, rows - 1]], walls, seek: true };
}
export function mazeFloor(x, z, M = MAZE) {
  if (M.seek) return 0;
  const [sx, sz] = tileAt([4.5, 2]), [rx, rz] = tileAt(MAZE.ridge);
  if (Math.abs(x - sx) < 1.2 && Math.abs(z - sz) < MAZE.tile / 2) return MAZE.sillHigh * Math.min(1, (1.2 - Math.abs(x - sx)) / 0.6);
  if (Math.abs(x - rx) < 7.8 && Math.abs(z - rz) < MAZE.tile / 2) return MAZE.ridgeHigh * (1 - Math.abs(x - rx) / 7.8);
  return 0;
}
const SPIN = 9; // a geared motor's shaft, radians a second
export const newRover = (M = MAZE, list = PADS) => { const [x, z] = tileAt(M.start); return { x, z, way: 0, cell: [...M.start], q: 0, at: 0, cmd: null, turned: { l: 0, r: 0 }, time: 0, pad: { cell: [...M.start], q: 0 }, maze: M, list }; };
const goalOf = (r, M) => M.pads[M.seek ? 0 : r.at];
export const ORDERS = { F: [1, 1], B: [-1, -1], L: [-1, 1], R: [1, -1] };
/** What each wheel really does when the board says [left, right]: cm a second over the floor. */
export function wheelsDo(t, [l, r]) { const v = (q) => (q.ch === "l" ? l : q.ch === "r" ? r : 0) * q.way * SPIN * q.r; return t.bad ? [0, 0] : [v(t.wheels[0]), v(t.wheels[1])]; }
/** Begin an order: F, B, L or R. */
export function order(r, k) { r.cmd = { k, gone: 0, t: 0, x: r.x, z: r.z, way: r.way }; }
/** One moment of it. → null | { fail } | { bump } | { end } | { end, pass, done } */
export function rove(r, dt, t) {
  const c = r.cmd, M = r.maze || MAZE, list = r.list || PADS;
  if (!c || r.over) return null;
  const want = ORDERS[c.k], [vl, vr] = wheelsDo(t, want), straight = c.k === "F" || c.k === "B", T = MAZE.tile, fail = (kind) => { r.over = kind; r.cmd = null; return { fail: kind }; };
  r.time += dt; c.t += dt;
  r.turned.l += vl * dt; r.turned.r += vr * dt;
  if (t.bad) return c.t > 0.4 ? fail("still") : null;
  const right = Math.sign(vl) === want[0] && Math.sign(vr) === want[1], even = Math.abs(Math.abs(vl) - Math.abs(vr)) < 0.04 * Math.abs(vl);
  if (!right || (straight && !even)) { // it goes its own way
    r.way += ((vr - vl) / t.track) * dt;
    const v = (vl + vr) / 2;
    r.x += Math.cos(r.way) * v * dt; r.z += Math.sin(r.way) * v * dt;
    return c.t > (right ? 1 : 0.8) ? fail(right ? "veer" : Math.sign(vl) === -want[0] && Math.sign(vr) === -want[1] ? (straight ? "backwards" : "swapped") : "spins") : null;
  }
  c.gone += ((Math.abs(vl) + Math.abs(vr)) / 2) * dt;
  const f = Math.min(1, c.gone / (straight ? T : (t.track * Math.PI) / 4));
  if (!straight) {
    r.way = c.way + (c.k === "L" ? 1 : -1) * f * (Math.PI / 2);
    if (f < 1) return null;
    r.q = (r.q + (c.k === "L" ? 1 : 3)) % 4; r.way = r.q * (Math.PI / 2); r.cmd = null;
    return { end: true };
  }
  const d = WAYS[(r.q + (c.k === "B" ? 2 : 0)) % 4], to = [r.cell[0] + d[0], r.cell[1] + d[1]], e = edge(r.cell, to), nose = c.k === "F" ? t.front : t.back, s = f * T;
  r.x = c.x + d[0] * s; r.z = c.z + d[1] * s;
  if ((outside(to, M) || M.walls.includes(e)) && s + nose > T / 2 - 0.5) { r.cmd = null; return { bump: true }; }
  if (!M.seek && e === MAZE.sill && s > T / 2 - 2.1) { if (Math.min(...t.wheels.map((q) => q.r)) < MAZE.sillHigh * 2.2) return fail("sill"); if (t.loose.length && s > T / 2) return fail("loose"); }
  if (!M.seek && e === MAZE.door && s + nose > T / 2) { if (t.wide > MAZE.doorWide) return fail("wide"); if (t.tall > MAZE.doorTall) return fail("tall"); }
  if (!M.seek && to.join() === MAZE.ridge.join() && s > T * 0.78) { if (t.wheels.some((q) => !q.tyre)) return fail("slip"); if (t.loose.length) return fail("loose"); }
  if (f < 1) return null;
  r.cell = to; r.cmd = null;
  if (to.join() !== goalOf(r, M)?.join()) return { end: true };
  const pass = list[r.at];
  r.at += 1; r.pad = { cell: [...to], q: r.q };
  if (r.at === list.length) r.over = "done";
  return { end: true, pass, done: r.at === list.length };
}
/* ── a robot that is programmed: told where to go (grades 7 to 9), or which pins to power (10 to 12) ── */
const outside = ([c, w], M = MAZE) => c < 0 || w < 0 || c >= M.cols || w >= M.rows;
const cellAt = (x, z) => [Math.round(x / MAZE.tile + (MAZE.cols - 1) / 2), Math.round(z / MAZE.tile + (MAZE.rows - 1) / 2)];
/* can it get from square a to square b without going through a wall? Along x then z, or z then x */
function walled(a, b, M = MAZE) {
  if (outside(b, M)) return true;
  const path = (xFirst) => {
    let at = [...a];
    for (const i of xFirst ? [0, 1] : [1, 0]) while (at[i] !== b[i]) { const to = [...at]; to[i] += Math.sign(b[i] - at[i]); if (outside(to, M) || M.walls.includes(edge(at, to))) return true; at = to; }
    return false;
  };
  return path(true) && path(false);
}
/** Is there a wall (or the edge of the maze) between its square and the next one ahead? */
export function wallAhead(r) { const d = WAYS[r.q % 4]; return walled(r.cell, [r.cell[0] + d[0], r.cell[1] + d[1]], r.maze); }
/** Its distance sensor, on pin 6: a wall within 5 cm of its nose. A robot with no sensor working reads nothing. */
export function sees(r, t) { if (!t.eye?.ok) return false; const c = cellAt(r.x, r.z), f = t.front + 5; return walled(c, cellAt(r.x + Math.cos(r.way) * f, r.z + Math.sin(r.way) * f), r.maze); }
/** How fast it goes, flat out: cm a second, and the seconds for one square and for a quarter turn. */
export function pace(t) { const v = t.bad ? 0 : Math.abs(SPIN * Math.min(...t.wheels.map((q) => q.r))); return { v, square: v ? MAZE.tile / v : 0, quarter: v ? (t.track * Math.PI) / 4 / v : 0 }; }
/** One moment of a robot whose board powers its motors as the pins say: [left, right], each 1, 0 or −1.
 *  → null | { fail } | { bump } | { pass, done } */
export function drive(r, dt, t, want) {
  if (r.over) return null;
  const fail = (kind) => { r.over = kind; return { fail: kind }; }, going = !!(want[0] || want[1]), M = r.maze || MAZE, list = r.list || PADS;
  r.time += dt;
  if (t.bad) { r.still = going ? (r.still || 0) + dt : 0; return r.still > 0.4 ? fail("still") : null; }
  const [vl, vr] = wheelsDo(t, want), was = [r.x, r.z, r.way];
  r.turned.l += vl * dt; r.turned.r += vr * dt;
  r.way += ((vr - vl) / t.track) * dt;
  r.x += Math.cos(r.way) * ((vl + vr) / 2) * dt; r.z += Math.sin(r.way) * ((vl + vr) / 2) * dt;
  // the walls are felt by its outline, cut down to 6 cm round its middle: as square by square, it may turn
  // where it stands, and it can go 2 cm past the middle of a square before it touches the wall ahead
  const T = MAZE.tile, c = cellAt(r.x, r.z), ax = Math.cos(r.way), az = Math.sin(r.way), cut = (v) => Math.min(v, T / 2 - 2), half = cut(Math.max(0, t.wide / 2 - 0.4)), fore = cut(t.front), aft = cut(t.back);
  const corners = [[fore, 0], [-aft, 0], [fore, half], [fore, -half], [-aft, half], [-aft, -half]].map(([f, s]) => cellAt(r.x + ax * f - az * s, r.z + az * f + ax * s));
  if (outside(c, M) || corners.some((q) => walled(c, q, M))) { [r.x, r.z, r.way] = was; return { bump: true }; }
  r.cell = c; r.q = ((Math.round(r.way / (Math.PI / 2)) % 4) + 4) % 4;
  // the doorstep, the narrow door and the hump, as it gets to each
  const [sx, sz] = tileAt([4.5, 2]), [dx, dz] = tileAt([5, 3.5]), [hx, hz] = tileAt(MAZE.ridge), nose = [r.x + ax * fore, r.z + az * fore];
  if (M.seek) { /* no doorstep, door or hump in these */ }
  else if (!r.sill && Math.abs(r.x - sx) < 1.6 && Math.abs(r.z - sz) < T / 2) { r.sill = true; if (Math.min(...t.wheels.map((q) => q.r)) < MAZE.sillHigh * 2.2) return fail("sill"); if (t.loose.length) return fail("loose"); }
  else if (!r.door && Math.abs(nose[1] - dz) < 1.2 && Math.abs(nose[0] - dx) < T / 2) { r.door = true; if (t.wide > MAZE.doorWide) return fail("wide"); if (t.tall > MAZE.doorTall) return fail("tall"); }
  else if (!r.hump && Math.abs(r.x - hx) < 3 && Math.abs(r.z - hz) < T / 2) { r.hump = true; if (t.wheels.some((q) => !q.tyre)) return fail("slip"); if (t.loose.length) return fail("loose"); }
  // a pad is reached when its middle is under the middle of the robot
  const goal = goalOf(r, M), [gx, gz] = goal ? tileAt(goal) : [1e9, 1e9];
  if (Math.hypot(r.x - gx, r.z - gz) > 3.5) return null;
  const pass = list[r.at];
  r.at += 1; r.pad = { cell: [...goal], q: r.q };
  if (r.at === list.length) r.over = "done";
  return { pass, done: r.at === list.length };
}
export function backToPad(r) { const [x, z] = tileAt(r.pad.cell); Object.assign(r, { x, z, q: r.pad.q, way: r.pad.q * (Math.PI / 2), cell: [...r.pad.cell], cmd: null }); }

const names = (l) => [...new Set(l.map((x) => nameOf(x)))].join(", the ");
export function robotAdvice(kind, t) {
  const r = t.wheels.map((q) => q.r);
  switch (kind) {
    case "veer": return { title: "It will not go straight", why: `Both motors turn at the same speed, but the wheels are not the same size: ${cm(r[0])} on the left and ${cm(r[1])} on the right. The bigger one goes further each turn.`, fix: ["Cut two wheels with the compass set once, so that both have the same radius."] };
    case "spins": return { title: "It spins when it should go straight", why: "One wheel goes forward and the other goes back. The two motors face opposite ways, so wired the same they turn opposite ways.", fix: [`Swap the two wires on the ${t.wheels[0].way < 0 ? "left" : "right"} motor's tags.`] };
    case "backwards": return { title: "It went backwards", why: "Both motors turn the wrong way.", fix: ["Swap the two wires on each motor.", "Or turn the board round, if its arrow points to the back."] };
    case "swapped": return { title: "It turned the wrong way", why: "Straight on is right, but left and right are changed over. The left motor is wired to the right side of the board.", fix: ["Move the left motor's wires to the board's left side, and the right motor's to its right side."] };
    case "sill": return { title: "Stuck at the doorstep", why: `The step is ${cm(MAZE.sillHigh)} high, and a wheel with a radius of ${cm(Math.min(...r))} cannot climb it.`, fix: [`Cut wheels with a radius of ${cm(MAZE.sillHigh * 2.2 + 0.1)} or more. The caster must then reach the floor as well.`] };
    case "wide": return { title: "Too wide for the door", why: `It is ${cm(t.wide)} across, and the door is ${cm(MAZE.doorWide)}.`, fix: ["Set the motors closer together, or use a narrower base."] };
    case "tall": return { title: "Too tall for the door", why: `It stands ${cm(t.tall)} high, and the door is ${cm(MAZE.doorTall)}.`, fix: ["Make the head lower."] };
    case "slip": return { title: "Its wheels slip on the hump", why: "Bare card slides on a slope, so the wheels turn and the robot stays.", fix: ["Stretch a rubber band round each wheel for a tyre."] };
    case "loose": return peelAdvice(t.peel) || { title: "Something fell off", why: `The ${names(t.loose)} ${t.loose.length > 1 ? "were" : "was"} only lying there.`, fix: [`Glue down the ${names(t.loose)}. Two or three blobs hold better than one.`] };
    default: return { title: "It does not move", why: t.why[0] || "The motors get no current.", fix: t.why.slice(1) };
  }
}

/* ── a drone: a flight board with a motor at each corner ── */
export const LIFTS = 0.48; // newtons from one propeller, flat out
export const CORNERS = { a: ["front left", 1, 1], b: ["front right", 1, -1], c: ["back right", -1, -1], d: ["back left", -1, 1] };
const HAND = { a: "prop", b: "prop2", c: "prop", d: "prop2" };
export function drone(w, A, boxed) {
  const board = w.items.find((t) => t.kind === "pilot" && t.p), why = [], faults = [];
  if (!board) return null;
  const ahead = flat(turn(board.q, [1, 0, 0])), left = [-ahead[2], 0, ahead[0]], set = along(w, board.id), low = lowest(set), fast = kept(w, board.id), same = nets(w), all = set.filter((t) => t.kind === "mini");
  const base = { type: "drone", A, why, set, board, ahead, left, low, at: board.p, rotors: [], faults, loose: [], load: 0, mass: 1, lift: 0, off: [0, 0], bad: true, half: 9 };
  if (turn(board.q, [0, 1, 0])[1] < 0.9) return { ...base, why: ["The flight board has to lie flat, face up: its arrow says which way is the front."] };
  if (all.length < 4) return { ...base, why: [`A drone needs four drone motors, one at each corner. This has ${all.length}.`] };
  const mid = all.reduce((s, t) => add(s, t.p, 1 / all.length), [0, 0, 0]), rotors = [];
  for (const m of all) {
    const v = sub(m.p, mid), f = dot(v, ahead), l = dot(v, left), corner = Object.keys(CORNERS).find((c) => (f > 0 ? 1 : -1) === CORNERS[c][1] && (l > 0 ? 1 : -1) === CORNERS[c][2]), rod = A.rods.find((r) => r.rod === m.id && /^prop/.test(of(w, r.on).kind)), prop = rod && of(w, rod.on), socket = Object.keys(CORNERS).find((c) => same(`${m.id}:j`, `${board.id}:${c}`)), name = CORNERS[corner][0];
    if (turn(m.q, [0, 0, 1])[1] < 0.97) why.push(`The ${name} motor does not point straight up.`);
    if (!prop) why.push(`The ${name} motor has no propeller.`);
    else if (!socket) why.push(`The ${name} motor is not joined to the flight board. Run a wire from its plug to socket ${corner.toUpperCase()}.`);
    else if (socket !== corner) faults.push({ kind: "corner", name, socket, corner, f, l });
    else if (prop.kind !== HAND[corner]) faults.push({ kind: "hand", name, socket, corner, f, l });
    rotors.push({ id: m.id, b: prop && A.find(prop.id), c: prop?.p || m.p, spin: socket === "a" || socket === "c" ? 1 : -1, f, l });
  }
  const dead = power(w, same, board.id), { mass, com } = middle(set), off = [dot(sub(com, mid), ahead), dot(sub(com, mid), left)];
  if (dead) why.push(dead);
  if (all.some((m) => !fast.has(m.id))) why.push("A motor is not fixed to the frame, so it would fly off on its own. Glue it down.");
  if (rotors.some((a) => rotors.some((b) => a !== b && a.b && b.b && Math.hypot(a.c[0] - b.c[0], a.c[2] - b.c[2]) < 6.4))) why.push("Two propellers would hit each other. Put the motors further apart.");
  const m = measured(set, mid, low, ahead, left);
  return { ...base, why, rotors, loose: set.filter((t) => !fast.has(t.id) && !boxed(t)), peel: peeled(w, set.filter((t) => !fast.has(t.id) && !boxed(t))), at: mid, mass, off, lift: all.length * LIFTS, load: set.filter((t) => KINDS[t.kind].load).reduce((s, t) => s + massOf(t), 0), bad: why.length > 0, ...m, half: Math.max(m.front, m.back, m.wide / 2) };
}
/* the flight: hoops to fly through. n: the way each faces */
export const SKY = { hoop: 18, start: [-75, -60], hoops: [{ at: [-15, 26, -60], n: "x" }, { at: [50, 46, -60], n: "x" }, { at: [80, 30, 0], n: "z" }, { at: [20, 30, 60], n: "x" }], wind: { x: [0, 45], z: 60, push: 42 }, pad: [-60, 60], padR: 13, edge: [130, 110], roof: 90 };
export const FLIGHT = [
  { id: "lift", name: "Lift off", tests: "more push than weight" },
  { id: "hover", name: "Hold still", tests: "weight in the middle" },
  { id: "hoop", name: "First hoop", tests: "steady forward flight" },
  { id: "high", name: "High hoop", tests: "power to climb" },
  { id: "side", name: "Round the bend", tests: "turning or flying sideways" },
  { id: "wind", name: "Hoop in the wind", tests: "power to spare" },
  { id: "land", name: "Land on the pad", tests: "a gentle hand" },
];
const HOOP = { hoop: 0, high: 1, side: 2, wind: 3 };
export const newFlight = () => ({ x: SKY.start[0], y: 0, z: SKY.start[1], way: 0, vx: 0, vy: 0, vz: 0, nose: 0, roll: 0, at: 0, still: 0, full: 0, spin: 0, tip: 0, time: 0 });
/** One moment. on: is it switched on; s: { up, turn, ahead, right }, each −1..1; free: no course.
    → null | { pass, done } | { bump: knocks left } | { fail } */
export function fly(r, dt, t, on, s, free = false) {
  if (r.over) return null;
  const live = on && !t.bad, fail = (kind) => { r.over = kind; return { fail: kind }; }, spare = t.lift / (t.mass * G) - 1; // how much push is left over
  if (on && t.bad && s.up > 0.2) return fail("still");
  r.time += on ? dt : 0;
  const run = live && (r.y > 0.05 || s.up > 0.1);
  r.spin += ((run ? 1 : live ? 0.35 : 0) - r.spin) * Math.min(1, dt * 5);
  if (run && t.faults.length) { r.tip += dt * (0.4 + r.tip * 5); r.y = Math.min(1.5, r.y + dt * 2); return r.tip > 1.4 ? fail("flip") : null; }
  if (run && spare < 0.04) { r.full = s.up > 0.6 ? r.full + dt : 0; return r.full > 1.4 ? fail("heavy") : null; }
  const sky = r.y > 0.3, near = 6 + r.y * 1.6, climb = live ? (s.up > 0 ? s.up * Math.min(38, 14 + spare * 60) : Math.max(-34, -near) * -s.up) : -60;
  r.vy += (climb - r.vy) * Math.min(1, dt * 4);
  if (run && sky) {
    r.way -= s.turn * 1.5 * dt;
    const max = Math.min(0.34, 0.12 + spare * 0.4), ease = Math.min(1, dt * 5);
    r.nose += (s.ahead * max - r.nose) * ease; r.roll += (s.right * max - r.roll) * ease;
    // it leans toward its heavy side, however the board tries to hold it
    const heavy = (v) => (Math.abs(v) > 0.8 ? (v - Math.sign(v) * 0.8) * 0.07 : 0), f = (r.nose + heavy(t.off[0])) * 260, l = (-r.roll + heavy(t.off[1])) * 260, c = Math.cos(r.way), n = Math.sin(r.way), g = SKY.wind;
    r.vx += (c * f - n * l) * dt; r.vz += (n * f + c * l) * dt;
    if (!free && r.x > g.x[0] && r.x < g.x[1] && Math.abs(r.z - g.z) < 30) r.vz += g.push * dt;
  }
  const drag = Math.exp(-dt * (sky ? 1.5 : 12));
  r.vx *= drag; r.vz *= drag;
  const was = [r.x, r.y + 1.5, r.z];
  r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
  if (r.y <= 0) { r.y = 0; r.vy = Math.max(0, r.vy); r.nose = r.roll = 0; }
  if (r.y > SKY.roof) { r.y = SKY.roof; r.vy = 0; }
  SKY.edge.forEach((e, i) => { const a = i ? "z" : "x"; if (Math.abs(r[a]) > e) { r[a] = Math.sign(r[a]) * e; r[`v${a}`] *= -0.3; } });
  if (t.loose.length && r.y > 5 && (Math.abs(r.nose) > 0.1 || Math.abs(r.roll) > 0.1 || r.y > 14)) return fail("loose");
  if (free) return null;
  const now = FLIGHT[r.at], done = () => { r.at += 1; if (r.at === FLIGHT.length) r.over = "done"; return { pass: now, done: r.at === FLIGHT.length }; };
  // every hoop is solid, whichever is next
  for (const [id, i] of Object.entries(HOOP)) {
    const { at, n } = SKY.hoops[i], k = n === "x" ? 0 : 2, p = [r.x, r.y + 1.5, r.z];
    if ((was[k] - at[k]) * (p[k] - at[k]) > 0 || was[k] === p[k]) continue;
    const far = Math.hypot(p[1] - at[1], p[2 - k] - at[2 - k]);
    if (far < SKY.hoop - t.half * 0.55) { if (now?.id === id) return done(); } else if (far < SKY.hoop + t.half * 0.45) { // the first two knocks only push it back
      if ((r.knocks = (r.knocks || 0) + 1) > 2) return fail("hoop");
      const a = k ? "z" : "x", back = Math.sign(was[k] - at[k]) || 1;
      r[a] = at[k] + back * 3; r[`v${a}`] = back * 16;
      return { bump: 3 - r.knocks };
    }
  }
  if (now.id === "lift" && r.y > 12) return done();
  if (now.id === "hover") {
    const v = Math.hypot(r.vx, r.vz);
    r.still = v < 3 && r.y > 6 ? r.still + dt : 0;
    r.drift = v > 5 && !s.ahead && !s.right ? (r.drift || 0) + dt : 0;
    if (r.drift > 2.5) return fail("drift");
    if (r.still > 3) return done();
  }
  if (now.id === "land" && r.y === 0 && Math.hypot(r.x - SKY.pad[0], r.z - SKY.pad[1]) < SKY.padR - 3) return done();
  return null;
}
export function droneAdvice(kind, t) {
  const g = Math.round(t.mass * 1000), most = Math.round((t.lift / G) * 1000), side = Math.abs(t.off[0]) > Math.abs(t.off[1]) ? (t.off[0] > 0 ? "front" : "back") : t.off[1] > 0 ? "left" : "right";
  switch (kind) {
    case "flip": {
      const wrong = t.faults.filter((f) => f.kind === "corner"), hand = t.faults.filter((f) => f.kind === "hand");
      return wrong.length
        ? { title: "It flipped over", why: `The board thinks the ${wrong[0].name} motor is at the ${CORNERS[wrong[0].socket][0]}. It pushed harder in the wrong place, and that made the lean worse.`, fix: wrong.map((f) => `Move the ${f.name} motor's wire from socket ${f.socket.toUpperCase()} to socket ${f.corner.toUpperCase()}.`) }
        : { title: "It flipped over", why: `The ${hand.map((f) => f.name).join(" and ")} propeller${hand.length > 1 ? "s push" : " pushes"} air up and not down, so that corner is driven into the ground.`, fix: [`Put a${hand[0].corner === "a" || hand[0].corner === "c" ? "n orange" : " black"} propeller on the ${hand[0].name} motor.`, "Orange ones go on A and C, black ones on B and D. Neighbours spin opposite ways, so the drone itself does not spin."] };
    }
    case "heavy": return { title: "Too heavy to fly", why: `It weighs ${g} g, and its ${t.rotors.length} propellers can only hold up ${most} g.`, fix: [...(t.load > 0.04 ? [`Take the load off: it is ${Math.round(t.load * 1000)} g.`] : []), "Cut narrower arms. Every square centimetre of card you leave off helps.", "Use one battery, and as few parts as will do."] };
    case "drift": return { title: "It will not hold still", why: `It slides away by itself. Its weight is ${cm(Math.hypot(...t.off))} off the middle, toward the ${side}.`, fix: [`Move the battery away from the ${side}, until the weight is under the middle of the four motors.`] };
    case "hoop": return { title: "It hit the hoop", why: "A propeller touched the rim for the third time.", fix: ["Let go of both sticks and it holds still. Line up first, then fly through.", "A smaller drone has more room: shorter arms, but keep the propellers apart."] };
    case "loose": return peelAdvice(t.peel, "about in the air") || { title: "Something fell off in the air", why: `The ${names(t.loose)} ${t.loose.length > 1 ? "were" : "was"} only lying there.`, fix: [`Glue down the ${names(t.loose)}, or carry it in a box with sides.`] };
    default: return { title: "It cannot take off", why: t.why[0] || "Something is missing.", fix: t.why.slice(1) };
  }
}
