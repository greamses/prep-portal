import {parts,areas,regions,bones,muscles,group,rod,tube,egg} from './body.js'
export const feet={}
for(const side of ['Right','Left']){
 const region=side+' foot', sign=side==='Left'?1:-1
 const P=([x,y,z])=>[sign*x,y,z]
 const list=feet[side]=[...regions[region],...areas[region],parts.find(p=>p.name===side+' Achilles tendon')]
 for(const p of list){
  p.foot=side
  p.footLayer=p.sys===1?'Bones':p.bundle?'Muscles':'Tendons'
 }
 function add(layer,name,text,q){
  const bone=layer==='Bones',muscle=layer==='Muscles'
  const p={...q,id:parts.length+1,sys:bone?1:2,foot:side,region,footLayer:layer,name:side+' '+name,text,show:true,mode:bone?'bone':muscle?'muscle':'collagen'}
  parts.push(p);list.push(p)
  if(bone){bones.push(p);regions[region].push(p)}
  else {muscles.push(p);areas[region].push(p)}
 }
 function belly(name,a,b,w,text){
  const q=group()
  q.bundle=[P(a),P(b),w]
  rod(...q.bundle,'ba453d',.66,10)
  add('Muscles',name,text,q)
 }
 function cord(name,path,text,r=.12){
  const q=group()
  tube(path.map(P),r,'f2d8ad',7,path.length*3)
  add('Tendons',name+' tendon',text,q)
 }
 function strap(name,a,b,w,text,layer='Ligaments'){
  const q=group()
  rod(P(a),P(b),w,layer==='Ligaments'?'70bcb7':'93bada',.49,10)
  add(layer,name,text,q)
 }
 for(const [key,x] of [['medial',5.52],['lateral',6.4]]){
  const q=group()
  egg(P([x,1.04,12.38]),[.37,.42,.56],'ead6b8')
  add('Bones',key+' sesamoid of the big toe','A small bone inside a tendon under the big toe joint. It helps the tendon slide as you push off.',q)
 }
 belly('quadratus plantae',[10.4,1.28,-2],[9.4,1.55,7.85],1.02,'Helps the long toe flexor pull more directly towards the heel.')
 belly('flexor hallucis brevis',[8.8,1.98,4.7],[6,1.09,12.45],.82,'Bends the big toe where it meets the foot.')
 belly('extensor hallucis brevis',[11.29,4.25,.22],[6.1,2.8,12.95],.68,'Lifts the big toe at its base.')
 belly('flexor digiti minimi brevis of foot',[12.96,1.82,6.15],[13.66,1.1,11.7],.51,'Bends the little toe at its base.')
 belly('adductor hallucis • oblique head',[10.42,1.75,6.04],[6.44,1.19,12.8],.71,'Pulls the big toe towards the second toe.')
 belly('adductor hallucis • transverse head',[13.19,1.13,10.95],[6.43,1.19,12.8],.47,'Runs across the forefoot and helps draw the big toe inward.')
 for(let j=0;j<5;j++){
  const x=5.94+j*1.9,z=12.6-.35*j,end=17.6-.74*j,name=j?'toe '+(j+1):'big toe'
  if(j){
   belly('lumbrical '+j+' of foot',[8.16+.99*j,1.06,7.12],[x-.51,1.71,z+.87],.29,'Helps bend the base of '+name+' while extending the joints farther along it.')
   belly('dorsal interosseous '+j+' of foot',[6.27+j*1.4,2.85,6.7],[j===1?7.31:x-1.4,2.23,z+.9],.55,'Spreads the toes relative to the second toe.')
   if(j>1)belly('plantar interosseous '+(j-1)+' of foot',[x-.77,1.83,7.1],[x-.46,1.7,z+.62],.38,'Draws '+name+' towards the second toe.')
   cord('flexor digitorum longus • '+name,[[7.3,9,-1.2],[7.1,5,-1.8],[7.48,2.26,1.2],[8+j*.55,1.03,6.5],[x,.86,z],[x,.69,end-.45]],'Bends the tip of '+name+'.')
   cord('flexor digitorum brevis • '+name,[[9.58+.38*j,.45,9.9],[x,.48,z],[x,.6,z+(end-z)*.59]],'Bends the middle joint of '+name+'.',.108)
   cord('extensor digitorum longus • '+name,[[10+j*.38,9,2.7],[10.3+j*.31,6,3.7],[9+j*.75,4.36,7],[x,2.99,z],[x,1.88,end-.41]],'Lifts '+name+' from above.')
   if(j<4)cord('extensor digitorum brevis • '+name,[[10+j*.44,3.98,9],[x+.45,2.91,z],[x,2.51,z+1.14]],'Joins the longer extensor tendon to lift '+name+'.',.1)
  }
  strap('plantar plate • '+name,[x,.85,z-.56],[x,.85,z+.75],.49,'Supports the underside of the joint where the toe meets the foot.','Joint supports')
  for(const [label,offset] of [['medial',-.64],['lateral',.64]])
   strap(label+' collateral ligament • '+name+' base',[x+offset,2,z-.54],[x+offset,1.54,z+.81],.167,'Steadies the side of the joint at the base of the toe.','Joint supports')
 }
 for(const [name,path,text] of [
 ['flexor hallucis longus',[[8.4,10,-2.1],[7.3,5,-2.7],[7.6,1.85,.6],[7,.92,7],[5.95,.56,12.49],[5.94,.56,16.89]],'Bends the big toe during push-off.'],
 ['extensor hallucis longus',[[9.3,10,2.4],[8.6,6,3.4],[7.44,4.42,7],[6,3,12.5],[5.94,2.01,17.1]],'Lifts the big toe.'],
 ['tibialis anterior',[[8,10,2.55],[7.58,6,3.16],[6.42,3.32,5.98],[6.82,2.37,7.1]],'Helps lift the front of the foot.'],
 ['tibialis posterior',[[7,10,-1],[6.46,5,-1.41],[6.95,3.44,1],[7.5,3,3.55]],'Supports the inside arch. The model shows its main attachment.'],
 ['fibularis longus',[[12.26,10,-1.19],[12.38,5,-1.8],[12.78,2,1.88],[12.05,1.07,4],[7.25,1.85,6.85]],'Passes under the sole towards the base of the first metatarsal.'],
 ['fibularis brevis',[[11.96,10,-1],[12.29,5,-1.47],[13.26,2.57,1.56],[13.04,2.27,6.65]],'Pulls on the outer edge of the foot.'],
 ['fibularis tertius',[[12.42,9,1.1],[12.26,5,2.26],[12.87,3.46,6.79]],'Helps lift the foot and turn the sole outwards. Its size varies.']
 ])cord(name,path,text,.18)
 for(const [name,a,b,w,text] of [
 ['anterior talofibular',[11.96,5.4,.1],[10.8,5,1.71],.37,'Links the outer ankle to the front of the talus.'],
 ['posterior talofibular',[11.86,5.4,-.7],[9.82,4.8,-2.06],.31,'Links the outer ankle to the back of the talus.'],
 ['calcaneofibular',[12.08,5,-.48],[11.64,2.32,-2.16],.35,'Connects the outer ankle to the heel bone.'],
 ['deltoid • tibionavicular',[6.55,5.85,.62],[7.66,3.22,3.69],.49,'Supports the inner ankle towards the navicular.'],
 ['deltoid • tibiocalcaneal',[6.65,5.91,.13],[7.91,2.61,-.65],.44,'Connects the inner ankle to the heel.'],
 ['deltoid • posterior tibiotalar',[6.78,5.9,-.45],[8.17,4.59,-1.67],.38,'Supports the inner side of the talus.'],
 ['anterior inferior tibiofibular',[9.71,7.15,1.69],[11.73,5.93,.75],.38,'Helps hold the lower leg bones together above the ankle.'],
 ['posterior inferior tibiofibular',[9.54,7.02,-1.42],[11.69,5.83,-1.2],.36,'Supports the back of the joint between the lower leg bones.'],
 ['spring',[8.22,2.08,-.34],[8.22,2.46,3.67],.62,'Supports the head of the talus and the inner arch.'],
 ['long plantar',[10.44,1,-2.39],[11.28,1.32,7.36],.83,'Supports the outer arch along the sole.'],
 ['short plantar',[10.89,1.66,-.02],[11.59,1.65,3.62],.54,'Links the heel bone and cuboid.'],
 ['Lisfranc',[7.62,3.19,5.84],[8.57,2.8,7.33],.29,'Helps stabilise the middle of the foot.']
 ])strap(name+' ligament',a,b,w,text)
 const sheet=group()
 for(let j=0;j<5;j++)for(let k=-1;k<=1;k++)
  tube([[9.7+j*.13,.1,-2.88],[9.45+j*.42,-.33,3.13],[7.48+j*1.21+k*.15,-.32,8],[5.94+1.9*j+k*.19,.34,12.6-.35*j]].map(P),.122,'edcc9e',6,14)
 add('Fascia','plantar aponeurosis','The strong central part of the plantar fascia spreads from the heel towards the toes and helps support the arch.',sheet)
}

