// node study.js out W H pose az el [dist] [cy]  -- one hand, studio light
const {chromium}=require('playwright'),fs=require('fs');const [,,out,W,H,pose,az,el,dist='11.5',cy='.35',cx='.15']=process.argv;const rd=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const C=rd('common.txt').split('\n').filter(l=>/^(float h1\(|float h11|vec2 h2|float h13|float vn|float fbm)/.test(l)).join('\n');
const FS=`#version 300 es
precision highp float;precision highp int;
${C}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ell(vec3 p,vec3 r){float k=length(p/r),m=length(p/(r*r));return k*(k-1.)/m;}
float seg2(vec3 p,vec3 a,vec3 b,float r0,float r1){vec3 k=b-a,q=p-a;float h=clamp(dot(q,k)/dot(k,k),0.,1.);return length(q-k*h)-mix(r0,r1,h);}
uniform vec4 hp;${rd('hand.glsl')}
${rd('skin.glsl')}
uniform vec2 res,jit;uniform vec3 cam,fw,ri,up;out vec4 o;
float mp(vec3 p){return hand(p)*.72;}
vec3 N(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*mp(p+k.xyy*e)+k.yyx*mp(p+k.yyx*e)+k.yxy*mp(p+k.yxy*e)+k.xxx*mp(p+k.xxx*e));}
float shd(vec3 p,vec3 l,float k){float r=1.,t=.04;for(int i=0;i<34;i++){float h=mp(p+l*t);r=min(r,k*h/t+.08);t+=clamp(h,.025,.25);if(r<.02||t>5.)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float ggx(vec3 n,vec3 v,vec3 l,float a){vec3 h=normalize(l-v);float nh=max(dot(n,h),0.),a2=a*a,d=nh*nh*(a2-1.)+1.;float nl=max(dot(n,l),0.),nv=max(dot(n,-v),.05);float g=.25/max(mix(nl*nv,1.,.35*a+.05),.05);return a2/(3.14*d*d)*g*nl*(.04+.96*pow(1.-max(dot(h,l),0.),5.));}
void main(){vec2 uv=(gl_FragCoord.xy+jit-.5*res)/res.y;vec3 d=normalize(fw+uv.x*ri*.5+uv.y*up*.5);float t=max(length(cam)-5.8,.3);bool hit=false;for(int i=0;i<260;i++){float h=mp(cam+d*t);if(h<.0006){hit=true;break;}t+=h;if(t>17.)break;}
 vec3 bg=mix(vec3(.30,.29,.28),vec3(.085,.085,.09),smoothstep(.1,.85,length(uv-vec2(.08,.12))));vec3 c=bg;
 if(hit){vec3 p=cam+d*t;vec3 n=N(p,.0035),ns=N(p,.055);hand(p);bool nail=hnail<.0;vec2 nu=hnu;float kn=hknu;vec3 q=((p-hp.xyz)*hR)/hp.w;vec3 nq=ns*hR;
  float f=fbm(q.xy*2.2+q.z*1.7,5),f2=vn3(q.yzx*9.+q.x),f3=vn3(mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*q*31.);float palm=smoothstep(.10,-.55,nq.z);
  vec3 alb=mix(vec3(.190,.094,.058),vec3(.275,.145,.092),clamp(.5+f*1.5,0.,1.));alb*=.93+.14*f2;alb*=.95+.10*f3;alb=mix(alb,vec3(.105,.050,.034),kn*.6);alb=mix(alb,vec3(.50,.29,.205),palm*.8);
  vec3 wrap=vec3(.42,.20,.13);float a=.46,sp=1.;
  if(nail){float ly=vn(vec2(nu.x*13.,2.));float moon=smoothstep(.10,-.10,length((nu-vec2(0.,-.95))*vec2(1.,1.2))-.46),edge=smoothstep(.66,.72,nu.y+.12*nu.x*nu.x);alb=mix(vec3(.52,.30,.235),vec3(.68,.47,.39),moon*.35);alb=mix(alb,vec3(.74,.64,.53),edge);alb*=.985+.03*ly;a=.26;sp=1.35;n=normalize(n+ri*(ly-.5)*.015);float rimm=smoothstep(-.012,.0,hnail);alb*=1.-.35*rimm;}
  else{float e=.0045,m0=micro(q);vec3 g=vec3(micro(q+vec3(e,0,0)),micro(q+vec3(0,e,0)),micro(q+vec3(0,0,e)))-m0;g=hR*g/e;n=normalize(n-(g-n*dot(g,n))*(1.-.35*palm)*.62);alb*=.86+.14*smoothstep(.0005,.0024,m0);}
  float ao=0.;for(int i=1;i<=5;i++){float h=.045*float(i*i);ao+=max(h-mp(p+ns*h)*1.35,0.)/h;}ao=clamp(1.-ao*.20,.10,1.);
  vec3 L=normalize(-ri*.55+up*.70-fw*.62);vec3 S=vec3(shd(p+ns*.02,L,7.));S=pow(S,vec3(.72,1.05,1.15));
  vec3 nl=vec3(dot(mix(n,ns,.62),L),dot(mix(n,ns,.25),L),dot(mix(n,ns,.15),L));vec3 D=max((nl+wrap)/(1.+wrap),0.);D*=D*.35+.65;
  vec3 key=vec3(2.15,2.0,1.84),c1=alb*D*S*key;
  vec3 amb=mix(vec3(.30,.23,.19),vec3(.62,.68,.78),.5+.5*dot(n,up));c1+=alb*amb*pow(vec3(ao),vec3(.8,1.05,1.15))*.62;
  vec3 R=normalize(ri*.85+up*.25+fw*.55);float rl=max(dot(n,R)+.12,0.)/1.12;c1+=alb*rl*vec3(1.5,1.7,2.1)*ao;
  float gl=.55*ggx(n,d,L,a)+.45*ggx(n,d,L,a*.62);c1+=gl*sp*S*key*.95;c1+=ggx(n,d,R,.36)*vec3(1.5,1.7,2.1)*ao*sp;
  vec3 L2=normalize(ri*.35+up*.9-fw*.25);c1+=ggx(n,d,L2,.50)*vec3(.9)*ao*sp;
  float fr=pow(1.-max(dot(n,-d),0.),4.);c1+=fr*.10*vec3(.8,.85,1.)*ao;
  c1+=alb*vec3(1.,.22,.10)*pow(1.-abs(dot(ns,-d)),2.5)*.30*S;
  c=c1;}
 c*=1.02;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));o=vec4(c+(h1(gl_FragCoord.xy)-.5)*.012,1);}`;
const POSE={rest:[[.16,.30,.18,.13],[.24,.38,.22,.03],[.30,.42,.24,-.07],[.34,.42,.26,-.20],[1.30,1.02,-.26,0]],reach:[[.38,.52,.28,.12],[.50,.60,.34,.03],[.60,.66,.36,-.06],[.68,.68,.38,-.17],[1.18,.98,-.46,0]],flat:[[.02,.06,.05,.10],[.02,.06,.05,.0],[.02,.06,.05,-.08],[.04,.08,.05,-.2],[1.36,1.08,-.16,0]]};
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.setDefaultTimeout(0);
const d=await p.evaluate(({FS,W,H,fl,az,el,dist,cy,cx})=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('webgl2',{preserveDrawingBuffer:true});const S=(k,s)=>{const x=g.createShader(k);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(x));return x};const P=g.createProgram();g.attachShader(P,S(g.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'));g.attachShader(P,S(g.FRAGMENT_SHADER,FS));g.linkProgram(P);if(!g.getProgramParameter(P,g.LINK_STATUS))throw Error(g.getProgramInfoLog(P));g.useProgram(P);const u=n=>g.getUniformLocation(P,n);
const n=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},x=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const t=[cx,cy,-.15],o=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],cam=t.map((v,i)=>v+o[i]*dist),f=n(o.map(v=>-v)),r=n(x(f,[0,1,0])),U=x(r,f);
g.uniform4f(u('hp'),0,0,0,1);g.uniformMatrix3fv(u('hR'),false,[1,0,0,0,1,0,0,0,1]);g.uniform4fv(u('fl'),fl);g.uniform2f(u('res'),W,H);g.uniform3fv(u('cam'),cam);g.uniform3fv(u('fw'),f);g.uniform3fv(u('ri'),r);g.uniform3fv(u('up'),U);g.viewport(0,0,W,H);g.uniform2f(u('jit'),0,0);g.enable(g.SCISSOR_TEST);for(let y=0;y<H;y+=64){g.scissor(0,y,W,64);g.drawArrays(g.TRIANGLES,0,3);g.finish()}return c.toDataURL()},{FS,W:+W,H:+H,fl:POSE[pose].flat(),az:+az,el:+el,dist:+dist,cy:+cy,cx:+cx});
fs.writeFileSync(`${__dirname}/st/${out}.png`,Buffer.from(d.split(',')[1],'base64'));await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,1500));process.exit(1)})
