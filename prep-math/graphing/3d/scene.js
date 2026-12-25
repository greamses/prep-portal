/* =========================================================================
   3D GRAPHER — drawing
   Each equation is one instanced grid whose vertex shader IS the equation.
   Moving a slider or the clock only changes a uniform, never the shader.
========================================================================= */
import * as THREE from "/virtual-lab/motorlab/three.module.js";

export const QUALITY = {
  lite: { grid: 36, dpr: 1 },
  standard: { grid: 72, dpr: 1.5 },
  high: { grid: 120, dpr: 2 },
};

const VERT = (glsl) => `${glsl}
in vec2 uv;
uniform mat4 modelViewMatrix, projectionMatrix;
out vec3 vN, vP; out vec2 vUv; flat out int vI;
vec3 at(vec2 p){ gu=p.x; gv=p.y; return graph(); }
void main(){
  gi=gl_InstanceID; vI=gi; vUv=uv;
  vec3 p=at(uv);
  // slope along u and v; stepped in from the edges, where many shapes pinch
  const float h=.002;
  vec2 q=clamp(uv,vec2(.004),vec2(.996));
  vec3 n=cross(at(q+vec2(h,0.))-at(q-vec2(h,0.)),at(q+vec2(0.,h))-at(q-vec2(0.,h)));
  float L=length(n);
  vN=mat3(modelViewMatrix)*(L>1e-12?n/L:vec3(0.,0.,1.));
  vec4 m=modelViewMatrix*vec4(p,1.);
  vP=m.xyz; gl_Position=projectionMatrix*m;
}`;

const FRAG = (glsl) => `${glsl}
in vec3 vN, vP; in vec2 vUv; flat in int vI;
uniform vec3 key, up;
out vec4 frag;
void main(){
  gi=vI; gu=clamp(vUv.x,0.,1.); gv=clamp(vUv.y,0.,1.);
  vec3 base=pow(graph(),vec3(2.2));
  vec3 V=normalize(-vP), N=normalize(vN);
  if(dot(N,V)<0.) N=-N;
  float d=dot(N,key), wrap=max((d+.35)/1.35,0.);
  float fill=max(dot(N,normalize(vec3(.75,.1,.65))),0.);
  float sky=.5+.5*dot(N,up);
  vec3 c=base*(vec3(1.,.97,.92)*wrap*.86+vec3(.8,.88,1.)*fill*.2+mix(vec3(.17,.14,.15),vec3(.33,.35,.4),sky));
  vec3 H=normalize(key+V);
  c+=vec3(.2)*pow(max(dot(N,H),0.),38.)*step(0.,d)+vec3(.05)*pow(1.-max(dot(N,V),0.),3.)*sky;
  frag=vec4(pow(min(c,1.),vec3(1./2.2)),1.);
}`;

