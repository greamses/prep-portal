// A great white, 5 units long, nose at +x. s runs 0 (nose) to 1 (tail tip); sizes are fractions of body length.
// P[0]=place, yaw  P[1]=swim phase, swim size, jaw 0..1, roll  P[2]=pitch, cage on, fog scale
const SHAPES=`
const float L=5.;
const float TOP[11]=float[](.000,.012,.034,.057,.080,.099,.107,.093,.058,.023,.012);
const float BOT[11]=float[](.000,.012,.030,.050,.075,.096,.105,.088,.052,.021,.012);
const float WID[11]=float[](.000,.014,.037,.058,.076,.089,.093,.078,.045,.020,.005);
float prof(float a,float b,float c,float d,float f){return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));}
vec3 girth(float s){float u=sqrt(clamp(s,0.,1.))*10.;int i=int(min(u,9.));float f=u-float(i);int a=max(i-1,0),c=i+1,d=min(i+2,10);
 return vec3(prof(TOP[a],TOP[i],TOP[c],TOP[d],f),prof(BOT[a],BOT[i],BOT[c],BOT[d],f),prof(WID[a],WID[i],WID[c],WID[d],f))*L+.004;}
vec3 local(vec3 p){vec3 q=p-P[0].xyz;float c=cos(P[0].w),s=sin(P[0].w);q.xz=mat2(c,s,-s,c)*q.xz;c=cos(P[2].x);s=sin(P[2].x);q.xy=mat2(c,-s,s,c)*q.xy;c=cos(P[1].w);s=sin(P[1].w);q.yz=mat2(c,-s,s,c)*q.yz;
 float k=clamp(.5-q.x/L,0.,1.1);q.z-=P[1].y*(.12+1.1*k*k)*sin(P[1].x-k*4.6)-P[1].y*.12*sin(P[1].x);return q;}
// q.x back along the root, q.y out along the fin, q.z through it. S length, C root width, w sweep, e tip width, h half thickness
float fin(vec3 q,float S,float C,float w,float e,float h){float t=clamp(q.y/S,0.,1.);float le=w*S*(t*.72+.28*t*t),ch=mix(C,e,pow(t,.62));ch*=sqrt(max(1.-pow(t,9.),.02));
 float f=clamp((q.x-le)/ch,0.,1.);float th=h*(1.-.78*t)*(2.6*sqrt(f)*(1.-f)+.05);
 float o=max(max(le-q.x,q.x-le-ch)*.78,max(q.y-S,-q.y-.05));float a=abs(q.z)-th;return o>0.?length(vec2(o,max(a,0.))):max(o,a);}
float mouthY(float s){return -L*(.0215+.21*max(s-.035,0.)+1.4*max(s-.09,0.)*max(s-.09,0.)*8.);}
float shark(vec3 q,out float part){part=2.;float s=.5-q.x/L;vec3 g=girth(s);float ry=q.y>0.?g.x:g.y;
 vec2 e=vec2(q.y/ry,q.z/g.z);float k=length(e);float m=min(ry,g.z);float d=(k-1.)*mix(m,length(q.yz)/max(k,.001),.6);
 float ex=max(max(-s,s-.93)*L,0.);d=ex>0.?length(vec2(ex,max(d,0.))):d;
 d*=mix(.62,.9,smoothstep(.0,.12,s));
 float az=abs(q.z);
 if(s<.32&&d<.2){ // the head
  for(int i=0;i<5;i++){float gs=.198+.0165*float(i)+.10*(q.y/L)*(.6-float(i)*.1);float w=smoothstep(-.066,-.044,q.y/L)*(1.-smoothstep(.002,.020,q.y/L+float(i)*.003));float x=(s-gs)*L;d+=.022*w*exp(-x*x*2600.)-.013*w*exp(-(x+.035)*(x+.035)*900.);}
  d+=.0025*exp(-pow(length(vec2((s-.026)*L,(q.y+.012*L)*1.7+(s-.026)*L*.6))/.022,2.))*smoothstep(.03,.08,az); // nostril
  float my=mouthY(s),back=smoothstep(.128,.040,s);float gap=(.010+P[1].z*.26*back)*smoothstep(.130,.118,s);
  float up=my,lo=my-gap;float cut=max(max(q.y-up,lo-q.y),max((s-.129)*L,(.024-s)*L));
  float crease=exp(-pow((q.y-lo+.035)/.018,2.))*smoothstep(.14,.11,s)*smoothstep(.03,.05,s);d+=.006*crease;
  if(cut<.15){float inner=d+.12+.22*P[1].z;float body=max(d,-max(cut,-inner-.0));
   vec2 jw=vec2((.132-s)/.099,q.z/.235);float rr=length(jw),an=atan(jw.y,jw.x)*5.2;float tri=abs(fract(an)-.5)*2.,tr2=abs(fract(an*1.15+.5)-.5)*2.;float jag=.78+.4*h1(vec2(floor(an),3.));
   float hU=min(.72*gap,.056)*jag+.010,hL=min(.50*gap,.050)*jag+.014;float sh=(rr-.84)*.24+.42*max(up-q.y,0.)*smoothstep(.05,.14,gap);float yu=clamp((up-q.y)/hU,0.,1.),yl=clamp((q.y-lo)/hL,0.,1.);
   float tu=max(abs(sh+.010*yu)-.010*(1.-yu)*(1.-.75*tri)-.0015,max(q.y-up-.03,(tri-(1.-yu)*(.97-.16*yu))*.024));tu=max(tu,(up-q.y)-hU);
   // distance to the rim of the lower jaw, measured on the flat plane where the jaw opens
   vec3 g2=girth(s+.004);float gp2=(.010+P[1].z*.26*smoothstep(.128,.040,s+.004)),lo2=mouthY(s+.004)-gp2;float k1=length(vec2(lo/g.y,q.z/g.z)),k2=length(vec2(lo2/g2.y,q.z/g2.z));
   float gr=length(vec2((k2-k1)/(.004*L),q.z/(g.z*g.z*max(k1,.2))));float rim=(k1-1.)/max(gr,1.2);
   float tl=max(mix(abs(sh+.045),abs(rim+.022),smoothstep(.05,.12,gap))-.008*(1.-yl)*(1.-.7*tr2)-.0015,max(lo-.04-q.y,(tr2-(1.-yl)*(.72-.2*yl))*.022));tl=max(tl,(q.y-lo)-hL);
   float te=max(min(max(tu,d+.010-.05*smoothstep(.05,.14,gap)),max(tl,mix(d+.010,rim+.004,smoothstep(.05,.12,gap))))*.42,(s-.112)*L);
   if(d<-.03&&body>-.012&&cut<.01)part=5.;d=body*.8;if(te<d){d=te;part=6.;}}
  vec3 ey=vec3(.5*L-.073*L,.0135*L,0.);ey.z=girth(.073).z*.925;float E=length((vec3(q.xy,az)-ey)*vec3(1,1,1.2))-.031;d=max(d,-(E-.006));if(E<d){d=E;part=4.;}
 }
 // fins
 float f=1e3;
 f=min(f,fin(vec3((s-.365)*L,q.y-.085*L,q.z),.118*L,.125*L,.72,.020*L,.050));           // back fin
 {vec3 r=vec3((s-.285)*L,-q.y-.045*L,az-.062*L);float c=.60,n=.80;vec2 w=vec2(n*r.z+c*r.y,n*r.y-c*r.z);w.y+=.10*w.x*w.x*.5;f=min(f,fin(vec3(r.x,w.x,w.y),.215*L,.105*L,.62,.018*L,.050)*.85);} // side fins
 {vec3 r=vec3((s-.565)*L,-q.y-.060*L,az-.030*L);vec2 w=vec2(.6*r.z+.8*r.y,.6*r.y-.8*r.z);f=min(f,fin(vec3(r.x,w.x,w.y),.052*L,.060*L,.65,.010*L,.028));}
 f=min(f,fin(vec3((s-.735)*L,q.y-.030*L,q.z),.024*L,.026*L,.8,.006*L,.014));
 f=min(f,fin(vec3((s-.752)*L,-q.y-.028*L,q.z),.024*L,.026*L,.8,.006*L,.014));
 f=min(f,fin(vec3((s-.850)*L,q.y-.004*L,q.z),.180*L,.075*L,.70,.014*L,.036));
 f=min(f,fin(vec3((s-.850)*L,-q.y-.004*L,q.z),.150*L,.072*L,.62,.014*L,.036));
 {vec3 r=vec3(q.x-(.5-.84)*L,q.y,q.z);float kl=(length(r/vec3(.42,.022,.155))-1.)*.022;f=min(f,kl);} // keel by the tail
 float dd=smin(d,f*.7,.075);if(f*.7<d&&part>2.5&&f<.02)part=2.;if(part>2.5)dd=min(d,f*.7);return dd;}
float cage(vec3 p){vec3 q=p-vec3(0,0,3.05);float a=1e3;float x=q.x-.62*round((q.x-.31)/.62)-.31;a=length(vec2(x,q.z))-.034;float y=q.y-1.5*round((q.y-.75)/1.5)-.75;a=min(a,length(vec2(y,q.z-.045))-.042);return a+.004*(vn(p*30.)-.5);}
// P[2]=pitch, cage kind (1 bars in front of us, 2 whole cage with boat and diver), -, shark on. P[3]=cage shift + tilt
// P[4]=blood centre, age. P[5]=fish on, distance swum, how many 0..1. P[6]=the thing below: eye centre, how open. P[7].x = its size (0 = not there)
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float sideDoor(vec3 p,float ang,float w){vec3 a=abs(p);w=max(w,-bx(p-vec3(.7,0,0),vec3(.12,1.02,.40)));vec3 q=p-vec3(.7,0,-.42);float c=cos(ang),n=sin(ang);q.xz=mat2(c,n,-n,c)*q.xz;
  float zz=q.z-.42,dz=zz-.28*clamp(round(zz/.28),-1.,1.);float d=max(min(length(vec2(q.x,dz)),length(vec2(q.x,abs(zz)-.40))),a.y-.98)-.013;d=min(d,max(length(vec2(q.x,min(abs(a.y-.98),abs(a.y-.36)))),abs(zz)-.41)-.018);w=min(w,d);return min(w,max(length(vec2(p.x-.7,abs(p.z)-.42)),a.y-1.08)-.02);}
float wholeCage(vec3 p){float b=bx(p,vec3(P[18].z+P[20].x>0.?1.6:.72,1.1,P[18].z+P[20].x>0.?1.3:.72));if(b>.4)return b;vec3 a=abs(p);vec2 e=a.xz-.7;float x=p.x-.28*clamp(round(p.x/.28),-2.,2.),z=p.z-.28*clamp(round(p.z/.28),-2.,2.);
 float v=min(length(vec2(x,e.y)),length(vec2(z,e.x)));v=max(min(v,length(e)),a.y-1.08)-.013;
 float y=min(abs(a.y-1.07),abs(a.y-.36));float h=min(max(length(vec2(y,e.x)),a.z-.7),max(length(vec2(y,e.y)),a.x-.7))-.022;
 float f=max(length(vec2(a.y-1.07,x)),a.z-.7)-.012;float w=min(min(v,h),f);
 if(P[18].z>0.)w=sideDoor(p,P[18].z,w);if(P[20].x>0.)w=sideDoor(p*vec3(-1,1,1),P[20].x,w);
 return w;}
float diver(vec3 p){p.y+=.05+.03*sin(time*1.2);float d=rod(p,vec3(0,.38,0),vec3(0,-.08,.02),.155,.13);d=smin(d,ball(p-vec3(0,.67,.03),.125),.06);vec3 a=vec3(abs(p.x),p.yz);
 d=smin(d,rod(a,vec3(.08,-.1,.02),vec3(.11,-.5,.10),.085,.065),.04);d=smin(d,rod(a,vec3(.11,-.5,.10),vec3(.12,-.88,-.03),.062,.045),.03);d=min(d,rod(a,vec3(.12,-.90,0),vec3(.15,-.98,.24),.05,.035));
 d=smin(d,rod(a,vec3(.17,.36,0),vec3(.29,.10,.12),.05,.045),.04);d=smin(d,rod(a,vec3(.29,.10,.12),vec3(.22,.20,.40),.043,.035),.03);return min(d,rod(p,vec3(0,.38,-.20),vec3(0,-.08,-.20),.085,.085));}
float boat(vec3 p){vec3 q=p-vec3(.3,3.75+.05*sin(time*.9),0);q.xy=mat2(1.,.03*sin(time*.7),-.03*sin(time*.7),1.)*q.xy;float w=.95*sqrt(max(1.-pow(clamp((q.x+.5)/2.9,-1.,1.),4.),.02));float d=max(length(vec2(q.y*1.3,q.z/w))-1.,0.);
 float hull=max(egg(q-vec3(0,.35,0),vec3(3.,.85,1.0)),q.y-.4);hull=min(hull,bx(q-vec3(-.6,-.48,0),vec3(1.5,.10,.03)));return min(hull,rod(q,vec3(-2.35,-.55,0),vec3(-2.35,.2,0),.07,.09));}
float fish1(vec3 q,float r){float w=.03*sin(time*22.+r*40.+q.y*14.);q.x-=w*smoothstep(.05,-.2,q.y);float d=egg(q,vec3(.026,.155,.052));vec3 t=q-vec3(0,-.19,0);float tl=max(abs(t.x)-.005,max(abs(abs(t.z)+t.y*.9-.0)-.022,abs(t.y)-.06));return min(d,tl*.7);}
float fish(vec3 p){vec3 q=p;q.y-=P[5].y;float S=.62;vec3 i=floor(q/S);vec3 f=q-(i+.5)*S;float r=h3(i+.5);vec3 e=S*.5-abs(f);float edge=min(e.x,min(e.y,e.z))+.05;if(r>P[5].z)return edge;
 vec3 o=(vec3(h3(i+3.1),h3(i+7.7),h3(i+11.3))-.5)*.20;f-=o;float a=(h3(i+17.)-.5)*.7,b=h3(i+23.)*6.28;f.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*f.xy;f.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*f.xz;return min(fish1(f,r)*.8,edge);}
// the thing below. Its skin is a huge bumpy hill; the eye sits in it, looking up (y is towards us)
vec2 below(vec3 p){float R=P[7].x;vec3 q=(p-P[6].xyz)/R;float b=length(q-vec3(1.5,-4.,0))-9.5;if(b>1.)return vec2(b*R,8.);
 float hill=egg(q-vec3(1.6,-3.9,0),vec3(8.5,3.85,5.2));float n=fbm(q*1.1+2.);float rr=length(q.xz*vec2(.8,1.));float fold=.05*sin(rr*11.+n*5.)*smoothstep(3.2,1.1,rr)*smoothstep(.7,1.2,rr);
 float d=hill+.30*n+.07*fbm(q*5.)+fold;d=smin(d,length((q-vec3(0,-.25,0))*vec3(.72,1.,.9))-1.07,.5);
 float open=P[6].w,al=max(1.-pow(abs(q.x)/1.0,2.2),0.);float slit=abs(q.z)-open*.62*al+.03*(1.-smoothstep(0.,.05,open));float lid=max(d,-max(slit,-q.y-.2)*.8);
 float e=ball(q-vec3(0,-.26,0),.95);vec2 r=vec2(lid*.55*R,8.);if(e*R*.9<r.x)r=vec2(e*R*.9,9.);return r;}
// An orca, 7 units long (a female). P[8]=place, yaw  P[9]=swim phase, swim size, roll, neck turn  P[10]=pitch, on, second one on, eyelid 0..1  P[11]=second one's place, yaw
const float O=7.;
const float OT[11]=float[](.000,.021,.042,.063,.083,.099,.108,.098,.068,.034,.016);
const float OB[11]=float[](.000,.019,.034,.048,.068,.089,.101,.091,.061,.031,.016);
const float OW[11]=float[](.000,.024,.045,.064,.083,.099,.105,.089,.052,.018,.008);
vec3 ogirth(float s){float u=sqrt(clamp(s,0.,1.))*10.;int i=int(min(u,9.));float f=u-float(i);int a=max(i-1,0),c=i+1,d=min(i+2,10);return vec3(prof(OT[a],OT[i],OT[c],OT[d],f),prof(OB[a],OB[i],OB[c],OB[d],f),prof(OW[a],OW[i],OW[c],OW[d],f))*O+.004;}
vec4 oplace(int i){if(i==6)return P[13];if(i==7)return P[21];if(i==0)return P[8];vec4 a=P[11];if(i>1){a.xyz+=i==2?vec3(-4.7,.5,-1.2):i==3?vec3(-1.9,1.5,-4.):i==4?vec3(.7,-3.3,-2.2):vec3(-4.3,-3.3,-3.4);a.w+=.10*sin(float(i)*3.1);}return a;}
int oi(float id){return int(fract(id)*16.667+.5);}
vec3 olocal(vec3 p,int I){bool two=I>0;vec4 A=oplace(I);vec3 q=p-A.xyz;float c=cos(A.w),s=sin(A.w);q.xz=mat2(c,s,-s,c)*q.xz;vec4 K=I==7?P[22]:P[14];if(I>5)q*=vec3(1.,.90,.90)/K.z;float pt=I>5?K.x:two?P[12].z:P[10].x;c=cos(pt);s=sin(pt);q.xy=mat2(c,-s,s,c)*q.xy;float ro=I>5?K.y:two?0.:P[9].z;c=cos(ro);s=sin(ro);q.yz=mat2(c,-s,s,c)*q.yz;
 float k=clamp(.5-q.x/O,0.,1.1),ph=I>5?(I==7?P[22].w:P[14].w):P[9].x+1.7*float(I);float am=I>5?.62:P[9].y;q.y-=am*(.10+1.2*k*k)*sin(ph-k*3.6)-am*.10*sin(ph);float n=max(.22-k,0.);q.z-=P[9].w*n*n*9.;return q;}
float omouth(float s){return O*(-.0105-.085*s+.95*max(s-.085,0.)*max(s-.085,0.)*9.);}
const vec2 OE=vec2(.106,-.0045); // eye: place along the body, height
float orca(vec3 q,out float part){part=12.;float s=.5-q.x/O;vec3 g=ogirth(s);float dy=.007*O*smoothstep(.09,.0,s);q.y+=dy;float ry=mix(g.y,g.x,smoothstep(-.16,.16,q.y)),az=abs(q.z);vec2 e=vec2(q.y/ry,q.z/g.z);float k=length(e),m=min(ry,g.z);
 float d=(k-1.)*mix(m,length(q.yz)/max(k,.001),.6);float ex=max(max(-s,s-.95)*O,0.);d=ex>0.?length(vec2(ex,max(d,0.))):d;d*=mix(.62,.9,smoothstep(0.,.10,s));
 if(s<.25&&d<.2){float my=omouth(s);d+=.020*exp(-pow((q.y-my)/.014,2.))*smoothstep(.104,.090,s)*smoothstep(-.002,.008,s);d-=.012*exp(-pow((q.y-my+.055)/.05,2.))*smoothstep(.13,.09,s);
  float ez=ogirth(OE.x).z*.985;vec3 ey=vec3((.5-OE.x)*O,OE.y*O,ez);vec3 v=vec3(q.xy,az)-ey;float el=length(v.xy*vec2(.72,1.));
  d-=.030*exp(-el*el/.012);d+=.007*sin(el*95.-1.)*exp(-el*el/.010)*smoothstep(.040,.060,el);
  float ball2=length(v+vec3(0,0,.020))-.058;float al=max(1.-pow(abs(v.x)/.066,2.),0.);float slit=abs(v.y+.004)-.036*al*(1.-P[10].w);d=max(d,-max(slit,length(v)-.12));if(ball2<d){d=ball2;part=13.;}}
 float f=1e3;
 f=min(f,fin(vec3((s-.395)*O,q.y-.090*O,q.z),.098*O,.115*O,.95,.016*O,.075));
 {vec3 r=vec3((s-.225)*O,-q.y-.040*O,az-.070*O);vec2 w=vec2(.72*r.z+.69*r.y,.72*r.y-.69*r.z);f=min(f,fin(vec3(r.x,w.x,w.y),.150*O,.054*O,.40,.050*O*sqrt(max(1.-pow(clamp(w.x/(.150*O),0.,1.),5.),.03)),.060)*.9);}
 f=min(f,fin(vec3((s-.905)*O,az-.004*O,q.y),.128*O,.085*O,.66,.012*O,.045));
 float dd=smin(d,f*.7,.09);if(part>12.5)dd=min(d,f*.7);return dd;}
vec3 orot(vec3 v,vec4 A,float pt,float ro){float c=cos(ro),s=sin(ro);v.yz=mat2(c,s,-s,c)*v.yz;c=cos(pt);s=sin(pt);v.xy=mat2(c,s,-s,c)*v.xy;c=cos(A.w);s=sin(A.w);v.xz=mat2(c,-s,s,c)*v.xz;return v;}
vec3 tailp(){float ph=P[14].w,k=.90;float y=.62*(.10+1.2*k*k)*sin(ph-k*3.6)-.62*.10*sin(ph);return P[13].xyz+P[14].z*orot(vec3(-2.75,y,0.)*vec3(1.,1.111,1.111),P[13],P[14].x,P[14].y);} // where the calf's tail is now
vec2 orcas(vec3 p){vec2 r=vec2(1e3,12.);int N=P[10].y<.5?0:P[10].z<.5?1:P[10].z<1.5?2:6;for(int i=0;i<N;i++){float b=length(p-oplace(i).xyz)-4.1;if(b>.4){if(b<r.x)r=vec2(b,12.);}else{float k;float d=orca(olocal(p,i),k)*.8;if(d<r.x)r=vec2(d,k+.06*float(i));}}
 if(P[22].z>0.){float b=length(p-P[21].xyz)-4.1*P[22].z;if(b>.25){if(b<r.x)r=vec2(b,12.);}else{float k;float d=orca(olocal(p,7),k)*.8*P[22].z;if(d<r.x)r=vec2(d,k+.42);}}
 if(P[14].z>0.){float b=length(p-P[13].xyz)-4.1*P[14].z;if(b>.25){if(b<r.x)r=vec2(b,12.);}else{float k;vec3 q=olocal(p,6);float d0=orca(q,k),d=d0*.8*P[14].z;if(d<r.x)r=vec2(d,k+.36);}
  if(P[17].w>.5){float z=P[14].z,b2=length(p-P[13].xyz)-4.1*z;if(b2<.3){float k;vec3 q=olocal(p,6);float d0=orca(q,k),l=1e3;for(int i=0;i<9;i++){float f=float(i);float pl=q.x+2.66-.075*f+(.55*sin(f*2.7))*q.y+.38*sin(f*4.1+1.)*q.z+.012*sin(q.y*30.+f);float cu=smoothstep(f,f+1.,P[19].x*9.);if(cu<.99)l=min(l,length(vec2(d0-.004-.10*cu,pl*.85+.05*cu*sin(q.y*9.)))-.0052*(1.-.5*cu));}
    l=max(l,-(q.x+3.3));if(l*.6*z<r.x)r=vec2(l*.6*z,15.);}
   // the loose end, hanging from the tail into the deep
   vec3 t=tailp();vec3 v=p-t;float y=clamp(-v.y,0.,24.);vec2 sw=vec2(.16*sin(y*.7+time*.8)+.05*sin(y*2.1),.12*sin(y*.55+2.+time*.6))*smoothstep(0.,1.5,y)*P[18].w;float ln=length(vec3(v.x-sw.x-.02*y,v.y+y,v.z-sw.y))-.0042;if(P[19].y>.5){vec3 e=P[15].xyz+(P[19].z>0.?vec3(.078*P[15].w,-.075,.120):vec3(0))-t;float L=length(e);float h=clamp(dot(v,e)/dot(e,e),0.,1.);vec3 w=v-e*h;float sg=(1.-P[18].w)*0.+P[18].w*sin(3.1416*h);vec3 eu=e/L,nn=normalize(vec3(0,1,0)-eu*eu.y+vec3(1e-4,0,0)),bb=cross(eu,nn);w+=nn*sg*(.30*L+.05*sin(h*11.))+bb*sg*.06*sin(h*14.+time*3.);ln=(length(w)-.0055)*.55;}
   if(ln*.8<r.x)r=vec2(ln*.8,15.);}}return r;}
// the latch on the cage door. P[2].z = 0 locked, .5 handle lifted, 1 bolt drawn
vec3 doorp(vec3 p){vec3 q=p-vec3(.95,0,0);float c=cos(P[18].x),n=sin(P[18].x);q.xz=mat2(c,n,-n,c)*q.xz;return q+vec3(.95,0,0);}
float latch(vec3 p){float ow=P[12].w>0.?P[12].w:.36;vec3 e=doorp(p);float b=min(length(p),length(e))-.55;float bars=min(length(p.xz-vec2(-.075,0)),length(p.xz-vec2(-ow,0)))-.0195;
 bars=min(bars,max(length(vec2(abs(p.y)-.62,p.z-.02))-.02,p.x+.02));float dr=min(length(vec2(e.x-.075-(P[18].x!=0.?0.:.05*smoothstep(.9,1.,P[2].z)),e.z+(P[18].x!=0.?0.:.10*smoothstep(.9,1.,P[2].z)))),length(e.xz-vec2(ow,0)))-.0195;
 if(P[18].x!=0.){dr=min(dr,min(length(e.xz-vec2(.5,0)),length(e.xz-vec2(.8,0)))-.0195);dr=min(dr,max(length(vec2(abs(e.y)-.62,e.z-.02))-.02,max(-e.x+.02,e.x-.95)));bars=min(bars,min(length(p.xz-vec2(.99,0)),length(p.xz-vec2(-.52,0)))-.03);bars=min(bars,length(vec2(abs(p.y)-1.0,p.z))-.03);}else dr=min(dr,max(length(vec2(abs(p.y)-.62,p.z-.02))-.02,-p.x-.02));
 bars=min(bars,dr);if(b>.1)return min(b,bars);
 float u=P[2].z,sl=.17*smoothstep(.55,1.,u),an=mix(-.95,.75,smoothstep(0.,.5,u));vec3 q=p-vec3(0,0,.045);
 float pl=bx(q-vec3(-.115,0,-.022),vec3(.085,.055,.004))-.003;vec3 qe=e-vec3(0,0,.045);pl=min(pl,bx(qe-vec3(.100,0,-.022),vec3(.040,.055,.004))-.003);
 for(int i=0;i<4;i++){vec2 c=vec2(i<2?-.18:-.05,i%2==0?.038:-.038);pl=min(pl,egg(q-vec3(c,-.014),vec3(.010,.010,.006)));}
 float g=min(max(length(q.yz)-.026,abs(q.x+.165)-.016),min(max(length(q.yz)-.026,abs(q.x+.062)-.016),max(length(qe.yz)-.026,abs(qe.x-.100)-.018)));
 float x0=-.21-sl,x1=.145-sl;float bo=max(length(vec2(q.y+P[20].z*(.35*max(q.x+.03,0.)+2.2*q.x*max(q.x,0.)),q.z))-.0145,max(x0-q.x,q.x-x1));vec3 h0=vec3(-.114-sl,0,0),hd=vec3(0,sin(an),cos(an)*.75);float ha=smin(rod(q,h0,h0+hd*.085,.0095,.0085),ball(q-h0-hd*.092,.0165),.012);
 return min(min(bars,min(pl,g)),min(bo,ha));}
// Two gloved hands holding the upright bars at x = +-P[12].w. Palm towards us, fingers round the far side, thumb across the front.
vec3 glq(vec3 p){if(P[12].x>1.5){vec3 v=p-P[15].xyz;v.x*=P[15].w;if(P[23].x!=0.){float c=cos(P[23].x),n=sin(P[23].x);v.yz=mat2(c,n,-n,c)*v.yz;}return v;}float sd=p.x<0.?-1.:1.;return vec3(abs(p.x)-P[12].w,p.y+(sd<0.?.205:.165),p.z);}
float gl(vec3 p){vec3 q=glq(p);float o=1.-P[12].y;q-=vec3(.05,-.30,.16)*o*o;
 float b=length(q-vec3(.05,-.06,.07))-.42;if(b>.15)return b;float d=1e3;
 for(int i=0;i<4;i++){float f=float(i);float y=.040-.0245*f;float R=.0135-.0006*f*f*.6;float c=.012*sin(f*1.9);float op=o*.045;
  vec3 k0=vec3(.060,y+.003,.030),k1=vec3(.050+op,y,-.022-.004*c),k2=vec3(-.004+op*1.7,y-.002,-.039-op*.6),k3=vec3(-.034+op*2.,y-.004,-.010+op*.2-.004*f*.3);
  float g=smin(rod(q,k0,k1,R*1.10,R*1.02),rod(q,k1,k2,R*1.02,R*.96),.006);g=smin(g,rod(q,k2,k3,R*.96,R*.84),.006);
  g=min(g,length(q-k1)-R*1.13);vec3 w=q-k1;g+=.0011*sin(w.z*520.+w.x*300.)*exp(-dot(w,w)*3500.); // folds at the joint
  d=smin(d,g,.0045);
  float m=rod(q,k0,vec3(.074,-.040+.010*(1.5-f),.098),R*1.25,.0165);d=smin(d,m,.016);d=smin(d,length(q-k0-vec3(.004,0,.003))-R*1.22,.009);}
 vec3 t0=vec3(.058,-.030,.082),t1=vec3(.030+o*.03,.004,.052+o*.02),t2=vec3(-.012+o*.05,.022+o*.02,.038+o*.02),t3=vec3(-.036+o*.07,.030+o*.03,.024+o*.02);
 float t=smin(rod(q,t0,t1,.021,.0165),rod(q,t1,t2,.0165,.0150),.008);t=smin(t,rod(q,t2,t3,.0150,.0125),.006);d=smin(d,t,.010);
 vec3 w0=vec3(.078,-.062,.112),w1=vec3(.125,-.215,.235),w2=vec3(.23,-.55,.52);d=smin(d,rod(q,vec3(.070,-.036,.090),w0,.026,.027),.02);
 float al=clamp(dot(q-w0,w1-w0)/dot(w1-w0,w1-w0),-.2,3.);float arm=min(rod(q,w0,w1,.029,.037),rod(q,w1,w2,.037,.048));arm+=.0005*sin(al*31.+2.5*sin(q.x*40.)+1.5*sin(q.y*33.))*smoothstep(.45,.6,al);
 float cuff=max(rod(q,w0,w1,.0345,.0395),abs(al-.20)-.17);cuff-=.0035*smoothstep(.028,.022,abs(al-.12))+.002*smoothstep(.02,.012,abs(al-.355));d=smin(d,min(arm,cuff),.004);
 return d+.0005*(vn(q*420.)-.5);}
vec2 maya(vec3 p){vec3 q=p-P[16].xyz;float b=length(q)-1.35;if(b>.4)return vec2(b,16.);float c=cos(P[16].w),s=sin(P[16].w);q.xz=mat2(c,-s,s,c)*q.xz;c=cos(P[17].x);s=sin(P[17].x);q.yz=mat2(c,-s,s,c)*q.yz;
 float kk=sin(P[17].z)*.30;vec2 r=vec2(1e3,16.);float d=rod(q*vec3(.82,1.,1.),vec3(0,.36,0),vec3(0,-.06,.01),.150,.120);d=smin(d,rod(vec3(abs(q.x),q.yz),vec3(.05,.44,0),vec3(.165,.41,0),.07,.062),.05);d=smin(d,rod(q,vec3(0,.46,.01),vec3(0,.60,.03),.062,.06),.04);d=smin(d,egg(q-vec3(0,.69,.045),vec3(.098,.128,.115)),.03);
 for(int i=0;i<2;i++){float e=i==0?1.:-1.;float a=kk*e;vec3 h=vec3(.085*e,-.10,.0),n=h+vec3(.02*e,-.42*cos(a),.42*sin(a)),f=n+vec3(.0,-.42*cos(a*.4-.28),.42*sin(a*.4-.28));d=smin(d,rod(q,h,n,.092,.062),.05);d=smin(d,rod(q,n,f,.060,.042),.03);
  vec3 w=q-f;float g=a*.2-.45;w.yz=mat2(cos(g),sin(g),-sin(g),cos(g))*w.yz;float fn=max(abs(w.z)-.012-.012*smoothstep(-.2,.1,w.y),max(abs(w.x)-.055-.07*smoothstep(0.,-.45,w.y),abs(w.y+.20)-.27));if(fn*.8<r.x)r=vec2(fn*.8,16.2);
  vec3 sh=vec3(.175*e,.39,.02),el=sh+vec3(.07*e,-.02+.16*float(i),.25),ha=el+vec3(-.10*e,.13+.03*float(i),.22);d=smin(d,rod(q,sh,el,.056,.046),.04);d=smin(d,rod(q,el,ha,.044,.036),.02);float hd=egg(q-ha-vec3(-.01*e,.045,.055),vec3(.034,.062,.062));if(hd<r.x)r=vec2(hd,16.3);}
 d+=.003*sin(q.y*90.+3.*sin(q.x*30.))*smoothstep(.1,-.2,q.y)*.4;if(d*.85<r.x)r=vec2(d*.85,16.);
 float tk=min(rod(q,vec3(0,.36,-.215),vec3(0,-.10,-.20),.083,.083),rod(q,vec3(0,.36,-.215),vec3(0,.50,-.205),.03,.028));if(tk<r.x)r=vec2(tk,16.1);
 float mk=egg(q-vec3(0,.71,.130),vec3(.078,.052,.050));if(mk<r.x)r=vec2(mk,16.4);float rg=ball(q-vec3(0,.622,.165),.038);rg=min(rg,rod(vec3(abs(q.x),q.yz),vec3(.03,.62,.16),vec3(.13,.56,.02),.013,.013));if(rg<r.x)r=vec2(rg,16.2);return r;}
float bubbles(vec3 p){float d=1e3;for(int i=0;i<9;i++){float f=float(i),a=fract(time*.42+f*.37);vec3 c=P[16].xyz+vec3(.07*sin(f*5.+a*7.)+.10*a*sin(f*9.),.75+a*2.8,.07*cos(f*3.+a*6.)+.1*a*cos(f*7.));vec3 q=p-c;q.y*=1.35;d=min(d,length(q)-(.016+.030*fract(f*.618))*(.6+.8*a)*smoothstep(0.,.06,a));}return d*.7;}
vec2 map(vec3 p){vec2 r=vec2(1e3,0.);
 if(P[2].w>.5){float b=length((p-P[0].xyz))-3.1;if(b>.4)r=vec2(b,2.);else{float k;float d=shark(local(p),k);r=vec2(d*.8,k);}}
 if(P[2].y>.5){vec3 q=p-P[3].xyz;float c=cos(P[3].w),s=sin(P[3].w);q.xy=mat2(c,s,-s,c)*q.xy;
  if(P[2].y<1.5){float g=cage(q)*.9;if(g<r.x)r=vec2(g,7.);}
  else if(P[2].y>3.5){float g=latch(q)*.9;if(g<r.x)r=vec2(g,7.);}
  else{vec3 cq=q;float top=2.5+P[2].z,cy=clamp((q.y-1.1)/top,0.,1.);cq.x-=P[7].w*sin(3.1416*cy)*(1.+.3*sin(cy*9.));float cs=P[20].y>0.?P[20].y:1.;float g=min(wholeCage(q/cs)*cs,rod(cq,vec3(0,1.1*cs,0),vec3(.3,1.1*cs+top,0),.018,.018)*.75)*.9;if(g<r.x)r=vec2(g,7.);if(P[2].y<2.5){g=boat(p-vec3(0,P[2].z,0))*.8;if(g<r.x)r=vec2(g,10.);}if(abs(P[2].y-2.2)>.05){g=bx(q,vec3(.4,1.1,.5));g=g>.3?g:diver(q);if(g<r.x)r=vec2(g,10.);}}}
 if(P[12].x>1.5&&P[19].z+P[19].w>0.){vec3 q=glq(p);float b=length(q-vec3(.04,0,.05))-.42;if(b<.1){
   if(P[19].w>.5){float h=rod(q,vec3(0,-.075,0),vec3(0,.058,0),.0165,.0165);h=min(h,bx(q-vec3(0,.062,0),vec3(.028,.005,.010))-.003);if(h<r.x)r=vec2(h,16.2);
    vec3 k=(q-vec3(0,.135,0)).zyx;float tp=smoothstep(.02,.078,k.y);float bl=max(abs(k.x)-.0035*(1.-smoothstep(.0,.020,k.z)*.85),max(abs(k.z+.004*tp)-.0185*(1.-tp*.85),abs(k.y)-.078));bl=max(bl,-max(max(abs(k.x)-.02,abs(fract(k.y*70.)-.5)/70.-.0035),-(k.z-.0145)));bl*=.8;if(bl<r.x)r=vec2(bl,7.5);}
   if(P[19].z>0.){vec3 w0=vec3(.078,-.062,.112),ax=normalize(vec3(.047,-.153,.123)),v=q-w0;float al=dot(v,ax);vec3 rd=v-ax*al;float rr=length(rd),an=atan(rd.x,rd.y*.62+rd.z*.78);float l=1e3;for(int i=0;i<3;i++){float f=float(i);if(f>P[19].z-.01)break;l=min(l,length(vec2(rr-.0415+.0008*f,al-.035-.017*f-.012*sin(an+f*2.1)))-.0040);}l*=.8;if(l<r.x)r=vec2(l,15.);}
  }}
 if(P[17].y>.5){vec2 g=maya(p);if(g.x<r.x)r=g;if(P[18].y>.5){float w=bubbles(p);if(w<r.x)r=vec2(w,17.);}}
 if(P[12].x>.5){float g=gl(p)*.72;if(g<r.x)r=vec2(g,14.);}
 if(P[5].x>.5){float g=max(fish(p),(p.z-2.75)*.9);if(g<r.x)r=vec2(g,11.);}
 if(P[10].y>.5||P[14].z>0.||P[22].z>0.){vec2 g=orcas(p);if(g.x<r.x)r=g;}
 if(P[7].x>0.){vec2 g=below(p);if(g.x<r.x)r=g;}
 return r;}
`;
const LOOKS=`
void look(float id,vec3 p,out vec3 col,out float shine,out float sharp){
 col=vec3(.3);shine=.3;sharp=20.;
 if(id<2.5){vec3 q=local(p);float s=.5-q.x/L;float n=fbm(q*vec3(2.2,5.,5.)+7.),fine=vn(q*vec3(60.,95.,95.));float mott=fbm(q*4.5);
  float line=mix(-.022,-.012,smoothstep(.0,.10,s))-.026*smoothstep(.10,.22,s)+.018*smoothstep(.45,.70,s)+.010*sin(s*34.)*smoothstep(.15,.3,s);
  float edge=q.y/L-line+n*.034+.008*(vn(q*22.)-.5);float up=smoothstep(-.0035,.0045,edge);
  vec3 grey=mix(vec3(.085,.098,.108),vec3(.185,.195,.195),clamp(.5+mott*1.5,0.,1.));grey=mix(grey,grey*.62,smoothstep(.02,.10,q.y/L));
  vec3 belly=mix(vec3(.60,.62,.60),vec3(.78,.79,.76),clamp(.5+n*1.6,0.,1.));col=mix(belly,grey,up);col*=.90+.2*fine;
  float az=abs(q.z);if(s>.27&&s<.52&&az>.115*L)col=mix(col,vec3(.07,.075,.08),smoothstep(.155,.185,az/L)*step(q.y,-.1)*.8);
  for(int i=0;i<5;i++){float gs=.198+.0165*float(i)+.10*(q.y/L)*(.6-float(i)*.1);float w=smoothstep(-.066,-.044,q.y/L)*(1.-smoothstep(.002,.020,q.y/L+float(i)*.003));float x=(s-gs)*L;col*=1.-.80*w*exp(-x*x*3800.);}
  vec2 c=q.xy*34.+vn(q*9.)*2.;vec2 ic=floor(c);float dt=length(fract(c)-.5-.35*(vec2(h1(ic),h1(ic+7.))-.5));col*=1.-.55*(1.-smoothstep(.10,.20,dt))*step(.45,h1(ic+3.))*smoothstep(.085,.03,s); // sensing pores
  for(int i=0;i<6;i++){float f=float(i);vec2 a=vec2(1.95-f*.47+.2*sin(f*5.),.10+.17*sin(f*3.7)),v=normalize(vec2(1.,.55*sin(f*9.1)));vec2 r=q.xy-a;float al=dot(r,v),ac=abs(dot(r,vec2(-v.y,v.x))+.05*al*al+.012*sin(al*15.));col=mix(col,vec3(.42,.42,.40),.55*smoothstep(.011,.002,ac)*smoothstep(.24+.05*sin(f*4.),.10,abs(al))*(.4+.6*vn(q*30.)));}
  {vec3 r=vec3((s-.285)*L,-q.y-.045*L,az-.062*L);float t=.6*r.y+.8*r.z,v=.8*r.y-.6*r.z+.05*t*t;float on=smoothstep(.10,.20,t)*smoothstep(.26,.28,s)*step(s,.56);vec3 top=mix(vec3(.09,.10,.11),vec3(.17,.18,.18),clamp(.5+mott*1.5,0.,1.));col=mix(col,v<0.?top:mix(col*.8,vec3(.06),smoothstep(.75,.95,t)),on);}
  col*=1.-.8*exp(-pow(length(vec2((s-.026)*L,(q.y+.012*L)*1.7+(s-.026)*L*.6))/.020,2.))*smoothstep(.03,.08,az);
  shine=.28;sharp=16.;}
 else if(id<4.5){col=vec3(.004);shine=4.;sharp=260.;}
 else if(id<5.5){col=mix(vec3(.05,.010,.010),vec3(.10,.028,.026),vn(p*22.));shine=.12;sharp=40.;}
 else if(id<6.5){col=vec3(2.6,2.4,2.1);shine=.4;sharp=60.;}
 else if(id>16.8){col=vec3(.10,.16,.17);shine=3.;sharp=120.;}
 else if(id>15.8){float f=fract(id);col=vec3(.040,.044,.050)*(.8+.4*vn(p*90.));shine=.3;sharp=16.;if(f>.35){col=vec3(.02,.05,.06);shine=2.5;sharp=200.;}else if(f>.25)col=vec3(.27,.075,.012);else if(f>.15){col=vec3(.030,.030,.032);shine=.6;}else if(f>.05){col=vec3(.17,.105,.012);shine=.7;sharp=50.;}
  else{vec3 q=p-P[16].xyz;float c=cos(P[16].w),s=sin(P[16].w);q.xz=mat2(c,-s,s,c)*q.xz;c=cos(P[17].x);s=sin(P[17].x);q.yz=mat2(c,-s,s,c)*q.yz;col=mix(col,vec3(.27,.075,.012),smoothstep(.10,.115,abs(q.x))*step(q.y,.42)*step(-.55,q.y)*.9);}}
 else if(id>14.8){col=vec3(.22,.28,.24);shine=1.4;sharp=30.;}
 else if(id>13.7){vec3 q=glq(p);float o=1.-P[12].y;q-=vec3(.05,-.30,.16)*o*o;
  vec3 w0=vec3(.078,-.062,.112),w1=vec3(.125,-.215,.235);float al=dot(q-w0,w1-w0)/dot(w1-w0,w1-w0);float wv=.82+.36*vn(q*vec3(700.,700.,700.));col=vec3(.030,.033,.037)*wv;
  float back=smoothstep(.066,.074,q.x+.14*(q.z-.06))*step(.022,q.z)*step(al,.02);col=mix(col,vec3(.27,.075,.012)*wv,back*.95); // orange panel on the back of the hand
  float kn=0.;for(int i=0;i<4;i++){vec3 k=vec3(.064,.043-.0245*float(i),.030);kn=max(kn,smoothstep(.0145,.012,length(q-k-vec3(.012,0,0))));}col=mix(col,vec3(.012),kn*.85);
  float strap=smoothstep(.030,.024,abs(al-.12));col=mix(col,vec3(.27,.075,.012)*.9,strap);col=mix(col,vec3(.055,.060,.066)*wv,smoothstep(.36,.38,al));float st=smoothstep(.012,.008,abs(al-.62));col=mix(col,vec3(.27,.075,.012)*.8,st);
  shine=.22;sharp=14.;}
 else if(id>12.5){vec3 q=olocal(p,oi(id));vec2 v=vec2(q.x-(.5-OE.x)*O,q.y+.007*O*smoothstep(.09,.0,.5-q.x/O)-OE.y*O);float a=atan(v.y,v.x),rr=length(v);
  col=mix(vec3(.16,.060,.022),vec3(.055,.020,.010),smoothstep(.018,.034,rr))*(.5+1.*vn(vec3(a*9.,rr*60.,2.)));col*=smoothstep(.010,.014,length(v*vec2(.75,1.)));col=mix(col,vec3(.10,.11,.11),smoothstep(.036,.040,rr)*.35);shine=3.;sharp=420.;}
 else if(id>11.5){vec3 q=olocal(p,oi(id));float s=.5-q.x/O;q.y+=.007*O*smoothstep(.09,.0,s);float y=q.y/O,az=abs(q.z)/O;float n=fbm(q*2.2+3.)*.006+.0012*(vn(q*26.)-.5);
  float w=0.;vec2 e=vec2(s-.172,y-.0235);e=vec2(e.x*.985+e.y*.17,e.y*.985-e.x*.17);float ep=length(e/vec2(.050,.0155*(1.+.25*e.x/.05)))-1.;w=max(w,smoothstep(.05,-.05,ep+n*9.)); // eye patch
  float lim=omouth(s)/O-.0015;lim=mix(lim,-.040,smoothstep(.095,.150,s));lim=mix(lim,-.072,smoothstep(.17,.26,s));lim=mix(lim,-.060,smoothstep(.36,.50,s));lim=mix(lim,-.032,smoothstep(.60,.80,s));w=max(w,smoothstep(.0015,-.0015,y-lim+n)*smoothstep(-.002,.004,s)); // chin, chest, belly
  vec2 f=vec2(s-.640,y+.030);f=vec2(f.x*.955+f.y*.296,f.y*.955-f.x*.296);w=max(w,smoothstep(.06,-.06,length(f/vec2(.105,.020*(1.+.35*f.x/.1)))-1.+n*8.)); // lobe on the flank
  float flip=smoothstep(.095,.105,az)*step(s,.45)*step(.2,s);w*=1.-flip;float fl=smoothstep(.02,.03,az)*step(.88,s);w=mix(w,smoothstep(.004,-.002,y+.001),fl);
  col=mix(vec3(.010,.012,.014),oi(id)==6?vec3(.62,.44,.27):oi(id)==7?vec3(.56,.50,.42):vec3(.50,.52,.50),w);if(oi(id)==6)col+=vec3(.012,.011,.010);float sad=smoothstep(.10,-.10,length(vec2((s-.565-.35*(.095-y))/.055,(y-.080)/.030))-1.+n*20.)*(1.-w);col=mix(col,vec3(.17,.18,.18),sad*.85);
  for(int i=0;i<7;i++){float g=float(i);vec2 a=vec2(2.6-g*.72+.3*sin(g*5.),.16+.24*sin(g*3.7)),v=normalize(vec2(1.,.45*sin(g*9.1)));vec2 r=q.xy-a;float al=dot(r,v);for(int j=0;j<2;j++){float ac=abs(dot(r,vec2(-v.y,v.x))+.04*al*al+float(j)*.045);col=mix(col,vec3(.11,.12,.12),.6*smoothstep(.010,.002,ac)*smoothstep(.34,.1,abs(al))*(1.-w)*vn(q*20.));}}
  vec2 ev=vec2((s-OE.x)*O,(y-OE.y)*O);col*=1.-.6*exp(-dot(ev,ev)/.006)*w;shine=.85;sharp=70.;}
 else if(id>10.5){col=mix(vec3(.55,.60,.60),vec3(.20,.26,.28),vn(p*30.));shine=1.;sharp=30.;}
 else if(id>9.5){col=vec3(.030,.034,.038);shine=.3;sharp=20.;}
 else if(id>8.5){vec3 q=(p-P[6].xyz)/P[7].x;float r=length(q.xz),an=atan(q.z,q.x);float slit=length(vec2(q.x*.42,q.z*2.3+.02*sin(q.x*9.)));float fib=vn(vec3(an*16.,r*3.,1.))*.6+vn(vec3(an*42.,r*5.,4.))*.4;
  col=mix(vec3(1.5,.62,.06),vec3(.75,.12,.01),smoothstep(.18,.62,r))*(.35+1.1*fib);col=mix(col,vec3(1.9,1.05,.20)*(.6+.6*fib),smoothstep(.30,.20,slit));col*=smoothstep(.17,.205,slit);col*=1.-.93*smoothstep(.56,.68,r);shine=1.6;sharp=220.;}
 else if(id>7.5){vec3 q=(p-P[6].xyz)/P[7].x;float n=fbm(q*2.5),c=fbm(q*9.);col=mix(vec3(.030,.040,.042),vec3(.105,.120,.110),clamp(.5+n*1.5+c*.8,0.,1.));col=mix(col,vec3(.012),smoothstep(1.35,.8,length(q.xz))*.6);col=mix(col,vec3(.30,.31,.27),smoothstep(.70,.76,vn(q*5.+3.))*smoothstep(1.4,2.2,length(q.xz))*.6);shine=.5;sharp=14.;}
 else{float r=smoothstep(-.10,.22,fbm(p*6.));col=mix(vec3(.060,.066,.070),vec3(.11,.045,.020),r)*(.7+.6*vn(p*9.));shine=mix(.7,.1,r);sharp=45.;}
}
`;
const RENDER=LIB+SHAPES+LOOKS+`out vec4 o;
vec3 water(vec3 d){float y=d.y;vec3 c=mix(vec3(.0006,.004,.009),vec3(.005,.040,.062),smoothstep(-.9,.15,y));c=mix(c,vec3(.045,.27,.32),pow(smoothstep(-.05,1.,y),1.5));float s=max(dot(d,SUN),0.);c+=vec3(.20,.62,.62)*(.30*pow(s,5.)+1.3*pow(s,38.));
 if(y>.02){vec2 u=d.xz/(y+.12);float w=vn(vec3(u*3.2,time*.7))+.5*vn(vec3(u*7.5+3.,time*1.1));c*=1.+.75*(w-.75)*smoothstep(.1,.7,y);}return c;}
float caustic(vec3 p){vec2 u=(p.xz-SUN.xz/SUN.y*p.y)*1.25;u+=.45*vec2(vn(vec3(u*.9,time*.35)),vn(vec3(u*.9+9.,time*.35)));float a=abs(vn(vec3(u*1.7,time*.55))-.5),b=abs(vn(vec3(u*2.6+4.,time*.7+3.))-.5);return .50+1.5*pow(1.-min(1.,2.6*a),5.)+.9*pow(1.-min(1.,2.6*b),5.);}
vec3 nor(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x);}
float shadow(vec3 p){float s=1.,t=.05;for(int i=0;i<34;i++){float d=map(p+SUN*t).x;s=min(s,7.*d/t);t+=clamp(d,.03,.4);if(s<.01||t>5.)break;}s=clamp(s,0.,1.);return s*s*(3.-2.*s);}
void main(){vec2 uv=(gl_FragCoord.xy+jit-.5*res)/res.y*2.*tanf;vec3 d=normalize(fwd+uv.x*right+uv.y*up);float id=0.,T=.1;bool hit=false;
 for(int i=0;i<230;i++){vec2 h=map(cam+d*T);if(h.x<.0005*T+.0002){id=h.y;hit=true;break;}T+=max(h.x,.0005*T);if(T>30.)break;}
 vec3 bg=water(d),c=bg;
 if(!hit)T=30.;else{vec3 p=cam+d*T,n=nor(p,max(.0022,T*.0008)),col;float shine,sharp;look(id,p,col,shine,sharp);
  if(id<2.5||(id>11.5&&id<12.5)){bool ob=id>3.;vec3 q=ob?olocal(p,oi(id))*24.:local(p)*vec3(38.,60.,60.);float e=.6;vec3 g=vec3(vn(q+vec3(e,0,0))-vn(q-vec3(e,0,0)),vn(q+vec3(0,e,0))-vn(q-vec3(0,e,0)),vn(q+vec3(0,0,e))-vn(q-vec3(0,0,e)));n=normalize(n-(ob?.020:.055)*g);}
  float a=0.;for(int i=1;i<=4;i++){float h=.045*float(i*i);a+=max(h-map(p+n*h).x*1.3,0.)/h;}float ao=clamp(1.-a*.25,.06,1.);
  float nl=dot(n,SUN),sh=shadow(p+n*.02);float deep=exp(min(p.y+3.5,0.)*.34);vec3 key=sunC*mix(1.,caustic(p),smoothstep(.15,.8,deep))*sh*deep;
  c=col*key*max(nl*.9+.1,0.)+col*mix(groundC,skyT,smoothstep(-1.,1.,n.y))*ao*mix(.30,1.,deep);
  vec3 h=normalize(SUN-d);c+=key*pow(max(dot(n,h),0.),sharp)*(sharp+8.)*.005*shine*step(0.,nl);
  float F=.02+.98*pow(1.-max(dot(n,-d),0.),5.);c+=water(reflect(d,n))*F*min(shine,1.)*ao*.75*mix(.25,1.,deep);
  c+=vec3(.05,.25,.28)*pow(1.-max(dot(n,-d),0.),3.)*(.35+.65*smoothstep(-.3,.8,n.y))*.55*ao*mix(.25,1.,deep); // edge light
  if(id>8.5&&id<9.5)c+=col*P[7].y; // the eye gives off a little light
 vec3 k=exp(-T*fog*vec3(2.6,1.05,.85));c=c*k+bg*(1.-exp(-T*fog*1.0));}
 if(P[4].w>0.){float A=P[4].w,R=.05+.42*(1.-exp(-A*.38));vec3 oc=cam-P[4].xyz;float b=dot(oc,d),q=b*b-dot(oc,oc)+R*R*1.7;if(q>0.){q=sqrt(q);float t0=max(-b-q,.05),dt=2.*q/36.,al=0.;vec3 acc=vec3(0);t0+=dt*h1(gl_FragCoord.xy+time);
  for(int i=0;i<36;i++){vec3 x=(oc+d*(t0+dt*float(i)))/R;if(t0+dt*float(i)>T)break;vec3 w=x*2.1+vec3(0,-A*.35,3.);w+=1.3*vec3(vn(w*1.1+A*.2),vn(w*1.1+9.),vn(w*1.1+17.));float rg=1.-abs(2.*vn(w*1.2)-1.);float den=pow(rg,9.)*1.5*smoothstep(1.25,.15,length(x))+2.2*smoothstep(.40,.0,length(x))*exp(-A*.8);float g=1.-exp(-den*dt/R*2.6);vec3 cc=mix(vec3(.115,.004,.007),vec3(.035,.001,.002),clamp(den*.6,0.,1.))*(.55+.7*smoothstep(-1.,1.,x.y));acc+=(1.-al)*g*cc;al+=(1.-al)*g;}
  c=c*(1.-al)+acc*1.5;T=mix(T,length(oc),step(.25,al));}}
 o=vec4(min(c,vec3(20)),T);}`;
