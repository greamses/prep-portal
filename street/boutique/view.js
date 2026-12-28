// Draws the building with the light that tools/bake worked out for it.
import * as THREE from 'three';
import { made } from '../shared/matter.js';
import { buildSheets, layout, MATS, MIRROR, ROOM, FIT } from './world.js';
import { LITE, clamp, smooth, lerp, rng } from './cloth.js';

// leaves: shapes and colours as grown, each lit by its own dot of the lightmap
function leaves(g, F, r, base, SIZE, H) {
  g.C ??= []; const n = F.P.length / 3, N = new Float32Array(F.P.length), P = F.P; for (let i = 0; i < F.I.length; i += 3) { const [a, b, c] = [F.I[i] * 3, F.I[i + 1] * 3, F.I[i + 2] * 3], u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += x[k]; }
  for (let i = 0; i < n; i++) { const k = i * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1, d = F.L[i]; g.P.push(P[k], P[k + 1], P[k + 2]); g.N.push(N[k] / l, N[k + 1] / l, N[k + 2] / l); g.C.push(F.C[k], F.C[k + 1], F.C[k + 2]); g.U.push(F.W[i], 0); g.V.push((r.x + d % r.w + .5) / SIZE, (r.y + Math.floor(d / r.w) + .5) / H); }
  for (const i of F.I) g.I.push(base + i);
}
export const wind = { value: 0 }; // seconds; stands still for people who ask for less movement
function breeze(m) { const was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.uniforms.uWind = wind; s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat gust=.6+.4*sin(uWind*.37+position.z*.5); transformed+=uv.x*gust*vec3(sin(uWind*1.1+position.y*2.+position.z*1.3)+.4*sin(uWind*4.3+position.x*31.+position.y*23.),.35*sin(uWind*3.7+position.z*27.),cos(uWind*.9+position.y*1.7)+.4*sin(uWind*4.9+position.z*29.));'); }; m.customProgramCacheKey = () => 'leaves'; m.defines = { ...m.defines, USE_UV: '' }; }

export function buildWorld(scene, light) {
  const before = scene.children.length;
  const S = buildSheets(), SIZE = 2048, L = layout(S, SIZE), H = Math.floor((L.used + 7) / 4) * 4, by = {};
  S.forEach((s, i) => {
    const k = (s.street ? 's_' : s.wing ? 'w_' : '') + s.m, g = by[k] ??= { P: [], N: [], U: [], V: [], I: [], s }, r = L[i], rep = MATS[s.m][4], w = s.nu + 1, F = s.leaves, base = g.P.length / 3, e = 1e-3; if (F) { leaves(g, F, r, base, SIZE, H); return; }
    for (let j = 0; j <= s.nv; j++) for (let q = 0; q <= s.nu; q++) {
      const u = q / s.nu, v = j / s.nv, p = s.f(u, v), uu = clamp(u, e, 1 - e), vv = clamp(v, e, 1 - e), a = s.f(uu + e, vv), b = s.f(uu - e, vv), c = s.f(uu, vv + e), d = s.f(uu, vv - e), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1;
      g.P.push(p[0], p[1], p[2]); g.N.push(n[0] / l, n[1] / l, n[2] / l); const al = s.m === 'wood' || s.m === 'dark' ? s.w > s.h : false, U = u * s.w / rep + (i * .37) % 1, V = v * s.h / rep + (i * .61) % 1; g.U.push(al ? V : U, al ? U : V); g.V.push((r.x + u * (r.w - 1) + .5) / SIZE, (r.y + v * (r.h - 1) + .5) / H);
    }
    for (let j = 0; j < s.nv; j++) for (let q = 0; q < s.nu; q++) { const a = base + j * w + q; g.I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  });
  const G = new THREE.Group(), wing = new THREE.Group(); wing.name = 'wing'; G.add(wing); // the hall and its rooms, drawn only when they can be seen
  for (const k in by) {
    const g = by[k], name = k.replace(/^[sw]_/, ''), [col, rough, metal, tex, rep] = MATS[name], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.U, 2)); geo.setAttribute('uv1', new THREE.Float32BufferAttribute(g.V, 2)); geo.setIndex(g.I);
    const o = { sun: k[0] === 's' && k[1] === '_' };
    if (name === 'leaf' || name === 'velvet' || name === 'linen') o.side = THREE.DoubleSide; if (k === 's_black') Object.assign(o, { roughness: .12, color: '#0c0f12' });
    const m = made([col, rough, metal, tex, rep], light, o); if (name === 'floor' && m.map) { m.map.rotation = m.normalMap.rotation = Math.PI / 4; m.map.repeat.set(.5, .5); m.normalMap.repeat.set(.5, .5); }
    if (g.C) { geo.setAttribute('color', new THREE.Float32BufferAttribute(g.C, 3)); m.color.set('#ffffff'); m.vertexColors = true; m.side = THREE.DoubleSide; m.envMapIntensity = .6; breeze(m); }
    const mesh = new THREE.Mesh(geo, m); mesh.name = k; mesh.matrixAutoUpdate = false; (k[0] === 'w' && k[1] === '_' ? wing : G).add(mesh);
  }
  scene.add(G);
  // the sky, and glass in the windows
  const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ float y=normalize(d).y; gl_FragColor=vec4(mix(vec3(3.4,3.5,3.4),vec3(.75,1.45,2.9),pow(clamp(y,0.,1.),.55)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.position.y = -2; sky.name = 'sky'; scene.add(sky);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#eef4f2', transparent: true, opacity: .07, roughness: .02, metalness: 0, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: .5 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 2.22), glass); p.position.set(s * 3.125, 1.61, 7.16); scene.add(p); }
  { const [a, b, c, d] = FIT.win, p = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c), glass); p.position.set(FIT.x0 - .17, (c + d) / 2, (a + b) / 2); p.rotation.y = Math.PI / 2; scene.add(p); }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .34), glass); top.position.set(0, 2.55, 7.16); scene.add(top);
  // shop name, gilded on the fascia
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const x = c.getContext('2d'); x.font = '500 168px "Bodoni 72","Didot","Playfair Display",Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; const word = 'TAMARIND ROW'; let wd = 0; for (const ch of word) wd += x.measureText(ch).width + 26; let px = 1024 - wd / 2; for (const ch of word) { const w = x.measureText(ch).width; x.fillText(ch, px + w / 2, 134); px += w + 26; } const st = new THREE.CanvasTexture(c); st.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, .7), new THREE.MeshStandardMaterial({ color: '#d9ab5c', metalness: .85, roughness: .32, alphaMap: st, transparent: true, emissive: '#8a5f22', emissiveIntensity: .9 })); sign.position.set(0, 3.36, 7.327); scene.add(sign);
  // doors
  const doors = [-1, 1].map(s => { const g = new THREE.Group(), br = new THREE.MeshStandardMaterial({ color: '#b98d4a', metalness: 1, roughness: .32, envMapIntensity: 1.2 }), b = (w, h, d, X, Y, Z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), br); m.position.set(X, Y, Z); g.add(m); }, W = .79, T = 2.33; b(.045, T, .045, -s * .0225, T / 2, 0); b(.045, T, .045, -s * (W - .0225), T / 2, 0); b(W, .05, .045, -s * W / 2, T - .025, 0); b(W, .2, .045, -s * W / 2, .1, 0); for (const z of [-.055, .055]) { const h = new THREE.Mesh(new THREE.CapsuleGeometry(.013, .5, 4, 12), br); h.position.set(-s * (W - .1), 1.1, z); g.add(h); } const p = new THREE.Mesh(new THREE.PlaneGeometry(W - .08, T - .24), glass); p.position.set(-s * W / 2, .2 + (T - .24) / 2, 0); g.add(p); g.position.set(s * .8, 0, 7.16); scene.add(g); return { g, s, a: 0 }; });
  return { G, wing, doors, glass, all: scene.children.slice(before) };
}
