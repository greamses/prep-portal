import * as T from "/virtual-lab/motorlab/three.module.js";
import { studio } from "./studio.js";

// Shared UV lattice. All copies of a patch use one draw call. Only changing
// a formula changes shader source. Domain, pose, time and sliders are data.
const shared = `
  uniform float sliders[16];
  uniform float t;
  uniform bool shadowPass;
  varying vec3 localPoint;
  varying vec3 surfaceNormal;
  varying vec2 param;
  float powerOf(float a, float b) {
    if (b == 0.0) return 1.0;
    if (a < 0.0 && b == floor(b)) return pow(-a,b) * (1.0-2.0*mod(b,2.0));
    return pow(a,b);
  }
`;
function shaders(p) {
  const vertexShader =
    shared +
    `
    uniform vec4 limits;
    vec3 surface(float u, float v) {
      return vec3(${p.xyz.map((s) => s.code).join(",")});
    }
    void main() {
      param = mix(limits.xz, limits.yw, uv);
      vec2 eps = .0004 * (limits.yw - limits.xz);
      localPoint = surface(param.x,param.y);
      vec4 world = instanceMatrix * vec4(localPoint,1.);
      if (shadowPass) {
        // Project the same deformed geometry onto the floor along the light ray.
        world.xy += vec2(.52,.62) * world.z / .87;
        world.z = 0.;
        gl_Position = projectionMatrix * viewMatrix * world;
        return;
      }
      // At a pole or a cone tip an entire parameter edge can be a single point.
      // Take the limiting normal from just inside instead of normalizing zero.
      vec2 inner = clamp(param, limits.xz+eps, limits.yw-eps);
      float u = inner.x, v = inner.y;
      vec3 du = surface(u+eps.x,v)-surface(u-eps.x,v);
      vec3 dv = surface(u,v+eps.y)-surface(u,v-eps.y);
      mat3 pose = mat3(instanceMatrix);
      vec3 normalDir = cross(normalize(pose*du), normalize(pose*dv));
      surfaceNormal = dot(normalDir,normalDir)>1e-12 ? normalize(normalDir) : vec3(0.,0.,1.);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  const fragmentShader =
    shared +
    `
    uniform vec3 eye;
    uniform vec4 finish;
    uniform vec3 solid;
    uniform bool fineGrain;
    vec3 rgb(float r,float g,float b) { return clamp(vec3(r,g,b)/255.,0.,1.); }
    vec3 wheel(float h) {
      return clamp(2.*abs(mod(h/60.+vec3(0.,4.,2.),6.)-3.)-3.,-1.,1.);
    }
    vec3 hsv(float h,float s,float b) {
      return clamp(b,0.,1.)*(1.+.5*clamp(s,0.,1.)*(wheel(h)-1.));
    }
    vec3 hsl(float h,float s,float b) {
      float l=clamp(b,0.,1.);
      return l+min(l,1.-l)*clamp(s,0.,1.)*wheel(h);
    }
    vec3 blend(vec3 a,vec3 b,float w) { return mix(a,b,clamp(w,0.,1.)); }
    void main() {
      if (shadowPass) {
        if (finish.z < 1.) discard;
        gl_FragColor = vec4(.009,.007,.014,.14);
        return;
      }
      float x=localPoint.x, y=localPoint.y, z=localPoint.z, u=param.x, v=param.y;
      vec3 pigment = ${p.paint.dependencies.size ? p.paint.code : "solid"};
      vec3 n=normalize(surfaceNormal);
      if (dot(n,eye)<0.) n=-n;
      vec3 sun=normalize(vec3(-.52,-.62,.87));
      float rough=finish.x, metal=finish.y;
      float light=.68+.35*max(0.,dot(n,sun))+.09*n.z;
      float shine=pow(max(0.,dot(n,normalize(sun+eye))),mix(125.,6.,rough));
      vec3 reflected=reflect(-eye,n);
      float sky=.68+.47*smoothstep(-.18,.17,reflected.z)+.3*pow(abs(reflected.x),12.);
      vec3 result=pigment*(mix(light,sky,metal)+finish.w);
      if (fineGrain) {
        // Fine fibres stay attached to the fabric as the camera turns.
        vec3 cell = fract(floor(localPoint*190.)*vec3(.1031,.11369,.13787));
        cell += dot(cell,cell.yzx+19.19);
        float noise = fract((cell.x+cell.y)*cell.z)-.5;
        result *= 1.+.08*noise*rough*(1.-metal);
      }
      result += mix(vec3(1.),pigment,metal*.55)*shine*(1.-rough)*(.43+.62*metal);
      result += .09*pow(max(0.,1.-abs(dot(n,eye))),3.);
      gl_FragColor=vec4(result,finish.z);
    }`;
  return { vertexShader, fragmentShader };
}

export function webgl(canvas, context) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(),
    batches = new Map();
  const lattice = new Map();
  const eye = new T.Vector3(),
    matrix = new T.Matrix4();
  const uniforms = {
    eye: { value: eye },
    sliders: { value: new Float32Array(16) },
    t: { value: 0 },
    shadowPass: { value: false },
    fineGrain: { value: false },
  };
  renderer.autoClear = false;
  let resolution, previous, lit;
  function remove(mesh) {
    scene.remove(mesh);
    mesh.material.dispose();
    mesh.dispose();
  }
  function sync(model, detail, drag) {
    // While turning, spend fewer triangles on the many small repeated pieces.
    // A stationary frame always restores the requested resolution.
    const level = detail + (drag ? 3 : 0);
    if (previous === model && resolution === level) return;
    resolution = level;
    previous = model;
    uniforms.sliders.value.set(Object.values(model.vars));
    const live = new Set();
    for (const p of model.patches) {
      live.add(p.id);
      let mesh = batches.get(p.id);
      const repeated = p.matrices.length >= 4;
      const n = (repeated ? [16, 28, 48, 8, 12, 20] : [30, 50, 90, 16, 24, 40])[level];
      if (!lattice.has(n)) lattice.set(n, new T.PlaneGeometry(1, 1, n, n / 2));
      const key = JSON.stringify([
        p.xyz.map((f) => f.code),
        p.paint.dependencies.size ? p.paint.code : "solid",
        p.matrices.length,
      ]);
      if (mesh && mesh.userData.key !== key) {
        remove(mesh);
        mesh = null;
      }
      if (!mesh) {
        const material = new T.ShaderMaterial({
          ...shaders(p),
          side: T.DoubleSide,
          uniforms: {
            ...uniforms,
            limits: { value: new T.Vector4() },
            finish: { value: new T.Vector4() },
            solid: { value: new T.Vector3() },
          },
        });
        mesh = new T.InstancedMesh(lattice.get(n), material, p.matrices.length);
        mesh.userData.key = key;
        mesh.frustumCulled = false; // positions are generated on the GPU
        batches.set(p.id, mesh);
        scene.add(mesh);
      }
      mesh.visible = p.visible;
      mesh.geometry = lattice.get(n);
      const mat = mesh.material;
      mat.uniforms.limits.value.set(...p.range);
      mat.uniforms.solid.value.set(...p.rgb);
      mat.uniforms.finish.value.set(p.rough, p.metal, p.alpha, p.glow);
      mat.transparent = p.alpha < 1;
      mat.depthWrite = !mat.transparent;
      const pose = JSON.stringify(p.matrices);
      if (pose !== mesh.userData.pose) {
        p.matrices.forEach((m, i) => mesh.setMatrixAt(i, matrix.set(...m, 0, 0, 0, 1)));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.userData.pose = pose;
      }
    }
    for (const [id, mesh] of batches)
      if (!live.has(id)) {
        remove(mesh);
        batches.delete(id);
      }
  }
  return {
    draw(model, cam, detail, t, drag) {
      if (model.look === "studio") return (lit ||= studio(renderer)).draw(model, cam, detail, t, drag, canvas);
      renderer.setRenderTarget(null);
      sync(model, detail, drag);
      uniforms.t.value = t;
      uniforms.fineGrain.value = detail === 2 && !drag;
      const ratio = drag
        ? Math.min(0.8, [390, 620, 900][detail] / Math.max(cam.width, cam.height))
        : Math.min(devicePixelRatio, [1, 1.5, 2][detail]);
      const w = Math.max(1, Math.round(cam.width * ratio)),
        h = Math.max(1, Math.round(cam.height * ratio));
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
      eye.set(...cam.eye);
      camera.left = -cam.width / (2 * cam.scale);
      camera.right = -camera.left;
      camera.top = cam.height / (2 * cam.scale);
      camera.bottom = -camera.top;
      camera.position.copy(eye).multiplyScalar(100);
      camera.position.z += cam.z;
      camera.up.set(...cam.up);
      camera.lookAt(0, 0, cam.z);
      camera.updateProjectionMatrix();
      renderer.clear();
      if (!drag && detail === 2 && cam.eye[2] > 0) {
        uniforms.shadowPass.value = true;
        renderer.render(scene, camera);
        renderer.clearDepth();
        uniforms.shadowPass.value = false;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      lit?.dispose();
      for (const mesh of batches.values()) remove(mesh);
      for (const g of lattice.values()) g.dispose();
      renderer.dispose();
    },
  };
}
