// Draws the building with the light that tools/bake worked out for it.
import * as THREE from 'three';
import { made } from '../shared/matter.js';
import { buildSheets, layout, MATS, ROOM } from './world.js';
import { LITE, clamp, smooth, lerp, rng, TAU } from './util.js';

// the painted wall at the back: hills, a sun, kites and balloons
function mural() { const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'), R = rng(5), g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#8fc3d6'); g.addColorStop(1, '#f3e3bd'); x.fillStyle = g; x.fillRect(0, 0, 2048, 512);
  x.fillStyle = '#f6d27a'; x.beginPath(); x.arc(1560, 190, 84, 0, TAU); x.fill(); x.fillStyle = '#fbf3e2'; for (const [a, b, s] of [[250, 120, 1], [760, 80, .8], [1180, 150, 1.1], [1850, 90, .9]]) for (const [p, q, r] of [[0, 0, 46], [52, 10, 38], [-50, 12, 34], [20, -26, 36]]) { x.beginPath(); x.arc(a + p * s, b + q * s, r * s, 0, TAU); x.fill(); }
  for (const [base, amp, col, k] of [[330, 46, '#8dbb8a', 1.3], [385, 38, '#6da66f', 2.1], [450, 26, '#4e8c5f', 3.2]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, 512); for (let i = 0; i <= 2048; i += 8) x.lineTo(i, base - amp * Math.sin(i / 2048 * TAU * k + base)); x.lineTo(2048, 512); x.fill(); }
  const kite = (a, b, s, p, q) => { x.save(); x.translate(a, b); x.rotate(.35); for (const [c1, dx, dy] of [[p, -1, -1.3], [q, 1, -1.3], [q, -1, 1.7], [p, 1, 1.7]]) { x.fillStyle = c1; x.beginPath(); x.moveTo(0, 0); x.lineTo(dx * 42 * s, 0); x.lineTo(0, dy * 42 * s); x.fill(); } x.restore(); x.strokeStyle = '#fbf3e2'; x.lineWidth = 3; x.beginPath(); x.moveTo(a - 24 * s, b + 66 * s); x.bezierCurveTo(a - 90, b + 120, a + 40, b + 170, a - 60, b + 230); x.stroke(); };
  kite(420, 150, 1.3, '#d9624a', '#e2a93a'); kite(1010, 120, 1, '#4c8fbf', '#f2ebdd'); const bal = (a, b, s, p, q) => { for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? p : q; x.beginPath(); x.ellipse(a, b, 58 * s * Math.abs(1 - i / 3.5) + 6, 66 * s, 0, 0, TAU); x.globalAlpha = 1; if (i < 4) x.fill(); } x.fillStyle = '#8a5a35'; x.fillRect(a - 13 * s, b + 88 * s, 26 * s, 20 * s); x.strokeStyle = '#8a5a35'; x.lineWidth = 2; for (const d of [-1, 1]) { x.beginPath(); x.moveTo(a + d * 34 * s, b + 54 * s); x.lineTo(a + d * 12 * s, b + 88 * s); x.stroke(); } }; bal(700, 210, 1, '#8a5a8f', '#e2a93a'); bal(1330, 150, .8, '#5f9a5a', '#f2ebdd');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function buildWorld(scene, light) {
  const before = scene.children.length;
  const S = buildSheets(), SIZE = 2048, L = layout(S, SIZE), H = Math.floor((L.used + 7) / 4) * 4, by = {};
  S.forEach((s, i) => {
    const k = (s.street ? 's_' : '') + s.m, g = by[k] ??= { P: [], N: [], U: [], V: [], I: [], s }, r = L[i], rep = MATS[s.m][4], w = s.nu + 1, base = g.P.length / 3, e = 1e-3;
    for (let j = 0; j <= s.nv; j++) for (let q = 0; q <= s.nu; q++) {
      const u = q / s.nu, v = j / s.nv, p = s.f(u, v), uu = clamp(u, e, 1 - e), vv = clamp(v, e, 1 - e), a = s.f(uu + e, vv), b = s.f(uu - e, vv), c = s.f(uu, vv + e), d = s.f(uu, vv - e), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1;
      g.P.push(p[0], p[1], p[2]); g.N.push(n[0] / l, n[1] / l, n[2] / l); const al = s.m === 'wood' || s.m === 'dark' ? s.w > s.h : false, U = u * s.w / rep + (i * .37) % 1, V = v * s.h / rep + (i * .61) % 1; if (s.m === 'mural') g.U.push(u, v); else g.U.push(al ? V : U, al ? U : V); g.V.push((r.x + u * (r.w - 1) + .5) / SIZE, (r.y + v * (r.h - 1) + .5) / H);
    }
    for (let j = 0; j < s.nv; j++) for (let q = 0; q < s.nu; q++) { const a = base + j * w + q; g.I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  });
  const G = new THREE.Group();
  for (const k in by) {
    const g = by[k], name = k.replace('s_', ''), [col, rough, metal, tex, rep] = MATS[name], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.U, 2)); geo.setAttribute('uv1', new THREE.Float32BufferAttribute(g.V, 2)); geo.setIndex(g.I);
    const o = { sun: k[0] === 's' && k[1] === '_' };
    const wall = name === 'mural'; if (g.s.two || /leaf|velvet|linen|coral|white|mustard|sky|plum|clay|grass/.test(name)) o.side = THREE.DoubleSide; if (k === 's_black') Object.assign(o, { roughness: .12, color: '#0c0f12' });
    const m = made([col, rough, metal, tex, rep], light, o); if (wall) { m.map = mural(); m.color.set('#ffffff'); } if (name === 'floor' && m.map) { m.map.rotation = m.normalMap.rotation = Math.PI / 4; m.map.repeat.set(.5, .5); m.normalMap.repeat.set(.5, .5); }
    const mesh = new THREE.Mesh(geo, m); mesh.name = k; mesh.matrixAutoUpdate = false; G.add(mesh);
  }
  scene.add(G);
  // the sky, and glass in the windows
  const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ float y=normalize(d).y; gl_FragColor=vec4(mix(vec3(3.4,3.5,3.4),vec3(.75,1.45,2.9),pow(clamp(y,0.,1.),.55)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.position.y = -2; sky.name = 'sky'; scene.add(sky);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#eef4f2', transparent: true, opacity: .07, roughness: .02, metalness: 0, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: .5 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.22), glass); p.position.set(s * 2.65, 1.61, 5.16); scene.add(p); }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .34), glass); top.position.set(0, 2.55, 5.16); scene.add(top);
  // shop name, gilded on the fascia
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const x = c.getContext('2d'); x.font = '500 168px "Bodoni 72","Didot","Playfair Display",Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; const word = 'KITE & DRUM TOYS'; let wd = 0; for (const ch of word) wd += x.measureText(ch).width + 26; let px = 1024 - wd / 2; for (const ch of word) { const w = x.measureText(ch).width; x.fillText(ch, px + w / 2, 134); px += w + 26; } const st = new THREE.CanvasTexture(c); st.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, .7), new THREE.MeshStandardMaterial({ color: '#d9ab5c', metalness: .85, roughness: .32, alphaMap: st, transparent: true, emissive: '#8a5f22', emissiveIntensity: .9 })); sign.position.set(0, 3.42, 5.327); scene.add(sign);
  // doors
  const doors = [-1, 1].map(s => { const g = new THREE.Group(), br = new THREE.MeshStandardMaterial({ color: '#b98d4a', metalness: 1, roughness: .32, envMapIntensity: 1.2 }), b = (w, h, d, X, Y, Z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), br); m.position.set(X, Y, Z); g.add(m); }, W = .79, T = 2.33; b(.045, T, .045, -s * .0225, T / 2, 0); b(.045, T, .045, -s * (W - .0225), T / 2, 0); b(W, .05, .045, -s * W / 2, T - .025, 0); b(W, .2, .045, -s * W / 2, .1, 0); for (const z of [-.055, .055]) { const h = new THREE.Mesh(new THREE.CapsuleGeometry(.013, .5, 4, 12), br); h.position.set(-s * (W - .1), 1.1, z); g.add(h); } const p = new THREE.Mesh(new THREE.PlaneGeometry(W - .08, T - .24), glass); p.position.set(-s * W / 2, .2 + (T - .24) / 2, 0); g.add(p); g.position.set(s * .8, 0, 5.16); scene.add(g); return { g, s, a: 0 }; });
  return { G, doors, glass, all: scene.children.slice(before) };
}
