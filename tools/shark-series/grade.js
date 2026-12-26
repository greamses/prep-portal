const GRADE=`#version 300 es
precision highp float;uniform sampler2D a;uniform vec2 res;uniform vec3 SUN,right,up,fwd;uniform float expo,time,fade,tanf,shafts,rise;uniform vec4 snr;out vec4 o;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(vec2(i,1.7)),h1(vec2(i+1.,1.7)),f);}
void main(){vec2 u=gl_FragCoord.xy/res;float ringL=0.;
 if(snr.w>0.){vec2 v=(gl_FragCoord.xy-.5*res)/res.y-snr.xy;float R=length(v);for(int i=0;i<5;i++){float a=snr.z-float(i)*.30;if(a<=0.)continue;float x=(R-a*.62)/.016,w=exp(-x*x)*exp(-a*1.5);u-=normalize(v)*w*x*.016*snr.w;ringL+=w*snr.w;}} // sonar: rings that bend the picture
 vec4 q=textureLod(a,u,0.);vec3 c=q.rgb;for(int i=3;i<8;i++)c+=.040*textureLod(a,u,float(i)).rgb;
 vec2 uv=(gl_FragCoord.xy-.5*res)/res.y*2.*tanf;float z=max(dot(SUN,fwd),.25);vec2 sp=vec2(dot(SUN,right),dot(SUN,up))/z;vec2 r=uv-sp;float an=atan(r.x,-r.y)*13.;
 float b=pow(n1(an+time*.25),3.)*.9+pow(n1(an*2.3-time*.4+20.),4.)*.7;c+=vec3(.05,.22,.24)*b*shafts*exp(-length(r)*.75)*smoothstep(0.,6.,q.a);
 for(int k=0;k<4;k++){float f=float(k),S=mix(9.,30.,f/3.);vec2 w=uv*S+vec2(f*7.3+time*.12*(1.+f*.3),f*3.1-time*.16+rise*S*.16);vec2 i=floor(w);vec2 g=fract(w)-.5-.7*(vec2(h1(i+f),h1(i+f+31.))-.5);float R=mix(.030,.075,h1(i+5.+f))*(k==0?1.6:1.);float on=step(.72,h1(i+f*11.+2.));c+=vec3(.22,.42,.42)*on*smoothstep(R,R*.25,length(g))*(k==0?.10:.24)*step(1.5+f*1.2,q.a);}
 c+=vec3(.05,.20,.22)*ringL*.30;
 c*=expo*(1.-.55*pow(length((u-.5)*vec2(.95,1.)),2.)*1.6);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h1(gl_FragCoord.xy+time*60.)-.5)*.022;o=vec4(c*fade,1);}`;
