import * as THREE from 'three';
import { bent, POSE } from '../boutique/pose.js';
// How people really lie: on the back, on a side, curled up, half on the front; and every few seconds they turn over.
// roll: about the length of the body (0 is face up); hips and knees: left, right; hands: in the body's own space, from the hips; z: where on the bed
const P = [
  { roll: 0, hips: [.04, .04], knees: [.06, .06], lean: 0, near: 0, z: 0, hands: [[.27, .03, .08], [-.27, .03, .08]] },
  { roll: -1.5, hips: [.75, .5], knees: [1.15, .85], lean: .1, near: .07, z: -.12, hands: [[-.02, .24, .36], [-.03, .5, .3]] },
  { roll: 0, hips: [.06, .42], knees: [.1, .84], lean: 0, near: 0, z: .05, hands: [[.05, .17, .2], [-.33, .03, .085]] },
  { roll: 1.5, hips: [.45, .7], knees: [.8, 1.1], lean: .1, near: .07, z: .2, hands: [[.03, .5, .3], [.02, .24, .36]] },
  { roll: -2.05, hips: [.95, .1], knees: [1.25, .2], lean: .04, near: .05, z: -.05, hands: [[.16, .42, .38], [.07, .56, .3]] },
  { roll: -1.45, hips: [1.15, 1.0], knees: [1.6, 1.45], lean: .28, near: .07, z: -.15, hands: [[.02, .38, .34], [-.03, .46, .3]] },
  { roll: 1.45, hips: [1.0, 1.15], knees: [1.45, 1.6], lean: .28, near: .07, z: .24, hands: [[.03, .46, .3], [-.02, .38, .34]] } ];
const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : a + (b - a) * k, blend = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, mix(a[n], b[n], k)]));
export class Sleeper {
  constructor() { this.reset(); }
  reset() { this.i = 0; this.a = this.b = this.now = P[0]; this.k = 1; this.wait = 2.5; this.T = 2.6; }
  to(i) { this.a = this.now; this.b = P[i]; this.i = i; this.k = 0; this.T = 1.5 + .75 * Math.abs(this.a.roll - this.b.roll); this.wait = 5 + Math.random() * 3; }
  // dt, sleeping or not; awake you roll onto your back again
  run(dt, sleeping) {
    if (this.k < 1) this.k = Math.min(1, this.k + dt / this.T);
    else if (sleeping) { if ((this.wait -= dt) < 0) { let i; do i = 1 + Math.floor(Math.random() * (P.length - 1)); while (i === this.i || Math.abs(P[i].roll - P[this.i].roll) < .3); this.to(i); } }
    else if (this.i) this.to(0);
    const k = this.k, e = k * k * (3 - 2 * k); this.now = blend(this.a, this.b, e); this.lift = .05 * Math.sin(Math.PI * k) * Math.min(1, Math.abs(this.a.roll - this.b.roll)); return this.now; }
}
export const KINDS = P.length;

// the soft dark under a body on the bed: each limb darkens the cloth where it lies
const LIMBS = [[0, .9, .075], [0, .76, .14], [0, .56, .14], [.05, .29, .06], [.05, .05, .045], [-.05, .29, .06], [-.05, .05, .045]];
export function underBody(scene, { x, z, l, w, y }) { const at = LIMBS.map(() => new THREE.Vector3()), k = { value: 0 }, m = new THREE.Mesh(new THREE.PlaneGeometry(l, w).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { at: { value: at }, k }, vertexShader: 'varying vec2 v; void main(){ v=(modelMatrix*vec4(position,1.)).xz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 v; uniform vec3 at[7]; uniform float k; float s(vec3 a,vec3 b){ vec2 d=b.xy-a.xy; float t=clamp(dot(v-a.xy,d)/max(dot(d,d),1e-4),0.,1.), r=mix(a.z,b.z,t), q=length(v-a.xy-d*t); return 1.-.5*smoothstep(r+.09,r*.5,q); } void main(){ float a=s(at[0],at[1])*s(at[1],at[2])*s(at[2],at[3])*s(at[3],at[4])*s(at[2],at[5])*s(at[5],at[6]); gl_FragColor=vec4(.05,.035,.03,(1.-a)*k); }' }));
  m.position.set(x, y + .062, z); m.visible = false; m.renderOrder = 1; scene.add(m); const q = new THREE.Vector3();
  return { m, run(g, H, on) { m.visible = on > .01; if (!m.visible) return; k.value = on * .85; LIMBS.forEach(([a, b, r], i) => { g.localToWorld(q.copy(bent(q.set(a * 1.3, b * H, 0), POSE))); at[i].set(q.x, q.z, r * H / 1.7); }); } }; }