// Short sections for orientation in the ankle study only. These are existing leg bones.
export function ankleContext(side){
 const s=side==='Left'?1:-1
 return ['tibia','fibula'].map((name,i)=>{
  const source=parts.find(p=>p.name===side+' '+name)
  const q=group(),x=i?11.63:8.48,y=i?5.36:6.59
  tube([[x*s,11,0],[x*s,8,0],[x*s,y,0]],i?.72:1.55,'dfcca9',14,5)
  egg([x*s,11,0],i?[.72,.08,.72]:[1.55,.1,1.55],"d2af89")
  egg([x*s,y,0],i?[.97,1.21,1.04]:[2.04,1.41,1.86],'dfcca9')
  if(!i)egg([6.95*s,5.99,0],[.77,1.26,1.08],'dfcca9')
  return {...source,geo:q.geo,footLayer:'Context'}
 })
}
export function studyPart(p){
 if(!p.name.endsWith('Achilles tendon'))return p
 const s=p.foot==='Left'?1:-1,q=group()
 tube([[10*s,11,-3.38],[10*s,7,-3.77],[10*s,4,-4.3]],.97,'ead7b5',14,10)
 egg([10*s,11,-3.38],[.97,.12,.97],'ead7b5')
 return {...p,geo:q.geo}
}
