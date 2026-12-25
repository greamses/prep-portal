/* Studio lighting, for models that ask for it with look: "studio".
   The surfaces are the same equations. What changes is the light: a still picture is built up from
   many quick ones, each lit from a slightly different place on a soft lamp and on the sky, with a
   real shadow map every time. Averaged, they give soft shadows, dark creases and smooth edges.
   While the model is being turned there is one plain picture, so it stays quick. */
import * as T from "/virtual-lab/motorlab/three.module.js";

const STUFF = { plain: 0, skin: 1, cloth: 2, leather: 3, hair: 4, metal: 5, eye: 6, burlap: 7, fleece: 8, snow: 9, wood: 10, fur: 11 };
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
  uniform vec3 keyDir, skyDir, camPos;
  uniform sampler2D skyLit;
  uniform bool quick;
  float seen(sampler2D map, mat4 m, vec3 p, float bias) {
    vec3 q = (m * vec4(p,1.)).xyz * .5 + .5;
    if (any(lessThan(q.xy,vec2(0.))) || any(greaterThan(q.xy,vec2(1.)))) return 1.;
    return q.z - bias <= texture(map, q.xy).r ? 1. : 0.;
  }
  // the wall behind him: warm, brighter at the top right, darker in the corners
  uniform vec2 frame;
  vec3 wall() {
    vec2 q = gl_FragCoord.xy / frame;
    float glow = exp(-2.2*dot(q-vec2(.80,.86),q-vec2(.80,.86))), mid = exp(-3.2*dot(q-vec2(.5,.42),(q-vec2(.5,.42))*vec2(1.,.8)));
    return vec3(.330,.258,.196)*(.36+.70*mid+.85*glow);
  }
  // the room: dim and warm, a broad soft fill on the right, two strip lamps behind to edge him
  vec3 room(vec3 d) {
    vec3 c = mix(vec3(.17,.13,.105), vec3(.30,.275,.26), smoothstep(-.35,.75,d.z));
    c += vec3(.50,.48,.46) * smoothstep(.30,.95,dot(d,normalize(vec3(.62,-.75,.20))));
    c += vec3(5.2,4.7,4.0) * smoothstep(.74,.93,dot(d,normalize(vec3(.74,.55,.50))));
    c += vec3(3.0,2.8,2.6) * smoothstep(.78,.94,dot(d,normalize(vec3(-.82,.48,.35))));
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
    float x=local.x, y=local.y, z=local.z, u=param.x, v=param.y, i=copy;
    vec3 base = pow(${p.paint.dependencies.size ? p.paint.code : "solid"}, vec3(2.2));
    if (depthOnly) {
      // seen from the sky, this is what the surface hands on to whatever it covers
      vec3 g = normalize(cross(dFdx(world),dFdy(world)));
      frag = vec4(base*(.16+.50*abs(dot(g,keyDir))),1.);
      return;
    }
    vec3 N=normalize(normalW), V=normalize(camPos-world), T0=normalize(tangentW);
    if (dot(N,V)<0.) N=-N;
    vec3 geo=N;
    float rough=finish.x, metal=finish.y;
    vec3 sheen=vec3(0.), wrap=vec3(0.);
    vec3 bounce = base*vec3(.045,.035,.03);
    if (stuff==1) {
      base *= .93+.14*noise(local*21.);
      base = mix(base, base*vec3(1.08,.84,.8), .55*smoothstep(.5,.8,noise(local*46.)));
      N=grain(N,local,60.,.07); N=grain(N,local,130.,.16); N=grain(N,local,270.,.16);
      rough=mix(rough,.34,.5*noise(local*9.));
      wrap=vec3(.50,.17,.08);
    } else if (stuff==2) {
      // velvet lies one way or the other: brushed patches are paler, and every edge catches light
      float nap=noise(local*2.6+3.)*.6+noise(local*7.)*.4, worn=smoothstep(.55,.95,noise(local*1.9+9.)*.6+noise(local*5.)*.25+noise(local*31.)*.15);
      base *= .50+.55*nap; base=mix(base,base*1.5+vec3(.02,.008,.007),worn*.6);
      N=grain(N,local,18.,.10); N=grain(N,local,150.,.65);
      sheen=(base*3.4+vec3(.085,.020,.017))*(.5+.9*nap); wrap=vec3(.10);
    } else if (stuff==3) {
      float wear=noise(local*vec3(3.,3.,5.))*.6+noise(local*19.)*.4, crack=abs(noise(local*vec3(9.,9.,26.))-.5);
      base*=.55+.75*wear; base=mix(base,base*1.9+vec3(.018,.014,.010),smoothstep(.60,.90,wear)*.45);
      base*=.62+.38*smoothstep(.0,.05,crack);
      N=grain(N,local,14.,.07); N=grain(N,local,75.,.16); N=grain(N,local,190.,.2);
      rough*=.8+.55*noise(local*13.);
    } else if (stuff==5) {
      float old=noise(local*7.)*.5+noise(local*31.)*.5; rough=clamp(rough*(.7+1.2*old),.05,1.); base*=.42+.75*smoothstep(.2,.7,old); N=grain(N,local,16.,.10); N=grain(N,local,70.,.08);
    } else if (stuff==7) {
      float weave=.5+.27*sin(local.z*95.+3.*noise(local*8.))+.27*sin(atan(local.y,local.x)*125.+2.*noise(local*6.));
      base*=.38+.80*weave*clamp(1.7-length(fwidth(local))*30.,.35,1.)+.32*noise(local*5.)*noise(local*1.7);
      N=grain(N,local,48.,.4); wrap=vec3(.08); sheen=base*.35;
    } else if (stuff==8) {
      base*=.86+.2*noise(local*13.); N=grain(N,local,9.,.18); N=grain(N,local,60.,.35); wrap=vec3(.45,.42,.38); sheen=base*.3;
    } else if (stuff==9) {
      N=grain(N,local,7.,.35); N=grain(N,local,40.,.5); N=grain(N,local,160.,.5); wrap=vec3(.22,.26,.32);
    } else if (stuff==10) {
      float ring=noise(vec3(local.x*3.,local.y*42.,local.z*42.)); base*=.68+.5*ring; N=grain(N,local*vec3(.2,1.,1.),60.,.18);
    }
    vec3 L=keyDir, H=normalize(L+V);
    float keySeen = seen(keyMap,keyMatrix,world+geo*.012,.0012);
    float skySeen = quick ? .62+.2*geo.z : seen(skyMap,skyMatrix,world+geo*.02,.0025);
    vec3 sun = vec3(1.,.92,.82)*3.9, c;
    vec3 S = quick ? geo : skyDir;
    vec3 air = room(S) * skySeen;
    if (!quick && skySeen<.5) air = texture(skyLit, (skyMatrix*vec4(world,1.)).xy*.5+.5).rgb * 1.7;
    float nv=max(dot(N,V),0.), edge=pow(1.-nv,5.);
    if (stuff==4||stuff==11) {
      // a hair shines along its length, and passes on some of the light behind it
      float tl=dot(T0,L), tv=dot(T0,V), sl=sqrt(max(1.-tl*tl,0.)), sv=sqrt(max(1.-tv*tv,0.));
      float shift=.10*(hash(vec3(copy,3.,7.))-.5);
      float cosd=clamp(sl*sv-(tl+shift)*(tv+shift),0.,1.), wideD=clamp(sl*sv-(tl-.14)*(tv-.14),0.,1.);
      float through=pow(max(dot(-V,L),0.),3.);
      float facing=.62+.38*max(dot(geo,L),0.);
      c = base*sun*keySeen*(sl*.30*facing+.16*through)
        + sun*keySeen*(.07*pow(cosd,60.)+base*.12*pow(wideD,12.));
      if (stuff==11) c += base*(vec3(.16,.14,.12)+.10*keySeen)*(.45+.55*max(dot(geo,normalize(L+vec3(0.,0.,1.))),0.));
      c += base*base*vec3(.17,.145,.12);   // pale hair hands light on from strand to strand
      float ts=dot(T0,S);
      c += base*air*sqrt(max(1.-ts*ts,0.))*(quick?.62:1.15);
    } else {
      float nl=dot(N,L);
      vec3 lit=max((nl+wrap)/(1.+wrap),0.)/(1.+wrap);
      if (stuff==1) lit*=mix(vec3(1.),vec3(1.12,.97,.93),1.-smoothstep(0.,.5,abs(nl)));
      vec3 f0=mix(vec3(stuff==1?.028:.04),base,metal), F=f0+(1.-f0)*pow(1.-max(dot(H,V),0.),5.);
      vec3 diff=base*(1.-metal);
      c = diff*sun*lit*keySeen*.3183*1.55;
      c += sun*F*ggx(N,H,V,L,max(rough,.05))*max(nl,0.)*keySeen*(stuff==2||stuff==7||stuff==8?.18:.55);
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
    if (stuff==9) c += vec3(1.5)*step(.988,hash(floor(local*70.)))*keySeen*pow(nv,2.);
    if (stuff==1) c += sun*keySeen*.05*ggx(N,H,V,L,.33)*max(dot(N,L),0.)*.35;
    c += bounce*.6 + base*finish.w*2.;
    frag=vec4(c,1.);
  }`;

const floorShader = {
  vertexShader: `out vec3 world; void main(){ world=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
  fragmentShader: `precision highp float;${light}
    in vec3 world; out vec4 frag;
    uniform bool depthOnly, backdrop; uniform vec2 spread;
    void main(){
      if (depthOnly) discard;
      float k=seen(keyMap,keyMatrix,world,.0015);
      float s=quick?1.:seen(skyMap,skyMatrix,world,.003);
      if (backdrop) {
        float far=length(world.xy), lit=.40+.60*k;
        vec3 c=vec3(.375,.300,.232)*(lit*(quick?.9:.55+.45*mix(1.,s,smoothstep(0.,.4,skyDir.z))));
        c*=mix(1.,.62,smoothstep(2.,9.,far));
        frag=vec4(mix(c,wall(),smoothstep(4.,15.,far)),1.);
        return;
      }
      float dark=.50*(1.-k)+(skyDir.z>0.?.75*skyDir.z*(1.-s):0.);
      frag=vec4(vec3(.05,.04,.045)*dark,dark)*smoothstep(1.,.55,length(world.xy-vec2(spread.x,0.))/spread.y);
    }`,
};
const full = "out vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }";

export function studio(renderer) {
  const scene = new T.Scene(), batches = new Map(), grids = new Map();
  const camera = new T.PerspectiveCamera(), flat = new T.OrthographicCamera(), lamp = new T.OrthographicCamera(), dome = new T.OrthographicCamera();
  const shared = {
    sliders: { value: new Float32Array(16) }, t: { value: 0 }, camPos: { value: new T.Vector3() }, frame: { value: new T.Vector2() }, skyLit: { value: null },
    keyMap: { value: null }, skyMap: { value: null }, keyMatrix: { value: new T.Matrix4() }, skyMatrix: { value: new T.Matrix4() },
    keyDir: { value: new T.Vector3() }, skyDir: { value: new T.Vector3() }, quick: { value: true }, depthOnly: { value: false },
  };
  const depthTarget = (n) => {
    const d = new T.DepthTexture(n, n, T.UnsignedIntType);
    d.minFilter = d.magFilter = T.NearestFilter;
    return new T.WebGLRenderTarget(n, n, { depthTexture: d });
  };
  let keyT, skyT, one, sum, w = 0, h = 0, level = -1, count = 0, stamp = "", seenModel, radius = 5, middle = [0, 0, 3];
  const floor = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ glslVersion: T.GLSL3, ...floorShader, uniforms: { ...shared, spread: { value: new T.Vector2() }, backdrop: { value: false } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
  floor.frustumCulled = false; floor.renderOrder = 5;
  scene.add(floor);
  const quadScene = new T.Scene(), quadCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const add = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: full, uniforms: { map: { value: null } }, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    fragmentShader: "precision highp float; in vec2 at; out vec4 frag; uniform sampler2D map; void main(){ vec4 c=texture(map,at); frag=vec4(min(c.rgb,vec3(6.)),c.a); }" });
  const show = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: full, uniforms: { map: { value: null }, scale: { value: 1 } }, depthTest: false, depthWrite: false, blending: T.NoBlending,
    fragmentShader: `precision highp float; in vec2 at; out vec4 frag; uniform sampler2D map; uniform float scale;
      // the AgX curve: strong reds keep their folds instead of turning into flat red
      vec3 film(vec3 c){
        c=mat3(.842479,.0423283,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*(c*1.42);
        vec3 x=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.), x2=x*x, x4=x2*x2;
        c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
        c=pow(max(c,0.),vec3(1.30)); float l=dot(c,vec3(.2126,.7152,.0722)); c=l+1.12*(c-l);
        return clamp(mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.151074)*c,0.,1.);
      }
      void main(){ vec4 c=texture(map,at)*scale; float a=clamp(c.a,0.,1.);
        vec3 k=a>.001?c.rgb/a:vec3(0.); frag=vec4(film(k)*a,a); }` });
  const back = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: full, uniforms: shared, depthTest: false, depthWrite: false,
    fragmentShader: `precision highp float;${light} out vec4 frag; void main(){ frag=vec4(wall(),1.); }` });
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
      const many = p.strands > 500, share = many ? [0.3, 0.6, 1][detail] * (drag ? 0.45 : 1) : 1;
      const [nu, nv] = p.fine || [48, 32], g = many ? grid(nu, nv) : grid(...[nu, nv].map((n) => Math.max(8, Math.round(n * [0.5, 0.75, 1][detail]))));
      if (m.userData.grid !== g) { m.geometry.index = g.index; m.geometry.setAttribute("uv", g.attributes.uv); m.geometry.setAttribute("position", g.attributes.position); m.userData.grid = g; }
      const n = Math.max(1, Math.round(p.strands * share)), un = m.material.uniforms;
      const poses = p.matrices.slice(0, POSES);
      m.userData.count = (part) => {
        const k = Math.max(1, Math.round(n * (many ? part : 1)));
        un.strands.value = k; un.thin.value = p.strands / k;
        m.geometry.instanceCount = k * poses.length;
      };
      m.userData.count(1);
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
    floor.geometry = new T.PlaneGeometry(radius * 14, radius * 14).translate(0, 0, model.floor);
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
    for (const m of batches.values()) m.userData.count(0.4); // two hairs in five are enough to cast a shadow
    shared.keyMap.value = shared.skyMap.value = shared.skyLit.value = null; // never read a map while drawing into it
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
    shared.depthOnly.value = false;
    for (const m of batches.values()) m.userData.count(1);
    shared.keyMap.value = keyT.depthTexture; shared.skyMap.value = skyT.depthTexture; shared.skyLit.value = skyT.texture;
  }
  const spot = new T.Vector3(-0.5, -0.72, 0.56).normalize(), side = new T.Vector3(1, -1, 0).normalize(), up = new T.Vector3().crossVectors(side, spot);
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
      const k = count + 1, ang = 2 * Math.PI * part(k, 2), rad = drag ? 0 : 0.26 * Math.sqrt(part(k, 3));
      const key = shared.keyDir.value.copy(spot).addScaledVector(side, rad * Math.cos(ang)).addScaledVector(up, rad * Math.sin(ang)).normalize();
      aim(lamp, keyT, key, shared.keyMatrix);
      if (!drag) {
        const z = 1 - 1.35 * part(k, 5), s = Math.sqrt(Math.max(0, 1 - z * z)), f = 2 * Math.PI * part(k, 7);
        aim(dome, skyT, shared.skyDir.value.set(s * Math.cos(f), s * Math.sin(f), z), shared.skyMatrix);
      } else shared.skyDir.value.set(0, 0, 1);
      const jx = drag ? 0 : (part(k, 2) - 0.5) / W, jy = drag ? 0 : (part(k, 3) - 0.5) / H;
      const hw = cam.width / (2 * cam.scale), hh = cam.height / (2 * cam.scale);
      const lens = cam.away ? camera : flat, away = cam.away || 60;
      // the lens has a width: each picture looks from another point of it, all aimed at one distance
      const open = cam.away && !drag ? 0.011 * away * Math.sqrt(part(k, 5)) : 0, turn = 2 * Math.PI * part(k, 3);
      const ox = open * Math.cos(turn), oy = open * Math.sin(turn);
      const at = lens.position.set(...cam.eye).multiplyScalar(away); at.z += cam.z;
      shared.camPos.value.copy(at); if (!cam.away) shared.camPos.value.multiplyScalar(50);
      lens.up.set(...cam.up); lens.lookAt(0, 0, cam.z);
      at.addScaledVector(new T.Vector3(...cam.right), ox).addScaledVector(new T.Vector3(...cam.up), oy);
      lens.updateMatrixWorld();
      const n = cam.away ? Math.max(0.5, away - radius * 2.5) : 1, f = away + 200, sharp = Math.max(1, away - 1.1), z = cam.away ? n / away : 1;
      // what is `away` from the lens fills the frame; the sharpest place is a little nearer, at his face
      const sx = cam.away ? (-ox * n) / sharp : 0, sy = cam.away ? (-oy * n) / sharp : 0;
      lens.projectionMatrix[cam.away ? "makePerspective" : "makeOrthographic"]((-hw + 2 * hw * jx) * z + sx, (hw + 2 * hw * jx) * z + sx, (hh + 2 * hh * jy) * z + sy, (-hh + 2 * hh * jy) * z + sy, n, f);
      lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
      floor.visible = cam.set || cam.eye[2] > 0;
      floor.material.uniforms.backdrop.value = !!cam.set;
      shared.frame.value.set(W, H);
      renderer.setRenderTarget(one); renderer.clear();
      if (cam.set) { quad.material = back; renderer.render(quadScene, quadCamera); }
      renderer.render(scene, lens);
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
