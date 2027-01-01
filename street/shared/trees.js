// Trees, grown by rule: a trunk that forks and forks again, and a spray of leaves on every twig.
// The light on each leaf is worked out as the tree is grown, so nothing has to be measured while you walk.
import * as THREE from 'three';
import { LITE, pattern } from './matter.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SUN = V(-.62, .95, .5).normalize(), TAU = Math.PI * 2;

// kinds: broad street trees, a taller darker one, and shrubs for the beds and the foot of the walls
const KIND = {
  broad: { seed: 11, trunk: 2.5, r: .15, len: 1.75, forks: [5, 4, 3], open: .72, cards: 7, size: .74, col: ['#9aa866', '#708a4e'], y: 5.4 },
  round: { seed: 29, trunk: 2.3, r: .13, len: 1.5, forks: [5, 4, 3], open: .85, cards: 7, size: .7, col: ['#a8b06c', '#7d9254'], y: 4.9 },
  tall: { seed: 47, trunk: 2.9, r: .17, len: 2.1, forks: [6, 4, 3], open: .55, cards: 7, size: .82, col: ['#84996a', '#5f7a4e'], y: 6.4 },
  back: { seed: 63, trunk: 1.9, r: .15, len: 2.0, forks: [5, 5], open: .8, cards: 13, size: 1.15, col: ['#8b9e64', '#667f4c'], y: 5.2 },
  bush: { seed: 71, trunk: .06, r: .015, len: .34, forks: [6, 3], open: 1.05, cards: 7, size: .34, col: ['#8a9f5e', '#647f49'], y: .5 },
};
const grown = {};
export function grow(kind) {
  if (grown[kind]) return grown[kind]; const K = KIND[kind], R = rng(K.seed), ends = [], limbs = [];
  const limb = (a, d, l, r, deep) => { const bend = V(R() - .5, R() * .5, R() - .5).multiplyScalar(l * .3), n = [5, 4, 2][deep] || 2, path = []; for (let i = 0; i <= n; i++) { const t = i / n; path.push([a.clone().addScaledVector(d, l * t).addScaledVector(bend, t * t), lerp(r, r * .62, t)]); } limbs.push(path); const tip = path[n][0], dir = tip.clone().sub(path[n - 1][0]).normalize(), k = K.forks[deep]; if (!k) { ends.push([tip, dir]); ends.push([path[n - 1][0], dir]); return; }
    const x = dir.clone().cross(Math.abs(dir.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), z = dir.clone().cross(x), turn = R() * TAU; for (let i = 0; i < k; i++) { const q = turn + (i + .5 * R()) / k * TAU, o = K.open * (.7 + .5 * R()), e = dir.clone().multiplyScalar(Math.cos(o)).addScaledVector(x, Math.sin(o) * Math.cos(q)).addScaledVector(z, Math.sin(o) * Math.sin(q)); e.y += .16; e.normalize(); limb(i % 2 && deep < 2 ? path[n - 1][0].clone() : tip.clone(), e, l * (deep ? .62 : 1) * (.8 + .4 * R()) * (deep ? 1 : K.len / Math.max(.2, l)), r * .55, deep + 1); } };
  limb(V(0, -.05, 0), V((R() - .5) * .12, 1, (R() - .5) * .12).normalize(), K.trunk, K.r, 0);
  // the crown as a whole, for shade: how much leaf lies between a point and the sun
  const mid = ends.reduce((s, e) => s.add(e[0]), V()).divideScalar(ends.length), rad = V(); for (const [p] of ends) for (const a of ['x', 'y', 'z']) rad[a] = Math.max(rad[a], Math.abs(p[a] - mid[a])); rad.addScalar(K.size * .55); const deepTo = (p, d) => { const q = p.clone().sub(mid).divide(rad), e = d.clone().divide(rad), a = e.lengthSq(), b = q.dot(e), c = q.lengthSq() - 1, h = b * b - a * c; return h <= 0 ? 0 : Math.max(0, (-b + Math.sqrt(h)) / a); };
  const lit = (p, n, thin) => { const far = deepTo(p, SUN) / rad.y, sun = Math.exp(-far * 1.5), up = Math.exp(-deepTo(p, V(0, 1, 0)) / rad.y * 1.2), nl = n.dot(SUN); return [8.4 * sun * (Math.max(0, nl) + thin * Math.max(0, -nl)), 1.7 + 2.3 * up * (.6 + .4 * n.y), sun]; };
  const c0 = new THREE.Color(K.col[0]), c1 = new THREE.Color(K.col[1]), c = new THREE.Color();
  // leaves
  const P = [], U = [], C = [], W = [], I = [], cards = LITE ? Math.ceil(K.cards * .6) : K.cards, big = K.size * (LITE ? 1.24 : 1);
  for (const [p, d] of ends) for (let i = 0; i < cards; i++) { const o = V(R() - .5, R() - .5, R() - .5).normalize(), f = o.clone().addScaledVector(d, .7).add(V(0, .1, 0)).normalize(), s = f.clone().cross(V(R() - .5, 1.1, R() - .5)).normalize(), n = s.clone().cross(f), a = p.clone().addScaledVector(o, big * .22), w = big * (.75 + .5 * R()), out = p.clone().sub(mid).divide(rad).normalize(), b = P.length / 3, cell = R() < .5 ? 0 : .5, flip = R() < .5, hue = R(); if (n.dot(out) < 0) n.negate(); const N = out.clone().multiplyScalar(1.1).add(n).normalize();
    for (const [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const q = a.clone().addScaledVector(s, x * w).addScaledVector(f, y * w - w * .12).addScaledVector(n, -.18 * w * Math.abs(y - .4)); q.y -= y * y * w * .12; P.push(q.x, q.y, q.z); U.push(cell + (flip ? .5 - x : .5 + x) * .5, y); const [sun, sky] = lit(q, N, .45); c.copy(c1).lerp(c0, clamp(hue * .7 + .3 * y)); const gl = 2.1 / Math.PI, g0 = (c.r + c.g + c.b) * .1; C.push((c.r * .7 + g0) * (sun * 1.1 + sky) * gl, (c.g * .7 + g0) * (sun + sky) * gl, (c.b * .7 + g0) * (sun * .8 + sky * 1.15) * gl); W.push((.35 + .65 * y) * clamp(q.y / K.y)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const leaf = { P, U, C, W, I };
  // wood
  const B = { P: [], U: [], C: [], W: [], I: [] }; let v0 = 0; for (const path of limbs) { if (path[0][1] < .02 && kind !== 'bush' || LITE && path[0][1] < .035) continue; const m = path[0][1] > .08 ? 10 : path[0][1] > .04 ? 6 : 4, b = B.P.length / 3; v0 += .37; path.forEach(([p, r], j) => { const t = (path[Math.min(j + 1, path.length - 1)][0]).clone().sub(path[Math.max(0, j - 1)][0]).normalize(), x = t.clone().cross(Math.abs(t.x) > .8 ? V(0, 0, 1) : V(1, 0, 0)).normalize(), z = x.clone().cross(t), root = path === limbs[0] ? 1 + .75 * Math.exp(-j * 1.4) : 1; for (let i = 0; i <= m; i++) { const a = i / m * TAU, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)), q = p.clone().addScaledVector(n, r * root * (1 + (path === limbs[0] ? .1 * Math.sin(a * 5 + j) : 0))); B.P.push(q.x, q.y, q.z); B.U.push(i / m * Math.max(1, Math.round(r * 8)), v0 + p.y * 1.15); const [sun, sky] = lit(q, n, 0), k = .55 + .45 * clamp(q.y / .5); B.C.push(.26 * (sun * .8 + sky * .8) * k / Math.PI, .215 * (sun * .8 + sky * .85) * k / Math.PI, .165 * (sun * .7 + sky) * k / Math.PI); B.W.push(0); } }); for (let j = 0; j < path.length - 1; j++) for (let i = 0; i < m; i++) { const a = b + j * (m + 1) + i; B.I.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); } }
  return grown[kind] = { leaf, wood: B, mid, rad };
}
// a spray of leaves, drawn leaf by leaf; two different ones side by side
function sprays() {
  const N = LITE ? 256 : 512, cv = document.createElement('canvas'); cv.width = N * 2; cv.height = N; const x = cv.getContext('2d'); x.scale(N / 512, N / 512);
  const leaf = (X, Y, a, l, w, k) => { x.save(); x.translate(X, Y); x.rotate(a); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * w * .9, -l * .22, s * w * .72, -l * .72, 0, -l); x.closePath(); const g = 255 * k * (s < 0 ? .84 : 1); x.fillStyle = `rgb(${g},${g},${g * .96})`; x.fill(); } x.strokeStyle = `rgba(255,255,235,${.35 * k})`; x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -l * .92); x.stroke(); x.restore(); };
  for (const c of [0, 1]) { const R = rng(5 + c * 9), ox = c * 512; x.save(); x.beginPath(); x.rect(ox + 3, 3, 506, 506); x.clip(); for (let b = 0; b < 7; b++) { const a = (b / 6 - .5) * 2.1 + (R() - .5) * .2, L = 330 + 130 * R() - 70 * Math.abs(a), sx = ox + 256, sy = 505; let X = sx, Y = sy, h = a; x.strokeStyle = '#6b6152'; x.lineWidth = 5; const n = 9, st = L / n; for (let i = 0; i < n; i++) { const X2 = X + Math.sin(h) * st, Y2 = Y - Math.cos(h) * st; x.beginPath(); x.moveTo(X, Y); x.lineTo(X2, Y2); x.stroke(); X = X2; Y = Y2; h += (R() - .5) * .16 - a * .03; if (i > 1) for (const s of [-1, 1]) leaf(X, Y, h + s * (.75 + .35 * R()), 62 + 26 * R(), 17 + 7 * R(), .62 + .38 * R()); } leaf(X, Y, h, 82, 22, .95); } x.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const wind = { value: 0 };
let made1; export function foliage() { // what leaves and bark are made of; one set for every tree there is
  if (made1) return made1; const tex = sprays(), bark = pattern('bark');
  const geo = g => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(g.U, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(g.C, 3)); q.setAttribute('aSway', new THREE.Float32BufferAttribute(g.W, 1)); q.setIndex(g.I); return q; };
  const leaves = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42 }); leaves.onBeforeCompile = s => { s.uniforms.uWind = wind; s.vertexShader = 'uniform float uWind; attribute float aSway;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec3 root=vec3(instanceMatrix[3]); float gust=.55+.45*sin(uWind*.31+root.x*.21); transformed+=aSway*gust*vec3(.045*sin(uWind*.9+root.x+position.y*.6)+.02*sin(uWind*3.7+position.x*5.+position.y*7.),.016*sin(uWind*3.1+position.z*6.),.03*cos(uWind*.8+root.z)+.018*sin(uWind*4.1+position.z*5.));\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'vec2 fw=fwidth(vMapUv)*vec2(1024.,512.); diffuseColor.a*=1.+.22*max(0.,log2(max(fw.x,fw.y))); \n#include <alphatest_fragment>'); }; // far away the leaves would thin out: keep the crown full
  const wood = new THREE.MeshBasicMaterial({ map: bark.map, vertexColors: true }); wood.color.setScalar(1 / bark.mean);
  return made1 = { geo, leaves, wood };
}
export function plant(where) { // where: [kind, x, z, size, y]
  const G = new THREE.Group(), by = {}, { geo, leaves, wood } = foliage(); for (const w of where) (by[w[0]] ??= []).push(w);
  for (const k in by) { const T = grow(k), L = by[k], M = new THREE.Matrix4(), ql = geo(T.leaf), qw = geo(T.wood); for (const [g, m, big] of [[ql, leaves, 1], [qw, wood, 0]]) { const o = new THREE.InstancedMesh(g, m, L.length); L.forEach(([, x, z, s, y = 0], i) => { M.makeScale(s, s * (1 + .06 * Math.sin(x * 3)), s).setPosition(x, y, z); o.setMatrixAt(i, M); const q = .9 + .16 * Math.abs(Math.sin(x * 1.7 + z)); if (big) o.setColorAt(i, new THREE.Color(q * (1 + .06 * Math.sin(x)), q, q)); }); o.computeBoundingSphere(); o.name = 'tree'; G.add(o); } }
  return G;
}
// what blocks the light: solid little leaves in place of the see-through sprays
export function shades(where, put) { for (const [k, x, z, s, y = 0] of where) { const T = grow(k); for (const [m, g] of [['foliage', T.leaf], ['bark', T.wood]]) { const P = []; if (m === 'bark') { for (let i = 0; i < g.P.length; i += 3) P.push(g.P[i] * s + x, g.P[i + 1] * s + y, g.P[i + 2] * s + z); put(m, P, g.I); continue; } const I = []; for (let q = 0; q < g.P.length; q += 12) { const v = j => [0, 1, 2].map(a => g.P[q + j * 3 + a]), a = v(0), b = v(1), c = v(3); for (const [u0, v0] of [[.2, .3], [.62, .2], [.38, .62], [.7, .66], [.08, .72]]) { const n = P.length / 3, w = .26; for (const [i, j] of [[0, 0], [w, 0], [w * .5, w * 1.1]]) for (const e of [0, 1, 2]) P.push((a[e] + (b[e] - a[e]) * (u0 + i) + (c[e] - a[e]) * (v0 + j)) * s + [x, y, z][e]); I.push(n, n + 1, n + 2); } } put(m, P, I); } } }
