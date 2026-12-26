const base={SUN:nor([.28,1,.30]),sunC:[1.35,2.5,2.45],skyT:[.085,.31,.36],skyB:[0,0,0],groundC:[.016,.055,.070],fog:.085,expo:1.2,blur:.6,focus:6,fade:1,shafts:1};
const lerp3=(a,b,x)=>V(a,b,x),hit=(t,t0,f=17)=>t<t0?0:Math.exp(-(t-t0)*3.6)*Math.sin((t-t0)*f);
// shark(place, heading, swim phase, swim size, jaw, roll, pitch); heading 0 = to the right, -1.57 = towards us
const SH=(p,yaw,ph,am,jaw=.05,roll=0,pitch=0)=>[[...p,yaw],[ph,am,jaw,roll],pitch];
const PP=({s,cage=0,cs=[0,0,0,0],blood=[0,0,0,0],fish=[0,0,0,0],eye=[0,0,0,0],R=0,glow=0})=>[s?s[0]:[0,0,0,0],s?s[1]:[0,0,0,0],[s?s[2]:0,cage,0,s?1:0],cs,blood,fish,eye,[R,glow,0,0]];
//            0 haze 1 wide 2 glide 3 blood 4 nose 5 eye  6 bump 7 jaws 8 leaves 9 stares 10 fish 11 flees 12 empty 13 down 14 eye 15 black/title
const cuts=[0,   4,     7.05,  10.05,  12.95, 15.2, 18.45, 20.55, 24.0,  29.45,   35.0,   37.45,   40.6,    44.0,   49.0,  53.3],LENGTH=60;
const shots=[
 t=>{const z=mix(-9.5,-1.6,E(-1,4.6,t));return{...eye(t,[.25,-.5,6.6],[0,-.1,0]),fog:.15,focus:7,blur:.35,shafts:1.2,fade:E(0,1.1,t),P:PP({s:SH([mix(.5,-.45,t/4),0,z],-1.33-.05*t,t*2.6,.24,.05,.05)})}},
 t=>{const a=2.5-.48*t,r=2.7;return{...eye(t,V([.4,-2.6,13.8],[-.3,-2.3,12.6],t/3),[0,.75,0]),fog:.050,focus:12.5,blur:.25,shafts:1.3,P:PP({s:SH([r*Math.cos(a),-.55,r*Math.sin(a)],-(a-Math.PI/2),t*3,.22,.05,.12),cage:2,cs:[0,0,0,.02*Math.sin(t)]})}},
 t=>({...eye(t,[.05,-.05,4.95],[.12*t-.15,-.02,0]),fog:.075,focus:3.9,blur:.7,P:PP({s:SH([mix(-3.3,1.9,t/3),.02,.95],-.10,t*2.8,.17,.08,-.06),cage:1,cs:[0,0,0,.01*Math.sin(t*1.4)]})}),
 t=>({...eye(t,V([.1,.05,2.5],[0,0,2.0],E(0,3,t)),[0,.03,0]),fog:.10,focus:2.2,blur:.5,P:PP({blood:[0,.03,0,.05+t*.62],s:SH([mix(1.5,.2,t/3),-.55,-13+t*1.3],-1.35,t*2.5,.22)})}),
 t=>({...eye(t,V([3.55,-.42,1.35],[3.15,-.30,1.02],E(0,2.3,t)),[2.16,-.05,.05]),fog:.07,focus:mix(1.75,1.22,E(0,2.3,t)),blur:.5,P:PP({s:SH([0,0,0],.0,t*1.6,.05,.10+.10*E(.6,1.8,t)),blood:[2.95,-.12,.30,.30+t*.45]})}),
 t=>({...eye(t,[.0,.05,4.5],[.02,.05,0]),fog:.07,focus:2.25,blur:.7,P:PP({s:SH([mix(-2.65,-1.60,t/3.25),-.02,1.92],-.10,t*1.8,.05,.06),cage:1})}),
 t=>{const h=.46,k=hit(t,h),go=t<h?Math.pow(t/h,1.6):1-.10*E(h,h+1.2,t),K=[.10*k,.06*hit(t,h,23),.10*k];const e=eye(t,[.10+K[0],-.02+K[1],4.75],[.05-K[0]*1.6,-.05+K[1]*2,0]);return{...e,fog:.075,focus:2.3,blur:.6,P:PP({s:SH([mix(-2.9,-.98,go),-.05,mix(-1.9,1.02,go)],-1.02,t*7,.22*(t<h?1:.5),.10+.25*E(.2,h,t),.10+.12*k),cage:1,cs:[.05*k,.03*k,.16*Math.abs(k),.05*k]})}},
 t=>{const j=.42+.55*E(.05,.45,t)-.62*E(.62,.78,t)+.62*E(1.35,1.9,t)-.66*E(2.35,2.52,t),b=hit(t,.78,21)*.6+hit(t,2.52,21)*.7;return{...eye(t,[.02+.05*b,-.22+.04*b,4.75],[.0,-.10,0]),fog:.075,focus:2.35,blur:.6,P:PP({s:SH([-.78+.08*Math.sin(t*2.2),.02,.62+.10*Math.sin(t*3)-.30*E(2.7,3.4,t)],-1.25+.06*Math.sin(t*4),t*5,.16,j,.10*Math.sin(t*4.5),.10),cage:1,cs:[.03*b,.02*b,.06*b,.02*b]})}},
 t=>{const u=E(0,5.2,t),yaw=mix(-.5,1.25,E(0,4.2,t));return{...eye(t,[.1,.05,4.95],[mix(-.3,.45,u),-.1,0]),fog:.095,focus:mix(4,7,u),blur:.5,P:PP({s:SH([mix(-1.9,.75,E(0,4.6,t)),mix(0,-.15,u),mix(.3,-3.6,E(.6,5.4,t))],yaw,t*2.3-.18*t*t,.22*(1-.75*E(2.5,5.2,t)),.05,-.22*E(0,1.5,t)*(1-E(3,5,t))),cage:1})}},
 t=>({...eye(t*.6,V([-3.7,1.25,3.5],[-3.1,.95,2.7],E(0,5.6,t)),[1.25,-.35,-.6]),fog:.085,focus:mix(5.2,4.2,E(0,5.6,t)),blur:.45,shafts:.6,expo:mix(1.2,1.0,E(2,5.5,t)),P:PP({s:SH([.55,-.1,-.4],.38,1.2+t*.55,.05,.04,0,-.20)})}),
 t=>({...eye(t*1.4,[0,-.35,5.0],[0,.15+.10*t,0]),fog:.10,focus:2.4,blur:.7,shafts:1.2,P:PP({fish:[1,-5+t*3.9,.10+.60*E(0,1.0,t),0],cage:1})}),
 t=>{const g=Math.max(0,t-.35);return{...eye(t*1.4,[0,-.2,5.0],[.0,.12*t,0]),fog:.085,focus:3.6,blur:.6,shafts:1.1,P:PP({fish:[1,4.6+t*4.1,.62*(1-E(0,2.2,t)),0],s:SH([mix(-2.6,2.3,g/2.0),mix(-4.4,4.6,g/2.0),mix(-1.2,.6,g/2.0)],-.22,g*11,.34,.06,-.25,1.02),cage:1})}},
 t=>({...eye(t*.7,[0,.0,5.0],V([0,.25,0],[0,-1.7,0],E(.4,3.2,t))),fog:.09,focus:4,blur:.4,shafts:mix(1,.25,E(0,3,t)),expo:mix(1.15,.95,E(0,3,t)),P:PP({cage:1})}),
 t=>({...eye(t,V([1.7,3.3,2.6],[1.45,2.7,2.1],t/5),[-.35,-6,-.7]),fog:.040,focus:4,blur:.25,shafts:0,expo:mix(1.5,2.6,E(0,2.5,t)),P:PP({cage:3,cs:[0,.1,0,.04*Math.sin(t*1.1)],eye:[mix(9,-3.2,E(-1.5,5.6,t)),mix(-17,-14.2,E(0,5,t)),-1.5,0],R:1.9})}),
 t=>{const o=Math.max(0,E(.35,1.25,t)-.92*E(2.35,2.48,t)*(1-E(2.55,2.85,t)));return{...eye(t*.6,V([.5,.2,1.0],[.25,-2.4,.6],E(0,4.3,t)),[0,-9,-.02]),fog:.062,focus:mix(8,5.6,E(0,4.3,t)),blur:.25,shafts:0,expo:1.7,fade:1-E(4.12,4.28,t),P:PP({eye:[0,-9.3,0,o],R:1.9,glow:.10})}},
 t=>({...eye(t*.5,[0,0,5],[0,-1.6,0]),fog:.09,shafts:.2,fade:.42*E(3.6,4.6,t)*(1-E(6.2,6.65,t)),P:PP({})})
];
function state(t){let k=cuts.length-1;while(k&&t<cuts[k])k--;return{...base,...shots[k](t-cuts[k]),time:t+3}}
