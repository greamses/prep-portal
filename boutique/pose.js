// Lets the shopper's reflection walk: hips, knees, shoulders and elbows bend in the vertex shader,
// and whatever is worn bends with the body underneath.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), U = { uHip: { value: V() }, uLeg: { value: new THREE.Vector4() }, uSh: { value: V() }, uEl: { value: new THREE.Vector4() }, uArmL: { value: new THREE.Matrix3() }, uArmR: { value: new THREE.Matrix3() }, uFist: { value: new THREE.Vector4(0, 0, 0, .1) }, uCurl: { value: new THREE.Vector2() }, uLid: { value: 0 }, uHead: { value: new THREE.Vector4(9, 0, 0, 0) } };
export const POSE = U;
const HEAD = `uniform vec3 uHip,uSh; uniform vec4 uLeg,uEl,uFist,uHead; uniform vec2 uCurl; uniform float uLid; attribute float aArm; attribute vec3 aLid; uniform mat3 uArmL,uArmR;
vec3 turnX(vec3 p,vec2 c,float a){ float s=sin(a),k=cos(a); vec2 q=p.yz-c; return vec3(p.x,c.x+q.x*k-q.y*s,c.y+q.x*s+q.y*k); }
// p: where the point rests, v: the point or a direction to carry along (o=1 for points)
vec3 posed(vec3 p,vec3 v,float o){
  float w=smoothstep(.15,.7,aArm);
  if(o>0.) v+=aLid*uLid;
  if(w>.9&&p.y<uFist.y){ // fingers close round whatever is carried
    float s=p.x<0.?-1.:1.,k=s>0.?uCurl.x:uCurl.y; if(k>.01){ float d=uFist.y-p.y,t=3.2*k,r=uFist.w/t,a=d/uFist.w*t,e=r+(p.x*s-uFist.x); vec2 c=vec2(uFist.x-r+e*cos(a),uFist.y-e*sin(a)); if(o>0.) v=vec3(c.x*s,c.y,v.z); else { float n=v.x*s,m=v.y; v=vec3((n*cos(a)+m*sin(a))*s,m*cos(a)-n*sin(a),v.z); } } }
  if(w>0.){ float l=step(0.,p.x),b=mix(uEl.w,uEl.z,l)*smoothstep(uEl.x+.045,uEl.x-.045,p.y); vec2 e=vec2(uEl.x,uEl.y); vec3 S=vec3(p.x<0.?-uSh.x:uSh.x,uSh.y,uSh.z); vec3 q=o>0.?turnX(v,e,b):turnX(v,vec2(0.),b); q=o>0.?S+(p.x<0.?uArmR:uArmL)*(q-S):(p.x<0.?uArmR:uArmL)*q; return mix(v,q,w); }
  if(p.y>uHead.x-.05){ float n=smoothstep(uHead.x-.05,uHead.x+.03,p.y); v=o>0.?turnX(v,uHead.xy,uHead.z*n):turnX(v,vec2(0.),uHead.z*n); return o>0.&&uHead.w>0.&&p.y>uHead.w?vec3(0.,uHead.w-.03,uHead.y-.08):v; }
  if(o>0.&&uHead.w>0.&&w<=0.&&p.y>uHead.w) return vec3(0.,uHead.w-.03,uHead.y-.08);
  float h=smoothstep(uHip.x+.07,uHip.x-.13,p.y); if(h<=0.) return v; float s=smoothstep(-.03,.03,p.x),a=mix(uLeg.y,uLeg.x,s)*h,n=mix(uLeg.w,uLeg.z,s)*smoothstep(uHip.y+.07,uHip.y-.07,p.y);
  if(o>0.){ v=turnX(v,vec2(uHip.y,uHip.z),n); return turnX(v,vec2(uHip.x,0.),a); } return turnX(turnX(v,vec2(0.),n),vec2(0.),a);
}
`;
const done = new WeakMap();
function posable(m) { if (m.userData.posed) return m; if (!done.has(m)) { const n = m.clone(), was = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; n.userData = { ...m.userData, posed: true };
  n.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=posed(position,objectNormal,0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=posed(position,transformed,1.);'); }; n.customProgramCacheKey = () => 'posed' + key; done.set(m, n); } return done.get(m); }
export const bendy = root => root.traverse(o => { if (o.isMesh && o.material && !o.material.userData.posed) o.material = posable(o.material); });

const S = { phase: 0, amp: 0, rest: V(), q: new THREE.Quaternion(), m4: new THREE.Matrix4(), hold: [0, 0], aim: [V(0, -1, 0), V(0, -1, 0)] };
// ahead: metres walked forward this moment (negative for backwards); reach: where each hand should be, in the body's own space, or null
export function walk(B, dt, ahead, side, reach, stride = 1) {
  const speed = Math.hypot(ahead, side) / dt; S.amp += (Math.min(1, speed / 1.1) - S.amp) * (1 - Math.exp(-dt * 9)); S.phase += (Math.abs(ahead) > Math.abs(side) * .5 ? Math.sign(ahead) : 1) * Math.hypot(ahead, side) / (.62 * stride) * Math.PI;
  const y = k => B.Y(k), hip = B.hipY + .02, knee = y(.285), A = .42 * stride * S.amp, s = Math.sin(S.phase), c = Math.cos(S.phase), L = hip;
  U.uHip.value.set(hip, knee, B.lz ? B.lz(knee) : 0); const bend = q => S.amp * stride * (.12 + .75 * Math.max(0, q) ** 1.5); U.uLeg.value.set(-A * s, A * s, bend(c), bend(-c)); // the leg that is coming forward bends at the knee
  const el = y(.63), sy = B.capY + .012, sx = B.ax(B.capY) - .01; U.uSh.value.set(sx, sy, B.az(B.capY));
  const flex = [0, 0], tmp = V();
  for (const [i, sg] of [[0, 1], [1, -1]]) { const sh = V(sg * sx, sy, U.uSh.value.z), e = V(sg * B.ax(el), el, B.az(el)), h = V(sg * B.ax(y(.47)), y(.47), B.az(y(.47))), M = i ? U.uArmR.value : U.uArmL.value, r = reach[i]; S.hold[i] += ((r ? 1 : 0) - S.hold[i]) * (1 - Math.exp(-dt * 8)); const k = S.hold[i];
    const swing = (i ? 1 : -1) * -.5 * S.amp * s, rest = .1 + .28 * S.amp; if (r) S.aim[i].copy(r).sub(sh); const u = sh.distanceTo(e), l = e.distanceTo(h), d = Math.min(S.aim[i].length(), (u + l) * .99), f = Math.PI - Math.acos(Math.max(-1, Math.min(1, (u * u + l * l - d * d) / (2 * u * l)))); flex[i] = -(rest * (1 - k) + f * k);
    // where the hand is once the elbow has bent, then turn the whole arm so that it lies towards its goal
    tmp.copy(h).sub(e).applyAxisAngle(V(1, 0, 0), -f).add(e).sub(sh).normalize(); const q0 = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -swing), q1 = new THREE.Quaternion().setFromUnitVectors(tmp, S.aim[i].clone().normalize()); M.setFromMatrix4(S.m4.makeRotationFromQuaternion(q0.slerp(q1, k))); }
  U.uEl.value.set(el, B.az(el), flex[0], flex[1]);
  return L * (1 - Math.cos(A * Math.abs(s))) * .8; // how far the hips sink in mid-stride
}
