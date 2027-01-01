// Feet that stand. Each foot stays where it was put down, and is picked up only when the body has moved on from it: quick, short steps
// with the foot nearest to where you are going first, as boxers and footballers move. No foot ever slides.
// B: the body; P: where it stands; fy: which way it faces. Left of it is (-cos fy, sin fy), ahead of it (-sin fy, -cos fy).
import { legTo } from '../boutique/pose.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
export class Feet {
  constructor() { this.f = [null, null]; this.act = { legs: [0, 0], bend: 0, limbs: { hip: [0, 0], knee: [0, 0], foot: [0, 0], line: [0, 0] } }; this.sink = 0; this.still = 0; this.steps = 0; this.v = [0, 0]; }
  lost() { this.f = [null, null]; }
  // o: wide, half the width between the feet; stag, how far the left foot is ahead; sink, how deep the knees are; lift, how high a step goes; quick, seconds for a step; air, 0..1 off the ground;
  // heel, how far each heel is up; bend, the trunk; own: [left, right] a foot led by hand: { x, y, z } from the body, or null; toe: [l, r] the foot pitched by hand
  run(B, dt, P, fy, o) { const c = Math.cos(fy), s = Math.sin(fy), L = this.act.limbs, { wide = .13, stag = 0, sink = .06, lift = .05, quick = .14, air = 0, heel = [0, 0], bend = 0, own = [null, null], toe = [null, null] } = o, ankle = B.Y(.047), hip = B.hipY + .02, az = (B.lz ? B.lz(ankle) : 0) - .02, foot = B.lx ? B.lx(ankle) : .09;
    if (this.p && Math.hypot(P.x - this.p.x, P.z - this.p.z) > .6) this.lost(); const was = this.p || P, k = 1 - Math.exp(-dt * 14); this.v[0] += ((P.x - was.x) / dt - this.v[0]) * k; this.v[1] += ((P.z - was.z) / dt - this.v[1]) * k; this.p = { x: P.x, z: P.z }; const sp = Math.hypot(...this.v), T = clamp(quick - sp * .012, .085, .3), up = [0, 0];
    const home = [1, -1].map((g, i) => { const X = g * wide, Z = (i ? -1 : 1) * stag; return [P.x - c * X - s * Z, P.z + s * X - c * Z]; }); // where each foot would like to be
    for (const i of [0, 1]) if (!this.f[i]) this.f[i] = { x: home[i][0], z: home[i][1], t: 1, a: null };
    const swinging = this.f.findIndex(f => f.t < 1);
    if (air > .05) { for (const i of [0, 1]) { const f = this.f[i]; f.x = home[i][0]; f.z = home[i][1]; f.t = 1; up[i] = 0; } this.still = 0; }
    else { for (const i of [0, 1]) { const f = this.f[i]; if (own[i]) { f.t = 1; f.led = 1; continue; } if (f.led) { f.led = 0; const q = this.at[i]; f.a = [q[0], q[1]]; f.up = q[2]; f.t = 0; } if (f.t >= 1) continue; f.t = Math.min(1, f.t + dt / T); const e = ease(f.t), gx = home[i][0] + this.v[0] * T * .55, gz = home[i][1] + this.v[1] * T * .55; f.x = f.a[0] + (gx - f.a[0]) * e; f.z = f.a[1] + (gz - f.a[1]) * e; up[i] = (lift + sp * .012) * Math.sin(Math.PI * f.t) + (f.up || 0) * (1 - e); if (f.t >= 1) { this.steps++; f.up = 0; } }
      const far = i => { const f = this.f[i]; return Math.hypot(f.x - home[i][0], f.z - home[i][1]); }, other = this.f[1 - swinging]; this.still = sp < .15 ? this.still + dt : 0;
      if (swinging < 0 || this.f[swinging].t > .72 && other.t >= 1) { const due = this.still > .16 ? .035 : .075 + sp * .02, lead = i => { const f = this.f[i]; return far(i) + (sp > .2 ? .05 * (((f.x - P.x) * this.v[0] + (f.z - P.z) * this.v[1]) / sp > 0 ? 1 : 0) * (swinging < 0 && !this.going ? 1 : 0) : 0); }, L_ = [0, 1].filter(i => i !== swinging && !own[i] && far(i) > due).sort((a, b) => lead(b) - lead(a)); if (L_.length) { const f = this.f[L_[0]]; f.t = 0; f.a = [f.x, f.z]; this.going = true; } else if (swinging < 0) this.going = false; } }
    this.sink += (sink - this.sink) * (1 - Math.exp(-dt * 16)); this.at = [];
    for (const i of [0, 1]) { const f = this.f[i], dx = f.x - P.x, dz = f.z - P.z; let x = -dx * c + dz * s, z = -dx * s - dz * c, y = up[i], pitch = heel[i] * (f.t < 1 ? 1 - .6 * Math.sin(Math.PI * f.t) : 1); if (own[i]) { ({ x, y, z } = own[i]); pitch = 0; } if (air > 0) { y += air * (i ? .17 : .1); pitch += air * .55; }
      this.at[i] = [P.x - c * x - s * z, P.z + s * x - c * z, y]; const h = Math.max(0, Math.sin(pitch)) * .12; const [a, n] = legTo(B, ankle - hip + this.sink + y + h, z + az); L.hip[i] = a; L.knee[i] = n; L.line[i] = i ? x + foot : foot - x; L.foot[i] = clamp((toe[i] ?? pitch) - (a + n), -.75, 1.25); }
    this.act.bend = bend; return this.act; }
}
