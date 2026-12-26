// One minute as a seed. Every surface, light and shadow below is a formula.
const COMMON=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+1.),f.x),f.y),f.z);}
float fbm(vec2 p,int n){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<n;i++){s+=a*(vn(p)-.5);p=m*p*2.03+7.1;a*=.5;}return s;}
uniform float time;uniform vec3 cam,right,up,fwd;uniform vec2 res;uniform float tanf,focus;
uniform vec3 SUN,sunC,ambA,ambB,fogC;uniform float fogD,world,wet,shade,dry;uniform vec3 RIM,rimC;uniform vec2 off;
uniform vec4 tb[24];uniform float ntb; /* curves: a+r0, b+kind, c+r1 */
uniform vec3 sp0;uniform mat3 sR;uniform vec3 sP; /* seed: size, crack, on */
uniform vec4 lf[16];uniform float nlf; /* leaves: base+len, tip+width */
uniform vec4 sb[4];uniform vec4 cr,hp;uniform float crp,crh,curl;
uniform vec4 dr[12];uniform float ndr;uniform vec4 roc;uniform vec3 slit;
`;
const QUAD=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const BAKE=COMMON+`uniform float span,size,kind;out vec4 o;
vec4 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0),v=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+.12+.76*h2(i+g)-f;float d=length(r);if(d<a){b=a;a=d;id=i+g;v=r;}else if(d<b)b=d;}return vec4(b-a,h1(id+3.7),v);}
float dome(vec2 p,float keep){vec4 c=vor(p);float d=length(c.zw);float r=.30+.28*c.y;return step(1.-keep,h1(vec2(c.y,7.)))*sqrt(max(r*r-d*d,0.));}
float soil(vec2 q){vec2 w=q+vec2(fbm(q*.6,4),fbm(q*.6+9.,4))*.9;float r=length(q);
 float h=fbm(w*.45,5)*1.0*smoothstep(.6,3.5,r);
 h+=dome(w*.75+2.3,.55)*.62*smoothstep(.9,2.2,r)+dome(w*1.9+5.,.65)*.27*smoothstep(.5,1.3,r)+dome(w*4.3+1.,.75)*.12+dome(w*9.+3.,.8)*.055+dome(w*19.,.8)*.024;
 h+=fbm(w*5.,5)*.12+fbm(q*24.,4)*.035;return h;}
float cracked(vec2 q){q+=vec2(1.55,2.35);vec2 w=q+vec2(fbm(q*.5,5),fbm(q*.5+9.,5))*1.2;vec4 A=vor(w*.30+vec2(.31,.27)),B=vor(w*.85+4.);
 float e=A.x+.05*fbm(q*4.,4);float h=fbm(q*.16+3.,4)*.9*smoothstep(4.,16.,length(q));
 h+=.18*smoothstep(0.,.55,e)+dot(A.zw,vec2(h1(vec2(A.y,1.))-.5,h1(vec2(A.y,2.))-.5))*.30; // each plate curls up at its rim
 h-=1.5*(1.-smoothstep(.01,.13,e));h-=.35*(1.-smoothstep(.0,.035,B.x+.03*fbm(q*7.,3)))*step(.35,A.y);
 h+=fbm(w*2.,5)*.10+fbm(q*13.,5)*.030+dome(w*6.,.18)*.10+dome(w*15.,.35)*.035;return h;}
