// A few other people in the park. They stroll, stop to look at the rides, and walk round you.
import { casts } from '../shared/shadow.js';
import * as THREE from 'three';
import { HOST } from '../shared/host.js';
import { fingersAt, another, SLIT } from '../boutique/pose.js';
import { ROUND, DODGE, SOLID } from './world.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), lerp = (a, b, t) => a + (b - a) * t;
// where they go: points of a round walk; a third number is how long they stand there, the fourth and fifth what they look at
export const WALKS = [
  [[-4.6, -14.4, 7, ROUND.x, ROUND.z], [1.6, -11.6], [2.2, -8, 6, DODGE.x0 + 4, -9], [1.8, -3.6], [-1.2, -1.2, 6, -3, 12], [-6.6, -1.2], [-9.9, -3.2], [-10.35, -6.4], [-10, -9.2], [-9, -13.4]],
  [[4.2, -10.6, 9, DODGE.x0 + 5, -9], [4.3, -14.4], [2.2, -16.3], [1.6, -18.6, 6, 9, -17.7], [-3.6, -18.4], [-9, -14.4, 5, ROUND.x, ROUND.z], [-3.6, -13.6], [-.6, -12.8], [2, -12.7], [3.8, -12.2]],
  [[-2.6, 1.6, 9, -3, 12], [-6.4, 5.2, 5, -3, 12], [-9.8, 2.2], [-8.4, -1.1], [-2.6, -1.4], [2.4, -1.8, 6, 10, 3], [-.2, -.3]],
];
export const LOOK = { woman: [['breton', 0], ['pleat', 0], ['sneak', 0]], man: [['shirt', 1], ['jean', 0], ['sneak', 0]], girl: [['kdress', 0], ['sneak', 0]], boy: [['ktee', 1], ['kjean', 2], ['hightop', 1], ['cap', 1]] };
// gives a dressed person joints of their own
export function cast(q) { const P = another(), { group, B } = q; P.bendy(group); group.rotation.order = 'YXZ'; group.traverse(o => { o.castShadow = false; o.layers.set(0); if (o.isMesh) { o.frustumCulled = true; if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); } });
  { const m = group.children[0].children[0].geometry, p = m.attributes.position, a = m.attributes.aArm; let low = 9, x = 0, c = 0; for (let i = 0; i < p.count; i++) if (a.getX(i) > .9) low = Math.min(low, p.getY(i)); const l = .058 * B.H, y0 = low + l; for (let i = 0; i < p.count; i++) if (a.getX(i) > .9 && p.getX(i) > 0 && Math.abs(p.getY(i) - y0) < .012) { x += p.getX(i); c++; } P.U.uFist.value.set(x / c, y0, fingersAt(p, a, y0) - x / c, l); P.U.uHead.value.set(B.Y(.868), B.cz(B.Y(.86)), 0, 0); P.U.uCurl.value.set(.22, .22); P.U.uTuck.value = 0; P.U.uLid.value = 0; if (q.split) P.U.uSplit.value = q.split; } { const k = q.who || group.userData.who; if (SLIT[k]) P.U.uMouth.value.set(SLIT[k] * B.H, 0, B.H, 0); } group.userData.sole = q.sole || 0; casts(group, P.U, B.H); return P; }
// dressed to ride
export const RIDE = { woman: [['shirt', 0], ['jean', 0], ['sneak', 0]], man: [['shirt', 1], ['jean', 0], ['sneak', 0]] };
export async function folk(park, keepOut, lite, you) {
  const all = ['woman', 'boy', 'man', 'girl'].filter(k => k !== you), L = [], keep = p => { for (const w of L) { const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz); if (d < .42 && d > 1e-3) { p.x = w.x + dx / d * .42; p.z = w.z + dz / d * .42; } } };
  const add = async (k, walk, start, side = null) => { const q = await HOST.stranger(k, LOOK[k]), P = cast(q), { group } = q;
    const at = WALKS[walk][start], w = { k, q, P, x: at[0], z: at[1], a: 0, v: 0, i: start, walk, wait: 0, wink: 2, pace: k === 'woman' ? .92 : k === 'man' ? .98 : .8, side, far: 0 }; if (side) { w.x = side.x + .6; w.z = side.z; } w.a = 0; park.low.add(group); L.push(w); return w; };
  await add(all[0], 0, 0); await new Promise(r => setTimeout(r, 40)); await add(all[1], 2, 0); if (!lite) { await new Promise(r => setTimeout(r, 40)); await add(all[2], 1, 0); }
  return { list: L, keep, run(dt, me, park) { for (const w of L) { const far = Math.hypot(me.x - w.x, me.z - w.z); w.q.group.visible = far < 46; if (far > 46) continue; w.skip = (w.skip || 0) + dt; if (far > 16 && (w.odd = !w.odd)) continue; const d = Math.min(.1, w.skip); w.skip = 0; const W = WALKS[w.walk], g = W[w.i]; let go = 0, face = w.a, tx = g[0] - w.x, tz = g[1] - w.z, l = Math.hypot(tx, tz);
      if (w.talk) { face = Math.atan2(me.x - w.x, me.z - w.z); } else if (w.wait > 0) { w.wait -= d; face = Math.atan2(g[3] - w.x, g[4] - w.z); if (w.wait <= 0) w.i = (w.i + 1) % W.length; } else if (l < (g[2] ? .25 : .7)) { if (g[2]) w.wait = g[2] * (.7 + Math.random() * .8); else w.i = (w.i + 1) % W.length; } else { face = Math.atan2(tx, tz); go = w.pace; const mx = me.x - w.x, mz = me.z - w.z, ah = mx * Math.sin(w.a) + mz * Math.cos(w.a), si = mx * Math.cos(w.a) - mz * Math.sin(w.a); if (far < 1.8 && ah > 0) { face += (si > 0 ? -1 : 1) * .9 * (1 - far / 1.8); if (far < .75 && Math.abs(si) < .5) go = 0; } }
      const e = turn(face - w.a); w.a += Math.sign(e) * Math.min(Math.abs(e), (1 - Math.exp(-d * 3.4)) * Math.abs(e), 2.2 * d); w.v += (go * Math.max(.15, Math.cos(e)) - w.v) * (1 - Math.exp(-d * 3.2)); const ox = w.x, oz = w.z, p = { x: w.x + Math.sin(w.a) * w.v * d, z: w.z + Math.cos(w.a) * w.v * d }; const list = L.splice(0); keepOut(p); L.push(...list); w.x = p.x; w.z = p.z;
      const gone = (w.x - ox) * Math.sin(w.a) + (w.z - oz) * Math.cos(w.a), G = w.q.group; w.wink -= d; if (w.wink < 0) w.wink = 2 + Math.random() * 3.5; w.P.U.uLid.value = w.wink < .16 ? Math.sin(w.wink / .16 * Math.PI) : 0; w.P.U.uHead.value.z = lerp(w.P.U.uHead.value.z, w.wait > 0 && g[4] > 5 ? -.28 : 0, 1 - Math.exp(-d * 2)); const drop = w.P.walk(w.q.B, d, gone, 0, [null, null]); G.position.set(w.x, w.q.sole - drop, w.z); G.rotation.y = w.a; } } };
}
