// The few shapes that walls, posts and paving are made of. Each is a sheet f(u, v), so it can be drawn and its light measured.
import * as THREE from 'three';
const TAU = Math.PI * 2;
export function shapes() {
  const S = [], sheet = (m, f, w, h, o = {}) => S.push({ m, f, w, h, nu: o.nu || 1, nv: o.nv || 1, d: o.d || 14, two: !!o.two, g: o.g });
  const quad = (m, a, b, c, o) => sheet(m, (u, v) => [a[0] + b[0] * u + c[0] * v, a[1] + b[1] * u + c[1] * v, a[2] + b[2] * u + c[2] * v], Math.hypot(...b), Math.hypot(...c), o);
  const box = (m, x, y, z, w, h, d, skip = 'b', o) => { const X = x - w / 2, Y = y - h / 2, Z = z - d / 2, q = (k, a, b, c) => skip.includes(k) || quad(m, a, b, c, o); q('f', [X, Y, Z + d], [w, 0, 0], [0, h, 0]); q('k', [X + w, Y, Z], [-w, 0, 0], [0, h, 0]); q('r', [X + w, Y, Z + d], [0, 0, -d], [0, h, 0]); q('l', [X, Y, Z], [0, 0, d], [0, h, 0]); q('t', [X, Y + h, Z + d], [w, 0, 0], [0, 0, -d]); q('b', [X, Y, Z], [w, 0, 0], [0, 0, d]); };
  const turn = (m, x, y, z, prof, nu, nv, o) => sheet(m, (u, v) => { const [r, h] = prof(v), a = u * TAU; return [x + r * Math.sin(a), y + h, z + r * Math.cos(a)]; }, o.w, o.h, { ...o, nu, nv });
  const pole = (m, a, b, r, o = {}) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), T = D.clone().normalize(), N = new THREE.Vector3(Math.abs(T.y) > .9 ? 1 : 0, Math.abs(T.y) > .9 ? 0 : 1, 0).cross(T).normalize(), M = T.clone().cross(N); sheet(m, (u, v) => { const q = u * TAU, c = Math.cos(q) * r, s = Math.sin(q) * r; return [A.x + N.x * c + M.x * s + D.x * v, A.y + N.y * c + M.y * s + D.y * v, A.z + N.z * c + M.z * s + D.z * v]; }, .1, L, { nu: 8, nv: 1, d: 10, ...o }); };
  return { S, sheet, quad, box, turn, pole };
}
