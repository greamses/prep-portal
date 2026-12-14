import * as T from './heart/lib/three.module.min.js'
import {unpack} from './render.js'
export const systems=['Whole body','Skeleton','Muscles','Circulation','Respiration','Digestion','Nervous','Senses','Urinary','Endocrine','Lymphatic','Reproductive','Skin']
export const colors='64e7d0 e9d5b4 c95043 e33e50 d98689 ed996f fac764 78bad8 c36a9b f4aa46 73c88a e796ac d09169'.split(' ')
export const parts=[],V=p=>new T.Vector3(...p)
const {sin,cos,PI}=Math
let p
function start(sys,name,text,mode='cells',show=true){p={id:parts.length+1,sys,name,text,mode,show,geo:[]};parts.push(p);return p}
export function group(){return p={geo:[],id:1000,sys:2}}
function put(g,c){p.geo.push([g,c||colors[p.sys]])}
export function egg(a,r,c,t=0,n=14){let g=new T.SphereGeometry(1,n,Math.max(5,n*.68));g.scale(...r);g.rotateZ(t);g.translate(...a);put(g,c)}
export function rod(a,b,r,c,d=1,n=12){
let v=V(b).sub(V(a)),m=V(a).addScaledVector(v,.5),g=new T.SphereGeometry(1,n,n)
g.scale(r,v.length()*.54,r*d);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V([0,1,0]),v.normalize()));g.translate(...m.toArray());put(g,c)}
export function tube(a,r,c,n=9,l=a.length*3){put(new T.TubeGeometry(new T.CatmullRomCurve3(a.map(V)),l,r,n),c)}
const bone='f2dfbf',blue='457ad1',gold='ffcf75'
function organ(sys,name,txt,a,r,c,t=0,mode='cells',show=true){start(sys,name,txt,mode,show);egg(a,r,c,t,22)}
function path(sys,name,txt,a,r,c,mode='tube',show=true){start(sys,name,txt,mode,show);tube(a,r,c)}
function skull(name,desc){start(1,name,desc,'bone',false)}
function plate(name,desc,l,r,t,b,c){
skull(name,desc)
for(let d of [1,.94]){
let g=new T.SphereGeometry(1,32,20,PI/2+l,r-l,t,b-t)
g.scale(7.95*d,9.45*d,9.45*d);g.translate(0,169.8,-.83);put(g,c)}
}
plate('Frontal bone','Forms the forehead and part of the roof of each eye socket.',-.89,.89,0,1.8,'efd8b5')
plate('Occipital bone','Protects the back of the brain and joins the top of the spine.',2.42,2*PI-2.42,0,2.92,'ceb391')
skull('Sphenoid','A central bone that helps form the base of the skull and the eye sockets.')
egg([0,165,2],[2,1.6,2])
for(let s of [-1,1])rod([0,165,2],[6*s,166,4],1.38)
skull('Ethmoid','A thin bone between the eyes that helps form the nasal cavity.')
egg([0,165,6],[1.04,2,1.37])
skull('Vomer','Forms the lower back portion of the wall between the nasal passages.')
egg([0,162.4,6],[.23,1.85,2.15])
path(1,'Hyoid','A suspended U-shaped bone supporting the tongue during swallowing.',[[-2,154,3],[-1.4,153.4,5],[0,153.3,5.4],[1.4,153.4,5],[2,154,3]],.34,bone,'bone',false)
path(1,'Coccyx','The tailbone provides attachment points for pelvic floor muscles.',[[0,92,-5],[0,90,-4],[0,88.7,-2.6]],.91,bone,'bone',false)
for(let s of [-1,1]){
let S=s<0?'Right ':'Left ',P=(x,y,z)=>[x*s,y,z],B=(n,t)=>skull(S+n,t)
let l=s<0?-2.42:.89,r=s<0?-.89:2.42
plate(S+'parietal bone','Protects the top and side of the brain.',l,r,0,1.56,'f8e7cc')
plate(S+'temporal bone','Houses parts of the ear and helps form the jaw joint.',l,r,1.56,2.42,'d9bc94')
egg(P(6,162.9,-1),[1,1.84,1.2])
tube([P(7.35,165,-.5),P(7.18,164,3.5),P(5.7,164,6)],.53)
B('zygomatic bone','The cheekbone forms the outer rim of the eye socket.')
egg(P(5.36,163.3,6),[1.66,1.44,1.55])
rod(P(6,163,6),P(5.75,167.4,5.53),.76)
B('maxilla','Supports the upper teeth and forms part of the hard palate.')
egg(P(2.35,160.98,6.6),[2.74,1.57,2.36])
rod(P(1,161,7),P(1.23,166,7.4),.62)
rod(P(1,163,7),P(5.65,163,6.5),.72)
egg(P(1.78,160.3,5),[1.98,.45,2.2])
B('palatine bone','Forms the back of the hard roof of the mouth.')
egg(P(1.36,160.55,2.92),[1.44,.38,1.5]);rod(P(2.5,160.6,3),P(2.5,163.6,3),.53)
B('nasal bone','Forms part of the hard bridge of the nose.')
rod(P(.56,167,8),P(.63,164,9.7),.69)
B('lacrimal bone','Small bone beside the tear drainage channel in the eye socket.')
egg(P(1.49,165,6.55),[.29,.88,.59])
B('inferior nasal concha','Curved bone that increases the area inside the nose where air is warmed.')
tube([P(.81,162.36,7),P(1.15,162.74,5.45),P(.82,162.42,4)],.36)
B('malleus','The hammer receives vibrations from the eardrum.')
egg(P(6.8,165,0),[.17,.18,.16]);rod(P(6.8,165,0),P(7,164.36,.1),.078)
B('incus','The anvil carries vibrations from the hammer to the stirrup.')
egg(P(6.54,165,-.1),[.16,.15,.15]);rod(P(6.55,165,-.1),P(6.36,164.54,.06),.075)
B('stapes','The stirrup passes vibrations to the oval window of the inner ear.')
for(let k of [-1,1])tube([P(6.36,164.54,.06),P(6.2,164.54,.06+.11*k),P(6.05,164.54,.06+.09*k)],.024)
egg(P(6.05,164.54,.06),[.029,.078,.15])
}
path(1,'Mandible','Your lower jaw moves as you speak and chew.',[[-6,163,2],[-5.5,158.7,5],[0,156.9,8],[5.5,158.7,5],[6,163,2]],1.15,bone,'bone')
for(let i=-6;i<=6;i++)for(let j=0;j<2;j++)organ(5,(j?'Upper':'Lower')+' tooth sample '+(i+7),'Teeth break food into smaller pieces. This row shows a selection of teeth.',[i*.79,158.66+j*1.17,8.5-i*i*.064],[.42,.63,.5],'fff6da')
for(let i=0;i<24;i++){
let y=i<7?156-i*1.5:i<19?145-(i-7)*2.45:115.5-(i-19)*3.17,z=-4.65-2.6*sin((i-5)*.21),r=i<7?1.53:i<19?2.1:2.82
start(1,'Vertebra '+(i<7?'C'+(i+1):i<19?'T'+(i-6):'L'+(i-18)),'This bone supports the '+(i<7?'neck':i<19?'chest':'lower back')+' and helps protect the spinal canal.','bone')
egg([0,y,z],[r,r*.54,r]);rod([-r*1.92,y,z-.6],[r*1.92,y,z-.6],r*.63);rod([0,y,z],[0,y-1.23,z-3.7],r*.52)
if(i>1)egg([0,y+.66*r,z],[r*.92,.29,r],'a6caca')
}
organ(1,'Sternum','The breastbone connects to the ribs through cartilage.',[0,134,9],[1.62,10,1],bone,0,'bone',false);egg([0,143,8],[3,3,1])
organ(1,'Sacrum','This group of fused vertebrae connects the spine and pelvis.',[0,97,-5],[5,6,2.7],bone,0,'bone')
for(let s of [-1,1]){
let S=s<0?'Right ':'Left ',P=(x,y,z)=>[s*x,y,z],Q=a=>a.map(v=>P(...v))
function B(name,a,b,r,text,show=true){
path(1,S+name,text,[a,b],r,bone,'bone',show)
for(let e of [a,b])egg(e,[r*1.52,r*1.21,r*1.45],bone,0,8)}
for(let i=0;i<12;i++){
let w=8+8.2*sin((i+1)*.194),y=145-2.45*i
let a=[P(1.6,y,-6),P(6,y+.5,-8.6),P(w*.82,y-.4,-7.45),P(w,y-2,-.25)]
if(i<10)a.push(P(w*.82,y-4,5.8),P(w*.57,y-5.2,8.15))
path(1,S+'rib '+(i+1),i<7?'Its own cartilage joins the breastbone.':i<10?'Its cartilage connects to the rib above.':'This floating rib has a free front end.',a,.63,bone,'bone',false)
if(i<10)tube([a.at(-1),P(w*.35,y-5.47,9),P(i<7?1.1:4+(i-7)*1.4,i<7?y-4.3:y-2.1,9.22)],.51,'b2cecd')
path(6,S+'thoracic nerve T'+(i+1),'This spinal nerve carries signals to and from the trunk.',[P(0,y,-7),P(w*.65,y-1,-7),P(w,y-3,0),P(w*.8,y-5,6)],.23,gold,'nerve',false)
}
organ(1,S+'hip bone','The socket of the hip receives the head of the thigh bone.',P(9,96,-1),[6.42,8.4,2.8],bone,-s*.45,'bone')
tube(Q([[13,96,0],[10,89,1],[7,82,1],[3,84,5],[5,89,4],[10,89,1]]),1.8)
tube(Q([[10,89,1],[6,88,5],[.35,87,6]]),1.34)
organ(1,S+'scapula','The shoulder blade slides over the back of the ribs.',P(11.5,137,-8),[5.6,9,1.38],bone,-s*.41,'bone')
path(1,S+'clavicle','The collarbone links the shoulder and breastbone.',Q([[1,143,8],[7,144,8.7],[14,145,5],[19,144,1]]),.92,bone,'bone')
for(let [name,a,b,r,txt] of [
['humerus',[20,141,0],[24,111,0],1.76,'The upper arm bone joins the shoulder and elbow.'],
['radius',[25.5,110,.6],[30,85,2],1,'The radius is on the thumb side of the forearm.'],
['ulna',[23.1,110,-.5],[27.3,85,2],.97,'The ulna forms the point of the elbow.'],
['femur',[12,86,0],[8.9,48,1],2.34,'The thigh bone transfers weight from hip to knee.'],
['tibia',[8.2,44.6,.3],[8.8,6,0],1.88,'The shin bone carries much of your weight.'],
['fibula',[12.1,44,-.5],[11.2,5,-.3],.91,'This slender outer bone helps stabilise the ankle.']]){
start(1,S+name,txt,'bone',false)
let first=V(P(...a)),axis=V(P(...b)).sub(first),length=axis.length()
let broad=name==='tibia'||name==='ulna',narrow=name==='radius'
let profile=[[0,broad?1.6:narrow?.82:1.17],[.05,broad?1.57:1.08],[.15,.91],[.33,.76],[.57,.71],[.77,.8],[.91,1.05],[.97,broad?.98:1.43],[1,broad?.88:1.39]]
let g=new T.LatheGeometry(profile.map(([h,w])=>new T.Vector2(w*r,h*length)),20)
g.scale(1,1,.86)
g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V([0,1,0]),axis.normalize()))
g.translate(...first.toArray());put(g,bone)
for(let [h,w] of [profile[0],profile.at(-1)]){
let end=h?b:a
egg(P(...end),[r*w,r*.55,r*w*.86],'edd7b3')
if((name==='femur'&&h)||(name==='tibia'&&!h)||name==='humerus'&&h)
for(let k of [-1,1])egg(P(end[0]+k*r*.76,end[1],end[2]-.32*r),[r*.85,r*.74,r*1.06],bone)}
if(name==='humerus')egg(P(18.95,141.6,0),[2.25,2.4,2.17])
if(name==='femur'){tube([P(8.5,90,0),P(12,87,0)],1.86);egg(P(8.6,89.8,0),[2.44,2.44,2.44])}}
organ(1,S+'patella','The kneecap helps your thigh muscles straighten your leg.',P(9,46,3),[2.35,2.65,1.26],bone,0,'bone')
for(let j=0;j<8;j++)organ(1,S+'scaphoid lunate triquetrum pisiform trapezium trapezoid capitate hamate'.split(' ')[j],'Wrist bones distribute forces between palm and forearm. Arrangement is schematic.',P(31.35-j%4*1.51,83.57-Math.floor(j/4)*1.57,2),[.87,.88,.97],bone,0,'bone')
for(let j=0;j<7;j++)organ(1,S+['calcaneus','talus','navicular','cuboid','medial cuneiform','intermediate cuneiform','lateral cuneiform'][j],'These bones support the arch and help the foot carry weight.',P([9.8,9.75,8.6,12.1,7.2,9,10.7][j],[3,5,3.7,2.6,3,3,3][j],[-2,0,3,4,6.4,6.4,6.4][j]),j<2?[2.84,2.17,3.14]:[1.56,1.46,2.12],bone,0,'bone')
for(let j=0;j<5;j++){
let x=32.63-j*1.59,tip=[71.8,66,65,66.3,68.1][j],nx=j?x:36.2,fx=5.94+j*1.9
let A=P(x,81,2),F=P(nx,j?74.4:76,2.2),C=P(fx,2,12.6-.35*j)
B('metacarpal '+(j+1),A,F,.54,'This bone supports the palm.')
B('metatarsal '+(j+1),P(7+j*1.4,3,6.7),C,.68,'This foot bone helps spread weight as you walk.')
for(let k=0;k<(j?3:2);k++){
let t=j?[.45,.78,1][k]:k?1:.55
let D=P(nx+(j?.44-j*.17:1.6)*t,(j?74.4:76)*(1-t)+tip*t,2+.6*t)
let E=P(fx,1.32,12.6-.35*j+t*(5-j*.39)),level=k===0?'proximal':k===1&&j?'middle':'distal'
B(['thumb','index finger','middle finger','ring finger','little finger'][j]+' • '+level+' phalanx',F,D,.43,'Finger bones bend at joints to help you grip objects.')
B('toe '+(j+1)+' • '+level+' phalanx',C,E,j?.41:.57,'These bones help you balance and push off the ground.')
F=D;C=E}}
for(let [name,a,b,w,action,hide] of [
['masseter',[5.9,164,5],[5.6,158.8,4],1.6,'closes your jaw',1],
['temporalis',[7.1,172,1],[5.9,161,3],2.4,'helps close your jaw',1],
['zygomaticus major',[5.6,163,7],[2.5,160,9],.55,'lifts the corner of your mouth',1],
['buccinator',[5,161,5],[2.7,160,8],1.14,'keeps food between your teeth',1],
['digastric anterior belly',[1,157,7],[2,154,4],.6,'helps lift the hyoid when swallowing',1],
['sternohyoid',[1.3,144,7],[.9,153,5.6],.77,'lowers the hyoid',1],
['anterior scalene',[3,153,0],[6,144,3],1,'helps lift the first rib',1],
['splenius capitis',[1,140,-8],[5.7,162,-3],1.8,'turns the head towards the same side',1],
['levator scapulae',[3,155,-3],[9,145,-8],1.52,'lifts the shoulder blade',1],
['rhomboid minor',[0,146,-8],[7,142,-9],1.4,'draws the shoulder blade towards the spine',1],
['rhomboid major',[0,140,-9],[9,132,-9],3,'draws the shoulder blade towards the spine',1],
['supraspinatus',[7,143,-9],[20,142,-1],1.9,'helps start lifting your arm sideways',1],
['infraspinatus',[9,135,-10],[20,141,-2],3.28,'turns the upper arm outwards',1],
['teres minor',[14,134,-9],[20,140,-2],1.22,'turns the upper arm outwards',1],
['teres major',[12,129,-8],[21,136,1],1.85,'pulls the upper arm towards your body',1],
['subscapularis',[9,137,-6],[19,141,2],3.36,'turns the upper arm inwards',1],
['coracobrachialis',[17,142,2],[22,127,1],1.29,'helps bring the arm forward',1],
['pectoralis minor',[6,132,9],[17,143,4],2.51,'draws the shoulder blade forward and down',1],
['subclavius',[3,142,7],[11,144,7],.78,'helps steady the collarbone',1],
['internal oblique',[13,98,4],[5,119,9],4.13,'helps turn your trunk towards this side',1],
['transversus abdominis',[15,110,3],[1,110,8],5.3,'compresses the abdomen',1],
['quadratus lumborum',[7,101,-6],[8,118,-7],2.6,'bends your trunk sideways',1],
['longissimus thoracis',[3,98,-8],[5,144,-10],2.56,'helps straighten the spine',1],
['pronator teres',[22,111,2],[28,98,3],1.31,'turns your palm down',1],
['pronator quadratus',[27,87,3],[30,88,3],1.22,'turns your palm down',1],
['supinator',[25,111,-1],[26,103,1],1.56,'turns your palm up',1],
['flexor carpi radialis',[23,110,3],[30,82,4],1.42,'bends your wrist towards the thumb side'],
['flexor carpi ulnaris',[22,110,2],[26,83,3],1.25,'bends your wrist towards the little finger'],
['palmaris longus',[23,110,3],[28,81,4],.72,'tightens tissue in the palm',1],
['flexor digitorum superficialis',[24,110,2],[28,84,3],1.94,'bends the middle joints of the fingers',1],
['flexor digitorum profundus',[23,105,1],[28,84,2],1.53,'bends the fingertips',1],
['flexor pollicis longus',[27,103,2],[31,83,3],1,'bends the tip of your thumb',1],
['extensor digitorum',[25,111,-2],[28,83,0],1.62,'straightens the fingers'],
['extensor carpi ulnaris',[25,110,-1],[26,83,0],1.15,'extends the wrist towards the little finger'],
['extensor carpi radialis longus',[25,114,-1],[31,82,1],1.23,'extends the wrist towards the thumb'],
['extensor carpi radialis brevis',[26,111,-1],[29,82,0],1.12,'helps extend the wrist',1],
['abductor pollicis brevis',[31,82,3],[35,76,3],1.12,'moves the thumb away from the palm',1],
['opponens pollicis',[31,81,3],[34,77,3],.88,'brings the thumb across the palm',1],
['abductor digiti minimi of hand',[26,83,3],[26,74,3],.84,'moves the little finger outwards',1],
['iliacus',[12,100,1],[10,84,2],3.67,'helps lift your thigh',1],
['psoas major',[3,114,-2],[11,83,2],2.23,'bends the hip',1],
['gluteus medius',[10,103,-3],[14,86,-2],4.3,'keeps the pelvis level as you walk',1],
['gluteus minimus',[11,99,-2],[13,86,0],3,'moves the thigh outwards',1],
['piriformis',[3,96,-6],[13,87,-3],2.12,'helps rotate the thigh outwards with the hip straight',1],
['tensor fasciae latae',[14,97,2],[16,77,1],1.8,'tightens a band along the outer thigh',1],
['adductor longus',[3,87,5],[10,67,0],2.94,'draws your thigh towards the midline'],
['adductor brevis',[4,85,3],[11,74,0],2.18,'draws the thigh inwards',1],
['adductor magnus',[5,84,0],[7,49,-1],3.87,'draws the thigh inwards',1],
['gracilis',[3,85,4],[6,43,2],1.34,'draws the thigh inwards and bends the knee',1],
['pectineus',[5,89,4],[10,79,1],1.87,'helps lift the thigh',1],
['vastus intermedius',[12,82,2],[9,49,2],3.25,'straightens the knee',1],
['semimembranosus',[7,84,-2],[7,44,-1],2.96,'bends the knee and extends the hip',1],
['popliteus',[11,47,-2],[7,41,-1],1.45,'helps unlock the knee',1],
['fibularis brevis',[12,30,-1],[12,6,-1],1.35,'turns the sole outwards',1],
['tibialis posterior',[9,42,-1],[7,6,-1],1.82,'helps support the arch',1],
['extensor hallucis longus',[11,33,2],[8,6,3],1.01,'lifts your big toe',1],
['extensor digitorum longus',[12,43,2],[11,6,3],1.55,'lifts your four smaller toes',1],
['flexor hallucis longus',[11,35,-2],[8,6,-2],1.4,'bends your big toe',1],
['flexor digitorum longus',[8,37,-1],[7,6,-2],1.19,'bends your four smaller toes',1],
['abductor hallucis',[8,2,-2],[6,1,12],1.18,'moves the big toe away from the second toe',1],
['flexor digitorum brevis',[9,1,-2],[10,1,12],1.23,'helps curl the smaller toes',1],
['extensor digitorum brevis',[11,4,1],[10,4,12],1.14,'helps lift toes two to four',1],
['abductor digiti minimi of foot',[11,2,-2],[13,1,11],.92,'moves the little toe outwards',1],
['deltoid',[17,145,0],[23,130,1],5.83,'lifts your arm sideways'],
['biceps brachii',[20,137,2],[24,112,2.8],3.55,'bends your elbow'],
['triceps brachii',[20,139,-2],[24,111,-2],3.82,'straightens the elbow'],
['brachialis',[22,130,0],[25,110,1],3.01,'bends the elbow'],
['brachioradialis',[25,115,1],[30,86,2.6],2.83,'helps bend the elbow'],
['trapezius',[2,153,-5],[17,141,-5],4.5,'moves your shoulder blade'],
['sternocleidomastoid',[5.8,160,1],[1.4,144,6],1.65,'turns your head'],
['pectoralis major',[1,135,9],[20,140,4],7,'pulls your arm towards your chest',1],
['rectus abdominis',[3.7,124,9],[3.3,88,7],3.35,'bends your trunk forwards',1],
['external oblique',[14,124,4],[11,94,5],4.48,'helps twist your trunk',1],
['latissimus dorsi',[18,136,-5],[6,102,-7],7.1,'pulls the upper arm back'],
['gluteus maximus',[6,98,-5],[13,78,-5],7.27,'extends the hip'],
['rectus femoris',[11,92,3.67],[9,49,3.63],4.68,'helps straighten your knee'],
['vastus medialis',[8,82,2.3],[6.5,48,2],3.43,'extends the knee'],
['vastus lateralis',[14.4,88,1],[12.31,48,1],4.7,'extends the knee'],
['sartorius',[15,96,5],[5.15,46,3.2],1.48,'helps bend the hip and knee'],
['biceps femoris',[13,86,-3.3],[12,45,-2],4.33,'bends your knee'],
['semitendinosus',[7,85,-3.6],[7.51,46,-2],3.72,'bends your knee'],
['tibialis anterior',[10.4,44,2],[8,6,2.2],2.65,'lifts the front of your foot'],
['fibularis longus',[13,43,0],[11.6,7,0],2.1,'turns the sole outwards'],
['gastrocnemius',[9.46,46,-2.16],[9.4,14,-3],4.96,'raises the heel'],
['soleus',[8,40,-1],[8.5,6,-1.3],3.94,'helps keep you upright']]){
start(2,S+name,'This muscle '+action+'. Bundles of muscle fibres work together to produce force.','muscle',!hide)
let A=P(...a),D=P(...b),u=V(D).sub(V(A)).normalize().cross(V([0,0,1])).normalize()
rod(A,D,w,'aa3634',.81)
for(let j=-6;j<=6;j++){
let pts=[]
for(let k=0;k<=12;k++){
let t=k/12,h=Math.sqrt(1-((t-.5)*1.84)**2)
pts.push(V(A).lerp(V(D),t).addScaledVector(u,w*j/7*h).add(V([0,0,(a[2]<0?-1:1)*.8*w*h*Math.sqrt(1-(j/7)**2)])).toArray())}
tube(pts,w*.068,['d65043','e06b5b','b53933','c34a3d'][(j+6)%4],5,12)}
p.bundle=[A,D,w]}
for(let [name,a,b,txt] of [
['distal biceps tendon',[24,114,3],[25,106,1],'Connects the biceps to the radius.'],
['triceps tendon',[24,114,-2],[23,110,-1],'Connects the triceps to the ulna.'],
['quadriceps tendon',[9,52,4],[9,47,3],'Transfers force from the front thigh muscles to the kneecap.'],
['patellar ligament',[9,45,3],[8,41,2],'Links the kneecap to the tibia.']]){
start(2,S+name,txt,'collagen',false)
for(let i=-3;i<=3;i++)tube([a,b].map(([x,y,z])=>P(x+i*.26,y,z)),.16,'f5e3bf',6)}
path(2,S+'Achilles tendon','This tendon connects calf muscles to the heel.',Q([[9,21,-3],[10,10,-3.4],[10,4,-4.3]]),1.08,'ead7b5',"collagen")
organ(6,S+'cerebral hemisphere','Folds give the brain more surface area. These ridges illustrate that folding.',P(3.49,172,.45),[4.35,6.96,8.68],'d9887c',0,'nerve')
for(let j=0;j<14;j++){
let a=(j+.5)*PI/14,pts=[]
for(let i=0;i<=26;i++){let b=-1.52+i*.117,f=a+.052*sin(15*b+j);pts.push(P(3.55+4.23*cos(f),172+6.82*sin(f)*cos(b),.45+8.67*sin(f)*sin(b)))}
tube(pts,.72,'f3aa94',7,27)}
organ(6,S+'cerebellar hemisphere','The cerebellum helps coordinate movement and balance.',P(2.6,165,-5),[3.1,3.3,3.4],'ce887a',0,'nerve')
organ(7,S+'eye','The cornea and lens focus light onto the retina. The optic nerve carries signals to the brain.',P(3.23,165.6,8),[1.68,1.68,1.68],'efe6dc',0,'eye')
egg(P(3.23,165.6,9.41),[1.01,1.01,.44],'47899a');egg(P(3.23,165.6,9.82),[.53,.53,.18],'152238')
path(6,S+'optic nerve','Signals travel from the retina towards the brain.',Q([[3.23,165.6,7],[2,166,4],[.14,166,1]]),.36,gold,'nerve',false)
organ(7,S+'outer ear','Sound enters the ear canal here.',P(7,163.9,0),[1.6,3.1,1.45],'d78567')
tube(Q([[7.7,162,1],[8.5,165,.7],[7.5,166,1.44]]),.41,'ffc49b')
for(let type of [3,6,10]){
let blood=type===3,nerve=type===6,mode=blood?'blood':nerve?'nerve':'tube',c=blood?'eb404d':nerve?gold:'6bbd92',r=blood?.58:nerve?.411:.28
let txt=blood?'Arteries carry blood away from the heart.':nerve?'Nerves carry signals between the spinal cord and the body.':'Lymphatic vessels return extra tissue fluid to the bloodstream.'
if(blood){
function chain(names,points,vein=false){
names.split('|').forEach((name,i)=>path(3,S+name+(vein?' vein':' artery'),vein?'Blood travels through this vessel towards the heart.':'This vessel carries blood away from the heart towards the tissues.',points.slice(i,i+2),vein?.52:.49,vein?blue:c,'blood'))}
let arm=P(23,111,4.5),leg=P(9,43,-2)
chain('subclavian|axillary|brachial|radial',[s<0?[-1,144,3]:[2,142,3],P(15,143,4),P(20,133,5),arm,P(30,81,4)])
chain('ulnar',[arm,P(27,81,4)])
chain('common iliac|external iliac|femoral|popliteal|anterior tibial|dorsalis pedis',[[1,105,1],P(5,97,2),P(7,89,5),P(9,54,-1),leg,P(9,6,3),P(9,3,13)])
chain('posterior tibial',[leg,P(7,5,-1)])
chain('radial|brachial|axillary|subclavian',[P(31,81,3),P(24,111,4),P(22,132,5.77),P(16,143,5),P(4,145,4)],true)
chain('ulnar',[P(26,81,3),P(24,111,4)],true)
chain('anterior tibial|popliteal|femoral|external iliac|common iliac',[P(8,6,3),P(8,43,-2),P(8,54,-1),P(6,89,4),P(4,96,2),[-2,102,2]],true)
continue}
path(type,S+(blood?'upper limb arteries':nerve?'arm nerves':'upper limb lymphatics'),txt,Q([[1,144,3],[13,143,4],[19,139,4],[20,127,6],[23,111,4.5],[26,99,5],[28,84,4],[29,79,3]]),r,c,mode,blood)
path(type,S+(blood?'lower limb arteries':nerve?'sciatic nerve and branches':'lower limb lymphatics'),txt,Q([[1,nerve?97:106,nerve?-4:2],[7,91,nerve?-6:5],[8,77,nerve?-6:7],[7,61,nerve?-4:6],[9,47,-2],[11,38,nerve?-5:4],[10,18,3.5],[9,6,3],[9,3,13]]),r,c,mode,blood)
for(let j=0;j<5;j++)tube(Q([[9,4,7],[6+j*1.7,3,11],[6+j*1.7,2,16-j*.39]]),r*.31,c)
if(type===10)for(let a of [[15,138,4],[6,91,6],[4,154,5]])for(let i=0;i<6;i++)egg(P(a[0]+sin(i*2)*1.51,a[1]+cos(i)*2,a[2]),[.51,.98,.63],'83d7a1')}
path(3,S+'carotid artery','These arteries supply the head and neck.',Q([s<0?[1,144,3]:[2,142,3],[3.4,148,6],[4.8,158,5],[4.6,167,3]]),.54,null,'blood')
path(3,S+'jugular vein','These veins return blood from the head.',[P(5,164,3),P(5.66,154,4),P(4,145,4),[-3,142,4]],.73,blue,'blood')
organ(4,S+'lung','Air reaches tiny sacs called alveoli. Oxygen passes through thin walls into nearby blood.',P(9.12,133.3,1.1),[6.51,12.69,7.73],'db8c89',s*.157,'lung')
let g=p.geo[0][0],pos=g.attributes.position
for(let i=0;i<pos.count;i++){let y=pos.getY(i),x=pos.getX(i),z=pos.getZ(i),u=(y-133)/13;pos.setXYZ(i,x*(1-.166*u)+(s===1&&x<8?2.5*Math.exp(-((y-129)**2)/35):0),y,z*(1-.18*u))}
g.computeVertexNormals()
tube(Q([[4,134,5],[8,131,8.79],[13,128.5,7.68],[15.6,127,4]]),.13,'994e56')
if(s<0)tube(Q([[4,134,5],[9,134,8.49],[14,133,6]]),.12,'994e56')
path(4,S+'bronchial tree','The main bronchi divide into smaller airways inside the lungs. The enlarged branching model uses regular divisions to illustrate this.',Q([[0,139,4],[4,136,4],[9,133,1]]),1.04,'9ac9c7','airway',false);p.tree=s
organ(8,S+'kidney','Microscopic filtering units called nephrons help regulate water and salts and form urine.',P(6.5,s<0?113:115,-3.12),[3.58,5.95,3.09],'ab4652',-s*.22,'kidney',false)
path(8,S+'ureter','Muscles push urine from the kidney to the bladder.',Q([[5,114,-2],[4,107,-.8],[4.3,96,.4],[2.1,89,3]]),.37,'eabf81','tube',false)
organ(9,S+'adrenal gland','Adrenal glands release hormones involved in the stress response.',P(6.17,s<0?119:121,-3),[2.83,1.65,2.13],'f1b141',s*.2,'cells',false)
organ(9,S+'thyroid lobe','Thyroid hormones help set the rate at which the body uses energy.',P(2.1,151,6),[1.29,2.66,1.14],'df8549',s*.26)
organ(11,S+'ovary','Ovaries release egg cells and produce hormones.',P(6.5,93,2),[1.88,1.15,1.23],'d79789',s*.37,'cells',false)
path(11,S+'uterine tube','This tube can carry an egg towards the uterus.',Q([[2,94,1],[5,96,1],[8,95,1],[7.5,93.5,2]]),.37,'fdacac','tube',false)}
path(6,'Spinal cord','A bundle of nervous tissue connects the brain with spinal nerves.',[[0,166,-2],[0,155,-6],[0,136,-7.5],[0,114,-6]],.94,gold,'nerve')
path(4,'Trachea','Cartilage helps keep the windpipe open.',[[0,156,5],[0,146,5],[0,139,4]],1.62,'cbafa1')
for(let i=0;i<15;i++)egg([0,155-i*1.04,5],[1.78,.38,1.75],'dfded2')
path(3,"Brachiocephalic trunk","This branch supplies the right upper limb and part of the head and neck.",[[.2,139,6],[-1,144,3]],.76,null,"blood")
path(3,'Aorta','This large artery carries oxygen-rich blood from the left ventricle to the body.',[[1,131,8],[.2,139,6],[2,142,3],[4,139,0],[2,131,-1],[1,105,1]],1.51,null,'blood')
path(3,'Venae cavae','Two large veins return oxygen-poor blood to the right atrium.',[[-3,145,4],[-3,132,4],[-2,120,1],[-2,102,2]],1.29,blue,'blood')
path(3,'Pulmonary arteries','These arteries carry blood from the right ventricle towards the lungs.',[[-7,136,2],[0,136,5],[7,136,3]],1.12,blue,'blood')
organ(3,'Heart','Four chambers keep blood moving to the lungs and the rest of the body.',[2.7,130,7.7],[5.37,7.38,4.31],'be343d',.49,'heart')
path(5,'Oesophagus','Waves of muscle contraction push food towards the stomach.',[[0,160,2],[0,141,1],[1,126,1],[4,119,3]],1.31,'df967e','tube',false)
organ(5,'Liver','The liver processes nutrients and makes bile to help digest fats.',[-5.54,118.3,5.3],[10.84,5.23,5.68],'9e423f',.163)
organ(5,'Gallbladder','The gallbladder stores bile made by the liver.',[-5.7,114,6],[1.52,2.89,1.48],'8da64f',-.24,'tube',false)
path(5,'Stomach','The stomach mixes food with acid and enzymes.',[[4,120,4],[8,119,4],[9,115,4],[6,111,4],[1,112,4]],2.98,'e78e78')
organ(9,'Pancreas','The pancreas releases digestive enzymes and hormones including insulin.',[2,113,.4],[8.8,1.99,2.27],'e3ad5c',.205,'cells',false)
organ(10,'Spleen','The spleen filters blood and helps fight infection.',[13,118,-1],[2.78,5.2,3.6],'924663',.25,'cells',false)
organ(10,'Thymus','Developing T cells mature here.',[0,138,7],[3.3,4.25,1.45],'d68c79',0,'cells',false)
let loops=[]
for(let i=0;i<8;i++)for(let j=0;j<=9;j++)loops.push([(j*1.64-7.4)*(i%2?1:-1),109-i*2.21+.69*sin(j*.79+i),6.1+sin(j+i*.94)*1.44])
path(5,'Small intestine','Most nutrients enter the body through this lining. Tiny villi increase its surface area.',loops,1.12,'e59373','gut')
let colon=[[-9,96,6],[-11,102,6],[-11,110,6],[-8,112,7],[1,110,9],[10,112,7],[11,105,6],[10,96,5],[5,93,4],[0,91,1],[0,84,-1]]
path(5,'Large intestine','This wider tube absorbs water and helps form stool.',colon,1.88,'c87361')
for(let a of new T.CatmullRomCurve3(colon.map(V)).getSpacedPoints(38))egg(a.toArray(),[2.06,2.1,2.14],'dc8b71',0,10)
organ(8,'Urinary bladder','This stretchy muscular sac stores urine.',[0,88,5],[4.56,3.95,3.88],'d59679',0,'tube',false)
path(8,'Urethra','Urine leaves the bladder through the urethra.',[[0,87,5],[0,84,4],[0,81,4]],.46,'e9a287','tube',false)
organ(11,'Uterus','A muscular organ where a pregnancy can develop. This layer shows selected internal female structures.',[0,91,1],[3.9,4.62,2.92],'cf6875',0,'cells',false)
path(11,'Vaginal canal','This passage connects the cervix to the outside of the body.',[[0,88,1],[0,84,2],[0,80,2]],1.28,'cf7881','tube',false)
organ(9,'Pituitary gland','This gland releases hormones that regulate other glands.',[0,165,1],[.79,.56,.69],'e3a641',0,'cells',false)
organ(12,'Skin sample','The epidermis covers the dermis, which contains sensory endings and blood vessels. This enlarged sample is on the upper arm.',[23,130,6],[3.65,5.56,.84],'d19b71',.16,'skin',false)
export function heart(buf){
let m=unpack(buf),g=new T.BufferGeometry()
g.setAttribute('position',new T.BufferAttribute(m.xyz,3));g.setAttribute('normal',new T.BufferAttribute(m.norm,3));g.setIndex(new T.BufferAttribute(m.indices,1))
g.scale(2.5,2.5,2.5);g.translate(1.86,132.2,8.62);parts.find(p=>p.mode==='heart').geo=[[g,'be343d',m.color]]
}