export class Scene {
  constructor(canvas, labels) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders do their own gamma
    this.renderer.debug.onShaderError = (gl, p, vs, fs) => { this.shaderLog = gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || "link"; };
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.camera.up.set(0, 0, 1);
    this.view = { t: [0, 0, 2.4], d: 9.5, a: -0.25, e: 0.22 };
    this.box = [2.6, 4.6];
    this.meshes = new Map();
    this.values = {};
    this.shared = { key: { value: new THREE.Vector3() }, up: { value: new THREE.Vector3() } };
    this.labels = labels;
    this.setQuality("standard");
    this.frame();
  }

  setQuality(q) {
    this.quality = q;
    const n = QUALITY[q].grid, uv = [], ix = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) uv.push(i / n, j / n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    this.uv = new THREE.BufferAttribute(new Float32Array(uv), 2);
    this.ix = new THREE.BufferAttribute(new Uint16Array(ix), 1);
    for (const m of this.meshes.values()) { const c = m.geometry.instanceCount; m.geometry.dispose(); m.geometry = this.geometry(c); }
    this.dirty = true;
  }
  geometry(count) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("uv", this.uv);
    g.setIndex(this.ix);
    g.instanceCount = count;
    return g;
  }

  /* Match the drawn meshes to the compiled rows. A row with a mistake keeps
     its last good picture. */
  sync(rows, items) {
    const keep = new Set();
    for (const r of rows) {
      const it = items.get(r.id);
      if (it.kind !== "surface") continue;
      keep.add(r.id);
      let m = this.meshes.get(r.id);
      if (it.shader && !it.error) {
        const s = it.shader, key = s.position + s.color;
        if (!m || m.userData.key !== key) {
          const uniforms = { ...this.shared };
          for (const n of s.uniforms) uniforms["k_" + n] = this.uniform(n);
          const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms, vertexShader: VERT(s.position), fragmentShader: FRAG(s.color) });
          if (m) { m.material.dispose(); m.material = mat; m.geometry.instanceCount = s.count; }
          else {
            m = new THREE.Mesh(this.geometry(s.count), mat);
            m.frustumCulled = false;
            this.scene.add(m);
            this.meshes.set(r.id, m);
          }
          m.userData.key = key;
          m.userData.uses = s.uniforms;
        }
      }
      if (m) m.visible = !r.hidden;
    }
    for (const [id, m] of this.meshes) if (!keep.has(id)) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); this.meshes.delete(id); }
    this.dirty = true;
  }
  uniform(n) { return (this.values[n] ||= { value: 0 }); }
  set(n, v) { const u = this.uniform(n); if (u.value !== v) { u.value = v; this.dirty = true; } }
  uses(n) { for (const m of this.meshes.values()) if (m.visible && m.userData.uses.has(n)) return true; return false; }

  /* Box, floor grid and axes */
  frame() {
    const mk = (o) => { const l = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, opacity: o })); l.frustumCulled = false; this.scene.add(l); return l; };
    this.gridLines = mk(0.13); this.boxLines = mk(0.26); this.axisLines = mk(0.6);
    this.drawFrame();
  }
  drawFrame() {
    const [r, h] = this.box, g = [], b = [], c = [[-r, -r], [r, -r], [r, r], [-r, r]];
    for (let i = -Math.floor(r); i <= r; i++) g.push(i, -r, 0, i, r, 0, -r, i, 0, r, i, 0);
    c.forEach(([x, y], i) => { const [X, Y] = c[(i + 1) % 4]; b.push(x, y, 0, X, Y, 0, x, y, h, X, Y, h, x, y, 0, x, y, h); });
    const put = (l, a) => { l.geometry.dispose(); l.geometry = new THREE.BufferGeometry(); l.geometry.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); };
    put(this.gridLines, g); put(this.boxLines, b); put(this.axisLines, [-r, 0, 0, r, 0, 0, 0, -r, 0, 0, r, 0, 0, 0, 0, 0, 0, h]);
    this.drawn = this.box.join();
  }
  ink(css) { for (const l of [this.gridLines, this.boxLines, this.axisLines]) l.material.color.setStyle(css, THREE.LinearSRGBColorSpace); this.dirty = true; }

  resize(w, h) {
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[this.quality].dpr));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  render() {
    this.dirty = false;
    if (this.drawn !== this.box.join()) this.drawFrame();
    const { t, a, e } = this.view, d = this.view.d * Math.max(1, 1.02 / this.camera.aspect);
    this.camera.position.set(t[0] + d * Math.cos(e) * Math.sin(a), t[1] - d * Math.cos(e) * Math.cos(a), t[2] + d * Math.sin(e));
    this.camera.lookAt(...t);
    this.camera.updateMatrixWorld();
    const V = this.camera.matrixWorldInverse;
    this.shared.key.value.set(-0.42, 0.55, 0.72).normalize();
    this.shared.up.value.set(0, 0, 1).transformDirection(V);
    this.shaderLog = null;
    this.renderer.render(this.scene, this.camera);
    const [r, h] = this.box;
    for (const [k, p] of Object.entries({ x: [r * 1.07, 0, 0], y: [0, r * 1.07, 0], z: [0, 0, h * 1.03] })) {
      const q = new THREE.Vector3(...p).project(this.camera);
      this.labels[k].style.transform = `translate(${((q.x + 1) / 2) * this.w}px,${((1 - q.y) / 2) * this.h}px) translate(-50%,-50%)`;
    }
  }
}
