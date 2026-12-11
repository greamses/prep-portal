/* How the gears turn each other. No DOM and no 3D, so node can test it.

   A gear is { id, teeth, x, y, layer }: x, y is its peg on the board. Every gear
   has teeth of one size, so its radius is teeth / 8 pegs and two gears mesh when
   their pegs are exactly the two radii apart. Gears on one peg share the axle. */

export const SIZES = [8, 16, 24, 40];
export const radius = (teeth) => teeth / 8;
export const BOARD = { x: 12, y: 8 }; // pegs run -x..x and -y..y

const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sameAxle = (a, b) => a.x === b.x && a.y === b.y;
export const meshes = (a, b) => a.layer === b.layer && !sameAxle(a, b)
  && Math.abs(apart(a, b) - radius(a.teeth) - radius(b.teeth)) < 0.08;

/** The layer a gear of this size would take on this peg, or null if there is no room. */
export function layerFor(gears, teeth, x, y, except) {
  if (Math.abs(x) > BOARD.x || Math.abs(y) > BOARD.y) return null;
  const others = gears.filter((g) => g.id !== except);
  const here = others.filter((g) => g.x === x && g.y === y);
  const fits = [0, 1].filter((layer) => others.every((g) => g.layer !== layer
    || (g.x !== x || g.y !== y) && apart(g, { x, y }) > radius(g.teeth) + radius(teeth) - 0.08));
  const mesh = (layer) => others.filter((g) => meshes(g, { teeth, x, y, layer })).length;
  // the upper layer is for riding on an axle, or for meshing with something already up there
  const useful = fits.filter((layer) => layer === 0 || here.length || mesh(layer));
  useful.sort((a, b) => mesh(b) - mesh(a) || a - b);
  return useful.length ? useful[0] : null;
}

/** Where a gear let go at (px, py) should sit: on a gear's axle if it is let go
 *  on its middle, else pulled in until the teeth interlock, else on a peg. */
export function snap(gears, teeth, px, py, except) {
  const others = gears.filter((g) => g.id !== except);
  const put = (x, y) => {
    const layer = layerFor(gears, teeth, x, y, except);
    return layer === null ? null : { teeth, x, y, layer };
  };
  const away = (x, y) => Math.hypot(x - px, y - py);
  const axle = others.filter((g) => away(g.x, g.y) < 0.8).sort((a, b) => away(a.x, a.y) - away(b.x, b.y))[0];
  if (axle) return put(axle.x, axle.y);

  const reach = 1.4, spots = [];
  others.forEach((a, i) => {
    const ra = radius(a.teeth) + radius(teeth);
    const d = apart(a, { x: px, y: py });
    if (d && Math.abs(d - ra) < reach) spots.push([a.x + (px - a.x) * ra / d, a.y + (py - a.y) * ra / d]);
    // the places where it would mesh with two at once
    for (const b of others.slice(i + 1)) {
      const rb = radius(b.teeth) + radius(teeth), c = apart(a, b);
      if (!c || c > ra + rb || c < Math.abs(ra - rb) || a.layer !== b.layer) continue;
      const along = (ra * ra - rb * rb + c * c) / (2 * c), off = Math.sqrt(Math.max(0, ra * ra - along * along));
      const ux = (b.x - a.x) / c, uy = (b.y - a.y) / c;
      for (const s of [-1, 1]) spots.push([a.x + ux * along - uy * off * s, a.y + uy * along + ux * off * s]);
    }
  });
  const meshed = (g) => others.filter((o) => meshes(o, g)).length;
  const best = spots.filter(([x, y]) => away(x, y) < reach).map(([x, y]) => put(x, y)).filter((g) => g && meshed(g))
    .sort((a, b) => meshed(b) - meshed(a) || away(a.x, a.y) - away(b.x, b.y))[0];
  return best || put(Math.round(px), Math.round(py));
}

const TAU = Math.PI * 2;
const frac = (n) => ((n % 1) + 1) % 1;

/** speed: id → turns for each turn of the motor gear (− is the other way);
 *  angle: id → where each gear starts, so that teeth sit in gaps. */
export function solve(gears, motor) {
  const speed = new Map(), angle = new Map();
  let jammed = false;
  const start = gears.find((g) => g.id === motor);
  const walk = (first, ratio) => {
    speed.set(first.id, ratio);
    if (!angle.has(first.id)) angle.set(first.id, 0);
    const queue = [first];
    while (queue.length) {
      const a = queue.shift();
      for (const b of gears) {
        if (b === a) continue;
        const axle = sameAxle(a, b);
        if (!axle && !meshes(a, b)) continue;
        const want = axle ? speed.get(a.id) : -speed.get(a.id) * a.teeth / b.teeth;
        if (speed.has(b.id)) {
          if (Math.abs(speed.get(b.id) - want) > 1e-6) jammed = true;
          continue;
        }
        speed.set(b.id, want);
        if (axle) angle.set(b.id, 0);
        else {
          const to = Math.atan2(b.y - a.y, b.x - a.x);
          const tooth = frac((to - angle.get(a.id)) * a.teeth / TAU);
          angle.set(b.id, to + Math.PI - frac(0.5 - tooth) * TAU / b.teeth);
        }
        queue.push(b);
      }
    }
  };
  if (start) walk(start, 1);
  const driven = new Set(speed.keys());
  // gears the motor does not reach still sit tooth in gap
  for (const g of gears) if (!speed.has(g.id)) walk(g, 0);
  if (jammed) for (const id of driven) speed.set(id, 0);
  return { speed, angle, jammed, driven };
}

/* each is met by what is turning */
const turning = (gears, res, motor) => gears.filter((g) => g.id !== motor && res.driven.has(g.id))
  .map((g) => ({ g, v: res.speed.get(g.id), axle: sameAxle(g, gears.find((m) => m.id === motor)) }));
export const CHALLENGES = [
  { id: "pair", title: "Make one gear turn another", met: (gears, res, m) => turning(gears, res, m).some((t) => t.v && !t.axle) },
  { id: "fast", title: "Make a gear spin faster than the motor", met: (gears, res, m) => turning(gears, res, m).some((t) => Math.abs(t.v) > 1.01) },
  { id: "slow", title: "Make a gear spin slower than the motor", met: (gears, res, m) => turning(gears, res, m).some((t) => t.v && Math.abs(t.v) < 0.99) },
  { id: "same", title: "Make a gear turn the same way as the motor", met: (gears, res, m) => turning(gears, res, m).some((t) => t.v > 0 && !t.axle) },
  { id: "six", title: "Make a gear spin 6 times as fast", met: (gears, res, m) => turning(gears, res, m).some((t) => Math.abs(t.v) >= 5.99) },
  { id: "jam", title: "Jam the machine", met: (gears, res) => res.jammed },
  // w: the winch, if there is one: { top: the hanger is wound right up, kg: the masses on it }
  { id: "lift", title: "Put the drum on a gear and wind a mass up to the pulley", met: (gears, res, m, w) => !!w?.top && w.kg > 0 },
  { id: "heavy", title: "Wind up 5 kg: too heavy for the motor on its own axle", met: (gears, res, m, w) => !!w?.top && w.kg >= 5 },
];
