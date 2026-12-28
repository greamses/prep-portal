// Draws many copies of a toy at once, close ones finely and far ones plainly.
import * as THREE from 'three';
import { KINDS, CELLS, PIC, detail } from './toys.js';
import { mergeParts } from './merge.js';
import { LITE, TAU, rng } from './util.js';

/* the picture sheet: letters, dial, numbers */
export function pictures() {
  const c = document.createElement('canvas'), s = 128; c.width = c.height = s * CELLS; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.textBaseline = 'middle';
  const at = (i, f) => { x.save(); x.translate((i % CELLS + .5) * s, ((i / CELLS | 0) + .5) * s); x.beginPath(); x.rect(-s / 2, -s / 2, s, s); x.clip(); f(); x.restore(); }, dot = (r, col, X = 0, Y = 0) => { x.fillStyle = col; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); };
  for (let i = 0; i < 26; i++) at(i, () => { x.lineWidth = 9; x.strokeStyle = '#000'; x.strokeRect(-55, -55, 110, 110); x.fillStyle = '#000'; x.font = '700 92px Rockwell,"Roboto Slab",Georgia,serif'; x.fillText(String.fromCharCode(65 + i), 0, 6); });
  at(PIC.dial, () => { x.fillStyle = '#e9e2cf'; x.fillRect(-64, -64, 128, 128); x.lineWidth = 6; x.strokeStyle = '#333'; x.strokeRect(-61, -61, 122, 122); x.lineWidth = 9; ['#4a9a57', '#f0b323', '#d2402f'].forEach((k, i) => { x.strokeStyle = k; x.beginPath(); x.arc(0, 22, 40, Math.PI * (1 + i / 3), Math.PI * (1 + (i + 1) / 3)); x.stroke(); }); x.strokeStyle = '#222'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 22); x.lineTo(20, -10); x.stroke(); dot(6, '#222', 0, 22); x.fillStyle = '#222'; for (let i = 0; i < 9; i++) x.fillRect(-42 + i * 10, 38, 5, 12); });
  at(PIC.seven, () => { x.fillStyle = '#f3e8d0'; x.fillRect(-64, -64, 128, 128); x.fillStyle = '#23201f'; x.font = '700 88px Rockwell,Georgia,serif'; x.fillText('7', 0, 6); });
  at(PIC.face, () => { x.fillStyle = '#2b2a2c'; x.fillRect(-64, -64, 128, 128); dot(52, '#3b3a3d'); dot(8, '#d8a840'); x.strokeStyle = '#d8a840'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 50, 0, TAU); x.stroke(); });
  at(PIC.taxi, () => { x.fillStyle = '#ffbe1a'; x.fillRect(-64, -64, 128, 128); x.fillStyle = '#23201f'; x.font = '800 25px Arial,sans-serif'; x.fillText('LAGOS', 0, -12); x.font = '700 15px Arial,sans-serif'; x.fillText('Yaba  Ojuelegba', 0, 14, 118); });
  at(PIC.plane, () => { x.fillStyle = '#f3e8d0'; x.fillRect(-64, -64, 128, 128); dot(60, '#2f74b5'); dot(40, '#f3e8d0'); dot(20, '#d2402f'); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export function paintwork(map, fur) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, side: fur ? THREE.FrontSide : THREE.DoubleSide, envMapIntensity: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 aMat; attribute float aCell; attribute vec3 iTint; attribute vec3 iMisc; varying vec4 vMat; varying vec3 vTint; varying float vLit; varying float vCell;' + (fur ? 'attribute float aShell; varying float vShell; varying vec3 vP;' : '') + '\n' + s.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv += iMisc.xy * aCell; vMat = aMat; vLit = iMisc.z; vCell = aCell; vTint = iTint;')
      .replace('#include <color_vertex>', 'vColor = color.rgb * mix(vec3(1.), iTint, aMat.z);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (fur ? '\nvShell = aShell; vP = position; transformed += (normal + vec3(0., -.55, 0.) * aShell) * aShell * .0062;' : ''));
    s.fragmentShader = 'varying vec4 vMat; varying vec3 vTint; varying float vLit; varying float vCell;' + (fur ? 'varying float vShell; varying vec3 vP; float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }' : '') + '\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'vec4 pic = texture2D(map, vMapUv); if (vCell > .5) diffuseColor.rgb = mix(vTint, vec3(.86, .78, .6), pic.r); else diffuseColor.rgb *= pic.rgb;')
      .replace('#include <color_fragment>', 'if (vCell < .5) diffuseColor.rgb *= vColor;' + (fur ? `
        { vec3 q = vP * 820. + sin(vP.yzx * 90.) * .8; vec3 c = floor(q), f = fract(q) - .5; float r = h3(c); if (vShell > .01 && (r < vShell * .92 || length(f) > .74 * (1.15 - vShell))) discard; diffuseColor.rgb *= mix(.5, 1.12, vShell) * (.9 + .2 * h3(floor(vP * 90.))); }` : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * vLit + diffuseColor.rgb * vMat.w * 3.;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => fur ? 'fur' : 'toy'; return m; }

export class Many { // up to cap copies of one shape
  constructor(scene, geo, mat, cap) { this.g = geo; geo.setAttribute('iTint', this.t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3)); geo.setAttribute('iMisc', this.m = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3)); this.o = new THREE.InstancedMesh(geo, mat, cap); this.o.frustumCulled = false; this.o.count = 0; this.cap = cap; this.n = 0; scene.add(this.o); }
  start() { this.n = 0; }
  put(M, tint, lit = 1, cell = 0) { if (this.n >= this.cap) return; const i = this.n++; this.o.setMatrixAt(i, M); if (tint) { this.t.array[i * 3] = tint.r; this.t.array[i * 3 + 1] = tint.g; this.t.array[i * 3 + 2] = tint.b; } const a = this.m.array; a[i * 3] = (cell % CELLS) / CELLS; a[i * 3 + 1] = -(cell / CELLS | 0) / CELLS; a[i * 3 + 2] = lit; }
  end() { this.o.count = this.n; this.o.visible = this.n > 0; if (this.n) { this.o.instanceMatrix.needsUpdate = this.t.needsUpdate = this.m.needsUpdate = true; } } }

const shells = (g, N) => { const C = g.attributes.position.count, P = new Float32Array(C * 3 * N), M = new Float32Array(C * 3 * N), H = new Float32Array(C * N), I = []; for (let s = 0; s < N; s++) { P.set(g.attributes.position.array, s * C * 3); M.set(g.attributes.normal.array, s * C * 3); H.fill(s / (N - 1), s * C, (s + 1) * C); for (const i of g.index.array) I.push(i + s * C); } const o = new THREE.BufferGeometry(), f = (k, a, n) => o.setAttribute(k, new THREE.BufferAttribute(a, n)); f('position', P, 3); f('normal', M, 3); f('aShell', H, 1); f('uv', new Float32Array(C * N * 2).fill(1 / CELLS / 2 + 1 - 1 / CELLS), 2); f('color', new Float32Array(C * N * 3).fill(1), 3); const m = new Float32Array(C * N * 4); for (let i = 0; i < C * N; i++) { m[i * 4] = .95; m[i * 4 + 2] = 1; } f('aMat', m, 4); f('aCell', new Float32Array(C * N), 1); { const uv = o.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (7.5) / 8, .5 / 8); } o.setIndex(I); return o; };

