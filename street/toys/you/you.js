// You, on this street: a whole dressed person, seen through your own eyes or from outside. Every building uses this file.
import * as THREE from 'three';
import { POSE, bendy, walk, legTo, handAt, beat } from '../../boutique/pose.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, round = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- who ---------- */
let who = null;
export const chosen = woken => new Promise(ok => { const B = document.querySelectorAll('#who button'), pick = k => { if (who) return; who = k; document.body.classList.add('chosen'); for (const b of B) b.setAttribute('aria-pressed', b.dataset.you === k); ok(k); }; for (const b of B) b.addEventListener('click', () => { woken(); pick(b.dataset.you); }); const q = new URLSearchParams(location.search).get('you'); if (/^(wo)?man$/.test(q)) pick(q); else if (window.early) pick(window.early); });

async function person(who, lite) {
  const pic = k => new THREE.TextureLoader().loadAsync(`you/${who}-${k}.webp`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 4 : 8; return t; }), [file, skin, hair, eyes] = await Promise.all([import(`./${who}.js`), pic('skin'), pic('hair'), pic('eyes')]);
  const b = new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(file.default), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), hl = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))); let at = 4 + hl;
  const cols = (n, s, k = 1, O = new Float32Array(n * k)) => { for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < n; i++) { const z = b[at + i] | b[at + n + i] << 8; v += z & 1 ? -(z + 1 >> 1) : z >> 1; O[i * k + c] = v * s; } at += n * 2; } return O; };
  const std = o => lite ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#8a5a48') }), short = who === 'man';
  const mats = { skin: std({ map: skin, roughness: .56, emissive: '#ffffff', emissiveMap: skin, emissiveIntensity: .12 }), hair: new THREE.MeshStandardMaterial({ map: hair, roughness: short ? 1 : .6, envMapIntensity: short ? .5 : 1, side: THREE.DoubleSide, alphaTest: .3, alphaToCoverage: !lite }), eye: new THREE.MeshPhysicalMaterial({ map: eyes, roughness: .18, clearcoat: lite ? 0 : .8, clearcoatRoughness: .05 }), fine: new THREE.MeshStandardMaterial({ map: eyes, transparent: true, depthWrite: false, roughness: .8, side: THREE.DoubleSide }), cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide }) };
  mats.cloth.onBeforeCompile = s => { s.vertexShader = 'attribute float aDeep;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nif(aDeep>0.){ vec4 far=projectionMatrix*vec4(mvPosition.xyz*(1.+aDeep/length(mvPosition.xyz)),1.); gl_Position.z=far.z/far.w*gl_Position.w; }'); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(!gl_FrontFacing) diffuseColor.rgb*=.3;'); }; mats.cloth.customProgramCacheKey = () => 'worn';
  const group = new THREE.Group(); let tone;
  for (const k in h.parts) { const [n, m] = h.parts[k], g = new THREE.BufferGeometry(), P = cols(n, 1 / 12000, 3), set = (a, A, s) => g.setAttribute(a, new THREE.BufferAttribute(A, s)); set('position', P, 3); set('normal', cols(n, 1 / 120, 3), 3); set('uv', cols(n, 1 / 1e4, 2), 2); set('aArm', cols(n, 1 / 255), 1); set('aLid', cols(n, 1e-5, 3), 3); const c = cols(n, 1); g.setIndex(new THREE.BufferAttribute(cols(m * 3, 1, 1, new Uint32Array(m * 3)), 1));
    if (k === 'cloth') { const C = new Float32Array(n * 3), D = new Float32Array(n), pal = h.pal.map(q => new THREE.Color('#' + q[0])), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }; for (let i = 0; i < n; i++) { const q = c[i]; pal[q].toArray(C, i * 3); if (h.pal[q][1]) D[i] = .022 * (1 - sm(...h.under, P[i * 3 + 1])) * sm(.25, .45, P[i * 3 + 1]); } set('color', C, 3); set('aDeep', D, 1); }
    const o = new THREE.Mesh(g, mats[k]); o.renderOrder = k === 'hair' ? 2 : k === 'eye' || k === 'fine' ? 1 : 0; o.layers.mask = 1 << (k === 'skin' || k === 'cloth' ? 7 : 8); o.frustumCulled = false; group.add(o); }
  { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(skin.image, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; tone = `rgb(${d[0]},${d[1]},${d[2]})`; }
  const T = t => y => { const q = clamp(y / h.H, 0, 1) * 80, i = Math.min(79, Math.floor(q)); return lerp(t[i], t[i + 1], q - i); }, Y = f => f * h.H, B = { H: h.H, Y, hipY: h.hip, capY: h.cap, man: h.man, ax: T(h.ax), az: T(h.az), lz: T(h.lz) };
  bendy(group); // where the fingers begin, so that they can close
  { const p = group.children[0].geometry.attributes.position, a = group.children[0].geometry.attributes.aArm; let low = 9, x = 0, c = 0; for (let i = 0; i < p.count; i++) if (a.getX(i) > .9) low = Math.min(low, p.getY(i)); const L = .058 * B.H, y0 = low + L; for (let i = 0; i < p.count; i++) if (a.getX(i) > .9 && p.getX(i) > 0 && Math.abs(p.getY(i) - y0) < .012) { x += p.getX(i); c++; } POSE.uFist.value.set(x / c, y0, 0, L); POSE.uHead.value.x = B.Y(.868); POSE.uHead.value.y = h.neck; }
  return { group, B, sole: h.sole, eye: B.H * .935, tone, hand: V(B.ax(B.Y(.47)) + .03, B.Y(.475), .07) };
}

