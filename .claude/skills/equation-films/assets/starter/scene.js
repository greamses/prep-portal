// A blank film. Change three things: SHAPES (what exists), LOOKS (what it is made of), and shots (what happens).
// The example is a raindrop: it hangs from a leaf, falls, and lands in a puddle.
const LIB=`#version 300 es
precision highp float;precision highp int;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
const mat3 R3=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*(vn(p)-.5);p=R3*p*2.03+3.1;a*=.5;}return s;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ball(vec3 p,float r){return length(p)-r;}
float egg(vec3 p,vec3 r){float k=length(p/r),m=length(p/(r*r));return k*(k-1.)/m;}
float rod(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 k=b-a,q=p-a;float h=clamp(dot(q,k)/dot(k,k),0.,1.);return length(q-k*h)-mix(ra,rb,h);}
uniform vec2 res,jit;uniform vec3 cam,right,up,fwd,SUN,sunC,skyT,skyB,groundC;uniform float tanf,time,fog;
uniform vec4 P[8]; // eight free numbers-of-four that a shot can set, to move and change things
`;

// ---------- 1. SHAPES. map(p) returns (distance, material number). Keep steps honest: if a shape is bent or bumpy, multiply its distance by about .7
const SHAPES=`
// P[0] = drop centre and size (0 = no drop), P[1].x = how far it hangs, P[2] = ripple centre x,z and age, P[3].x = leaf on, P[3].y = leaf tilt
float ripple(vec2 q){float a=P[2].z;if(a<=0.)return 0.;float r=length(q-P[2].xy);float w=0.;for(int i=0;i<3;i++){float A=a-float(i)*.16;if(A<=0.)continue;float x=(r-A*1.5)*9.;w+=sin(x*1.6)*exp(-x*x*.22)*exp(-A*1.5)*(1.-.25*float(i));}return w*.075/(1.+r*.5);}
// Give every detailed object a rough outer ball, as the leaf has: it is faster, and far away its odd distances cannot draw ghosts.
vec2 map(vec3 p){
 vec2 r=vec2((p.y-ripple(p.xz)-.0025*sin(p.x*5.+time)*sin(p.z*4.-time*.8))*.7,1.);
 for(int i=0;i<5;i++){float f=float(i);vec3 c=vec3(-2.6+f*1.5+.4*sin(f*7.),-.12,-2.3-1.1*fract(f*.618));vec3 q=p-c;float b=length(q)-1.;if(b<r.x){float d=(egg(q,vec3(.55+.2*sin(f*3.),.32,.42))+.10*(vn(q*2.6+f)-.5)+.012*vn(q*22.))*.7;if(d<r.x)r=vec2(d,2.);}}
 if(P[3].x>.5){vec3 q=p-vec3(0,3.02,0);float b=length(q-vec3(-1.2,.3,0))-1.75;if(b>.3){if(b<r.x)r=vec2(b,3.);}else{float c=cos(P[3].y),s=sin(P[3].y);q.xy=mat2(c,s,-s,c)*q.xy;float u=clamp(-q.x/2.4,0.,1.);float w=.62*pow(sin(3.1416*pow(u,.62)),.9)+.012;q.y+=.30*u*u-.10*abs(q.z)/(.4+w)-.012*cos(u*60.-abs(q.z)*16.)*smoothstep(.0,.1,abs(q.z));float d=max(max(abs(q.z)-w,abs(q.y)-.014),max(q.x,-q.x-2.4));d=min(d,rod(q,vec3(-2.7,0,0),vec3(-.05,0,0),.045,.012))*.4;if(d<r.x)r=vec2(d,3.);}}
 if(P[0].w>0.){vec3 q=(p-P[0].xyz)/P[0].w;float h=P[1].x;q.y-=h*.55*smoothstep(0.,2.2,q.y);float n=max(q.y,0.);q.xz*=1.+h*n*n*.55;float d=ball(q,1.)*P[0].w*.6;if(d<r.x)r=vec2(d,4.);}
 return r;}
`;

