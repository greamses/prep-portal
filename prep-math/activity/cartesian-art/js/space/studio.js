/* The Realistic picture: the light of a small photo studio, written as shader source.
   The parts first leave a record of themselves: colour, direction and material at each pixel.
   One pass over that record then lights it, so the cost follows the size of the picture and not
   the number of parts, and a formula being typed never waits for the lighting to be built again.
   The sun's soft shadows come from a depth picture taken from where it stands. */

export const SUN = [-0.52, -0.62, 0.87];

/** What a part can be made of. The lamp treats each in its own way. */
export const STUFF = { plain: 0, skin: 1, cloth: 2, leather: 3, hair: 4, metal: 5, eye: 6, burlap: 7, fleece: 8, water: 9, jelly: 10 };

/** The surface of each stuff, close to. Only its own lines go into a part's shader. */
export const surfaces = {
  skin: `
    pigment*=.965+.07*mist(localPoint*21.);
    pigment=mix(pigment,pigment*vec3(1.03,.92,.9),.55*smoothstep(.5,.8,mist(localPoint*46.)));
    n=grain(grain(n,localPoint,95.,.10),localPoint,240.,.12);`,
  cloth: `
    pigment*=pow(.74+.42*mist(localPoint*3.3)*mist(localPoint*9.+4.)+.2*mist(localPoint*70.),.45);
    n=grain(grain(n,localPoint,14.,.10),localPoint,130.,.55);`,
  leather: `
    n=grain(grain(n,localPoint,26.,.14),localPoint,85.,.24);
    rough*=.85+.4*mist(localPoint*17.); pigment*=pow(.8+.4*mist(localPoint*11.),.45);`,
  metal: `
    rough*=.75+.6*mist(localPoint*38.); n=grain(n,localPoint,60.,.04);`,
  burlap: `
    float weave=.5+.25*sin(z*170.+3.*mist(localPoint*8.))+.25*sin(atan(y,x)*230.);
    pigment*=pow(.55+.5*weave*clamp(1.6-length(fwidth(localPoint))*60.,0.,1.)+.28*mist(localPoint*5.),.45);
    n=grain(n,localPoint,48.,.4);`,
  fleece: `
    pigment*=pow(.86+.2*mist(localPoint*13.),.45);
    n=grain(grain(n,localPoint,9.,.18),localPoint,60.,.35);`,
  hair: "",
  eye: "",
  plain: "\n    n=relief(n,feel.x*(1.-.85*finish.y));",
};

/** The numbers behind mist(): 32 x 32 x 32 random bytes, always the same, that repeat. */
export function mistBytes() {
  const N = 32,
    one = new Uint8Array(N ** 3),
    four = new Uint8Array(4 * N ** 3);
  let seed = 7;
  for (let k = 0; k < one.length; k++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    one[k] = seed >>> 24;
  }
  const at = (x, y, z) => one[(x % N) + N * ((y % N) + N * z)];
  for (let z = 0, k = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) four[k++] = at(x + a, y + b, z);
  return four;
}

/** In every part: fine relief, and the record it leaves. A direction packs into four bytes. */
export const record = `
  uniform vec2 feel; // relief, thinness
  // Noise kept ready in a small block of numbers. Working it out here instead made every part's
  // shader several times slower to build. Each entry holds four neighbours, so two reads do.
  uniform sampler3D mistMap;
  float mist(vec3 p) {
    ivec3 c=ivec3(floor(p));
    vec3 f=fract(p);
    f=f*f*(3.-2.*f);
    vec4 m=mix(texelFetch(mistMap,c&31,0),texelFetch(mistMap,(c+ivec3(0,0,1))&31,0),f.z);
    return mix(mix(m.x,m.y,f.x),mix(m.z,m.w,f.x),f.y);
  }
  vec3 relief(vec3 n, float amount) {
    float h=mist(localPoint*22.)*.6+mist(localPoint*61.)*.28+mist(localPoint*140.)*.12;
    vec3 px=dFdx(worldPoint), py=dFdy(worldPoint);
    vec3 r1=cross(py,n), r2=cross(n,px);
    float det=dot(px,r1);
    vec3 slope=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*amount*.05;
    vec3 bent=abs(det)*n-slope;
    return dot(bent,bent)>1e-20 ? normalize(bent) : n;
  }
  // roughen a direction with noise of a given size, fading out before it is finer than a pixel
  vec3 grain(vec3 n, vec3 p, float size, float depth) {
    float keep=clamp(1.4-length(fwidth(p))*size,0.,1.);
    vec3 q=p*size;
    float a=mist(q);
    const float e=.35;
    vec3 g=vec3(mist(q+vec3(e,0.,0.))-a,mist(q+vec3(0.,e,0.))-a,mist(q+vec3(0.,0.,e))-a)/e;
    return normalize(n-depth*keep*(g-n*dot(g,n)));
  }
  uint bytes(vec4 c) { uvec4 b=uvec4(clamp(c,0.,1.)*255.+.5); return b.x|b.y<<8|b.z<<16|b.w<<24; }
  vec4 packed(vec3 n) {
    vec2 p=n.xy/(abs(n.x)+abs(n.y)+abs(n.z));
    if (n.z<0.) p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);
    vec2 w=floor(clamp(p*.5+.5,0.,1.)*65535.+.5);
    return vec4(floor(w/256.),mod(w,256.)).xzyw/255.;
  }
`;

