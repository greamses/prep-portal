
float vor3(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z);vec3 h=vec3(h13(i+g),h13(i+g+17.3),h13(i+g+41.7));vec3 r=g+h-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}
float micro(vec3 q){vec3 w=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*q;w=q+.03*vec3(vn3(q.yzx*7.),vn3(q*7.+5.),vn3(q*7.+9.));return .0011*smoothstep(.0,.35,vor3(w*vec3(62.,44.,62.)))+.0011*smoothstep(0.,.22,vor3(w*vec3(24.,15.,24.)))+.0008*vn3(mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*q*110.);}
