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