export const bones=parts.filter(x=>x.sys===1)
export const regions={'Full skeleton':bones}
for(let b of bones){
let n=b.name,side=n.startsWith('Right')?'Right ':'Left '
let region=/malleus|incus|stapes/.test(n)?side+'middle ear':/Vertebra|Sacrum|Coccyx/.test(n)?'Spine':/rib |Sternum/.test(n)?'Rib cage':/scapula|clavicle|humerus|radius|ulna/.test(n)?side+'shoulder & arm':/hip bone|femur|patella|tibia|fibula/.test(n)?side+'hip & leg':/toe |metatarsal|calcaneus|talus|navicular|cuboid|cuneiform/.test(n)?side+'foot':/finger|thumb|metacarpal|scaphoid|lunate|triquetrum|pisiform|trapezi|trapezoid|capitate|hamate/.test(n)?side+'hand':'Skull & hyoid'
b.region=region;(regions[region]??=[]).push(b)
}
export const muscles=parts.filter(b=>b.sys===2), areas={'All muscles':muscles}
for(let b of muscles){
let n=b.name.replace(/^\w+ /,''),side=b.name.split(' ')[0]+' '
let area=/masseter|temporalis|zygomaticus|buccinator|digastric|sternohyoid|scalene|splenius|sternocleidomastoid/.test(n)?'Head & neck':/trapezius|dorsi|pectoralis|oblique|abdominis|lumborum|thoracis|rhomboid|subclavius/.test(n)?'Chest, back & abdomen':/pollicis brevis|opponens|of hand/.test(n)?side+'hand':/carpi|pronator|supinator|digitorum superficialis|profundus|pollicis longus|^extensor digitorum$|palmaris|brachioradialis/.test(n)?side+'forearm':/brachii|brachialis|deltoid|scapula|spinatus|teres |triceps|distal biceps/.test(n)?side+'shoulder & arm':/of foot|abductor hallucis|digitorum brevis/.test(n)?side+'foot':/tibialis|fibularis|gastrocnemius|soleus|Achilles|popliteus|hallucis longus|digitorum longus/.test(n)?side+'lower leg':side+'hip & thigh'
b.region=area;(areas[area]??=[]).push(b)
}
export function elbow(side,degrees){
let s=side==='Right'?-1:1,q=group(),angle=-degrees*PI/180,pivot=[24*s,111,0]
function bend(a){return V(a).sub(V(pivot)).applyAxisAngle(V([1,0,0]),angle).add(V(pivot)).toArray()}
for(let name of ['humerus','radius','ulna']){
for(let [g,c] of bones.find(b=>b.name===side+' '+name).geo){
if(name!=='humerus')g=g.clone().translate(-24*s,-111,0).rotateX(angle).translate(...pivot)
put(g,c)}}
let f=degrees/120
for(let front of [true,false]){
let a=[20*s,140,front?2:-2],b=bend(front?[25.5*s,106,1]:[23*s,111,-1.5]),tip=front?[24*s,113+5*f,3+2*f]:[24*s,113,-3]
rod(a,tip,front?3+f:3.6-.62*f,front?'ef6049':'619fca')
tube([tip,front?[(tip[0]+b[0])/2,(tip[1]+b[1])/2,Math.max(tip[2],b[2])]:[23*s,111,-3],b],.63,'f6dfb4')}
return q}
