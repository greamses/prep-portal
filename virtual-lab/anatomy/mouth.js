import * as T from './heart/lib/three.module.min.js'
import {parts} from './body.js'
const {sin,cos,abs,PI,exp,sign}=Math
const power=(a,n)=>sign(a)*abs(a)**n
export const mouth=[]
let p
function add(name,text,jaw,tooth=false){
 p={name,text,jaw,tooth,oral:true,show:false,sys:5,id:parts.length+1,geo:[]}
 mouth.push(p);parts.push(p)
}
function put(g,c){p.geo.push([g,c])}
function oval(x,y,z,w,h,d,c,t=0){
 put(new T.SphereGeometry(1,32,20).scale(w,h,d).rotateX(t).translate(x,y,z),c)}
function tube(points,r,c){
 put(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),points.length*4,r,16),c)}
const stations=[[.435,3.21],[1.20,3.055],[1.87,2.67],[2.32,2.06],[2.61,1.33],[2.84,.42],[2.98,-.66],[3,-1.7]]
const labels=['central incisor','lateral incisor','canine','first premolar','second premolar','first molar','second molar','third molar']
for(let j of [1,-1]){
 const upper=j===1,arch=upper?'Upper':'Lower',k=upper?1:.925,y=j*2.22
 add(arch+' gums','The gums form a soft seal around the teeth. Bone underneath anchors the roots. The jawbone is omitted here.',j)
 const a=stations.map(([x,z])=>[k*x,y,k*z])
 const gum=p
 tube([...a.map(([x,y,z])=>[-x,y,z]).reverse(),...a],.66,'c35c64')
 for(let s of [-1,1])for(let i=0;i<8;i++){
 const [x,,z]=a[i],angle=s*[.09,.32,.73,1.07,1.31,1.41,1.53,1.61][i]
 const w=[.427,.352,.397,.365,.39,.538,.524,.483][i]*k,d=[.326,.31,.394,.461,.471,.559,.542,.5][i]*k,h=[.59,.53,.62,.5,.48,.47,.46,.44][i]
 function place(g,c){put(g.rotateY(angle).translate(s*x,y-j*.64,z),c)}
 p=gum;oval(s*x,y+j*.27,z,.57,1.03,.59,'d57879')
 const action=i<2?'The thin biting edge cuts food.':i===2?'Its pointed tip helps grip and tear food.':i<5?'Raised points crush food before you swallow.':'The broad chewing surface grinds food.'
 add(arch+(s<0?' right ':' left ')+labels[i],action+(i===7?' This is a wisdom tooth. Some people never develop one.':''),j,true)
 const crown=new T.SphereGeometry(1,40,26),v=crown.attributes.position
 for(let n=0;n<v.count;n++){
 let X=v.getX(n),Y=v.getY(n),Z=v.getZ(n),bite=-j*Y
 let u=power(X,.69),b=power(Z,.72),height=power(bite,.58)
 if(bite>0){
 if(i===2)height+=.24*bite**8
 if(i>=3)height+=bite*(.19-.24*exp(-b*b*25)-(i>=5?.19*exp(-u*u*24):0))
 }
 v.setXYZ(n,w*u*(1+.13*bite),-j*h*height,d*b*(1+(i<2?-.54:.03)*bite))}
 crown.computeVertexNormals();place(crown,'fff2d8')
 const roots=i>=5?(upper?[[-.49,.36],[.49,.36],[0,-.53]]:[[-.49,0],[.49,0]]):upper&&i===3?[[0,.37],[0,-.37]]:[[0,0]]
 for(let [dx,dz] of roots){
 let length=i===2?1.84:i<5?1.39:1.23
 let g=new T.SphereGeometry(1,20,16),r=g.attributes.position
 for(let n=0;n<r.count;n++){
 let t=(r.getY(n)*j+1)/2,spread=.37+1.22*t,scale=(1.28-.94*t)*(roots.length===1?.78:.52)
 r.setXYZ(n,w*(dx*spread+r.getX(n)*scale+.13*t*t*s),j*(.12+t*length),d*(dz*spread+r.getZ(n)*scale))}
 g.computeVertexNormals();place(g,'e9c89a')}
 }}
add('Hard palate','The bony front of the roof of the mouth separates the mouth from the nasal cavity.',1)
oval(0,2.36,.86,2.68,.49,2.17,'c76d70')
for(let i=0;i<5;i++){let z=2.45-i*.26; tube([[-1.19,2.13,z-.3],[0,1.99+.014*(4-i)**2,z],[1.19,2.13,z-.3]],.077,'df8883')}
add('Soft palate','The flexible back of the roof rises during swallowing to help keep food out of the nose.',1)
oval(0,1.95,-1.35,2.68,.51,1.49,'bb555e',-.39)
for(let s of [-1,1])tube([[s*1.32,1.63,-1.77],[s*1.93,1.2,-2],[s*2.1,.28,-2.35],[s*2.08,-.97,-2.18]],.29,'ae4a53')
add('Uvula','This small projection hangs from the soft palate at the back of the mouth.',1)
oval(0,.99,-2.29,.206,.62,.25,'d36467')
for(let s of [-1,1]){
 add((s<0?'Right':'Left')+' palatine tonsil','This patch of immune tissue helps detect germs entering through the mouth.',1)
 oval(s*1.9,.1,-2.26,.37,.76,.48,'b84255')}
add('Tongue','This muscular organ moves food during chewing, helps you swallow and shapes speech. Its surface has small bumps called papillae.',-1)
oval(0,-1.56,-.22,2.09,.83,2.64,'ce626b',.14)
for(let i=0;i<220;i++){
 let a=i*2.4,r=.9*Math.sqrt(i/220),x=2.09*r*cos(a),y=.83*Math.sqrt(1-r*r),z=2.64*r*sin(a)
 let g=new T.SphereGeometry(.055,7,5).translate(x,y,z).rotateX(.14).translate(0,-1.56,-.22)
 put(g,'ee9390')}
