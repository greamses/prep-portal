import * as T from "/virtual-lab/motorlab/three.module.js";
import { shared as named } from "./math.js";
import { fineness } from "./model.js";
import { SUN, STUFF, lightShader, mistBytes, pileShader, record, surfaces } from "./studio.js";

// Shared UV lattice. All copies of a patch use one draw call. Only changing
// a formula changes shader source. Domain, pose, time and sliders are data.
const shared = `
  uniform float sliders[16];
  uniform float t;
  uniform bool flat_; // the plain shadow on the floor
  varying vec3 localPoint;
  varying vec3 worldPoint;
  varying float copy;
  varying vec3 along;
  varying vec3 surfaceNormal;
  varying vec2 param;
  float powerOf(float a, float b) {
    if (b == 0.0) return 1.0;
    if (a < 0.0 && b == floor(b)) return pow(-a,b) * (1.0-2.0*mod(b,2.0));
    return pow(max(a,0.),b);
  }
`;
/* A part has up to three shaders, each made when it is first wanted: "plain" for the everyday
   picture, "record" for what the Realistic lamp reads, and "depth" for what the lamp can see.
   They are kept apart because a graphics chip builds a shader again for every kind of picture it
   draws into, and that would stop the page. */
const open = (p) => (p.holes.length ? `for (int k=0;k<${p.holes.length};k++) if (distance(localPoint,holes[k].xyz)<holes[k].w) discard;` : "");
function shaders(p, kind) {
  const vertexShader =
    shared +
    `
    uniform vec4 limits;
    uniform float each; // copies of the group round this part
    uniform float strands, thinned; // drawn, and how many of the whole set each stands for
    vec3 surface(float u, float v, float i) {
      ${named(p.xyz.map((s) => s.tree))}
    }
    void main() {
      // strands of one copy come together; when only some are drawn they are taken evenly
      float i = floor(mod(float(gl_InstanceID),strands)*thinned);
      copy = strands > 1. ? i : floor(float(gl_InstanceID)/each);
      i = copy;
      param = mix(limits.xz, limits.yw, uv);
      vec2 eps = .0006 * (limits.yw - limits.xz);
      localPoint = surface(param.x,param.y,i);
      along = vec3(0.,0.,1.);
      vec4 world = instanceMatrix * vec4(localPoint,1.);
      worldPoint = world.xyz;
      ${kind === "depth" ? "gl_Position = projectionMatrix * viewMatrix * world;\n    }" : `
      if (flat_) {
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
      vec3 here = surface(u,v,i);
      vec3 du = surface(u+eps.x,v,i)-here;
      vec3 dv = surface(u,v+eps.y,i)-here;
      mat3 pose = mat3(instanceMatrix);
      along = pose*dv;
      vec3 normalDir = cross(normalize(pose*du), normalize(pose*dv));
      surfaceNormal = dot(normalDir,normalDir)>1e-12 ? normalize(normalDir) : vec3(0.,0.,1.);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`}`;
  if (kind === "depth")
    return {
      vertexShader,
      fragmentShader: `
    uniform vec4 finish;
    ${p.holes.length ? `varying vec3 localPoint;\n    uniform vec4 holes[${p.holes.length}];` : ""}
    layout(location = 0) out highp vec4 picture;
    void main() {
      ${open(p)}
      ${p.stuff === "water" ? "if (finish.z > -1.) discard;" : "if (finish.z < .5) discard;"}
      picture = vec4(1.);
    }`,
    };
  // Clear in the middle, where you look straight through it, and bright at the edges, where you look along it.
  const jelly = `
      float rim=pow(1.-abs(dot(n,eye)),1.7), wet=pow(max(0.,dot(n,normalize(vec3(-.35,-.35,.87)+eye))),160.);
      vec3 result=pigment*(.62+.30*max(0.,n.z)+.75*rim+finish.w)+.55*wet*(1.-finish.x);
      if (piled) result=pow(result,vec3(2.2)); // the pile is kept in light, not in ink
      picture=vec4(result,clamp(finish.z*(.42+1.9*rim)+.5*wet*(1.-finish.x),0.,1.));
    }`;
  const fragmentShader =
    shared +
    `
    uniform vec3 eyeFar;
    uniform vec4 stand; // where the reader stands inside the model, when w is 1
    uniform vec4 finish;
    ${p.holes.length ? `uniform vec4 holes[${p.holes.length}];` : ""}
    uniform vec3 solid;
    uniform bool fineGrain, piled;
    layout(location = 0) out highp ${kind === "record" ? "uvec4" : "vec4"} picture;
    ${kind === "record" ? record : ""}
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
      ${open(p)}
      if (flat_) {
        if (finish.z < 1.) discard;
        ${kind === "record" ? "" : "picture = vec4(.009,.007,.014,.14);"}
        return;
      }
      vec3 eye = stand.w>.5 ? normalize(stand.xyz-worldPoint) : eyeFar;
      float x=localPoint.x, y=localPoint.y, z=localPoint.z, u=param.x, v=param.y, i=floor(copy+.5);
      vec3 pigment = ${p.paint.dependencies.size ? p.paint.code : "solid"};
      vec3 n=normalize(surfaceNormal);
      ${p.stuff === "water" ? "if (dot(n,eye)>0.) discard; // only ever seen from inside" : ""}
      if (dot(n,eye)<0.) n=-n;
      ${kind === "record" ? `
        float rough = finish.x;
        ${surfaces[p.stuff] || surfaces.plain}
        // One picture, not three: for several at once the driver builds each shader a second time,
        // on its first drawing, and the whole page waits for it.
        picture = uvec4(bytes(vec4(clamp(pigment,0.,1.),clamp(rough,0.,1.))),
          bytes(packed(${p.stuff === "hair" ? "normalize(along+1e-9)" : "n"})),
          bytes(vec4(finish.y,feel.y,finish.w,${((STUFF[p.stuff] || 0) + 1).toFixed(1)}/10.)), 0u);
    }` : p.stuff === "water" ? "picture = vec4(pigment,finish.z); }" : p.stuff === "jelly" ? jelly : `
      if (stand.w>.5) {
        // Inside there is no sun. The reader carries a lamp, and the walls give some of its light back.
        vec3 q=worldPoint*21.;
        q+=1.7*sin(q.yzx*.63+1.3);
        n=normalize(n+.055*sin(q+2.*sin(q.zxy*.71))+.025*sin(q.zxy*2.9)); // wet and uneven, not turned on a lathe
        float far=distance(stand.xyz,worldPoint), facing=max(0.,dot(n,eye)), wet=1.-finish.x;
        float lit=.20+.12*n.z+1.05*facing/(1.+.42*far*far)+finish.w;
        lit+=.62*smoothstep(1.9,4.6,far)*(.55+.45*facing); // still outside, on the way in: daylight
        vec3 seen=pigment*lit;
        seen+=wet*(.30*pow(facing,90.)+.10*pow(max(0.,dot(n,normalize(eye+vec3(.4,-.3,.7)))),40.));
        picture=vec4(seen,finish.z);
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
    }`}`;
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
    { alone: 64, crowd: 28, triangles: 400e3, sun: 1024, ratio: 1.25, taps: [8, 8], fine: 0.6, strands: 0.3, passes: 24 },
    { alone: 128, crowd: 64, triangles: 1.6e6, sun: 2048, ratio: 1.5, taps: [16, 14], fine: 0.8, strands: 0.6, passes: 64 },
    { alone: 192, crowd: 96, triangles: 5e6, sun: 4096, ratio: 2, taps: [32, 24], fine: 1, strands: 1, passes: 96 },
  ],
  moving: [
    { alone: 24, crowd: 12, triangles: 60e3, sun: 1024, side: 480, fine: 0.3, strands: 0.1 },
    { alone: 40, crowd: 20, triangles: 200e3, sun: 1024, side: 800, fine: 0.45, strands: 0.22 },
    { alone: 90, crowd: 40, triangles: 1e6, sun: 2048, side: 1600, fine: 0.7, strands: 0.5 },
  ],
};
const FAR = 2000;
// A resting picture goes on improving for this long at most; a machine that could not show
// enough of it in that time keeps the first one. It appears once this many are on the pile.
const REST = 6000,
  ENOUGH = 10;

