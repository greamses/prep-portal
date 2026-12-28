// Lets the shopper's reflection walk: hips, knees, shoulders and elbows bend in the vertex shader,
// and whatever is worn bends with the body underneath.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), U = { uHip: { value: V() }, uLeg: { value: new THREE.Vector4() }, uSh: { value: V() }, uEl: { value: new THREE.Vector4() }, uArmL: { value: new THREE.Matrix3() }, uArmR: { value: new THREE.Matrix3() }, uFist: { value: new THREE.Vector4(0, 0, 0, .1) }, uCurl: { value: new THREE.Vector2() }, uLid: { value: 0 }, uBend: { value: 0 }, uFoot: { value: new THREE.Vector4() }, uTwist: { value: 0 }, uTuck: { value: 0 }, uBody: { value: new THREE.Vector4() }, uStep: { value: new THREE.Vector2() }, uHead: { value: new THREE.Vector4(9, 0, 0, 0) } };
export const POSE = U;
const HEAD = `uniform vec3 uHip,uSh; uniform vec4 uLeg,uEl,uFist,uHead; uniform vec2 uCurl; uniform float uLid,uBend,uTwist,uTuck; uniform vec4 uFoot,uBody; uniform vec2 uStep; attribute float aArm; attribute vec3 aLid; uniform mat3 uArmL,uArmR;
vec3 turnX(vec3 p,vec2 c,float a){ float s=sin(a),k=cos(a); vec2 q=p.yz-c; return vec3(p.x,c.x+q.x*k-q.y*s,c.y+q.x*s+q.y*k); }
// p: where the point rests, v: the point or a direction to carry along (o=1 for points)
vec3 posed0(vec3 p,vec3 v,float o){
  float w=smoothstep(.15,.7,aArm);
  if(o>0.) v+=aLid*uLid;
  if(w>.9&&p.y<uFist.y){ // fingers close round whatever is carried
    float s=p.x<0.?-1.:1.,k=s>0.?uCurl.x:uCurl.y; if(k>.01){ float d=uFist.y-p.y,t=3.2*k,r=uFist.w/t,a=d/uFist.w*t,e=r+(p.x*s-uFist.x); vec2 c=vec2(uFist.x-r+e*cos(a),uFist.y-e*sin(a)); if(o>0.) v=vec3(c.x*s,c.y,v.z); else { float n=v.x*s,m=v.y; v=vec3((n*cos(a)+m*sin(a))*s,m*cos(a)-n*sin(a),v.z); } } }
  if(w>0.){ float l=step(0.,p.x),b=mix(uEl.w,uEl.z,l)*smoothstep(uEl.x+.045,uEl.x-.045,p.y); vec2 e=vec2(uEl.x,uEl.y); vec3 S=vec3(p.x<0.?-uSh.x:uSh.x,uSh.y,uSh.z); vec3 q=o>0.?turnX(v,e,b):turnX(v,vec2(0.),b); q=o>0.?S+(p.x<0.?uArmR:uArmL)*(q-S):(p.x<0.?uArmR:uArmL)*q; return mix(v,q,w); }
  if(p.y>uHead.x-.05){ float n=smoothstep(uHead.x-.05,uHead.x+.03,p.y); v=o>0.?turnX(v,uHead.xy,uHead.z*n):turnX(v,vec2(0.),uHead.z*n); return o>0.&&uHead.w>0.&&p.y>uHead.w?vec3(0.,uHead.w-.03,uHead.y-.08):v; }
  if(o>0.&&uHead.w>0.&&w<=0.&&p.y>uHead.w) return vec3(0.,uHead.w-.03,uHead.y-.08);
  float h=smoothstep(uHip.x+.07,uHip.x-.13,p.y); if(h<=0.) return v; float s=smoothstep(-.03,.03,p.x),a=mix(uLeg.y,uLeg.x,s)*h,n=mix(uLeg.w,uLeg.z,s)*smoothstep(uHip.y+.07,uHip.y-.07,p.y);
  float f=mix(uFoot.y,uFoot.x,s)*smoothstep(uFoot.z+.035,uFoot.z-.03,p.y); if(f!=0.) v=turnX(v,o>0.?uFoot.zw:vec2(0.),f); // the foot rolls from heel to toe
  if(o>0.){ v=turnX(v,vec2(uHip.y,uHip.z),n); return turnX(v,vec2(uHip.x,0.),a); } return turnX(turnX(v,vec2(0.),n),vec2(0.),a);
}
vec3 posed(vec3 p,vec3 v,float o){ v=posed0(p,v,o); float ar=smoothstep(.15,.7,aArm),nk=smoothstep(uSh.y+.03,uSh.y+.14,p.y),ch=max(ar,smoothstep(uHip.x+.02,uSh.y-.1,p.y)),
  up=smoothstep(uFoot.z,uHip.x,p.y),pv=(1.-ar)*up*(1.-smoothstep(uHip.x+.04,uSh.y-.14,p.y)); // the spine: hips go one way, shoulders the other, and the head stays level
  float b1=uTwist*ch*(1.-.85*nk)+uBody.z*pv,k1=cos(b1),n1=sin(b1); v=vec3(v.x*k1+v.z*n1,v.y,v.z*k1-v.x*n1);
  if(o>0.){ v.y+=p.x*(uBody.y*pv*smoothstep(uHip.y,uHip.x,p.y)-uStep.y*ch*(1.-nk)); v.x+=uBody.x*pv+uBody.w*ch-(smoothstep(-.03,.03,p.x)*2.-1.)*uStep.x*(1.-ar)*(1.-up); }
  if(uBend>.001){ float b=uBend*max(smoothstep(.15,.7,aArm),smoothstep(uHip.x-.03,uHip.x+.16,p.y)); v=turnX(v,o>0.?vec2(uHip.x,0.):vec2(0.),b); } return v; } // bending forward from the hips
`;
const done = new WeakMap(); export const plainOf = new WeakMap();
function posable(m) { if (m.userData.posed) return m; if (!done.has(m)) { const n = m.clone(), was = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; n.userData = { ...m.userData, posed: true };
  n.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=posed(position,objectNormal,0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=posed(position,transformed,1.);').replace('#include <fog_vertex>', '#include <fog_vertex>\nif(uTuck>0.){ float tk=uTuck*smoothstep(uHip.x-.02,uHip.x+.14,position.y)*(1.-smoothstep(uHead.x-.03,uHead.x+.03,position.y))*(1.-smoothstep(.15,.7,aArm)*smoothstep(uFist.y+.1,uFist.y+.05,position.y)); vec4 bk=projectionMatrix*vec4(mvPosition.xyz*(1.+tk/length(mvPosition.xyz)),1.),fr=projectionMatrix*mvPosition; gl_Position.z+=(bk.z/bk.w-fr.z/fr.w)*gl_Position.w; }') /* while a top goes on or off, what it passes over never shows through it */; }; n.customProgramCacheKey = () => 'posed' + key; done.set(m, n); plainOf.set(n, m); } return done.get(m); }
export const bendy = root => root.traverse(o => { if (o.isMesh && o.material && !o.userData.free && !o.material.userData.posed) o.material = posable(o.material); });

// How people really walk: joint angles measured on real walkers (Carnegie Mellon motion capture, mocap.cs.cmu.edu, free for any use;
// created with funding from NSF EIA-0196217), averaged over many strides and written as a few sines. In radians, over one stride that begins as that heel lands.
// The knee is never locked: bent as the heel lands, it gives under the weight, almost straightens, then folds as the leg comes through.
const WAVE = {man:{hip:[.2229,.3502,-.0007,-.0631,-.0705,-.0096,.0271,-.0129,-.0004,-.0097,.0014],knee:[.5713,.0297,-.3169,-.288,-.0474,-.0417,.0634,-.0439,.0074,-.0226,.0069,-.0084,.0109],foot:[-.1509,.0613,-.1214,-.0838,.1136,.0619,.0308,-.0163,-.0523,-.028,.0183,.0113,-.0062],arm:[.02,-.3307,-.0464,.0051,-.0062,-.0114,.0057],elbow:[.4412,-.1522,-.1449,.0253,-.0077,.0067,-.0189],yaw:[-.0,.0972,.0434,-.0,.0,.0008,-.0042],roll:[.0,-.0798,.0404,.0,-.0,-.0128,-.0059],chest:[.0,-.0238,.0046,.0,.0,.0078,-.0046],tilt:[-.0,-.0308,-.0089,.0,-.0,.0031,-.0007],sway:[.0,-.0088,.0204,.0,-.0,-.0006,-.0006]},woman:{hip:[.2077,.4274,-.0121,-.0598,-.0781,.0178,.0372,-.0067,.0006,-.0006,.0037],knee:[.565,.1579,-.3025,-.2674,-.0486,.0195,.0921,-.0227,.0003,-.0081,.0065,.0045,-.0004],foot:[-.1065,-.0243,-.1488,-.0274,.1484,.0735,.013,.0107,-.0433,-.0147,.0077,.0066,.0012],arm:[.0,-.2571,-.0416,.0274,-.0353,-.0121,-.0094],elbow:[.5421,-.1433,-.0588,.0336,-.0893,-.0023,-.0391],yaw:[.0,.0419,.0855,-.0,-.0,.0026,-.006],roll:[.0,-.0982,.019,.0,-.0,.0031,-.0202],chest:[-.0,-.0204,.0227,.0,-.0,.0007,-.0057],tilt:[.0,.0026,-.0029,-.0,.0,-.0008,.0019],sway:[-.0,.0016,.0098,-.0,-.0,-.0002,.0009]}};
const wave = (c, u) => { let v = c[0]; for (let k = 1; k * 2 < c.length + 1; k++) { const a = 2 * Math.PI * k * u; v += c[k * 2 - 1] * Math.cos(a) + c[k * 2] * Math.sin(a); } return v; };
const S0 = { bend: 0 }, S = { phase: 0, amp: 0, drop: 0, rest: V(), q: new THREE.Quaternion(), m4: new THREE.Matrix4(), hold: [0, 0], bend: 0, aim: [V(0, -1, 0), V(0, -1, 0)] };
// He and she walk differently, and that is in the numbers above. away: how far the arms hang from the body; line: how close the feet come to one line
const GAIT = { man: { ...WAVE.man, away: .06, line: .004 }, woman: { ...WAVE.woman, away: .1, line: .026 } };
// how far one step carries this body, from the angles themselves, so that the standing foot does not slide
const stepOf = (B, G) => { const k = B.Y(.285), h = B.hipY + .02, x = u => { const a = wave(G.hip, u), b = a - wave(G.knee, u); return Math.sin(a) * (h - k) + Math.sin(b) * k; }; return x(.02) - x(.48); };
// ahead: metres walked forward this moment (negative for backwards); reach: where each hand should be, in the body's own space, or null
const turn = (o, i, y, z, a) => { const c = Math.cos(a), s = Math.sin(a), Y = o[i + 1] - y, Z = o[i + 2] - z; o[i + 1] = y + Y * c - Z * s; o[i + 2] = z + Y * s + Z * c; }, tv = new THREE.Vector3();
// the same bending for cloth that is on its way on or off: takes a point of a sleeve, or of a trouser leg, to where that limb is now
export function carry(o, i, arm, y0 = o[i + 1], x0 = o[i]) {
  if (arm) { const l = x0 > 0, e = U.uEl.value, q = Math.max(0, Math.min(1, (e.x + .045 - y0) / .09)), S = U.uSh.value, sx = l ? S.x : -S.x; turn(o, i, e.x, e.y, (l ? e.z : e.w) * q * q * (3 - 2 * q)); tv.set(o[i] - sx, o[i + 1] - S.y, o[i + 2] - S.z).applyMatrix3(l ? U.uArmL.value : U.uArmR.value); o[i] = sx + tv.x; o[i + 1] = S.y + tv.y; o[i + 2] = S.z + tv.z; turn(o, i, U.uHip.value.x, 0, S0.bend); return; }
  const h = U.uHip.value, g = U.uLeg.value, l = x0 > 0, sm = (a, b, v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); }; turn(o, i, h.y, h.z, (l ? g.z : g.w) * sm(h.y + .07, h.y - .07, y0)); turn(o, i, h.x, 0, (l ? g.x : g.y) * sm(h.x + .07, h.x - .13, y0));
}
// act: what the body does while it dresses: bend forward, lift a foot
export function walk(B, dt, ahead, side, reach, stride = 1, act = null) {
  const G = GAIT[B.man ? 'man' : 'woman'], speed = Math.hypot(ahead, side) / dt; S.amp += (Math.min(1, speed / 1.1) - S.amp) * (1 - Math.exp(-dt * 9)); S.phase += (Math.abs(ahead) > Math.abs(side) * .5 ? Math.sign(ahead) : 1) * Math.hypot(ahead, side) / Math.max(.16, (S.step = S.of === B ? S.step : (S.of = B, stepOf(B, G))) * S.amp * (.35 + .65 * S.amp) * stride * 1.04) * Math.PI;
  const y = k => B.Y(k), hip = B.hipY + .02, knee = y(.285);
  U.uHip.value.set(hip, knee, B.lz ? B.lz(knee) : 0); const u = S.phase / (2 * Math.PI), am = S.amp * (.35 + .65 * S.amp) * stride, back = ahead < 0 ? -1 : 1, ankle = y(.047), az = (B.lz ? B.lz(ankle) : 0) - .02; S.t = (S.t || 0) + dt; U.uFoot.value.set(0, 0, ankle, az);
  { const v = U.uLeg.value, l = act ? act.legs : [0, 0], F = U.uFoot.value; for (const i of [0, 1]) { const q = u + i * .5; const h = -wave(G.hip, q) * am - .95 * l[i], k = Math.max(0, wave(G.knee, q)) * am + 1.45 * l[i]; if (i) { v.y = h; v.w = k; } else { v.x = h; v.z = k; } const f = wave(G.foot, q) * am + .25 * l[i]; F.setComponent(i, f * back); }
    // the standing foot is always on the floor, so the hips rise and fall by themselves
    let low = 9; for (const i of [0, 1]) for (const [py, pz] of [[0, -.055], [0, .1]]) { let Y = py, Z = pz; const tn = (cy, cz, a) => { const c = Math.cos(a), s = Math.sin(a), A = Y - cy, C = Z - cz; Y = cy + A * c - C * s; Z = cz + A * s + C * c; }; tn(ankle, az, F.getComponent(i)); tn(knee, U.uHip.value.z, i ? v.w : v.z); tn(hip, 0, i ? v.y : v.x); low = Math.min(low, Y); } S.drop += (low - S.drop) * (act ? 1 : 1 - Math.exp(-dt * 20));
    const on = act ? 0 : am, g = on * back, idle = act ? 0 : 1 - S.amp, leg = hip - ankle; U.uTwist.value = -wave(G.chest, u) * g + Math.sin(S.t * .9) * .012 * idle; const sway = wave(G.sway, u) * leg * on; U.uBody.value.set(sway + .009 * Math.sin(S.t * .5) * idle, wave(G.roll, u) * on + .03 * Math.sin(S.t * .5) * idle, -wave(G.yaw, u) * g, sway * .6); U.uStep.value.set(G.line * Math.min(1, on), -wave(G.tilt, u) * on + .012 * Math.sin(S.t * .5) * idle); S0.bend = U.uBend.value = act ? act.bend : 0; } // the leg that is coming forward bends at the knee
  const el = y(.63), sy = B.capY + .012, sx = B.ax(B.capY) - .01; U.uSh.value.set(sx, sy, B.az(B.capY));
  const flex = [0, 0], tmp = V();
  for (const [i, sg] of [[0, 1], [1, -1]]) { const sh = V(sg * sx, sy, U.uSh.value.z), e = V(sg * B.ax(el), el, B.az(el)), h = V(sg * B.ax(y(.47)), y(.47), B.az(y(.47))), M = i ? U.uArmR.value : U.uArmL.value, loose = reach[i] && reach[i].loose, r = loose ? null : reach[i]; if (r && S0.bend) { const c = Math.cos(S0.bend), n = Math.sin(S0.bend), Y = r.y - hip, Z = r.z; r.y = hip + Y * c + Z * n; r.z = Z * c - Y * n; } S.hold[i] += ((r ? 1 : 0) - S.hold[i]) * (1 - Math.exp(-dt * (act ? 14 : 8))); const k = S.hold[i];
    const q = back > 0 ? S.phase / (2 * Math.PI) + i * .5 : S.phase / (2 * Math.PI) + i * .5 + .5, swing = (wave(G.arm, q) + .03) * S.amp * (loose ? .75 : 1), rest = .14 + (wave(G.elbow, q) - .14) * S.amp * (loose ? .5 : 1) + .02 * Math.sin(S.t * 1.3 + i); // the arm goes with the other leg
     if (r) S.aim[i].copy(r).sub(sh); const u = sh.distanceTo(e), l = e.distanceTo(h), d = Math.min(S.aim[i].length(), (u + l) * .99), f = Math.PI - Math.acos(Math.max(-1, Math.min(1, (u * u + l * l - d * d) / (2 * u * l)))); flex[i] = -(rest * (1 - k) + f * k);
    // where the hand is once the elbow has bent, then turn the whole arm so that it lies towards its goal
    tmp.copy(h).sub(e).applyAxisAngle(V(1, 0, 0), -f).add(e).sub(sh).normalize(); const q0 = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), sg * G.away * (loose ? .8 : S.amp)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -swing)), b = S.aim[i].clone().normalize(), up = Math.max(0, Math.min(1, (b.y - .05) / .8)), qz = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), sg * Math.PI * up * up * (3 - 2 * up)), q1 = new THREE.Quaternion().setFromUnitVectors(tmp.applyQuaternion(qz), b).multiply(qz); /* arms go up by the sides, elbows out */ M.setFromMatrix4(S.m4.makeRotationFromQuaternion(q0.slerp(q1, k))); }
  U.uEl.value.set(el, B.az(el), flex[0], flex[1]);
  return S.drop; // how far the hips sink
}
// where a hand is just now, swinging arm and all (0 left, 1 right), in the body's own space
export function handAt(B, i, o = V()) { const sg = i ? -1 : 1, y = B.Y(.475), e = U.uEl.value, S1 = U.uSh.value, sx = sg * S1.x, A = [sg * B.ax(B.Y(.47)), y, B.az(B.Y(.47)) + .01], x0 = A[0]; turn(A, 0, e.x, e.y, i ? e.w : e.z); o.set(A[0] - sx, A[1] - S1.y, A[2] - S1.z).applyMatrix3(i ? U.uArmR.value : U.uArmL.value); o.x += sx; o.y += S1.y; o.z += S1.z; const b = U.uTwist.value, k = Math.cos(b), n = Math.sin(b), X = o.x * k + o.z * n; o.z = o.z * k - o.x * n; o.x = X + U.uBody.value.w; o.y -= x0 * U.uStep.value.y; return o; }
export const beat = () => Math.cos(S.phase - .3) * S.amp; // forward and back, for whatever the hands hold out
