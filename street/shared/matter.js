// What things are made of: brick, stone, oak, plaster, cloth. Every pattern is a formula, worked out once by the graphics chip
// when the place opens, so nothing is downloaded. Each one gives colour, how rough it is, and its relief.
import * as THREE from 'three';
export const LITE = typeof navigator !== 'undefined' && (/Mobi|Android|Quest|iPhone|iPad/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || '')));

const HEAD = `precision highp float; precision highp int; varying vec2 q; uniform float uN, uAmp, uRep; uniform bool uFlat;
float hash(ivec2 p,int s){ uint h=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(s)*982451653u; h=(h^(h>>13))*1274126177u; return float((h^(h>>16))&0xffffffu)/16777215.; }
int wrap(int a,int n){ return ((a%n)+n)%n; }
float noise(vec2 p,ivec2 n,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); int x0=wrap(i.x,n.x),x1=wrap(i.x+1,n.x),y0=wrap(i.y,n.y),y1=wrap(i.y+1,n.y); return mix(mix(hash(ivec2(x0,y0),s),hash(ivec2(x1,y0),s),f.x),mix(hash(ivec2(x0,y1),s),hash(ivec2(x1,y1),s),f.x),f.y); }
float fbm(vec2 u,int n,int s,int o){ float t=0.,a=.5,w=0.; for(int i=0;i<o;i++){ t+=a*noise(u*float(n),ivec2(n),s+i); w+=a; a*=.5; n*=2; } return t/w; }
// how far to the nearest of the scattered points, and which one
vec3 cell(vec2 p,ivec2 n,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float a=9.,b=9.,k=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 g=ivec2(x,y),w=ivec2(wrap(i.x+x,n.x),wrap(i.y+y,n.y)); vec2 o=vec2(g)+vec2(hash(w,s),hash(w,s+1))-f; float d=dot(o,o); if(d<a){ b=a; a=d; k=hash(w,s+2); } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b),k); }
// sawn wood along y: slow bands, cathedral arches, fine fibres and dark pores
vec3 timber(float x,float y,float id,out float h,out float r){ int s=int(id*997.); ivec2 far=ivec2(4096); float bend=noise(vec2(x*1.3+id*31.,y*.55),far,s)*1.6+noise(vec2(x*4.,y*1.7+id*17.),far,s+1)*.35; float ring=fract(x*(3.+4.*id)+bend*4.2); ring=smoothstep(0.,.75,ring)*(1.-smoothstep(.86,1.,ring)); float fib=noise(vec2(x*70.+bend*6.,y*2.2),far,s+2)*.6+noise(vec2(x*190.,y*5.),far,s+3)*.4; float pore=smoothstep(.72,.9,noise(vec2(x*210.+bend*9.,y*16.),far,s+4))*(.2+.8*ring); vec3 c=mix(vec3(1.05,1.,.93),vec3(.72,.62,.5),ring*.6)*(.88+.22*fib); c*=1.-.26*pore; h=.5+.1*fib-.5*pore; r=.5-.07*fib+.2*pore; return c; }
`;
// metres across, how deep the relief goes in metres
const PATTERN = {
  oak: [1.2, .0011, `const int N=24; vec2 p=u*float(N); ivec2 i=ivec2(floor(p)); int k=wrap(i.x-i.y,12); bool a=k<6; float al=a?float(k)+fract(p.x):float(k-6)+1.-fract(p.y), ac=a?fract(p.y):fract(p.x); ivec2 w=a?ivec2(wrap(i.y,N),wrap(i.x-k,N)):ivec2(wrap(i.x,N),wrap(i.y+k-6,N)); float id=hash(w,a?1:2), id2=hash(w,7); float e=min(min(ac,1.-ac),min(al,6.-al)); float hh,rr; c=timber(ac*.5+id*40.,al*.5+id2*9.,id,hh,rr); c*=(.78+.32*id)*mix(vec3(1.03,1.,.95),vec3(1.,.985,1.03),id2); float g=smoothstep(.0,.028,e); c*=.32+.68*g; h=.35*hh+.65*smoothstep(0.,.07,e)+.12*(id2-.5); r=rr*(.86+.3*id2)+.35*(1.-g);`],
  grain: [1, .00035, `float hh,rr; float seam=floor(u.x*2.),id=hash(ivec2(int(seam),3),9); c=timber(fract(u.x*2.)*.5+id*9.,u.y,.37+.3*id,hh,rr); float e=min(u.y,1.-u.y); if(e<.12){ float h2,r2; vec3 b=timber(fract(u.x*2.)*.5+id*9.,(u.y<.5?u.y+1.:u.y-1.),.37+.3*id,h2,r2); float t=.5*(1.-e/.12); c=mix(c,b,t); hh=mix(hh,h2,t); rr=mix(rr,r2,t); } h=hh; r=rr;`],
  plaster: [2, .0016, `float a=fbm(u,3,11,4), f=fbm(u+a*.05,90,23,3), t=fbm(vec2(u.x,u.y),14,29,4); c=vec3(.93+.1*a+.05*(f-.5))*mix(vec3(1.02,1.,.97),vec3(.985,1.,1.02),t); h=.55*f+.45*t; r=.5+.1*(f-.5);`],
  render: [2.2, .004, `float a=fbm(u,3,11,5), f=fbm(u,120,23,2), s=fbm(vec2(u.x*3.,u.y),6,37,4); c=vec3(.84+.22*a)*(1.-.12*smoothstep(.55,.8,s))*(.92+.16*f); h=.75*f+.25*a; r=.52;`],
  stone: [1.1, .0011, `float a=fbm(u+.03*fbm(u,9,3,3),5,31,6), v=abs(fbm(u+vec2(a*.12),4,71,4)-.5); vec3 k=cell(u*46.,ivec2(46),37); float pit=smoothstep(.34,.12,k.x)*step(.88,k.z)*smoothstep(.4,.6,a)*(.3+.7*fract(k.z*37.)); c=mix(vec3(1.04,1.,.93),vec3(.86,.85,.84),a)*(.94+.1*fbm(u,60,5,2)); c=mix(c,c*vec3(1.08,1.02,.92),smoothstep(.035,.0,v)*.7); c*=1.-.45*pit; h=.6-.6*pit+.08*a; r=.44+.16*a+.4*pit;`],
  paving: [1.92, .0055, `float y=u.y*3.; int j=int(floor(y)); float x=u.x*2.+float(wrap(j,3))*.36; int i=int(floor(x)); vec2 f=vec2(fract(x),fract(y)); ivec2 w=ivec2(wrap(i,2),wrap(j,3)); float id=hash(w,41),id2=hash(w,42); float rough=fbm(u,26,43,4), big=fbm(u+id*.37,4,47,5); vec2 m=vec2(min(f.x,1.-f.x)*.96,min(f.y,1.-f.y)*.64); float e=min(m.x,m.y)+.006*(rough-.5); float joint=smoothstep(.003,.0085,e), edge=smoothstep(.004,.03,e); c=mix(vec3(1.05,.99,.9),vec3(.93,.96,1.),id2)*(.76+.26*id)*(.78+.3*big+.16*(rough-.5)); c*=1.-.28*smoothstep(.62,.8,fbm(u,7,53,5)); c=mix(vec3(.3,.29,.25),c,joint)*(.86+.14*edge); h=joint*(.55+.3*edge+.12*(id2-.5))+.16*rough; r=.52-.12*big*edge+.1*(1.-joint);`],
  setts: [1.68, .013, `float y=u.y*12.; int j=int(floor(y)); float x=u.x*8.+hash(ivec2(wrap(j,12),5),61); int i=int(floor(x)); ivec2 w=ivec2(wrap(i,8),wrap(j,12)); float id=hash(w,62),id2=hash(w,63); vec2 f=vec2(fract(x),fract(y)); vec2 g=vec2(.21,.14)*(f-.5); g+=.008*(vec2(fbm(u,30,64,2),fbm(u,30,66,2))-.5); vec2 b=vec2(.0885+.006*(id-.5),.057+.005*(id2-.5)); float ro=.02; vec2 z=abs(g)-b+ro; float d=length(max(z,0.))+min(max(z.x,z.y),0.)-ro; float on=smoothstep(.003,-.003,d); float grit=fbm(u,70,67,3), dome=1.-pow(clamp(length(g/b)*.78,0.,1.),3.); c=mix(vec3(1.06,.98,.88),vec3(.9,.95,1.02),id2)*(.66+.42*id)*(.8+.4*grit); c=mix(vec3(.36,.33,.27)*(.7+.6*grit),c,on); c*=.82+.18*smoothstep(.0,-.014,d); h=mix(.12+.12*grit,.42+.42*dome+.1*(id-.5)+.07*grit,on); r=mix(.6,.46-.13*dome+.1*grit,on);`],
  brick: [1.8, .006, `float y=u.y*24.; int j=int(floor(y)); float x=u.x*8.+(wrap(j,2)==1?.5:0.); int i=int(floor(x)); ivec2 w=ivec2(wrap(i,8),wrap(j,24)); float id=hash(w,81),id2=hash(w,82); vec2 f=vec2(fract(x),fract(y)); float grit=fbm(u,80,83,3), big=fbm(u,3,84,4); vec2 m=vec2(min(f.x,1.-f.x)*.225,min(f.y,1.-f.y)*.075); float e=min(m.x,m.y)+.004*(fbm(u,40,85,2)-.5); float on=smoothstep(.0038,.0072,e); c=mix(vec3(.78,.36,.24),vec3(.56,.27,.22),id2)*(.7+.42*id)*(.75+.5*grit); if(hash(w,87)>.93) c*=vec3(.6,.62,.7); c=mix(c,vec3(.95,.86,.76),.16*smoothstep(.5,.85,fbm(u,9,86,4))); vec3 lime=vec3(1.02,.94,.82)*(.7+.4*grit); c=mix(lime,c,on)*(.84+.3*big); h=mix(.2+.16*grit,.72+.18*grit+.12*(id-.5),on); r=.52+.06*grit;`],
  boards: [1, .003, `float x=u.x*9.; float f=fract(x); int i=wrap(int(floor(x)),9); float id=hash(ivec2(i,3),21),e=min(f,1.-f); float brush=noise(vec2(u.x*150.,u.y*3.),ivec2(150,3),22)*.6+noise(vec2(u.x*330.,u.y*7.),ivec2(330,7),23)*.4; float g=smoothstep(.0,.05,e); c=vec3((.95+.07*id)*(.95+.08*brush))*(.5+.5*g); h=.75*smoothstep(0.,.09,e)+.1*brush; r=.5+.12*(brush-.5)+.1*(1.-g);`],
  paint: [1.1, .0005, `float b=noise(vec2(u.x*26.+fbm(u,4,33,2)*2.,u.y*2.),ivec2(26,2),31)*.4+noise(vec2(u.x*170.,u.y*5.),ivec2(170,5),32)*.6, a=fbm(u,5,35,3); c=vec3(.95+.05*b+.04*(a-.5)); h=b; r=.46+.12*b+.1*(a-.5);`],
  weave: [.5, .0011, `const float n=96.; vec2 p=u*n; ivec2 i=ivec2(floor(p)); bool o=wrap(i.x+i.y,2)==1; vec2 f=fract(p); float a=o?sin(f.x*3.14159):sin(f.y*3.14159), b=o?sin(f.y*3.14159):sin(f.x*3.14159); float th=o?hash(ivec2(3,wrap(i.y,96)),5):hash(ivec2(wrap(i.x,96),9),5); h=a*.8+.2*b; c=vec3((.62+.3*a*b+.12*b)*(.86+.24*th)); r=.56;`],
  pile: [.5, .0014, `float a=fbm(u,64,3,3), b=fbm(u,9,8,4); c=vec3(.72+.42*a)*(.9+.2*b); h=a; r=.56;`],
  grass: [1.5, .012, `float h0=0.; vec3 g=vec3(.5,.6,.3); for(int k=0;k<5;k++){ float a=float(k)*2.4+.3; ivec2 m=k==0?ivec2(3,1):k==1?ivec2(-2,3):k==2?ivec2(1,-3):k==3?ivec2(3,2):ivec2(-3,1); vec2 p=vec2(dot(u,vec2(m))*26.,dot(u,vec2(-m.y,m.x))*7.); ivec2 n=ivec2(260,70); float b=noise(p+vec2(k*17,k*5),n,101+k),t=.45+.55*hash(ivec2(k,3),7); float e=smoothstep(.52,.78,b)*t; if(e>h0){ h0=e; g=mix(vec3(.7,.84,.42),vec3(1.02,1.06,.58),fract(b*7.3+t)); } } float big=fbm(u,3,120,4),dry=smoothstep(.55,.8,fbm(u,7,125,3)); c=g*(.42+.75*h0)*(.78+.4*big); c=mix(c,c*vec3(1.25,1.05,.75),dry*.5); h=h0; r=.56;`],
  bark: [.8, .02, `float w=fbm(u,5,91,3); vec3 k=cell(vec2(u.x*14.+w*2.4,u.y*5.+w*1.2),ivec2(14,5),92); float cr=smoothstep(.02,.34,k.y-k.x), g=fbm(u,40,95,3); c=vec3(.55+.55*cr)*(.72+.5*g)*mix(vec3(1.,.95,.88),vec3(.9,1.,.9),w); h=.75*cr+.25*g; r=.56;`],
  steel: [.6, .0002, `float a=fbm(u,50,97,3), b=fbm(u,6,99,4); c=vec3(.94+.1*b); h=a; r=.42+.24*b+.06*a;`],
};
let R0 = null; const cache = {}, white = { map: null, relief: null, mean: 1 };
export const usePainter = R => { R0 = R; };
export function pattern(kind) {
  if (cache[kind]) return cache[kind]; if (!R0 || !PATTERN[kind]) return cache[kind] = white;
  const R = R0, [rep, amp, body] = PATTERN[kind], n = { oak: 2048, setts: 1024, brick: 1024, paving: 1024 }[kind] || 1024, N = LITE ? n / 2 : n, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), one = (frag, w, o, u = {}) => {
    const t = new THREE.WebGLRenderTarget(w, w, { depthBuffer: false, generateMipmaps: w > 1, minFilter: w > 1 ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: LITE ? 4 : 8, ...o }), m = new THREE.ShaderMaterial({ toneMapped: false, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { uN: { value: w }, uAmp: { value: amp }, uRep: { value: rep }, uFlat: { value: false }, ...u }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: frag });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; scene.clear(); scene.add(mesh); const was = R.getRenderTarget(), xr = R.xr.enabled; R.xr.enabled = false; R.setRenderTarget(t); R.render(scene, cam); if (w === 1) { const px = new Uint8Array(4); R.readRenderTargetPixels(t, 0, 0, 1, 1, px); t.px = px; } R.setRenderTarget(was); R.xr.enabled = xr; m.dispose(); mesh.geometry.dispose(); return t; };
  const code = HEAD + `void pat(vec2 u,out vec3 c,out float h,out float r){ ${body} }\n`;
  const map = one(code + 'void main(){ vec3 c; float h,r; pat(fract(q),c,h,r); gl_FragColor=vec4(clamp(c/1.7,0.,1.),clamp(r,0.,1.)); }', N, { colorSpace: THREE.SRGBColorSpace }).texture;
  const relief = one(code + 'void main(){ vec3 c; float a,b,d,r,e=1./uN; pat(fract(q),c,a,r); pat(fract(q+vec2(e,0.)),c,b,r); pat(fract(q+vec2(0.,e)),c,d,r); float k=uAmp/(uRep*e); vec3 n=normalize(vec3((a-b)*k,(a-d)*k,1.)); gl_FragColor=vec4(n*.5+.5,a); }', N, {}).texture;
  const avg = one('precision highp float; varying vec2 q; uniform sampler2D t; void main(){ vec3 c=vec3(0.); for(int y=0;y<8;y++) for(int x=0;x<8;x++) c+=textureLod(t,(vec2(x,y)+.5)/8.,7.).rgb; gl_FragColor=vec4(c/64.,1.); }', 1, {}, { t: { value: map } }), mean = (avg.px[0] * .3 + avg.px[1] * .59 + avg.px[2] * .11) / 255 || .5; avg.dispose();
  return cache[kind] = { map, relief, mean };
}

