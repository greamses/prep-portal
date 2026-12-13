/* The space things fill. A model's own triangles are turned into little cubes of space
   (a quarter of a hole spacing each), so the bench can tell when one thing would pass
   through another, find a way round for a wire, and see where a drop of water lands. */
export const CELL = 0.25;
const X = 1024, Y = 256, HALF = 512; // cubes across, up
const cellOf = (v) => Math.floor(v / CELL);
export const keyAt = (x, y, z) => ((cellOf(x) + HALF) * X + cellOf(z) + HALF) * Y + Math.max(0, Math.min(Y - 1, cellOf(y)));
/** how far a set of cubes moves in keys when its thing moves dx, dz (half holes, so whole cubes) */
export const shiftBy = (dx, dz) => (Math.round(dx / CELL) * X + Math.round(dz / CELL)) * Y;

export function boxInto(set, x0, x1, y0, y1, z0, z1) {
  const e = 0.01; // a face exactly on a cube's edge is not in the next cube
  for (let x = cellOf(x0 + e); x <= cellOf(x1 - e); x++) for (let z = cellOf(z0 + e); z <= cellOf(z1 - e); z++)
    for (let y = Math.max(0, cellOf(y0 + e)); y <= cellOf(y1 - e); y++) set.add(((x + HALF) * X + z + HALF) * Y + y);
  return set;
}

const FLIMSY = new Set(["label", "patch", "drop"]); // writing and glow, not things
/** The cubes a list of meshes fills (their skins: two things that meet always share some). */
export function solidOf(meshes, B, into = new Set()) {
  const a = new B.Vector3(), b = new B.Vector3(), c = new B.Vector3();
  for (const m of meshes) {
    if (FLIMSY.has(m.name) || !m.getTotalVertices?.()) continue;
    const P = m.getVerticesData(B.VertexBuffer.PositionKind), I = m.getIndices();
    if (!P || !I) continue;
    // a fan sweeps the whole disc it turns in
    let rotor = m.parent;
    while (rotor && !rotor.metadata?.rotor) rotor = rotor.parent;
    const was = rotor?.rotation.x;
    for (let turn = 0; turn < (rotor ? 12 : 1); turn++) {
      if (rotor) { rotor.rotation.x = (turn / 12) * Math.PI * 2 / 3; rotor.computeWorldMatrix(true); m.parent.computeWorldMatrix(true); }
      const W = m.computeWorldMatrix(true);
      for (let i = 0; i < I.length; i += 3) {
        for (const [v, k] of [[a, I[i]], [b, I[i + 1]], [c, I[i + 2]]]) B.Vector3.TransformCoordinatesFromFloatsToRef(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], W, v);
        const n = Math.max(1, Math.ceil(Math.max(B.Vector3.Distance(a, b), B.Vector3.Distance(b, c), B.Vector3.Distance(a, c)) / (CELL * 0.8)));
        for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
          const s = u / n, t = v / n, r = 1 - s - t;
          into.add(keyAt(a.x * r + b.x * s + c.x * t, a.y * r + b.y * s + c.y * t, a.z * r + b.z * s + c.z * t));
        }
      }
    }
    if (rotor) { rotor.rotation.x = was; rotor.computeWorldMatrix(true); }
  }
  return into;
}

/** how many cubes two things share (stops counting at `enough`) */
export function shared(p, q, enough = 1e9, move = 0) {
  const [few, many, by] = p.size <= q.size ? [p, q, -move] : [q, p, move];
  let n = 0;
  for (const k of few) if (many.has(k + by) && ++n >= enough) break;
  return n;
}

/** A way along the table from one point to another, round everything in `rooms`
 *  ({x0,x1,z0,z1}); `soft` rooms (where it starts and ends) may be crossed at a price. */
export function wayRound(from, to, rooms, soft, used = new Set()) {
  const xs = [from.x, to.x, ...rooms.flatMap((r) => [r.x0, r.x1])], zs = [from.z, to.z, ...rooms.flatMap((r) => [r.z0, r.z1])];
  const x0 = Math.floor(Math.min(...xs)) - 4, z0 = Math.floor(Math.min(...zs)) - 4;
  const w = Math.ceil(Math.max(...xs)) + 5 - x0, d = Math.ceil(Math.max(...zs)) + 5 - z0;
  const at = (x, z) => (x - x0) * d + (z - z0), cost = new Float32Array(w * d).fill(1);
  const paint = (r, pad, price) => {
    for (let x = Math.max(0, Math.ceil(r.x0 - pad) - x0); x <= Math.min(w - 1, Math.floor(r.x1 + pad) - x0); x++)
      for (let z = Math.max(0, Math.ceil(r.z0 - pad) - z0); z <= Math.min(d - 1, Math.floor(r.z1 + pad) - z0); z++) cost[x * d + z] = Math.max(cost[x * d + z], price);
  };
  rooms.forEach((r) => paint(r, 0.3, 500));
  soft.forEach((r) => paint(r, 0, 6));
  for (const k of used) { const [x, z] = k.split(",").map(Number); if (x >= x0 && z >= z0 && x < x0 + w && z < z0 + d) cost[at(x, z)] += 5; }
  const start = at(Math.round(from.x), Math.round(from.z)), end = at(Math.round(to.x), Math.round(to.z));
  // (whole doubles: rounded ones let a square be queued again and again, for ever)
  const shut = new Uint8Array(w * d), best = new Float64Array(w * d).fill(Infinity), came = new Int32Array(w * d).fill(-1);
  best[start] = 0;
  const heap = [[0, start]]; // a small binary heap
  const push = (it) => { let i = heap.push(it) - 1; while (i && heap[(i - 1) >> 1][0] > it[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = it; };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= last[0]) break; heap[i] = heap[k]; i = k; }
      heap[i] = last;
    }
    return top;
  };
  while (heap.length) {
    const [g, n] = pop();
    if (n === end) break;
    if (shut[n] || g > best[n]) continue;
    shut[n] = 1;
    const x = Math.floor(n / d), z = n % d;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const u = x + dx, v = z + dz;
      if (u < 0 || v < 0 || u >= w || v >= d) continue;
      const k = u * d + v, next = g + cost[k] * (dx && dz ? 1.414 : 1);
      if (next < best[k]) { best[k] = next; came[k] = n; push([next, k]); }
    }
  }
  const out = [];
  for (let n = end; n !== -1; n = came[n]) out.unshift({ x: Math.floor(n / d) + x0, z: (n % d) + z0 });
  return out;
}
