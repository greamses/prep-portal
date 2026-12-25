import * as T from "/virtual-lab/motorlab/three.module.js";
import { fineness } from "./model.js";
import { SUN, lightShader, record } from "./studio.js";

// Shared UV lattice. All copies of a patch use one draw call. Only changing
// a formula changes shader source. Domain, pose, time and sliders are data.
const shared = `
  uniform float sliders[16];
  uniform float t;
  uniform int pass; // 0 the picture, 1 the plain shadow on the floor, 2 depth alone, 3 the record for Realistic
  varying vec3 localPoint;
  varying vec3 worldPoint;
  varying float copy;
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
    uniform float each; // copies of the group round this part
    vec3 surface(float u, float v) {
      return vec3(${p.xyz.map((s) => s.code).join(",")});
    }
    void main() {
      copy = floor(float(gl_InstanceID)/each);
      param = mix(limits.xz, limits.yw, uv);
      vec2 eps = .0004 * (limits.yw - limits.xz);
      localPoint = surface(param.x,param.y);
      vec4 world = instanceMatrix * vec4(localPoint,1.);
      worldPoint = world.xyz;
      if (pass == 2) {
        gl_Position = projectionMatrix * viewMatrix * world;
        return;
      }
      if (pass == 1) {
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
    ${record}
    layout(location = 0) out highp vec4 picture;
    layout(location = 1) out highp vec4 way;
    layout(location = 2) out highp vec4 stuff;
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
      way = stuff = vec4(0.);
      if (pass == 2) {
        if (finish.z < .5) discard;
        picture = vec4(1.);
        return;
      }
      if (pass == 1) {
        if (finish.z < 1.) discard;
        picture = vec4(.009,.007,.014,.14);
        return;
      }
      float x=localPoint.x, y=localPoint.y, z=localPoint.z, u=param.x, v=param.y, i=floor(copy+.5);
      vec3 pigment = ${p.paint.dependencies.size ? p.paint.code : "solid"};
      vec3 n=normalize(surfaceNormal);
      if (dot(n,eye)<0.) n=-n;
      if (pass == 3) {
        picture = vec4(clamp(pigment,0.,1.),finish.x);
        way = packed(relief(n,feel.x*(1.-.85*finish.y)));
        stuff = vec4(finish.y,feel.y,finish.w,1.);
        return;
      }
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
      picture=vec4(result,finish.z);
    }`;
  return { vertexShader, fragmentShader };
}

// Lattice lines across a part that stands alone and one of a crowd, and triangles for all crowds
// together: resting, then turning.
const FINE = {
  still: { alone: [30, 50, 90], crowd: [16, 28, 48], triangles: [250e3, 600e3, 1.2e6] },
  moving: { alone: [16, 24, 40], crowd: [8, 12, 20], triangles: [90e3, 140e3, 200e3] },
};
// Realistic fits itself to the machine: an old laptop stays on the first of these, a gaming one
// reaches the last. It starts low and climbs while the graphics chip answers quickly.
const REAL = {
  still: [
    { alone: 64, crowd: 28, triangles: 400e3, sun: 1024, ratio: 1.25, taps: [8, 8] },
    { alone: 128, crowd: 64, triangles: 1.6e6, sun: 2048, ratio: 1.5, taps: [16, 14] },
    { alone: 192, crowd: 96, triangles: 5e6, sun: 4096, ratio: 2, taps: [32, 24] },
  ],
  moving: [
    { alone: 24, crowd: 12, triangles: 60e3, sun: 1024, side: 480 },
    { alone: 40, crowd: 20, triangles: 200e3, sun: 1024, side: 800 },
    { alone: 90, crowd: 40, triangles: 1e6, sun: 2048, side: 1600 },
  ],
};
const FAR = 2000;

