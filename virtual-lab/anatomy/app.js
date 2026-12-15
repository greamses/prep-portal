import {ears} from './ear.js'
let earTimer=null
function openEar(item){
 if(mode!=='hearing')reset()
 sys=7;sel=item;mode='hearing';refresh()
}
function hearingMesh(group){return merge(group.map(p=>p===sel?{...p,geo:p.geo.map(([g])=>[g,'f35943'])}:p))}
function earView(a,list){
 const group=ears[sel.ear],step=group.indexOf(sel)
 mesh=hearingMesh(group)
 mesh.portrait=true
 $('category').textContent=sel.zone.toUpperCase()+(step<9?' · HEARING '+(step+1)+' / 9':'')
 const sides=document.createElement('div');sides.className='views'
 for(let s of ['Right','Left'])button(sides,s+' ear',()=>openEar(ears[s][step]),sel.ear===s)
 a.append(sides)
 button(a,earTimer?'Pause':step<8?'Play hearing path':'Replay hearing path',()=>{
  if(earTimer){clearInterval(earTimer);earTimer=null;refresh();return}
  earTimer=setInterval(()=>{
   const i=ears[sel.ear].indexOf(sel)
   if(i>=7){clearInterval(earTimer);earTimer=null}
   openEar(ears[sel.ear][i+1])
  },4200)
  openEar(group[step>=8?0:step])
 })
 const controls=document.createElement('div');controls.className='views'
 button(controls,'Previous',()=>openEar(group[(step+group.length-1)%group.length]))
 button(controls,'Next',()=>openEar(group[(step+1)%group.length]))
 a.append(controls)
 button(a,'Inspect structure',()=>{mode='earDetail';reset();refresh()})
 button(a,step>=11?'Hearing':'Balance',()=>openEar(group[step>=11?0:11]))
 button(a,'Back to face',()=>pick(face[0]))
 button(a,'Whole body',()=>choose(0))
 let note=document.createElement('small')
 note.textContent='Red marks the selected structure. Sizes and spacing are exaggerated. Playback shows the sequence, not the speed of sound.'
 a.append(note)
 $('count').textContent='EAR STRUCTURES'
 for(let p of group)button(list,p.name,()=>openEar(p),p===sel)
}
import {mouth} from './mouth.js'
let jaw=0,roots=false
function oral(p=null,arch=0){
 if(mode!=='mouth'){reset();jaw=arch;roots=false}
 if(p&&jaw&&jaw!==p.jaw){jaw=p.jaw;pitch=-jaw*1.38}
 if(p&&!p.tooth)roots=false
 mode='mouth';sel=p;refresh()
}
function dentalView(a,list){
 let items=mouth.filter(p=>(!jaw||p.jaw===jaw)&&(!roots||p.tooth))
 mesh=merge(items)
 mesh.portrait=true
 $('category').textContent='DIGESTION · ADULT MOUTH'
 $('title').textContent=sel?.name||(jaw===1?'Upper arch':jaw===-1?'Lower arch':'Mouth & teeth')
 $('desc').textContent=sel?.text||'Select a tooth to learn its job. The arches are spaced apart for viewing. This example includes all four wisdom teeth. Root shapes and positions vary.'
 let views=document.createElement('div');views.className='views'
 for(let [title,j] of [['Both',0],['Upper',1],['Lower',-1]])button(views,title,()=>{jaw=j;sel=null;reset();pitch=-j*1.38;refresh()},jaw===j)
 a.append(views)
 button(a,roots?'Show gums & tongue':'Reveal roots',()=>{roots=!roots;if(!sel?.tooth)sel=null;reset();yaw=.45;pitch=-jaw*.3;refresh()})
 if(sel?.tooth)button(a,'Inspect tooth',()=>{mode='tooth';reset();yaw=.38;refresh()})
 button(a,'Back to face',()=>pick(face[0]))
 button(a,'Whole body',()=>choose(0))
 $('count').textContent=items.filter(p=>p.tooth).length+' TEETH'+(roots?' · ROOTS EXPOSED':' · SOFT TISSUE SHOWN')
 for(let p of items)button(list,p.name,()=>oral(p),sel===p)
}
import {loadModel} from './heart/models.js'
import {face,covered} from "./face.js"
import * as T from './heart/lib/three.module.min.js'
import {eyes,rays} from './eye.js'
let light=0
function cut(p){
if(mode!=='ocular'){reset();light=0}
sel=p;mode='ocular';refresh()
}
function optics(a,list){
let group=eyes[sel.ocular],idx=group.indexOf(sel)
$('category').textContent='EYE CUTAWAY · '+(idx+1)+' / '+group.length
$('desc').textContent=sel.text
let read=document.createElement('strong'),slider=document.createElement('input'),lab=document.createElement('label')
lab.className='angle';lab.append(read,slider);a.append(lab)
slider.type='range';slider.min=0;slider.max=100;slider.value=light;slider.setAttribute('aria-label','Trace light')
function trace(){
light=+slider.value
read.textContent=light===0?'Trace light →':light<25?'Incoming light':light<50?'Cornea → pupil':light<75?'Through the lens':light<100?'Across the vitreous':'Focus on the retina'
mesh=merge([...group,rays(light/100)]);mesh.center.set(0,0,0);mesh.size.set(39,27,25);invalidate()}
slider.oninput=trace;trace()
button(a,'Previous',()=>cut(group[(idx+group.length-1)%group.length]))
button(a,'Next structure',()=>cut(group[(idx+1)%group.length]))
button(a,'Explore inside',()=>{sel=by(sel.ocular+' eye');mode='inside';reset();refresh()})
button(a,'Whole eye',()=>pick(by(sel.ocular+' eye')))
let note=document.createElement('small');note.textContent='Enlarged teaching section. Colours, layer thickness and light paths are illustrative. Drag the slider to follow light.';a.append(note)
$('count').textContent='EYE STRUCTURES'
for(let p of group)button(list,p.name,()=>cut(p),sel===p)
}
import {areas,elbow,muscles,regions,parts,systems,colors,heart,V} from './body.js'
import {merge,world,detail,notes} from './scenes.js?v=2'
import {raster} from './render.js'
const $=id=>document.getElementById(id),cv=document.querySelector('canvas'),ctx=cv.getContext('2d'),side=document.querySelector('aside'),article=document.querySelector('article'),dialog=document.querySelector('dialog')
let region='Full skeleton'
let sets=()=>sys===2?areas:regions
function movement(a){
let lab=document.createElement('label'),read=document.createElement('strong'),slider=document.createElement('input')
lab.className='angle';lab.append(read,slider);a.prepend(lab)
slider.type='range';slider.min=0;slider.max=120;slider.value=60;slider.setAttribute('aria-label','Elbow flexion')
function update(){
read.textContent='Elbow flexion · '+slider.value+'°'
mesh=merge([elbow(sel.name.split(' ')[0],+slider.value)])
mesh.center.set(sel.name.startsWith('Right')?-25:25,111,10);mesh.size.set(55,67,55);invalidate()}
slider.oninput=update;update()
}
function regionMenu(a){
let menu=document.createElement('select')
menu.setAttribute('aria-label',sys===2?'Muscle region':'Skeletal region')
for(let [key,group] of Object.entries(sets()))menu.add(new Option(key+' · '+group.length,key,false,key===region))
menu.onchange=()=>{region=menu.value;sel=null;mode='body';reset();refresh()}
a.prepend(menu)
}
let sys=0,sel=null,mode='body',mesh,shown,zoom=1,yaw=0,pitch=0,pan=[0,0],labels=true,frame=0,rect,depth,pic
const by=name=>parts.find(p=>p.name===name)
const keyParts=['Face','Trachea','Right lung','Heart','Liver','Small intestine','Left rectus femoris','Right tibialis anterior']
function button(parent,text,fn,active=false){
let b=document.createElement('button');b.textContent=text;b.onclick=fn;b.className=active?'active':'';parent.append(b);return b}
function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
function draw(){
frame=0
rect=cv.getBoundingClientRect()
let w=rect.width,h=rect.height,r=Math.min(devicePixelRatio,lite?1:1.65,maxPixels/Math.max(w,h))
let W=Math.round(w*r),H=Math.round(h*r)
if(W<1||H<1)return
if(!pic||W!==cv.width||H!==cv.height){cv.width=W;cv.height=H;depth=new Float32Array(W*H);pic=ctx.createImageData(W,H)}
if(mesh.hit?.length!==W*H)mesh.hit=new Uint16Array(W*H)
mesh.hit.fill(0)
let {size,center,inside}=mesh
let k=inside?Math.min(w,h)*.65:Math.min((h-125)/Math.max(size.y,size.z*.7,1),(w-50)/Math.max(size.x,size.z,.1))*zoom
let M=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0))
if(mode==='foot'){
 const e=M.elements
 const span=i=>Math.abs(e[i])*size.x+Math.abs(e[i+4])*size.y+Math.abs(e[i+8])*size.z
 k=Math.min(Math.max(h-125,60)/Math.max(span(1),1),Math.max(w-50,60)/Math.max(span(0),1))*zoom
}
if(inside){
let m=sel.mode,dist=$('progress').value/100
let z=m==='eye'?3.1-dist*8:m==='lung'||m==='airway'||m==='kidney'?2-dist*5:4-dist*19
M.multiply(new T.Matrix4().makeTranslation(0,0,-z))
}else{
M.multiply(new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z))
M.elements[12]+=pan[0]/k;M.elements[13]-=(pan[1]-5)/k}
raster(mesh,M.elements,pic.data,depth,W,H,k*r,mode==='detail'?target:sel===face[0]||mode==='earDetail'?undefined:sel?.id)
ctx.putImageData(pic,0,0)
$('percent').textContent=Math.round(zoom*100)+'%'
$('status').hidden=true
let pins=$('pins');pins.replaceChildren()
if(mode==='detail'){
 const i=mesh.ids.indexOf(target)
 if(i>=0){
  let end=i+1
  while(mesh.ids[end]===target)end++
  const point=new T.Box3().setFromArray(mesh.xyz.subarray(i*3,end*3)).getCenter(new T.Vector3()).applyMatrix4(M)
  const dot=document.createElement('span')
  dot.style.cssText='position:absolute;pointer-events:none;width:13px;height:13px;border:3px solid white;border-radius:50%;background:#d03d21;box-shadow:0 0 0 2px #572110;transform:translate(-50%,-50%)'
  dot.style.left=w/2+point.x*k+'px';dot.style.top=h/2-point.y*k+'px'
  pins.append(dot)
 }
 return
}
if(!labels||mode!=='body'||Math.abs(yaw)>.48||Math.abs(pitch)>.45||zoom>1.75)return
let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');pins.append(svg)
let rows=sys?shown.filter(x=>!x.name.includes('tooth')&&!x.name.includes('phalanx')&&!x.name.includes('thoracic nerve')&&!x.name.includes('Vertebra')):keyParts.map(by)
let taken=[[],[]]
for(let p of rows){
if(!p||taken.flat().length>=8)break
let g=p.geo[0][0];if(!g.boundingBox)g.computeBoundingBox()
let a=g.boundingBox.getCenter(new T.Vector3()).applyMatrix4(M),x=w/2+a.x*k,y=h/2-a.y*k
let right=a.x>0||p.name==='Trachea',arr=taken[+right]
let Y=y
while(arr.some(v=>Math.abs(v-Y)<(w<500?34:44)))Y+=w<500?35:45
if(Y<58||Y>h-77||Math.abs(Y-y)>90||x<0||x>w)continue
let name=p.name.replace(/^(Right |Left )/,'').replace('cerebral hemisphere','Brain').replace('rectus femoris','Thigh muscle').replace('tibialis anterior','Shin muscle').replace(/^./,c=>c.toUpperCase())
let b=button(pins,name,()=>pick(p),sel===p)
let edge=right?w-13-b.offsetWidth:13+b.offsetWidth
if((right?edge-x:x-edge)<10){b.remove();continue}
arr.push(Y);b.style.top=Y+'px';b.style[right?'right':'left']='13px'
svg.innerHTML+='<path d="M'+edge+' '+Y+' H'+(x+(edge-x)*.31)+' L'+x+' '+y+'" stroke="var(--text-secondary)" fill="none"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="#'+colors[p.sys]+'" stroke="white"/>'
}}
function reset(){yaw=pitch=0;zoom=1;pan=[0,0];$('progress').value=20;invalidate()}
const qualityNames=['Auto','Lite','Standard','Ultra']
let preference='Auto'
try{
 const saved=localStorage.getItem('atlas-quality')
 if(qualityNames.includes(saved))preference=saved
}catch{}
const quality=preference==='Auto'?(navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4?'Lite':'Standard'):preference
const lite=quality==='Lite'
const maxPixels=lite?760:quality==='Ultra'?1600:1200
function qualityMenu(a){
 const menu=document.createElement('select')
 menu.setAttribute('aria-label','Drawing quality')
 for(const q of qualityNames)menu.add(new Option('Quality · '+q+(q==='Auto'?' ('+quality+')':''),q,false,q===preference))
 menu.onchange=()=>{
  try{localStorage.setItem('atlas-quality',menu.value);location.reload()}
  catch{menu.value=preference;alert('Enable site storage to save drawing quality.')}
 }
 a.append(menu)
 const note=document.createElement('small')
 note.textContent='Changing quality reloads the atlas. Lite uses a simpler overview and loads close-ups on demand.'
 a.append(note)
}
let requestMesh,heartFallback=false
async function requestLayer(key){
 if(!requestMesh)return
 const result=await requestMesh(key)
 if(result===false&&key==='heart'&&!heartFallback){
  heartFallback=true
  try{
   const data=await loadModel('whole')
   if(!requestMesh.ready?.('heart')){heart(data);updateGeometry([by('Heart')])}
  }catch{heartFallback=false}
 }
}
function demand(){
 if(!requestMesh)return
 const keys=new Set()
 const add=(...names)=>names.forEach(name=>keys.add(name))
 if(mode==='foot'||mode==='hand')add('body','systems',mode==='foot'?'feet':'hands')
 else if(mode==='face')add('face','pinna')
 else if(mode==='hearing'||mode==='earDetail')add('pinna','studies')
 else if(['mouth','tooth','ocular'].includes(mode))add('studies')
 else if(mode==='focus'||mode==='body'||mode==='motion'){
  if(mode==='body'&&!sys&&!lite)add('body','systems')
  const visible=mode==='body'&&sys?shown:sel?[sel]:[]
  for(const p of visible){
   if(p.name.endsWith('outer ear')||p.name.endsWith('auricle'))add('pinna')
   else if(p.face)add('face')
   else if(p.mode==='heart')add('heart')
   else if(p.hand||p.foot)add('body','systems',p.hand?'hands':'feet')
   else if(p.bundle)add('systems')
   else add('body')
  }
  if(mode==='motion')add('body')
 }
 requestMesh.retain?.(keys)
 return Promise.all(Array.from(keys,requestLayer))
}
async function enhance(){
 try{
  if(typeof DecompressionStream!=='undefined'){
   const {loader}=await import('./blender.js?v=5')
   requestMesh=loader(parts,ears,updateGeometry,lite?0:quality==='Ultra'?4:1)
  }
 }catch(error){console.warn('Blender assets unavailable',error)}
 requestMesh??=async()=>false
 await demand()
}
let targets=[],target=0,isolated=false
function buildStudy(){
 const entries=detail(sel,lite)
 targets=entries.map(({id,kind,number,parent})=>({id,kind,number,parent}))
 target=0;isolated=false
 return merge(entries)
}
function studyControls(a){
 const read=document.createElement('small')
 read.setAttribute('aria-live','polite')
 const range=document.createElement('input')
 range.type='range';range.min=1;range.max=targets.length;range.value=1
 range.style.cssText='grid-column:1/-1;width:100%;margin:8px 0;accent-color:#cb5644'
 range.setAttribute('aria-label','Example number')
 a.append(read,range)
 button(a,'Previous',()=>selectExample(target>1?target-1:targets.length))
 button(a,'Next',()=>selectExample(target%targets.length+1))
 const isolate=button(a,sel.tree?'Trace route':'Isolate bundle',()=>{
  isolated=!isolated;reset();selectExample(target||1,true)
 })
 const parent=sel.tree?button(a,'Up one branch',()=>selectExample(targets[target-1].parent)):null
 range.oninput=()=>selectExample(+range.value)
 function selectExample(id,rebuild=false){
  target=id
  const t=targets[id-1]
  range.value=id
  read.textContent=t.kind+' '+t.number+' · Example '+id+' of '+targets.length+' in '+sel.name+'. '+(t.kind==='Air sac'?'Oxygen passes through the thin wall into blood.':t.kind==='Airway'?'Air moves through branching tubes.':'A fascicle is a group of muscle fibres.')
  range.setAttribute('aria-valuetext',t.kind+' '+t.number)
  if(parent)parent.disabled=!t.parent
  isolate.textContent=isolated?'Show all examples':sel.tree?'Trace route':'Isolate bundle'
  if(isolated||rebuild){
   const route=new Set()
   for(let i=id;i;i=targets[i-1].parent)route.add(i)
   mesh=merge(detail(sel,lite,i=>!isolated||route.has(i)))
  }
  invalidate()
 }
 selectExample(1)
}
import {hands} from './hands.js'
let handSide='Right',handLayer='All'
function handItems(){
 return hands[handSide].filter(p=>handLayer==='All'||p.layer===handLayer)
}
function openHand(side='Right',layer='All',part=null){
 if(mode!=='hand')reset()
 sys=2;mode='hand';handSide=side;handLayer=layer;sel=part
 region=side+' hand';refresh()
}
function handView(){
 shown=handItems()
 mesh=merge(shown)
 $('walk').hidden=true;$('dock').hidden=false;$('labels').hidden=true
 $('category').textContent=handSide.toUpperCase()+' HAND · '+handLayer.toUpperCase()
 $('title').textContent=sel?.name||handSide+' hand & wrist'
 $('desc').textContent=sel?.text||'Turn the hand or pick a layer. Follow the pale tendons from the wrist to the fingers. The blue-green bands hold tendons close to the bones.'
 const a=$('actions'),list=$('index')
 a.replaceChildren();list.replaceChildren()
 for(const side of ['Right','Left'])button(a,side+' hand',()=>openHand(side,handLayer),side===handSide)
 button(a,'Palm',()=>{pitch=yaw=0;invalidate()})
 button(a,'Back of hand',()=>{pitch=0;yaw=Math.PI;invalidate()})
 const layers=document.createElement('select')
 layers.setAttribute('aria-label','Hand layer')
 for(const l of ['All','Bones','Muscles','Tendons','Bands']){
  const n=hands[handSide].filter(p=>l==='All'||p.layer===l).length
  layers.add(new Option((l==='All'?'All layers':l)+' · '+n,l,false,l===handLayer))
 }
 layers.onchange=()=>openHand(handSide,layers.value)
 a.append(layers)
 if(sel)button(a,'Isolate',()=>pick(sel))
 button(a,'Whole body',()=>choose(0))
 const note=document.createElement('small')
 note.textContent='Teaching model with simplified paths and attachments. Skin, blood vessels and nerves are omitted from this view.'
 a.append(note)
 $('count').textContent=shown.length+' HAND STRUCTURES'
 for(const p of shown)button(list,p.name,()=>openHand(handSide,handLayer,p),p===sel)
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',false))
 demand();invalidate()
}
import {feet,ankleContext,studyPart} from './feet.js'
let footSide='Right',footLayer='All'
const arches={
 'Inner arch':[/calcaneus|talus|navicular|cuneiform|metatarsal [123]$/,'Follow the higher arch along the big-toe side, from the heel through the middle of the foot.'],
 'Outer arch':[/calcaneus|cuboid|metatarsal [45]$/,'The lower arch follows the little-toe side of the foot.'],
 'Cross arch':[/cuboid|cuneiform|metatarsal/,'This arch runs across the foot near the bases of the long bones.']
}
function layerItems(layer){
 return feet[footSide].filter(p=>layer==='All'||p.footLayer===layer||(arches[layer]&&p.sys===1&&arches[layer][0].test(p.name)))
}
function footMesh(){
 const list=shown.map(studyPart)
 if(['All','Bones','Ligaments'].includes(footLayer))list.push(...ankleContext(footSide))
 return merge(list)
}
function footAngle(p,y){pitch=p;yaw=y;zoom=1;pan=[0,0];invalidate()}
function openFoot(side='Right',layer='All',part=null){
 const changed=mode!=='foot'||layer!==footLayer||side!==footSide
 footLayer=layer;footSide=side;sel=part;sys=2;mode='foot';region=side+' foot'
 if(changed){
  const s=side==='Left'?1:-1
  if(arches[layer])footAngle(0,layer==='Cross arch'?0:(layer==='Inner arch'?s:-s)*Math.PI/2)
  else if(layer==='Fascia'||layer==='Joint supports')footAngle(-Math.PI/2,0)
  else footAngle(.57,s*.93)
 }
 refresh()
}
function footView(){
 shown=layerItems(footLayer);mesh=footMesh()
 $('walk').hidden=true;$('dock').hidden=false;$('labels').hidden=true
 $('category').textContent=footSide.toUpperCase()+' FOOT · '+footLayer.toUpperCase()
 $('title').textContent=sel?.name||footSide+' foot & ankle'
 $('desc').textContent=sel?.text||arches[footLayer]?.[1]||'Choose a layer or arch, then tap a structure. Pale tendons connect muscles to bones. Teal ligaments help steady the joints.'
 const a=$('actions'),list=$('index')
 a.replaceChildren();list.replaceChildren()
 for(const side of ['Right','Left'])button(a,side+' foot',()=>openFoot(side,footLayer),side===footSide)
 const menu=document.createElement('select')
 menu.setAttribute('aria-label','Foot layer or arch')
 for(const l of ['All','Bones','Muscles','Tendons','Ligaments','Joint supports','Fascia',...Object.keys(arches)]){
  menu.add(new Option((l==='All'?'All layers':l)+' · '+layerItems(l).length,l,false,l===footLayer))
 }
 menu.onchange=()=>openFoot(footSide,menu.value)
 a.append(menu)
 button(a,'Sole',()=>footAngle(-Math.PI/2,0))
 button(a,'Top',()=>footAngle(Math.PI/2,0))
 button(a,'Inner side',()=>footAngle(0,(footSide==='Left'?1:-1)*Math.PI/2))
 if(sel)button(a,'Isolate',()=>{sys=sel.sys;pick(sel)})
 button(a,'Whole body',()=>choose(0))
 const note=document.createElement('small')
 note.textContent='Simplified paths and attachments. The leg bones and Achilles tendon are shortened in this view. Skin, nerves and blood vessels are hidden.'
 a.append(note)
 $('count').textContent=shown.length+' FOOT '+(shown.length===1?'STRUCTURE':'STRUCTURES')
 for(const p of shown)button(list,p.name,()=>openFoot(footSide,footLayer,p),p===sel)
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',false))
 demand();invalidate()
}
function choose(i){region=i===2?'All muscles':'Full skeleton';sys=i;sel=null;mode='body';reset();refresh()}
function pick(p){if(p.ear)return openEar(p);if(p.oral)return oral(p);if(p.face){if(mode!=='face')reset();mode='face';sel=p;refresh();return}if(p.ocular)return cut(p);if((sys===1||sys===2)&&!sets()[region]?.includes(p))region=p.region;sel=p;mode='focus';reset();refresh()}
function refresh(){
if(earTimer&&(mode!=='hearing'||ears[sel.ear].indexOf(sel)>=8)){clearInterval(earTimer);earTimer=null}
side.classList.remove('open');article.scrollTop=0
if(mode==='foot')return footView()
if(mode==='hand')return handView()
shown=(sys===1||sys===2)?sets()[region]:parts.filter(p=>sys?p.sys===sys&&!p.ocular&&!p.oral&&!p.ear:p.show&&!covered(p)||p===sel)
let inside=mode==='inside',body=mode==='body'
mesh=mode==='detail'?buildStudy():mode==="mouth"||mode==="hearing"?null:merge(mode==='face'?face:body?shown:inside?[world(sel.mode)]:[sel],inside)
if(mesh){mesh.faceStart=face[0].id;mesh.faceEnd=face.at(-1).id}
$('walk').hidden=!inside;$('dock').hidden=inside;$('labels').hidden=!body
$('category').textContent=inside?'ILLUSTRATIVE INTERIOR':mode==='detail'?'GENERATED DETAIL':sel?systems[sel.sys].toUpperCase():'INTERACTIVE ATLAS'
$('title').textContent=sel?.name||((sys===1||sys===2)?region:sys?systems[sys]:'Human body')
$('desc').textContent=inside?notes[sel.mode]+' Drag to look around. Slide Travel to move.':mode==='detail'?(sel.tree?'4,094 airway segments and 2,048 air sacs in a simplified branching pattern. Tap or use the slider to trace one path.':'A teaching model of 72 muscle bundles. Tap a bundle or move the slider to inspect it.'):sel?.text||(sys===1?"Choose a region below or tap a bone. Shapes and positions are approximate. Blue cartilage is shown for context.":"")||'Select a structure to inspect it. Drag to rotate, then scroll or pinch to zoom.'
let a=$('actions');a.replaceChildren()
function view(title,m){button(a,title,()=>{mode=m;reset();refresh()})}
if(mode==='mouth'||mode==='hearing'){}else if(mode==='earDetail'){
 mesh.portrait=true
 $('category').textContent=sel.zone.toUpperCase()+' · ISOLATED'
 button(a,'Return to ear',()=>openEar(sel))
 button(a,'Back to face',()=>pick(face[0]))
 button(a,'Whole body',()=>choose(0))
}else if(mode==='tooth'){
 $('category').textContent='TOOTH · ISOLATED'
 $('desc').textContent+=' The pale crown sits above the gum. The darker root anchors the tooth in bone. Roots vary in number and shape.'
 button(a,'Return to mouth',()=>{mode='mouth';reset();pitch=-jaw*1.38;refresh()})
 button(a,'Whole body',()=>choose(0))
}else if(mode==='face'){portrait(a)}else if(mode==="ocular"){}else if(sel){
if(/ (outer ear|malleus|incus|stapes)$/.test(sel.name))button(a,'Ear cutaway',()=>openEar(ears[sel.name.split(' ')[0]].find(p=>p.name===sel.name)))
if(sel.mode==="eye")button(a,"Eye cutaway",()=>cut(eyes[sel.name.split(" ")[0]][0]))
if(sel.foot)button(a,'View in foot',()=>openFoot(sel.foot,'All',sel))
if(sel.hand)button(a,'View in hand',()=>openHand(sel.hand,'All',sel))
if(mode==='detail')studyControls(a)
if(mode==='motion'){
$('title').textContent='Bending the elbow'
$('desc').textContent='Move the slider to bend the arm. The red biceps shortens as the blue triceps lengthens. Colours identify muscles. This simplified hinge shows approximate tendon paths and omits other muscles.'
movement(a)
}else if(/(biceps|triceps) brachii/.test(sel.name))button(a,'Move elbow',()=>{mode='motion';reset();yaw=1.35;refresh()})
if(sel.mode==='heart'){let link=document.createElement('a');link.href='heart/index.html';link.textContent='Open Heart Lab';a.append(link)}
if(!inside)view(['heart','tube','gut','eye','blood'].includes(sel.mode)?'Explore inside':'Explore tissue','inside')
if(mode!=='detail'&&(sel.bundle||sel.tree))view(sel.tree?'Branching model':'Fibre bundles','detail')
if(sel.mode==='lung')button(a,'See airways',()=>{sel=by(sel.name.replace('lung','bronchial tree'));mode='detail';reset();refresh()})
if(mode!=='focus')view('Isolate','focus')
if(!body)view('Show in context','body')
button(a,'All systems',()=>choose(0))
}else if(sys>2||!sys){if(!sys)button(a,'Explore the face',()=>pick(face[0]));if(sys===7||!sys)button(a,'Ear cutaway',()=>openEar(ears.Right[0]));if(sys===5||!sys)button(a,'Mouth & teeth',()=>oral());button(a,'Explore the heart',()=>pick(by('Heart')));button(a,'Explore the eye',()=>pick(by('Left eye')))}
if(mode!=='mouth'&&mode!=="ocular"&&sys===2&&!sel){button(a,"Try elbow movement",()=>{sel=by(region.startsWith("Left")?"Left biceps brachii":"Right biceps brachii");region=sel.region;mode="motion";reset();yaw=1.35;refresh()});$("desc").textContent="Choose a region or move the elbow. Muscle shapes and attachments are simplified."}
if(mode!=="ocular"&&(sys===1||sys===2))regionMenu(a)
if(mode==='body'&&[0,1,2].includes(sys)&&!sel)button(a,'Hands & wrists',()=>openHand(region.startsWith('Left')?'Left':'Right'))
if(mode==='body'&&[0,1,2].includes(sys)&&!sel)button(a,'Feet & ankles',()=>openFoot(region.startsWith('Left')?'Left':'Right'))
if(/^(Left|Right) femur$/i.test(sel?.name||'')||(!sel&&mode==='body'&&[0,1].includes(sys))){
 const link=document.createElement('a')
 link.href='femur/index.html'+(sel?.name.startsWith('Left')?'#left':'#right')
 link.textContent='Explore the femur'
 a.append(link)
}
if(sel?.mode==='bone'||(!sel&&mode==='body'&&[0,1].includes(sys))){let link=document.createElement('a');link.href='micro/index.html';link.textContent='Compact bone microscope';a.append(link)}
if(mode==='body'&&!sys&&!sel)qualityMenu(a)
demand()
let list=$('index');list.replaceChildren()
$('count').textContent=sys?((sys===7||sys===5)?parts.filter(x=>x.sys===sys).length:shown.length)+' ENTRIES':'FEATURED STRUCTURES'
if(mode==='earDetail'){$('count').textContent='EAR STRUCTURES';for(let p of ears[sel.ear])button(list,p.name,()=>{sel=p;reset();refresh()},sel===p)}else if(mode==="hearing")earView(a,list);else if(mode==="mouth")dentalView(a,list);else if(mode==='face'){$('count').textContent='FACIAL FEATURES';for(let p of face)button(list,p.name,()=>pick(p),sel===p)}else if(mode==="ocular")optics(a,list);else for(let p of (sys===7||sys===5)?parts.filter(x=>x.sys===sys):sys?shown:[...keyParts.map(by),by('Left eye'),by('Left kidney'),by('Right femur'),by('Left bronchial tree')])button(list,p.name,()=>pick(p),p===sel)
document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',sys===i))
invalidate()}
systems.forEach((name,i)=>{let b=button(document.querySelector('nav'),name,()=>{clear();choose(i)});b.innerHTML='<b style="background:#'+colors[i]+'"></b>'+name+'<small>'+(i?parts.filter(x=>x.sys===i).length:parts.length)+'</small>'})
function clear(){$('search').value='';$('results').hidden=true;$('layers').hidden=false}
$('search').oninput=()=>{let q=$('search').value.trim().toLowerCase(),box=$('results');if(!q)return clear();box.hidden=false;$('layers').hidden=true;box.replaceChildren()
for(let p of parts.filter(p=>p.name.toLowerCase().includes(q)))button(box,p.name,()=>{clear();region=p.region||"Full skeleton";sys=p.sys;pick(p)})
if(!box.children.length)box.textContent='No matches. Try lung or femur.'}
$('menu').onclick=()=>side.classList.toggle('open')
$('front').onclick=()=>{pitch=yaw=0;invalidate()}
$('back').onclick=()=>{pitch=0;yaw=Math.PI;invalidate()}
$('labels').onclick=()=>{labels=!labels;$('labels').textContent=labels?'Labels':'Show labels';invalidate()}
$('progress').oninput=invalidate
$('reset').onclick=reset
function scale(f,x=0,y=0){
if(mode==='inside')return
let v=Math.min(9,Math.max(.6,zoom*f)),r=v/zoom
pan=[pan[0]*r+x*(1-r),pan[1]*r+y*(1-r)];zoom=v;invalidate()}
$('more').onclick=()=>scale(1.22);$('less').onclick=()=>scale(1/1.22)
cv.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001),e.offsetX-rect.width/2,e.offsetY-rect.height/2)}
let fingers=new Map(),moved=false
function span(){let [a,b]=fingers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
cv.onpointerdown=e=>{side.classList.remove('open');cv.setPointerCapture(e.pointerId);moved=!!fingers.size;fingers.set(e.pointerId,[e.clientX,e.clientY])}
cv.onpointermove=e=>{
let a=fingers.get(e.pointerId);if(!a)return
let dx=e.clientX-a[0],dy=e.clientY-a[1],old=fingers.size===2?span():0
if(!moved&&Math.hypot(dx,dy)<3)return
moved=true;fingers.set(e.pointerId,[e.clientX,e.clientY])
if(old){scale(span()/old);pan[0]+=dx/2;pan[1]+=dy/2}
else if(e.shiftKey){pan[0]+=dx;pan[1]+=dy}
else{yaw+=dx*.01;pitch=Math.max(-1.53,Math.min(1.53,pitch+dy*.01))}
invalidate()}
cv.onpointerup=e=>{fingers.delete(e.pointerId);if(moved||(mode!=="body"&&mode!=="ocular"&&mode!=="face"&&mode!=="mouth"&&mode!=="hearing"&&mode!=="detail"&&mode!=="hand"&&mode!=="foot")||!mesh.hit)return
let id=mesh.hit[Math.floor(e.offsetY*cv.height/rect.height)*cv.width+Math.floor(e.offsetX*cv.width/rect.width)]
if(mode==='detail'){
 if(id){const slider=$('actions').querySelector('input[type=range]');slider.value=id;slider.oninput()}
 return
}
if(mode==='foot'){
 const item=shown.find(p=>p.id===id)
 if(item)openFoot(footSide,footLayer,item)
 return
}
if(mode==='hand'){
 const item=shown.find(p=>p.id===id)
 if(item)openHand(handSide,handLayer,item)
 return
}
if(id&&mode==="hearing")openEar(ears[sel.ear].find(p=>p.id===id));else if(id&&parts[id-1]){const p=parts[id-1];if(!sys&&p.foot)openFoot(p.foot,'All',p);else if(!sys&&p.hand)openHand(p.hand,'All',p);else pick(p)}}
cv.onpointercancel=e=>fingers.delete(e.pointerId)
$('guide').onclick=()=>{
$('content').innerHTML='<h2>Atlas guide</h2><p>Choose a system or search by name. Choose Feet &amp; ankles to study the three arches or inspect a toe joint. Hands &amp; wrists lets you compare bones, muscles, tendons and supporting bands. Open Mouth &amp; teeth to compare the arches and reveal tooth roots. Choose Explore the face to rotate the head, identify features and open related anatomical views. Select an eye and choose Eye cutaway to follow light. Drag to turn, pinch to zoom, and use two fingers or Shift-drag to pan. Left and right refer to the person shown.</p><p>The overview removes some outer structures to reveal deeper ones. Use a system or search to see hidden parts. Heart Lab includes the four-chamber cutaway and blood flow.</p><h3>What the counts mean</h3><p>'+parts.length+' entries include individual bones, organ groups and samples. The two bronchial models generate 8,188 branches and 4,096 air sacs. '+muscles.filter(x=>x.bundle).length+' muscle models show '+(72*muscles.filter(x=>x.bundle).length).toLocaleString('en-US')+' fascicles. Use the slider or tap a sample to inspect one example. Trace route follows the path back towards the main airway. The red dot marks the selected example, even behind other structures. These are illustrative repetitions, with no claim to exact biological counts.</p><p>The atlas loads Blender meshes in stages. If a download fails, the simpler model stays available. Choose Explore the face, then Inspect outer ear to study its folds.</p><p>This classroom model uses approximate shapes and positions. Interior scenes are enlarged examples shared by tissue type. Systems are incomplete, including the skin sample and selected female reproductive organs. No clinical review has been performed.</p><a href="https://www.nidcd.nih.gov/health/how-do-we-hear">Hearing reference</a> · <a href="https://my.clevelandclinic.org/health/body/24655-teeth">Tooth anatomy</a> · <a href="https://www.ncbi.nlm.nih.gov/books/NBK535414/">Thoracic wall reference</a> · <a href="https://www.ncbi.nlm.nih.gov/books/NBK482452/">Heart reference</a> · <a href="heart/lib/three-LICENSE.txt">Three.js</a>';dialog.showModal()}
let questions=[['Which vessel carries blood from the left ventricle?','Aorta','Venae cavae','Trachea'],['Where does oxygen enter blood from air?','Right lung','Stomach','Liver'],['Which organ makes bile?','Liver','Gallbladder','Heart'],['Which structure carries signals from the retina?','Left optic nerve','Left ear','Left radius'],['Which bone is in the thigh?','Right femur','Right humerus','Right tibia']]
let qi=0
function quiz(){
let [q,a,...rest]=questions[qi++%questions.length],box=$('content');box.innerHTML='<label>QUICK QUIZ</label><h2>'+q+'</h2>'
let reply=document.createElement('p')
for(let name of [a,...rest].sort(()=>Math.random()-.5))button(box,name,()=>{reply.textContent=name===a?'Correct. '+by(a).text:'Try again.';if(name===a){sys=by(a).sys;pick(by(a))}})
box.append(reply);button(box,'Next question',quiz);if(!dialog.open)dialog.showModal()}
$('quiz').onclick=quiz;$('close').onclick=()=>dialog.close()
choose(0);new ResizeObserver(invalidate).observe(cv)
function updateGeometry(changed){
 let list
 if(mode==='body'||mode==='hand'||mode==='foot')list=shown
 else if(mode==='face')list=face
 else if(mode==='mouth')list=mouth.filter(p=>(!jaw||p.jaw===jaw)&&(!roots||p.tooth))
 else if(mode==='hearing')list=ears[sel.ear]
 else if(mode==='ocular')list=eyes[sel.ocular]
 else if(['focus','tooth','earDetail'].includes(mode))list=[sel]
 if(!list?.some(p=>changed.includes(p)))return
 if(mode==='foot')mesh=footMesh()
 else if(mode==='hearing')mesh=hearingMesh(list)
 else if(mode==='ocular'){
  mesh=merge([...list,rays(light/100)])
  mesh.center.set(0,0,0);mesh.size.set(39,27,25)
 }else mesh=merge(list)
 mesh.portrait=['face','mouth','hearing','earDetail'].includes(mode)
 mesh.faceStart=face[0].id;mesh.faceEnd=face.at(-1).id
 invalidate()
}
enhance()

function portrait(a){
mesh.portrait=true
$('category').textContent='HEAD · SURFACE ANATOMY'
$('desc').textContent=sel===face[0]?'Tap the face or choose a feature below. Drag to turn the head. This teaching model shows one example of facial proportions.':sel.text
let angles=document.createElement('div')
angles.className='views'
for(let [label,value] of [['Front',0],['¾ view',.75],['Profile',1.57]])button(angles,label,()=>{yaw=value;pitch=0;invalidate()})
a.append(angles)
button(a,'Mouth & teeth',()=>oral())
button(a,'Inspect outer ear',()=>{
 sel=ears[sel.name.startsWith('Left')?'Left':'Right'][0]
 sys=7;mode='earDetail';reset();refresh()
})
button(a,'Ear cutaway',()=>openEar(ears[sel.name.startsWith('Left')?'Left':'Right'][0]))
button(a,'Eye cutaway',()=>cut(eyes[sel.name.startsWith('Right')?'Right':'Left'][0]))
button(a,'Facial muscles',()=>{sys=2;region='Head & neck';sel=null;mode='body';reset();refresh()})
button(a,'Skull & hyoid',()=>{sys=1;region='Skull & hyoid';sel=null;mode='body';reset();refresh()})
button(a,'Brain',()=>{sys=6;pick(by('Right cerebral hemisphere'))})
button(a,'Whole body',()=>choose(0))
}