export class Toybox {
  constructor(scene, map, count) { this.mat = paintwork(map); this.fur = paintwork(map, true); this.k = {}; this.scene = scene; this.count = count; }
  build(name) { const K = KINDS[name], cap = this.count[name] || 1, near = Math.min(cap, 24), k = this.k[name] = { near: [], far: [] }; const add = (list, make, off, role, capN) => { const q = list === k.near ? (LITE ? .7 : 1) : (LITE ? .32 : .42); detail(q); list.push({ role, off, d: new Many(this.scene, mergeParts(make(), CELLS, PIC), this.mat, capN) }); };
    for (const [list, c] of [[k.near, near], [k.far, cap]]) { add(list, K.make, null, 'body', c); if (K.wheels) add(list, K.wheel, K.wheels, 'wheel', c * 4); if (K.legs) add(list, K.legs.make, K.legs, 'leg', c * 2); if (K.key) add(list, K.key.make, K.key, 'key', c); if (K.prop) add(list, K.prop.make, K.prop, 'prop', c); if (K.coat) { const n = list === k.near; detail(n ? (LITE ? .62 : .8) : .5); list.push({ role: 'body', d: new Many(this.scene, shells(K.coat(), n ? (LITE ? 7 : 11) : 4), this.fur, n ? Math.min(cap, LITE ? 3 : 6) : cap) }); } } detail(1); }
  meshes() { const L = []; for (const n in this.k) for (const l of ['near', 'far']) for (const p of this.k[n][l]) if (p.d.o.visible && p.d.o.count) L.push(p.d.o); return L; }
  start() { for (const n in this.k) for (const l of ['near', 'far']) for (const p of this.k[n][l]) p.d.start(); }
  end() { for (const n in this.k) for (const l of ['near', 'far']) for (const p of this.k[n][l]) p.d.end(); }
  put(t, M, dist) { const near = dist < (t.K.coat ? 1.25 : LITE ? 1.3 : 1.9), k = this.k[t.k]; let L = near ? k.near : k.far; if (near && L.some(p => p.d.n + (p.off && p.off.at && Array.isArray(p.off.at[0]) ? p.off.at.length : 1) > p.d.cap)) L = k.far;
    for (const p of L) { if (p.role === 'body') { p.d.put(M, t.tint, t.lit, t.cell); continue; } const at = Array.isArray(p.off.at[0]) ? p.off.at : [p.off.at];
      at.forEach((a, i) => { E.set(0, 0, 0); if (p.role === 'wheel') E.x = t.roll || 0; if (p.role === 'leg') E.x = Math.sin((t.step || 0) + i * Math.PI) * .42 * (t.going || 0); if (p.role === 'key') E.z = t.wind || 0; if (p.role === 'prop') E.z = t.wind || 0; A.makeRotationFromEuler(E).setPosition(a[0], a[1], a[2]).premultiply(M); p.d.put(A, t.tint, t.lit, 0); }); } } }
const E = new THREE.Euler(), A = new THREE.Matrix4();

export class Shadows { // the soft dark patch under each thing
  constructor(scene, cap) { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.setAttribute('iA', this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float iA; varying float a; varying vec2 q; void main(){ q = uv * 2. - 1.; a = iA; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying float a; varying vec2 q; void main(){ float d = length(q); float s = 1. - smoothstep(.25, 1., d); gl_FragColor = vec4(.05, .03, .02, a * s * s); }' }); this.o = new THREE.InstancedMesh(g, m, cap); this.o.frustumCulled = false; this.o.renderOrder = 1; scene.add(this.o); this.cap = cap; }
  start() { this.n = 0; } put(x, y, z, w, d, ry, a) { if (this.n >= this.cap || a < .01) return; const i = this.n++; E.set(0, ry, 0); A.makeRotationFromEuler(E); const e = A.elements; e[0] *= w; e[2] *= w; e[8] *= d; e[10] *= d; A.setPosition(x, y + .0025, z); this.o.setMatrixAt(i, A); this.a.array[i] = a; }
  end() { this.o.count = this.n; this.o.instanceMatrix.needsUpdate = this.a.needsUpdate = true; } }