// ---------- 2. LOOKS. Fill in colour, shine, sharpness of the shine, and light passing through. Material 4 is clear water or glass.
const LOOKS=`
void look(float id,vec3 p,inout vec3 n,out vec3 col,out float shine,out float sharp,out vec3 through){
 col=vec3(.3);shine=.3;sharp=30.;through=vec3(0);
 if(id<1.5){col=vec3(.012,.018,.020);shine=2.6;sharp=260.;}
 else if(id<2.5){float f=fbm(p*3.);col=mix(vec3(.10,.095,.09),vec3(.30,.28,.25),clamp(.5+f*1.6,0.,1.));col=mix(col,vec3(.08,.13,.04),smoothstep(.45,.75,n.y+f)*.8);shine=.7;sharp=50.;}
 else{float f=vn(p*14.);col=mix(vec3(.06,.17,.04),vec3(.12,.27,.06),f);through=vec3(.50,.72,.16)*.6;shine=.8;sharp=45.;}
}
`;

const RENDER=LIB+SHAPES+LOOKS+`out vec4 o;
vec3 sky(vec3 d){float y=d.y;vec3 c=mix(skyB,skyT,smoothstep(-.05,.75,y));c=mix(groundC,c,smoothstep(-.12,.03,y));float s=max(dot(d,SUN),0.);c+=sunC*(.10*pow(s,6.)+.35*pow(s,60.)+3.*pow(s,1500.));float t=fbm(vec3(d.x*3.,d.y*2.,d.z*3.)+4.);return c*(1.+.25*t);}
vec3 nor(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x);}
float shadow(vec3 p){float s=1.,t=.03;for(int i=0;i<36;i++){float d=map(p+SUN*t).x;s=min(s,10.*d/t);t+=clamp(d,.02,.5);if(s<.01||t>9.)break;}s=clamp(s,0.,1.);return s*s*(3.-2.*s);}
float march(vec3 a,vec3 d,float t,float far,int n,out float id){id=0.;for(int i=0;i<n;i++){vec2 h=map(a+d*t);if(h.x<.0006*t+.0002){id=h.y;return t;}t+=max(h.x,.0006*t);if(t>far)break;}return -1.;}
vec3 shade(vec3 p,vec3 v,float id,float t,bool full){vec3 n=nor(p,max(.0015,t*.0007)),col,thr;float shine,sharp;look(id,p,n,col,shine,sharp,thr);float ao=1.,sh=.7;
 if(full){float a=0.;for(int i=1;i<=4;i++){float h=.05*float(i*i);a+=max(h-map(p+n*h).x*1.4,0.)/h;}ao=clamp(1.-a*.25,.08,1.);sh=shadow(p+n*.01);}
 float nl=max(dot(n,SUN),0.);vec3 c=col*nl*sh*sunC+col*mix(groundC,skyT,.5+.5*n.y)*ao*1.1;c+=col*thr*sunC*(.25+.75*pow(max(dot(v,SUN),0.),2.))*mix(.5,1.,sh);
 vec3 h=normalize(SUN-v);if(id>=1.5)c+=sunC*sh*pow(max(dot(n,h),0.),sharp)*(sharp+8.)*.004*shine*step(0.,nl);
 float F=.03+.97*pow(1.-max(dot(n,-v),0.),5.);vec3 r=reflect(v,n),rc=sky(vec3(r.x,abs(r.y),r.z));if(full&&id<1.5){float j;float g=march(p+n*.01,r,.02,9.,70,j);if(g>0.){vec3 q=p+r*g;vec3 m=nor(q,.004),cc,tt;float a,b;look(min(j,3.),q,m,cc,a,b,tt);rc=j>3.5?sky(reflect(r,m)):cc*(sunC*max(dot(m,SUN),0.)*.8+skyT*.9)+cc*tt*sunC*.4;}}c+=rc*F*min(shine,1.)*mix(ao,1.,.5);return c;}
void main(){vec2 uv=(gl_FragCoord.xy+jit-.5*res)/res.y*2.*tanf;vec3 d=normalize(fwd+uv.x*right+uv.y*up);float id;float T=march(cam,d,.1,40.,200,id);vec3 c;
 if(T<0.){T=40.;c=sky(d);}else{vec3 p=cam+d*T;
  if(id>3.5){vec3 n=nor(p,.002),r=refract(d,n,1./1.33);float t=.03;for(int i=0;i<40;i++){float h=-map(p+r*t).x;if(h<.001)break;t+=max(h,.004);}vec3 q=p+r*t,m=-nor(q,.002),e=refract(r,m,1.33);if(dot(e,e)<.1)e=reflect(r,m);float j,g=march(q+e*.03,e,.02,14.,70,j);c=(g>0.&&j<3.5?shade(q+e*(g+.02),e,j,T,false):sky(e))*vec3(.95,.985,1.);float F=.02+.98*pow(1.-max(dot(n,-d),0.),5.);c=mix(c,sky(reflect(d,n)),F);c+=sunC*(pow(max(dot(n,normalize(SUN-d)),0.),600.)*4.+.12*pow(max(dot(m,SUN),0.),5.));}
  else c=shade(p,d,id,T,true);
  c=mix(sky(vec3(d.x,max(d.y,.02),d.z)),c,exp(-T*fog));}
 o=vec4(min(c,vec3(30)),T);}`;