void main(){vec2 q=(gl_FragCoord.xy/size-.5)*2.*span;o=vec4(kind<.5?soil(q):cracked(q),0,0,1);}`;
const MAP=`uniform sampler2D hn,hf;
float Hg(vec2 q){vec2 a=abs(q);float m=max(a.x,a.y);if(m<7.4)return texture(hn,q/16.+.5).x;float f=texture(hf,clamp(q/160.+.5,0.,1.)).x;return m<7.9?mix(texture(hn,q/16.+.5).x,f,(m-7.4)*2.):f;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
vec2 bez(vec3 p,vec4 A,vec4 B,vec4 C){vec3 a=A.xyz,b=B.xyz,c=C.xyz;float bt=0.,bd=1e9;vec3 q=a;for(int i=1;i<=7;i++){float t=float(i)/7.;vec3 n=mix(mix(a,b,t),mix(b,c,t),t);vec3 k=n-q,z=p-q;float h=clamp(dot(z,k)/dot(k,k),0.,1.);vec3 e=z-k*h;float d=dot(e,e);if(d<bd){bd=d;bt=(float(i-1)+h)/7.;}q=n;}return vec2(sqrt(bd)-mix(A.w,C.w,bt),bt);}
vec3 toSeed(vec3 p){vec3 q=(p-sp0)*sR/sP.x;float x=clamp(q.x,-.8,.8);q.y+=.28*x*x-.06;return q;}
float ell(vec3 p,vec3 r){float k=length(p/r),m=length(p/(r*r));return k*(k-1.)/m;}
float gap(vec3 q){float n=fbm(vec2(q.x*4.,q.z*5.+q.y*2.),4)*.22;float a=atan(q.z,q.y);return abs(q.z*.9+n+.03)-sP.y*.46*smoothstep(.70,.0,abs(q.x-.16))*smoothstep(-.20,.10,q.y);}
vec2 seedD(vec3 p){vec3 q=toSeed(p);float b=length(q)-1.3;if(b>.5)return vec2(b*sP.x,2.);vec3 r=vec3(.66,.42,.37);float sh=ell(q,r)+.004*fbm(q.xy*18.,3);if(sP.y<.01)return vec2(sh*sP.x*.66,2.);
 float o=max(abs(sh+.018)-.018,-gap(q)*.7);float in0=ell(q,r-.045)+.012*smoothstep(.02,.0,abs(q.z+.02));return o<in0?vec2(o*sP.x*.75,2.):vec2(in0*sP.x*.75,3.);}
float leafD(vec3 p,int i,out vec2 uv){vec3 a=lf[i*2].xyz,b=lf[i*2+1].xyz;float w=lf[i*2+1].w,th=lf[i*2].w;vec3 ax=b-a;float L=length(ax);ax/=L;vec3 sd=normalize(cross(ax,vec3(.03,1.,.05)));vec3 n=cross(sd,ax);vec3 q=p-a;float u=dot(q,ax)/L,v=dot(q,sd),h=dot(q,n);float uc=clamp(u,0.,1.);h+=.25*L*(uc*uc-uc)*1.1-.35*v*v/w;float W=w*pow(max(sin(3.14159*pow(uc,.72)),0.),.62)+.004;uv=vec2(uc,v/W);float e=length(vec2(max(abs(v)-W,0.),(u-uc)*L));return length(vec2(e,h))-th*(1.-.7*smoothstep(.2,1.,abs(v)/W))*smoothstep(1.02,.85,uc)-.006;}
float caveD(vec3 p){float c=3.1-.035*dot(p.xz,p.xz)-Hg(p.xz*1.0+vec2(3.7,1.9))*1.1-p.y; // a roof of soil, with one crack in it
 if(slit.z>0.){float sx=abs(p.x-slit.x-.35*(p.y-3.)*.4+.22*sin(p.z*1.7)+.10*sin(p.z*5.3))-slit.z;float sl=max(sx,abs(p.z-slit.y)-1.5);c=max(c,-sl);}return c;}
float seg2(vec3 p,vec3 a,vec3 b,float r0,float r1){vec3 k=b-a,q=p-a;float h=clamp(dot(q,k)/dot(k,k),0.,1.);return length(q-k*h)-mix(r0,r1,h);}
// the visitor: a ground beetle, walking along -x. crp is how far it has walked, crh how far it turns its head
float beetle(vec3 p){vec3 q=(p-cr.xyz)/cr.w;q.x=-q.x;float b=length(q-vec3(-.2,.1,0.))-2.5;if(b>.6)return b*cr.w;q.y-=.05*sin(crp*9.);
 vec3 a=q-vec3(-.95,.62,0);float d=ell(a,vec3(1.12,.50,.68))+.012*cos(a.z*46.)*smoothstep(.0,.25,a.y);d=max(d,-(abs(a.z)-.012+.02*step(a.y,.2))*.8);d=smin(d,ell(q-vec3(.28,.60,0),vec3(.40,.34,.48)),.10);
 vec3 h=q-vec3(.72,.55,0);float c=cos(crh),s=sin(crh);h.xz=mat2(c,-s,s,c)*h.xz;d=smin(d,ell(h-vec3(.12,0,0),vec3(.30,.24,.30)),.08);
 for(int k=0;k<2;k++){float z=k==0?1.:-1.;vec3 m=h;d=min(d,length(m-vec3(.24,.09,.22*z))-.075);d=min(d,seg2(m,vec3(.34,-.05,.13*z),vec3(.62,-.10,.17*z),.055,.04));d=min(d,seg2(m,vec3(.62,-.10,.17*z),vec3(.80,-.12,.03*z),.04,.01));
  float w=sin(time*5.+z);vec3 e=vec3(.75,.42+.12*w,.45*z),f=vec3(1.35,.20+.22*w,.62*z);d=min(d,seg2(m,vec3(.30,.10,.14*z),e,.026,.02));d=min(d,seg2(m,e,f,.02,.013));}
 for(int i=0;i<6;i++){float z=i<3?1.:-1.;int j=i<3?i:i-3;float ph=crp*3.1+float(j)*2.1+(z>0.?0.:3.14);float sw=sin(ph)*.30,li=max(cos(ph),0.)*.26;float bx=.38-float(j)*.55;vec3 r0=vec3(bx,.42,.36*z),kn=vec3(bx+(.25-float(j)*.28)+sw*.5,.98+li*.6,.98*z),ft=vec3(bx+(.62-float(j)*.72)+sw,-.30+li,1.52*z);d=min(d,seg2(q,r0,kn,.085,.062));d=min(d,seg2(q,kn,ft,.055,.022));vec3 to=ft+vec3(.16,-.03,.10*z);d=min(d,seg2(q,ft,to,.022,.014));}
 return d*cr.w;}
float hnail,hknu;vec2 hnu;uniform mat3 hR;uniform vec4 fl[5];
float hand(vec3 p){hnail=1.;hknu=0.;vec3 q=((p-hp.xyz)*hR)/hp.w;float bd=length(q-vec3(.15,.6,-.2))-3.1;if(bd>.5&&q.y<3.)return bd*hp.w;
 float d=1e9;vec3 W=vec3(.02,2.35,-.05);
 // forearm and wrist: wide, then flat and narrow
 {vec3 w=q-vec3(.02,0,-.06);w.z*=1.32;d=seg2(w,vec3(0,2.35,0),vec3(.10,5.6,.1),.60,.86);}
 vec3 pw=vec3(0);
 for(int i=0;i<4;i++){float f=float(i);
  vec3 K=i==0?vec3(.76,.02,-.02):i==1?vec3(.27,-.05,.03):i==2?vec3(-.22,.04,.0):vec3(-.65,.20,-.07);
  vec3 L=i==0?vec3(1.13,.62,.44):i==1?vec3(1.18,.69,.46):i==2?vec3(1.08,.67,.46):vec3(.87,.52,.41);
  float R=i==3?.170:i==2?.192:.202;vec4 b=fl[i];
  // the bone in the back of the hand
  vec3 w0=vec3(K.x*.52+.02,2.25,-.06);float m=seg2(q*vec3(1,1,1.08),K*vec3(1,1,1.08)-vec3(0,0,.05),w0,.285-.02*f,.30);d=smin(d,m,.34);
  // its tendon and its knuckle
  d=smin(d,seg2(q,K+vec3(0,0,.175),vec3(K.x*.30,2.1,.20),.050,.030),.13);
  d=smin(d,length((q-K-vec3(0,.02,.075))*vec3(1.,.86,1.))-R*(i==3?.86:1.0),.16);
  float a1=b.x,a2=a1+b.y,a3=a2+b.z;float sx=b.w;
  vec3 e1=normalize(vec3(sx,-cos(a1),-sin(a1))),e2=normalize(vec3(sx*.6,-cos(a2),-sin(a2))),e3=normalize(vec3(sx*.35,-cos(a3),-sin(a3)));
  vec3 k1=K+e1*L.x,k2=k1+e2*L.y,k3=k2+e3*L.z;
  float g=seg2(q,K,k1,R*1.12,R*.955);g=smin(g,seg2(q,k1,k2,R*.965,R*.865),.035);g=smin(g,seg2(q,k2,k3,R*.855,R*.73),.03);
  // bone ends are wider than the shaft; the pad of the tip is full
  g=smin(g,length((q-k1)*vec3(.98,.84,1.))-R*.945,.16);g=smin(g,length(q-k2)-R*.835,.10);
  vec3 u3=normalize(cross(vec3(1,0,0),e3));u3*=sign(dot(u3,vec3(0,0,1))+1e-4); // up from the nail
  g=smin(g,length((q-(k2+e3*L.z*.62-u3*R*.16))*vec3(1.,.95,1.))-R*.74,.08);
  // folds of skin over the joints
  vec3 u1=normalize(cross(vec3(1,0,0),normalize(e1+e2)));u1*=sign(u1.z+1e-4);float top=smoothstep(-.1,.7,dot(q-k1,u1)/R);float y=dot(q-k1,normalize(e1+e2)),wv=.018*sin(q.x*31.+f*4.)+.012*sin(q.x*67.);
  float w1=0.;float sx1=(q.x-k1.x)/R;for(int j=-3;j<=3;j++){float jj=float(j);float z=y-jj*.040*(1.-.35*sx1*sx1*sign(1.))-wv*.45*(1.+.4*jj)+.012*sin(jj*5.+f*3.);w1+=exp(-z*z*12000.)*(1.-.15*abs(jj))*(.55+.45*sin(q.x*23.+jj*4.+f));}g+=.0060*w1*top;hknu=max(hknu,exp(-dot(q-k1,q-k1)*16.)*top);
  y=dot(q-k2,normalize(e2+e3));float w2=0.;for(int j=-1;j<=1;j++){float z=y-float(j)*.040-wv*.6;w2+=exp(-z*z*9000.);}g+=.0035*w2*smoothstep(-.1,.7,dot(q-k2,u3)/R);hknu=max(hknu,.6*exp(-dot(q-k2,q-k2)*26.));
  // nail: a curved plate set into the skin
  vec3 nq=q-(k2+e3*L.z*.74+u3*R*.40);vec3 l=vec3(nq.x,dot(nq,e3),dot(nq,u3));l.z+=l.x*l.x*2.9+.35*max(l.y-R*.35,0.)*max(l.y-R*.35,0.)*3.;float nx=abs(l.x)-R*(.60-.10*smoothstep(0.,1.,-l.y/R)),ny=abs(l.y-R*.06)-R*.80;float plate=length(max(vec2(nx,ny)+R*.42,0.))-R*.42;float slab=max(plate,abs(l.z-R*.37)-.013);g=max(g,-max(plate-.006,R*.33-l.z));if(max(plate,abs(l.z-R*.37)-.035)<hnail){hnail=max(plate,abs(l.z-R*.37)-.035);hnu=vec2(l.x,l.y)/R;}g=min(g,slab);
  // the web of skin starts a third of the way down the finger
  vec3 wb=K+e1*L.x*.30-vec3(0,0,.05);if(i>0)d=smin(d,seg2(q,pw,wb,.135,.135),.16);pw=wb;
  d=smin(d,g,mix(.03,.17,smoothstep(-.75,-.15,q.y)));}
 {float v=1e9;vec3 z=vec3(.045*sin(q.y*4.3+1.)+.02*sin(q.y*9.),0,0);v=min(v,seg2(q-z,vec3(.03,.42,.185),vec3(.12,1.35,.225),.010,.024));v=min(v,seg2(q-z,vec3(-.46,.55,.125),vec3(-.16,1.30,.215),.010,.022));v=min(v,seg2(q-z,vec3(-.16,1.30,.215),vec3(-.24,2.5,.235),.022,.026));v=min(v,seg2(q-z,vec3(.12,1.35,.225),vec3(-.20,1.95,.235),.022,.022));d=smin(d,v,.14);}
 // thumb
 vec3 c0=vec3(.50,1.95,-.12),c1=fl[4].xyz,ax=normalize(c1-c0);vec3 e1=normalize(ax+vec3(-.05,-.35,-.18)),e2=normalize(e1+vec3(-.30,-.22,-.10));vec3 k1=c1+e1*.80,k2=k1+e2*.62;
 float t=seg2(q,c0,c1,.36,.265);d=smin(d,t,.30);d=smin(d,ell(q-mix(c0,c1,.5)-vec3(-.16,-.02,-.20),vec3(.42,.62,.34)),.22);
 float g=smin(seg2(q,c1,k1,.255,.212),seg2(q,k1,k2,.228,.165),.04);g=smin(g,length(q-k1)-.226,.10);vec3 u=normalize(vec3(.62,.0,.78));u=normalize(u-e2*dot(u,e2));vec3 sd=cross(e2,u);
 g=smin(g,length(q-(k1+e2*.40-u*.05))-.188,.08);float y=dot(q-k1,normalize(e1+e2)),w=0.;for(int j=-2;j<=2;j++){float z=y-float(j)*.043-.008*sin(dot(q,sd)*21.+float(j)*2.)+.010*sin(float(j)*4.);w+=exp(-z*z*11000.)*(1.-.2*abs(float(j)));}g+=.0045*w*smoothstep(-.1,.7,dot(q-k1,u)/.23);hknu=max(hknu,exp(-dot(q-k1,q-k1)*16.)*.8);
 vec3 nq=q-(k1+e2*.47+u*.085);vec3 l=vec3(dot(nq,sd),dot(nq,e2),dot(nq,u));l.z+=l.x*l.x*2.3;float pl=length(max(vec2(abs(l.x)-.128,abs(l.y-.01)-.165)+.085,0.))-.085;g=max(g,-max(pl-.006,.078-l.z));if(max(pl,abs(l.z-.086)-.035)<hnail){hnail=max(pl,abs(l.z-.086)-.035);hnu=l.xy/.20;}g=min(g,max(pl,abs(l.z-.086)-.013));
 d=smin(d,g,.09);
 return d*hp.w;}

float vor3(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z);vec3 h=vec3(h13(i+g),h13(i+g+17.3),h13(i+g+41.7));vec3 r=g+h-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}
float micro(vec3 q){vec3 w=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*q;w=q+.03*vec3(vn3(q.yzx*7.),vn3(q*7.+5.),vn3(q*7.+9.));return .0011*smoothstep(.0,.35,vor3(w*vec3(62.,44.,62.)))+.0011*smoothstep(0.,.22,vor3(w*vec3(24.,15.,24.)))+.0008*vn3(mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*q*110.);}
vec2 map(vec3 p){
vec2 r=vec2((p.y-Hg(p.xz))*.62,1.);if(world<.5){float c=caveD(p)*.6;if(c<r.x)r=vec2(c,1.);}
#if V_SEED
 if(sP.z>.5){vec2 s=seedD(p);if(s.x<r.x)r=s;}
#endif
#if V_TB
 int n=int(ntb);for(int i=0;i<8;i++){if(i>=n)break;vec4 A=tb[i*3],B=tb[i*3+1],C=tb[i*3+2];float bs=length(p-(A.xyz+C.xyz)*.5)-length(A.xyz-C.xyz)*.5-length(B.xyz-(A.xyz+C.xyz)*.5)*.6-.25;if(bs<r.x){vec2 d=bez(p,A,B,C);float k=B.w;d.x*=.9;if(k==3.&&r.y==3.)r.x=smin(r.x,d.x,.12);else if(k==5.&&r.y==5.)r.x=smin(r.x,d.x,.05);else if(d.x<r.x)r=vec2(d.x,k);}}
#endif
#if V_BEET
 if(cr.w>.5){float d=beetle(p)*.72;if(d<r.x)r=vec2(d,9.);}
#endif
#if V_HAND
 if(hp.w>0.){float d=hand(p)*.72;if(d<r.x)r=vec2(d,10.);}
#endif
#if V_SB
 for(int i=0;i<4;i++){if(sb[i].w<=0.)continue;vec3 q=(p-sb[i].xyz)/sb[i].w;float b=length(q)-.8;if(b<r.x){float a=float(i)*1.9+.4;q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;q.y+=.3*q.x*q.x;float d=(ell(q,vec3(.62,.36,.36))+.05*(vn3(q*vec3(4.,9.,9.)+float(i)*7.)-.4)+.02*vn3(q*19.))*.7*sb[i].w;if(d<r.x)r=vec2(d,11.);}}
#endif
#if V_LF
 int m=int(nlf);for(int i=0;i<8;i++){if(i>=m)break;float bs=length(p-(lf[i*2].xyz+lf[i*2+1].xyz)*.5)-distance(lf[i*2].xyz,lf[i*2+1].xyz)*.75;if(bs<r.x){vec2 uv;float d=leafD(p,i,uv)*.45;if(d<r.x)r=vec2(d,6.);}}
#endif
#if V_ROC
 if(roc.w>0.){vec3 q=p-roc.xyz;float d=ell(q,vec3(1.25,.52,.95)*roc.w)+.10*(vn3(q*2.2)-.5)+.03*(vn3(q*7.)-.5);d*=.7;if(d<r.x)r=vec2(d,7.);}
#endif
#if V_DR
 for(int i=0;i<12;i++){if(i>=int(ndr))break;vec3 q=p-dr[i].xyz;float d=length(q)-dr[i].w;if(d<r.x)r=vec2(d,4.);}
#endif
 return r;}
