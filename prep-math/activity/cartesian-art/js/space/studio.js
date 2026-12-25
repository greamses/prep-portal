/* Studio lighting, for models that ask for it with look: "studio".
   The surfaces are the same equations. What changes is the light: a still picture is built up from
   many quick ones, each lit from a slightly different place on a soft lamp and on the sky, with a
   real shadow map every time. Averaged, they give soft shadows, dark creases and smooth edges.
   While the model is being turned there is one plain picture, so it stays quick. */
import * as T from "/virtual-lab/motorlab/three.module.js";

const STUFF = { plain: 0, skin: 1, cloth: 2, leather: 3, hair: 4, metal: 5, eye: 6, burlap: 7 };
const POSES = 16;
const SAMPLES = [24, 48, 96];

const common = `
  precision highp float; precision highp int;
  uniform float sliders[16];
  uniform float t;
  float powerOf(float a, float b) {
    if (b == 0.0) return 1.0;
    if (a < 0.0 && b == floor(b)) return pow(-a,b) * (1.0-2.0*mod(b,2.0));
    return pow(max(a,0.),b);
  }`;

const vertex = (p) => `${common}
  uniform vec4 limits;
  uniform mat4 poses[${POSES}];
  uniform int strands;
  uniform float thin;
  uniform bool depthOnly;
  out vec3 local, world, normalW, tangentW;
  out vec2 param;
  flat out float copy;
  vec3 surface(float u, float v, float i) { return vec3(${p.xyz.map((s) => s.code).join(",")}); }
  void main() {
    // when fewer strands are drawn, take them evenly from the whole set
    float i = floor(float(gl_InstanceID % strands) * thin);
    mat4 pose = poses[gl_InstanceID / strands];
    copy = i;
    param = mix(limits.xz, limits.yw, uv);
    local = surface(param.x, param.y, i);
    world = (pose * vec4(local,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
    normalW = tangentW = vec3(0.,0.,1.);
    if (depthOnly) return; // a shadow needs only the place, not the slope
    vec2 eps = .0008 * (limits.yw - limits.xz);
    vec2 q = clamp(param, limits.xz+eps, limits.yw-eps);
    vec3 du = mat3(pose) * (surface(q.x+eps.x,q.y,i)-surface(q.x-eps.x,q.y,i));
    vec3 dv = mat3(pose) * (surface(q.x,q.y+eps.y,i)-surface(q.x,q.y-eps.y,i));
    vec3 n = cross(normalize(du+1e-12), normalize(dv+1e-12));
    normalW = dot(n,n) > 1e-10 ? normalize(n) : vec3(0.,0.,1.);
    tangentW = normalize(dv+1e-12);
  }`;

const light = `
  uniform sampler2D keyMap, skyMap;
  uniform mat4 keyMatrix, skyMatrix;
  uniform vec3 keyDir, skyDir, eye;
  uniform bool quick;
  float seen(sampler2D map, mat4 m, vec3 p, float bias) {
    vec3 q = (m * vec4(p,1.)).xyz * .5 + .5;
    if (any(lessThan(q.xy,vec2(0.))) || any(greaterThan(q.xy,vec2(1.)))) return 1.;
    return q.z - bias <= texture(map, q.xy).r ? 1. : 0.;
  }
  // the room: a pale ceiling, a cool window on the right, warm floor, two strip lamps behind
  vec3 room(vec3 d) {
    vec3 c = mix(vec3(.30,.25,.21), vec3(.62,.66,.72), smoothstep(-.35,.75,d.z));
    c += vec3(.55,.68,.9) * smoothstep(.55,.95,dot(d,normalize(vec3(.9,-.35,.25))));
    c += vec3(2.6,2.5,2.4) * smoothstep(.72,.93,dot(d,normalize(vec3(.72,.62,.42))));
    c += vec3(1.7,1.75,1.9) * smoothstep(.76,.94,dot(d,normalize(vec3(-.8,.55,.35))));
    return c;
  }`;

