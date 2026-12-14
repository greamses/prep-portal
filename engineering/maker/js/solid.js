/* A flat shape with thickness: cut from a polygon, with holes if it has any. */

const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const meets = (a, b, c, d) => { const s = (x) => (x > 1e-9 ? 1 : x < -1e-9 ? -1 : 0); return s(cross(a, b, c)) * s(cross(a, b, d)) < 0 && s(cross(c, d, a)) * s(cross(c, d, b)) < 0; };

/** → { points, triangles } : the polygon cut into triangles (the holes joined to its edge by a seam) */
export function triangulate(outer, holes = []) {
  let ring = area(outer) > 0 ? [...outer] : [...outer].reverse();
  for (const h of holes) {
    const hole = area(h) > 0 ? [...h].reverse() : [...h];
    let best = null;
    hole.forEach((p, i) => ring.forEach((q, j) => {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (best && d >= best.d) return;
      const walls = [ring, hole, ...holes.filter((x) => x !== h)];
      if (walls.some((w) => w.some((a, k) => { const b = w[(k + 1) % w.length]; return a !== p && b !== p && a !== q && b !== q && meets(p, q, a, b); }))) return;
      best = { d, i, j };
    }));
    if (!best) continue;
    ring = [...ring.slice(0, best.j + 1), ...hole.slice(best.i), ...hole.slice(0, best.i + 1), ...ring.slice(best.j)];
  }
  const at = ring.map((_, i) => i), triangles = [];
  let guard = ring.length * ring.length;
  while (at.length > 3 && guard-- > 0) {
    let cut = false;
    for (let i = 0; i < at.length; i++) {
      const [a, b, c] = [at[(i + at.length - 1) % at.length], at[i], at[(i + 1) % at.length]], [A, Z, C] = [ring[a], ring[b], ring[c]], turn = cross(A, Z, C);
      if (turn < -1e-10) continue;
      if (turn > 1e-10 && at.some((k) => { const q = ring[k]; return q !== A && q !== Z && q !== C && !(q[0] === A[0] && q[1] === A[1]) && !(q[0] === Z[0] && q[1] === Z[1]) && !(q[0] === C[0] && q[1] === C[1]) && cross(A, Z, q) >= -1e-10 && cross(Z, C, q) >= -1e-10 && cross(C, A, q) >= -1e-10; })) continue;
      if (turn > 1e-10) triangles.push(a, b, c);
      at.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (at.length === 3) triangles.push(...at);
  return { points: ring, triangles };
}

/**
 * A Babylon mesh of it, lying flat: x and z from the points, from y = 0 up to `tall`.
 * face(x, z) and rim(along, up) give the picture's place for the flat sides and for the edge.
 */
export function extrude(B, scene, name, outer, holes, tall, { face = (x, z) => [x / 10, z / 10], rim = (s, up) => [s / 10, up] } = {}) {
  const { points, triangles } = triangulate(outer, holes), positions = [], normals = [], uvs = [], indices = [];
  for (const [y, up] of [[tall, 1], [0, -1]]) {
    const from = positions.length / 3;
    for (const [x, z] of points) { positions.push(x, y, z); normals.push(0, up, 0); uvs.push(...face(x, z)); }
    for (let i = 0; i < triangles.length; i += 3) indices.push(from + triangles[i], from + triangles[i + (up > 0 ? 1 : 2)], from + triangles[i + (up > 0 ? 2 : 1)]);
  }
  for (const [loop, way] of [[outer, 1], ...holes.map((h) => [h, -1])]) {
    const s = Math.sign(area(loop)) * way;
    let along = 0;
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, n = [(s * (b[1] - a[1])) / L, (-s * (b[0] - a[0])) / L], k = positions.length / 3;
      for (const [q, u] of [[a, along], [b, along + L]]) for (const y of [0, tall]) { positions.push(q[0], y, q[1]); normals.push(n[0], 0, n[1]); uvs.push(...rim(u, y / tall)); }
      indices.push(...(s > 0 ? [k, k + 1, k + 2, k + 2, k + 1, k + 3] : [k, k + 2, k + 1, k + 2, k + 3, k + 1]));
      along += L;
    });
  }
  const mesh = new B.Mesh(name, scene);
  Object.assign(new B.VertexData(), { positions, normals, uvs, indices }).applyToMesh(mesh);
  return mesh;
}
