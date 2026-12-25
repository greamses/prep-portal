/* The Realistic picture: the light of a small photo studio, written as shader source.
   The parts first leave a record of themselves: colour, direction and material at each pixel.
   One pass over that record then lights it, so the cost follows the size of the picture and not
   the number of parts, and a formula being typed never waits for the lighting to be built again.
   The sun's soft shadows come from a depth picture taken from where it stands. */

export const SUN = [-0.52, -0.62, 0.87];
const sun = `normalize(vec3(${SUN.map((v) => v.toFixed(3)).join(",")}))`;

/** In every part: fine relief, and the record it leaves. A direction packs into four bytes. */
export const record = `
  uniform vec2 feel; // relief, thinness
  float hash(vec3 p) {
    p=fract(p*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
  }
  float mist(vec3 p) {
    vec3 c=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 o=vec2(0.,1.);
    return mix(mix(mix(hash(c),hash(c+o.yxx),f.x),mix(hash(c+o.xyx),hash(c+o.yyx),f.x),f.y),
               mix(mix(hash(c+o.xxy),hash(c+o.yxy),f.x),mix(hash(c+o.xyy),hash(c+o.yyy),f.x),f.y),f.z);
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
  vec4 packed(vec3 n) {
    vec2 p=n.xy/(abs(n.x)+abs(n.y)+abs(n.z));
    if (n.z<0.) p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);
    vec2 w=floor(clamp(p*.5+.5,0.,1.)*65535.+.5);
    return vec4(floor(w/256.),mod(w,256.)).xzyw/255.;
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
  varying vec2 spot;
  uniform vec3 eye;
  uniform mat4 eyeView, eyeBack; // to the eye, and from the picture back to the graph
  uniform sampler2D colours, ways, stuff, eyeMap;
  uniform vec3 pixel;   // one pixel of the picture (x, y) and how many make one unit (z)
  uniform float eyeSpan, slack;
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
  // The room: warm floor, pale walls, cool ceiling, a wide lamp to the right.
  vec3 room(vec3 d, float rough) {
    float soft=mix(.06,.7,rough);
    vec3 c=mix(vec3(.30,.26,.23),vec3(.80,.79,.77),smoothstep(-soft,soft,d.z));
    c=mix(c,vec3(.66,.76,.92),smoothstep(.1,1.1,d.z)*.8);
    float lamp=smoothstep(.86-soft*.8,.94+soft*.2,dot(d,normalize(vec3(.75,-.45,.48))));
    return c+vec3(1.5,1.42,1.3)*lamp*(1.-.75*rough);
  }
  vec3 photograph(vec3 pigment, vec3 n, vec3 at, float depth, vec4 finish) {
    vec3 base=pow(pigment,vec3(2.2));
    float rough=clamp(finish.x,.06,1.), metal=finish.y, a=rough*rough;
    vec3 L=${sun}, H=normalize(L+eye);
    float nl=dot(n,L), nv=max(.02,dot(n,eye)), nh=max(0.,dot(n,H)), hv=max(0.,dot(H,eye));
    float lit=sunlight(at+n*slack,slack), open=nearby(n,depth);
    vec3 f0=mix(vec3(.04),base,metal), body=base*(1.-metal);
    vec3 F=f0+(1.-f0)*pow(1.-hv,5.);
    float q=nh*nh*(a*a-1.)+1., D=a*a/(3.14159*q*q), k=.5*a;
    float l=max(0.,nl), G=.25/((l*(1.-k)+k)*(nv*(1.-k)+k));
    vec3 sunColour=vec3(3.,2.82,2.5);
    vec3 c=(body*(1.-F)/3.14159*1.25+min(D*G,40.)*F)*l*lit*sunColour;
    // a thin petal or leaf glows with the light that falls on its other side
    c+=body*pow(base+.02,vec3(.18))*finish.z*(.55*max(0.,-nl)+.16)*mix(.45,1.,lit)*.62*sunColour*open;
    vec3 around=mix(vec3(.27,.23,.20),vec3(.60,.66,.76),.5+.5*n.z);
    c+=body*around*open*(1.-.35*finish.z);
    vec3 fresnel=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
    c+=room(reflect(-eye,n),rough)*fresnel*mix(open,1.,.25)*mix(.75,1.,lit);
    c+=base*finish.w*1.6;
    c*=1.05;
    c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
    return pow(c,vec3(1./2.2));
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
      gl_FragColor=vec4(vec3(.05,.04,.07)*dark,dark);
      return;
    }
    vec4 c=textureLod(colours,uv,0.), m=textureLod(stuff,uv,0.);
    vec3 n=unpacked(textureLod(ways,uv,0.));
    gl_FragColor=vec4(photograph(c.rgb,n,at,depth,vec4(c.a,m.x,m.y,m.z)),1.);
  }`,
};
