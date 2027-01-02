// Body and clothing geometry. Every garment is computed from the body's
// measurements, so changing the body or the size changes the fit.
import { finish } from '../shared/look.js';
import { kitCuts } from './kit.js';
import * as THREE from 'three';
import { figureMesh, skinOf, crownOf, roundOf, ringOf, snug, footPoints } from './body.js';
import { extras, standFor } from './extras.js';
import { BUILDS } from './builds.js';
import { ITEMS, SIZES, CHART, CHART_K, SIZES_K, SHOE_SIZES, BODIES, FINISH, byId, isSmall, partOf } from './catalog.js';
// headsets get lighter materials
import { LITE } from '../shared/power.js'; export { LITE };
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smax = (a, b, k = .012) => { const h = clamp(.5 + .5 * (a - b) / k); return lerp(b, a, h) + k * h * (1 - h); };
// angle from the front, 0 at front to PI at back
const fromFront = t => { t = Math.abs(t) % TAU; return t > Math.PI ? TAU - t : t; };

// smooth curve through points [x, y] without overshoot
function curve(p) {
  const n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

// surface from f(u, v) -> [x, y, z, texU, texV]; closed joins the u edges
let DETAIL = 1; // lowered for clothes on the rails
export const setDetail = d => { DETAIL = d; };
export function grid(f, nu, nv, closed) {
  if (DETAIL < 1) { nu = Math.max(2, Math.round(nu * DETAIL)); nv = Math.max(1, Math.round(nv * DETAIL)); }
  const pos = [], uv = [], ix = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = f(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(p[3] ?? i / nu, p[4] ?? p[1] * 3);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix); g.computeVertexNormals();
  if (closed) {
    const n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) {
      const p = j * w, q = p + nu;
      a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize();
      n.setXYZ(p, a.x, a.y, a.z); n.setXYZ(q, a.x, a.y, a.z);
    }
  }
  return g;
}

