const base={SUN:nor([.28,1,.30]),sunC:[1.35,2.5,2.45],skyT:[.085,.31,.36],skyB:[0,0,0],groundC:[.016,.055,.070],fog:.085,expo:1.2,blur:.6,focus:6,fade:1,shafts:1};
const lerp3=(a,b,x)=>V(a,b,x),hit=(t,t0,f=17)=>t<t0?0:Math.exp(-(t-t0)*3.6)*Math.sin((t-t0)*f);
// shark(place, heading, swim phase, swim size, jaw, roll, pitch); heading 0 = to the right, -1.57 = towards us
const SH=(p,yaw,ph,am,jaw=.05,roll=0,pitch=0)=>[[...p,yaw],[ph,am,jaw,roll],pitch];
const PP=({s,cage=0,cs=[0,0,0,0],blood=[0,0,0,0],fish=[0,0,0,0],eye=[0,0,0,0],R=0,glow=0})=>[s?s[0]:[0,0,0,0],s?s[1]:[0,0,0,0],[s?s[2]:0,cage,0,s?1:0],cs,blood,fish,eye,[R,glow,0,0]];
const OR=(p,yaw,ph,am,roll=0,pitch=0,neck=0,lid=0,two=null)=>[[...p,yaw],[ph,am,roll,neck],[pitch,1,two?1:0,lid],two||[0,0,0,0]];
const cuts=[0,1,2,3,4,5,6,7],LENGTH=8;
const X=PP({});
const shots=[
 t=>({...eye(0,[0,.2,14.2],[0,.05,0]),fog:.028,focus:14,blur:.3,P:[...X,...OR([0,0,0],0,1.2,.35)]}),
 t=>({...eye(0,[5.9,-.9,5.6],[1.1,.0,0]),fog:.05,focus:6.4,P:[...X,...OR([0,0,0],-.25,1.0,.35,-.10,.04)]}),
 t=>({...eye(0,[4.9,-.10,2.9],[2.75,.0,.2]),fog:.055,focus:3.2,P:[...X,...OR([0,0,0],0,.6,.15)]}),
 t=>({...eye(0,[2.95,.02,1.62],[2.70,.06,.4]),fog:.06,focus:1.2,P:[...X,...OR([0,0,0],0,.6,.05)]}),
 t=>({...eye(0,[.05,-.05,4.95],[.02,-.02,0]),fog:.075,focus:2.9,blur:.7,P:[...PP({cage:1}),...OR([-1.05,-.05,-.95],-1.15,.5,.2,.06,.04)]}),
 t=>({...eye(0,[1.55,2.9,2.3],[-.35,-6,-.7]),fog:.045,focus:7,blur:.3,shafts:0,expo:2.5,P:[...PP({cage:3,cs:[0,.1,0,0]}),...OR([-.6,-8.6,-1.0],-.55,1.2,.3,.35,.42)]}),
 t=>({...eye(0,[2.95,-5.75,.42],[2.70,-7.0,.0]),fog:.05,focus:1.0,blur:.4,shafts:0,expo:2.0,P:[...X,...OR([0,-7.4,0],0,.6,.05,1.4)]}),
 t=>({...eye(0,[2.95,-5.75,.42],[2.70,-7.0,.0]),fog:.05,focus:1.0,blur:.4,shafts:0,expo:2.0,P:[...X,...OR([0,-7.4,0],0,.6,.05,-1.4)]})
];
function state(t){let k=cuts.length-1;while(k&&t<cuts[k])k--;return{...base,...shots[k](t-cuts[k]),time:t+3}}