const fragment = (p) => `${common}${light}
  in vec3 local, world, normalW, tangentW;
  in vec2 param;
  flat in float copy;
  uniform vec4 finish;
  uniform vec3 solid;
  uniform int stuff;
  uniform bool depthOnly;
  out vec4 frag;
  vec3 rgb(float r,float g,float b) { return clamp(vec3(r,g,b)/255.,0.,1.); }
  vec3 wheel(float h) { return clamp(2.*abs(mod(h/60.+vec3(0.,4.,2.),6.)-3.)-3.,-1.,1.); }
  vec3 hsv(float h,float s,float b) { return clamp(b,0.,1.)*(1.+.5*clamp(s,0.,1.)*(wheel(h)-1.)); }
  vec3 hsl(float h,float s,float b) { float l=clamp(b,0.,1.); return l+min(l,1.-l)*clamp(s,0.,1.)*wheel(h); }
  vec3 blend(vec3 a,vec3 b,float w) { return mix(a,b,clamp(w,0.,1.)); }
  float hash(vec3 p) { p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
  float noise(vec3 p) {
    vec3 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    vec2 e=vec2(0.,1.);
    return mix(mix(mix(hash(a),hash(a+e.yxx),f.x),mix(hash(a+e.xyx),hash(a+e.yyx),f.x),f.y),
               mix(mix(hash(a+e.xxy),hash(a+e.yxy),f.x),mix(hash(a+e.xyy),hash(a+e.yyy),f.x),f.y),f.z);
  }
  // roughen a normal with noise of a given size, fading out before it is finer than a pixel
  vec3 grain(vec3 n, vec3 p, float size, float depth) {
    float keep = clamp(1.4 - length(fwidth(p))*size, 0., 1.);
    if (keep <= 0.) return n;
    vec3 q = p*size; float a = noise(q); const float e=.35;
    vec3 g = vec3(noise(q+vec3(e,0,0))-a, noise(q+vec3(0,e,0))-a, noise(q+vec3(0,0,e))-a)/e;
    return normalize(n - depth*keep*(g - n*dot(g,n)));
  }
  float ggx(vec3 n, vec3 h, vec3 v, vec3 l, float r) {
    float a=r*r, a2=a*a, nh=max(dot(n,h),0.), nl=max(dot(n,l),0.), nv=max(dot(n,v),.05);
    float d=nh*nh*(a2-1.)+1., k=(r+1.)*(r+1.)/8.;
    return a2/(3.14159*d*d) * .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
  }
  void main() {
    if (depthOnly) { frag = vec4(1.); return; }
    float x=local.x, y=local.y, z=local.z, u=param.x, v=param.y, i=copy;
    vec3 base = pow(${p.paint.dependencies.size ? p.paint.code : "solid"}, vec3(2.2));
    vec3 N=normalize(normalW), V=eye, T0=normalize(tangentW);
    if (dot(N,V)<0.) N=-N;
    vec3 geo=N;
    float rough=finish.x, metal=finish.y;
    vec3 sheen=vec3(0.), wrap=vec3(0.);
    vec3 bounce = base*vec3(.045,.035,.03);
    if (stuff==1) {
      base *= .93+.14*noise(local*21.);
      base = mix(base, base*vec3(1.08,.84,.8), .55*smoothstep(.5,.8,noise(local*46.)));
      N=grain(N,local,95.,.10); N=grain(N,local,240.,.12);
      wrap=vec3(.42,.16,.09);
    } else if (stuff==2) {
      base *= .74+.42*noise(local*3.3)*noise(local*9.+4.)+.2*noise(local*70.);
      N=grain(N,local,14.,.10); N=grain(N,local,130.,.55);
      sheen=mix(base,vec3(.75,.32,.28),.35)*1.1; wrap=vec3(.12);
    } else if (stuff==3) {
      N=grain(N,local,26.,.14); N=grain(N,local,85.,.24);
      rough*=.85+.4*noise(local*17.); base*=.8+.4*noise(local*11.);
    } else if (stuff==5) {
      rough*=.75+.6*noise(local*38.); N=grain(N,local,60.,.04);
    } else if (stuff==7) {
      float weave=.5+.25*sin(local.z*170.+3.*noise(local*8.))+.25*sin(atan(local.y,local.x)*230.);
      base*=.55+.5*weave*clamp(1.6-length(fwidth(local))*60.,0.,1.)+.28*noise(local*5.);
      N=grain(N,local,48.,.4); wrap=vec3(.08); sheen=base*.35;
    }
    vec3 L=keyDir, H=normalize(L+V);
    float keySeen = seen(keyMap,keyMatrix,world+geo*.012,.0012);
    float skySeen = quick ? .62+.2*geo.z : seen(skyMap,skyMatrix,world+geo*.02,.0025);
    vec3 sun = vec3(1.,.93,.84)*3.1, c;
    vec3 S = quick ? geo : skyDir;
    vec3 air = room(S) * skySeen;
    float nv=max(dot(N,V),0.), edge=pow(1.-nv,5.);
    if (stuff==4) {
      // a hair shines along its length, and passes on some of the light behind it
      float tl=dot(T0,L), tv=dot(T0,V), sl=sqrt(max(1.-tl*tl,0.)), sv=sqrt(max(1.-tv*tv,0.));
      float shift=.10*(hash(vec3(copy,3.,7.))-.5);
      float cosd=clamp(sl*sv-(tl+shift)*(tv+shift),0.,1.), wideD=clamp(sl*sv-(tl-.14)*(tv-.14),0.,1.);
      float through=pow(max(dot(-V,L),0.),3.);
      float facing=.62+.38*max(dot(geo,L),0.);
      c = base*sun*keySeen*(sl*.30*facing+.16*through)
        + sun*keySeen*(.10*pow(cosd,70.)+base*.13*pow(wideD,14.));
      c += base*vec3(.20,.19,.185);   // pale hair hands light on from strand to strand
      float ts=dot(T0,S);
      c += base*air*sqrt(max(1.-ts*ts,0.))*(quick?.62:1.15);
    } else {
      float nl=dot(N,L);
      vec3 lit=max((nl+wrap)/(1.+wrap),0.)/(1.+wrap);
      if (stuff==1) lit*=mix(vec3(1.),vec3(1.12,.97,.93),1.-smoothstep(0.,.5,abs(nl)));
      vec3 f0=mix(vec3(stuff==1?.028:.04),base,metal), F=f0+(1.-f0)*pow(1.-max(dot(H,V),0.),5.);
      vec3 diff=base*(1.-metal);
      c = diff*sun*lit*keySeen*.3183*1.55;
      c += sun*F*ggx(N,H,V,L,max(rough,.05))*max(nl,0.)*keySeen*(stuff==2||stuff==7?.25:.55);
      float ns=quick?.55:max(dot(N,S),0.);
      if (stuff==1&&!quick) { vec3 w=wrap*.6; c+=diff*air*max((dot(N,S)+w)/(1.+w),0.)*1.25; }
      else c += diff*air*ns*1.3;
      // the room, mirrored; rough things blur it toward its average
      vec3 R=reflect(-V,N), back=mix(room(R),vec3(.55,.55,.57),clamp(rough*1.25,0.,1.));
      float gloss=(1.-rough)*(1.-rough*.5);
      c += back*(f0+(max(vec3(1.-rough),f0)-f0)*edge)*mix(gloss,1.,metal)*mix(.45+.55*skySeen,1.,metal*.5);
      if (sheen.r>0.) c += sheen*pow(1.-nv,2.6)*(air*.55+sun*.10*keySeen*max(nl+.3,0.));
      if (stuff==6) { c += vec3(1.3)*pow(max(dot(N,H),0.),900.)*keySeen; }
    }
    c += bounce + base*finish.w*2.;
    frag=vec4(c,1.);
  }`;

