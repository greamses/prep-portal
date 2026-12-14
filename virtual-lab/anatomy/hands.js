// Coordinates follow the atlas metacarpals, in centimetres, palm facing forward.
import * as T from './heart/lib/three.module.min.js'
import {parts,regions,areas,muscles,group,rod,tube} from './body.js'
export const hands={}
for(const side of ['Right','Left']){
 const sign=side==='Right'?-1:1,region=side+' hand'
 const point=([x,y,z])=>[sign*x,y,z]
 const hand=hands[side]=[...regions[region],...areas[region]]
 for(const p of hand){p.hand=side;p.layer=p.sys===1?'Bones':'Muscles'}
 function add(name,text,layer,q){
  const p={...q,id:parts.length+1,sys:2,hand:side,region,layer,name:side+' '+name,text,show:true,mode:layer==='Muscles'?'muscle':'collagen'}
  parts.push(p);hand.push(p);areas[region].push(p);muscles.push(p)
 }
 function muscle(name,a,b,r,text){
  const q=group()
  q.bundle=[point(a),point(b),r]
  rod(...q.bundle,'bc4840',.72,9)
  add(name,text,'Muscles',q)
 }
 function tendon(name,points,text,r=.125){
  const q=group()
  for(const path of points)tube(path.map(point),r,'ebd6af',6,path.length*2)
  add(name,text,'Tendons',q)
 }
 function band(name,a,b,w,text){
  const q=group()
  rod(point(a),point(b),w,'8ccac5',.25,10)
  add(name,text,'Bands',q)
 }
 muscle('flexor pollicis brevis',[31.1,81.7,3.8],[36.3,75.8,3.1],.79,'Bends the thumb at its knuckle.')
 muscle('adductor pollicis',[29.4,78.1,2.9],[35.9,75.7,2.6],1.22,'Draws the thumb towards the palm for a firm pinch.')
 muscle('flexor digiti minimi brevis of hand',[27,81.7,3.2],[26.5,74.1,2.8],.58,'Bends the little finger at the knuckle.')
 muscle('opponens digiti minimi',[26.8,81.7,2.6],[25.87,75,2.3],.55,'Turns the little finger side of the palm inward to cup the hand.')
 muscle('palmaris brevis',[28,79.4,4.05],[25.35,78.5,3.65],.64,'Wrinkles the skin at the little finger edge of the palm.')
 const digits=['index finger','middle finger','ring finger','little finger']
 for(let i=0;i<4;i++){
  const x=31.04-1.59*i,tip=[66,65,66.3,68.1][i],dx=.27-.17*i
  const at=(t,z,offset=0)=>[x+t*dx+offset,74.4+t*(tip-74.4),z+.6*t]
  const d=digits[i],w=29.8-i*.56
  muscle('lumbrical '+(i+1)+' of hand',[x+.22,79.1-i*.18,3.35],at(.19,2.2,.58),.285,'Helps bend the '+d+' at the knuckle while straightening its other joints.')
  const insert=[31.6,29.97,28.9,27.3][i]
  muscle('dorsal interosseous '+(i+1)+' of hand',[[32.2,30.24,28.65,27.06][i],80.75,1.65],[insert,73.78,1.89],i?.58:.95,'Helps spread the fingers apart. The middle finger can move to either side.')
  if(i!==1)muscle('palmar interosseous '+(i===0?1:i)+' of hand',[x+(i?.45:-.45),80,2.56],at(.08,2.35,i?.48:-.48),.32,'Pulls the '+d+' towards the middle finger.')
  tendon('flexor digitorum profundus tendon • '+d,[[[w,86,3],[w,82,3.19],[x,77,3],at(0,2.84),at(.44,2.68),at(.76,2.65),at(.85,2.44)]],'Bends the last joint of the '+d+'.')
  const path=[[w,86,3.73],[w,82,3.65],[x,77,3.52],at(0,3.14),at(.26,2.99)]
  tendon('flexor digitorum superficialis tendon • '+d,[path, ...[-1,1].map(s=>[path.at(-1),at(.39,2.77,s*.24),at(.59,2.37,s*.32)])],'Splits around the deeper tendon and bends the middle joint.',.112)
  tendon('extensor digitorum tendon • '+d,[[[29-i*.47,86,.39],[29-i*.47,81,.72],[x,77,1.21],at(0,1.25),at(.43,1.33),at(.81,1.47)]],'Helps straighten the '+d+'. The thin sheet at the knuckle is simplified.')
  if(i===0||i===3)tendon(i?'extensor digiti minimi tendon':'extensor indicis tendon',[[[i?26.5:29.7,86,.65],[i?26.5:29.7,81,.74],[x-.27,77,1.26],at(.12,1.33,-.23)]],'Helps this finger straighten independently.')
  for(const [j,t] of [0,.22,.45,.61,.78].entries()){
   const q=group(),a=at(t,2.37),width=[.23,.52,.15,.31,.115][j]
   const g=new T.CylinderGeometry(.64,.64,width*2,14,1,true,-Math.PI/2,Math.PI)
   g.scale(1,1,1.4).translate(...point(a))
   q.geo.push([g,'86c8c3'])
   add('A'+(j+1)+' pulley • '+d,'A short band that holds the bending tendons close to the finger as it curls.','Bands',q)
  }
 }
 tendon('flexor pollicis longus tendon',[[[30.8,86,3.35],[31,82,3.65],[34,78,3.58],[36.2,76,3.15],[37.3,73,3.09]]],'Bends the tip of the thumb.',.17)
 tendon('extensor pollicis longus tendon',[[[29,86,.61],[29.5,83,.62],[34.2,78,1.14],[36.2,76,1.36],[37.3,73,1.91]]],'Straightens the last thumb joint.')
 tendon('extensor pollicis brevis tendon',[[[31.8,86,1.44],[32.1,82,1.15],[35.1,77.9,1.48],[36.7,75.4,1.74]]],'Straightens the thumb at the knuckle.')
 tendon('abductor pollicis longus tendon',[[[32,86,1.95],[32.28,83,1.83],[32.9,80.7,2.07]]],'Pulls the thumb away from the hand.',.18)
 band('flexor retinaculum',[26.1,82.77,3.91],[31.47,82.69,4.1],.98,'Forms the roof of the carpal tunnel over the bending tendons.')
 band('extensor retinaculum',[25.97,83.23,.19],[31.8,84.08,.1],.9,'Holds the straightening tendons near the back of the wrist.')
}