/* Baked surfaces: light comes from the lightmap, only reflections stay live. The relief bends the baked light as well,
   as if it came mostly from one side, so that brick and plaster look solid without any lamp being worked out. */
export const LAMPSIDE = new THREE.Vector3(-.35, .75, .56).normalize(), SUNSIDE = new THREE.Vector3(-.62, .95, .5).normalize();
export function baked(m, o = {}) {
  const from = o.sun ? SUNSIDE : LAMPSIDE, deep = o.deep ?? 1;
  m.onBeforeCompile = s => {
    s.uniforms.uFrom = { value: from }; s.uniforms.uDeep = { value: deep };
    s.fragmentShader = 'uniform vec3 uFrom; uniform float uDeep;\n' + s.fragmentShader
      .replace('#include <map_fragment>', o.grainy ? '#ifdef USE_MAP\n vec4 grainOf=texture2D(map,vMapUv); diffuseColor.rgb*=grainOf.rgb*(.9+.2*smoothstep(.2,.8,texture2D(map,vMapUv*.137+.31).g));\n#endif' : '#include <map_fragment>')
      .replace('#include <roughnessmap_fragment>', o.grainy ? 'float roughnessFactor=clamp(roughness*2.*grainOf.a,.05,1.);' : '#include <roughnessmap_fragment>')
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\([^;]*;/, '').replace('irradiance += lightMapIrradiance;', `
        #ifdef USE_NORMALMAP_TANGENTSPACE
          { vec3 L=normalize((viewMatrix*vec4(uFrom,0.)).xyz); lightMapIrradiance*=mix(1.,clamp((dot(normal,L)+.55)/max(.2,dot(nonPerturbedNormal,L)+.55),.35,1.8),uDeep); }
        #endif
        irradiance += lightMapIrradiance;`) + `
      #ifdef USE_LIGHTMAP
        radiance *= clamp(dot(lightMapIrradiance, vec3(.4)), .0, 1.);
      #endif`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.);');
  };
  m.customProgramCacheKey = () => 'baked' + (o.grainy ? 'g' : ''); return m;
}
// a baked material from one line of a list: [colour, roughness, metal, pattern, metres per repeat]
export function made([col, rough, metal, tex], light, more = {}) {
  const t = tex && pattern(tex), on = t && t.map, o = { color: col, roughness: rough, metalness: metal, lightMap: light, lightMapIntensity: 16, ...more }; if (on) { o.map = t.map; o.normalMap = t.relief; const k = more.relief ?? 1; o.normalScale = new THREE.Vector2(k, k); } delete o.sun; delete o.relief;
  const m = new THREE.MeshStandardMaterial(o); if (on) m.color.multiplyScalar(1 / t.mean); return baked(m, { grainy: !!on, sun: more.sun });
}
