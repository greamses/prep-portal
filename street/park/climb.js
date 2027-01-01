// Getting on and getting off, the way people do: walk up, take hold, put one foot up, push, bring the other leg over, and sit down.
// Each ride is a short list of moments: where the hips are, where each foot stands, what each hand holds. What lies between is worked out.
import * as THREE from 'three';
import { V, lerp, clamp } from './things.js';
import { ROUND, DECK, BLOCK, WHEEL } from './world.js';
import { CABLE } from './cable.js';
const UP = V(0, 1, 0), near = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), ease = x => x * x * (3 - 2 * x), Q = a => new THREE.Quaternion().setFromAxisAngle(UP, a);

// a body standing at (x, y, z) in a frame, turned by a
export function plan(r, i, me, you) {
  const S = r.seat(i), f = V(0, 0, 1).applyQuaternion(S.q), h = Math.atan2(f.x, f.z), H = you.stands, w = you.foot; let O = V(), base = 0;
  const at = (x, y, z) => V(x, y, z).applyAxisAngle(UP, base).add(O), hold = p => p && at(...p);
  // [seconds, hips, turn, left foot, right foot, left hand, right hand, bend, how high each moving foot is lifted]
  const key = (T, hip, a, L, R, hl, hr, bend = 0, up = [.1, .1]) => ({ T, hip: at(...hip), a: base + a, feet: [at(...L), at(...R)], hands: [hold(hl), hold(hr)], bend, up });
  const stand = (T, x, y, z, a, o = {}) => { const c = Math.cos(a), s = Math.sin(a), g = o.apart || w; return key(T, [x, y + H - .012 - (o.low || 0), z], a, [x + g * c, y, z - g * s], [x - g * c, y, z + g * s], o.l, o.r, o.bend, o.up); };
  const sit = T => ({ T, sit: true, up: r.name === 'round' ? [.12, .08] : [.12, .12] }); let K;
  if (r.name === 'round') { // from the outer side: a foot on the boards, a foot in the stirrup, the other leg over the back
    O = V(S.p.x, ROUND.y, S.p.z).addScaledVector(f, .1); base = h; const pole = y => [0, y, .15], I = Math.PI / 2, saddle = S.p.y - ROUND.y + .095;
    K = [stand(0, -1.13, -.2, -.02, I), key(.6, [-.92, H - .1, -.02], I, [-.6, 0, .02 + w], [-1.13, -.2, -.02 - w], pole(1.3), null, .12, [.16, .1]), stand(.55, -.5, 0, -.02, I, { l: pole(1.32), r: null, bend: .05 }),
      key(.55, [-.47, H - .03, -.04], I, [-.5, 0, -.02 + w], [-.5, 0, -.02 - w], pole(1.35), [-.05, 1.02, -.2], .12)];
    // facing the horse, its head is on your left hand: left foot in the stirrup, right leg over the tail
    K.push(key(.6, [-.46, H + .02, -.02], I, [-.24, .47, .03], [-.5, 0, -.02 - w], pole(1.42), [-.04, 1.06, -.2], .22, [.16, 0]),
      key(.6, [-.31, .47 + H - .06, -.03], I - .35, [-.24, .47, .03], [-.42, .78, -.34], pole(1.6), [0, 1.08, -.16], .3, [0, .05]),
      key(.6, [-.09, saddle + .13, -.08], I * .3, [-.24, .47, .04], [.14, 1.12, -.42], pole(1.62), pole(1.45), .3, [0, .22]), sit(.6)); K.leg = 1;
  } else if (r.name === 'wheel') { // a block, over the rim with your head down, turn round, sit
    O = V(S.p.x, 0, WHEEL.z); base = 0; const lo = BLOCK.z0 - WHEEL.z - .3, up = BLOCK.h, mid = (BLOCK.z0 + BLOCK.z1) / 2 - WHEEL.z + .08, fl = WHEEL.y - WHEEL.r - WHEEL.floor + .03, l = [.42, 1.32, -.4], rr = [-.42, 1.32, -.4];
    K = [stand(0, 0, 0, lo, 0), key(.6, [0, H + .06, lo + .16], 0, [w, up, mid], [-w, 0, lo], null, null, .12, [.14, 0]), stand(.6, 0, up, mid, 0, { l, r: rr, bend: .3, low: .03 }),
      key(.75, [0, up + H - .13, mid + .2], 0, [w, up, mid], [-w * .8, fl, -.22], l, rr, .62, [0, .62]), key(.75, [0, fl + H - .1, -.12], 0, [w * .8, fl, -.06], [-w * .8, fl, -.16], l, rr, .6, [.66, 0]),
      key(.55, [0, fl + H - .16, -.02], Math.PI * .55, [w * .6, fl, -.14], [-.02, fl, .1], [.42, 1.3, .4], rr, .55, [.05, .05]), key(.5, [0, fl + H - .22, .04], Math.PI, [-w, fl, -.02], [w, fl, -.02], [-.42, 1.15, -.38], [.42, 1.15, -.38], .5, [.05, .05]), sit(.65)];
  } else if (r.name === 'cable') { // two steps up, in through the open side, turn, and sit down
    O = V(S.p.x, 0, CABLE.dock); base = -Math.PI / 2; const fl = S.p.y - .505, a = Math.PI / 2, post = [.4, fl + 1.1, -.84], p2 = [-.4, fl + 1.1, -.84];
    K = [stand(0, 0, 0, -2.85, 0), key(.5, [0, H + .06, -2.5], 0, [w, .15, -2.2], [-w, 0, -2.85], null, null, .1, [.12, 0]), key(.5, [0, H + .22, -1.85], 0, [w, .15, -2.2], [-w, .3, -1.6], null, null, .1, [0, .14]), key(.5, [0, H + .28, -1.3], 0, [w, .3, -1.15], [-w, .3, -1.6], null, p2, .1, [.12, 0]), key(.55, [0, fl + H - .03, -.75], 0, [w, .3, -1.15], [-w, fl, -.55], post, p2, .14, [0, .16]),
      key(.5, [-.02, fl + H - .04, -.25], a * .4, [w, fl, -.12], [-w, fl, -.55], post, null, .1, [.16, 0]), key(.55, [-.12, fl + H - .04, 0], a, [-.05, fl, -w], [-.05, fl, w], null, null, .08, [.07, .07]), key(.4, [-.26, fl + H - .07, 0], a, [-.16, fl, -w], [-.14, fl, w], null, null, .12, [.05, .05]), sit(.7)];
  } else if (r.name === 'hack') { // from the grass: take the mane, left foot up into the stirrup, one hop, and the right leg over the tail
    O = V(S.p.x, 0, S.p.z); base = h; const I = -Math.PI / 2, saddle = S.p.y + .095, mane = [.03, saddle + .04, .42], back = [.08, saddle, -.2], st = [.31, saddle - .66, .1];
    K = [stand(0, 1.3, 0, -.02, I), stand(.5, .64, 0, -.02, I, { l: mane, r: back, bend: .06 }), key(.7, [.7, H - .04, -.04], I, st, [.64, 0, -.02 + w], mane, back, .1, [.3, 0]), key(.32, [.66, H - .15, -.05], I + .1, st, [.62, 0, -.02 + w], mane, back, .24), key(.55, [.34, st[1] + H - .16, -.06], I + .3, st, [.46, st[1] - .12, -.3], mane, back, .34, [0, .1]), key(.6, [.08, saddle + .16, -.1], I * .3, st, [-.12, saddle - .1, -.5], mane, [-.03, saddle + .05, .3], .35, [0, .3]), sit(.6)];
  } else if (r.name === 'horse') { // from its left side, off the steps: left foot in the stirrup, right leg over the tail
    O = V(S.p.x, 0, S.p.z); base = h; const I = -Math.PI / 2, saddle = S.p.y + .095, m = p => p && [-p[0], p[1], p[2]], top = .635, mane = [.03, saddle + .06, .42], back = [.05, saddle, -.2], st = [.3, saddle - .62, .1];
    K = [stand(0, 1.55, 0, -.02, I), key(.5, [1.25, H + .06, -.02], I, [1.02, .335, -.02 - w], [1.55, 0, -.02 + w], null, null, .12, [.14, 0]), key(.5, [.86, .335 + H - .02, -.02], I, [1.02, .335, -.02 - w], [.66, top, -.02 + w], null, null, .12, [0, .12]), stand(.45, .66, top, -.02, I, { l: mane, r: back, bend: .06 }),
      key(.6, [.5, top + H - .02, -.02], I, st, [.62, top, -.02 + w], mane, back, .2, [.12, 0]), key(.6, [.3, st[1] + H - .08, -.05], I + .35, st, [.42, st[1] + .1, -.4], mane, back, .32, [0, .08]), key(.6, [.08, saddle + .16, -.1], I * .3, st, [-.12, saddle - .1, -.5], mane, [-.03, saddle + .05, .3], .35, [0, .3]), sit(.6)];
  } else { // over the side of a car: near leg, then far leg, then down into the seat
    const train = r.name === 'coast', g = train ? DECK.h : 0; O = V(S.p.x, 0, S.p.z).addScaledVector(f, train ? .2 : .27); base = h; const toMe = V(me.x - O.x, 0, me.z - O.z).applyAxisAngle(UP, -h), s = train ? 1 : r.side || (toMe.x > 0 ? 1 : -1), x = train ? O.z - (DECK.z1 + DECK.z2) / 2 - .1 : r.reach || .84, fl = S.p.y - (train ? .3 : r.sink || .34), rim = train ? 1.03 : r.rim ?? .52, zz = -.02, I = -s * Math.PI / 2;
    const n = s > 0 ? 1 : 0, two = (a, b) => n ? [b, a] : [a, b], bar = train ? [s * .16, S.p.y + .14, .2] : [s * .1, S.p.y + .2, .14], back = [-s * .02, S.p.y + .42, -.5], seatHip = S.p.y + .1; // n: which foot is nearer the car
    const step = (T, hip, a, nearF, farF, nh, fh, b, un, uf) => key(T, hip, a, ...two(farF, nearF).map((_, q) => q === n ? nearF : farF), ...[0, 1].map(q => q === n ? nh : fh), b, [0, 1].map(q => q === n ? un : uf));
    K = []; if (train) { const z = O.z - (DECK.z0 - .28), z1 = O.z - (DECK.z0 + DECK.z1) / 2; K.push(stand(0, z, 0, zz, I), key(.55, [z - .14, H + .02, zz], I, [z1, .2, zz + w], [z, 0, zz - w], null, null, .12, [.12, 0]), key(.55, [x + .1, g + H - .1, zz], I, [z1, .2, zz + w], [x, g, zz - w], null, null, .12, [0, .16]), stand(.45, x, g, zz, I * .5)); } else K.push(stand(0, s * x, 0, zz, 0));
    const X = s * x; K.push(stand(.45, X, g, zz, 0, { low: .02 }), step(.75, [s * x * .72, g + H - .07, zz], 0, [s * .13, fl, zz + .04], [X + s * w, g, zz], back, null, .16, rim - (g + fl) / 2 + .14, 0), step(.75, [s * .04, fl + H - .16, zz - .03], 0, [-s * .1, fl, zz + .08], [s * .11, fl, zz + .02], back, bar, .3, .03, rim - (g + fl) / 2 + .14), sit(.7));
  }
  let end = 0; for (const k of K) k.at = end += k.T; return { K, end, start: K[0], r, i, t: 0 };
}
// the moment t of the climb. seated: how you sit, worked out from the seat as it is now
export function moment(P, t, you) {
  const { K } = P; let j = 1; while (j < K.length - 1 && t > K[j].at) j++; const seat = () => you.seated(P.r.seat(P.i), P.r.act, P.r.hands(you.hipH)), A = K[j - 1], b = K[j], B = b.sit ? { ...seat(), up: b.up } : b, u = clamp((t - A.at) / b.T), e = ease(u), a = A.a + near(A.a, B.a) * e, q = Q(a); if (B.q) q.slerp(B.q, e * e);
  const feet = [0, 1].map(i => { const d = A.feet[i].distanceTo(B.feet[i]), g = d < .02 ? 0 : B.up[i], x = clamp((u - .08) / .84), p = A.feet[i].clone().lerp(B.feet[i], ease(x)); if (g > .3) { const hi = Math.sin(Math.PI * clamp(x)); p.y = lerp(A.feet[i].y, B.feet[i].y, ease(x)) + g * hi ** .7; } else p.y += g * Math.sin(Math.PI * x); return p; });
  const hands = [0, 1].map(i => { const m = A.hands[i], n = B.hands[i]; return m && n ? m.clone().lerp(n, e) : u > .35 && n ? n.clone() : u < .5 && m ? m.clone() : null; });
  return { hip: A.hip.clone().lerp(B.hip, e), q, a, feet, hands, bend: lerp(A.bend || 0, B.bend || 0, e), sat: b.sit ? e : 0 };
}