const BLUR=`#version 300 es
precision highp float;uniform sampler2D a,b;uniform vec2 res;uniform float focus,blur;out vec4 o;
vec4 S(vec2 u){ivec2 q=clamp(ivec2(u*res),ivec2(0),ivec2(res)-1);vec4 x=texelFetch(a,q,0),y=texelFetch(b,q,0);return vec4(.5*(x.rgb+y.rgb),min(x.a,y.a));} // never average distances: edges would blur wrongly
float coc(float d){return blur*clamp(30.*(d-focus)/d,-24.,20.)*res.y/1920.*smoothstep(0.,.5,abs(d-focus)-.12);}
void main(){vec2 u=gl_FragCoord.xy/res;vec4 c=S(u);float C=abs(coc(c.a)),n=1.,w0=6.28*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 s=c.rgb;for(int i=1;i<64;i++){float f=float(i),r=sqrt(f/64.)*24.*res.y/1920.*blur;vec2 k=r*vec2(cos(f*2.39996+w0),sin(f*2.39996+w0));vec4 q=S(u+k/res);float g=abs(coc(q.a));if(q.a>c.a+.3)g=min(g,C);float w=smoothstep(r-1.,r+1.,g);s+=min(q.rgb,vec3(5.))*w;n+=w;}o=vec4(s/n,c.a);}`;
const GRADE=`#version 300 es
precision highp float;uniform sampler2D a;uniform vec2 res;uniform float expo,time,fade;out vec4 o;float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){vec2 u=gl_FragCoord.xy/res;vec3 c=textureLod(a,u,0.).rgb;for(int i=3;i<8;i++)c+=.035*textureLod(a,u,float(i)).rgb; // glow, from ever smaller copies of the picture
 c*=expo*(1.-.35*pow(length((u-.5)*vec2(.9,1.)),2.2)*1.6);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h1(gl_FragCoord.xy+time*60.)-.5)*.018;o=vec4(c*fade,1);}`;

// ---------- small helpers
const mix=(a,b,x)=>a+(b-a)*x,V=(a,b,x)=>a.map((v,i)=>mix(v,b[i],x)),E=(a,b,t)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),nor=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},cro=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const eye=(t,cam,at)=>{const s=[.010*Math.sin(t*1.7)+.006*Math.sin(t*3.1),.008*Math.sin(t*1.3+2),0],c=cam.map((v,i)=>v+s[i]),f=nor(sub(at,c)),r=nor(cro(f,[0,1,0]));return{cam:c,fwd:f,right:r,up:cro(r,f)}};
const base={SUN:nor([.35,.42,-1]),sunC:[5.2,3.7,2.1],skyT:[.055,.105,.17],skyB:[.52,.30,.15],groundC:[.030,.036,.030],fog:.018,expo:1.05,blur:1,focus:3,fade:1};

