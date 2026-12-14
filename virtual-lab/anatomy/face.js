import * as T from './heart/lib/three.module.min.js'
import {parts} from './body.js'
const {cos,sin,PI,exp,sqrt,abs,max,min}=Math
const G=(x,w)=>exp(-(x*x)/(w*w)),skin='b37656'
export let face=[]
let part
function feature(name,text){part={name,text,id:parts.length+1,sys:12,face:true,show:true,geo:[]};parts.push(part);face.push(part)}
function put(g,c=skin,pig){g.translate(0,166,0);part.geo.push([g,c,pig])}
function grid(n,m,fn,c,flip=false){
let a=[],idx=[],pig=[]
for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
let [x,y,z,col]=fn(i/n,j/m);a.push(x,y,z)
if(col)pig.push(...col)
let k=j*(n+1)+i,h=k+n+1
if(i<n&&j<m)idx.push(...(flip?[k,h,k+1,h,h+1,k+1]:[k,k+1,h,h,k+1,h+1]))}
let g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();put(g,c,pig.length?new Uint8ClampedArray(pig):null)}
function ball(x,y,z,a,b,d,c,t=0){put(new T.SphereGeometry(1,32,20).scale(a,b,d).rotateZ(t).translate(x,y,z),c)}
function line(pts,r,c){put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),max(32,pts.length),r,7),c)}
const rows=[[-11,.03,7.8,7.75],[-10.7,1.9,9.1,5.8],[-10,3.28,9.9,2.5],[-9,4.6,10.03,-.8],[-8,5.6,9.81,-2.6],[-7,6.36,9.87,-4],[-5,6.94,10,-6.85],[-3,7.38,9.74,-9],[0,7.63,9.53,-10.34],[2,7.72,9.98,-10.88],[5,7.95,9.75,-10.78],[7,7.81,9.28,-10.05],[9,7.02,8.18,-8.89],[11,5.22,5.98,-6.93],[12,3.45,3.91,-4.9],[12.5,1.95,1.97,-2.98],[12.66,.93,.63,-1.63],[12.7,.04,-.48,-.54]]
function dims(y){
let i=0;while(i<rows.length-2&&y>rows[i+1][0])i++
let a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(i+2,rows.length-1)],h=c[0]-b[0],u=(y-b[0])/h
return [1,2,3].map(k=>b[k]+(c[k]-b[k])*u*u*(3-2*u)+u*(1-u)*h*((1-u)*(c[k]-a[k])/(c[0]-a[0])-u*(d[k]-b[k])/(d[0]-b[0])))}
function surface(x,y,D=dims(y)){
let [r,f,b]=D,t=abs(x),q=sqrt(max(0,1-(x/r)**2)),e=t-3.24
let z=(f+b)/2+(f-b)/2*q
let a=(c,w,h,k)=>G(t-c,w)*G(y-h,k)
let sculpt=.93*a(4.35,2.2,-2.25,2.15)+.41*a(4,2.5,3,3)-.53*a(3.3,2.15,.02,1.13)+.47*a(3.14,2,1.52,.7)
+.43*a(0,1.2,1.35,1.4)+1.53*a(0,.89,-1.49,2.18)+1.78*a(0,1.12,-3.12,.86)+1.18*a(1.3,.66,-3.57,.62)
+.62*a(0,3.34,-6,1.81)+.22*a(.44,.25,-4.77,.69)-.17*a(0,.29,-4.75,.6)-.32*a(0,1.83,-7.64,.47)+.21*a(0,1.91,-9.21,1.02)
-.19*a(1.94-.42*(y+4),.24,-4.77,1.33)-.24*a(3,.64,-6.13,.65)
return z+sculpt*q}
feature('Face','Explore the surface of the head. Select a feature or switch layers to see the structures beneath it.')
grid(216,196,(u,v)=>{
let y=-11+v*23.7,D=dims(y),[r,f,b]=D,theta=PI*(2*u-1),x=r*sin(theta),q=cos(theta),t=abs(x)
let z=q>0?surface(x,y,D):(f+b)/2+(f-b)/2*q
let shade=q>0?1-.23*G(t-3.22,2)*G(y-.13,1.12)-.24*G(t,1.8)*G(y+3.99,.49)-.14*G(t,2.35)*G(y+7.54,.56)-.11*G(t-2.8,.55)*G(y+6.14,.52):1
let blush=G(t-4.3,2)*G(y+3,2.1)
return [x,y,z,[178*shade+7*blush,116*shade-6*blush,84*shade-3*blush]]})
for(let s of [-1,1]){
let side=s<0?'Right ':'Left '
function eye(u,v){
let t=2*u-1,x=3.22+t*1.54,arc=max(0,1-t*t)**.79,y=.106*t+arc*(-.43+1.06*v),z=surface(x,y)+.048+.54*arc*(1-.13*(2*v-1)**2)
return [s*x,y,z]}
feature(side+'eye opening','The eyelids frame the visible part of the eye. Open the eye cutaway to explore its inner layers.')
grid(92,36,(u,v)=>{
let [x,y,z]=eye(u,v),dx=abs(x)-3.22,r=Math.hypot(dx,y-.08),angle=Math.atan2(y-.08,dx),p=sin(angle*49)+sin(angle*87)
let c=r<.276?[20,14,13]:r<.55?[84+13*p,47+9*p,23+4*p]:r<.62?[44,30,24]:[223,210,194]
let k=.99-.39*v**5-.14*(2*u-1)**6
return [x,y,z,c.map(a=>a*k+195*G(x-s*3.22+.18,.079)*G(y-.24,.077))]},skin,s<0)
for(let top of [0,1]){
feature(side+(top?'upper':'lower')+' eyelid','The eyelids help shield the eye and spread tears across its surface when you blink.')
grid(62,14,(u,v)=>{
let [x,y,z]=eye(u,top),h=sin(u*PI)**.62
y+=(top?.67:-.54)*h*v
return [x,y,z*(1-v)+(surface(x,y)+.012)*v+.065*h*sin(v*PI),[179,113,83].map(a=>a*(1-(top?.26:.10)*G(v-.86,.1)))]},skin,(s<0)===!!top)
line(Array.from({length:51},(_,i)=>eye(i/50,top)),top?.046:.021,top?'321e19':'8a4f41')}
feature(side+'eyebrow','Eyebrows help keep sweat away from the eyes and move with facial expressions.')
grid(74,10,(u,v)=>{
let x=1.28+4.41*u,y=1.34+.59*sin(PI*u)-.19*u+(.5-v)*.45*(1-u**3)*min(1,u*13)**.3
let k=.76+.2*sin(126*u+v*2)+.09*cos(372*u)
return [s*x,y,surface(x,y)+.035,[62*k,39*k,31*k]]},skin,s>0)
feature(side+'nostril','Air enters the nasal cavity through this opening.')
grid(44,14,(u,v)=>{let x=.57+1.02*u,y=-3.91+.19*u+.32*(v-.5)*sin(PI*u)**.6
return [s*x,y,surface(x,y)+.035]},'401f19',s<0)
feature(side+'auricle','The visible outer ear collects sound. Its curved outer rim is called the helix.')
ball(s*7.76,-.57,-.03,1.14,2.84,1.28,'ac694e',-s*.19)
ball(s*8.09,-.55,1,.58,1.54,.28,'854631',-s*.12)
line([[7.38,1.23,.76],[8.08,2.02,.61],[8.84,1.55,.49],[8.95,.25,.39],[8.46,-1.66,.68],[7.92,-2.78,.65],[7.54,-2.58,.7]].map(([x,y,z])=>[s*x,y,z]),.24,'bd8060')
line([[7.94,-1.88,1.13],[8.42,-.3,1.21],[8.26,.6,1.24],[7.88,1,1.14]].map(([x,y,z])=>[s*x,y,z]),.145,'bf8063')
ball(s*7.76,-.93,1.23,.29,.51,.23,'b47755')}
for(let top of [false,true]){
feature(top?'Upper lip':'Lower lip','The lips help shape speech sounds and close the mouth while eating.')
grid(100,18,(u,v)=>{
let x=5.7*(u-.5),t=abs(x)/2.85,h=1-t*t
let y=-6.11+.064*cos(t*PI*3)+.09*t+(top?1:-1)*h*v*(top?.56+.24*G(t-.27,.18):.81)
let k=1-.65*G(v,.16)+.08*G(v-.52,.23)
return [x,y,surface(x,y)+.027+h*(.36*(1-v)+.31*sin(v*PI)),(top?[141,65,58]:[176,84,75]).map(c=>c*k)]},skin,!top)}
for(let item of face.filter(b=>b.name.endsWith('auricle'))){
let s=item.name.startsWith('Left')?1:-1
for(let [g] of item.geo)g.translate(-s*7.76,-165.43,.03).rotateY(.73*s).translate(s*7.64,165.43,-.03)}
const head=face[0]
const [full,base,colours]=head.geo.pop()
const zones=[
['Nose','The bridge leads to the tip of the nose. Bone supports the upper bridge and cartilage shapes the lower part.'],
['Forehead','The forehead covers the frontal bone. The muscle beneath the skin raises your eyebrows.'],
['Right cheek','The cheek covers the cheekbone and muscles that help you chew and smile.'],
['Left cheek','The cheek covers the cheekbone and muscles that help you chew and smile.'],
['Chin','The front of the lower jaw gives the chin its shape.'],
['Philtrum','This shallow groove runs between the base of the nose and the upper lip.']]
for(let pair of zones)feature(...pair)
let groups=[head,...face.slice(-zones.length)].map(item=>({item,i:[],a:[],n:[],c:[],map:new Map()}))
let pos=full.attributes.position.array,nor=full.attributes.normal.array,ind=full.index.array
for(let k=0;k<ind.length;k+=3){
let a=ind[k]*3,x=pos[a],y=pos[a+1]-166,z=pos[a+2],t=abs(x)
let section=z<3?0:y>2&&y<7.8?2:y< -7.6&&t<3.5?5:y<1.38&&y> -4.26&&t<1.04+1.04*G(y+3.65,1)?1:y< -4.26&&y> -5.6&&t<.72?6:y< -1&&y> -6.1&&t>2.38?(x<0?3:4):0
let g=groups[section]
for(let i=k;i<k+3;i++){
let old=ind[i];if(!g.map.has(old)){g.map.set(old,g.map.size);for(let j=3*old;j<3*old+3;j++){g.a.push(pos[j]);g.n.push(nor[j]);g.c.push(colours[j])}}
g.i.push(g.map.get(old))}}
for(let group of groups){
let g=new T.BufferGeometry();g.setIndex(group.i);g.setAttribute('position',new T.Float32BufferAttribute(group.a,3));g.setAttribute('normal',new T.Float32BufferAttribute(group.n,3));group.item.geo.push([g,base,new Uint8Array(group.c)])}
export const covered=p=>/hemisphere|tooth sample|^Mandible$|outer ear| eye$/.test(p.name)&&!p.face
