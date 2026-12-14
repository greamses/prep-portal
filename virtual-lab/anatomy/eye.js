import * as T from './heart/lib/three.module.min.js'
import {parts,V} from './body.js'
const {sin,cos,PI}=Math
export const eyes={}
function line(points,r){return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(V)),30,r,7)}
for(let side of ['Left','Right']){
let eye=eyes[side]=[],p
function add(name,text,col){
p={id:parts.length+1,sys:7,ocular:side,name:side+' '+name,text,col,geo:[],mode:'eye',show:false}
parts.push(p);eye.push(p)}
function put(g,c=p.col){p.geo.push([g,c])}
function shell(profile){
let pts=profile.map(([x,r])=>new T.Vector2(r,x))
put(new T.LatheGeometry(pts,52,PI/2,PI).rotateZ(-PI/2))
for(let s of [-1,1]){
let shape=new T.Shape(profile.map(([x,r])=>new T.Vector2(x,s*r)))
put(new T.ShapeGeometry(shape))}}
function arc(r,a,b){return Array.from({length:61},(_,i)=>{let t=a+(b-a)*i/60;return [r*cos(t),r*sin(t)]})}
function layer(r,w,end){shell([...arc(r,0,end),...arc(r-w,end,0)])}
function ball(x,y,z,a,b,c){put(new T.SphereGeometry(1,32,20).scale(a,b,c).translate(x,y,z))}
add('cornea','The clear front window bends incoming light. It is coloured blue here so you can see its outline.','9dddea')
shell([...arc(7,2.05,PI).map(([x,y])=>[x-7.1,y]),...arc(6.45,PI,2.05).map(([x,y])=>[x-7.1,y])])
add('aqueous humour','Clear fluid between the cornea and lens nourishes the front of the eye. Blue shading marks the fluid.','487b9e')
shell([...arc(6.44,2.05,PI).map(([x,y])=>[x-7.1,y]),[-9.3,0],[-9.3,5.7]])
add('pupil','The pupil is an opening in the iris. The dark marker shows the space that light passes through.','172637')
shell([[-9.12,0],[-9.12,1.8],[-8.96,1.8],[-8.96,0]])
add('lens','A flexible, clear lens fine-tunes the focus of light on the retina.','b8edf1')
shell(arc(1,0,PI).map(([x,y])=>[-6.85+2*x,4.5*y]))
add('vitreous humour','This transparent gel fills much of the eyeball behind the lens. Its blue colour is a teaching aid.','315978')
shell([...arc(10.55,0,2.23),[-6.44,4.58],[-4.76,1.6],[-4.76,0]])
add('retina','Light-sensitive cells here change light into signals. Other retinal cells help process those signals.','ffb863')
layer(11,.37,2.31)
for(let s of [-1,1])for(let j=0;j<4;j++){
let pts=[]
for(let i=0;i<=24;i++){let a=.15+i*.071,b=.22+j*.34+.11*sin(a*5+j);pts.push([10.57*cos(a),s*10.57*sin(a)*cos(b),-10.57*sin(a)*sin(b)])}
put(line(pts,.055),j%2?'cc493c':'943950')}
add('optic disc','Nerve fibres leave the eye at this spot. It has no light receptors, creating a natural blind spot.','ffe1ae')
ball(10.65,0,-1.73,.46,.88,.83)
add('optic nerve at eye','This short section shows where signals leave the eye for the brain. Light itself stops at the retina.','eac18f')
put(line([[10.7,0,-1.7],[13,0,-1.8],[16,-.75,-2.2],[18,-1,-2.4]],1.36))
add('sclera','The tough white coat protects the eye and helps it keep its shape.','f6ebdc')
layer(12,.69,2.60)
add('choroid','This layer contains blood vessels that supply the outer retina. Its dark pigment absorbs stray light.','994543')
layer(11.31,.31,2.35)
add('iris','This coloured ring changes pupil size to control how much light enters.','48bea8')
shell([[-9.42,5.95],[-9.25,1.81],[-8.91,1.81],[-8.85,5.95]])
add('ciliary body','Muscle in this ring changes tension on the fine fibres holding the lens. This helps the eye focus.','c66d58')
shell([[-10.17,6.16],[-8.22,5.42],[-7.42,6.23],[-6.78,8.36],[-8.52,7.08]])
add('zonular fibres','These fine strands suspend the lens and transmit tension from the ciliary body.','fff0ba')
for(let i=0;i<=34;i++){let a=PI*i/34;put(line([[-8.33,5.88*cos(a),-5.88*sin(a)],[-6.85,4.42*cos(a),-4.42*sin(a)]],.043))}
add('fovea','This small central region of the retina gives you sharp detail when you look directly at something.','fff496')
ball(10.67,0,0,.23,.36,.36)
}
export function rays(amount){
let geo=[]
for(let y of [-2.4,0,2.4]){
let path=[[-18,y,.3],[-13.65,y,.3],[-8.77,y*.58,.3],[-4.94,y*.44,.3],[10.56,0,.3]]
for(let i=0;i<4;i++){
let t=Math.min(1,amount*4-i);if(t<=0)break
let a=path[i],b=V(a).lerp(V(path[i+1]),t).toArray()
geo.push([line([a,b],.063),'ffe957'])
}}
return {id:0,geo}}