const floorShader = {
  vertexShader: `out vec3 world; void main(){ world=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
  fragmentShader: `precision highp float;${light}
    in vec3 world; out vec4 frag;
    uniform bool depthOnly; uniform vec2 spread;
    void main(){
      if (depthOnly) discard;
      float k=seen(keyMap,keyMatrix,world,.0015);
      float s=quick?1.:seen(skyMap,skyMatrix,world,.003);
      float dark=.50*(1.-k)+(skyDir.z>0.?.75*skyDir.z*(1.-s):0.);
      frag=vec4(vec3(.05,.04,.045)*dark,dark)*smoothstep(1.,.55,length(world.xy-vec2(spread.x,0.))/spread.y);
    }`,
};
const full = "out vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }";

export function studio(renderer) {
  const scene = new T.Scene(), batches = new Map(), grids = new Map();
  const camera = new T.OrthographicCamera(), lamp = new T.OrthographicCamera(), dome = new T.OrthographicCamera();
  const shared = {
    sliders: { value: new Float32Array(16) }, t: { value: 0 }, eye: { value: new T.Vector3() },
    keyMap: { value: null }, skyMap: { value: null }, keyMatrix: { value: new T.Matrix4() }, skyMatrix: { value: new T.Matrix4() },
    keyDir: { value: new T.Vector3() }, skyDir: { value: new T.Vector3() }, quick: { value: true }, depthOnly: { value: false },
  };
  const depthTarget = (n) => {
    const d = new T.DepthTexture(n, n, T.UnsignedIntType);
    d.minFilter = d.magFilter = T.NearestFilter;
    return new T.WebGLRenderTarget(n, n, { depthTexture: d });
  };
  let keyT, skyT, one, sum, w = 0, h = 0, level = -1, count = 0, stamp = "", seenModel, radius = 5, middle = [0, 0, 3];
  const floor = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ glslVersion: T.GLSL3, ...floorShader, uniforms: { ...shared, spread: { value: new T.Vector2() } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
  floor.frustumCulled = false; floor.renderOrder = 5;
  scene.add(floor);
  const quadScene = new T.Scene(), quadCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const add = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: full, uniforms: { map: { value: null } }, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    fragmentShader: "precision highp float; in vec2 at; out vec4 frag; uniform sampler2D map; void main(){ vec4 c=texture(map,at); frag=vec4(min(c.rgb,vec3(6.)),c.a); }" });
  const show = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: full, uniforms: { map: { value: null }, scale: { value: 1 } }, depthTest: false, depthWrite: false, blending: T.NoBlending,
    fragmentShader: `precision highp float; in vec2 at; out vec4 frag; uniform sampler2D map; uniform float scale;
      vec3 film(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec4 c=texture(map,at)*scale; float a=clamp(c.a,0.,1.);
        vec3 k=a>.001?c.rgb/a:vec3(0.); frag=vec4(pow(film(k),vec3(1./2.2))*a,a); }` });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), add);
  quad.frustumCulled = false; quadScene.add(quad);

  function grid(nu, nv) {
    const k = nu + "x" + nv;
    if (!grids.has(k)) grids.set(k, new T.PlaneGeometry(1, 1, nu, nv));
    return grids.get(k);
  }
  const drop = (m) => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); };
  function sync(model, detail, drag) {
    shared.sliders.value.set(Object.values(model.vars));
    const live = new Set();
    let far = 0.5, top = 1;
    for (const p of model.patches) {
      live.add(p.id);
      let m = batches.get(p.id);
      const key = JSON.stringify([p.xyz.map((f) => f.code), p.paint.dependencies.size ? p.paint.code : "solid"]);
      if (m && m.userData.key !== key) { drop(m); m = null; }
      if (!m) {
        const material = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vertex(p), fragmentShader: fragment(p), side: T.DoubleSide, uniforms: { ...shared,
          limits: { value: new T.Vector4() }, finish: { value: new T.Vector4() }, solid: { value: new T.Vector3() }, stuff: { value: 0 }, strands: { value: 1 }, thin: { value: 1 },
          poses: { value: Array.from({ length: POSES }, () => new T.Matrix4()) } } });
        m = new T.Mesh(new T.InstancedBufferGeometry(), material);
        m.frustumCulled = false; m.userData.key = key;
        batches.set(p.id, m); scene.add(m);
      }
      m.visible = p.visible;
      const many = p.strands > 1, share = many ? [0.3, 0.6, 1][detail] * (drag ? 0.45 : 1) : 1;
      const [nu, nv] = p.fine || [48, 32], g = many ? grid(nu, nv) : grid(...[nu, nv].map((n) => Math.max(8, Math.round(n * [0.5, 0.75, 1][detail]))));
      if (m.userData.grid !== g) { m.geometry.index = g.index; m.geometry.setAttribute("uv", g.attributes.uv); m.geometry.setAttribute("position", g.attributes.position); m.userData.grid = g; }
      const n = Math.max(1, Math.round(p.strands * share)), un = m.material.uniforms;
      un.strands.value = n; un.thin.value = p.strands / n;
      const poses = p.matrices.slice(0, POSES);
      m.geometry.instanceCount = n * poses.length;
      poses.forEach((q, i) => un.poses.value[i].set(...q, 0, 0, 0, 1));
      un.limits.value.set(...p.range); un.solid.value.set(...p.rgb);
      un.finish.value.set(p.rough, p.metal, p.alpha, p.glow); un.stuff.value = STUFF[p.stuff] || 0;
      if (p.visible) for (const q of poses) { far = Math.max(far, Math.hypot(q[3], q[7])); top = Math.max(top, q[11]); }
    }
    for (const [id, m] of batches) if (!live.has(id)) { drop(m); batches.delete(id); }
    radius = model.bounds?.[0] || Math.max(far + 2, top / 2 + 2);
    middle = [0, 0, model.bounds?.[1] || top / 2];
    floor.scale.set(radius * 6, radius * 6, 1);
    floor.geometry.dispose();
    floor.geometry = new T.PlaneGeometry(radius * 6, radius * 6);
    floor.material.uniforms.spread.value.set(0, radius * 2.4);
  }
  function aim(cam, target, dir, matrix) {
    const r = radius * 1.05;
    cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 0.1; cam.far = 6 * r;
    cam.position.copy(dir).multiplyScalar(3 * r).add(new T.Vector3(...middle));
    cam.up.set(0, Math.abs(dir.z) > 0.95 ? 1 : 0, Math.abs(dir.z) > 0.95 ? 0 : 1);
    cam.lookAt(...middle);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    matrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    shared.depthOnly.value = true;
    shared.keyMap.value = shared.skyMap.value = null; // never read a map while drawing into it
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
    shared.depthOnly.value = false;
    shared.keyMap.value = keyT.depthTexture; shared.skyMap.value = skyT.depthTexture;
  }
  const spot = new T.Vector3(-0.62, -0.62, 0.62).normalize(), side = new T.Vector3(1, -1, 0).normalize(), up = new T.Vector3().crossVectors(side, spot);
  const part = (n, b) => { let f = 1, r = 0; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r; };

  return {
    /** Draws once more. Answers true while the picture is still getting better. */
    draw(model, cam, detail, time, drag, canvas) {
      const ratio = drag ? 0.75 : Math.min(devicePixelRatio, [1, 1.5, 2][detail]);
      const W = Math.max(1, Math.round(cam.width * ratio)), H = Math.max(1, Math.round(cam.height * ratio));
      if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
      if (level !== detail || !keyT) {
        for (const x of [keyT, skyT]) { x?.depthTexture.dispose(); x?.dispose(); }
        keyT = depthTarget([1024, 2048, 3072][detail]); skyT = depthTarget([512, 1024, 1536][detail]);
        shared.keyMap.value = keyT.depthTexture; shared.skyMap.value = skyT.depthTexture; level = detail;
      }
      if (W !== w || H !== h) {
        one?.dispose(); sum?.dispose();
        one = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType }); sum = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, depthBuffer: false });
        w = W; h = H;
      }
      const now = JSON.stringify([cam, detail, drag, time, W, H]);
      if (seenModel !== model || stamp !== now) { sync(model, detail, drag); seenModel = model; stamp = now; count = 0; renderer.setRenderTarget(sum); renderer.clear(); }
      if (count >= SAMPLES[detail]) return false;
      shared.t.value = time; shared.quick.value = drag;
      const k = count + 1, ang = 2 * Math.PI * part(k, 2), rad = drag ? 0 : 0.17 * Math.sqrt(part(k, 3));
      const key = shared.keyDir.value.copy(spot).addScaledVector(side, rad * Math.cos(ang)).addScaledVector(up, rad * Math.sin(ang)).normalize();
      aim(lamp, keyT, key, shared.keyMatrix);
      if (!drag) {
        const z = 1 - 1.35 * part(k, 5), s = Math.sqrt(Math.max(0, 1 - z * z)), f = 2 * Math.PI * part(k, 7);
        aim(dome, skyT, shared.skyDir.value.set(s * Math.cos(f), s * Math.sin(f), z), shared.skyMatrix);
      } else shared.skyDir.value.set(0, 0, 1);
      shared.eye.value.set(...cam.eye);
      const jx = drag ? 0 : (part(k, 2) - 0.5) / W, jy = drag ? 0 : (part(k, 3) - 0.5) / H;
      const hw = cam.width / (2 * cam.scale), hh = cam.height / (2 * cam.scale);
      camera.left = -hw + 2 * hw * jx; camera.right = hw + 2 * hw * jx; camera.top = hh + 2 * hh * jy; camera.bottom = -hh + 2 * hh * jy;
      camera.near = 1; camera.far = 200;
      camera.position.set(...cam.eye).multiplyScalar(60); camera.position.z += cam.z;
      camera.up.set(...cam.up); camera.lookAt(0, 0, cam.z); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      floor.visible = cam.eye[2] > 0;
      renderer.setRenderTarget(one); renderer.clear(); renderer.render(scene, camera);
      quad.material = add; add.uniforms.map.value = one.texture;
      renderer.setRenderTarget(sum); renderer.render(quadScene, quadCamera);
      count++;
      quad.material = show; show.uniforms.map.value = sum.texture; show.uniforms.scale.value = 1 / count;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(quadScene, quadCamera);
      return !drag && count < SAMPLES[detail];
    },
    dispose() {
      for (const m of batches.values()) drop(m);
      for (const g of grids.values()) g.dispose();
      for (const x of [keyT, skyT, one, sum]) x?.dispose();
    },
  };
}
