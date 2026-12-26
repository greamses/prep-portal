// Paste into a scene file. trk: one number (or list of numbers) follows its own line through the whole film.
// Keys are [second, value]. It passes through every key smoothly, rests where two keys are equal, and never overshoots.
const trk=(t,K)=>{let i=0;while(i<K.length-1&&t>=K[i+1][0])i++;if(i>=K.length-1)return K[K.length-1][1];if(t<K[0][0])return K[0][1];
  const p=K[i],q=K[i+1],h=q[0]-p[0],u=(t-p[0])/h,A=x=>Array.isArray(x)?x:[x],z=(k,j)=>{if(k<=0||k>=K.length-1)return 0;const x=A(K[k-1][1])[j],y=A(K[k][1])[j],w=A(K[k+1][1])[j],d0=(y-x)/(K[k][0]-K[k-1][0]),d1=(w-y)/(K[k+1][0]-K[k][0]);return d0*d1<=0?0:2*d0*d1/(d0+d1)};
  const r=A(p[1]).map((v,j)=>{const e=A(q[1])[j],m0=z(i,j)*h,m1=z(i+1,j)*h,u2=u*u,u3=u2*u;return v*(2*u3-3*u2+1)+m0*(u3-2*u2+u)+e*(3*u2-2*u3)+m1*(u3-u2)});return Array.isArray(p[1])?r:r[0]};
// const CAM=[[0,[.2,.5,4.3]],[7,[.6,.7,3.1]],[12,[.5,.8,2.5]]];   then, inside the take: const cam=trk(t,CAM);