// ---------- 3. WHAT HAPPENS. One function per shot; t starts at 0 in each. P sets the free numbers used by SHAPES.
const cuts=[0,2.4,3.6],LENGTH=6;
const shots=[
 t=>{const h=E(.2,2.3,t),y=2.925-.115*h;return{...eye(t,V([.55,3.0,2.3],[.35,2.85,1.75],E(0,2.4,t)),[-.06,2.80,0]),focus:mix(2.25,1.72,E(0,2.4,t)),P:[[0,y,0,.10+.055*h],[h*1.0,0,0,0],[0,0,0,0],[1,.32+.05*h]]}},
 t=>{const y=2.80-.5*4.2*t*t*.72;return{...eye(t*3,[.45,y+.55,1.7],[0,y-.25,0]),focus:1.72,P:[[0,y,0,.15],[.25*Math.cos(t*20)*Math.exp(-t*2),0,0,0],[0,0,0,0],[0,0]]}},
 t=>{const g=t-.32,y=1.5*(1-Math.min(1,t/.32)**1.4);return{...eye(t,V([.2,.62,3.0],[.0,.95,3.7],E(0,2.4,t)),[0,.12,0]),focus:mix(2.9,3.6,E(0,2.4,t)),fade:1-E(2.0,2.4,t),P:[[0,g<0?y:-9,0,g<0?.15:0],[0,0,0,0],[0,0,Math.max(0,g),0],[0,0]]}}
];
function state(t){let k=cuts.length-1;while(k&&t<cuts[k])k--;return{...base,...shots[k](t-cuts[k]),time:t}}

// ---------- the machine; normally left alone
function start(W,H){
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});if(!g.getExtension('EXT_color_buffer_float'))throw Error('no float buffers');g.getExtension('OES_texture_float_linear');
 const sh=(k,s)=>{const x=g.createShader(k);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(x));return x},QV='#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
 const pr=f=>{const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,QV));g.attachShader(p,sh(g.FRAGMENT_SHADER,f));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p};
 const tex=()=>{const x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,W,H,0,g.RGBA,g.HALF_FLOAT,null);for(const k of[g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);for(const k of[g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);const b=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,b);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,x,0);return{x,b}};
 const ray=pr(RENDER),blur=pr(BLUR),grade=pr(GRADE),A=tex(),B=tex(),C=tex();g.bindVertexArray(g.createVertexArray());g.viewport(0,0,W,H);
 const draw=(p,to,S,tx)=>{g.useProgram(p);g.bindFramebuffer(g.FRAMEBUFFER,to?to.b:null);let k=0;for(const n in tx){g.activeTexture(g.TEXTURE0+k);g.bindTexture(g.TEXTURE_2D,tx[n].x);g.uniform1i(g.getUniformLocation(p,n),k++)}
  for(const n in S){const u=g.getUniformLocation(p,n),v=S[n];if(!u)continue;if(n==='P')g.uniform4fv(u,Array.from({length:32},(_,i)=>(v[i>>2]||[])[i&3]||0));else if(typeof v==='number')g.uniform1f(u,v);else g['uniform'+v.length+'fv'](u,v)}
  g.enable(g.SCISSOR_TEST);for(let y=0;y<H;y+=128){g.scissor(0,y,W,128);g.drawArrays(g.TRIANGLES,0,3);g.finish()}g.disable(g.SCISSOR_TEST)};
 return t=>{const S={...state(t),res:[W,H],tanf:Math.tan(27*Math.PI/180)};draw(ray,A,{...S,jit:[-.25,.25]},{});draw(ray,B,{...S,jit:[.25,-.25]},{});draw(blur,C,S,{a:A,b:B});g.bindTexture(g.TEXTURE_2D,C.x);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.generateMipmap(g.TEXTURE_2D);draw(grade,null,S,{a:C});return cv.toDataURL('image/png')};
}