vec3 nor(vec3 p,float e){vec2 k=vec2(e,-e);return normalize(k.xyy*map(p+k.xyy).x+k.yyx*map(p+k.yyx).x+k.yxy*map(p+k.yxy).x+k.xxx*map(p+k.xxx).x);}
vec3 sky(vec3 d){if(world<.5)return fogC;float y=max(d.y,0.);vec3 c=mix(vec3(.62,.40,.24),vec3(.36,.36,.38),smoothstep(0.,.22,y));c=mix(c,vec3(.14,.24,.40),smoothstep(.12,.65,y));float s=max(dot(d,SUN),0.);
 c+=vec3(1.,.70,.40)*(.30*pow(s,12.)+.42*pow(s,70.)+1.1*pow(s,600.))*(1.-shade);c+=vec3(1.,.9,.7)*22.*smoothstep(.99955,.9998,s)*(1.-shade);c*=1.+.3*fbm(d.xy/(abs(d.z)+.15)*vec2(2.5,6.)+2.,4);return c*(1.-.45*shade);}
vec3 fog(vec3 c,float t,vec3 d){float f=1.-exp(-pow(t*fogD,1.4));float s=max(dot(d,SUN),0.);vec3 h=fogC;if(world>.5)h+=vec3(1.,.62,.32)*(.30*pow(s,12.)+.4*pow(s,70.))*(1.-shade);return mix(c,h,f);}
float shadow(vec3 p,float k,int n){float s=1.,t=.03;for(int i=0;i<n;i++){float d=map(p+SUN*t).x;s=min(s,k*d/t);t+=clamp(d,.025,.7);if(s<.005||t>14.)break;}s=clamp(s,0.,1.);return s*s*(3.-2.*s);}
vec3 lit(vec3 p,vec3 v,float id,float t,bool full){float e=max(.003,t*.0009);if(id<1.5)e=max(e,.009);vec3 n=nor(p,e);float ao=1.;if(full){float a=0.;for(int i=1;i<=4;i++){float h=.05*float(i*i);a+=max(h-map(p+n*h).x*1.35,0.)/h;}ao=clamp(1.-a*.27,.06,1.);}
 float sh=full?shadow(p+n*.012,world<.5?14.:11.,world<.5?46:34):.6;sh*=1.-shade;vec3 alb=vec3(.2),tr=vec3(0);float rough=30.,spc=.3,wr=.1;vec2 q=p.xz;
 if(id<1.5){float a=fbm(q*1.3+p.y,5),g=vn3(p*30.),g2=vn3(p*75.);n=normalize(n+.30*exp(-t*.12)*(vec3(vn3(p*42.),vn3(p*42.+7.),vn3(p*42.+13.))-.5));
  if(world<.5){alb=mix(vec3(.105,.062,.038),vec3(.21,.135,.085),clamp(.5+a*2.2,0.,1.));alb=mix(alb,vec3(.34,.27,.20),smoothstep(.70,.86,g)*.6);alb*=.65+.7*g2;}
  else{alb=mix(vec3(.40,.255,.16),vec3(.60,.43,.29),clamp(.5+a*2.4,0.,1.));alb*=.78+.4*g;float dp=smoothstep(-.2,-1.2,p.y);alb*=1.-.75*dp;ao*=1.-.8*dp;}
  float w=wet*smoothstep(-.25,.3,fbm(q*1.1+4.,4)+wet*.35);alb*=1.-.5*w;spc=mix(.10,1.6,w);rough=mix(14.,110.,w);}
 else if(id<2.5){vec3 s=toSeed(p);float m=fbm(s.xy*4.+s.z*3.,5),k=fbm(s.xy*vec2(9.,22.)+s.z*9.,4);alb=mix(vec3(.27,.060,.028),vec3(.46,.15,.060),clamp(.5+m*2.,0.,1.));alb=mix(alb,vec3(.085,.022,.016),smoothstep(.04,.20,k));float eye=length((s-vec3(-.02,-.36,.12))*vec3(1.,1.4,1.4));alb=mix(alb,vec3(.80,.66,.48),smoothstep(.13,.10,eye)*.9);alb=mix(alb,vec3(.03,.012,.01),smoothstep(.02,.0,abs(eye-.115)));alb=mix(alb,vec3(.30,.20,.13),smoothstep(.55,.8,vn3(p*26.))*.35*step(world,.5));tr=vec3(.55,.10,.03)*.35;spc=.95;rough=85.;wr=.18;}
 else if(id<3.5){float f=fbm(vec2(atan(p.y,p.z)*6.,p.x*9.),3);alb=vec3(.84,.76,.56)*(.92+.2*f);tr=vec3(1.,.74,.36)*1.0;spc=.55;rough=45.;wr=.45;}
 else if(id<5.5){float f=vn3(p*vec3(22.,5.,22.));alb=mix(vec3(.36,.46,.20),vec3(.70,.64,.44),smoothstep(.5,-.6,p.y-.2)*.8)*(.88+.2*f);alb=mix(alb,vec3(.50,.20,.20),.14*smoothstep(.4,.8,f));tr=vec3(.60,.74,.26)*.75;alb=mix(alb,vec3(.50,.36,.20)*(.8+.4*f),dry*.9);tr=mix(tr,vec3(.9,.5,.2)*.4,dry);spc=.4;rough=35.;wr=.35;}
 else if(id<6.5){vec2 uv=vec2(0);float bd=1e9;for(int i=0;i<8;i++){if(i>=int(nlf))break;vec2 u;float d=leafD(p,i,u);if(d<bd){bd=d;uv=u;}}float vein=smoothstep(.10,.0,abs(uv.y))+.6*smoothstep(.16,.02,abs(fract(uv.x*7.-abs(uv.y)*1.6)-.5)*.9)*(1.-abs(uv.y));alb=mix(vec3(.20,.40,.10),vec3(.42,.60,.24),vein*.6);tr=mix(vec3(.52,.72,.16),vec3(.36,.50,.12),vein*.5)*1.15;spc=.45;rough=28.;wr=.25;if(dry>.01){vec3 ga=alb,gt=tr;float w=fbm(uv*vec2(4.,7.)+3.,5),l=smoothstep(.35,.65,fbm(vec2(uv.y*16.,uv.x*2.2),3)+.5);alb=mix(vec3(.42,.28,.15),vec3(.70,.54,.34),clamp(.5+w*2.4,0.,1.))*(.82+.25*l);tr=vec3(1.,.56,.22)*.6;float k=clamp(dry*1.5-.5*smoothstep(1.,.2,abs(uv.y)+.3*w),0.,1.);alb=mix(ga,alb,k);tr=mix(gt,tr,k);spc=mix(.45,.12,k);rough=mix(28.,12.,k);}}
 else if(id>10.5){float f=fbm(p.xz*5.+p.y*4.,5);alb=mix(vec3(.10,.065,.05),vec3(.27,.17,.12),clamp(.5+f*2.2,0.,1.));spc=.15;rough=14.;}

#if V_HAND
 else if(id>9.5){hand(p);bool nail=hnail<.0;vec2 nu=hnu;float kn=hknu;vec3 q=((p-hp.xyz)*hR)/hp.w,nq=n*hR;float f=fbm(q.xy*2.2+q.z*1.7,5),f2=vn3(q.yzx*9.+q.x);float palm=smoothstep(.10,-.55,nq.z);
  alb=mix(vec3(.235,.120,.075),vec3(.335,.182,.117),clamp(.5+f*1.5,0.,1.));alb*=.93+.14*f2;alb=mix(alb,vec3(.125,.060,.040),kn*.6);alb=mix(alb,vec3(.52,.31,.22),palm*.75);tr=vec3(.95,.24,.09)*.32;spc=.13;rough=16.;wr=.42;
  if(nail){alb=mix(vec3(.54,.32,.25),vec3(.70,.60,.49),smoothstep(.66,.72,nu.y+.12*nu.x*nu.x));spc=.45;rough=60.;alb*=1.-.35*smoothstep(-.012,.0,hnail);}
  else{float e=.0045,m0=micro(q);vec3 g=vec3(micro(q+vec3(e,0,0)),micro(q+vec3(0,e,0)),micro(q+vec3(0,0,e)))-m0;g=hR*g/e;n=normalize(n-(g-n*dot(g,n))*(1.-.35*palm)*.62);alb*=.86+.14*smoothstep(.0005,.0024,m0);}}
#endif
 else if(id>8.5){alb=mix(vec3(.018,.014,.013),vec3(.05,.026,.018),vn3(p*3.));spc=2.6;rough=60.;n=normalize(n+.05*(vec3(vn3(p*24.),vn3(p*24.+7.),vn3(p*24.+13.))-.5));}
 else if(id<7.5){float a=fbm(q*2.+p.y*2.,5);alb=mix(vec3(.17,.155,.145),vec3(.33,.30,.275),clamp(.5+a*2.,0.,1.));alb*=.8+.4*vn3(p*40.);spc=.25;rough=22.;}
 else{float a=fbm(vec2(p.y*2.,atan(p.x,p.z)*3.),4),g=vn3(p*vec3(30.,4.,30.));alb=mix(vec3(.36,.22,.11),vec3(.66,.47,.27),clamp(.5+a*2.+.3*(g-.5),0.,1.));tr=vec3(1.,.55,.20)*.55;spc=.15;rough=16.;wr=.3;}
 float nl=dot(n,SUN);float df=max((nl+wr)/(1.+wr),0.);vec3 c=alb*df*sunC*sh;
 if(dot(tr,vec3(1))>0.){float th=full?clamp(map(p+SUN*.16).x/.16+.35,0.,1.):.4;c+=alb*tr*sunC*(1.-shade)*(.16+.84*sh)*(.35+.65*pow(max(dot(v,SUN),0.),1.5))*(.25+.75*th)*.55;}
 vec3 bounce=mix(ambB,ambA,.5+.5*n.y);c+=alb*bounce*ao;
 float rl=max(dot(n,RIM),0.);c+=alb*rimC*rl*ao;c+=rimC*pow(max(dot(n,normalize(RIM-v)),0.),rough*.6)*spc*.9*ao*step(0.,dot(n,RIM));
 vec3 hv=normalize(SUN-v);float fr=.04+.96*pow(1.-max(dot(hv,-v),0.),5.);c+=sunC*sh*pow(max(dot(n,hv),0.),rough)*(rough+8.)*.030*spc*fr*3.*step(0.,nl+.05);
 float F=.04+.96*pow(1.-max(dot(n,-v),0.),5.);vec3 r=reflect(v,n);c+=(world>.5?sky(vec3(r.x,abs(r.y),r.z)):ambA*1.6*smoothstep(-.2,.9,r.y))*F*spc*ao*.8;
 return c;}
