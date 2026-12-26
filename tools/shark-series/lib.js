const base={SUN:nor([.28,1,.30]),sunC:[1.35,2.5,2.45],skyT:[.085,.31,.36],skyB:[0,0,0],groundC:[.016,.055,.070],fog:.085,expo:1.2,blur:.6,focus:6,fade:1,shafts:1,rise:0,snr:[0,0,0,0]};
const lerp3=(a,b,x)=>V(a,b,x),hit=(t,t0,f=17)=>t<t0?0:Math.exp(-(t-t0)*3.6)*Math.sin((t-t0)*f);
// shark(place, heading, swim phase, swim size, jaw, roll, pitch); heading 0 = to the right, -1.57 = towards us
const SH=(p,yaw,ph,am,jaw=.05,roll=0,pitch=0)=>[[...p,yaw],[ph,am,jaw,roll],pitch];
const PP=({s,cage=0,cs=[0,0,0,0],blood=[0,0,0,0],fish=[0,0,0,0],eye=[0,0,0,0],R=0,glow=0})=>[s?s[0]:[0,0,0,0],s?s[1]:[0,0,0,0],[s?s[2]:0,cage,0,s?1:0],cs,blood,fish,eye,[R,glow,0,0]];
// orca(place, heading, phase, size of swim, roll, pitch, neck, eyelid, others: 1 = second, 2 = pod, place of second)
const OR=(p,yaw,ph,am,roll=0,pitch=0,neck=0,lid=0,n=0,two=[0,0,0,0])=>[[...p,yaw],[ph,am,roll,neck],[pitch,1,n,lid],two];
const NO=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
const PQ=(o,or=NO,z=0,slack=0)=>{const p=PP(o);p[2]=[...p[2]];p[2][2]=z;p[7]=[...p[7]];p[7][3]=slack;return[...p,...or]};