const film = `vec3 film(vec3 c) {
    c*=1.05;
    return pow(clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.),vec3(1./2.2));
  }
`;

export const lightShader = {
  vertexShader: `
    varying vec2 spot;
    void main() {
      spot=position.xy*2.;
      gl_Position=vec4(spot,0.,1.);
    }`,
  fragmentShader: `
  #ifdef AGAIN
  const bool again=true;
  #else
  const bool again=false;
  #endif
  varying vec2 spot;
  uniform vec3 eye;
  uniform mat4 eyeView, eyeBack; // to the eye, and from the picture back to the graph
  vec4 parts(uint n) { return vec4(uvec4(n,n>>8,n>>16,n>>24)&255u)/255.; }
  uniform highp usampler2D noted; // colour, way and stuff, four bytes in each number
  uniform sampler2D eyeMap;
  uniform vec3 pixel;   // one pixel of the picture (x, y) and how many make one unit (z)
  uniform float eyeSpan, slack;
  // While the picture rests it is taken again and again, each time with the sun moved a little on
  // a soft lamp and one more direction of the sky asked about. The average has true soft light.
  // AGAIN marks that program; the other takes one good picture by itself.
  uniform vec3 sunWay, skyWay;
  uniform sampler2D skyMap;
  uniform mat4 skyMatrix;
  uniform sampler2D sunMap;
  uniform mat4 sunMatrix;
  uniform vec2 sunSpan; // width of the sun's picture and its depth, in units of the graph
  uniform bool still;
  uniform ivec2 taps; // looks at the sun and round the corner: more on a stronger machine
  float grainOf(vec2 p) { return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  vec2 spiral(int k, float count, float turn) {
    float f=float(k)+.5, a=f*2.3999632+turn*6.2831853;
    return sqrt(f/count)*vec2(cos(a),sin(a));
  }
  // 1 in full sun, 0 in full shadow. The edge softens with distance from what casts it.
  float seen(sampler2D map, mat4 m, vec3 at, float slack) {
    vec3 q=(m*vec4(at,1.)).xyz;
    if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.;
    return step(q.z-slack/sunSpan.y,textureLod(map,q.xy,0.).r);
  }
  #ifdef AGAIN
  float sunlight(vec3 at, float slack) { return seen(sunMap,sunMatrix,at,slack); }
  #else
  float sunlight(vec3 at, float slack) {
    vec3 q=(sunMatrix*vec4(at,1.)).xyz;
    if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.;
    float turn=grainOf(gl_FragCoord.xy), z=q.z-slack/sunSpan.y;
    float blur=.02, gap=0., found=0.;
    if (still) {
      for (int k=0;k<8;k++) {
        float d=textureLod(sunMap,q.xy+spiral(k,8.,turn)*.16/sunSpan.x,0.).r;
        if (d<z) { gap+=z-d; found+=1.; }
      }
      if (found==0.) return 1.;
      blur=clamp(gap/found*sunSpan.y*.11,.006,.16);
    }
    int count=still?taps.x:4;
    float lit=0.;
    for (int k=0;k<32;k++) {
      if (k>=count) break;
      lit+=step(z,textureLod(sunMap,q.xy+spiral(k,float(count),turn)*blur/sunSpan.x,0.).r);
    }
    return lit/float(count);
  }
  #endif
  #ifdef AGAIN
  float nearby(vec3 n, float depth) { return 1.; }
  #else
  float nearby(vec3 n, float depth) {
    if (!still) return 1.;
    vec3 look=mat3(eyeView)*n;
    float mine=depth, turn=grainOf(gl_FragCoord.yx+7.), dark=0.;
    float reach=.05*sunSpan.x;
    for (int k=0;k<24;k++) {
      if (k>=taps.y) break;
      vec2 off=spiral(k,float(taps.y),turn)*reach;
      float d=textureLod(eyeMap,(gl_FragCoord.xy+off*pixel.z)*pixel.xy,0.).r;
      vec3 way=vec3(off,(mine-d)*eyeSpan);
      float len=length(way)+1e-5;
      dark+=max(0.,dot(look,way)/len-.12)*smoothstep(2.*reach,.4*reach,len);
    }
    return clamp(1.-1.9*dark/float(taps.y),.12,1.);
  }
  #endif
  // The room: warm floor, pale walls, cool ceiling, a wide lamp to the right.
  vec3 room(vec3 d, float rough) {
    float soft=mix(.06,.7,rough);
    vec3 c=mix(vec3(.30,.26,.23),vec3(.80,.79,.77),smoothstep(-soft,soft,d.z));
    c=mix(c,vec3(.66,.76,.92),smoothstep(.1,1.1,d.z)*.8);
    float lamp=smoothstep(.86-soft*.8,.94+soft*.2,dot(d,normalize(vec3(.75,-.45,.48))));
    return c+vec3(1.5,1.42,1.3)*lamp*(1.-.75*rough);
  }
  // What polished metal sees: a dark studio with a bright ceiling panel and two tall lamps.
  // Metal has no colour of its own to show, so it needs dark and light things around it.
  vec3 salon(vec3 d, float rough) {
    float soft=mix(.05,.55,rough);
    vec3 c=mix(vec3(.10,.075,.06),vec3(.30,.29,.29),smoothstep(-.5-soft,.35+soft,d.z));
    c+=vec3(1.25,1.22,1.16)*smoothstep(.62-soft,.72+soft,d.z)*(1.-smoothstep(.90-soft,.99+soft,d.z)*.55);
    c+=vec3(2.3,2.15,1.9)*smoothstep(.80-soft*.7,.90+soft*.4,dot(d,normalize(vec3(.75,-.45,.48))))*(1.-.6*rough);
    c+=vec3(.85,.95,1.15)*smoothstep(.84-soft*.7,.93+soft*.4,dot(d,normalize(vec3(-.85,-.30,.36))))*(1.-.5*rough);
    return c+vec3(.42,.36,.30)*smoothstep(.10+soft*.5,0.,abs(d.z-.12))*(1.-rough);
  }
  ${film}  vec3 around(float z) { return mix(vec3(.27,.23,.20),vec3(.60,.66,.76),.5+.5*z); }
  // finish: rough, metal, thin, glow. For hair, n runs along the strand.
  vec3 photograph(vec3 pigment, vec3 n, vec3 at, float depth, vec4 finish, int stuff) {
    vec3 base=pow(pigment,vec3(2.2));
    if (stuff==9) return base; // open water: all distance, no surface to light
    float rough=clamp(finish.x,.05,1.), metal=finish.y, a=rough*rough;
    vec3 L=sunWay, H=normalize(L+eye), sunColour=vec3(3.,2.82,2.5);
    bool strand=stuff==4;
    float lit=sunlight(at+(strand?L+eye:n)*slack,slack), open=nearby(strand?eye:n,depth), sky=1.;
    if (again) sky=seen(skyMap,skyMatrix,at+(strand?skyWay:n)*2.*slack,2.*slack);
    if (strand) {
      // a hair shines along its length, and passes on some of the light behind it
      float tl=dot(n,L), tv=dot(n,eye), sl=sqrt(max(1.-tl*tl,0.)), sv=sqrt(max(1.-tv*tv,0.));
      float shift=.10*(grainOf(floor(at.xy*90.))-.5);
      float narrow=clamp(sl*sv-(tl+shift)*(tv+shift),0.,1.), wide=clamp(sl*sv-(tl-.14)*(tv-.14),0.,1.);
      vec3 c=base*sunColour*lit*(sl*.29+.16*pow(max(dot(-eye,L),0.),3.))
        +sunColour*lit*(.10*pow(narrow,70.)+base*.13*pow(wide,14.));
      float ts=dot(n,skyWay);
      vec3 air=again?around(skyWay.z)*sky*sqrt(max(1.-ts*ts,0.))*1.15:around(.25)*open*.72;
      return c+base*(air+vec3(.20,.19,.185)); // pale hair hands light on from strand to strand
    }
    float nl=dot(n,L), nv=max(.02,dot(n,eye)), nh=max(0.,dot(n,H)), hv=max(0.,dot(H,eye));
    vec3 wrap=stuff==1?vec3(.42,.16,.09):stuff==2?vec3(.12):stuff==7?vec3(.08):stuff==8?vec3(.45,.42,.38):vec3(0.);
    vec3 f0=mix(vec3(stuff==1?.028:.04),base,metal), body=base*(1.-metal);
    vec3 F=f0+(1.-f0)*pow(1.-hv,5.);
    float q=nh*nh*(a*a-1.)+1., D=a*a/(3.14159*q*q), k=.5*a;
    float l=max(0.,nl), G=.25/((l*(1.-k)+k)*(nv*(1.-k)+k));
    vec3 soft=max((nl+wrap)/(1.+wrap),0.)/(1.+wrap);
    if (stuff==1) soft*=mix(vec3(1.),vec3(1.12,.97,.93),1.-smoothstep(0.,.5,abs(nl)));
    vec3 c=(body*(1.-F)/3.14159*1.25*soft+min(D*G,40.)*F*l*(stuff==2||stuff==7?.45:1.))*lit*sunColour;
    // a thin petal or leaf glows with the light that falls on its other side
    c+=body*pow(base+.02,vec3(.18))*finish.z*(.55*max(0.,-nl)+.16)*mix(.45,1.,lit)*.62*sunColour*open;
    if (again) {
      vec3 w=wrap*.6;
      c+=body*(around(skyWay.z)*max((dot(n,skyWay)+w)/(1.+w),0.)*sky*2.1+.22*around(n.z))*(1.-.35*finish.z);
    } else c+=body*around(n.z)*open*(1.-.35*finish.z);
    vec3 fresnel=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
    vec3 back=reflect(-eye,n), seenThere=metal>.5 ? mix(room(back,rough),salon(back,rough),metal) : room(back,rough);
    c+=seenThere*fresnel*mix(open,1.,.25)*(.55+.45*sky)*mix(.75,1.,lit);
    if (stuff==2||stuff==7) { // the nap of velvet catches light at its edges
      vec3 sheen=stuff==2?mix(base,vec3(.75,.32,.28),.35)*1.1:base*.35;
      c+=sheen*pow(1.-nv,2.6)*(around(n.z)*.55*sky*open+sunColour*.10*lit*max(nl+.3,0.));
    }
    if (stuff==6) c+=vec3(1.3)*pow(nh,900.)*lit;
    return c+base*finish.w*1.6;
  }
  vec3 unpacked(vec4 b) {
    b=floor(b*255.+.5);
    vec2 p=vec2(b.x*256.+b.y,b.z*256.+b.w)/65535.*2.-1.;
    vec3 n=vec3(p,1.-abs(p.x)-abs(p.y));
    if (n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
    return normalize(n);
  }
  void main() {
    vec2 uv=gl_FragCoord.xy*pixel.xy;
    float depth=textureLod(eyeMap,uv,0.).r;
    gl_FragDepth=depth;
    vec3 at=(eyeBack*vec4(spot,depth*2.-1.,1.)).xyz;
    if (depth>=1.) {
      // nothing here but the graph paper, which takes the shadow
      if (eye.z<.02) { gl_FragColor=vec4(0.); return; }
      at-=eye*(at.z/eye.z);
      float edge=1.-smoothstep(.36,.49,length(at.xy)/sunSpan.x);
      float dark=edge>0. ? .36*edge*(1.-sunlight(at,.012)) : 0.;
      if (again&&edge>0.&&skyWay.z>0.) dark+=.5*edge*skyWay.z*(1.-seen(skyMap,skyMatrix,at,.02));
      gl_FragColor=vec4(vec3(.05,.04,.07)*dark,dark);
      return;
    }
    uvec4 all=textureLod(noted,uv,0.);
    vec4 c=parts(all.x), m=parts(all.z);
    vec3 n=unpacked(parts(all.y));
    vec3 lit=photograph(c.rgb,n,at,depth,vec4(c.a,m.x,m.y,m.z),int(m.w*10.+.5)-1);
    gl_FragColor=vec4(again?min(lit,vec3(6.)):film(lit),1.);
  }`,
};

/** One more picture on the pile, and the pile shown as its average. */
export const pileShader = {
  vertexShader: lightShader.vertexShader,
  fragmentShader: `
  uniform sampler2D pile;
  uniform float share; // 0 lays a picture on the pile
  uniform vec3 pixel;
  ${film}
  void main() {
    vec4 c=textureLod(pile,gl_FragCoord.xy*pixel.xy,0.);
    if (share==0.) { gl_FragColor=c; return; }
    c*=share;
    float a=clamp(c.a,0.,1.);
    gl_FragColor=vec4(a>.001 ? film(c.rgb/a)*a : vec3(0.),a);
  }`,
};
