# Joins the shared helpers with each episode's shots: writes ep1.js, ep2.js ... for build.py
import os;os.chdir(os.path.dirname(os.path.abspath(__file__)))
e=open('shots-ep1.js').read().replace("shafts:1};","shafts:1,rise:0,snr:[0,0,0,0]};")
i=e.index('//            0 haze');lib=e[:i]
lib+='''// orca(place, heading, phase, size of swim, roll, pitch, neck, eyelid, others: 1 = second, 2 = pod, place of second)
const OR=(p,yaw,ph,am,roll=0,pitch=0,neck=0,lid=0,n=0,two=[0,0,0,0])=>[[...p,yaw],[ph,am,roll,neck],[pitch,1,n,lid],two];
const NO=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
const PQ=(o,or=NO,z=0,slack=0)=>{const p=PP(o);p[2]=[...p[2]];p[2][2]=z;p[7]=[...p[7]];p[7][3]=slack;return[...p,...or]};
// calf(place, heading, pitch, roll, size, thrash phase); hands(grip, pod pitch, bar spacing)
const CF=(p,yaw,pt,ro,sz,ph)=>[[...p,yaw],[pt,ro,sz,ph]],NC=[[0,0,0,0],[0,0,0,0]],HD=(g,sp=.215)=>[1,g,0,sp];
// everything(objects, hands, calf, extra): extra = {hand:[x,y,z,side], maya:[x,y,z,yaw], mp:[pitch,on,kick,line], door, bub, sway}
const ALL=(a,h,c,x={})=>[...a,h||[0,0,0,0],...(c||NC),x.hand||[0,0,0,1],x.maya||[0,0,0,0],[...(x.mp||[0,0,0]),x.line?1:0],[x.door||0,x.bub||0,x.gate||0,x.sway===undefined?1:x.sway],x.cut||[0,0,0,0],x.room||[0,0,0,0],...(x.young||NC),[x.tip||0,0,0,0]];
// where one of the diver's hands is (i=0 right, 1 left)
const MH=(m,mp,i=0)=>{const e=i?-1:1,x=.135*e,y=.545+.19*i,z=.545,c=Math.cos(mp[0]),s=Math.sin(mp[0]),y1=c*y-s*z,z1=s*y+c*z,C=Math.cos(m[3]),S=Math.sin(m[3]);return[m[0]+C*x-S*z1,m[1]+y1,m[2]+S*x+C*z1,1]};
'''
open('lib.js','w').write(lib)
# episode 1 with the orca ending
b=e[i:]
a=b.index(' t=>({...eye(t,V([1.7,3.3,2.6]');c=b.index(' t=>({...eye(t*.5,[0,0,5],[0,-1.6,0])')
b=b[:a]+''' t=>({...eye(t,V([1.6,3.1,2.45],[1.45,2.75,2.15],t/5),[-.35,-6,-.7]),fog:mix(.075,.045,E(0,4.5,t)),focus:mix(4,7,E(0,3,t)),blur:.3,shafts:0,expo:2.4,P:PQ({cage:3,cs:[0,.1,0,.04*Math.sin(t*1.1)]},OR([mix(-1.6,-.55,E(0,5,t)),mix(-19,-8.4,E(-.5,5.4,t)),mix(-3.2,-1.0,E(0,5,t))],mix(-1.0,-.50,t/5),t*2.0,.30,.35,.45))}),
 t=>{const lid=1-E(.35,1.2,t)+E(2.35,2.47,t)*(1-E(2.53,2.8,t));return{...eye(t*.6,V([3.02,-5.35,.62],[2.93,-5.98,.36],E(0,4.3,t)),V([2.62,-7.0,.02],[2.72,-7.0,.02],E(0,4.3,t))),fog:.05,focus:mix(1.55,.95,E(0,4.3,t)),blur:.4,shafts:0,expo:1.8,fade:E(0,.25,t)*(1-E(4.12,4.28,t)),P:PQ({},OR([0,-7.4,0],0,.6+t*.3,.05,-1.4,0,0,lid))}},
'''+b[c:]
open('ep1.js','w').write(lib+b)
open('ep2.js','w').write(lib+open('ep2shots.js').read())

import os
for k in range(3,11):
    if os.path.exists(f'ep{k}shots.js'):open(f'ep{k}.js','w').write(lib+(open('stage.js').read()if k>5 else'')+open(f'ep{k}shots.js').read())
