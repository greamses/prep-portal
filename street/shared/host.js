// One street, several shops. Each shop is a place of its own, with its own things in it; this keeps the screen, the sun, the lane and you,
// and hands you over as you walk from one to the next. You never see it happen: the lane is the same lane on both sides.
import { makeATM } from './atm.js';
import { makeTalk } from './talk.js';
import { startPhone } from './phone.js';
import * as THREE from 'three';
import { usePainter, LITE } from './matter.js';
import { PHONE, lighter } from './power.js';
import { AT, LANE, stay, open } from './street.js';
import { buildStreet, sky } from './view.js';
import { wind } from './trees.js';
import { SKY } from '../park/things.js';
import { music } from './music.js';
import { Film } from './film.js';
import { Air } from './air.js';
import { wait, waiting, card } from './hud.js';
const SKYROOT = SKY.root, canvas = document.getElementById('shop'), CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.25 : PHONE ? 1.6 : 2)); R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = !LITE; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.xr.enabled = true; R.xr.setFramebufferScaleFactor(LITE ? .9 : 1); usePainter(R);
const film = new Film(R), EYE0 = new THREE.Vector3(), EYE1 = new THREE.Vector3();
export const load = (u, f) => new THREE.TextureLoader().loadAsync(u).then(t => { t.colorSpace = THREE.SRGBColorSpace; f(t); return t; }), lightmap = t => { t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.channel = 1; };
let up; const lane = load(new URL('../assets/street.webp?v=6429a93922', import.meta.url).href, lightmap).then(buildStreet);
// the same shape seen again elsewhere: nothing is copied, and what moves in one moves in the other
const again = o => { let c; if (o.isInstancedMesh) { c = new THREE.InstancedMesh(o.geometry, o.material, 0); c.instanceMatrix = o.instanceMatrix; c.instanceColor = o.instanceColor; c.count = o.count; c.boundingSphere = o.boundingSphere; } else if (o.isMesh) c = new THREE.Mesh(o.userData.flat || o.geometry, o.material); else c = new THREE.Group(); c.name = o.name; c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.matrix.copy(o.matrix); c.matrixAutoUpdate = o.matrixAutoUpdate; c.frustumCulled = o.frustumCulled; c.renderOrder = o.renderOrder; for (const q of o.children) c.add(again(q)); return c; };
// narrow leaves without their fold: half the triangles, and nobody can tell from across the lane or on a small screen
const flat = g => { const I = g.index, n = I.count, J = []; for (let i = 0; i < n;) { const q = k => I.getX(i + k); if (i + 12 <= n && q(0) === q(3) && q(8) === q(11) && q(1) === q(7) && q(2) === q(6)) { J.push(q(0), q(4), q(2), q(6), q(10), q(8)); i += 12; } else { J.push(q(0), q(1), q(2)); i += 3; } } const f = new THREE.BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(J); return f; };
// on a phone a place is only worked out when you walk up to it
const asked = {}, asks = {}; for (const k of ['toys', 'park', 'home']) asked[k] = new Promise(r => { asks[k] = r; });
// too slow? then a slightly coarser picture, step by step
let last = 0, late = 0, seen = 0; const ease = () => { const n = performance.now(), d = n - last; last = n; if (d > 400 || R.xr.isPresenting || waiting()) return; late += (d - late) * .05; if (++seen > 45 && late > 36 && R.getPixelRatio() > .75) { R.setPixelRatio(Math.max(.75, R.getPixelRatio() - .17)); seen = 0; } else if (!LITE && seen > 200 && late > 42) { seen = 0; lighter('slow'); } };
// a phone that runs out of room for pictures starts again, lighter
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lighter('room'); wait('the street again'); try { const [n, at] = JSON.parse(sessionStorage.getItem('again') || '[0,0]') || [0, 0], k = Date.now() - at > 12e4 ? 0 : n; if (k < 3) { sessionStorage.setItem('again', JSON.stringify([k + 1, Date.now()])); setTimeout(() => location.reload(), 900); } } catch {} });
export const HOST = {
  card, need: k => PHONE ? asked[k] /* a headset builds everything at once: a waiting picture cannot be shown inside it */ : Promise.resolve(), ready: (s, c) => film.ready(s, c),
  // walking faster: the stick pushed all the way, a long slide, or Shift
  hurry: 0, pace(dt, slide = 0) { const S = HOST.stick, K = HOST.keys, far = v => Math.min(1, Math.max(0, v)), on = K.ShiftLeft || K.ShiftRight ? 1 : Math.max(S.on ? far((Math.hypot(S.x, S.y) - .7) / .28) : 0, far((slide - .8) / .6)) /* a little is a stroll, all the way is a fast walk */; HOST.hurry += (on - HOST.hurry) * (1 - Math.exp(-dt * (on > HOST.hurry ? 2.6 : 4))); if (HOST.hurry < .01) HOST.hurry = 0; return 1 + .75 * HOST.hurry; },
  now: 'boutique', shops: {}, keys: {}, ptr: new Map(), stick: { on: false, x: 0, y: 0, id: null }, src: [], person: null, opened: new Promise(r => { up = r; }), begin: () => up(),
  // a shop only hears you while you are in it
  on(who, el, type, fn, o) { el.addEventListener(type, e => { if (HOST.now === who) fn(e); }, o); },
  hand(i, c, fn) { c.addEventListener('connected', fn); if (HOST.src[i]) fn({ data: HOST.src[i] }); },
  // the lane, and the other shops as they look from outside: the same shapes, not copies
  fronts: {}, scenes: {}, async scene(who, scene, made) { const [ox, oz] = AT[who], g = HOST.scenes[who] = { scene, lane: null, twins: {} }; for (const m of made) m.traverse(o => { if (o.name === 's_foliage') { o.userData.flat = flat(o.geometry); if (LITE) o.geometry = o.userData.flat; } }); HOST.fronts[who] = made.filter(o => o.name !== 'sky' && !o.isLight); const l = await lane; g.lane = again(l); g.lane.position.set(-ox, 0, -oz); g.lane.updateMatrixWorld(true); scene.add(g.lane); HOST.meet(); },
  meet() { for (const a in HOST.scenes) for (const b in HOST.fronts) if (a !== b && !HOST.scenes[a].twins[b]) { const t = HOST.scenes[a].twins[b] = new THREE.Group(); for (const o of HOST.fronts[b]) t.add(again(o)); t.traverse(o => { if (o.name === 'wing') o.visible = false; }); t.position.set(AT[b][0] - AT[a][0], 0, AT[b][1] - AT[a][1]); HOST.scenes[a].scene.add(t); } },
  // what stands in a shop's windows, as you last saw it
  dress(who, things) { for (const a in HOST.scenes) { const t = HOST.scenes[a].twins[who]; if (!t) continue; if (t.goods) t.remove(t.goods); t.goods = new THREE.Group(); for (const o of things) { t.goods.add(again(o)); } t.add(t.goods); } },
  // the park is one thing, and stands in whichever place you look from
  sky, park: null, lend(who) { const K = HOST.park, s = HOST.scenes[who]; if (!K || !s || K.root.parent === s.scene) return; s.scene.add(K.root); K.root.position.set(AT.park[0] - AT[who][0], 0, AT.park[1] - AT[who][1]); K.root.updateMatrixWorld(true); SKYROOT.value.copy(K.root.position); },
  // only what can be seen is drawn
  view(who, P, deep) { const g = HOST.scenes[who], z = P.z + AT[who][1], K = HOST.park; if (K) { K.root.visible = !deep; if (K.beyond) K.beyond.visible = who === 'park'; K.low.visible = who === 'park' || who === 'home' && (P.y || 0) > 1.5 || z > 8.4 && P.x + AT[who][0] > -9; } if (!g || !g.lane) return; g.lane.visible = !deep; if (g.ring === undefined) { g.ring = []; g.lane.traverse(o => { if (o.name === 'ring') g.ring.push(o); }); } for (const o of g.ring) o.visible = who !== 'park' || !K || !K.beyond; for (const b in g.twins) g.twins[b].visible = !deep && z > 5.4; },
  out: z => { const t = Math.min(1, Math.max(0, (z - 6.9) / 1.6)); return t * t * (3 - 2 * t); }, // 0 in a shop, 1 in the sun
  stay: (who, p) => { stay(p, AT[who]); const other = who === 'boutique' ? p.x < -8.6 : p.x + AT[who][0] > -6.3; if (other) p.z = Math.max(p.z, LANE.z0 + .42 - AT[who][1]); },
  open: (who, q) => open(q.x + AT[who][0], q.z + AT[who][1]),
  after(who, P, now) { if (!CALM) wind.value = now / 1000; const x = P.x + AT[who][0], z = P.z + AT[who][1]; if (HOST.park && who !== 'park') { HOST.lend(who); HOST.park.run(Math.min(.05, Math.max(.001, (now - (HOST.t || now)) / 1000)), { x, z }); } HOST.t = now; if (z < LANE.z0 + .25) { if (who !== 'park') wait(null); return; } const to = who === 'park' ? z < 19.6 ? 'boutique' : who : who === 'home' ? z < 19.4 ? HOST.shops.toys && HOST.shops.toys.ready ? 'toys' : 'boutique' : who : z > 19.8 && x < -5 ? 'home' : z > 20.1 ? 'park' : x < LANE.turn - .3 ? 'toys' : x > LANE.turn + .3 ? 'boutique' : who, B = HOST.shops[to]; { // you have come to a place that is still being drawn
      const den = who !== 'park' && who !== 'home' && !(HOST.shops.home && HOST.shops.home.ready) && Math.abs(x + 12.5) < 1.6 && z > (LITE || PHONE ? 15.6 : 17); if (den) asks.home(); const far = who !== 'park' && who !== 'home' && !(HOST.shops.park && HOST.shops.park.ready) && z > (LITE || PHONE ? 15.6 : 17.4) && x > LANE.arch[0] - .6 && x < LANE.arch[1] + .6, toy = who === 'boutique' && !(HOST.shops.toys && HOST.shops.toys.ready) && Math.abs(x + 14) < 2.6 && z < (LITE || PHONE ? 10.8 : 9.2); if (far) asks.park(); if (toy) asks.toys(); if (who !== 'park' && who !== 'home') wait(den ? 'the house' : far ? 'the park' : toy ? 'the toy shop' : null); }
    if (to === who || !B || !B.ready) return;
    const s = HOST.shops[who].give(), dx = AT[who][0] - AT[to][0], dz = AT[who][1] - AT[to][1]; for (const v of [s.at, s.focus]) if (v) { v.x += dx; v.z += dz; } for (const p of HOST.ptr.values()) { clearTimeout(p.wait); clearTimeout(p.lift); Object.assign(p, { f: null, held: false, own: false, carry: false, raised: false, fresh: false, you: 0, turn: undefined, play: undefined, none: false, trail: [] }); } HOST.now = to; B.take(s); },
  // what you hear where you stand: a shop's own music inside it, the lane's outside, the park's behind the arch
  hear(who, p, dt, inside, yaw = 0) { const x = p.x + AT[who][0], z = who === 'home' ? 17 : p.z + AT[who][1], O = HOST.organ && !inside ? HOST.organ(x, z, yaw) : [0, 0], [organ, pan] = O, o = inside ? 0 : 1, kids = who === 'boutique' && inside && x > 6.1 && x < 13.7 && z > 0 ? 1 : 0, k = Math.min(1, Math.max(0, (z - 17.4) / 3)) /* each place has its own tune, heard only inside it; on the street there is none, just the birds and the air */; music.mix({ boutique: who === 'boutique' && inside && !kids ? 1 : 0, toys: kids ? .9 : who === 'toys' && inside ? 1 : 0, park: o * k * (1 - organ) * .8, waltz: k * organ }, dt, pan); }, music,
  draw(scene, cam, dt = .016, closer = null) { ease(); if (HOST.drone) HOST.drone.run(scene, cam, dt, HOST.now); atm.run(scene, cam, dt, HOST.now); talk.run(cam, dt); if (atm.closer.k || atm.closer.on) closer = atm.closer; if (talk.closer.k || talk.closer.on) closer = talk.closer; const seeMe = closer === talk.closer ? talk.clear() : atm.clear(), back = closer ? closer.bend(cam, dt, R.xr.isPresenting) : null; { const e = cam.getWorldPosition(EYE0), z = e.z + AT[HOST.now][1], k = closer && closer.k && closer.o && !R.xr.isPresenting ? closer.k : 0, out = HOST.now === 'park' || HOST.now === 'home' ? (HOST.under || 0) > .5 ? .15 : 1 : HOST.out(z); air.run(scene, e, dt, HOST.now, (HOST.now === 'park' || HOST.now === 'home') && HOST.under ? 0 : out); film.draw(scene, cam, dt, { out, close: k * k * (3 - 2 * k), focus: k ? e.distanceTo(closer.o.getWorldPosition(EYE1)) : 1, polish: HOST.now === 'park' ? 0 : HOST.now === 'home' ? (HOST.under ? .5 : 0) : (1 - out) * .9 }); } if (back) back(); seeMe(); }, film,
  start() { let n = 0, bad = 0; R.setAnimationLoop(t => { if (waiting() && ++n % 8) return; try { HOST.shops[HOST.now].frame(t); bad = 0; } catch (e) { /* one step gone wrong must never stop the street */ if (bad++ < 3) console.error('step', e); if (bad === 40 && HOST.closet) try { HOST.closet.end(); } catch {} } }); },
};
for (const i of [0, 1]) { const c = R.xr.getController(i); c.addEventListener('connected', e => { HOST.src[i] = e.data; }); c.addEventListener('disconnected', () => { HOST.src[i] = null; }); }
const air = HOST.air = new Air(HOST), atm = HOST.atm = makeATM(HOST, R), talk = HOST.talk = makeTalk(HOST); startPhone(HOST);