float trace(vec3 o,vec3 d,float t,float far,int n,out float id){id=0.;for(int i=0;i<n;i++){vec2 h=map(o+d*t);if(h.x<.0006*t+.0003){id=h.y;return t;}t+=max(h.x*.92,.0008*t);if(t>far)break;}return -1.;}
`;
const RAY=COMMON+MAP+`out vec4 o;uniform vec2 jit;
uniform sampler2D first;uniform float again;
void main(){if(again>.5){ivec2 q=ivec2(gl_FragCoord.xy),m=ivec2(res)-1;vec4 a=texelFetch(first,q,0);float e=0.;for(int i=0;i<4;i++){vec4 b=texelFetch(first,clamp(q+ivec2(i<2?i*2-1:0,i<2?0:i*2-5),ivec2(0),m),0);vec3 d=abs(b.rgb-a.rgb)/(a.rgb+b.rgb+.06);e=max(e,max(max(d.r,d.g),max(d.b,abs(b.a-a.a)/a.a*8.)));}if(e<.045){o=a;return;}}
 vec2 uv=(gl_FragCoord.xy+jit-.5*res)/res.y*2.*tanf;vec3 d=normalize(fwd+uv.x*right+uv.y*up);float id;float far=world<.5?22.:90.;float T=trace(cam,d,.12,far,220,id);vec3 c;
 if(T<0.){T=far;c=sky(d);}else{vec3 p=cam+d*T;if(id==4.){vec3 n=nor(p,.002);vec3 r=refract(d,n,1./1.33);vec3 q=p;int k=0;for(int i=0;i<12;i++){vec3 z=p-dr[i].xyz;if(i<int(ndr)&&abs(length(z)-dr[i].w)<.01)k=i;}float b=dot(r,p-dr[k].xyz);q=p-r*2.*b;vec3 m=normalize(q-dr[k].xyz);vec3 e=refract(r,-m,1.33);if(dot(e,e)<.1)e=reflect(r,-m);float j;float g=trace(q+e*.03,e,.02,10.,60,j);c=g>0.&&j!=4.?lit(q+e*(g+.03),e,j,g+T,false):sky(e);c*=vec3(.94,.98,1.);float F=.02+.98*pow(1.-max(dot(n,-d),0.),5.);vec3 rr=reflect(d,n);c=mix(c,world>.5?sky(vec3(rr.x,abs(rr.y),rr.z)):ambA*2.5,F);vec3 hv=normalize(SUN-d);c+=sunC*pow(max(dot(n,hv),0.),500.)*2.5;c+=sunC*.10*pow(max(dot(-m,-SUN),0.),6.);}
  else c=lit(p,d,id,T,true);c=fog(c,T,d);}
 // the shaft of light, seen in the dust
 if(world<.5&&slit.z>0.){float jj=h1(gl_FragCoord.xy+time*61.);float L=min(T,13.);vec3 s=vec3(0);for(int i=0;i<16;i++){float t=L*(float(i)+jj)/16.;vec3 p=cam+d*t;float k=1.,u=.05;for(int j=0;j<16;j++){vec3 z=p+SUN*u;float h=caveD(z)*.7;k=min(k,9.*h/u);u+=clamp(h,.07,.8);if(k<.01||z.y>4.4)break;}s+=clamp(k,0.,1.)*sunC*(.7+.9*vn3(p*1.8+vec3(0,-time*.12,time*.05)));}c+=s*L/16.*.0085;}
 o=vec4(min(c,vec3(40)),T);}`;
// fine root hairs along curve 0
const HAIRV=COMMON+`uniform sampler2D scene;uniform float hairy;out vec4 vc;out float vx;out float vd;out float vw;
void main(){float k=float(gl_InstanceID);vec3 a=tb[0].xyz,b=tb[1].xyz,c=tb[2].xyz;float t=mix(.16,.86,h11(k*1.37+.5));vec3 p0=mix(mix(a,b,t),mix(b,c,t),t),tg=normalize(mix(b-a,c-b,t));vec3 e1=normalize(cross(tg,vec3(.2,.1,1.))),e2=cross(tg,e1);float ph=6.28318*h11(k*2.71+1.3);vec3 n=e1*cos(ph)+e2*sin(ph);float r=mix(tb[0].w,tb[2].w,t);
 float len=(.05+.17*h11(k*5.3)*h11(k*5.3)+.04)*smoothstep(.86,.6,t)*smoothstep(.14,.3,t)*hairy;const float S=16.;float u=float(gl_VertexID>>1)/S,sg=float(gl_VertexID&1)*2.-1.;
 vec3 w=vec3(h11(k*4.4)-.5,h11(k*6.1)-.7,h11(k*8.3)-.5);
 vec3 p=p0+n*(r*.96+len*u)+w*len*(u*u*.8+.12*sin(u*7.+k));float v2=u+.03;vec3 q=p0+n*(r*.96+len*v2)+w*len*(v2*v2*.8+.12*sin(v2*7.+k));
 vec3 v=p-cam,z=vec3(dot(v,right),dot(v,up),dot(v,fwd)),y=q-cam,z2=vec3(dot(y,right),dot(y,up),dot(y,fwd));vec2 s0=z.xy/z.z/tanf*res.y*.5,s1=z2.xy/z2.z/tanf*res.y*.5;vec2 dd=normalize(s1-s0+1e-5),nr=vec2(-dd.y,dd.x);
 float wpx=mix(.0032,.0010,u)/z.z/tanf*res.y*.5;float hf=max(wpx,.55)+1.;vw=wpx/max(wpx,.55);vx=sg*hf;vd=length(v);s0+=nr*sg*hf;gl_Position=vec4(s0/(res*.5),0,1);if(hairy<=0.||ntb<1.)gl_Position=vec4(2,2,0,1);
 vec3 c1=vec3(.80,.72,.56)*(ambA*.8+rimC*.35+sunC*.03*(.4+pow(max(dot(normalize(v),SUN),0.),2.)*1.5));vc=vec4(c1,.6*step(.004,len));}`;
const HAIRF=COMMON+`uniform sampler2D scene;in vec4 vc;in float vx,vd,vw;out vec4 o;void main(){float s=texelFetch(scene,ivec2(gl_FragCoord.xy),0).a;if(vd>s+.02)discard;float hw=0.;float a=clamp(1.6-abs(vx)*1.0,0.,1.);a=smoothstep(0.,1.,a)*vw*vc.a;o=vec4(vc.rgb*a,a);}`;
const DOF=COMMON+`uniform sampler2D scene;uniform float k0,blurK;out vec4 o;float coc(float d){return k0*blurK*clamp(34.*(d-focus)/d,-26.,17.)*res.y/1920.*smoothstep(.0,.9,abs(d-focus)-.55);}
void main(){vec4 c=texelFetch(scene,ivec2(gl_FragCoord.xy),0);float r0=coc(c.a);vec3 s=c.rgb;float w=1.;float ph=h1(gl_FragCoord.xy+k0*77.)*6.283;float M=k0*26.*res.y/1920.;const int N=72;
 for(int i=1;i<=N;i++){float f=sqrt(float(i)/float(N));float a=float(i)*2.39996+ph;vec2 q=gl_FragCoord.xy+vec2(cos(a),sin(a))*f*M;q=clamp(q,vec2(.5),res-.5);vec4 x=texture(scene,q/res);float r=coc(x.a);
  float rr=r<0.?abs(r):min(r,max(abs(r0),0.)); // a blurred front spreads over what is behind; a blurred back never covers a sharp front
  float k=smoothstep(f*M-1.2,f*M+1.2,rr);k/=max(1.,rr*rr*.012/(k0*k0));s+=x.rgb*k;w+=k;}
 o=vec4(s/w,c.a);}`;
const BLUR=COMMON+`uniform sampler2D scene;uniform vec2 dir;uniform float first;out vec4 o;void main(){vec2 s=vec2(textureSize(scene,0));vec2 uv=gl_FragCoord.xy*(first>0.?4.:1.)/s;vec3 c=vec3(0);float w=0.;for(int i=-14;i<=14;i++){float g=exp(-float(i*i)/70.);vec3 x=texture(scene,uv+dir*float(i)*(first>0.?1.6:1.)/s).rgb;if(first>0.)x=max(x-.95,0.)/(1.+.10*max(x-.95,0.));c+=x*g;w+=g;}o=vec4(c/w,1);}`;
const MERGE=COMMON+`uniform sampler2D scene,other;out vec4 o;void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(scene,q,0),b=texelFetch(other,q,0);vec3 x=min(a.rgb,vec3(14)),y=min(b.rgb,vec3(14));float u=1./(1.+max(x.r,x.g)*.6),v=1./(1.+max(y.r,y.g)*.6);o=vec4((x*u+y*v)/(u+v),min(a.a,b.a));}`;
const FINAL=COMMON+`uniform sampler2D scene,hair,bloom,bloom2;uniform float motes,expo;uniform vec3 moteC;out vec4 o;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=gl_FragCoord.xy/res;vec4 s=texture(scene,uv);vec4 h=texture(hair,uv);vec3 c=s.rgb*(1.-h.a)+h.rgb;
 // dust in the air
 vec2 pp=(gl_FragCoord.xy-.5*res)/res.y*2.*tanf;for(int i=0;i<int(motes);i++){float k=float(i);vec3 w=vec3(h11(k*1.1+.3)-.5,h11(k*2.3+.7),h11(k*3.7+.1));float z=mix(2.2,17.,w.z*w.z);vec3 q=vec3(w.x*z*.95+.12*sin(time*.4+k),-.12*z+w.y*z*.62+.10*sin(time*.33+k*2.)+time*.02,z);vec2 sc=q.xy/z-vec2(dot(right,vec3(0)),0.);float px=1./res.y*2.*tanf;float cr=abs(z-focus)/z*.0085+.0011*(.6+h11(k*9.))*7./z;float d=length(pp-sc);float a=smoothstep(cr+px,cr-px,d);float ener=.0000055/(cr*cr)*(.4+.9*h11(k*5.));c+=moteC*a*min(ener,1.6)*(.6+.4*sin(time*1.5+k*4.));}
 c+=texture(bloom,uv).rgb*.13+texture(bloom2,uv).rgb*.12;
 c*=expo;c=aces(c);c=pow(c,vec3(1./2.2));
 c=mix(c,c*c*(3.-2.*c),.62);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.06);c=mix(c,c*vec3(.95,1.,1.05),(1.-l)*.5);
 vec2 q=uv-.5;c*=1.-.62*dot(q,q);c+=(h1(gl_FragCoord.xy+fract(time*7.13)*500.)-.5)*.012;o=vec4(c,1);}`;
const ease=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*x*(x*(6*x-15)+10)};const mix=(a,b,x)=>a+(b-a)*x;
const sub=(a,b)=>a.map((v,i)=>v-b[i]),nor=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)},cro=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// where everything stands at a moment: each shot returns its own numbers
const rot=(x,y,z)=>{const c=Math.cos,s=Math.sin,m=(a,b)=>[0,1,2].map(i=>[0,1,2].map(j=>a[i][0]*b[0][j]+a[i][1]*b[1][j]+a[i][2]*b[2][j]));const M=m(m([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]],[[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]]),[[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]]);return[M[0][0],M[1][0],M[2][0],M[0][1],M[1][1],M[2][1],M[0][2],M[1][2],M[2][2]]};
const aim=(cam,look,roll=0)=>{const f=nor(sub(look,cam));let r=nor(cro(f,[Math.sin(roll),Math.cos(roll),0]));return{cam,fwd:f,right:r,up:cro(r,f)}};
const pad=(a,n)=>{const x=a.flat();while(x.length<n*4)x.push(0);return x};
const dark={world:0,SUN:nor([.16,1,-.20]),sunC:[17,13,8.6],ambA:[.17,.185,.23],ambB:[.20,.125,.08],fogC:[.030,.022,.018],fogD:.06,wet:0,slit:[.42,-.45,.30],motes:46,moteC:[.8,.62,.42],expo:1.25,blurK:1,RIM:nor([-.75,.55,-.55]),rimC:[.55,.62,.80]};
const day={world:1,SUN:nor([.20,.26,-1]),sunC:[4.8,3.7,2.6],ambA:[.30,.34,.44],ambB:[.30,.17,.10],fogC:[.50,.32,.21],fogD:.022,wet:0,slit:[0,0,0],motes:46,moteC:[1,.82,.6],expo:.80,blurK:1,RIM:[0,1,0],rimC:[0,0,0]};
const base={tb:[],lf:[],dr:[],roc:[0,0,0,0],sp0:[0,.42,0],sR:rot(0,.3,0),sP:[1,0,1],shade:0,hairy:0,dry:0,off:[0,0]};
const shots={
 pod(){const h=6;return{...day,...base,...aim([.2,h-.7,4.6],[0,h+.25,0]),focus:4.4,SUN:nor([.20,.20,-1]),sp0:[.10,h-.55,.1],sR:rot(.5,.5,-.5),sP:[.62,0,1],
  tb:[[-.9,h+3.4,-.4,.085],[-.5,h+2.4,-.1,8],[-.12,h+1.35,0,.05],[-.12,h+1.35,0,.06],[-.95,h+.55,.1,8],[-.62,h-.85,.15,.015],[-.12,h+1.35,0,.06],[.95,h+.75,-.1,8],[.80,h-.65,-.05,.015],[-2.2,h-4,-2.5,.10],[-2.3,h+1,-2.2,8],[-.9,h+3.4,-.4,.085],[-.7,h+2.8,-.2,.04],[.6,h+2.9,-.8,8],[1.5,h+2.2,-1.2,.02]],
  lf:[[-.12,h+1.33,0,.05],[-.70,h-.85,.12,.36],[-.12,h+1.33,0,.05],[.84,h-.62,-.05,.34],[1.45,h+2.25,-1.2,.02],[1.9,h+.9,-1.0,.35]],dry:1}},
 crack(){return{...day,...base,...aim([.55,4.4,3.7],[-.1,.2,-.5]),focus:3.6,SUN:nor([.55,.62,-.6]),sp0:[.10,2.0,1.35],sR:rot(.8,.9,.5),sP:[.36,0,1],fogD:.012,sunC:[2.7,2.1,1.5],ambA:[.20,.23,.30],ambB:[.2,.11,.07]}},
 alone(){return{...dark,...base,...aim([1.0,1.35,4.3],[0,.72,0]),focus:4.0,sp0:[-.05,.36,0],sR:rot(.12,.45,.06)}},
 drop(){return{...dark,...base,...aim([.75,1.05,3.3],[0,.72,0]),focus:3.0,sp0:[-.05,.36,0],sR:rot(.12,.45,.06),wet:.7,dr:[[.02,1.42,.12,.115],[.42,.60,.62,.075],[-.55,.40,.75,.06],[-.12,.76,.36,.05]],sunC:[12,11.4,10.5],ambA:[.19,.22,.28]}},
 split(){return{...dark,...base,...aim([.9,1.25,3.7],[.05,.62,0]),focus:3.4,sp0:[-.15,.62,0],sR:rot(.45,.30,.10),sP:[1,.85,1],wet:.9,hairy:1,ambA:[.18,.20,.25],tb:[[.12,.86,.20,.105],[.95,1.42,.40,3],[.98,.16,.62,.035]],dr:[[-.62,.42,.85,.06]]}},
 stone(){return{...dark,...base,...aim([.5,.95,4.4],[0,1.25,0]),focus:4.1,sp0:[-.35,.40,-.1],sR:rot(-.2,.5,.1),sP:[.8,.7,1],wet:.35,hairy:0,slit:[1.55,-.45,.13],roc:[.0,2.55,-.1,1.0],tb:[[-.25,.62,.0,.085],[.06,1.25,.05,5],[.05,1.72,.05,.085],[.05,1.72,.05,.085],[.02,2.14,.06,5],[.30,1.92,.08,.075],[.30,1.92,.08,.075],[.42,1.80,.09,5],[.40,1.62,.09,.06]],lf:[[.41,1.70,.12,.06],[.34,1.22,.22,.15],[.42,1.70,.04,.06],[.52,1.22,.0,.15]]}},
 born(){return{...day,...base,...aim([.35,.62,3.5],[.05,.78,0]),focus:3.3,sP:[1,0,0],sp0:[0,-9,0],SUN:nor([.17,.24,-1]),tb:[[0,-.4,0,.075],[-.10,.45,.0,5],[.02,.98,.0,.06]],lf:[[.02,.95,0,.045],[-.62,1.18,.16,.23],[.02,.95,0,.045],[.60,1.24,-.10,.23]],dr:[[.33,1.215,.02,.035]],shade:0}},
 shadow(){const b=shots.born(),z=-1.5,F=(x,y,l,r)=>[[x*1.25,4.3,z-.3,r*1.15],[x*1.1+.04,y+l*.45,z+.12,10],[x,y,z+.55,r*.82]];return{...b,shade:.80,tb:[...b.tb,...F(-1.02,1.95,2.0,.21),...F(-.40,1.52,2.4,.235),...F(.24,1.44,2.5,.245),...F(.86,1.70,2.3,.225),[2.5,3.6,z,.32],[1.9,2.5,z+.3,10],[1.42,1.55,z+.75,.24]]}},
};

const E=ease,cut=(a,b,c,g)=>{const m=(p,q,x)=>p.map((v,i)=>v+(q[i]-v)*x),ab=m(a,b,g);return[a,ab,m(ab,m(b,c,g),g)]}; // the first part, g, of a curve
const tube=(a,b,c,r0,r1,k,g=1)=>{const[x,y,z]=cut(a,b,c,Math.max(g,.02));return[[...x,r0],[...y,k],[...z,mix(r0,r1,g)]]};
const V=(a,b,x)=>a.map((v,i)=>mix(v,b[i],x)),wob=(t,k)=>[.012*Math.sin(t*1.7+k)+.007*Math.sin(t*3.1+k*2),.010*Math.sin(t*1.3+k*3)+.006*Math.sin(t*2.7),.008*Math.sin(t*1.1+k)];
const eye=(t,a,b,la,lb,x,sh=0)=>{const w=wob(t,1),n=[Math.sin(t*61)*sh,Math.sin(t*73+1)*sh,0];return aim(V(a,b,x).map((v,i)=>v+w[i]+n[i]),V(la,lb,x).map((v,i)=>v+w[i]*.5+n[i]))};
const HOLE=[/*HOLE*/-.15,-1.2,-1.3/*END*/];
const cuts=[0,59];
const HAND=(t,h,c)=>{const j=(k,a)=>a*Math.sin(t*1.9+k*1.3);return{hp:[mix(.60,-.06,h),mix(5.9,2.74,h),mix(-1.7,-.62,h),h>.001?.80:0],hR:rot(mix(.10,-.12,h),mix(-.55,-.30,h),mix(-.30,-.10,h)),
  fl:[[mix(.10,.26,c)+j(0,.02),mix(.20,.44,c)+j(1,.02),mix(.14,.26,c),.13],[mix(.14,.34,c)+j(2,.02),mix(.26,.52,c),mix(.16,.30,c),.02],[mix(.18,.42,c)+j(3,.02),mix(.30,.58,c),mix(.18,.32,c),-.07],[mix(.20,.48,c)+j(4,.03),mix(.32,.60,c),mix(.20,.34,c),-.18],[mix(1.36,1.22,c),mix(1.04,.98,c),mix(-.20,-.40,c),0]]}};

const bz=(a,b,c,u)=>a.map((v,i)=>(v*(1-u)+b[i]*u)*(1-u)+(b[i]*(1-u)+c[i]*u)*u);
// the plant: H tall, n pairs of leaves (may be a fraction: the newest pair is still small), dr = droop 0..1, lean
const plant=(t,H,n,dr,lean=0,wind=1)=>{const sw=.03*wind*H*Math.sin(t*1.6),a=[0,-.4,0],b=[-.10+lean*.2,H*.5,.0],c=[.02+sw+lean,H*(1-.10*dr),.10*dr],r=.06+.012*H,lf=[];
  for(let k=0;k<Math.ceil(n)&&k<4;k++){const g=ease(0,1,Math.min(1,n-k)),top=k>=n-1,u=n<=1?1:.38+.62*Math.min(1,(k+1)/Math.max(n,1)),p=bz(a,b,c,u-.005),ph=k*.75,L=(k==0?.62:.88)*(top&&n>1?.04+.96*g:1);
   for(const q of[-1,1]){const up=mix(.42,-.95,dr)+(1-g)*.7,cs=Math.cos(up),fl=.05*Math.sin(t*2.1+k*2+q)*wind;const d=[q*Math.cos(ph)*cs,Math.sin(up)+fl,q*(-Math.sin(ph)*.8-.18)*cs];lf.push([...p,.045],[...p.map((v,i)=>v+d[i]*L),(k==0?.23:.31)*(.06+.94*g)*(1-.35*dr)])}}
  return{tb:tube(a,b,c,r,.045+.006*H,5),lf,top:c}};
const D=()=>({...day,...base,sP:[1,0,0],sp0:[0,-9,0],SUN:nor([.17,.24,-1])});
const HND=(t,p,rx,ry,rz,f,th)=>{const j=k=>.02*Math.sin(t*1.9+k*1.3);return{hp:[...p,.80],hR:rot(rx,ry,rz),fl:[[f[0]+j(0),f[1],f[2],.13],[f[0]+.08+j(1),f[1]+.08,f[2],.02],[f[0]+.12+j(2),f[1]+.12,f[2],-.07],[f[0]+.16+j(3),f[1]+.14,f[2],-.18],[...th,0]]}};
const tipOf=(h,i)=>{const K=[[.76,.02,-.02],[.27,-.05,.03],[-.22,.04,0],[-.65,.20,-.07]][i],L=[[1.13,.62,.44],[1.18,.69,.46],[1.08,.67,.46],[.87,.52,.41]][i],b=h.fl[i];let a=0,p=K;[1,.6,.35].forEach((k,j)=>{a+=b[j];const e=nor([b[3]*k,-Math.cos(a),-Math.sin(a)]);p=p.map((v,m)=>v+e[m]*(L[j]+(j==2?.16:0)))});const R=h.hR,s=h.hp[3];return[0,1,2].map(m=>h.hp[m]+s*(R[m]*p[0]+R[3+m]*p[1]+R[6+m]*p[2]))};
const TH=[1.22,.98,-.40];
const rimH=k=>({RIM:nor([-.70,.55,.62]),rimC:[1.05*k,.84*k,.68*k]});
const podAt=(t,T,s,o,sw)=>{const A=V([-.03,-2.37,.30],[-.58,-2.2,.12],o).map(v=>v*s),B=V([.02,-2.37,-.24],[.72,-1.97,-.05],o).map(v=>v*s),w=q=>[T[0]+q[0]+sw,T[1]+q[1],T[2]+q[2]];return{A:w(A),B:w(B)}};
// one unbroken take: every number follows its own line through the whole film, so no scene can jump
const trk=(t,K)=>{let i=0;while(i<K.length-1&&t>=K[i+1][0])i++;if(i>=K.length-1)return K[K.length-1][1];if(t<K[0][0])return K[0][1];
  const p=K[i],q=K[i+1],h=q[0]-p[0],u=(t-p[0])/h,A=x=>Array.isArray(x)?x:[x],z=(k,j)=>{if(k<=0||k>=K.length-1)return 0;const x=A(K[k-1][1])[j],y=A(K[k][1])[j],w=A(K[k+1][1])[j],d0=(y-x)/(K[k][0]-K[k-1][0]),d1=(w-y)/(K[k+1][0]-K[k][0]);return d0*d1<=0?0:2*d0*d1/(d0+d1)}; // never overshoots
  const r=A(p[1]).map((v,j)=>{const e=A(q[1])[j],m0=z(i,j)*h,m1=z(i+1,j)*h,u2=u*u,u3=u2*u;return v*(2*u3-3*u2+1)+m0*(u3-2*u2+u)+e*(3*u2-2*u3)+m1*(u3-u2)});return Array.isArray(p[1])?r:r[0]};
const CAM=[[0,[.25,.50,4.3]],[7,[.62,.74,3.1]],[12.5,[.55,.82,2.5]],[17.5,[-.25,.66,3.0]],[22,[.25,.55,3.3]],[27.5,[.42,.62,3.2]],[38,[.95,1.15,5.6]],[42,[1.2,1.05,5.8]],[45.6,[.75,1.45,4.6]]];
const LOOK=[[0,[.05,1.05,0]],[7,[.05,1.0,0]],[12.5,[.02,.97,0]],[17.5,[.12,.70,0]],[22,[.02,.95,0]],[27.5,[0,.90,0]],[38,[0,1.42,0]],[42,[0,1.40,0]],[45.6,[.1,1.75,0]]];
const HP=[[0,[-.06,2.95,-.62]],[6.6,[-.20,2.62,-.60]],[8,[-.20,2.60,-.60]],[11.6,[-.20,2.40,-.52]],[14.2,[-.20,2.40,-.52]],[17.0,[.24,1.72,.12]],[20.2,[.24,1.70,.12]],[22.8,[-.12,3.36,.24]],[27.6,[-.12,3.40,.26]],[30.2,[.5,6.6,-1.4]]];
const HR=[[0,[-.12,-.30,-.10]],[8,[-.10,-.26,-.08]],[11.6,[-.22,-.25,-.08]],[14.2,[-.22,-.25,-.08]],[17,[.06,-.15,.10]],[20.2,[.06,-.15,.10]],[22.8,[-.02,-.25,-.08]],[30,[-.1,-.4,-.2]]];
const HF=[[0,[.22,.40,.24]],[7,[.10,.30,.20]],[11.6,[-.10,.62,.42]],[14.2,[-.10,.62,.42]],[17,[.16,.34,.20]],[20.2,[.16,.34,.20]],[22.8,[.10,.26,.16]],[30,[.2,.4,.2]]];
const HT=[[0,[1.22,.98,-.40]],[8,[1.22,.98,-.40]],[11.6,[1.0,.95,-.55]],[14.2,[1.0,.95,-.55]],[17,[1.22,.98,-.40]]];
const take=t=>{
  const pat=(.5-.5*Math.cos((t-17.2)*3.6))*(t>17.2&&t<20.69?1:0),wet=.9*E(23.6,28,t)*(1-E(30,38,t)),g=E(29.4,37.6,t),d=E(39.2,45.4,t),H=mix(.98,2.75,g)+.04*E(24,28,t)*(1-g),n=mix(1,3.95,g);
  const pl=plant(t,H,n,.80*d,.16*d,trk(t,[[0,.9],[8,.8],[11,.15],[14.5,.15],[18,.5],[24,1.2],[30,1],[40,.6]]));
  // four days pass while it grows; the light starts and ends where the scenes around it need it
  const dy=(t<29.6?0:Math.min(1,(t-29.6)/8.4))*3,a=fr1(dy+.5),on=t>29.6&&t<38,el=on?Math.sin(Math.PI*a):1,nite=on?ease(.30,.0,el):0,q=E(37.4,41,t);
  const S0=V([.17,.24,-1],[-.22,.62,-1],q),S=nor([S0[0]+(on?(a-.5)*1.5:0),Math.max(.06,S0[1]*mix(.25,1,el)),-1]);
  const hs=trk(t,[[0,.62],[7,.74],[12,.76],[17,.55],[22,.32],[27.6,.28],[29.8,0]]),rm=trk(t,[[0,1],[27.6,.9],[30,0]]),dr=[];
  const hand=t<30.2?HND(t,trk(t,HP).map((v,i)=>v-(i==1?.07*pat:0)),...trk(t,HR),trk(t,HF),trk(t,HT)):{};
  for(let i=0;i<12;i++){const T0=22.7+i*.095,P=.95,z=(t-T0)/P,f=fr1(Math.max(0,z))*P,s0=T0+Math.floor(z)*P;if(z<0||s0>27.4){dr.push([0,-9,0,.001]);continue}const x=tipOf(hand,[1,3,0,2,1,0,2,1,3,0,1,2][i]),w=Math.max(0,f-.35),y=x[1]-.02-.05*Math.min(1,f/.35)-4.6*w*w;dr.push([x[0]+.05*Math.sin(Math.floor(z)*7+i*3),y,x[2]+.03,y<-.1?.001:.066*E(0,.33,f)*(1+.3*Math.sin(i*5))])}
  const cam=trk(t,CAM),lk=trk(t,LOOK),wb=wob(t,1);
  return{...D(),...pl,dr:t>22.8&&t<29?dr:[],...aim(cam.map((v,i)=>v+wb[i]),lk.map((v,i)=>v+wb[i]*.5)),focus:Math.hypot(...sub(cam,[pl.top[0],Math.min(pl.top[1],1.6),pl.top[2]])),shade:Math.max(hs,.86*nite),...rimH(rm),wet,dry:.60*E(40,46,t),SUN:S,
   sunC:V([4.8,3.7,2.6],[6.0,5.0,3.7],q),expo:mix(.82,.36,nite)*E(0,.5,t)+.001,ambA:V(day.ambA,[.20,.27,.46],nite),
   ...hand}};
// the pod: one more unbroken move, from the first swelling to the voice inside
const pod=t=>{const h=2.6,g=E(.4,7,t),u=t-8,k=Math.exp(-(((u-1.0)/.22)**2))+Math.exp(-(((u-2.1)/.28)**2))+E(2.7,3.4,u)*(1-E(4.2,4.9,u)),sh=.018*Math.sin(t*47)*k,sz=mix(.16,.62,g),T=[.02+.015*Math.sin(t*1.5),h+.95,0],sw=.03*Math.sin(t*1.5+.6)*sz,o=.07*E(1,1.2,u)+.09*E(2.1,2.4,u)+.20*E(2.7,4.3,u),p=podAt(t,T,sz,o,sh+sw);
  const cam=trk(t,[[0,[.45,h+.25,3.9]],[7.4,[.25,h-.02,2.8]],[12.6,[.10,h+.02,1.95]]]),lk=trk(t,[[0,[-.05,h+.45,0]],[7.4,[0,h+.30,0]],[12.6,[.02,h+.02,0]]]),wb=wob(t,1),lv=(y,q,z,L)=>[[-.40+.07*(y-h),y,-.05,.045],[-.40+q*L*.42,y-L*.82,z,.17]];
  return{...D(),...aim(cam.map((v,i)=>v+wb[i]),lk.map((v,i)=>v+wb[i]*.5)),focus:Math.hypot(...cam.map((v,i)=>v-[0,h,.05][i])),dry:mix(.60,1,E(0,7,t)),SUN:nor(V([.20,.20,-1],[.12,.10,-1],E(0,12,t))),sunC:V([5.2,3.9,2.5],[5,3.2,1.8],E(0,10,t)),expo:.82*(1-.9*E(4.7,5,u)),
   sP:[.62*sz*.95,0,g>.6?1:0],sp0:[.02+sw*.6+sh*.6,h-.02,.02],sR:rot(.1+sh*3,.3,-1.35+sh*2),
   tb:[...tube([-.55,h-3,-.1],[-.55,h+.3,-.1],[-.33,h+1.12,-.05],.10,.062,5),...tube([-.33,h+1.12,-.05],[-.12,h+1.32,0],T,.060,.030,5)],lf:[[...T,.05],[...p.A,.36*sz],[...T,.05],[...p.B,.36*sz],...lv(h+.75,-1,.12,.95),...lv(h+.30,1,-.35,.8)]}};
// two drawings that are laid over each other for a moment: "x" numbers are the pod, the rest is the long take
const film=[t=>t<(globalThis.JOIN??46.5)?take(t):pod(t-46),t=>({...pod(12.99),expo:0})];
const fr1=x=>x-Math.floor(x);
function state(t){let s;if(typeof t==='string')s=shots[t]();else{let k=cuts.length-1;while(t<cuts[k])k--;s=film[k](t-cuts[k])}
 return{cr:[0,0,0,0],hp:[0,0,0,0],hR:rot(0,0,0),crp:0,crh:0,curl:.3,...s,sb:pad(s.sb||[],4),fl:pad(s.fl||[],5),tb:pad(s.tb,24),lf:pad(s.lf,16),dr:pad(s.dr,12),ntb:s.tb.length/3,nlf:s.lf.length/2,ndr:s.dr.length,time:typeof t==='string'?1.7:t}}
function start(W,H){
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;document.body.append(cv);const gl=cv.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});if(!gl.getExtension('EXT_color_buffer_float'))throw Error('float');const fl=gl.getExtension('OES_texture_float_linear');
  const sh=(k,s)=>{const x=gl.createShader(k);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x},pr=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p};
  const P={bake:pr(QUAD,BAKE),ray:null,hair:pr(HAIRV,HAIRF),dof:pr(QUAD,DOF),blur:pr(QUAD,BLUR),fin:pr(QUAD,FINAL),merge:pr(QUAD,MERGE)};
  const tex=(w,h,i,f,t,lin)=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,i,w,h,0,f,t,null);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,lin?gl.LINEAR:gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);const b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,x,0);return{x,b,w,h}};
  const buf=(w,h)=>tex(w,h,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT,true);gl.bindVertexArray(gl.createVertexArray());
  let S;const use=(p,o,tx={},un={})=>{gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,o?o.b:null);gl.viewport(0,0,o?o.w:W,o?o.h:H);let k=0;for(const n in tx){gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,tx[n].x);gl.uniform1i(gl.getUniformLocation(p,n),k++)}
    const all={...S,res:[W,H],tanf:Math.tan(27*Math.PI/180),...un};for(const n in all){const u=gl.getUniformLocation(p,n),v=all[n];if(u==null)continue;if(['tb','lf','dr','sb','fl'].includes(n))gl.uniform4fv(u,v);else if(n==='sR'||n==='hR')gl.uniformMatrix3fv(u,false,v);else if(typeof v==='number')gl.uniform1f(u,v);else gl['uniform'+v.length+'fv'](u,v)}};
  const tiles=(w,h,n)=>{gl.enable(gl.SCISSOR_TEST);for(let y=0;y<h;y+=n){gl.scissor(0,y,w,n);gl.drawArrays(gl.TRIANGLES,0,3);gl.finish()}gl.disable(gl.SCISSOR_TEST)};
  S=state(0);const G=[0,1].map(kind=>{const hn=tex(4096,4096,gl.R32F,gl.RED,gl.FLOAT,!!fl),hf=tex(2048,2048,gl.R32F,gl.RED,gl.FLOAT,!!fl);use(P.bake,hn,{},{span:8,size:4096,kind});tiles(4096,4096,256);use(P.bake,hf,{},{span:80,size:2048,kind});tiles(2048,2048,256);return{hn,hf}});
  const A=buf(W,H),B=buf(W,H),A1=buf(W,H),A2=buf(W,H),Hr=buf(W,H),w4=W>>2,h4=H>>2,b1=buf(w4,h4),b2=buf(w4,h4),b3=buf(w4,h4);
  window.probe=(x,z)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,G[1].hn.b);const o=new Float32Array(4);gl.readPixels(Math.round((x/16+.5)*4096),Math.round((z/16+.5)*4096),1,1,gl.RGBA,gl.FLOAT,o);return o[0]};
  const rays={};const ray=()=>{const v={SEED:S.sP[2]>.5,TB:S.ntb>0,BEET:S.cr[3]>.5,HAND:S.hp[3]>0,SB:S.sb.flat().some((x,i)=>i%4==3&&x>0),LF:S.nlf>0,ROC:S.roc[3]>0,DR:S.ndr>0},k=JSON.stringify(v)+S.world;return rays[k]||(rays[k]=pr(QUAD,RAY.replace('#version 300 es','#version 300 es\n'+Object.keys(v).map(n=>`#define V_${n} ${v[n]?1:0}`).join('\n')).replace(/world<\.5/g,S.world<.5?'true':'false').replace(/world>\.5/g,S.world>.5?'true':'false')))};
  return t=>{S=state(t);P.ray=ray();const {hn,hf}=G[S.world>.5?1:0];use(P.ray,A1,{hn,hf},{jit:[-.25,.25],again:0});tiles(W,H,128);use(P.ray,A2,{hn,hf,first:A1},{jit:[.25,-.25],again:1});tiles(W,H,128);use(P.merge,A,{scene:A1,other:A2});gl.drawArrays(gl.TRIANGLES,0,3);
    use(P.hair,Hr,{scene:A});gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,34,620);gl.disable(gl.BLEND);
    use(P.dof,A1,{scene:A},{k0:1});tiles(W,H,256);use(P.dof,B,{scene:A1},{k0:.36});tiles(W,H,256);
    use(P.blur,b1,{scene:B},{dir:[1,0],first:1});gl.drawArrays(gl.TRIANGLES,0,3);use(P.blur,b2,{scene:b1},{dir:[0,1],first:0});gl.drawArrays(gl.TRIANGLES,0,3);
    use(P.blur,b1,{scene:b2},{dir:[4,0],first:0});gl.drawArrays(gl.TRIANGLES,0,3);use(P.blur,b3,{scene:b1},{dir:[0,4],first:0});gl.drawArrays(gl.TRIANGLES,0,3);
    use(P.fin,null,{scene:B,hair:Hr,bloom:b2,bloom2:b3});gl.drawArrays(gl.TRIANGLES,0,3);gl.finish();return cv.toDataURL('image/png')};
}
