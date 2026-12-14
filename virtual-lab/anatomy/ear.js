import * as T from './heart/lib/three.module.min.js'
import {parts,V} from './body.js'
export const ears={}
const {sin,cos,PI}=Math
for(const side of ['Right','Left']){
 const group=ears[side]=[]
 let p
 function add(label,text,zone='Middle ear'){
  let name=side+' '+label,old=parts.find(x=>x.name===name)
  p={name,text,zone,id:old?.id??parts.length+1,sys:7,ear:side,geo:[],show:false}
  if(!old)parts.push(p)
  group.push(p)
 }
 function put(g,c){
  if(side==='Left'){
   g.scale(-1,1,1)
   let a=g.index.array
   for(let i=0;i<a.length;i+=3)[a[i],a[i+1]]=[a[i+1],a[i]]
  }
  p.geo.push([g,c])
 }
 function ball(x,y,z,a,b,d,col,t=0){put(new T.SphereGeometry(1,32,22).scale(a,b,d).rotateZ(t).translate(x,y,z),col)}
 function tube(pts,r,col,n=40){put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)),n,r,12),col)}
 const bone='f6d6a1',aqua='4dc3ba',nerve='f9ba46'
 add('outer ear','The pinna collects sound waves and guides them into the ear canal. Its folds also help us tell where sounds come from.','Outer ear')
 ball(-7,.25,-.56,1.91,3.64,.91,'c9785b',-.12)
 ball(-7.1,.3,.05,1.23,2.5,.48,'a95043',-.15)
 ball(-7.49,-2.75,0,.96,1.08,.61,'d98c6c')
 tube([[-5.85,1.18,.58],[-5.42,2.56,.32],[-6.14,3.6,.29],[-7.77,3.47,.14],[-8.55,2.18,.17],[-8.62,.49,.22],[-8.31,-1.67,.26],[-7.65,-2.93,.19]],.33,'e59a79')
 tube([[-7.56,-1.97,.56],[-7.91,-.56,.58],[-7.51,1.5,.48],[-6.25,2.25,.57]],.235,'e29270')
 tube([[-7.56,1.42,.47],[-7.84,2.06,.47],[-7.65,2.67,.45]],.17,'e99d80')
 ball(-6.26,-1.25,.43,.58,.86,.48,'dd8567',-.3)
 add('ear canal','Waves travel through air in this passage to the eardrum. The front wall has been removed here.','Outer ear')
 for(let i=0;i<=1;i++){
  let path=[]
  for(let j=0;j<=36;j++){let u=j/36;path.push([-6.9+5.55*u,.26*sin(u*5.4)+(i?1:-1)*(.79-.11*u),.69-.62*u])}
  tube(path,.23,'e1957b',64)}
 for(let j=0;j<10;j++)tube([[-6.83,.61,.31],[-4.66,.88,-.4],[-2.9,.45,-.45],[-1.43,.32,-.51]].map(([x,y,z])=>[x,y-j*.12,z-.36*sin(j/9*PI)]),.12,'803644')
 add('eardrum','Air pressure changes make this thin membrane vibrate. It moves the handle of the malleus.')
 ball(-1.28,-.17,.15,.14,1.06,.91,'b7cddd',-.26)
 add('malleus','The hammer is attached to the eardrum. It rocks against the next bone, the incus.')
 ball(-.91,1.3,.26,.44,.5,.44,bone)
 tube([[-.9,1.35,.27],[-1.04,.65,.36],[-1.22,.1,.55],[-1.39,-.58,.61]],.15,bone)
 add('incus','The anvil passes vibration from the malleus to the stapes.')
 ball(-.15,1.35,.29,.5,.38,.37,'efbd83')
 tube([[-.35,1.41,.28],[.32,1.48,.26],[.84,1.69,.21]],.18,'efbd83')
 tube([[.06,1.34,.3],[.28,.73,.36],[.47,.18,.44],[.75,.09,.45]],.15,'efbd83')
 add('stapes','The stirrup moves its small footplate against the oval window.')
 ball(.84,.1,.43,.19,.18,.18,bone)
 for(let s of [-1,1])tube([[.84,.1,.43],[1.16,.1+s*.25,.42],[1.6,.1+s*.27,.4]],.076,bone)
 ball(1.61,.09,.4,.084,.38,.33,bone)
 add('oval window','As the stapes pushes here, pressure waves enter the fluid of the inner ear.')
 ball(1.76,.1,.26,.11,.48,.47,'9fe1da')
 add('cochlea','Fluid motion moves a membrane inside this spiral. Tiny sensory hair cells turn that motion into electrical signals.','Inner ear')
 let spiral=[]
 for(let i=0;i<=150;i++){let a=i/150*PI*4.86+PI,r=1.59-i/150*1.5;spiral.push([3.91+r*cos(a),-1.32+r*sin(a),.07+i*.008])}
 tube([[2.61,.09,-.22],[2.37,-.57,-.1],spiral[0]],.41,'63bade')
 tube(spiral,.355,'65bfe4',200)
 add('cochlear nerve','This hearing branch of the eighth cranial nerve carries signals towards the brain, where sound is interpreted.','Inner ear')
 for(let i=-2;i<=2;i++)tube([[4,-1.31+i*.17,-.4],[5.6,-.8+i*.13,-.65],[7,-.26+i*.14,-.44],[8.82,-.1+i*.14,-.21]],.11,i%2?nerve:'ffda7d')
 add('round window','This flexible membrane moves as the oval window moves, allowing fluid inside the cochlea to shift.')
 ball(2.03,-.97,.38,.22,.32,.26,'ef98a1')
 add('Eustachian tube','This passage connects the middle ear to the back of the nose. It helps balance air pressure across the eardrum.')
 tube([[-1.41,-1.05,-.23],[-.86,-1.03,-.34],[-.48,-1.1,-.45]],.19,'df8270')
 tube([[.72,-1.09,-.45],[1.31,-1.18,-.51],[1.95,-1.22,-.39]],.19,'df8270')
 for(let s of [-1,1])tube([[.12+s*.6,-1.09,-.45],[.55+s*.43,-2.02,-.36],[1.28+s*.36,-3.35,-.32],[2.18+s*.54,-4.74,-.4]],.19,'df8270')
 add('vestibule','This central chamber contains the utricle and saccule, which help detect head tilt and straight-line motion.','Balance')
 ball(2.68,.47,-.2,.94,.85,.85,aqua)
 for(let [name,u,v] of [['anterior',[1.05,0,.86],[0,2.94,0]],['posterior',[1.92,0,-.68],[.93,2.29,.15]],['lateral',[1.66,.28,.17],[1.55,.44,1.34]]]){
  add(name+' semicircular canal','This loop helps sense head rotation. The three canals point in different planes and work together for balance.','Balance')
  let path=[]
  for(let i=0;i<=60;i++){
   let a=i/60*PI*2
   path.push([2.71,.79,-.28].map((x,j)=>x+u[j]*sin(a)+v[j]*(1-cos(a))*.62))}
  tube(path,.205,aqua,90)
  ball(...path[4],.32,.32,.31,'7dddd0')}
 add('vestibular nerve','This branch carries balance information from the inner ear towards the brain.','Balance')
 for(let i=-1;i<=1;i++)tube([[2.78,.58,-.87],[4.7,1.04+i*.15,-1.51],[6.2,.82+i*.15,-.75],[8.82,.55+i*.15,-.21]],.114,nerve)
}
