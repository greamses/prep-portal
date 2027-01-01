// How a boxer moves: the trunk turns into every punch, the head slips, ducks and sways back, the knees never lock, and the feet step (shared/feet.js).
// The same for you and for the one you box with. Left is +x, ahead is +z, from the floor up.
import * as THREE from 'three';
import { Feet } from '../shared/feet.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const m4 = new THREE.Matrix4();
// when a punch lands, and when the hand is home again
export const FLY = { straight: [0, .1, .32], hook: [.07, .18, .42], upper: [.08, .18, .42], body: [0, .13, .38] };
const out_ = (kind, t) => { const [, h, e] = FLY[kind]; return smooth(0, h, t) * (1 - smooth(h + .04, e, t)); }, back = (kind, t) => { const h = FLY[kind][1]; return smooth(0, h * .45, t) * (1 - smooth(h * .45, h, t)); };
const DODGE = .5, lean = t => smooth(0, .09, t) * (1 - smooth(.3, DODGE, t));
export class Fighter {
  constructor() { Object.assign(this, { feet: new Feet(), tw: -.3, sway: 0, bend: .12, sink: .07, dodge: null, hop: -1, up: 0, air: 0, t: Math.random() * 9, down: 0, hurt: 0, hurtS: 1, slipped: 9, arms: [null, null] }); }
  evade(k) { if (this.dodge && this.dodge.t < .3 || this.hop >= 0 || this.down > 0) return false; this.dodge = { k, t: 0 }; return true; }
  jump() { if (this.hop >= 0 || this.down > 0) return false; this.hop = 0; this.dodge = null; return true; }
  // does a punch of this kind go past?
  safe(kind) { if (this.up > .1 && kind !== 'upper') return true; const d = this.dodge; if (!d || lean(d.t) < .45) return false; return kind === 'body' ? d.k === 'b' : kind === 'hook' ? d.k === 'd' || d.k === 'b' : kind === 'upper' ? d.k !== 'd' : true; }
  tick(dt, fly, o = {}) { this.t += dt; this.slipped += dt; let tw = -.34, bend = .13, sink = .07 + .011 * Math.sin(this.t * 8.6), sway = .012 * Math.sin(this.t * 4.3);
    for (const i of [0, 1]) { const f = fly[i]; if (!f) continue; const k = f.kind, q = out_(k, f.t), w = back(k, f.t); if (i) tw += q * (k === 'hook' ? 1.12 : k === 'upper' ? .8 : .9) - w * .16; else tw += -q * (k === 'hook' ? .62 : k === 'upper' ? .34 : .24) + w * (k === 'hook' ? .34 : .05); if (k === 'body') { bend += .3 * q; sink += .15 * q; } if (k === 'upper') sink += .1 * w - .03 * q; if (k === 'straight' || k === 'hook') bend += .05 * q; sway += (i ? .03 : -.02) * q; }
    if (this.dodge) { const d = this.dodge; d.t += dt; const e = lean(d.t); if (d.k === 'l') { sway += .19 * e; bend += .17 * e; tw += .2 * e; sink += .06 * e; } else if (d.k === 'r') { sway -= .19 * e; bend += .17 * e; tw -= .2 * e; sink += .06 * e; } else if (d.k === 'd') { bend += .36 * e; sink += .25 * e; } else { bend -= .33 * e; sink += .05 * e; } if (d.t > DODGE) this.dodge = null; }
    if (this.hop >= 0) { this.hop += dt; const T = .46, q = clamp(this.hop / T); this.up = .36 * 4 * q * (1 - q); this.air = smooth(0, .25, q) * (1 - smooth(.7, 1, q)); if (this.hop > T) { this.hop = -1; this.up = this.air = 0; this.land = 1; } } if (this.land > 0) { sink += .13 * this.land; this.land = Math.max(0, this.land - dt * 5); }
    this.hurt *= Math.exp(-dt * 6); bend -= .2 * this.hurt; tw += .4 * this.hurt * this.hurtS; if (o.tired) { bend += .12; sink += .03; }
    const fall = this.down > 0 ? smooth(0, .35, this.fell = (this.fell || 0) + dt) : (this.fell = 0); if (fall) { bend = lerp(bend, 1.02, fall); sink = lerp(sink, .47, fall); tw = lerp(tw, .1, fall); }
    const k = 1 - Math.exp(-dt * 27), z = o.small ? .82 : 1; this.tw += (tw - this.tw) * k; this.bend += (bend - this.bend) * k; this.sway += (sway * z - this.sway) * k; this.sink += (sink * z - this.sink) * k; this.small = !!o.small; }
  // from the trunk's own space, in which the arms are laid, to where things are, and back; dir: for a direction
  fro(B, p, dir) { const c = Math.cos(this.tw), n = Math.sin(this.tw), h = B.hipY + .02, b = this.bend, x = p.x * c + p.z * n + (dir ? 0 : this.sway * .9), z = p.z * c - p.x * n, y = p.y - (dir ? 0 : h); return p.set(x, y * Math.cos(b) - z * Math.sin(b) + (dir ? 0 : h), y * Math.sin(b) + z * Math.cos(b)); }
  to(B, p, dir) { const h = B.hipY + .02, b = -this.bend, y0 = p.y - (dir ? 0 : h), y = y0 * Math.cos(b) - p.z * Math.sin(b), z = y0 * Math.sin(b) + p.z * Math.cos(b), x = p.x - (dir ? 0 : this.sway * .9), c = Math.cos(-this.tw), n = Math.sin(-this.tw); return p.set(x * c + z * n, y + (dir ? 0 : h), z * c - x * n); }
  // q: where a glove should be in the room, and which way it points; w: 1 a fist on its way, 0 held up in front of the trunk
  lay(B, i, q, w, dt, k = 60) { const a = q.p.clone(), f = q.f.clone(), n = q.n.clone(), un = v => { const c = Math.cos(-this.tw * .7), s = Math.sin(-this.tw * .7); return v.set(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }; un(a); un(f); un(n); if (w > 0) { a.lerp(this.to(B, q.p.clone()), w); f.lerp(this.to(B, q.f.clone(), 1), w); n.lerp(this.to(B, q.n.clone(), 1), w); } const A = this.arms[i]; if (!A) this.arms[i] = { p: a, f, n }; else { const e = 1 - Math.exp(-dt * k); A.p.lerp(a, e); A.f.lerp(f, e); A.n.lerp(n, e); } const g = this.arms[i], bow = (v, dir) => { const h = dir ? 0 : B.hipY + .02, y = v.y - h, b = this.bend; return v.set(v.x, y * Math.cos(b) - v.z * Math.sin(b) + h, y * Math.sin(b) + v.z * Math.cos(b)); };
    return Object.assign(bow(g.p.clone()), { fingers: bow(g.f.clone(), 1).normalize(), palm: bow(g.n.clone(), 1) }); }
  // what the legs and the trunk do; P: where you stand, fy: which way you face
  act(B, dt, P, fy, foot) { const s = this.small ? .74 : 1, fall = this.down > 0 ? 1 : 0; return this.feet.run(B, dt, P, fy, { wide: (foot || .095) * .55 + .068 * s, stag: .165 * s, sink: this.sink, lift: .04, quick: .125, air: this.air, heel: [.06 + fall * .3, .36 + fall * .5], bend: this.bend }); }
  after(U) { U.uTwist.value = this.tw; U.uBody.value.set(this.sway * .25, 0, this.tw * .3, this.sway * .9); U.uStep.value.y = 0; U.uHead.value.z = -this.bend * .55 - this.hurt * .45; }
  // the leather, on the ends of the arms. root: what the figure stands in, o: where the gloves' own space begins
  leather(B, U, group, hands, o, floor = 0) { const S = U.uSh.value, wy = U.uFist.value.y + .052 * B.H, L = (S.y - wy) * .992; for (const i of [0, 1]) { const g = hands[i], A = this.arms[i]; if (!g || !A) continue; const F = A.f.clone().normalize(), N = A.n.clone().addScaledVector(F, -A.n.dot(F)).normalize(), sh = V(i ? -S.x : S.x, S.y, S.z), w = A.p.clone().addScaledVector(F, -.034 * B.H).addScaledVector(N, -.012).sub(sh), l = w.length(); if (l > L) w.multiplyScalar(L / l); w.add(sh); this.fro(B, w); this.fro(B, F, 1).normalize(); this.fro(B, N, 1).normalize(); m4.makeBasis(V().crossVectors(F, N), F, N); g.quaternion.setFromRotationMatrix(m4).premultiply(group.quaternion); g.position.copy(group.localToWorld(w)).sub(o); g.scale.setScalar(clamp(B.H / 1.72, .78, 1.02)); g.visible = true; } }
  // how far the eyes have moved from where they are when you stand straight
  eyes(B, e) { const p = this.fro(B, V(0, e, .04)), q = p.sub(V(0, e, .04)); q.y -= this.sink; return q; }
}
// what comes next when a finger runs from one glove to the other
export const COMBOS = [[[0, 'straight'], [1, 'straight'], [0, 'hook']], [[1, 'straight'], [0, 'hook'], [1, 'upper']]], MORE = [[1, 'upper'], [0, 'hook'], [1, 'straight'], [0, 'body']];
export const BOOK = [[[0, 'straight']], [[0, 'straight'], [1, 'straight']], [[0, 'straight'], [0, 'straight']], [[0, 'straight'], [1, 'straight'], [0, 'hook']], [[0, 'body'], [1, 'straight']], [[0, 'straight'], [1, 'body'], [0, 'hook']], [[1, 'upper'], [0, 'hook']], [[0, 'straight'], [1, 'straight'], [0, 'hook'], [1, 'straight']]];
