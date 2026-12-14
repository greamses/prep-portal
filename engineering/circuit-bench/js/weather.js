/* Water and moving air over the bench. Every drop is followed on its own way down and
   lands on whatever is really under it (the same cubes the wires steer round), so a part
   gets wet only when drops fall on it, and one thing keeps the rain off another.
   Gravity is slowed down: at this size a real drop would cross the picture in a tenth
   of a second, too quick to see. */
import { keyAt } from "./solids.js";

const G = 150;
/* each turn of the tap: drops a second, how thick they are, how far they spread */
export const FLOWS = [
  { name: "off", rate: 0 },
  { name: "a drizzle", rate: 55, size: 0.1, spread: 2.6 },
  { name: "a steady shower", rate: 210, size: 0.13, spread: 2.9 },
  { name: "a downpour", rate: 480, size: 0.17, spread: 3.3 },
];

export function createWeather(scene, B, { surfaceAt, filled, dim, water }) {
  const V = (x, y, z) => new B.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
  const pool = (mesh, material, max) => {
    mesh.material = material;
    mesh.isPickable = false;
    dim(mesh);
    mesh.alwaysSelectAsActiveMesh = true;
    const buf = new Float32Array(16 * max);
    mesh.thinInstanceSetBuffer("matrix", buf, 16, false);
    mesh.thinInstanceCount = 0;
    mesh.setEnabled(false);
    return { mesh, buf, max, n: 0 };
  };
  const ball = (name, seg) => B.MeshBuilder.CreateSphere(name, { diameter: 1, segments: seg }, scene);
  const falling = pool(ball("rain", 2), water("rain", "#dcebf5", "#ffffff", 0.45, 0.85), 1400);
  const wetSpots = pool(ball("wet", 4), water("wet", "#6d8794", "#ffffff", 0.2, 0.75, 0.4), 700);
  const rings = pool(B.MeshBuilder.CreateTorus("ripple", { diameter: 1, thickness: 0.05, tessellation: 14 }, scene), water("ripple", "#ffffff", "#ffffff", 0.35, 0.5), 90);
  const breeze = pool(ball("air", 2), water("air", "#ffffff", "#ffffff", 0.2, 0.05), 90);

  const q = new B.Quaternion(), s = V(1, 1, 1), p = V(0, 0, 0), up = V(0, 1, 0), dir = V(0, 1, 0), M = new B.Matrix();
  const put = (pl, x, y, z, sx, sy, sz, along = null) => {
    if (pl.n >= pl.max) return;
    if (along) { along.normalizeToRef(dir); B.Quaternion.FromUnitVectorsToRef(up, dir, q); } else q.copyFromFloats(0, 0, 0, 1);
    s.copyFromFloats(sx, sy, sz); p.copyFromFloats(x, y, z);
    B.Matrix.ComposeToRef(s, q, p, M);
    M.copyToArray(pl.buf, 16 * pl.n++);
  };
  const flush = (pl) => {
    pl.mesh.thinInstanceCount = pl.n;
    pl.mesh.setEnabled(pl.n > 0);
    if (pl.n) pl.mesh.thinInstanceBufferUpdated("matrix");
  };

  let drops = [], spots = [], ripples = [], airs = [], owed = 0, owedAir = 0;

  /* where a drop let go at (x,y,z) with this speed ends up, when, and on what */
  function land(x, y, z, vx, vy, vz) {
    const solid = filled();
    for (let t = 0; t < 3;) {
      const px = x + vx * t, py = y + vy * t - 0.5 * G * t * t, pz = z + vz * t;
      const floor = surfaceAt(px, pz);
      if (py <= floor) return { t, x: px, y: floor, z: pz, who: null };
      const who = solid.get(keyAt(px, py, pz));
      // (not the shower it has just left)
      if (who !== undefined && !(py > y - 1.8 && String(who).startsWith("fx:shower"))) return { t, x: px, y: py, z: pz, who };
      t += 0.2 / Math.max(4, Math.hypot(vx, vy - G * t, vz));
    }
    return { t: 3, x, y: 0, z, who: null };
  }
  function letGo(x, y, z, vx, vy, vz, size, small = false) {
    if (drops.length >= falling.max) return;
    drops.push({ x, y, z, vx, vy, vz, size, small, t: 0, end: land(x, y, z, vx, vy, vz) });
  }
  function splash(d) {
    const { x, y, z, who } = d.end, hard = d.size / 0.13;
    for (let k = rnd(0, 2.6) | 0; k >= 0; k--) {
      const a = rnd(0, 6.283), v = rnd(2, 6) * hard;
      letGo(x, y + 0.12, z, Math.cos(a) * v, rnd(9, 19), Math.sin(a) * v, rnd(0.05, 0.085), true);
    }
    if (who !== null) return; // the rest is for what lies flat: the table and the boards
    if (ripples.length < rings.max) ripples.push({ x, y: y + 0.03, z, t: 0, big: rnd(0.5, 0.95) * hard });
    wet(x, y, z, rnd(0.22, 0.42) * hard);
  }
  /* drops that land close together run into one */
  function wet(x, y, z, r) {
    const near = spots.find((o) => Math.abs(o.y - y) < 0.01 && Math.hypot(o.x - x, o.z - z) < o.r * 0.7);
    if (near) { near.r = Math.min(0.95, Math.sqrt(near.r * near.r + r * r * 0.35)); return; }
    if (spots.length >= wetSpots.max) spots.shift();
    spots.push({ x, y, z, r, long: rnd(0.8, 1.25) });
  }

  /** On by dt seconds. showers: [{ x, y, z, flow }]; winds: [{ from, to, hot }] (from the
   *  nozzle to where it points); plates: [{ id, x, y, z, w, d, wet }], which the wind blows
   *  drops off. Gives how many drops landed on each thing, and whether anything still moves. */
  function step(dt, showers, winds, plates) {
    const hits = new Map();
    for (const sh of showers) {
      const F = FLOWS[sh.flow] || FLOWS[0];
      owed += F.rate * dt;
      for (; owed >= 1 && F.rate; owed--) {
        // out of one of the holes in its face, leaning outward a little more toward the rim
        const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * 1.9, out = F.spread * (r / 1.9) + rnd(-0.5, 0.5);
        letGo(sh.x + Math.cos(a) * r, sh.y - 0.1, sh.z + Math.sin(a) * r, Math.cos(a) * out + (sh.wx || 0) * rnd(0.7, 1.3), -rnd(13, 17), Math.sin(a) * out + (sh.wz || 0) * rnd(0.7, 1.3), F.size * rnd(0.75, 1.2));
      }
    }
    for (const w of winds) {
      const go = w.to.subtract(w.from), len = go.length();
      go.scaleInPlace(1 / len);
      owedAir += 60 * dt;
      for (; owedAir >= 1; owedAir--) if (airs.length < breeze.max) airs.push({ at: w.from.add(V(rnd(-0.6, 0.6), rnd(-0.4, 0.4), rnd(-0.6, 0.6)).scale(w.wide || 1)), go, t: 0, end: len / 34 });
      for (const o of spots) if (Math.hypot(o.x - w.to.x, o.z - w.to.z) < 5 * (w.wide ? 1.6 : 1)) o.r -= dt * (w.hot ? 0.22 : 0.09);
      // the wind drives drops off a wet plate, away from the dryer
      const flat = Math.hypot(go.x, go.z) || 1;
      for (const pl of plates) {
        if (pl.wet < 0.35 || Math.hypot(pl.x - w.to.x, pl.z - w.to.z) > 3.5 || Math.random() > dt * 26 * pl.wet) continue;
        letGo(pl.x + rnd(-0.5, 0.5) * pl.w, pl.y + 0.3, pl.z + rnd(-0.5, 0.5) * pl.d, (go.x / flat) * rnd(8, 17) + rnd(-2, 2), rnd(4, 12), (go.z / flat) * rnd(8, 17) + rnd(-2, 2), rnd(0.07, 0.13), true);
      }
    }

    const was = drops;
    drops = [];
    for (const d of was) {
      d.t += dt;
      if (d.t < d.end.t) { drops.push(d); continue; }
      if (d.small) { if (d.end.who === null && Math.random() < 0.3) wet(d.end.x, d.end.y, d.end.z, 0.12); continue; }
      if (d.end.who !== null) hits.set(d.end.who, (hits.get(d.end.who) || 0) + 1);
      splash(d);
    }
    for (const pl of [falling, wetSpots, rings, breeze]) pl.n = 0;
    const v = V(0, 0, 0);
    for (const d of drops) {
      const vy = d.vy - G * d.t;
      v.copyFromFloats(d.vx, vy, d.vz);
      const thin = d.small ? d.size : d.size * 0.55, long = d.small ? d.size * 1.3 : d.size * (1.4 + Math.abs(vy) * 0.11); // a blur as long as it is quick
      put(falling, d.x + d.vx * d.t, d.y + d.vy * d.t - 0.5 * G * d.t * d.t, d.z + d.vz * d.t, thin, long, thin, v);
    }
    spots = spots.filter((o) => (o.r -= dt * 0.008) > 0.05);
    for (const o of spots) put(wetSpots, o.x, o.y, o.z, o.r * 2 * o.long, Math.min(0.1, o.r * 0.3), o.r * 2);
    ripples = ripples.filter((o) => (o.t += dt) < 0.2);
    for (const o of ripples) { const r = o.big * (0.25 + o.t * 5); put(rings, o.x, o.y, o.z, r, 1, r); }
    airs = airs.filter((o) => (o.t += dt) < o.end);
    for (const o of airs) { const c = o.at.add(o.go.scale(o.t * 34)); put(breeze, c.x, c.y, c.z, 0.07, 1.3, 0.07, o.go); }
    for (const pl of [falling, wetSpots, rings, breeze]) flush(pl);
    return { hits, moving: drops.length + ripples.length + airs.length > 0, damp: spots.length > 0 };
  }
  return { step };
}