/* ---------- fabrics ---------- */
const FABRICS = {
  plain: { r: .85, b: .0012 }, twill: { r: .8, b: .0015 }, satin: { r: .34, b: 0, m: .12 }, rib: { r: .92, b: .006 }, gloss: { r: .12, b: 0, m: .08 }, velvet: { r: .95, b: 0 },
  denim: { r: .9, b: .002 }, leather: { r: .38, b: .001 }, felt: { r: .97, b: .001 }, stripe: { r: .85, b: 0 },
  check: { r: .95, b: 0 }, wax: { r: .7, b: 0 }, floral: { r: .8, b: 0 },
};
export function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function paint(kind, c) {
  const S = kind === 'plain' || /satin|gloss|velvet/.test(kind) ? 64 : 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), R = rng(77); g.fillStyle = c[0]; g.fillRect(0, 0, S, S);
  const grain = (n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${a * R()})`; g.fillRect(R() * S, R() * S, 2, 2); } };
  if (kind === 'stripe') { g.fillStyle = c[1]; for (let y = 0; y < S; y += S / 8) g.fillRect(0, y + 8, S, S / 26); }
  else if (kind === 'rib') { for (let x = 0; x < S; x += 16) { const q = g.createLinearGradient(x, 0, x + 16, 0); q.addColorStop(0, 'rgba(0,0,0,.36)'); q.addColorStop(.5, 'rgba(255,255,255,.1)'); q.addColorStop(1, 'rgba(0,0,0,.36)'); g.fillStyle = q; g.fillRect(x, 0, 16, S); } }
  else if (kind === 'denim' || kind === 'twill') {
    g.lineWidth = 2; for (let i = -S; i < S; i += 8) { g.strokeStyle = kind === 'denim' ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.08)'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); }
    grain(kind === 'denim' ? 9000 : 2500, .13);
  } else if (kind === 'check') {
    g.globalAlpha = .5; g.fillStyle = c[1]; for (const k of [0, S / 2]) { g.fillRect(k + 20, 0, 70, S); g.fillRect(0, k + 20, S, 70); }
    g.globalAlpha = .75; g.fillStyle = '#efe3cc'; for (const k of [0, S / 2]) { g.fillRect(k + 160, 0, 7, S); g.fillRect(0, k + 160, S, 7); }
    g.globalAlpha = 1; grain(9000, .16);
  } else if (kind === 'wax') {
    // overlapping medallions on a half-drop repeat
    const disc = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const H = S / 2;
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S], [H, H]]) {
      disc(x, y, 150, c[1]); disc(x, y, 128, c[0]);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.fillStyle = c[i % 2 + 1]; g.beginPath(); g.moveTo(x + Math.cos(a - .15) * 60, y + Math.sin(a - .15) * 60); g.lineTo(x + Math.cos(a) * 122, y + Math.sin(a) * 122); g.lineTo(x + Math.cos(a + .15) * 60, y + Math.sin(a + .15) * 60); g.fill(); }
      disc(x, y, 58, c[1]); disc(x, y, 42, '#fff4dc'); disc(x, y, 26, c[2]);
    }
    for (const [x, y] of [[H, 0], [H, S], [0, H], [S, H]]) { disc(x, y, 46, c[2]); disc(x, y, 30, c[0]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; disc(x + Math.cos(a) * 66, y + Math.sin(a) * 66, 9, c[1]); } }
  } else if (kind === 'floral') {
    for (let i = 0; i < 26; i++) {
      const x = R() * S, y = R() * S, r = 13 + R() * 15, col = c[R() < .65 ? 1 : 2], a0 = R() * 6;
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
        g.fillStyle = col; for (let k = 0; k < 5; k++) { const a = a0 + k / 5 * TAU; g.beginPath(); g.ellipse(x + dx + Math.cos(a) * r * .8, y + dy + Math.sin(a) * r * .8, r * .72, r * .5, a, 0, TAU); g.fill(); }
        g.fillStyle = c[0]; g.beginPath(); g.arc(x + dx, y + dy, r * .3, 0, TAU); g.fill();
      }
    }
  } else if (kind === 'leather' || kind === 'felt') grain(7000, .07);
  return cv;
}
// Thread-level relief, one small repeating tile per kind of cloth.
const reliefs = {};
function relief(kind) {
  if (reliefs[kind]) return reliefs[kind];
  const S = 128, h = new Float32Array(S * S), R = rng(31), noise = Float32Array.from({ length: S * S }, () => R()), pts = Array.from({ length: 70 }, () => [R() * S, R() * S]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0; const n = noise[y * S + x];
    if (kind === 'denim' || kind === 'twill' || kind === 'check') { const a = ((x + y) % 16) / 16; v = Math.sin(a * Math.PI) * .8 + .25 * Math.abs(Math.sin(x * Math.PI / 8)) + n * .3; }
    else if (kind === 'rib') { const c = x % 32, col = Math.sin(c / 32 * Math.PI), d = ((y + Math.abs(c - 16) * .9) % 16) / 16; v = col * 1.5 + Math.sin(d * Math.PI) * .7 + n * .2; }
    else if (kind === 'leather') { let a = 99, b = 99; for (const p of pts) { const dx = Math.min(Math.abs(p[0] - x), S - Math.abs(p[0] - x)), dy = Math.min(Math.abs(p[1] - y), S - Math.abs(p[1] - y)), d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } v = Math.min(1, (b - a) / 3.5) + n * .08; }
    else if (kind === 'felt') v = n * 1.1; else if (kind === 'satin') v = .3 * Math.sin(y * Math.PI / 4) + n * .12;
    else { const cx = Math.floor(x / 8), cy = Math.floor(y / 8), over = (cx + cy) % 2, a = Math.sin((x % 8) / 8 * Math.PI), b = Math.sin((y % 8) / 8 * Math.PI); v = over ? b * (.55 + .45 * a) : a * (.55 + .45 * b); v += n * .25; }
    h[y * S + x] = v;
  }
  const px = new Uint8Array(S * S * 4), H = (x, y) => h[((y + S) % S) * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * .9, dy = (H(x, y - 1) - H(x, y + 1)) * .9, l = Math.hypot(dx, dy, 1), k = (y * S + x) * 4; px[k] = 127.5 + dx / l * 127; px[k + 1] = 127.5 + dy / l * 127; px[k + 2] = 127.5 + 127 / l; px[k + 3] = 255; }
  const t = new THREE.DataTexture(px, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  const rep = { rib: 9, leather: 9, denim: 26, felt: 14, satin: 40, check: 20, kit: 70 }[kind] || 30; t.repeat.set(rep, rep); return reliefs[kind] = t;
}
// the inside of a garment sits in its own shadow
export const insideDark = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(!gl_FrontFacing) diffuseColor.rgb*=.3;'); }; m.customProgramCacheKey = () => 'inside'; return m; };
const LOOK = { // roughness, relief strength, soft fuzz (sheen)
  plain: [.88, .5, .25], twill: [.82, .55, .35], satin: [.36, .22, 0], rib: [.95, 1, .7], denim: [.9, .8, .15], leather: [.42, .5, 0], felt: [1, .6, .8], stripe: [.9, .45, .3], check: [.96, .8, .7], wax: [.72, .35, 0], floral: [.8, .4, .2], gloss: [.13, .08, 0], velvet: [.92, .3, 1],
};
const matCache = {};
const METALS = { '#gold': '#d8ac57', '#silver': '#cfd1d4', '#rose': '#d39a83' };
export function fabric(item, ci, tint) {
  const c = item.cols[ci].slice(1).map(k => METALS[k] || k), key = item.f + c + (tint || '');
  if (matCache[key]) return matCache[key];
  const F = LOOK[item.f], o = { roughness: F[0], normalMap: relief(item.f), normalScale: new THREE.Vector2(F[1], F[1]), side: THREE.DoubleSide };
  if (typeof document === 'undefined' || !['stripe', 'check', 'wax', 'floral'].includes(item.f)) o.color = new THREE.Color(c[0]);
  else { const t = new THREE.CanvasTexture(paint(item.f, c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; o.map = t; }
  let m; if (LITE || !F[2] && item.f !== 'satin') m = new THREE.MeshStandardMaterial(o);
  else m = new THREE.MeshPhysicalMaterial({ ...o, sheen: F[2], sheenRoughness: .55, sheenColor: new THREE.Color(c[0]).lerp(new THREE.Color('#fff'), .35), ...(item.f === 'satin' ? { anisotropy: .5, specularIntensity: .8 } : {}) });
  if (tint) m.color.multiplyScalar(tint); return matCache[key] = insideDark(m);
}
const flatCache = {};
export function flat(col, rough = .6, metal = 0) {
  return flatCache[col + rough + metal] ??= new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: rough, metalness: metal, side: THREE.DoubleSide });
}
export const brass = () => flat('#c79a4b', .28, .95);

/* ---------- body ---------- */
// spread: how far the hands move out to clear a full skirt
// A garment on a hanger: the same pattern, but flat, with the sleeves falling straight.
export function hangerBody(m) {
  const B = makeBody(m), rz = B.rz, X = B.sw - .026; B.hung = true;
  B.rz = y => Math.max(.016, rz(y) * .3); B.cz = () => 0; B.bulge = () => 0;
  B.ax = y => X + .012 * smooth(B.Y(.8), B.Y(.6), y) - .03 * smooth(B.Y(.79), B.Y(.82), y); B.az = y => .012 * smooth(B.Y(.75), B.Y(.5), y);
  const ar = B.ar; B.flat = .32; B.ar = y => ar(y) * .95; const lr = B.lr; B.lr = y => lr(y); B.lz = () => 0;
  return B;
}
export function makeBody(m, spread = 0) { // the outline is measured from the mannequin itself, never the other way round
  const H = m.height / 100, Y = f => f * H, D = BUILDS[m.build], col = (T, i) => curve(T.map(r => [r[0] * H, r[i] * H]));
  const sw = D.sw * H, rx = col(D.trunk, 1), rz = col(D.trunk, 2), cz = col(D.trunk, 3), amp = D.bust * H, by = D.bustY * H, bw = .032 * H;
  const bulge = (y, t) => { const a = fromFront(t), q = (y - by) / bw; return amp * Math.exp(-q * q) * Math.exp(-(((a - .5) / .42) ** 2)); };
  const hipY = Y(.515), man = !m.bust, waistY = Y(man ? .592 : .625), chestY = Y(.735);
  const ax0 = col(D.arm, 1), az = col(D.arm, 2), ar = col(D.arm, 3), lx = col(D.leg, 1), lz = col(D.leg, 2), lr = col(D.leg, 3), big = clamp(ar(Y(.6)) / .034, .9, 1.25);
  const away = y => Math.max(0, spread - .03) * smooth(.77, .47, y / H), ax = y => ax0(y) + away(y);
  return { m, H, Y, nY: f => (f + (man ? .012 : 0)) * H, sw, rx, rz, cz, bulge, hipY, waistY, chestY, ax, az, ar, lx, lz, lr, away, man, capY: Y(.77), capH: Y(D.top + .004 - .77), big };
}

export const add = (G, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; G.add(m); return m; };

function footShape(h, toe) { // h: heel height, foot runs along z
  const w = curve([[0, .012], [.06, .026], [.2, .031], [.45, .034], [.72, .044], [.9, .034], [1, .006]]);
  const t = curve([[0, .05], [.08, .08], [.3, .085], [.5, .062], [.72, .04], [.92, .026], [1, .014]]);
  if (toe) { const w0 = w; return { w: s => w0(s) * lerp(1, .8, smooth(.6, .95, s)) * lerp(.94, 1, smooth(.1, .4, s)) + .003 * smooth(.95, 1, s), t, z: s => -.062 + s * .235 + .026 * smooth(.8, 1, s), b: s => -h * smooth(.1, .68, s) }; }
  return { w, t, z: s => -.062 + s * .235, b: s => -h * smooth(.12, .7, s) };
}
function foot(G, B, side, h, e, mat, o = {}) {
  const F = footShape(h, o.toe), x0 = side * B.lx(0), turn = side * .16;
  add(G, grid((u, v) => {
    const s = lerp(o.s0 ?? 0, o.s1 ?? 1, v), a = -u * TAU, end = o.s0 === undefined ? Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 16)) : 1;
    const zz = F.z(s) + (s - .4) * e * 2.2, w = (F.w(s) + e) * end, top = (F.t(s) + e) * lerp(.35, 1, end);
    if (o.cut && o.s0 === undefined) { // a shoe: up from the sole to its edge on one side, down inside over the insole, and up to the edge on the other
      const c = Math.min(o.cut(s), top), ac = Math.asin(clamp(c / top)), low = y => y < 0 ? y * (o.toe ? .003 : .008) : y * top; let x, y; if (u < .66) { const b = ac - u / .66 * (Math.PI + 2 * ac); x = w * Math.cos(b); y = low(Math.sin(b)); } else { const t = (u - .66) / .34, X = Math.cos(ac); x = w * X * lerp(-1, 1, t) * .97; y = c - (c - .006) * Math.sin(t * Math.PI) ** .3 * Math.min(1, X * 2.5) * end; }
      x += zz * turn; return [x0 + x, y + F.b(s), zz + B.lz(0), u * 2, s * 1.5]; }
    let x = w * Math.cos(a), y = Math.sin(a); y = y < 0 ? y * (o.toe ? .003 : .008) : y * top;
    if (o.cut) y = Math.min(y, o.cut(s));
    if (o.slab) y = clamp(Math.sin(a) * 9, -1, 1) * o.slab / 2 - o.slab / 2 + .004 + (o.up || 0);
    x += zz * turn; return [x0 + x, y + F.b(s), zz + B.lz(0), u * 2, s * 1.5];
  }, o.cut && o.s0 === undefined ? 40 : 26, 40, true), mat);
}

// point on an arm (or a sleeve around it, e = ease)
function limb(B, s, y, a, e, su = 1) {
  let r = B.ar(Math.min(y, B.capY)) * lerp(1, .93, smooth(B.Y(.7), B.capY, y)) + e * lerp(1, .45, smooth(B.Y(.68), B.capY, y)); const cap = B.capY; // the sleeve head lies close on the shoulder
  if (y > cap) r *= Math.sqrt(Math.max(0, 1 - ((y - cap) / (B.capH + e * .4)) ** 2));
  return [s * B.ax(y) + r * Math.sin(a), y, B.az(y) + r * 1.08 * (B.flat || 1) * Math.cos(a), a / TAU * su, y * 3];
}

/* ---------- garment pieces ---------- */
// Radius of a garment body at height y.
// ease: gap to the skin, loose: 0 follows the waist, 1 hangs straight, fy + flare: skirt starts at fy
function shellR(B, y, o) {
  const yy = Math.max(y, B.hipY), chest = B.chestY; let x = B.rx(yy), z = B.rz(yy), c = B.cz(yy), E = o.ease;
  if (o.tucked) { const q = smooth(B.waistY + .01, B.waistY + .13, y); E = lerp(.004, E, q); o = { ...o, loose: (o.loose || 0) * q }; }
  if (o.loose && yy < chest) { const k = (yy - B.hipY) / (chest - B.hipY); x = lerp(x, Math.max(x, lerp(B.rx(B.hipY), B.rx(chest), k)), o.loose); z = lerp(z, Math.max(z, lerp(B.rz(B.hipY), B.rz(chest), k)), o.loose); }
  if (o.fy && y < o.fy) {
    const k = o.flare * (o.fy - y), fy = Math.max(o.fy, B.hipY), q = Math.min(.03, k * .6 + 1e-6);
    x = smax(x, B.rx(fy) + k, q); z = smax(z, B.rz(fy) + k, q);
  }
  const nk = smooth(B.Y(.8), B.Y(.845), y), e = E * lerp(1, .45, nk);
  return [x + e, z + e, c];
}
function shellAt(B, y, t, o, off = 0) {
  if (o.at && y < B.waistY - .008) return o.at(y, t, off);
  let [x, z, c] = shellR(B, y, o);
  if (o.fold && y < (o.foldY ?? B.waistY)) {
    const d = (o.foldY ?? B.waistY) - y, f = o.fold * Math.min(1, d / .5) * (o.knife ? Math.abs(((t * o.n / TAU) % 1 + 1) % 1 - .5) * 2 - .5 : .6 * Math.sin(o.n * t + 1.1 * Math.sin(2 * t + y * 2)) + .4 * Math.sin((o.n + 5) * t + 2));
    x += f; z += f;
  }
  const w = crease(y, t) * (o.crease ?? .0012) * (B.hung ? .5 : 1) * smooth(B.Y(.82), B.Y(.74), y); x += off + w; z += off + w;
  const p = [x * Math.sin(t), y, c + z * Math.cos(t) + B.bulge(y, t) * (o.loose ? 1 - .25 * o.loose : 1), t / TAU * (o.su || 3), y * 3];
  if (o.D) { const [u, v] = o.uvOf(y, t), d = o.D(u, v); p[0] += d[0]; p[1] += d[1]; p[2] += d[2]; }
  if (!B.hung && p[1] > B.Y(.47)) { // never let skin through
    const bz = B.cz(p[1]) + B.bulge(p[1], t), m = .0035 + (o.under || 0) + off, rx = B.rx(p[1]) + m, rz = B.rz(p[1]) + m, q = (p[0] / rx) ** 2 + ((p[2] - bz) / rz) ** 2;
    if (q < 1) { const k = 1 / Math.sqrt(q + 1e-6); p[0] *= k; p[2] = bz + (p[2] - bz) * k; }
  }
  return p;
}
const val = (f, t) => typeof f === 'function' ? f(t) : f;
// soft creases, periodic around the body
const crease = (y, t) => { const q = 2.2 * Math.sin(2 * t + y * 13) + 1.6 * Math.sin(3 * t - y * 23 + 1), a = Math.sin(4 * t + y * 9 + q), b = Math.sin(7 * t - y * 15 + 1.7 * q); return (1 - Math.abs(a)) * .9 + (1 - Math.abs(b)) * .5 - .6; };

/* Cloth: the pattern is laid out as a net of threads, then falls under gravity
   against the body until it rests. Returns how far each point moved. */
const fresh = []; let simKey = '', simN = 0; const sims = new Map(); // the same cloth on the same body only has to settle once
function settle(...a) { const k = simKey && simKey + simN++; if (k && sims.has(k)) return sims.get(k); const D = settleNow(...a); if (k) { sims.set(k, D); fresh.push(k); clearTimeout(settle.t); if (typeof indexedDB !== 'undefined') settle.t = setTimeout(remember, 2500); } return D; }

// folds worked out here are kept on this device, so the same clothes never have to settle a second time, not even on another day
const WORKS = 'folds-2', shelf = () => new Promise((ok, no) => { const q = indexedDB.open('tamarind', 1); q.onupgradeneeded = () => q.result.createObjectStore('folds'); q.onsuccess = () => ok(q.result); q.onerror = no; q.onblocked = no; });
async function remember() { try { const L = fresh.splice(0).map(k => [k, sims.get(k)]).filter(([, D]) => D && D.raw), db = await shelf(), t = db.transaction('folds', 'readwrite').objectStore('folds'); for (const [k, D] of L) t.put({ P: D.raw.P, nu: D.raw.nu, nv: D.raw.nv, c: D.raw.closed }, WORKS + k); t.transaction.oncomplete = () => db.close(); } catch {} }
export async function recall() { try { const db = await shelf(), t = db.transaction('folds').objectStore('folds'), get = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = no; }), [K, L] = await Promise.all([get(t.getAllKeys()), get(t.getAll())]); K.forEach((k, i) => { const l = L[i]; if (k.startsWith(WORKS)) sims.set(k.slice(WORKS.length), threads(l.P, l.nu, l.nv, l.c)); }); db.close(); return K.length; } catch { return 0; } }
function settleNow(f, nu, nv, closed, { pin, solve, steps = 70, slackU = 1.01, slackV = 1.006, g = 9.8, seed = 1 }) {
  const w = nu + 1, n = w * (nv + 1), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), O = new Float32Array(n * 3), fix = new Float32Array(n), R = rng(seed * 7919 + 3);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * w + i, p = f(i / nu, j / nv); O[k * 3] = p[0]; O[k * 3 + 1] = p[1]; O[k * 3 + 2] = p[2]; fix[k] = pin(p, i / nu, j / nv); }
  const cu = closed ? nu : nu + 1; P.set(O);
  const phase = Array.from({ length: 4 }, () => R() * 6.28);
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { const k = j * w + i, a = i / nu * TAU, q = (1 - fix[k]) * .004 * (Math.sin(7 * a + phase[0]) + Math.sin(11 * a + phase[1] + j * .3) + .6 * Math.sin(16 * a + phase[2])); P[k * 3] += q * Math.sin(a); P[k * 3 + 2] += q * Math.cos(a) * .8; }
  Q.set(P);
  const C = [], at = (i, j) => j * w + (closed ? i % nu : i);
  const link = (a, b, s, k) => { const d = Math.hypot(O[a * 3] - O[b * 3], O[a * 3 + 1] - O[b * 3 + 1], O[a * 3 + 2] - O[b * 3 + 2]); if (d > 1e-5) C.push(a, b, d * s, k); };
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) {
    const h = closed || i < nu; if (h) link(at(i, j), at(i + 1, j), slackU, 1); if (j < nv) link(at(i, j), at(i, j + 1), slackV, 1);
    if (h && j < nv) { link(at(i, j), at(i + 1, j + 1), 1.004, .35); link(at(i + 1, j), at(i, j + 1), 1.004, .35); }
    if (closed || i < nu - 1) link(at(i, j), at(i + 2, j), slackU, .12); if (j < nv - 1) link(at(i, j), at(i, j + 2), slackV, .12);
  }
  const c = new Float32Array(C), fall = g / 3600 * .55;
  for (let s = 0; s < steps; s++) {
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { const k = j * w + i, q = 1 - fix[k]; if (!q) continue; for (let a = 0; a < 3; a++) { const m = k * 3 + a, v = (P[m] - Q[m]) * .93; Q[m] = P[m]; P[m] += v * q; } P[k * 3 + 1] -= fall * q; }
    for (let it = 0; it < 7; it++) {
      for (let e = 0; e < c.length; e += 4) {
        const a = c[e] * 3, b = c[e + 1] * 3, wa = 1 - fix[c[e]], wb = 1 - fix[c[e + 1]], W = wa + wb; if (!W) continue;
        const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, d = (l - c[e + 2]) / l * c[e + 3] / W;
        P[a] += x * d * wa; P[a + 1] += y * d * wa; P[a + 2] += z * d * wa; P[b] -= x * d * wb; P[b + 1] -= y * d * wb; P[b + 2] -= z * d * wb;
      }
      if (it === 3 || it === 6) for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { const k = j * w + i; if (fix[k] < 1) solve(P, k * 3, O); }
    }
  }
  if (closed) for (let j = 0; j <= nv; j++) for (let a = 0; a < 3; a++) P[(j * w + nu) * 3 + a] = P[j * w * 3 + a];
  for (let i = 0; i < P.length; i++) P[i] -= O[i];
  const D = threads(P, nu, nv, closed); D.raw = { P, nu, nv, closed }; return D;
}
// smooth lookup between the threads
function threads(P, nu, nv, closed) {
  const w = nu + 1;
  const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const row = new Float32Array(4);
  return (u, v) => {
    const x = clamp(u) * nu, y = clamp(v) * nv, i = Math.min(nu - 1, x | 0), j = Math.min(nv - 1, y | 0), fx = x - i, fy = y - j, out = [0, 0, 0];
    const wrap = q => closed ? (q + nu) % nu : clamp(q, 0, nu);
    for (let a = 0; a < 3; a++) { for (let q = -1; q < 3; q++) { const r = clamp(j + q, 0, nv) * w; row[q + 1] = cr(P[(r + wrap(i - 1)) * 3 + a], P[(r + wrap(i)) * 3 + a], P[(r + wrap(i + 1)) * 3 + a], P[(r + wrap(i + 2)) * 3 + a], fx); } out[a] = cr(row[0], row[1], row[2], row[3], fy); }
    return out;
  };
}
// folds already worked out (tools/folds.mjs) travel as a small file, so nothing has to settle while you wait
export const savedFolds = () => { const L = [...sims].map(([k, D]) => ({ k, nu: D.raw.nu, nv: D.raw.nv, c: D.raw.closed ? 1 : 0, m: Math.max(...D.raw.P.map(Math.abs)) || 1, P: D.raw.P })), head = new TextEncoder().encode(JSON.stringify(L.map(({ P, ...h }) => h))), n = L.reduce((s, l) => s + l.P.length, 0), pad = (4 - head.length % 4) % 4, out = new Uint8Array(4 + head.length + pad + n * 2); new DataView(out.buffer).setUint32(0, head.length + pad, true); out.fill(32, 4, 4 + head.length + pad); out.set(head, 4); const v = new Int16Array(out.buffer, 4 + head.length + pad); let o = 0; for (const l of L) for (const x of l.P) v[o++] = Math.round(x / l.m * 1200); return out; };
export function loadFolds(buf) { const h = new DataView(buf).getUint32(0, true), L = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, h))), v = new Int16Array(buf, 4 + h); let o = 0; for (const l of L) { const n = (l.nu + 1) * (l.nv + 1) * 3, P = new Float32Array(n); for (let i = 0; i < n; i++) P[i] = v[o++] / 1200 * l.m; sims.set(l.k, threads(P, l.nu, l.nv, !!l.c)); } }
// keeps cloth outside an upright oval
function outside(P, k, cx, cz, rx, rz) { const x = P[k] - cx, z = P[k + 2] - cz, q = (x / rx) ** 2 + (z / rz) ** 2; if (q < 1) { const m = 1 / Math.sqrt(q + 1e-6); P[k] = cx + x * m; P[k + 2] = cz + z * m; } }
const split = (P, k, O) => { if (O[k + 2] >= 0) P[k + 2] = Math.max(P[k + 2], .0025); else P[k + 2] = Math.min(P[k + 2], -.0025); };
function bodySolve(B, gap, under) {
  if (B.hung) return split;
  return (P, k) => {
    const y = P[k + 1];
    if (y > B.Y(.46)) outside(P, k, 0, B.cz(y), B.rx(y) + gap, B.rz(y) + gap + (P[k + 2] > 0 ? B.bulge(y, .5) * .6 : 0));
    else for (const s of [-1, 1]) { const r = B.lr(y) + gap + under; outside(P, k, s * B.lx(y), B.lz(y), r, r * 1.05); }
  };
}
const curveV = v => 1 - (1 - v) ** 1.35, uncurveV = q => 1 - (1 - clamp(q)) ** (1 / 1.35);
function shell(G, B, o, mat) {
  const skirt = o.fy && val(o.y0, 0) < B.hipY, waistOnly = val(o.y1, 0) < B.waistY + .05, tucked = o.tucked;
  const f = (u, v) => {
    const vv = curveV(v);
    if (!o.gap) { const t = u * TAU - Math.PI, y0 = val(o.y0, t); return shellAt(B, lerp(y0, val(o.y1, t), vv), t, o); }
    const y = lerp(val(o.y0, 0), val(o.y1, 0), vv), g = o.gap(y); return shellAt(B, y, lerp(g, TAU - g, u), o);
  };
  if (!o.knife) {
    const waist = o.belt !== false && (o.fy && o.fy <= B.waistY && !waistOnly);
    const D = settle(f, o.gap ? 44 : 40, skirt && !waistOnly ? 34 : 26, !o.gap, {
      pin: (p, u, v) => { const y = p[1]; if (waistOnly) return y > B.waistY - .02 ? 1 : 0; if (tucked && y < B.waistY - .005) return 1; const top = smooth(B.Y(.775), B.Y(.805), y); const strapless = v > .985 ? 1 : 0; return Math.max(top > .5 ? 1 : top, strapless, waist && Math.abs(y - B.waistY) < .022 ? 1 : 0); },
      solve: bodySolve(B, (o.ease || .01) * .55 + .002, o.under || 0), seed: (o.ease * 1e4 | 0) + (o.y0.length || 1), slackV: o.slackV ?? (B.hung ? 1.004 : o.gap ? 1.001 : tucked ? 1.012 : 1.01), slackU: o.slackU ?? (B.hung ? 1 : 1.006),
    });
    o.uvOf = (y, t) => {
      if (!o.gap) { const a = ((t + Math.PI) % TAU + TAU) % TAU, tt = a - Math.PI, y0 = val(o.y0, tt), y1 = val(o.y1, tt); return [a / TAU, uncurveV((y - y0) / (y1 - y0))]; }
      const g = o.gap(y), a = ((t % TAU) + TAU) % TAU, y0 = val(o.y0, 0); return [clamp((a - g) / (TAU - 2 * g)), uncurveV((y - y0) / (val(o.y1, 0) - y0))];
    };
    o.D = D;
  }
  add(G, grid(f, o.nu || 84, o.nv || 64, !o.gap), mat);
  (G.cover ??= []).push((x, y, z, m) => {
    const yy = Math.max(y, B.hipY), t = Math.atan2(x / B.rx(yy), (z - B.cz(yy)) / B.rz(yy)); if (y < val(o.y0, t) + m * .35 || y > val(o.y1, t) - m * .6) return false;
    if (Math.abs(x) > B.rx(yy) + (o.fy ? .3 * Math.max(0, o.fy - y) * (o.flare || 0) : 0) + .035) return false;
    return !o.gap || fromFront(t) > o.gap(y) + .06 + m * 12;
  });
}
// strip lying on a garment: t0/t1 and y0/y1 may be functions
function patch(G, B, o, t0, t1, y0, y1, off, mat, nu = 10, nv = 14) {
  add(G, grid((u, v) => { const y = lerp(y0, y1, v); return shellAt(B, y, lerp(val(t0, y), val(t1, y), u), o, off); }, nu, nv), mat);
}
function band(G, B, o, y0, y1, off, mat) { add(G, grid((u, v) => shellAt(B, lerp(y0, y1, v), u * TAU - Math.PI, { ...o, fold: 0 }, off), 64, 4, true), mat); }
function sleeves(G, B, e, len, mat, o = {}) { // len: height the cuff ends at
  B.sleeve = {}; (G.cover ??= []).push(Object.assign((x, y, z, m) => { x = Math.abs(x); return y > len + Math.min(m, .006) && (y > B.Y(.765) ? x > (z > -.03 ? B.sw - .04 : Math.min(.1, B.sw - .06)) && y < B.Y(.87) : x > Math.min(B.ax(y) - B.ar(Math.min(y, B.capY)) - .03, B.sw - .05)); }, { sleeve: 1 }));
  for (const s of [-1, 1]) {
    const yOf = v => lerp(len, B.capY + B.capH + e * .4, 1 - (1 - v) ** 1.3), top = B.capY + B.capH + e * .4;
    const f = (u, v) => { const y = yOf(v), d = smooth(B.Y(.74), len, y), a = u * TAU; return limb(B, s, y, a, e + d * (o.flare || 0) + (o.fold || .0025) * Math.sin(3 * a + y * 34) * Math.sin(Math.PI * v) + crease(y * 1.4, a + s) * .0016 * Math.sin(Math.PI * v), 1); };
    const D = settle(f, 16, 26, true, { pin: p => p[1] > B.capY - .012 ? 1 : 0, slackV: B.hung ? 1.003 : 1.012, slackU: 1.004, steps: 60, seed: s + 4,
      solve: B.hung ? (P, k, O) => split(P, k, O) : (P, k) => { const y = P[k + 1], r = B.ar(Math.min(y, B.capY)) + e * (o.flare ? .3 + .6 * smooth(B.Y(.74), len, y) : .3) + .002; if (y > len - .08) outside(P, k, s * B.ax(y), B.az(y), r, r * 1.08); } });
    B.sleeve[s] = (y, u) => D(u, 1 - (1 - clamp((y - len) / (top - len))) ** (1 / 1.3));
    add(G, grid((u, v) => { const p = f(u, v), d = D(u, v); return [p[0] + d[0], p[1] + d[1], p[2] + d[2], p[3], p[4]]; }, 26, 48, true), mat).userData.arm = 1;
  }
}
// Each leg runs up into its own half of the hips, meeting at a centre seam, as real trousers are cut.
function half(B, s, y, u, e, x = 0, crease_ = 0) {
  const a = ((s * u) % 1 + 1) % 1 * TAU, r = B.lr(Math.min(y, B.Y(.47))) + e + x, fz = B.hung ? .32 : 1, thigh = smooth(B.Y(.38), B.Y(.47), y), k = smooth(B.Y(.445), B.Y(.525), y);
  let px = B.lx(Math.min(y, B.Y(.47))) + x * .45 + r * Math.sin(a), pz = B.lz(y) + r * (1 + .2 * thigh) * Math.cos(a) * fz;
  if (crease_) pz *= 1 + crease_ * Math.max(0, Math.abs(Math.cos(a)) - .82) * 3 * (1 - thigh);
  if (k > 0) { const yy = Math.max(y, B.Y(.44)), hx = (B.rx(yy) + e) * Math.max(0, Math.sin(a)), hz = B.cz(yy) + (B.rz(yy) + e) * Math.cos(a) + (y > B.Y(.6) ? 0 : 0); px = lerp(px, hx, k); pz = lerp(pz, hz, k); }
  return [s * Math.max(px, -.0012), y, pz, u * 2, y * 3];
}
function button(G, B, o, y, t, off, mat, r = .006) {
  const p = shellAt(B, y, t, o, off), m = add(G, new THREE.SphereGeometry(r, 10, 6), mat);
  m.position.set(p[0], p[1], p[2]); m.scale.z = .5; m.rotation.y = t;
}
function tube(G, pts, r, mat, n = 40) { return add(G, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 8), mat); }
function straps(G, B, o, yF, yB, t, mat, r = .0035) {
  for (const s of [-1, 1]) {
    const at = (y, a) => shellAt(B, y, s * a, o, .001).slice(0, 3), sx = s * B.sw * .56;
    tube(G, [at(yF, t), at(lerp(yF, B.Y(.81), .55), t * 1.0), [sx, B.Y(.829) + o.ease, B.cz(B.Y(.826)) + .012], at(lerp(yB, B.Y(.81), .5), Math.PI - t * .9), at(yB, Math.PI - t)], r, mat);
  }
}
// folded collar; g: half opening at the front, w: depth, drop: how far the points hang
function collar(G, B, e, g, w, drop, mat, stand = .03) {
  const y0 = B.nY(.838), top = y0 + stand;
  const at = (t, r, y) => [(B.rx(y0) * .92 + r) * Math.sin(t), y, B.cz(y0) + (Math.max(B.rz(y0), .03) + r) * Math.cos(t)];
  add(G, grid((u, v) => at(lerp(g, TAU - g, u), e * lerp(.9, .35, v), lerp(y0 - .008, top, v)), 48, 4), mat);
  add(G, grid((u, v) => {
    const t = lerp(TAU - g, g, u), f = Math.exp(-((Math.min(u, 1 - u) / .13) ** 2)), k = v * v;
    return at(t, e * .35 + .003 + (w + f * drop * .5) * v, top + .003 * Math.sin(v * Math.PI) - (stand * .55 + f * drop) * k - w * .5 * v);
  }, 56, 8), mat);
}
const neck = (B, dip, wide = 0) => t => B.nY(.843) - wide - dip * Math.exp(-((fromFront(t) / .75) ** 2)) - .004 * Math.cos(t);
const vneck = (B, dip, w = .5) => t => B.nY(.843) - dip * Math.max(0, 1 - fromFront(t) / w) ** .8;

/* ---------- close to the skin ---------- */
// a brief: where it ends round the leg, climbing to the hip; and the top half with its two straps
const BRIEF = (x, y, z, top, high) => { const f = smooth(-.022, .008, z), a = Math.abs(x), x0 = lerp(.05, .03, f), y0 = lerp(.458, .466, f), x1 = .108, y1 = lerp(.512, .53, f) + high, l = Math.hypot(x1 - x0, y1 - y0); return Math.min(((y - y0) * (x1 - x0) - (a - x0) * (y1 - y0)) / l, top - y); };
const FRONT = (x, y, z) => { const a = Math.abs(x), f = smooth(-.02, .012, z), neck = z > 0 ? lerp(.748, .782, smooth(.01, .062, a)) - .042 * smooth(.066, .105, a) : lerp(.732, .742, f); return Math.max(neck - y, Math.min(.0042 - Math.abs(a - .066), y - .72, .87 - y)); };
function tight(G, { B, M, D }, far, off, edge, top) { snug(B, far, off, edge).forEach((g, k) => { if (g.attributes.position.count) add(G, g, k ? D : M); }); (G.cover ??= []).push((x, y, z, m) => far(x / B.H, y / B.H, z / B.H) * B.H > Math.max(.012, m)); if (top) G.cover.push((x, y, z, m) => y > B.Y(.56) && y < B.Y(top) - m * .3 && Math.abs(x) < B.rx(y) + .03); }

/* ---------- patterns ---------- */
// c: {B body, M main cloth, D same cloth darker, g size ease in metres, tucked, heel}
const CUTS = {
  tee(G, { B, M, D, g, tucked, layer }) {
    const o = { ease: .011 + g, loose: B.man ? .08 : .6, y0: tucked ? B.waistY - .05 : B.Y(.53), y1: neck(B, .02), tucked }; 
    shell(G, B, o, M); sleeves(G, B, .011 + g, B.Y(.69), M, { flare: layer ? 0 : B.sw > .19 ? .013 : .009 });
    add(G, grid((u, v) => { const t = u * TAU - Math.PI; return shellAt(B, o.y1(t) - .012 + v * .015, t, o, .002); }, 64, 3, true), D);
  },
  longtee(G, { B, M, g, tucked }) {
    const o = { ease: .011 + g, loose: B.man ? .08 : .55, y0: tucked ? B.waistY - .05 : B.Y(.53), y1: neck(B, .012, B.man ? 0 : .014), tucked };
    shell(G, B, o, M); sleeves(G, B, .011 + g, B.Y(.515), M);
  },
  shirt(G, { B, M, D, g, tucked, layer }) {
    const slim = layer ? .008 : .017 + g, o = { ease: layer ? .012 : .02 + g, loose: layer ? .3 : .85, y0: tucked ? B.waistY - .05 : t => B.Y(.5) + .03 * Math.sin(t) ** 2, y1: neck(B, .022), tucked };
    shell(G, B, o, M); sleeves(G, B, slim, B.Y(.5), M, { fold: layer ? .001 : .005 });
    const lo = tucked ? B.waistY : B.Y(.505); patch(G, B, o, -.1, .1, lo, B.Y(.825), .0025, M, 4, 40);
    for (let i = 0; i < 6; i++) button(G, B, o, lerp(B.Y(.81), lo + .03, i / 5.6), 0, .004, flat('#f7f4ec', .3), .005);
    patch(G, B, o, .34, .78, B.Y(.705), B.Y(.76), .0035, M);
    collar(G, B, .02, .05, .03, .038, M); cuffs(G, B, slim + .003, B.Y(.5), M);
  },
  cami(G, { B, M, g, tucked }) {
    const o = { ease: .009 + g, loose: tucked ? 0 : .4, tucked, y0: tucked ? B.waistY - .05 : B.Y(.545), y1: t => { const a = fromFront(t); return B.Y(.772) - .03 * Math.exp(-((a / .22) ** 2)) - .022 * smooth(.6, 1.5, a) - .03 * smooth(1.6, 2.7, a); } };
    shell(G, B, o, M); straps(G, B, o, B.Y(.768), B.Y(.742), .5, M);
  },
  rollneck(G, { B, M, g, tucked }) {
    const o = { ease: .009 + g * .8, loose: .1, y0: tucked ? B.waistY - .05 : B.Y(.535), y1: B.nY(.846), su: 3, tucked };
    shell(G, B, o, M); sleeves(G, B, .009 + g * .7, B.Y(.497), M);
    add(G, grid((u, v) => { const t = u * TAU - Math.PI, y = lerp(B.nY(.838), B.Y(B.man ? .876 : .884), v), e = .009 + .006 * Math.sin(v * Math.PI) ** .5 + .004 * (v < .1 ? 1 : 0); return [(B.rx(y) + e) * Math.sin(t), y, B.cz(y) + (B.rz(y) + e) * Math.cos(t), u * 2, y * 3]; }, 48, 14, true), M);
  },
  blazer(G, c) { coat(G, c, { y0: .485, btn: .632, ease: .03, loose: .45, cut: .3, lapel: .3, pockets: .565, buttons: [.632] }); },
  longcoat(G, c) { coat(G, c, { y0: .275, btn: .64, ease: .038, loose: .7, cut: 0, open: .3, lapel: .36, pockets: .54, flare: .05 }); },
  trench(G, c) {
    const { B, M, D } = c, o = coat(G, c, { y0: .29, btn: .68, ease: .03, loose: 0, cut: .05, lapel: .4, flare: .2, fold: .012, stormCollar: true, pockets: .53 });
    band(G, B, o, B.waistY - .022, B.waistY + .022, .004, D);
    patch(G, B, o, -.13, .13, B.waistY - .03, B.waistY + .03, .012, flat('#3a2a1e', .4)); patch(G, B, o, -.08, .08, B.waistY - .018, B.waistY + .018, .014, D);
    patch(G, B, o, .16, .34, B.waistY - .24, B.waistY, .013, D);
    for (const s of [-1, 1]) for (const y of [.685, .655, .59, .555]) button(G, B, o, B.Y(y), s * .32, .008, flat('#3a2a1e', .35), .009);
  },
  trucker(G, c) {
    const { B, M, D, g } = c, e = { ease: .03 + g, loose: .9 }, o = { ...e, y0: B.Y(.565), y1: B.nY(.843), gap: y => .1 + .16 * smooth(B.Y(.68), B.Y(.84), y) + .14 * smooth(B.Y(.66), B.Y(.56), y) };
    shell(G, B, o, M); sleeves(G, B, .025 + g, B.Y(.5), M, { fold: .004 });
    collar(G, B, .032, .3, .042, .04, M); cuffs(G, B, .028 + g, B.Y(.5), D);
    const thread = flat('#d8913b', .7);
    for (const s of [-1, 1]) {
      const e1 = y => s * o.gap(y), e2 = y => s * (o.gap(y) + .14); patch(G, B, o, s > 0 ? e1 : e2, s > 0 ? e2 : e1, B.Y(.565), B.Y(.84), .003, M, 4, 40);
      const [a, b] = s > 0 ? [.52, 1.02] : [-1.02, -.52];
      patch(G, B, o, a, b, B.Y(.7), B.Y(.765), .003, M); patch(G, B, o, a - .02, b + .02, B.Y(.75), B.Y(.773), .006, D);
      patch(G, B, o, a, b, B.Y(.7475), B.Y(.7495), .0065, thread, 8, 1);
      button(G, B, o, B.Y(.757), (a + b) / 2, .008, brass(), .006);
    }
    for (let i = 0; i < 5; i++) button(G, B, o, B.Y(.6 + i * .046), o.gap(B.Y(.6 + i * .046)) + .06, .006, brass(), .007);
    const h = [B.Y(.563), B.Y(.59)]; for (let k = 0; k < 1; k++) add(G, grid((u, v) => { const y = lerp(h[0], h[1], v), q = o.gap(y); return shellAt(B, y, lerp(q, TAU - q, u), o, .004); }, 60, 3), D);
  },
  jean(G, c) { trousers(G, c, { ease: .009, len: .07, w: y => .012 * smooth(c.B.Y(.36), c.B.Y(.2), y) + .012 * smooth(c.B.Y(.2), c.B.Y(.06), y), jean: true }); },
  bumshort(G, c) { if (!c.B.hung) { const { B, M, D } = c, H = B.H, thread = flat('#d8913b', .7), leg = (x, y, z) => { const a = Math.abs(x), f = smooth(-.022, .01, z); return y - lerp(lerp(.449, .452, f), lerp(.468, .478, f), smooth(.025, .1, a)); }, box = (a, b, x0, x1, y0, y1) => Math.min(a - x0, x1 - a, b - y0, y1 - b);
    tight(G, c, (x, y, z) => Math.min(leg(x, y, z), .628 - y), .0065, .006, .632); const more = (far, off, edge, m, t) => snug(B, far, off, edge).forEach((g, k) => { if (g.attributes.position.count) add(G, g, k ? t : m); });
    more((x, y) => Math.min(y - .602, .634 - y), .0145, .0012, M, thread); more((x, y, z) => z > -.02 ? -1 : box(Math.abs(x), y, .024, .072, .513, .57), .0088, .0012, M, thread); more((x, y, z) => z < 0 ? -1 : Math.min(x + .003, .011 - x, y - .5, .604 - y), .0085, .0011, M, thread); more((x, y, z) => { const a = Math.abs(x); return z < -.012 ? -1 : .0009 - Math.abs(y - .6 + (a - .05) * 1.05) - (a < .05 || a > .088 ? 1 : 0); }, .0078, .0001, thread, thread); for (const q of [.052, .1]) more((x, y, z) => Math.min(.0042 - Math.abs(Math.abs(x) - q) - (z < 0 && q > .06 ? 1 : 0), y - .599, .637 - y), .0165, .0008, M, thread);
    button(G, B, { ease: .0165 }, B.Y(.617), 0, .003, brass(), .0085); return; }  trousers(G, c, { ease: .009, len: .43, rise: [.418, .43], w: y => .004 * smooth(c.B.Y(.5), c.B.Y(.45), y), jean: true }); },
  trunks(G, c) { trousers(G, c, { ease: .012, len: c.B.m.kid ? .35 : .33, w: y => (c.B.m.kid ? .004 : 0) + (c.B.m.kid ? .015 : .024) * smooth(c.B.Y(.47), c.B.Y(.335), y), plain: true }); cord(G, c); },
  swimsuit(G, c) { if (!c.B.hung) return tight(G, c, (x, y, z) => Math.max(BRIEF(x, y, z, .555, .004), Math.min(y - .55, FRONT(x, y, z))), .006); const { B, M, g } = c, e = .008 + g * .5; trousers(G, c, { ease: e, len: .416, rise: [.409, .416], w: () => .001, plain: true, one: true }); const o = { ease: e + .001, loose: 0, tucked: true, y0: B.waistY - .012, y1: t => { const a = fromFront(t); return B.Y(.785) - .03 * Math.exp(-((a / .24) ** 2)) - .02 * smooth(.6, 1.5, a) - .03 * smooth(1.6, 2.7, a); } }; shell(G, B, o, M); straps(G, B, o, B.Y(.78), B.Y(.752), .5, M); },
  bikini(G, c) { if (!c.B.hung) return tight(G, c, (x, y, z) => Math.max(BRIEF(x, y, z, .632, .004), Math.min(y - .69, FRONT(x, y, z))), .006); const { B, M, D, g } = c, e = .008 + g * .5; trousers(G, c, { ease: e, len: .416, rise: [.409, .416], w: () => .001, plain: true }); const o = { ease: e + .001, loose: 0, tucked: true, y0: B.Y(.684), y1: t => { const a = fromFront(t); return B.Y(.785) - .026 * Math.exp(-((a / .24) ** 2)) - .02 * smooth(.6, 1.5, a) - .03 * smooth(1.6, 2.7, a); } }; shell(G, B, o, M); band(G, B, o, B.Y(.684), B.Y(.7), .002, D); straps(G, B, o, B.Y(.78), B.Y(.752), .5, M); },
  bra(G, c) { if (c.shelf) return CUTS.brabox(G, c); tight(G, c, (x, y, z) => Math.min(y - .698 + (z > 0 ? .006 * Math.exp(-(((Math.abs(x) - .055) / .03) ** 2)) : 0), FRONT(x, y, z)), .004); },
  panties(G, c) { if (c.shelf) return CUTS.rollbox(G, c); tight(G, c, (x, y, z) => BRIEF(x, y, z, .618, 0), .0035, .007, .618); },
  boxers(G, c) { if (c.shelf) return CUTS.rollbox(G, c); tight(G, c, (x, y) => Math.min(y - .408, .6 - y), .006, .012, .6); },
  gstring(G, c) { if (c.shelf) return CUTS.cordbox(G, c); tight(G, c, (x, y, z) => { const k = clamp((y - .47) / .082), w = z > -.012 ? .011 + .062 * k ** 1.3 : .009 + .05 * k ** 4; return Math.max(Math.min(w - Math.abs(x), .554 - y, y - .4), .0035 - Math.abs(y - .552)); }, .003, .003); },
  wide(G, c) { trousers(G, c, { ease: .012, len: .06, w: y => .062 * smooth(c.B.Y(.46), c.B.Y(.05), y), crease: .12 }); },
  tailored(G, c) { trousers(G, c, { ease: .011, len: .074, w: y => .018 * smooth(c.B.Y(.4), c.B.Y(.2), y) + .004, crease: .28 }); },
  pleat(G, { B, M, D, g }) {
    const o = { ease: .013 + g * .4, fy: B.waistY, flare: .2, fold: .026, n: 34, knife: true, foldY: B.waistY - .01, nu: 272, nv: 36, y0: B.Y(.2), y1: B.waistY + .02 };
    shell(G, B, o, M); band(G, B, o, B.waistY - .012, B.waistY + .024, .002, D);
  },
  mini(G, { B, M, D, g }) {
    const o = { ease: .013 + g * .4, fy: B.waistY, flare: .24, y0: B.Y(.43), y1: B.waistY + .02 };
    shell(G, B, o, M); band(G, B, o, B.waistY - .014, B.waistY + .024, .002, D); button(G, B, o, B.waistY + .005, 0, .006, brass(), .008);
    patch(G, B, o, -.012, .012, B.Y(.435), B.waistY - .012, .002, D, 2, 30);
  },
  slip(G, { B, M, g }) {
    const o = { ease: .009 + g * .8, fy: B.hipY + .03, flare: .1, fold: .013, n: 7, foldY: B.Y(.5), y0: t => B.Y(.19) + .015 * Math.sin(t), y1: t => { const a = fromFront(t); return B.Y(.772) - .04 * Math.exp(-((a / .25) ** 2)) - .022 * smooth(.6, 1.5, a) - .055 * smooth(1.6, 2.8, a); }, nv: 90, nu: 110 };
    shell(G, B, o, M); straps(G, B, o, B.Y(.768), B.Y(.722), .5, M);
  },
  aline(G, { B, M, D, g }) {
    const o = { ease: .011 + g * .7, fy: B.waistY, flare: .42, fold: .024, n: 11, y0: B.Y(.27), y1: neck(B, .05, .012), nv: 80, nu: 132 };
    shell(G, B, o, M); band(G, B, o, B.waistY - .018, B.waistY + .02, .003, flat(new THREE.Color(D.userData.accent || '#1c3f8f').getStyle(), .7));
    sleeves(G, B, .02 + g, B.Y(.715), M, { flare: .022 });
  },
  wrap(G, { B, M, D, g }) {
    const o = { ease: .011 + g * .7, fy: B.waistY, flare: .23, fold: .016, n: 8, y0: t => B.Y(.25) + .14 * Math.exp(-(((t - .35) / .3) ** 2)), y1: vneck(B, .19, .62), nv: 90, nu: 120 };
    shell(G, B, o, M); sleeves(G, B, .017 + g, B.Y(.69), M, { flare: .03, fold: .006 });
    band(G, B, o, B.waistY - .02, B.waistY + .02, .003, D);
    patch(G, B, o, t => .72 - .1 * smooth(B.waistY - .3, B.waistY, t), .86, B.waistY - .3, B.waistY, .012, D);
    // crossing edge of the wrap
    add(G, grid((u, v) => { const y = lerp(B.waistY, B.Y(.825), v), t = lerp(-.62, .55, v ** .9); return shellAt(B, y, t + (u - .5) * .07, o, .003); }, 3, 40), D);
  },
  gown(G, { B, M, D, g, heel }) {
    const o = { ease: .009 + g * .5, fy: B.waistY - .01, flare: .29, fold: .04, n: 10, y0: t => -heel + .004 + .0 * t, y1: t => { const a = fromFront(t); return B.Y(.757) - .032 * Math.exp(-((a / .2) ** 2)) - .02 * smooth(.7, 1.5, a) - .03 * smooth(1.6, 2.8, a); }, nv: 110, nu: 150 };
    shell(G, B, o, M); band(G, B, o, B.waistY - .012, B.waistY + .018, .003, D);
    for (const t of [-.95, -.32, .32, .95]) patch(G, B, o, t - .008, t + .008, B.waistY, B.Y(.738), .0025, D, 2, 20);
  },
  sneaker(G, c) { shoe(G, c, .006, { sole: '#f7f5ef', slab: .03, cut: s => s < .42 ? .075 + .02 * smooth(.3, 0, s) : 1, laces: true }); },
  loafer(G, c) { shoe(G, c, .005, { sole: '#2a1c16', slab: .014, cut: s => lerp(.052, .06, s), strap: true }); },
  pump(G, c) { shoe(G, c, .004, { sole: '#2a1c16', slab: .007, cut: s => lerp(.034, .028, smooth(.2, .6, s)) + .026 * smooth(.17, .05, s) + .03 * smooth(.62, .8, s), block: true }); },
  boot(G, c) {
    shoe(G, c, .006, { sole: '#1d1614', slab: .013, block: true });
    const { B, M } = c; for (const s of [-1, 1]) add(G, grid((u, v) => { const y = lerp(.025, B.Y(.125), v), a = u * TAU, r = B.lr(y) + .006; return [s * B.lx(y) + r * Math.sin(a), y, B.lz(y) + r * (1.02 + .06 * (1 - v)) * Math.cos(a), u, y * 3]; }, 24, 12, true), M);
  },
  tote(G, { B, M, D, shelf }) {
    const g = new THREE.Group(); G.add(g); const W = .19, H = .3, Z = .055;
    const wall = (u, v) => { const a = u * TAU, p = (k, q) => Math.sign(k) * Math.abs(k) ** .35 * q, s = lerp(.88, 1, v); return [p(Math.sin(a), W) * s, v * H, p(Math.cos(a), Z) * lerp(1, .75, v), u * 3, v]; };
    add(g, grid(wall, 64, 8, true), M); const b = add(g, new THREE.BoxGeometry(W * 1.7, .006, Z * 1.9), D); b.position.y = .003;
    for (const z of [-.043, .043]) tube(g, [[-.08, H - .05, z], [-.075, H + .06, z * .8], [0, H + .16, z * .3], [.075, H + .06, z * .8], [.08, H - .05, z]], .0055, D);
    if (!shelf) { g.rotation.y = Math.PI / 2 - .1; g.position.set(-B.ax(B.Y(.42)) - .012, B.Y(.42) - H - .15, B.az(B.Y(.42)) + .005); }
  },
  cross(G, { B, M, D, shelf, layer }) {
    const g = new THREE.Group(); G.add(g);
    const box = (w, h, d, y, z, m) => add(g, grid((u, v) => { const a = u * TAU, p = (k, q) => Math.sign(k) * Math.abs(k) ** .4 * q; const e = Math.sqrt(Math.max(0, 1 - Math.abs(v * 2 - 1) ** 6)); return [p(Math.cos(a), w) , y + p(Math.sin(a), h), z + (v - .5) * d * (.4 + .6 * e), u * 2, v]; }, 40, 8, true), m);
    const face = (w, h, y, z, m) => add(g, new THREE.ShapeGeometry(rr(w, h, Math.min(w, h) * .45)), m).position.set(0, y, z);
    box(.11, .078, .055, .08, 0, M); face(.11, .078, .08, .024, M); face(.11, .078, .08, -.024, M); face(.114, .05, .112, .031, D); face(.02, .012, .066, .034, brass());
    if (shelf) { tube(g, [[-.105, .12, 0], [-.09, .24, 0], [0, .31, 0], [.09, .24, 0], [.105, .12, 0]], .004, D); return; }
    const o = { ease: .02 + layer, loose: .6 }, p = shellAt(B, B.hipY + .02, .85, o, .03); g.position.set(p[0], B.hipY - .06, p[2]); g.rotation.y = .8;
    const at = (y, t, k = .004) => shellAt(B, y, t, o, k).slice(0, 3);
    tube(G, [[p[0] + .06, B.hipY + .05, p[2] - .06], at(B.waistY, .75), at(B.chestY - .03, .25, .012), at(B.Y(.79), -.45), [-B.sw * .5, B.Y(.832) + .012 + layer, -.012], at(B.Y(.77), -2.6), at(B.Y(.68), -3.5), at(B.waistY, 2.35), at(B.hipY + .05, 1.6, .012), [p[0] + .07, B.hipY + .05, p[2] - .07]], .0045, D, 90);
  },
  brim(G, { B, M, D, shelf }) {
    const g = new THREE.Group(); G.add(g);
    add(g, grid((u, v) => { const t = u * TAU, q = v; let r, y; if (q < .5) { r = lerp(.2, .088, q * 2); y = .012 * Math.cos(2 * t) * (1 - q * 2) + .004; } else if (q < .85) { const k = (q - .5) / .35; r = lerp(.088, .074, k); y = .004 + k * .105; } else { const k = (q - .85) / .15; r = .074 * Math.sqrt(1 - k * k * .999); y = .109 + .012 * Math.sin(k * Math.PI / 2) - .03 * k * Math.abs(Math.cos(t)) ** 2 * k; } return [r * .9 * Math.sin(t), y, r * 1.1 * Math.cos(t), u * 3, v]; }, 56, 60, true), M);
    add(g, grid((u, v) => { const t = u * TAU, r = .0895 - v * .004; return [r * .9 * Math.sin(t), .006 + v * .028, r * 1.1 * Math.cos(t)]; }, 48, 2, true), flat('#16151a', .5));
    if (!shelf) { g.position.set(0, B.Y(.955), .004); g.rotation.x = -.1; g.scale.setScalar(1.16); }
  },
  beret(G, { B, M, shelf }) {
    const g = new THREE.Group(); G.add(g);
    add(g, grid((u, v) => { const t = u * TAU, a = v * Math.PI, r = v < .5 ? lerp(.08, .128, Math.sin(a)) : .128 * Math.sin(a), y = v < .5 ? .034 * v * 2 : .034 + .032 * Math.sin((v - .5) * Math.PI); return [r * Math.sin(t), y, r * 1.1 * Math.cos(t), u * 3, v]; }, 40, 28, true), M);
    tube(g, [[0, .064, 0], [.002, .078, 0], [.004, .086, .002]], .003, M, 6);
    if (!shelf) { g.scale.setScalar(1.16); g.position.set(.018, B.Y(.965), -.006); g.rotation.set(-.12, 0, -.24); }
  },
};
export const stand = slot => standFor(slot, { add, grid, flat });
function rr(w, h, r) { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r * .6); s.quadraticCurveTo(w, h, w - r * .6, h); s.lineTo(-w + r * .6, h); s.quadraticCurveTo(-w, h, -w, h - r * .6); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; }
function cuffs(G, B, e, len, mat) { for (const s of [-1, 1]) add(G, grid((u, v) => { const y = len - .004 + v * .045, p = limb(B, s, y, u * TAU, e), d = B.sleeve[s](y, u); return [p[0] + d[0], p[1] + d[1], p[2] + d[2], p[3], p[4]]; }, 24, 3, true), mat).userData.arm = 1; }

function coat(G, { B, M, D, g }, k) {
  const yb = B.Y(k.btn), hem = B.Y(k.y0), top = B.nY(.843);
  const o = { ease: k.ease + g, loose: k.loose, y0: hem, y1: top, fold: k.fold || .004, n: 6, nv: 80, nu: 90 };
  if (k.flare) { o.fy = k.loose ? B.hipY : B.waistY; o.flare = k.flare; }
  o.gap = y => (k.open || .004) + (y < yb ? k.cut * ((yb - y) / (yb - hem)) ** 2 : .62 * ((y - yb) / (top - yb)) ** 1.1 * (k.open ? .7 : 1));
  shell(G, B, o, M);
  sleeves(G, B, k.ease * .8 + g, B.Y(.495), M, { fold: .004, flare: k.flare ? .008 : 0 });
  const yl = B.nY(.822); // lapels, folded back along the opening
  for (const s of [-1, 1]) {
    const w = y => k.lapel * smooth(yb - .005, lerp(yb, yl, .85), y) * (1 - .25 * smooth(lerp(yb, yl, .88), yl, y));
    const a = y => s * o.gap(y), b = y => s * (o.gap(y) + w(y));
    patch(G, B, o, s > 0 ? a : b, s > 0 ? b : a, yb, yl, .008, D, 8, 40);
    if (k.pockets) { const [p, q] = s > 0 ? [.62, 1.2] : [-1.2, -.62]; patch(G, B, o, p, q, B.Y(k.pockets), B.Y(k.pockets) + .042, .006, D); }
  }
  collar(G, B, k.ease * .9, .62, k.stormCollar ? .055 : .036, .02, D, k.stormCollar ? .04 : .028);
  for (const y of k.buttons || []) button(G, B, o, B.Y(y) - .004, .05, .007, flat('#151418', .3), .01);
  return o;
}
function trousers(G, { B, M, D, g }, k) {
  const e = k.ease + g * .5, o = { ease: e + .002, y0: B.Y(.468), y1: B.waistY + .022, nv: 30 };
  (G.cover ??= []).push((x, y, z, m) => y > B.Y(k.rise ? k.rise[1] : k.len) + m * (k.plain ? .3 : 1) && y < B.waistY + .02 - m * .6 && Math.abs(x) < B.rx(Math.max(y, B.hipY)) + (k.plain ? .09 : .03));
  o.at = (y, t, off) => { const a = fromFront(((t % TAU) + TAU) % TAU), s = Math.sin(t) >= 0 ? 1 : -1, u = s > 0 ? a / TAU : 1 - a / TAU, v = (y - B.Y(k.len)) / (o.y1 - B.Y(k.len)), p = half(B, s, y, u, e, k.w(y), k.crease), d = o.legD[s](u, v), n = [Math.sin(t), Math.cos(t)]; return [p[0] + d[0] + n[0] * off, y + d[1], p[2] + d[2] + n[1] * off, t / TAU * 3, y * 3]; }; o.legD = {};
  const lo = B.Y(k.len), hi = o.y1, yOf = v => lerp(lo, hi, v);
  for (const s of [-1, 1]) {
    const legline = u => { if (!k.rise) return lo; const a = s * u * TAU; return B.Y(lerp(k.rise[0], k.rise[1], smooth(-.75, .85, Math.sin(a))) - .012 * Math.max(0, -Math.cos(a))); }, f = (u, v) => { const y = lerp(legline(u), hi, v), p = half(B, s, y, u, e, k.w(y), k.crease), c = crease(y * .8, u * TAU + s) * .0012 * Math.sin(Math.PI * Math.min(1, v * 1.25)); p[2] += c * Math.sign(p[2] || 1); return p; };
    const D = k.plain || k.rise ? () => [0, 0, 0] : settle(f, 24, 44, true, { pin: p => p[1] > B.waistY - .03 ? 1 : 0, slackV: B.hung ? 1.002 : 1.003, slackU: 1.006, steps: 60, seed: s + 9,
      solve: (P, q, O) => { const y = P[q + 1]; if (B.hung) split(P, q, O); else if (y > B.Y(.5)) outside(P, q, 0, B.cz(y), B.rx(y) + e * .5, B.rz(y) + e * .5); else { const r = B.lr(Math.max(0, y)) + e * .4; outside(P, q, s * B.lx(y), B.lz(y), r, r); } P[q] = Math.abs(O[q]) < .001 ? O[q] : s * Math.max(s * P[q], .001); } });
    o.legD[s] = D;
    // the hem hangs outside the back of a shoe
    const behind = p => { if (!B.shod || p[1] > .15) return p; const z0 = B.lz(0) - .01, x0 = s * B.lx(0), x = p[0] - x0, z = p[2] - z0; if (z >= 0) return p; const r = Math.hypot(x, z), a = -z / r, want = 1 / ((x / r / .047) ** 4 + (z / r / .071) ** 4) ** .25, k = lerp(r, Math.max(r, want), smooth(0, .35, a) * smooth(.15, .085, p[1])) / r; p[0] = x0 + x * k; p[2] = z0 + z * k; return p; };
    add(G, grid((u, v) => { const p = f(u, v), d = D(u, v); return behind([p[0] + d[0], p[1] + d[1], p[2] + d[2], p[3], p[4]]); }, 44, 80, true), M);
  }
  if (!k.one) band(G, B, o, B.waistY - .012, B.waistY + .024, .002, k.jean ? M : D); if (k.plain) return;
  button(G, B, o, B.waistY + .006, 0, .006, k.jean ? brass() : flat('#1a181c', .3), .007);
  patch(G, B, o, -.03, .015, B.Y(.505), B.waistY - .012, .002, D, 3, 12);
  if (k.jean) {
    const thread = flat('#d8913b', .7);
    for (const s of [-1, 1]) {
      const pocket = y => s * (.55 + .5 * smooth(B.waistY - .012, B.waistY - .09, y)); patch(G, B, o, y => pocket(y) - .012, y => pocket(y) + .012, B.waistY - .09, B.waistY - .012, .003, thread, 2, 14);
      const [a, b] = s > 0 ? [2.0, 2.85] : [-2.85, -2.0]; patch(G, B, o, a, b, B.Y(.505), B.Y(.572), .004, D);
      for (const t of [.35, 1.5, 2.6]) patch(G, B, o, s * t - .03, s * t + .03, B.waistY - .016, B.waistY + .028, .006, M, 2, 4);
    }
  }
}
// a drawcord tied at the front of a waistband
function cord(G, { B }) { const m = flat('#f4efe4', .8), z = B.cz(B.waistY) + B.rz(B.waistY) + .02, y = B.waistY; for (const s of [-1, 1]) { tube(G, [[0, y, z], [s * .014, y + .012, z + .004], [s * .026, y + .002, z + .003], [0, y, z + .002]], .0017, m, 14); tube(G, [[0, y, z], [s * .008, y - .03, z + .004], [s * .012, y - .065, z + .002]], .0017, m, 10); } }
function shoe(G, { B, M, D, heel }, e, k) {
  for (const s of [-1, 1]) {
    foot(G, B, s, heel, e, M, { cut: k.cut }); foot(G, B, s, heel, e + .003, flat(k.sole, .6), { slab: k.slab });
    const at = (q, y) => { const F = footShape(heel), z = F.z(q); return [s * B.lx(0) + z * s * .16, y + F.b(q), z + B.lz(0)]; };
    if (k.block) { const m = add(G, new THREE.CylinderGeometry(.027, .021, heel + .008, 20), M), p = at(.13, 0); m.position.set(p[0], -(heel) / 2 - .006, p[2]); }
    if (k.laces) for (let i = 0; i < 5; i++) { const q = .43 + i * .055, p = at(q, footShape(0).t(q) + e + .001), m = add(G, new THREE.BoxGeometry(.034, .004, .006), flat('#ffffff', .8)); m.position.set(...p); m.rotation.x = .35; }
    if (k.strap) { const q = .56; foot(G, B, s, heel, e + .003, D, { s0: q - .05, s1: q + .05, cut: () => .064 }); }
  }
}

Object.assign(CUTS, extras({ add, grid, tube, flat, brass, shellAt, foot, shoe, lerp, smooth, clamp, TAU, skinOf, crownOf, roundOf, ringOf, LITE }), kitCuts({ add, grid, shell, sleeves, shellAt, trousers, cord, snug, foot, footShape, flat, neck, relief, insideDark, lerp, points: footPoints, LITE }));

/* ---------- putting an item on a body ---------- */
export const HEEL = { stiletto: .1, strappy: .1, pump: .07, boot: .035, sandal: .05 }, SOLE = { sneaker: .026, hightop: .026, sandal: .008, loafer: .011, pump: .005, stiletto: .004, strappy: .006, boot: .01, cleat: .021 };
export const REF = makeBody(BODIES.mid);

// how the garment's size compares with the body, in cm
export function fitOf(item, size, m) {
  const kid = item.who === 'kids', i = (kid ? SIZES_K : SIZES).indexOf(size); if (i < 0) return [];
  const zones = { top: ['chest', 'waist'], outer: ['chest', 'waist'], bottom: ['waist', 'hip'], dress: ['chest', 'waist', 'hip'] }[item.slot] || [];
  return zones.map(z => [z, Math.round((kid ? CHART_K : CHART)[z][i] - m[z])]);
}
export function bestSize(item, m) {
  if (item.slot === 'shoes') return m.kid ? '33' : '39'; if (isSmall(item.slot)) return 'One size';
  return (item.who === 'kids' ? SIZES_K : SIZES).find(s => fitOf(item, s, m).every(([, d]) => d >= -1)) || (item.who === 'kids' ? '10-11' : 'XL');
}
export const sizesOf = item => item.slot === 'shoes' ? SHOE_SIZES : isSmall(item.slot) ? ['One size'] : item.who === 'kids' ? SIZES_K : SIZES;

export function buildGarment(item, ci, size, B, o = {}) {
  const G = new THREE.Group(), fit = size ? fitOf(item, size, B.m) : [];
  const room = fit.length ? Math.min(...fit.map(f => f[1])) : 0, M = fabric(item, ci), D = fabric(item, ci, .72);
  D.userData.accent = item.cols[ci][2];
  simKey = [item.id, size, B.hung ? 1 : 0, B.spread || 0, Object.values({ ...B.m, person: '' }).join(), o.heel || 0, o.tucked ? 1 : o.over ? 2 : 0, o.layer || 0, ''].join('|'); simN = 0;
  CUTS[item.cut](G, { B, M, D, item, ci, g: clamp(room / 100 / TAU, -.003, o.layer && item.slot !== 'outer' && !isSmall(item.slot) ? .003 : .045) + (o.over ? .008 : 0), heel: o.heel || 0, tucked: o.tucked, shelf: o.shelf, layer: o.layer || 0, cloth: o.cloth });
  const out = merge(G); out.userData.cover = G.cover || []; if (!B.hung && !o.shelf && ['top', 'outer', 'dress'].includes(item.slot) && !/swimsuit|bikini/.test(item.cut)) onShoulders(out, B, item.slot === 'outer' ? .015 : o.layer ? -.002 : 0, o.tucked || item.slot === 'dress', ['tee', 'longtee', 'rollneck', 'kitshirt'].includes(item.cut), !!o.over); return out;
}
// The upper part of whatever is worn lies on the real shoulders, chest and neck, so body and sleeve meet in one line.
function onShoulders(G, B, thick, close, knit, loose) { const hug = B.man && knit && loose; // hug: a man's jersey, worn over the trousers, that keeps to his sides all the way down
  // close: tucked in, so it follows the body down to the waist
  const body = skinOf(B), upper = skinOf(B, 1); if (!body) return; const q = new THREE.Vector3(), n = new THREE.Vector3(), y0 = hug ? B.Y(.5) : close ? B.waistY - .01 : B.Y(.66), y1 = hug ? B.Y(.54) : close ? B.waistY + .05 : B.Y(.77);
  // below the biceps the arm is a plain taper, so the cloth is laid round its axis, clear of the hand
  const limb = (x, y, z, q, n) => { const k = smooth(B.Y(.65), B.Y(.69), y), a = k > 0 ? upper(x, y, z, q, n) : null; if (k === 1) return a; const c = Math.sign(x) * B.ax(y), dx = x - c, dz = z - B.az(y), r = Math.hypot(dx, dz) || 1e-4, d = r - B.ar(y); if (a === null) { n.set(dx / r, 0, dz / r); return d; } n.set(lerp(dx / r, n.x, k), n.y * k, lerp(dz / r, n.z, k)).normalize(); return lerp(d, a, k); };
  // a man's chest under jersey: two broad muscles, full above and tucked in below
  const pec = (x, y) => { if (B.m.kid) return 0; const v = (y - B.Y(.735)) / B.H; return .0125 * Math.exp(-(((Math.abs(x) - B.H * .043) / (B.H * .036)) ** 4)) * smooth(-.034, -.008, v) * (1 - smooth(.012, .062, v)); };
  G.traverse(o => { if (!o.isMesh) return; const { position: P, normal: N, aArm: A } = o.geometry.attributes; let low = 9; if (A) for (let i = 0; i < P.count; i++) if (A.getX(i)) low = Math.min(low, P.getY(i)); const long = low < B.Y(.6) || hug; // a sleeve that covers the arm lies along it to the wrist
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), arm = A ? A.getX(i) : 0, w = arm ? long ? 1 : smooth(B.Y(.66), B.Y(.735), y) : smooth(y0, y1, y); if (w <= 0) continue;
      const d = (arm ? limb : body)(x, y, z, q, n); if (d === null || d < -.045) continue; const up = Math.max(0, n.y), E = lerp(.0095, .0055, up) + (hug && !arm ? .011 * smooth(B.Y(.66), B.Y(.61), y) + .011 * smooth(B.Y(.61), B.Y(.565), y) : 0) + thick + (arm ? .0026 - (knit ? .0055 : .003) * (1 - smooth(B.Y(.69), B.Y(.75), y)) : 0), soft = arm ? lerp(knit ? .1 : thick > .01 ? .6 : .22, .16, smooth(B.Y(.66), B.Y(.735), y)) : Math.max(lerp(hug ? .2 : close ? .26 : .5, .16, smooth(B.Y(.7), B.Y(.77), y)), thick > .01 ? .45 : 0, .5 * smooth(B.nY(.83), B.nY(.845), y)), t = (d < E ? E : E + Math.min(d - E, .05) * soft) + (hug && !arm && n.z > 0 ? pec(x, y) * smooth(0, .4, n.z) : 0), k = w * smooth(-.045, -.03, d);
      P.setXYZ(i, x + n.x * (t - d) * k, y + n.y * (t - d) * k, z + n.z * (t - d) * k); const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), s = nx * n.x + ny * n.y + nz * n.z < 0 ? -1 : 1, h = k * .8; if (hug && !arm && n.z > 0) { const g = smooth(0, .4, n.z), c = pec(x, y); n.x -= (pec(x + .002, y) - c) / .002 * g; n.y -= (pec(x, y + .002) - c) / .002 * g; n.normalize(); } q.set(lerp(nx, n.x * s, h), lerp(ny, n.y * s, h), lerp(nz, n.z * s, h)).normalize(); N.setXYZ(i, q.x, q.y, q.z); }
    P.needsUpdate = N.needsUpdate = true; o.geometry.computeBoundingSphere(); });
}
// one mesh per material, so a full shop stays quick to draw
export function merge(G) {
  G.updateMatrixWorld(true); const by = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  G.traverse(o => { if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } });
  const out = new THREE.Group();
  for (const [mat, list] of by) {
    const P = [], N = [], U = [], I = [], A = [], spans = []; let arms = false; // which parts move with the arms
    for (const o of list) { const on = o.userData.arm || 0; arms ||= !!on; for (let i = o.geometry.attributes.position.count; i--;) A.push(on);
      const a = o.geometry.attributes, base = P.length / 3; if (o.userData.hang || o.userData.strand) spans.push({ from: base, to: base + a.position.count, ...(o.userData.hang || { strand: o.userData.strand }) }); nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv.getX(i), a.uv.getY(i)); }
      const ix = o.geometry.index; for (let i = 0; i < ix.count; i++) I.push(base + ix.getX(i)); o.geometry.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (arms) g.setAttribute('aArm', new THREE.Float32BufferAttribute(A, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const made = add(out, g, mat); if (spans.length) made.userData.spans = spans;
  }
  return out;
}

// the outside of the sleeve at height y, if there is one there: a watch goes over a long cuff
const sleeveOf = list => y => { let a = 9, b = -9, c = 9, d = -9; for (const g of list) g.traverse(o => { const s = o.geometry && o.geometry.attributes.aArm; if (!s) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (s.getX(i) && p.getX(i) > 0 && Math.abs(p.getY(i) - y) < .022) { a = Math.min(a, p.getX(i)); b = Math.max(b, p.getX(i)); c = Math.min(c, p.getZ(i)); d = Math.max(d, p.getZ(i)); } }); return b < 0 ? null : { x: (a + b) / 2, z: (c + d) / 2, rx: (b - a) / 2, rz: (d - c) / 2 }; };
// how far forward the cloth stands at each place on the chest: what a necklace comes to rest on
function frontOf(B, list) {
  if (!list.length) return null; const C = .005, W = 72, H = 72, y0 = B.Y(.6), Z = new Float32Array(W * H), at = (i, j) => i >= 0 && j >= 0 && i < W && j < H ? Z[j * W + i] : 0;
  for (const g of list) g.traverse(o => { if (!o.geometry) return; const { position: p, aArm: s } = o.geometry.attributes, I = o.geometry.index.array, X = k => p.getX(k) / C + W / 2, Y = k => (p.getY(k) - y0) / C; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; if (s && s.getX(a) || p.getZ(a) < 0) continue; const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c), d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-6) continue; const hi = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy))), ri = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); for (let j = Math.max(0, Math.floor(Math.min(ay, by, cy))); j <= hi; j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx, cx))); i <= ri; i++) { const u = ((by - cy) * (i - cx) + (cx - bx) * (j - cy)) / d, v = ((cy - ay) * (i - cx) + (ax - cx) * (j - cy)) / d; if (u < -.05 || v < -.05 || u + v > 1.05) continue; const z = u * p.getZ(a) + v * p.getZ(b) + (1 - u - v) * p.getZ(c); if (z > Z[j * W + i]) Z[j * W + i] = z; } } });
  return (x, y) => { const X = x / C + W / 2, Y = (y - y0) / C, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j; const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)], m = Math.max(...q); return m ? lerp(lerp(q[0] || m, q[1] || m, a), lerp(q[2] || m, q[3] || m, a), b) : 0; };
}
// clothes under a coat are drawn as if 3 cm further away, so the coat always lies on top of them
function beneath(m, y0, y1, far = .03) { const n = m.clone(), was = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; n.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uUnder = { value: new THREE.Vector2(y0, y1) }; s.uniforms.uDeep = { value: far }; s.vertexShader = 'uniform vec2 uUnder; uniform float uDeep;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 far=projectionMatrix*vec4(mvPosition.xyz+normalize(mvPosition.xyz)*uDeep*(1.-smoothstep(uUnder.x,uUnder.y,position.y))*smoothstep(.25,.45,position.y),1.); gl_Position.z=far.z/far.w*gl_Position.w;'); }; n.customProgramCacheKey = () => 'under' + key; return n; }
export class Mannequin {
  constructor(bodyKey, skin, style = 1) { this.m = { ...BODIES[bodyKey] }; this.skin = skin; this.style = style; this.wear = {}; this.group = new THREE.Group(); }
  put(id, ci = 0, size) {
    const it = byId[id], w = this.wear, off = [];
    for (const s of partOf(it) === 'dress' ? ['top', 'bottom'] : partOf(it) === 'top' || partOf(it) === 'bottom' ? ['dress'] : []) if (w[s]) { off.push(w[s]); delete w[s]; }
    if (w[partOf(it)]) off.push(w[partOf(it)]); w[partOf(it)] = { id, ci, size: size || bestSize(it, this.m) }; this.took = off; return this;
  }
  render(coming) { // coming: the slot being put on right now, so what lies under it still shows
    const old = this.group.children.slice(); old.forEach(o => { o.userData.live && o.userData.live.dispose(); o.traverse(q => q.geometry && !q.userData.keep && q.geometry.dispose()); }); this.group.clear();
    const w = this.wear, cut = w.shoes && byId[w.shoes.id].cut, heel = HEEL[cut] || 0, sole = SOLE[cut] || 0;
    const full = Object.values(w).reduce((s, e) => Math.max(s, { aline: .075, gown: .05, pleat: .035, wrap: .035, mini: .02, trench: .03 }[byId[e.id].cut] || 0), 0), B = this.B = makeBody(this.m, full); B.spread = full; B.shod = !!w.shoes; B.cleat = cut === 'cleat'; if (cut && !['boot', 'sneaker', 'hightop', 'cleat'].includes(cut)) B.shoe = { cut, F: footShape(heel, cut === 'stiletto'), closed: cut === 'stiletto' ? 'point' : /pump|loafer/.test(cut) };
    const kit_ = w.top && byId[w.top.id].kit, out = kit_ ? kit_ === 1 : B.man && !w.belt; // his shirt hangs over his trousers, unless he wears a belt
    const cloth = p => { let k = 0; for (const s of ['top', 'dress', 'outer']) if (made[s] && made[s].userData.cover.some(f => f(p[0], p[1], p[2], .004))) k = Math.max(k, s === 'outer' ? .03 : .0125); return k; }; cloth.key = ['top', 'dress', 'outer'].map(s => w[s] ? w[s].id + w[s].size : '').join();
    const made = {}; for (const slot of Object.keys(w).sort((a, b) => /neck|wrist/.test(a) - /neck|wrist/.test(b))) { const e = w[slot]; made[slot] = buildGarment(byId[e.id], e.ci, e.size, B, { heel: slot === 'shoes' ? heel : heel + sole, tucked: slot === 'top' && !!w.bottom && !out, over: slot === 'top' && !!w.bottom && out, layer: w.outer && slot !== 'neck' ? .024 : 0, cloth: slot === 'neck' ? Object.assign(cloth, { front: frontOf(B, ['top', 'dress', 'outer'].map(s => made[s]).filter(Boolean)) }) : slot === 'wrist' ? sleeveOf(['top', 'outer', 'dress'].map(s => made[s]).filter(Boolean)) : null }); made[slot].userData.pick = { ...e, slot, who: this }; }
    const covers = s => made[s] ? made[s].userData.cover : [];
    const trim = (g, list, m) => { if (list.length) g.traverse(o => { if (!o.geometry) return; if (!o.geometry.index) o.geometry.setIndex([...Array(o.geometry.attributes.position.count).keys()]); const p = o.geometry.attributes.position, sl = o.geometry.attributes.aArm, n = p.count, h = new Uint8Array(n), I = o.geometry.index.array, J = []; for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); h[i] = !(sl && sl.getX(i)) && list.some(f => f(x, y, z, m)) ? 1 : 0; } for (let t = 0; t < I.length; t += 3) if (!(h[I[t]] && h[I[t + 1]] && h[I[t + 2]])) J.push(I[t], I[t + 1], I[t + 2]); o.geometry.setIndex(J); }); };
    const tuck = () => { if (made.top && w.bottom) { if (out) trim(made.bottom, covers('top'), .05); else trim(made.top, covers('bottom'), .06); } if (cut === 'boot' && w.bottom) trim(made.shoes, covers('bottom'), -.03); };
    if (made.socks && w.bottom && /jean|wide|tailored/.test(byId[w.bottom.id].cut)) { made.socks.visible = false; made.socks.userData.cover = []; } // under long trousers nobody sees them
    const late = [coming].flat().filter(Boolean), later = late.includes('bottom') || out && late.includes('top'); if (!later) tuck();
    const over = out && made.top && made.bottom; if (over && !made.outer && byId[w.bottom.id].cut !== 'boxers') made.bottom.traverse(o => { if (o.material) o.material = beneath(o.material, B.Y(.66), B.Y(.7), byId[w.bottom.id].kit ? .045 : .022); });
    if (made.outer) for (const k of ['top', 'bottom', 'dress']) if (made[k] && !(k === 'bottom' && byId[w[k].id].slot === 'under')) made[k].traverse(o => { if (o.material) o.material = beneath(o.material, ...(/cami|slip/.test(byId[w[k].id].cut) ? [B.Y(.68), B.Y(.72)] : [B.Y(.755), B.Y(.8)]), over && k === 'bottom' ? .052 : .03); });
    // with no trousers over it, what a top hides of the body ends at the waist
    const above = f => Object.assign((x, y, z, m) => (x === 9 || y > B.Y(.605)) && f(x, y, z, m), f);
    const skin = (skip = []) => { this.bareHead = !!w.hat && /band|bow|tiara/.test(byId[w.hat.id].cut); const on = k => made[k] && !skip.includes(k), all = ['top', 'bottom', 'dress', 'outer', 'socks'].filter(k => !skip.includes(k)).flatMap(k => k === 'top' && skip.includes('bottom') ? covers(k).map(above) : covers(k)).concat(this.under || []); return finish(this, figureMesh(B, { skin: FINISH[this.skin], style: this.style, hat: !!w.hat && !/band|bow|tiara/.test(byId[w.hat.id].cut), bare: !w.shoes, suit: this.m.kid ? null : [!(on('top') || on('dress')), !(on('bottom') || on('dress'))], hidden: all.length ? (x, y, z, m = .03, arm = 0) => all.some(f => (arm < .35 || f.sleeve || y > B.Y(.64) && all.some(q => q.sleeve)) && f(arm > .35 && f.sleeve ? 9 : x, y, z, m)) : null })); };
    let figure = skin(late); this.group.add(figure); this.settle = late.length ? (left = []) => { const n = skin(left); n.traverse(o => o.layers.mask = this.group.children[0].layers.mask); this.group.remove(figure); figure.traverse(q => q.geometry && q.geometry.dispose()); this.group.add(n); this.group.children.unshift(this.group.children.pop()); /* the figure always comes first */ figure = n; if (!left.length) { if (later) tuck(); this.settle = null; } } : null;
    const th = [0, .3, -.3][this.style || 0] || 0, pz = B.cz(B.Y(.88)); if (th) for (const s of ['hat', 'glasses', 'ears']) if (made[s]) made[s].traverse(o => { if (o.geometry) o.geometry.translate(0, 0, -pz).rotateY(th).translate(0, 0, pz); for (const x of o.userData.spans || []) if (!x.turned) { const [X, Y, Z] = x.p; x.p = [X * Math.cos(th) + (Z - pz) * Math.sin(th), Y, pz - X * Math.sin(th) + (Z - pz) * Math.cos(th)]; x.turned = 1; } }); // the head is turned a little
    this.made = made; for (const s in made) { this.group.add(made[s]); finish(this, made[s], true); }
    this.lift = heel + sole; return this;
  }
}

// only the shape of a head, for a wig to sit on
export const headOf = m => figureMesh(m.B ||= makeBody(m.m, 0), { skin: FINISH[m.skin], style: 0, hat: true, bare: false, suit: [true, true], hidden: null }).children[0].geometry;