export function webgl(canvas, context) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new T.Scene(),
    outside = new T.OrthographicCamera(-1, 1, 1, -1, 0, FAR),
    inside = new T.PerspectiveCamera(60, 1, 0.02, 60),
    sunCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, FAR),
    batches = new Map();
  const lattice = new Map();
  let camera = outside;
  const eye = new T.Vector3(),
    matrix = new T.Matrix4();
  const mist = new T.Data3DTexture(mistBytes(), 32, 32, 32);
  mist.needsUpdate = true;
  const uniforms = {
    eye: { value: eye },
    eyeFar: { value: eye },
    stand: { value: new T.Vector4() },
    sliders: { value: new Float32Array(16) },
    t: { value: 0 },
    flat_: { value: false },
    mistMap: { value: mist },
    fineGrain: { value: false },
    piled: { value: false },
    noted: { value: null },
    eyeView: { value: null },
    eyeBack: { value: new T.Matrix4() },
    still: { value: true },
    taps: { value: new T.Vector2(8, 8) },
    slack: { value: 0.01 },
    sunMap: { value: null },
    sunMatrix: { value: new T.Matrix4() },
    sunSpan: { value: new T.Vector2(1, FAR) },
    sunWay: { value: new T.Vector3(...SUN).normalize() },
    skyMap: { value: null },
    skyMatrix: { value: new T.Matrix4() },
    skyWay: { value: new T.Vector3(0, 0, 1) },
    pile: { value: null },
    share: { value: 0 },
    eyeMap: { value: null },
    eyeSpan: { value: FAR },
    pixel: { value: new T.Vector3(1, 1, 1) },
  };
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = false; // asking for the report stops the page until each shader is built
  renderer.outputColorSpace = T.LinearSRGBColorSpace; // colours are finished here: one program serves page and targets
  let resolution, previous, sunFor = {}, sunPicture, eyePicture;
  const power = { still: 0, moving: 0 },
    most = { still: 2, moving: 2 };
  const timed = new Uint8Array(4);
  // One triangle pair over the whole picture, on which the record is lit.
  const lamp = new T.Scene(),
    sheet = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...lightShader, uniforms, depthFunc: T.AlwaysDepth }));
  sheet.frustumCulled = false;
  lamp.add(sheet);
  const once = sheet.material,
    twice = new T.ShaderMaterial({ ...lightShader, defines: { AGAIN: 1 }, uniforms, depthFunc: T.AlwaysDepth });

  function remove(mesh) {
    scene.remove(mesh);
    for (const m of Object.values(mesh.userData.looks)) m.dispose();
    mesh.dispose();
  }
  /** The lattice a part is traced on: its own, when it asks for one. */
  function grid(p, fine, share) {
    const k = fine(p);
    const [nu, nv] = p.fine
      ? [p.strands > 1 ? p.fine[0] : Math.max(10, Math.round(p.fine[0] * share)), Math.max(4, Math.round(p.fine[1] * share))]
      : [k, k / 2];
    const key = nu + "x" + nv;
    if (!lattice.has(key)) lattice.set(key, new T.PlaneGeometry(1, 1, nu, nv));
    return lattice.get(key);
  }
  /** Dress every part for one kind of picture. True when a shader had to be made for it. */
  function wear(kind, parts = batches.values()) {
    let made = false;
    for (const mesh of parts) {
      const { looks, own, part } = mesh.userData;
      if (!looks[kind]) {
        made = true;
        looks[kind] = new T.ShaderMaterial({ ...shaders(part, kind), glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: own });
      }
      const mat = (mesh.material = looks[kind]);
      mat.transparent = part.alpha < 1;
      mat.depthWrite = !mat.transparent;
    }
    return made;
  }
  const same = (a, b) => a.length === b.length && a.every((f, i) => f === b[i]);
  function sync(model, detail, drag) {
    // While turning, spend fewer triangles on the many small repeated pieces.
    // A stationary frame always restores the requested resolution.
    const real = detail === 3 && REAL[drag ? "moving" : "still"][power[drag ? "moving" : "still"]];
    const level = [detail, drag, real && real.triangles].join();
    if (previous === model && resolution === level) {
      // the same model, but a part of it may be growing (stage.js grow): how far it is traced can change
      for (const p of model.patches) batches.get(p.id)?.userData.own.limits.value.set(...p.range);
      return;
    }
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
      const n = grid(p, fine, real ? real.fine : [0.4, 0.6, 0.8][detail] * (drag ? 0.6 : 1));
      // on the move, a crowd of strands (the needles of a tree) keeps to a number that any chip can turn
      const most = real || !drag ? Infinity : Math.max(12, 16000 / p.matrices.length);
      const drawn = p.strands > 1 ? Math.max(1, Math.round(Math.min(most, p.strands * (real ? real.strands : [0.2, 0.4, 0.8][detail] * (drag ? 0.4 : 1))))) : 1;
      const formulas = [...p.xyz.map((f) => f.code), p.paint.dependencies.size ? p.paint.code : "solid", p.stuff, p.holes.length];
      if (mesh && !same(mesh.userData.formulas, formulas)) {
        remove(mesh);
        mesh = null;
      }
      const count = p.matrices.length;
      if (!mesh || mesh.userData.room < count) {
        const looks = mesh?.userData.looks || {},
          taught = mesh?.userData.taught || {},
          asked = mesh?.userData.asked || {};
        const own = mesh?.userData.own || {
          ...uniforms,
          limits: { value: new T.Vector4() },
          finish: { value: new T.Vector4() },
          feel: { value: new T.Vector2() },
          solid: { value: new T.Vector3() },
          holes: { value: [] },
          each: { value: 1 },
          strands: { value: 1 },
          thinned: { value: 1 },
        };
        if (mesh) {
          scene.remove(mesh);
          mesh.dispose();
        }
        // room to grow, so that a slider adding copies does not make a new mesh for each one
        const room = 2 ** Math.ceil(Math.log2(count));
        mesh = new T.InstancedMesh(n, undefined, room);
        mesh.userData = { formulas, room, looks, own, taught, asked };
        mesh.frustumCulled = false; // positions are generated on the GPU
        batches.set(p.id, mesh);
        scene.add(mesh);
      }
      mesh.visible = p.visible;
      mesh.geometry = n;
      const own = mesh.userData.own;
      mesh.userData.part = p;
      own.limits.value.set(...p.range);
      own.solid.value.set(...p.rgb);
      own.holes.value = p.holes.map((h) => new T.Vector4(...h));
      own.finish.value.set(p.rough, p.metal, p.alpha, p.glow);
      own.feel.value.set(p.bump, p.thin);
      own.each.value = count / p.copies;
      own.strands.value = drawn;
      own.thinned.value = p.strands / drawn;
      if (mesh.instanceMatrix.meshPerAttribute !== drawn) {
        // one pose serves all the strands of a copy
        mesh.instanceMatrix = new T.InstancedBufferAttribute(mesh.instanceMatrix.array, 16, false, drawn);
        mesh.userData.pose = null;
      }
      mesh.count = count * drawn;
      if (p.matrices !== mesh.userData.pose) {
        p.matrices.forEach((m, i) => mesh.setMatrixAt(i, matrix.set(...m, 0, 0, 0, 1)));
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

  function depthPicture(old, w, h, notes = false) {
    if (old?.width === w && old.height === h) return old;
    old?.dispose();
    return new T.WebGLRenderTarget(w, h, {
      ...(notes && { format: T.RGBAIntegerFormat, type: T.UnsignedIntType, internalFormat: "RGBA32UI" }),
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
    });
  }
  function take(target, from, kind, parts = [...batches.values()].filter((m) => m.visible)) {
    // a picture cannot be read while it is being taken
    for (const k of ["sunMap", "skyMap", "eyeMap", "noted"]) uniforms[k].value = null;
    wear(kind, parts);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, from);
    renderer.setRenderTarget(null);
  }
  /** The graphics chip builds a part's shader in the background, then stops once more when it is
      first used. So each part is asked for early, and drawn once, tiny, before it joins the
      picture: a big model comes together piece by piece and can be turned meanwhile.
      Answers how many visible parts are still to come. */
  const tiny = {};
  const known = new WeakSet(); // programs already drawn with: parts of one formula share theirs
  const FEW = 6; // too few to notice: waited for, and shown together
  const WAVE = 8; // asked for at a time, so that the first are not kept waiting by the last
  const rest = (ms) => new Promise((r) => setTimeout(r, ms));
  // see-through parts leave no record: they are laid over the lit picture
  const kindsOf = (m, real) => (!real ? ["plain"] : m.userData.part.alpha < 1 ? ["depth", "plain"] : ["depth", "record"]);
  /** Wait until the chip has finished what it was given, with the page free to answer meanwhile. */
  async function chipDone() {
    const fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    context.flush();
    do await rest(4);
    while (!gone && !context.isContextLost() && context.getSyncParameter(fence, context.SYNC_STATUS) !== context.SIGNALED);
    context.deleteSync(fence);
  }
  async function learn(real, drag, stale) {
    const last = (m) => kindsOf(m, real)[real ? 1 : 0];
    const visible = [...batches.values()].filter((m) => m.visible), total = visible.length;
    const todo = visible.filter((m) => !m.userData.taught[last(m)]);
    const tell = () => canvas.dispatchEvent(new CustomEvent("learning", { detail: Math.round(100 * (1 - todo.length / total)) }));
    if (!todo.length) return todo;
    todo.sort((a, b) => (a.userData.part.strands > 1) - (b.userData.part.strands > 1)); // shapes, then their hair
    const ask = async () => {
      let some = false;
      for (const m of todo.slice(0, WAVE)) for (const kind of kindsOf(m, real)) if (!m.userData.asked[kind]) {
        some = m.userData.asked[kind] = true;
        wear(kind, [m]);
        renderer.compile(m, camera, scene);
      }
      // the next question to the chip would stop the page until it has read all this
      if (some) await chipDone();
    };
    const built = (m) => m.userData.asked[last(m)] && kindsOf(m, real).every((k) => renderer.properties.get(m.userData.looks[k]).currentProgram?.isReady() ?? true);
    const all = todo.length <= FEW;
    if (!all) tell();
    const until = performance.now() + (drag ? 60 : 700);
    let some = todo.length < total;
    while (todo.length) {
      await ask();
      const k = todo.findIndex(built);
      if (k < 0) await rest(16);
      else {
        const [mesh] = todo.splice(k, 1), kind = last(mesh);
        const program = renderer.properties.get(mesh.userData.looks[kind]).currentProgram;
        if (program && known.has(program)) {
          mesh.userData.taught[kind] = some = true;
          continue;
        }
        const others = [...batches.values()], seen = others.map((m) => m.visible), count = mesh.count;
        for (const m of others) m.visible = m === mesh;
        mesh.count = 1;
        tiny[kind] ||= depthPicture(null, 4, 4, kind === "record");
        take(tiny[kind], camera, kind, [mesh]);
        others.forEach((m, n) => (m.visible = seen[n]));
        mesh.count = count;
        mesh.userData.taught[kind] = true;
        if (program) known.add(program);
        some = true;
        await chipDone();
        if (!all) tell();
        await rest(0);
      }
      if (gone || stale()) break; // something newer is waiting; what was learned is kept
      if (!all && some && performance.now() > until) break;
    }
    if (!todo.length) tell();
    return todo;
  }
  let gone = false;
  const bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  /** What a lamp far away in this direction sees. */
  function aim(way, span, z, matrix) {
    sunCamera.left = sunCamera.bottom = -span / 2;
    sunCamera.right = sunCamera.top = span / 2;
    sunCamera.position.copy(way).multiplyScalar(FAR / 2);
    sunCamera.position.z += z;
    const flat = Math.abs(way.z) > 0.95;
    sunCamera.up.set(0, flat ? 1 : 0, flat ? 0 : 1);
    sunCamera.lookAt(0, 0, z);
    sunCamera.updateProjectionMatrix();
    sunCamera.updateMatrixWorld();
    matrix.copy(bias).multiply(sunCamera.projectionMatrix).multiply(sunCamera.matrixWorldInverse);
  }
  const lampWay = new T.Vector3(...SUN).normalize(),
    lampSide = new T.Vector3(1, -1, 0).normalize(),
    lampUp = new T.Vector3().crossVectors(lampSide, lampWay).normalize();
  lampSide.crossVectors(lampWay, lampUp);
  // Halton's sequence: every new point falls in the widest gap left by the ones before
  const spread = (n, b) => { let f = 1, r = 0; for (; n; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r; };
  /** The sun does not move with the reader, so its picture is kept while the model only turns. */
  function sunlight(model, cam, t, drag, side) {
    const span = 1.7 * cam.size;
    const key = [span, cam.middle, t].join();
    if (sunFor.model === model && sunFor.key === key && (drag || sunFor.side >= side && !sunFor.rough)) return;
    sunFor = { model, key, side, rough: drag };
    sunPicture = depthPicture(sunPicture, side, side);
    uniforms.sunWay.value.copy(lampWay);
    aim(lampWay, span, cam.middle, uniforms.sunMatrix.value);
    uniforms.sunSpan.value.set(span, FAR);
    uniforms.slack.value = Math.max(0.011, (drag ? 5 : 2.5) * (span / side));
    take(sunPicture, sunCamera, "depth");
  }

  let lamps, lampsAgain, partial = false; // the lamp's own shaders; whether parts were missing last time
  let resting = null, pileOne, pileAll, soft; // the picture being improved
  const pileSheet = new T.Mesh(sheet.geometry, new T.ShaderMaterial({ ...pileShader, uniforms, depthTest: false, depthWrite: false }));
  pileSheet.frustumCulled = false;
  const heap = new T.Scene();
  heap.add(pileSheet);
  function floats(old, w, h) {
    if (old?.width === w && old.height === h) return old;
    old?.dispose();
    return new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  }

  const aimed = new T.Vector3();
  function look(cam, dx = 0, dy = 0) {
    const w = cam.width / cam.scale, h = cam.height / cam.scale;
    eye.set(...cam.eye);
    camera = cam.at ? inside : outside;
    uniforms.stand.value.set(cam.x, cam.y, cam.z, cam.at ? 1 : 0);
    if (cam.at) {
      camera.fov = (2 * Math.atan(cam.height / 2 / cam.focal) * 180) / Math.PI;
      camera.aspect = cam.width / cam.height;
      camera.position.set(...cam.at);
      camera.up.set(...cam.up);
      camera.lookAt(aimed.set(...cam.at).sub(eye));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return;
    }
    camera.left = w * (dx - 0.5);
    camera.right = w * (dx + 0.5);
    camera.top = h * (dy + 0.5);
    camera.bottom = h * (dy - 0.5);
    camera.position.copy(eye).multiplyScalar(FAR / 2);
    camera.position.add(aimed.set(cam.x, cam.y, cam.z));
    camera.up.set(...cam.up);
    camera.lookAt(aimed);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  /** The record of the parts, lit, into a target or onto the page. */
  function light(cam, w, h, ratio, target) {
    // see-through parts leave no record: they are laid over the lit picture
    const glass = [...batches.values()].filter((m) => m.visible && m.userData.part.alpha < 1);
    for (const m of glass) m.visible = false;
    eyePicture = depthPicture(eyePicture, w, h, true);
    take(eyePicture, camera, "record");
    uniforms.eyeMap.value = eyePicture.depthTexture;
    uniforms.noted.value = eyePicture.texture;
    uniforms.sunMap.value = sunPicture.depthTexture;
    uniforms.skyMap.value = soft?.depthTexture || null;
    uniforms.pixel.value.set(1 / w, 1 / h, cam.scale * ratio);
    uniforms.eyeView.value = camera.matrixWorldInverse;
    uniforms.eyeBack.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(lamp, camera);
    if (glass.length) {
      const solid = [...batches.values()].filter((m) => m.visible);
      for (const m of solid) m.visible = false;
      for (const m of glass) m.visible = true;
      wear("plain", glass);
      uniforms.piled.value = !!target;
      renderer.render(scene, camera);
      uniforms.piled.value = false;
      for (const m of solid) m.visible = true;
    }
    renderer.setRenderTarget(null);
  }
  /** One more picture on the pile. True while another would still help. */
  function improve(model, cam, t, set) {
    const r = resting, now = performance.now();
    if (r.done >= set.passes || now - r.begun > REST) return false;
    // a page that answers late is worse than a plainer picture
    if (r.done === 3 && (now - r.begun) / 3 > 420 && power.still > 0) {
      most.still = --power.still;
      resting = null;
      return true;
    }
    // no hope of enough pictures in the time: the first one stays
    if (r.done === 3 && ((now - r.begun) / 3) * ENOUGH > REST) return false;
    const { w, h, ratio } = r, k = ++r.done, span = 1.7 * cam.size, side = Math.min(2048, set.sun);
    const turn = 2 * Math.PI * spread(k, 2), out = 0.17 * Math.sqrt(spread(k, 3));
    const way = uniforms.sunWay.value.copy(lampWay).addScaledVector(lampSide, out * Math.cos(turn)).addScaledVector(lampUp, out * Math.sin(turn)).normalize();
    sunFor = {}; // the sun's own picture is used up here
    sunPicture = depthPicture(sunPicture, side, side);
    aim(way, span, cam.middle, uniforms.sunMatrix.value);
    uniforms.slack.value = Math.max(0.011, 2.5 * (span / side));
    take(sunPicture, sunCamera, "depth");
    const z = 1 - 1.35 * spread(k, 5), flat = Math.sqrt(Math.max(0, 1 - z * z)), round = 2 * Math.PI * spread(k, 7);
    uniforms.skyWay.value.set(flat * Math.cos(round), flat * Math.sin(round), z);
    soft = depthPicture(soft, side / 2, side / 2);
    aim(uniforms.skyWay.value, span, cam.middle, uniforms.skyMatrix.value);
    take(soft, sunCamera, "depth");
    look(cam, (spread(k, 2) - 0.5) / w, (spread(k, 3) - 0.5) / h);
    sheet.material = twice;
    pileOne = floats(pileOne, w, h);
    if (k === 1) {
      pileAll = floats(pileAll, w, h);
      renderer.setRenderTarget(pileAll);
      renderer.clear();
    }
    light(cam, w, h, ratio, pileOne);
    sheet.material = once;
    const m = pileSheet.material;
    const lay = (from, to, share) => {
      uniforms.pile.value = from.texture;
      uniforms.share.value = share;
      m.transparent = share === 0;
      m.blending = share === 0 ? T.CustomBlending : T.NoBlending;
      m.blendSrc = m.blendDst = T.OneFactor;
      renderer.setRenderTarget(to);
      renderer.render(heap, camera);
      uniforms.pile.value = null;
    };
    lay(pileOne, pileAll, 0);
    if (k >= ENOUGH) {
      renderer.setRenderTarget(null);
      renderer.clear();
      lay(pileAll, null, 1 / k);
    }
    renderer.setRenderTarget(null);
    // wait for the chip, so that pictures are not ordered faster than it can take them
    context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, timed);
    return true;
  }
  function lampReady(mat) {
    sheet.material = mat;
    const job = renderer.compileAsync(lamp, camera);
    sheet.material = once;
    return job;
  }
  const averages = !!(context.getExtension("EXT_color_buffer_float") || context.getExtension("EXT_color_buffer_half_float"));

  return {
    async draw(model, cam, detail, t, drag, doc, isolate, stale = () => false) {
      const real = detail === 3 && !cam.at; // inside, the reader's own lamp lights the picture
      if (cam.at) detail = Math.min(detail, 2);
      const set = REAL[drag ? "moving" : "still"][power[drag ? "moving" : "still"]];
      let begun = performance.now();
      const scenery = real && !drag && JSON.stringify([cam, t, power.still]);
      if (resting && resting.model === model && resting.scenery === scenery) return improve(model, cam, t, set);
      resting = null;
      sync(model, detail, drag);
      look(cam);
      if (real) lamps ||= lampReady(once); // first in the queue
      const missing = await learn(real, drag, stale);
      if (real) {
        await lamps;
        if (!missing.length) await (lampsAgain ||= lampReady(twice));
      }
      if (gone || stale()) return true;
      for (const m of missing) m.visible = false; // not ready yet
      if (missing.length || partial) sunFor = {};
      partial = missing.length > 0;
      if (!real) wear("plain", [...batches.values()].filter((m) => m.visible));
      begun = performance.now();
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
      look(cam);
      if (real) {
        sunlight(model, cam, t, drag, set.sun);
        if (!drag) uniforms.taps.value.set(...set.taps);
        uniforms.still.value = !drag;
        light(cam, w, h, ratio, null);
      } else {
        renderer.clear();
        if (!drag && detail === 2 && !cam.at && cam.eye[2] > 0) {
          uniforms.flat_.value = true;
          renderer.render(scene, camera);
          renderer.clearDepth();
          uniforms.flat_.value = false;
        }
        renderer.render(scene, camera);
      }
      if (missing.length) {
        for (const m of missing) m.visible = true;
        return true;
      }
      if (!real || drag) return false;
      if (!power.proved) {
        // Wait for the chip, to learn what this picture cost. Only until the right step is known.
        context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, timed);
        const cost = performance.now() - begun;
        const warm = power.warm === model && power.at === power.still; // the first go also builds the shaders
        power.warm = model;
        power.at = power.still;
        if (!warm) return true;
        // each picture on the pile is drawn three times: for the lamp, for the sky and for the eye
        if (cost > (averages ? 150 : 450) && power.still > 0) {
          most.still = --power.still;
          power.proved = true;
          return true;
        }
        if (cost < (averages ? 60 : 110) && power.still < most.still) {
          power.still++;
          return true;
        }
        most.still = power.still;
        power.proved = true;
      }
      if (!averages) return false;
      resting = { model, scenery, w, h, ratio, done: 0, begun: performance.now() };
      return true;
    },
    /** One frame of a video: this very moment, finished before it is handed over. False when it is no longer wanted.
        A single picture: a pile of only a few would leave the edges of their shadows showing. */
    async film(model, cam, t, ratio, stale) {
      const set = REAL.still[power.still];
      resting = null;
      sync(model, 3, false);
      look(cam);
      if (cam.at) {
        while ((await learn(false, false, stale)).length) if (gone || stale()) return false;
        const w = Math.round(cam.width * ratio), h = Math.round(cam.height * ratio);
        if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
        wear("plain", [...batches.values()].filter((m) => m.visible));
        uniforms.t.value = t;
        look(cam);
        renderer.clear();
        renderer.render(scene, camera);
        context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, timed);
        return true;
      }
      lamps ||= lampReady(once);
      while ((await learn(true, false, stale)).length) if (gone || stale()) return false;
      await lamps;
      if (gone || stale()) return false;
      const w = Math.round(cam.width * ratio), h = Math.round(cam.height * ratio);
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
      if (partial) sunFor = {};
      partial = false;
      uniforms.t.value = t;
      uniforms.fineGrain.value = false;
      uniforms.still.value = true;
      uniforms.taps.value.set(...set.taps);
      look(cam);
      sunlight(model, cam, t, false, set.sun);
      light(cam, w, h, ratio, null);
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, timed); // wait for the chip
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
      return power.still + "/" + power.moving + "/" + (resting?.done || 0);
    },
    dispose() {
      for (const mesh of batches.values()) remove(mesh);
      for (const g of lattice.values()) g.dispose();
      sunPicture?.dispose();
      gone = true;
      mist.dispose();
      for (const x of [eyePicture, soft, ...Object.values(tiny), pileOne, pileAll]) x?.dispose();
      pileSheet.material.dispose();
      sheet.geometry.dispose();
      once.dispose();
      twice.dispose();
      renderer.dispose();
    },
  };
}
