import * as T from './heart/lib/three.module.min.js'
import {V,group,egg,rod,tube} from './body.js'
export const notes={collagen:'Collagen bundles • Closely packed fibres resist pulling forces.',bone:'Spongy bone • Struts form a lattice with marrow spaces between them.',muscle:'Muscle fascicles • Follow the bundles of fibres that run through a muscle.',nerve:'Nerve fibres • The segmented coverings represent insulating myelin around axons.',blood:'Blood vessel • Red cells carry oxygen through the bloodstream.',heart:'Heart chamber • Look for the pale valve flaps and cords. Use Heart Lab for the four chambers.',eye:'Inside the eye • The lens faces the opening in the iris. Turn around to see the retina and branching vessels.',tube:'Hollow organ • Explore a stylised lining and its folds.',lung:'Air sacs • Thin walls separate the air from nearby capillaries.',airway:'Bronchial tree • The model divides regularly to show branching. Real airways vary in size and direction.',gut:'Intestinal lining • Finger-like villi provide more room for absorption.',kidney:'Renal corpuscle • A knot of small blood vessels filters fluid into a surrounding capsule.',skin:'Skin • Move from surface cells to deeper tissue and fat.',cells:'Tissue sample • See how cells pack together. The darker spots represent nuclei.'}
const {sin,cos,PI}=Math
export function detail(part,lite=false,keep=()=>true){
const entries=[]
function add(kind,number,parent,draw){
 const id=entries.length+1
 const entry={id,kind,number,parent,geo:[]}
 entries.push(entry)
 if(keep(id)){draw();entry.geo.push(q.geo.pop())}
 return id
}
let q=group(),m=part.mode
if(part.tree){
let airway=0,sac=0
function branch(a,b,d,parent=0){
let mid=a.map((v,k)=>(v+b[k])/2),j=(d+1)%3
if(d===11){add('Air sac',++sac,parent,()=>egg(mid,[.24,.27,.27],'ffaaa0',0,lite?4:6));return}
for(let k=0;k<2;k++){
let l=a.slice(),h=b.slice();(k?l:h)[j]=mid[j]
let end=l.map((x,i)=>(x+h[i])/2)
const id=add('Airway',++airway,parent,()=>tube([mid,end],.51*Math.pow(.8,d),d<6?'77c6c5':'b8dfd4',lite?4:7,1))
branch(l,h,d+1,id)
}}
branch([-5,-9,-5],[5,9,5],0)
}else if(part.bundle){
let [a,b,w]=part.bundle,u=V(b).sub(V(a)).normalize(),v=u.clone().cross(V([0,0,1])).normalize(),z=u.clone().cross(v)
for(let i=0;i<72;i++){
let r=Math.sqrt((i+.5)/72)*w*.88,o=v.clone().multiplyScalar(r*cos(i*2.4)).addScaledVector(z,r*.8*sin(i*2.4))
add('Fascicle',i+1,0,()=>rod(V(a).add(o).toArray(),V(b).add(o).toArray(),w*.084,['e17563','bd493e','e6967c'][i%3],1,lite?5:8))}
}
return entries}
export function world(m){
let q=group()
if(m==='eye'){
egg([0,0,0],[8,8,8],'ac5541',0,48)
for(let j=0;j<60;j++){
let a=j*PI/30
rod([1.3*cos(a),1.3*sin(a),5],[5.9*cos(a),5.9*sin(a),5],.38,j%2?'368e96':'409fa1')}
egg([0,0,4],[2.5,2.5,.82],'a5dfe5')
for(let j=0;j<13;j++){
let pts=[]
for(let i=0;i<18;i++){let r=i*.41,a=j*2.4+.07*sin(i*.8+j);pts.push([r*cos(a),r*sin(a),-Math.sqrt(59-r*r)])}
tube(pts,.072,j%2?'a0212a':'7b3942')}
egg([0,0,-7.53],[.79,.72,.33],'f1b580')
}else if(['gut','tube','heart','blood'].includes(m)){
let pts=[]
for(let j=0;j<50;j++)pts.push([.3*sin(j*.3),0,10-j*.76])
tube(pts,4,m==='blood'?'963036':'bc5c51',48,80)
for(let k=0;k<26;k++){
let z=8-k*1.23,loop=[]
for(let i=0;i<=26;i++){
let a=i*PI/13,r=3.65+.16*sin(a*4+k)
loop.push([r*cos(a),r*sin(a),z+.25*cos(3*a+k)])
if(m==='gut'&&i<26)rod(loop.at(-1),[2.72*cos(a),2.72*sin(a),z+.38],.23,'ed9980',1,6)}
tube(loop,.21,m==='blood'?'a33c41':'d67d65',6,32)
if(m==='blood')for(let j=0;j<3;j++){let a=k*2.4+j*2.1;egg([2.25*cos(a),2.23*sin(a),z],[.62,.22,.59],'f3383f',a,10)}
}
if(m==='heart')for(let j of [-1,1]){
egg([j*2,0,-6],[1,3,.77],'ffdaab',j*.13)
for(let i=-3;i<=3;i++)tube([[j*1.33,i*.52,-6],[j*2.66,i*.13,-13]],.055,'f9d7b3')}
}else if(m==='lung'||m==='airway'){
for(let i=0;i<65;i++){
let a=i*2.4,z=1-2*(i+.5)/65,r=Math.sqrt(1-z*z)
egg([r*cos(a)*7,r*sin(a)*7,z*7],[1.8,1.84,1.8],'ee9685',0,10)}
for(let j=0;j<7;j++)tube(Array.from({length:30},(_,i)=>[5*cos(i*.23),5*sin(i*.23),j*1.21-3.6+.57*sin(i*.67+j)]),.112,j%2?'d04242':'4b84bb')
}else if(m==='kidney'){
for(let j=0;j<7;j++)tube(Array.from({length:50},(_,i)=>[4*cos(i*.47+j),3.7*sin(i*.69+j),-5+2.5*cos(i*.83+j)]),.27,j%2?'c13b44':'e86d61')
egg([0,0,-5],[8.7,8.7,8.7],'b97767',0,36)
}else if(m==='collagen'){for(let j=0;j<60;j++){let a=j*2.4,r=3+j%4;tube(Array.from({length:24},(_,i)=>[r*cos(a)+.16*sin(i*2),r*sin(a),9-i*1.6]),.32,j%2?'efd2a4':'fff0d6',6)}
}else if(m==='bone'){
for(let j=0;j<170;j++){
let a=j*2.4,z=6-j*.15,r=3.7+sin(j*23)
let pt=[r*cos(a),r*sin(a),z]
egg(pt,[.48,.48,.48],'f5d0a0',0,7)
for(let b of [a+.61,a-.63])rod(pt,[4*cos(b),4*sin(b),z-2.2],.28,'e8bb86',1,6)}
}else if(m==='nerve'||m==='muscle'){
for(let i=0;i<23;i++){
let a=i*2.4,r=3.6+i*.18,x=r*cos(a),y=r*sin(a)
tube([[x,y,8],[x,y,-22]],.5,m==='nerve'?'cc974c':'ad3236')
for(let j=0;j<16;j++)egg([x,y,7-1.9*j],[.7,.7,m==='nerve'?.86:1.37],m==='nerve'?'f4d491':'dc6555',0,8)}
}else{
for(let j=0;j<19;j++)for(let i=0;i<18;i++){
let a=(i+j*.5)*PI/9,r=5+.29*sin(i*j),z=6-1.48*j
egg([r*cos(a),r*sin(a),z],[1,1,.94],m==='skin'&&j>10?'efb458':'e69685',0,8)
egg([(r-.87)*cos(a),(r-.87)*sin(a),z],[.29,.29,.26],'965481',0,6)}
}
return q}
export function merge(list,inside=false){
let n=0,f=0
for(let p of list)for(let [g] of p.geo){n+=g.attributes.position.count;f+=g.index.count}
let xyz=new Float32Array(n*3),norm=new Float32Array(n*3),color=new Uint8Array(n*3),ids=new Uint16Array(n),indices=new Uint32Array(f),a=0,b=0
for(let p of list)for(let [g,c,pig] of p.geo){
let k=g.attributes.position.count;xyz.set(g.attributes.position.array,a*3);norm.set(g.attributes.normal.array,a*3)
ids.fill(p.id,a,a+k)
if(pig)color.set(pig,a*3)
else{let rgb=parseInt(c,16);for(let i=a*3;i<(a+k)*3;i+=3){color[i]=rgb>>16;color[i+1]=rgb>>8;color[i+2]=rgb}}
for(let i of g.index.array)indices[b++]=i+a
a+=k}
let box=new T.Box3().setFromArray(xyz)
return {n,xyz,norm,color,ids,indices,inside,work:new Float32Array(n*6),center:box.getCenter(new T.Vector3()),size:box.getSize(new T.Vector3())}
}