export function webgl(canvas, context) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, FAR),
    sunCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, FAR),
    batches = new Map();
  const lattice = new Map();
  const eye = new T.Vector3(),
    matrix = new T.Matrix4();
  const uniforms = {
    eye: { value: eye },
    sliders: { value: new Float32Array(16) },
    t: { value: 0 },
    pass: { value: 0 },
    fineGrain: { value: false },
    colours: { value: null },
    ways: { value: null },
    stuff: { value: null },
    eyeView: { value: null },
    eyeBack: { value: new T.Matrix4() },
    still: { value: true },
    taps: { value: new T.Vector2(8, 8) },
    slack: { value: 0.01 },
    sunMap: { value: null },
    sunMatrix: { value: new T.Matrix4() },
    sunSpan: { value: new T.Vector2(1, FAR) },
    eyeMap: { value: null },
    eyeSpan: { value: FAR },
    pixel: { value: new T.Vector3(1, 1, 1) },
  };
  renderer.autoClear = false;
  let resolution, previous, sunFor = {}, sunPicture, eyePicture;
  const power = { still: 0, moving: 0 },
    most = { still: 2, moving: 2 };
  const timed = new Uint8Array(4);
  // One triangle pair over the whole picture, on which the record is lit.
  const lamp = new T.Scene(),
    sheet = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...lightShader, uniforms, depthFunc: T.AlwaysDepth }));
  sheet.frustumCulled = false;
  lamp.add(sheet);

  function remove(mesh) {
    scene.remove(mesh);
    mesh.material.dispose();
    mesh.dispose();
  }
  const same = (a, b) => a.length === b.length && a.every((f, i) => f === b[i]);
  function sync(model, detail, drag) {
    // While turning, spend fewer triangles on the many small repeated pieces.
    // A stationary frame always restores the requested resolution.
    const real = detail === 3 && REAL[drag ? "moving" : "still"][power[drag ? "moving" : "still"]];
    const level = [detail, drag, real && real.triangles].join();
    if (previous === model && resolution === level) return;
    resolution = level;
    previous = model;
    uniforms.sliders.value.set(Object.values(model.vars));
    const { alone, crowd, triangles } = FINE[drag ? "moving" : "still"];
    const fine = real
      ? fineness(model, real.alone, real.crowd, real.triangles)
      : fineness(model, alone[detail], crowd[detail], triangles[detail]);
    const live = new Set();
    for (const p of model.patches) {
      live.add(p.id);
      let mesh = batches.get(p.id);
      const n = fine(p);
      if (!lattice.has(n)) lattice.set(n, new T.PlaneGeometry(1, 1, n, n / 2));
      const formulas = [...p.xyz.map((f) => f.code), p.paint.dependencies.size ? p.paint.code : "solid"];
      if (mesh && !same(mesh.userData.formulas, formulas)) {
        remove(mesh);
        mesh = null;
      }
      const count = p.matrices.length;
      if (!mesh || mesh.userData.room < count) {
        const material =
          mesh?.material ||
          new T.ShaderMaterial({
            ...shaders(p),
            glslVersion: T.GLSL3,
            side: T.DoubleSide,
            uniforms: {
              ...uniforms,
              limits: { value: new T.Vector4() },
              finish: { value: new T.Vector4() },
              feel: { value: new T.Vector2() },
              solid: { value: new T.Vector3() },
              each: { value: 1 },
            },
          });
        if (mesh) {
          scene.remove(mesh);
          mesh.dispose();
        }
        // room to grow, so that a slider adding copies does not make a new mesh for each one
        const room = 2 ** Math.ceil(Math.log2(count));
        mesh = new T.InstancedMesh(lattice.get(n), material, room);
        mesh.userData = { formulas, room };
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
      mat.uniforms.feel.value.set(p.bump, p.thin);
      mat.uniforms.each.value = count / p.copies;
      mat.transparent = p.alpha < 1;
      mat.depthWrite = !mat.transparent;
      if (p.matrices !== mesh.userData.pose) {
        p.matrices.forEach((m, i) => mesh.setMatrixAt(i, matrix.set(...m, 0, 0, 0, 1)));
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.userData.pose = p.matrices;
      }
    }
    for (const [id, mesh] of batches)
      if (!live.has(id)) {
        remove(mesh);
        batches.delete(id);
      }
  }

  function depthPicture(old, w, h, count = 1) {
    if (old?.width === w && old.height === h) return old;
    old?.dispose();
    return new T.WebGLRenderTarget(w, h, {
      count,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
    });
  }
  function take(target, from, pass) {
    // a picture cannot be read while it is being taken
    for (const k of ["sunMap", "eyeMap", "colours", "ways", "stuff"]) uniforms[k].value = null;
    uniforms.pass.value = pass;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, from);
    renderer.setRenderTarget(null);
    uniforms.pass.value = 0;
  }
  const bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  /** The sun does not move with the reader, so its picture is kept while the model only turns. */
  function sunlight(model, cam, t, drag, side) {
    const span = 1.7 * cam.size;
    const key = [span, cam.z, t].join();
    if (sunFor.model === model && sunFor.key === key && (drag || sunFor.side >= side && !sunFor.rough)) return;
    sunFor = { model, key, side, rough: drag };
    sunPicture = depthPicture(sunPicture, side, side);
    sunCamera.left = sunCamera.bottom = -span / 2;
    sunCamera.right = sunCamera.top = span / 2;
    sunCamera.position.set(...SUN).normalize().multiplyScalar(FAR / 2);
    sunCamera.position.z += cam.z;
    sunCamera.up.set(0, 0, 1);
    sunCamera.lookAt(0, 0, cam.z);
    sunCamera.updateProjectionMatrix();
    sunCamera.updateMatrixWorld();
    uniforms.sunMatrix.value.copy(bias).multiply(sunCamera.projectionMatrix).multiply(sunCamera.matrixWorldInverse);
    uniforms.sunSpan.value.set(span, FAR);
    uniforms.slack.value = Math.max(0.011, (drag ? 5 : 2.5) * (span / side));
    take(sunPicture, sunCamera, 2);
  }

  return {
    draw(model, cam, detail, t, drag) {
      const real = detail === 3;
      const set = REAL[drag ? "moving" : "still"][power[drag ? "moving" : "still"]];
      const begun = performance.now();
      sync(model, detail, drag);
      uniforms.t.value = t;
      uniforms.fineGrain.value = detail === 2 && !drag;
      const ratio = drag
        ? Math.min(real && power.moving === 2 ? 1 : 0.8, (real ? set.side : [390, 620, 900][detail]) / Math.max(cam.width, cam.height))
        : real
          ? set.ratio
          : Math.min(devicePixelRatio, [1, 1.5, 2][detail]);
      const w = Math.max(1, Math.round(cam.width * ratio)),
        h = Math.max(1, Math.round(cam.height * ratio));
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
      eye.set(...cam.eye);
      camera.left = -cam.width / (2 * cam.scale);
      camera.right = -camera.left;
      camera.top = cam.height / (2 * cam.scale);
      camera.bottom = -camera.top;
      camera.position.copy(eye).multiplyScalar(FAR / 2);
      camera.position.z += cam.z;
      camera.up.set(...cam.up);
      camera.lookAt(0, 0, cam.z);
      camera.updateProjectionMatrix();
      if (real) {
        sunlight(model, cam, t, drag, set.sun);
        if (!drag) uniforms.taps.value.set(...set.taps);
        // see-through parts leave no record: they are laid over the lit picture
        const glass = [...batches.values()].filter((m) => m.visible && m.material.transparent);
        for (const m of glass) m.visible = false;
        eyePicture = depthPicture(eyePicture, w, h, 3);
        take(eyePicture, camera, 3);
        uniforms.eyeMap.value = eyePicture.depthTexture;
        [uniforms.colours.value, uniforms.ways.value, uniforms.stuff.value] = eyePicture.textures;
        uniforms.sunMap.value = sunPicture.depthTexture;
        uniforms.pixel.value.set(1 / w, 1 / h, cam.scale * ratio);
        uniforms.eyeView.value = camera.matrixWorldInverse;
        uniforms.eyeBack.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
        uniforms.still.value = !drag;
        renderer.clear();
        renderer.render(lamp, camera);
        if (glass.length) {
          const solid = [...batches.values()].filter((m) => m.visible);
          for (const m of solid) m.visible = false;
          for (const m of glass) m.visible = true;
          renderer.render(scene, camera);
          for (const m of solid) m.visible = true;
        }
      } else {
        renderer.clear();
        if (!drag && detail === 2 && cam.eye[2] > 0) {
          uniforms.pass.value = 1;
          renderer.render(scene, camera);
          renderer.clearDepth();
          uniforms.pass.value = 0;
        }
        renderer.render(scene, camera);
      }
      if (!real || drag || most.still === 0) return false;
      if (power.still === most.still && power.proved) return false;
      // Wait for the chip, to learn what this picture cost. Only until the right step is known.
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, timed);
      const cost = performance.now() - begun;
      const warm = power.warm === power.still; // the first go also builds the shaders: it says nothing
      power.warm = power.still;
      if (!warm) return true;
      if (cost > 450 && power.still > 0) {
        most.still = --power.still;
        power.proved = true;
      } else if (cost < 110 && power.still < most.still) power.still++;
      else {
        most.still = power.still;
        power.proved = true;
        return false;
      }
      return true;
    },
    /** How long a frame takes while turning: finer when there is time to spare, never up again after a stumble. */
    pace(ms) {
      if (ms > 27 && power.moving > 0) most.moving = --power.moving;
      else if (ms < 21 && power.moving < most.moving) power.moving++;
      else return false;
      return true;
    },
    get power() {
      return power.still + "/" + power.moving;
    },
    dispose() {
      for (const mesh of batches.values()) remove(mesh);
      for (const g of lattice.values()) g.dispose();
      sunPicture?.dispose();
      eyePicture?.dispose();
      sheet.geometry.dispose();
      sheet.material.dispose();
      renderer.dispose();
    },
  };
}