/* ---------- you ---------- */
// room(q, P): may the outside eye be at q while you stand at P?
export async function become(who, { cam, scene, lite, room }) {
  const p = who.group ? who : await person(who, lite), { group, B } = p, vel = V(), M = { x: 0, z: 0, v: 0 }; group.rotation.order = 'YXZ'; if (group !== who.group) scene.add(group); let last = null, wink = 2, focus = null, two = null;
  const hipH = B.hipY + .02; let foot = 0, count = 0; group.traverse(o => { const q = o.isMesh && o.geometry.attributes.position; if (q) for (let i = 0; i < q.count; i += 3) if (q.getX(i) > 0 && q.getY(i) > .02 && q.getY(i) < .14) { foot += q.getX(i); count++; } }); foot = count ? foot / count : .1;
  const you = { ...p, out: false, dist: 0, fy: 0, v: 0, w: 0, zoom: 1, px: 0, py: 0, vel, arm: (B.capY - B.Y(.47)) * .96,
    step(on, yaw) { you.out = on; you.zoom = 1; you.lens(); if (!on) you.fy = yaw; focus = null; you.dist = 0; },
    // you have weight: you turn as you set off, walk a curve, and take a step to stop. Returns how far the view drifts round behind you
    move(go, dt, free, yaw) { if (you.out) go.clampLength(0, (you.B && you.B.man ? 1.4 : 1.25) * (you.hurry || 1)); const sp = Math.hypot(go.x, go.z); if (!you.out) { vel.lerp(go, 1 - Math.exp(-dt * (sp > .1 ? 5 : 7))); you.v = Math.hypot(vel.x, vel.z); you.w = 0; return 0; }
      you.v += (sp - you.v) * (1 - Math.exp(-dt * (sp > you.v ? 4.5 : 6.5))); const d = sp > .15 ? round(Math.atan2(-go.x, -go.z) - you.fy) : 0; you.w = (you.w + d * 46 * dt) * Math.exp(-dt * 12); you.fy += you.w * dt; const h = you.fy + d * .45, k = you.v * Math.max(.2, Math.cos(d / 2) ** 2); vel.set(-Math.sin(h) * k, 0, -Math.cos(h) * k);
      const q = round(you.fy - yaw); return free && k > .5 && Math.abs(d) < 2 && Math.abs(q) < 2.2 ? q * dt * .8 : 0; },
    get focus() { return focus && focus.clone(); }, arrive(s) { last = null; two = null; focus = s.focus ? V(s.focus.x, s.focus.y, s.focus.z) : null; vel.copy(s.vel); Object.assign(you, { v: s.v, w: s.w, fy: s.fy, out: s.out, dist: s.dist, zoom: 1 }); you.lens(); },
    face(a, dt) { you.fy += round(a - you.fy) * (1 - Math.exp(-dt * 8)); },
    // the outside view follows from behind, and never leaves the room you are in
    camera(P, yaw, pitch, dt, origin) { POSE.uHead.value.w = you.out ? 0 : B.Y(.832); cam.layers[you.out ? 'enable' : 'disable'](8); cam.layers.enable(7); if (!you.out) { you.dist = 0; return; }
      const fresh = you.dist < .1, f = focus ||= V(P.x, 0, P.z), d = V(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), q = V(), x = P.x + Math.cos(yaw) * .22, z = P.z - Math.sin(yaw) * .22, k = Math.hypot(x - f.x, z - f.z) > 1.2 || fresh ? 1 : 1 - Math.exp(-dt * 6.5); f.x += (x - f.x) * k; f.z += (z - f.z) * k; f.y = Math.max(you.eye * .84 + (you.deep || 0), .62); const far = cam.aspect < 1 ? 2.7 : 2.35; let l = .7; for (; l < far; l += .05) { q.copy(f).addScaledVector(d, l + .05); if (!room(q, P) || q.y > 2.9 + (you.deep || 0) || q.y < .25) break; }
      you.dist += (l - you.dist) * (fresh || l < you.dist ? 1 : .08); cam.position.copy(f).addScaledVector(d, you.dist).sub(origin); cam.updateMatrixWorld(true); },
    // your finger on yourself: slide to turn round, pinch to look closer
    touched(r) { const c = group.position; return you.out && !!r.intersectBox(new THREE.Box3(V(c.x - .27, c.y, c.z - .27), V(c.x + .27, c.y + B.H, c.z + .27)), V()); },
    turn(dx) { you.fy += dx * .012; },
    closer(z, x, y) { z = clamp(z, 1, 4); const k = z / you.zoom, mx = x - innerWidth / 2, my = y - innerHeight / 2; you.px = (you.px + mx) * k - mx; you.py = (you.py + my) * k - my; you.zoom = z; you.lens(); },
    lens() { const w = innerWidth, h = innerHeight, z = you.zoom; you.px = clamp(you.px, -w * (z - 1) / 2, w * (z - 1) / 2); you.py = clamp(you.py, -h * (z - 1) / 2, h * (z - 1) / 2); cam.zoom = z; if (z > 1) cam.setViewOffset(w, h, you.px, you.py, w, h); else { cam.clearViewOffset(); cam.updateProjectionMatrix(); } },
    pinch(a, b) { if (!a) { two = null; return; } const d = Math.max(20, Math.hypot(a.lx - b.lx, a.ly - b.ly)), x = (a.lx + b.lx) / 2, y = (a.ly + b.ly) / 2, t = two; if (t) { you.px -= x - t.x; you.py -= y - t.y; you.closer(you.zoom * d / t.d, x, y); } two = { d, x, y }; }, get pinching() { return !!two; },
    settle(dt) { if (you.zoom === 1 || you.out && you.v < .25) return; const k = Math.exp(-dt * 6); you.zoom = 1 + (you.zoom - 1) * k; if (you.zoom < 1.01) you.zoom = 1; you.px *= k; you.py *= k; you.lens(); }, // walk on, and everything is as it was
    shoulder(s) { return group.localToWorld(V(s * (B.ax(B.capY) - .01), B.capY, B.az(B.capY))); },
    within(q, s) { const c = you.shoulder(s), d = q.clone().sub(c), l = d.length(); return l > you.arm ? c.addScaledVector(d, you.arm / l) : q; }, // no further than the arm is long
    out_(q) { return group.localToWorld(q.clone()); }, in_(q) { return group.worldToLocal(q.clone()); },
    stand(P) { const k = you.out ? 0 : .115; group.position.set(P.x + Math.sin(you.fy) * k, p.sole + (you.deep || 0), P.z + Math.cos(you.fy) * k); group.rotation.y = you.fy + Math.PI; group.updateMatrixWorld(true); },
    // reach: where the left and the right hand are, in your own space, or null; curl: how far each hand is closed
    stride(P, dt, reach, curl, pitch) { const l = last || P, dx = P.x - l.x, dz = P.z - l.z, jump = Math.hypot(dx, dz) > .5, f = jump ? 0 : -dx * Math.sin(you.fy) - dz * Math.cos(you.fy), s = jump ? 0 : dx * Math.cos(you.fy) - dz * Math.sin(you.fy); last = { x: P.x, z: P.z };
      const sp = you.out ? you.v : 0, k = 1 - Math.exp(-dt * 6); M.x += (clamp((sp - M.v) / dt * .012 + sp * .018, -.05, .08) - M.x) * k; M.z += (clamp((you.out ? you.w : 0) * sp * .035, -.09, .09) - M.z) * k; M.v = sp; group.rotation.set(M.x, you.fy + Math.PI, M.z); // leaning into a start and into a bend
      const c = POSE.uCurl.value; for (const i of [0, 1]) c.setComponent(i, lerp(c.getComponent(i), curl[i], 1 - Math.exp(-dt * 9))); wink -= dt; if (wink < 0) wink = 2 + Math.random() * 3.5; POSE.uLid.value = wink < .16 ? Math.sin(wink / .16 * Math.PI) : 0; POSE.uHead.value.z = clamp(-pitch * .7, -.4, .5) * (you.out ? .4 : 1);
      group.position.y = p.sole + (you.deep || 0) - walk(B, dt, f, s, reach); group.updateMatrixWorld(true); },
    // on a seat: hips where they are put, legs bent, hands on whatever there is to hold
    sit(at, q, dt, reach, curl, s, pitch) { const c = POSE.uCurl.value; for (const i of [0, 1]) c.setComponent(i, lerp(c.getComponent(i), curl[i], 1 - Math.exp(-dt * 9))); wink -= dt; if (wink < 0) wink = 2 + Math.random() * 3.5; POSE.uLid.value = wink < .16 ? Math.sin(wink / .16 * Math.PI) : 0; POSE.uHead.value.z = clamp(-pitch * .5, -.3, .3) * (you.out ? .3 : 1); walk(B, dt, 0, 0, reach, 1, { legs: [0, 0], bend: s.lean || 0, sit: s }); group.position.copy(at); group.quaternion.copy(q); group.updateMatrixWorld(true); last = null; },
    // climbing: hips and feet are put somewhere, and the legs bend to suit
    hipH, foot, stands: hipH + p.sole,
    climb(m, dt, curl, pitch) { group.quaternion.copy(m.q); group.position.copy(V(0, -hipH, 0).applyQuaternion(m.q)).add(m.hip); group.updateMatrixWorld(true); const L = { hip: [], knee: [], line: [], foot: [] }, ank = B.Y(.047), az = (B.lz ? B.lz(ank) : 0) - .02; for (const i of [0, 1]) { const f = group.worldToLocal(m.feet[i].clone()), [a, n] = legTo(B, f.y + p.sole + ank - hipH, f.z + az); L.hip[i] = a; L.knee[i] = n; L.line[i] = i ? f.x + foot : foot - f.x; L.foot[i] = clamp(-(a + n), -.55, .75); }
      const c = POSE.uCurl.value; for (const i of [0, 1]) c.setComponent(i, lerp(c.getComponent(i), m.hands[i] ? .9 : curl[i], 1 - Math.exp(-dt * 9))); POSE.uLid.value = 0; POSE.uHead.value.z = clamp(-pitch * .4, -.3, .3) - m.bend * .55; walk(B, dt, 0, 0, m.hands.map((h, i) => h ? group.worldToLocal(h.clone()) : curl[i] === 1 ? { loose: 1 } : null), 1, { legs: [0, 0], bend: m.bend, limbs: L }); last = null; },
    // sitting, described the same way
    seated(S, a, H) { const f = V(0, 0, 1).applyQuaternion(S.q), hip = V(0, .095, .01).applyQuaternion(S.q).add(S.p), T = hipH - B.Y(.285), K = B.Y(.285) - B.Y(.047), y = -T * Math.cos(a.hip) - K * Math.cos(a.knee - a.hip), z = T * Math.sin(a.hip) - K * Math.sin(a.knee - a.hip), az = (B.lz ? B.lz(B.Y(.047)) : 0) - .02, put = q => q.applyQuaternion(S.q).add(hip); return { hip, q: S.q.clone(), a: Math.atan2(f.x, f.z), bend: 0, feet: [1, -1].map(s => put(V(s * (foot + a.wide), y - p.sole - B.Y(.047), z - az))), hands: H.map(h => h.loose ? null : put(V(h.x, h.y - hipH, h.z))) }; },
    get eyes() { const b = POSE.uBend.value, y = you.eye - hipH, z = .085; return group.localToWorld(V(0, hipH + y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b))); },
    lookOut(on) { POSE.uHead.value.w = on ? 0 : B.Y(.832); cam.layers[on ? 'enable' : 'disable'](8); cam.layers.enable(7); },
    handAt(i) { return group.localToWorld(handAt(B, i)); }, beat };
  return you;
}
