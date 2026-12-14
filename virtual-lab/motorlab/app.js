import {fasteners,tighten,holdAt,hideHand,resetTool} from './workshop.js'
import {sound,clink} from './audio.js'
import {enhance} from './menus.js'
import {divide} from './study.js'
import {motor,lab,inspectCycle} from './lab.js'
import {software} from './cpu.js'
import * as T from './three.module.js'
import {OrbitControls} from './orbit.js'
import {RoomEnvironment} from './room.js'
import {cylinders,parts,groups,moves,root,batches,vec,build} from './engine.js'
const $=s=>document.querySelector(s),els=s=>[...document.querySelectorAll(s)],canvas=$('canvas'),aside=$('aside'),detail=$('#details'),bar=$('#bar'),tree=$('#tree'),query=$('#query'),status=$('#status')
const icons={cam:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',hand:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',cycle:'M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6M21 13a9 9 0 0 1-16 5l-2-3m0 6v-6h6',cube:'M12 2 3 7v10l9 5 9-5V7L12 2M3 7l9 5 9-5M12 12v10',layers:'M12 2 2 7l10 5 10-5-10-5M2 12l10 5 10-5M2 17l10 5 10-5',gear:'M3 13h5l3-9 4 16 3-9h4',reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',menu:'M3 5h18M3 12h18M3 19h18',fold:'M6 9l6-6 6 6M6 15l6 6 6-6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',off:'M3 3l18 18M3 10l-1 2q5 8 13 6M8 6q8-3 14 6l-3 4',plus:'M12 4v16M4 12h16',minus:'M4 12h16',fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',spin:'M17 9l4 4 2-5M21 13C22 4 2 4 2 12q0 6 13 6',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.6',right:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',play:'M6 4l13 8-13 8z',pause:'M8 5v14M16 5v14',x:'M5 5l14 14M19 5 5 19'}
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[n]+'"/></svg>'
els('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)))
let mode=0,spread=0,angle=0,scaleRPM=1,speed=12,playing=false,selected=null,isolated=null,hidden=new Set,expanded=new Set,dirty=true,style=true,renderer,controls,ready=false
const scene=new T.Scene,camera=new T.PerspectiveCamera(31,1,1,18000),ray=new T.Raycaster,point=new T.Vector2,all=()=>Object.values(groups)
camera.up.set(0,0,1)
function update(){dirty=style=true}
const fireColor=new T.Color(0xff701b),sparkColor=new T.Color(0x97cbff)
function draw(){
 if(mode===2){
 for(let p of parts)if(p.cylinder&&!includes(p,selected)){
 const q=p.cylinder.phase
 p.paint=q>=346&&q<359&&p.n.includes('electrode')?sparkColor:q>=359&&q<462&&p.n==='Piston crown'?fireColor:p.col
 }
 }
 root.updateMatrixWorld(true)
 for(let mesh of batches){
 let list=mesh.userData.list
 let j=0;mesh.userData.picks=[]
 for(let p of list)if(p.on){mesh.setMatrixAt(j,p.o.matrixWorld);if(style||mode===2)mesh.setColorAt(j,p.paint);mesh.userData.picks.push(p);j++}
 mesh.count=j;mesh.instanceMatrix.needsUpdate=true;if((style||mode===2)&&mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 mesh.boundingSphere=null
 }
 renderer.render(scene,camera);pins();dirty=style=false
}
function includes(p,s){return s===p||p.g===s}
const accent=new T.Color(0xff9e24)
function refresh(){
 for(let g of all())g.position.copy(g.dir).multiplyScalar(spread)
 for(let p of parts){
 p.on=study?study.list===parts||study.list.includes(p):isolated?includes(p,isolated):!hidden.has(p.g)
 let chosen=includes(p,selected);p.paint=chosen?accent:p.col
 if(p.shell){p.o.visible=p.on;p.o.material.color.copy(p.paint);p.o.material.emissive.setHex(chosen?0x703400:0)}
 }
 $('#state').hidden=!isolated;update()
}
const angles={hero:[.76,-1,.66],front:[0,-1,.025],rear:[0,1,.025],top:[0,-.001,1],side:[1,0,.06],low:[-.88,-1,.08]}
let flight
function stopSpin(){controls.autoRotate=false;$('#spin').classList.remove('active')}
function fly(dir,target,d){
 const from=camera.position.clone().sub(controls.target)
 flight={time:performance.now(),origin:controls.target.clone(),target,from:from.clone().normalize(),r:from.length(),d,q:new T.Quaternion().setFromUnitVectors(from.normalize(),dir.clone().normalize())}
}
function view(dir,focus,smooth=false){
 if(study){layout(dir||new vec(...angles[$("#camera").value]));return}
 flight=null
 root.updateMatrixWorld(true)
 let target=new vec(0,12,mode===2?207:264),size=mode===2?705:957+spread*1210
 if(focus){
 let bounds=new T.Box3
 for(let p of parts)if(includes(p,focus)){
 if(!p.geo.boundingBox)p.geo.computeBoundingBox()
 bounds.union(p.geo.boundingBox.clone().applyMatrix4(p.o.matrixWorld))
 }
 target=bounds.getCenter(new vec);size=Math.max(5,bounds.getSize(new vec).length()*1.12)
 }
 let f=camera.aspect<1?1.2/camera.aspect:1
 let d=size*1.85*f
 if(focus)d*=1.17
 dir=dir||new vec(...angles[$('#camera').value])
 if(smooth){stopSpin();fly(dir,target,d);return}
 controls.target.copy(target);camera.position.copy(dir).normalize().multiplyScalar(d).add(target)
 controls.update();dirty=true
}
function resize(){
 stopDrag()
 if(!renderer||mode===3)return
 let w=canvas.clientWidth,h=canvas.clientHeight
 camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);if(study)layout();else view(null,isolated)
}
const descriptions={
 'Crankcase and dry sump':'Supports the rotating assembly and collects oil before it returns to the external reservoir.',
 'Rear flywheel':'Stores rotational energy between power strokes and carries drive to the transmission.',
 'Accessory drive':'The belt transfers crankshaft rotation to the accessory pulleys.',
 'Front timing cover':'Protects the front drive and carries fluid lines and service ports.',
 'Crankshaft':'Offset crankpins convert piston travel into rotation. The end throws move together, opposite the two middle throws.',
 'cylinder head':'Closes the cylinders and houses the valves, ignition coils and camshafts.',
 'four into one header':'Four exhaust pipes merge into one collector for this bank.',
 'intake plenum':'Distributes incoming air across four intake runners.',
 'intake runners':'Routes air from the plenum to the inlet ports.',
 'pistons':'Each piston slides along its cylinder axis while the rod pivots around a moving crankpin.',
 'valvetrain':'The camshafts turn once every two crank revolutions. Intake and exhaust valves open at different stages of the cycle.',
 'timing chain':'Linked plates and rollers transmit rotation. Chain paths and drive ratios are schematic.'
}
const funcs={'Turned rim':'A machined edge around the pulley. The belt rides along its outer surface.','Bore chamfer':'A bevel softens the transition into a circular opening.','Throttle plate':'This butterfly disc regulates air entering the plenum. Shown closed for inspection.','Throttle spindle':'The plate rotates around this shaft.','Balance pocket':'Removing material changes the mass distribution of the flywheel.','Machining band':'Fine circumferential marks represent the turned surface of the piston.','Weld seam':'The joint seals the hot exhaust gas path.','Pin circlip':'Retains the wrist pin in its bore.','Chain pin':'Provides the pivot between adjacent links.','Chain bushing':'Separates the pin from the roller and provides a bearing surface.','Chain roller':'Rolls against the sprocket teeth as the chain moves.','Pin end cap':'Retains the end of the link pin.','Compression ring':'Seals combustion pressure against the cylinder wall.','Connecting rod':'Links the wrist pin to the crankpin and transfers piston force.','Piston crown':'Receives pressure from the expanding gases.','Valve spring':'Returns the valve toward its seat as the cam rotates away.','Cam lobe':'Converts cam rotation into valve lift.','Hex bolt':'Clamps the neighbouring components together.','Washer':'Spreads the fastener load over a larger area.','Intake valve':'Opens to admit air during the intake stroke.','Exhaust valve':'Opens to let spent gases exit the cylinder.','Ignition coil':'Provides the high voltage needed for ignition.','Exhaust primary':'Carries exhaust gas from one cylinder to the collector.','Trim rib':'Raised decorative detail on the plenum.','Raised lettering':'The V8 marking identifies the cylinder layout. The 4.5 L marking gives the approximate total swept volume.','Wrist pin':'Allows the rod to pivot inside the piston.','Crankpin':'Supports the rotating big end of a connecting rod.'}
function close(){selected=null;detail.hidden=true;refresh();renderList()}
Object.assign(funcs,{'Spark plug shell':'Secures the plug in the cylinder head.','Spark plug hex':'Provides a grip surface for the plug body.','Spark plug insulator':'Ceramic separates the high-voltage conductor from the surrounding metal.','Spark plug terminal':'Receives a voltage pulse from the ignition coil.','Centre electrode':'The spark jumps across the small gap to the ground strap, lighting the mixture.','Ground electrode':'Provides a return path through the plug shell.','Ground strap':'Faces the centre electrode across the spark gap.'})
function card(s){
 selected=s;let g=s.g||s
 detail.hidden=false
 detail.innerHTML='<button class=close aria-label="Close">'+icon('x')+'</button><span class=mono style="color:#ff786d">'+(s.g?'Part #'+s.id:'Assembly group')+'</span><h2>'+ (s.n||g.label)+'</h2><p>'+(funcs[s.n]||descriptions[g.label.replace(/^(Left|Right) /,'')])+'</p><small>'+(s.g?[g.label,s.meta,s.m].filter(Boolean).join(' · '):g.list.length+' selectable pieces')+'</small><div class=row><button id=iso>'+(isolated===s?'Restore':'Isolate')+'</button><button id=focus>Focus</button><button id=parent>'+(s.g?'Group':'List parts')+'</button></div>'
 if(s.cylinder){
 const b=document.createElement('button');b.textContent='Inspect cycle';b.onclick=()=>{switchTo(3);inspectCycle(s.cylinder.phase)};detail.querySelector('.row').append(b)
 }
 let separate=document.createElement('button');separate.textContent='Disassemble';separate.onclick=()=>enter({name:g.label,list:g.list});detail.querySelector('.row').append(separate)
 $('.close').onclick=close
 $('#iso').onclick=()=>{isolated=isolated===s?null:s;refresh();view(null,isolated);card(s)}
 $('#focus').onclick=()=>{view(camera.position.clone().sub(controls.target),s,true)}
 $('#parent').onclick=()=>{if(s.g){if(isolated)isolated=g;card(g);view(null,g)}else{expanded.clear();expanded.add(g);query.value='';renderList();aside.classList.add('open');tree.querySelector('.leaf')?.scrollIntoView({block:'nearest'})}}
 refresh();renderList()
}
function renderList(){
 let q=query.value.toLowerCase().trim().replace(/^#/,'')
 let prev=tree.scrollTop
 tree.innerHTML=''
 for(let g of all()){
 let list=q?g.list.filter(p=>[p.id,p.n,g.label,p.meta,p.m].join(' ').toLowerCase().includes(q)):g.list
 if(!list.length)continue
 let open=q||expanded.has(g),el=document.createElement('div')
 el.className='row'+(hidden.has(g)&&!isolated?' dim':'')+(selected===g?' chosen':'')
 el.innerHTML='<button aria-label="Toggle group" style="flex:none">'+icon(open?'down':'right')+'</button><button>'+g.label+' <small>'+list.length+'</small></button><button class=eye aria-label="Toggle visibility">'+icon(g.list.some(p=>p.on)?'eye':'off')+'</button>'
 let [toggle,pick,eye]=el.children
 toggle.onclick=()=>{if(q)query.value='';if(open)expanded.delete(g);else expanded.add(g);renderList()}
 pick.onclick=()=>choose(g)
 eye.onclick=()=>{isolated=null;if(hidden.has(g))hidden.delete(g);else hidden.add(g);if((selected?.g||selected)===g)close();refresh();renderList()}
 tree.append(el)
 if(open){
 let more=document.createElement('div'),i=0
 function chunk(){more.replaceChildren()
 for(let p of list.slice(i,i+80)){
 let b=document.createElement('button');b.className='leaf'+(selected===p?' chosen':'');b.textContent=p.n+(p.meta?' · '+p.meta:'');b.insertAdjacentHTML('beforeend','<small>#'+p.id+'</small>');b.onclick=()=>choose(p);tree.insertBefore(b,more)
 }
 i+=80;if(i<list.length){let b=document.createElement('button');b.textContent='Load more ('+(list.length-i)+')';b.onclick=chunk;more.append(b)}
 }
 tree.append(more);chunk()
 }
 }
 if(!tree.children.length)tree.innerHTML='<p>No matching parts</p>';tree.scrollTop=q?0:prev
}
function choose(s){
 aside.classList.remove('open');playing=false;controls.autoRotate=false;$('#spin').classList.remove('active')
 if(mode===1){enter(s.g?{name:s.n+' #'+s.id,list:[s]}:{name:s.label,list:s.list});return}
 if(s.g||isolated||hidden.has(s)){isolated=s;view(null,s)}
 card(s);toolbar()
}
function toolbar(){
 bar.hidden=false
 if(mode===2){
 bar.innerHTML='<button class=play title="Play or pause">'+icon(playing?'pause':'play')+'</button><input aria-label="Crank angle" type=range min=0 max=720 value="'+Math.round(angle*180/Math.PI%720)+'"><small></small><select aria-label="Playback speed">'+[3,6,12,24,60].map(n=>'<option '+(n===speed?'selected':'')+' value="'+n+'">'+n+' rpm</option>').join('')+'</select>'
 bar.querySelector('button').onclick=()=>{playing=!playing;toolbar()}
 const pace=bar.querySelector('select')
 if(motor.on){
 pace.innerHTML='<option value="1">Live RPM</option><option value="0.01">1/100×</option>'
 pace.value=String(scaleRPM)
 }
 enhance(pace);pace.onchange=e=>{if(motor.on)scaleRPM=+e.target.value;else speed=+e.target.value;playing=true;bar.querySelector('button').innerHTML=icon('pause')}
 bar.querySelector('input').oninput=e=>{playing=false;angle=e.target.value*Math.PI/180;bar.querySelector('button').innerHTML=icon('play');animate()}
 animate()
 }else{
 bar.innerHTML='<button title="Assembly view">'+icon('cube')+' Assembled</button><input aria-label="Explosion amount" type=range min=0 max=100 value="'+Math.round(spread*100)+'"><button title="Exploded view">'+icon('layers')+' Exploded</button><small>'+Math.round(spread*100)+'%</small>'
 bar.firstElementChild.onclick=()=>switchTo(0);bar.querySelectorAll('button')[1].onclick=()=>switchTo(1)
 bar.querySelector('input').oninput=e=>{spread=+e.target.value/100;mode=spread?1:0;tabs();bar.lastElementChild.textContent=e.target.value+'%';let d=camera.position.clone().sub(controls.target);refresh();view(d,isolated)}
 }
}
function tabs(){document.body.dataset.mode=mode;$('.title p').textContent=mode===1?'Zoom or tap a block to open it':'90° V8  /  4,497 cc';els('nav button').forEach((b,i)=>{b.classList.toggle('chosen',i===mode);b.setAttribute('aria-pressed',i===mode)})}
function normal(){hidden.clear();if(mode===2)for(let g of all())if(!g.internal)hidden.add(g);isolated=null}
function switchTo(i){
 if(!ready)return
 leaveStudy();controls.maxDistance=12500
 lab(i===3);mode=i;tabs();stopSpin();flight=null;$('#phase3d')?.remove()
 if(i===2){let live=document.createElement('div');live.id='phase3d';$('section').append(live)
 live.onpointerdown=e=>{let c=cylinders.find(o=>o.label===e.target.dataset.c);if(c){switchTo(3);inspectCycle(c.phase)}}}
 if(i===3){playing=false;controls.autoRotate=false;tabs();return}resize();spread=i===1?.69:0;playing=i===2;normal();close();aside.classList.remove('open');tabs();view();toolbar()
}
function animate(){moves.forEach(f=>f(angle));dirty=true;if(isolated?.g){let p=isolated.o.getWorldPosition(new vec);camera.position.add(p.clone().sub(controls.target));controls.target.copy(p);controls.update()}
 if(mode===2){let a=Math.round(angle*180/Math.PI)%720;bar.querySelector('input').value=a;bar.querySelector('small').textContent=a+'°'
 let el=$('#phase3d');if(el){
 if(playing&&motor.on&&scaleRPM===1){
 if(el.rendered!=='live'){el.innerHTML=cylinders.map(o=>'<button data-c="'+o.label+'" title="Inspect cycle">'+o.label+'</button>').join('');el.rendered='live'}
 return
 }
 let html=cylinders.map(o=>'<button data-c="'+o.label+'" title="'+o.label+' · Inspect cycle" style="color:'+['#7ed8ff','#c2adff','#ff9650','#f0c39f'][Math.floor(o.phase/180)]+'">'+o.label.split(' ')[1]+' '+(o.phase>346&&o.phase<359?'Spark':['Intake','Compress','Power','Exhaust'][Math.floor(o.phase/180)])+'</button>').join('');if(el.rendered!==html){el.innerHTML=html;el.rendered=html}}}
}
let study=null,task=null,stack=[],tiles=[],locations=new Map(),zoomTimer,zoomHit,zoomPower=0,baseDistance=0
const pinBox=$('#pins'),topBox=$('#benchTop'),bottomBox=$('#benchBottom')
let fitting=null
const full={list:parts,name:'Complete V8'}
const direction=()=>camera.position.clone().sub(controls.target).normalize()
function boundsOf(list){
 const bounds=new T.Box3()
 for(let p of list){
 if(!p.geo.boundingBox)p.geo.computeBoundingBox()
 bounds.union(p.geo.boundingBox.clone().applyMatrix4(p.o.matrixWorld))
 }
 return bounds
}
function clearOffsets(){
 for(let [p,pos] of locations)p.o.position.copy(pos)
 locations.clear()
}
function leaveStudy(){
 clearWork()
 fitting=null;clearTimeout(zoomTimer);zoomPower=0;zoomHit=null
 clearOffsets();study=task=null;stack=[];tiles=[];document.body.classList.remove('study')
 pinBox.replaceChildren();bottomBox.replaceChildren();topBox.replaceChildren()
}
function enter(item,manual=false,fromBack=false){
 clearWork()
 if(!fromBack)stack.push({item:study,manual:task,spread,mode,pos:camera.position.clone(),target:controls.target.clone(),hidden:new Set(hidden),isolated})
 fitting=null;clearTimeout(zoomTimer);zoomPower=0;zoomHit=null;flight=null;stopSpin()
 if(motor.on||motor.rpm)lab(false,true)
 playing=false;mode=1;tabs();spread=0;selected=null;isolated=null
 detail.hidden=true;aside.classList.remove('open');document.body.classList.add('study')
 study=item;task=manual?{done:[],hint:false}:null
 clearOffsets();refresh();root.updateMatrixWorld(true)
 tiles=divide(item.list,item===full)
 if(item.drill){
 let fixed=item.list.filter(p=>!/bolt|screw/i.test(p.n))
 tiles=[{name:item.name==='Flywheel bolts'?'Flywheel discs':'Throttle plate and spindle',list:fixed},...item.list.filter(p=>/bolt|screw/i.test(p.n)).map(p=>({name:p.n+' #'+p.id,list:[p]}))]
 }
 if(!tiles.length)tiles=[item]
 for(let [i,t] of tiles.entries()){
 t.index=i;t.bounds=boundsOf(t.list);t.center=t.bounds.getCenter(new vec)
 for(let p of t.list)locations.set(p,p.o.position.clone())
 }
 if(task){
 task.order=tiles.slice().sort((a,b)=>b.list.length-a.list.length||b.bounds.getSize(new vec).length()-a.bounds.getSize(new vec).length())
 if(item.drill)task.order=tiles.slice()
 else task.order.sort((a,b)=>Number(!!fasteners(a).length)-Number(!!fasteners(b).length))
 if(item===full)task.order=all().slice().sort((a,b)=>priority(a)-priority(b)).map(g=>tiles.find(t=>t.list===g.list||t.list[0].g===g))
 }
 study.amount=study.amount??1
 topBox.innerHTML='<button id=upLevel>← Back</button><div><h2></h2><small></small></div>'
 topBox.querySelector('h2').textContent=item.name
 topBox.querySelector('small').textContent=task?'Drag to fit · Tighten fasteners':item.list.length===1?'Individual component':item.list.length+' parts · Zoom or tap to open a section'
 $('#upLevel').onclick=backLevel
 if(task)drills()
 buildDock()
 resize()
}
function priority(g){
 return ['Crankcase','Crankshaft','pistons','cylinder head','valvetrain','timing chain','timing cover','drive','flywheel','runners','plenum','header'].findIndex(x=>g.label.includes(x))
}
function backLevel(){
 if(fastening&&task)task.done.pop()
 let prev=stack.pop()
 if(!prev){switchTo(1);return}
 if(prev.item){
 enter(prev.item,!!prev.manual,true)
 if(prev.manual){task.done=prev.manual.done.slice();buildDock();layout()}
 }else{
 switchTo(prev.mode);spread=prev.spread;hidden=prev.hidden;isolated=prev.isolated;refresh();toolbar();renderList()
 }
 flight=null;camera.position.copy(prev.pos);controls.target.copy(prev.target);controls.update();dirty=true
}
function buildDock(){
 chosenPart=null
 bottomBox.replaceChildren();pinBox.replaceChildren()
 function action(label,handler,cls=''){
 const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=handler;bottomBox.append(b);return b
 }
 function message(title,body){
 const wrap=document.createElement('div');wrap.className='prompt';wrap.setAttribute('aria-live','polite')
 const b=document.createElement('b'),p=document.createElement('p')
 b.textContent=title;p.textContent=body;wrap.append(b,p);bottomBox.append(wrap)
 }
 if(study.list.length===1){
 const p=study.list[0]
 message([p.m,p.meta].filter(Boolean).join(' · '),funcs[p.n]||descriptions[p.g.label.replace(/^(Left|Right) /,'')]||p.g.label)
 if(p.cylinder)action('Inspect cycle',()=>{switchTo(3);inspectCycle(p.cylinder.phase)})
 return
 }
 if(task){
 let n=task.done.length,next=task.order[n]
 if(next){
 message((n+1)+' / '+tiles.length+'   ·   Fit '+next.name,'Drag the piece or its number to FIT.')
 action('Hint',()=>{task.hint=true;pinBox.children[next.index].classList.add('hint');bottomBox.querySelector('p').textContent='Choose '+(next.index+1)+' · '+next.name})
 }else message('Assembly complete',tiles.length+' of '+tiles.length+' fitted. Rotate to check your work.')
 action('Undo',()=>{task.done.pop();task.hint=false;buildDock();layout()}).disabled=!n
 action(next?'Exit task':'Finish',backLevel,'primary')
 }else{
 let label=document.createElement('label');label.innerHTML='Separate <input type=range min=0 max=100 aria-label="Separate pieces">'
 let input=label.querySelector('input');input.value=study.amount*100;input.oninput=()=>{study.amount=+input.value/100;layout(direction())}
 bottomBox.append(label)
 action('Assemble by hand',()=>enter(study,true),'primary')
 }
 if(!task||task.done.length<tiles.length){
 const s=document.createElement('select');s.setAttribute('aria-label',task?'Select number':'Open piece')
 s.add(new Option(task?'Select number':'Choose a piece',''))
 for(let t of tiles){
 if(task?.done.includes(t.index))continue
 s.add(new Option(String(t.index+1)+(task?'':' · '+t.name),String(t.index)))
 }
 s.onchange=()=>{if(s.value!==''){const index=+s.value;s.selectedIndex=0;s.sync();pickTile(tiles[index])}}
 bottomBox.append(s);enhance(s)
 }
 for(let t of tiles){
 const b=document.createElement('button');b.textContent=t.index+1;b.title=t.name;b.setAttribute('aria-label',(task?'Fit ':'Open ')+(t.index+1)+' · '+t.name)
 b.onclick=e=>{if(!task||e.detail===0)pickTile(t)};pinBox.append(b)
 }
}
function pickTile(tile){
 if(!tile||study.list.length===1)return
 if(fitting)place(Infinity)
 if(!task){enter(tile);return}
 selectPiece(tile)
}
const mark=document.createElement('button')
mark.id='dropSpot';mark.hidden=true;mark.textContent='FIT';mark.setAttribute('aria-label','Fit selected piece here')
$('section').insertBefore(mark,pinBox)
let drag=null,chosenPart=null,fastening=false,seatTimer
function tip(text){const el=bottomBox.querySelector('p');if(el)el.textContent=text}
function clearWork(){
 clearTimeout(seatTimer);resetTool();fastening=false;drag=null;chosenPart=null;mark.hidden=true
 if(controls)controls.enabled=true
 document.body.classList.remove('carrying','seating')
}
function toScreen(pt){
 const v=pt.clone().project(camera)
 return {x:canvas.offsetLeft+(1+v.x)*canvas.clientWidth/2,y:canvas.offsetTop+(1-v.y)*canvas.clientHeight/2,z:v.z}
}
function marker(){
 const next=task?.order[task.done.length]
 mark.hidden=!next||fastening
 if(mark.hidden)return
 const {x,y,z}=toScreen(next.center)
 mark.hidden=Math.abs(z)>1||x<canvas.offsetLeft||x>canvas.offsetLeft+canvas.clientWidth||y<canvas.offsetTop||y>canvas.offsetTop+canvas.clientHeight
 mark.style.left=x+'px';mark.style.top=y+'px'
 mark.classList.toggle('armed',!!chosenPart)
}
function selectPiece(t){
 if(!task||fastening||task.done.includes(t.index))return
 chosenPart=t;stopSpin();flight=null
 for(const [i,b] of [...pinBox.children].entries())b.classList.toggle('picked',i===t.index)
 mark.classList.add('armed')
 tip('Selected '+(t.index+1)+'. Tap FIT or drag the piece to the ring.')
}
mark.onclick=()=>{
 if(!chosenPart){tip('Choose a loose piece first.');return}
 sound();const t=chosenPart
 if(t!==task.order[task.done.length]){tip('That is '+t.name+'. Try again.');clink('miss');return}
 chosenPart=null;commitPiece(t)
}
function commitPiece(tile){
 if(fastening)return
 fastening=true;stopSpin();flight=null;controls.enabled=false;mark.hidden=true
 document.body.classList.add('seating')
 const before=tile.list.map(p=>p.o.position.clone()),from=camera.position.clone(),aim=controls.target.clone()
 task.done.push(tile.index);task.hint=false
 const jobs=fasteners(tile)
 tip(jobs.length?'Seating the part before fastening…':'Fitting the part…')
 pinBox.children[tile.index].hidden=true
 layout(direction())
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 if(!reduced){
 fitting={before,tile,from,aim,end:camera.position.clone(),target:controls.target.clone(),start:performance.now()}
 place(fitting.start)
 }
 const start=toScreen(tile.center)
 holdAt(start.x+12,start.y+8,true)
 seatTimer=setTimeout(()=>{
 if(fitting)place(Infinity)
 hideHand();clink('seat')
 function end(undo){
 if(undo)task.done.pop()
 clearWork();buildDock();layout(direction())
 }
 tighten(jobs,()=>end(false),()=>end(true))
 },reduced?30:490)
}
function stopDrag(reject=false){
 if(!drag)return
 const d=drag;drag=null;controls.enabled=true
 document.body.classList.remove('carrying')
 mark.classList.remove('near')
 for(let [i,p] of d.tile.list.entries())p.o.position.copy(d.before[i])
 dirty=true
 if(reject){chosenPart=null;clink('miss')}
 hideHand()
}
function beginDrag(e,t){
 if(!t||task.done.includes(t.index)||fastening||drag||!e.isPrimary||e.button!==0)return
 e.stopImmediatePropagation();e.preventDefault();sound();flight=null;stopSpin()
 controls.enabled=false
 const box=$('section').getBoundingClientRect(),origin=toScreen(t.pin)
 drag={tile:t,id:e.pointerId,x:e.clientX,y:e.clientY,box,origin,before:t.list.map(p=>p.o.position.clone()),quats:t.list.map(p=>p.o.parent.getWorldQuaternion(new T.Quaternion()).invert()),moved:false}
 $('section').setPointerCapture(e.pointerId)
 document.body.classList.add('carrying')
}
function moveDrag(e){
 const d=drag
 if(!d||e.pointerId!==d.id)return
 e.preventDefault();e.stopImmediatePropagation()
 if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return
 d.moved=true
 const x=e.clientX-d.box.left,y=e.clientY-d.box.top
 const target=toScreen(task.order[task.done.length].center)
 const dist=Math.hypot(x-target.x,y-target.y)
 d.near=dist<Math.max(40,Math.min(70,canvas.clientWidth*.09))
 mark.classList.toggle('near',d.near)
 const world=new vec((x-canvas.offsetLeft)*2/canvas.clientWidth-1,1-(y-canvas.offsetTop)*2/canvas.clientHeight,d.origin.z).unproject(camera)
 const delta=world.sub(d.tile.pin)
 for(let [i,p] of d.tile.list.entries())p.o.position.copy(d.before[i]).add(delta.clone().applyQuaternion(d.quats[i]))
 holdAt(x+11,y);dirty=true
}
function releaseDrag(e){
 if(!drag||e.pointerId!==drag.id)return
 e.stopImmediatePropagation();e.preventDefault()
 const d=drag,t=d.tile
 if(!d.moved){stopDrag();selectPiece(t);return}
 moveDrag(e)
 if(!d.near||t!==task.order[task.done.length]){
 tip(d.near?'That is '+t.name+'. Find the requested piece.':'Drop inside the FIT ring. Try again.')
 stopDrag(true);return
 }
 drag=null;chosenPart=null;document.body.classList.remove('carrying');mark.classList.remove('near')
 commitPiece(t)
}
function bindDrag(){
 const stage=$('section')
 stage.addEventListener('pointerdown',e=>{
 if(!task||fastening||!e.isPrimary||e.button!==0)return
 const b=e.target.closest('#pins button')
 if(b){beginDrag(e,tiles[+b.textContent-1]);return}
 if(e.target!==canvas||$('#pan').classList.contains('active'))return
 const p=hitAt(e.clientX,e.clientY)
 if(p)beginDrag(e,tiles.find(t=>t.list.includes(p)))
 },true)
 stage.addEventListener('pointermove',moveDrag,true)
 stage.addEventListener('pointerup',releaseDrag,true)
 for(const name of ['pointercancel','lostpointercapture'])stage.addEventListener(name,e=>{if(e.pointerId===drag?.id)stopDrag()},true)
 window.addEventListener('blur',()=>stopDrag())
}
function drills(){
 const s=document.createElement('select');s.setAttribute('aria-label','Practice task')
 s.add(new Option('Tool drills',''))
 s.add(new Option('Spanner · flywheel','bolt'))
 s.add(new Option('Screwdriver · throttle','screw'))
 s.add(new Option('Full V8','full'))
 s.onchange=()=>{
 if(!s.value)return
 if(s.value==='full'){enter(full,true);return}
 const bolt=s.value==='bolt',g=groups[bolt?'Rear flywheel':'Right intake plenum']
 const pieces=g.list.filter(p=>bolt?p.n==='Hex bolt'||p.n==='Flywheel disc':p.n==='Throttle plate'||p.n==='Throttle spindle'||p.n==='Plate screw')
 enter({name:bolt?'Flywheel bolts':'Throttle plate',list:pieces,drill:true},true)
 }
 topBox.append(s);enhance(s)
}

function place(now){
 const f=fitting,a=Math.min(1,Math.max(0,(now-f.start)/430)),k=a*a*(3-2*a)
 f.tile.list.forEach((p,i)=>p.o.position.lerpVectors(f.before[i],locations.get(p),k))
 camera.position.lerpVectors(f.from,f.end,k)
 controls.target.lerpVectors(f.aim,f.target,k);controls.update();dirty=true
 if(a>=1)fitting=null
}
function layout(dir){
 fitting=null
 if(!study)return
 for(let [p,pos] of locations)p.o.position.copy(pos)
 root.updateMatrixWorld(true)
 const n=tiles.length,whole=boundsOf(study.list),origin=whole.getCenter(new vec)
 const facing=(dir||(study.drill?new vec(-.085,1,.14):new vec(.095,-1,.115))).clone().normalize(),right=new vec().crossVectors(camera.up,facing).normalize(),up=new vec().crossVectors(facing,right).normalize()
 const aspect=camera.aspect,cols=Math.min(n,Math.max(1,Math.round(Math.sqrt(n*aspect)))),rows=Math.ceil(n/cols)
 const gap=Math.max(...tiles.map(t=>t.bounds.getSize(new vec).length()))*1.11
 const amount=task?1:study.amount
 const fit=new T.Box3()
 for(let t of tiles){
 let i=t.index,col=i%cols,row=Math.floor(i/cols),count=Math.min(cols,n-row*cols)
 let target=origin.clone().add(new vec((col-(count-1)/2)*gap,0,((rows-1)/2-row)*gap))
 if(task){
 // Reserve the middle for the growing assembly, splitting loose parts into two trays.
 if(cols>1)target.x+=(col<cols/2?-1:1)*(gap*.62+whole.getSize(new vec).x*.5)
 else target.z+=(row<rows/2?1:-1)*(gap*.62+whole.getSize(new vec).z*.5)
 }
 let offset=target.clone().sub(origin);target.copy(origin).addScaledVector(right,offset.x).addScaledVector(up,offset.z)
 let shift=target.sub(t.center).multiplyScalar(task?.done.includes(i)?0:amount)
 t.pin=t.center.clone().add(shift)
 fit.union(t.bounds.clone().translate(shift))
 for(let p of t.list){
 const local=shift.clone().applyQuaternion(p.o.parent.getWorldQuaternion(new T.Quaternion()).invert())
 p.o.position.add(local)
 }
 }
 if(task)fit.union(whole)
 const center=fit.getCenter(new vec),dim=fit.getSize(new vec)
 const extent=v=>Math.abs(v.x)*dim.x+Math.abs(v.y)*dim.y+Math.abs(v.z)*dim.z
 const dist=Math.max(6,Math.max(extent(right)/aspect,extent(up))*2.03+extent(facing)*.42)
 controls.maxDistance=Math.max(12500,dist*3);camera.far=Math.max(18000,dist*4);camera.updateProjectionMatrix();baseDistance=dist
 controls.target.copy(center)
 camera.position.copy(facing).multiplyScalar(dist).add(center)
 flight=null;controls.update();update()
}
function pins(){
 marker()
 if(!study||!pinBox.children.length)return
 camera.updateMatrixWorld()
 for(let t of tiles){
 const b=pinBox.children[t.index],v=t.pin.clone().project(camera)
 b.hidden=drag?.tile===t||task?.done.includes(t.index)||(!task&&study.amount<.24)||Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1
 b.style.left=canvas.offsetLeft+(v.x+1)*canvas.clientWidth/2+'px'
 b.style.top=canvas.offsetTop+(1-v.y)*canvas.clientHeight/2+Math.min(46,canvas.clientHeight/(2.75*Math.ceil(tiles.length/Math.round(Math.sqrt(tiles.length*camera.aspect)))))+'px'
 }
}
function hitAt(x,y){
 const r=canvas.getBoundingClientRect()
 point.set((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height)
 camera.updateMatrixWorld();ray.setFromCamera(point,camera)
 const hit=ray.intersectObjects([...parts.filter(p=>p.shell&&p.on).map(p=>p.o),...batches.filter(m=>m.count)],false)[0]
 return hit&&(hit.object.userData.part||hit.object.userData.picks[hit.instanceId])
}
function zoomStudy(x,y,delta){
 if(mode!==1||task||study?.list.length===1)return
 if(delta<=0){fitting=null;clearTimeout(zoomTimer);zoomPower=0;zoomHit=null;return}
 if(!zoomHit)zoomHit=hitAt(x,y)
 if(!zoomHit&&study){
 const c=canvas.getBoundingClientRect()
 let min=35
 for(let t of tiles){
 const v=t.pin.clone().project(camera),d=Math.hypot(x-c.left-(v.x+1)*c.width/2,y-c.top-(1-v.y)*c.height/2)
 if(d<min){min=d;zoomHit=t.list[0]}
 }
 }
 if(!zoomHit)return
 zoomPower+=delta;clearTimeout(zoomTimer)
 zoomTimer=setTimeout(()=>{
 const p=zoomHit,d=zoomPower;zoomHit=null;zoomPower=0
 if(d<.22||!p||mode!==1||task)return
 if(study)pickTile(tiles.find(t=>t.list.includes(p)))
 else enter({name:p.g.label,list:p.g.list})
 },240)
}
function listenStudy(){
 pinBox.addEventListener('wheel',e=>{
 if(!task&&e.deltaY<0&&e.target.matches('button'))pickTile(tiles[+e.target.textContent-1])
 },{passive:true})
 const touch=new Map();let distance=0
 canvas.addEventListener('wheel',e=>zoomStudy(e.clientX,e.clientY,-e.deltaY*(e.deltaMode?.05:.0014)),{capture:true,passive:true})
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){touch.set(e.pointerId,e);distance=0}},true)
 canvas.addEventListener('pointermove',e=>{
 if(!touch.has(e.pointerId))return
 touch.set(e.pointerId,e)
 if(touch.size===2){
 const [a,b]=touch.values(),d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
 if(distance&&d>0)zoomStudy((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.log(d/distance))
 distance=d
 }
 },true)
 for(let type of ['pointerup','pointercancel'])canvas.addEventListener(type,e=>{touch.delete(e.pointerId);distance=0},true)
 $('#practice').onclick=()=>enter(full,true)
}

function bind(){
 bindDrag()
 listenStudy()
 els('nav button').forEach((b,i)=>b.onclick=()=>switchTo(i))
 $('#reset').onclick=()=>{lab(mode===3,true);$('#camera').value='hero';$('#camera').sync();if($('#pan').classList.contains('active'))$('#pan').click();if(mode===3)return;expanded.clear();query.value='';angle=0;animate();controls.autoRotate=false;$('#spin').classList.remove('active');switchTo(0)}
 $('#mobile').onclick=()=>{aside.classList.toggle('open');if(aside.classList.contains('open'))query.focus({preventScroll:true})}
 $('#shut').onclick=()=>aside.classList.remove('open')
 $('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.querySelector('header').style.display='none';$('main').style.height='100dvh';resize();let b=document.createElement('button');b.innerHTML=icon('full');b.onclick=()=>{b.remove();$('header').style.display='';$('main').style.height='';resize()};$('.tools').append(b)}}
 $('#collapse').onclick=()=>{query.value='';expanded.clear();renderList()}
 query.oninput=renderList
 $('#show').onclick=()=>{hidden.clear();isolated=null;close();view();aside.classList.remove('open')}
 $('#state').onclick=()=>{isolated=null;close();view()}
 $('#info').onclick=()=>{close();detail.hidden=false;detail.innerHTML='<button class=close>'+icon('x')+'</button><b>About this model</b><p>This independent educational model shows how a four-stroke, flat-plane V8 works. Select a part on the engine, or search by name or ID to see it alone. Use the arrows to expand a group and the eye to hide it.</p><p>Counts include repeated pieces and surface details. IDs belong to this model. Dimensions, materials, timing chains and valve motion are illustrative. No factory CAD or parts catalogue was used.</p><p>Drag to orbit, pinch to zoom and use two fingers to pan.</p>';$('.close').onclick=close}
 $('#fit').onclick=()=>view(null,isolated,true)
 $('#camera').onchange=()=>{stopSpin();view(null,isolated,true)}
 $('#pan').onclick=()=>{let pan=$('#pan').classList.toggle('active');controls.mouseButtons.LEFT=pan?T.MOUSE.PAN:T.MOUSE.ROTATE;controls.touches.ONE=pan?T.TOUCH.PAN:T.TOUCH.ROTATE;$('#pan').ariaPressed=String(pan);stopSpin()}
 controls.addEventListener('start',()=>{if(fitting)place(Infinity);flight=null;stopSpin()})
 canvas.ondblclick=()=>{if(!study&&selected)view(camera.position.clone().sub(controls.target),selected,true)}
 window.addEventListener('motorchange',()=>{scaleRPM=1;if(mode===2){playing=motor.on;toolbar()}})
 $('#spin').onclick=()=>{flight=null;$('#spin').classList.toggle('active',controls.autoRotate=!controls.autoRotate)}
 for(let [id,k] of [['zin',.8],['zout',1.25]])$('#'+id).onclick=()=>{let d=camera.position.clone().sub(controls.target);let r=canvas.getBoundingClientRect();zoomStudy(r.left+r.width/2,r.top+r.height/2,k<1?.25:-1);fly(d,controls.target.clone(),Math.max(3,Math.min(12500,d.length()*k)))}
 let start
 canvas.addEventListener('pointerdown',e=>{start=e.isPrimary?[e.clientX,e.clientY]:null;aside.classList.remove('open')})
 canvas.addEventListener('pointerup',e=>{
 if($('#pan').classList.contains('active')||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
 let r=canvas.getBoundingClientRect();point.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height)
 ray.setFromCamera(point,camera)
 let hit=ray.intersectObjects([...parts.filter(p=>p.shell&&p.on).map(p=>p.o),...batches.filter(m=>m.count)],false)[0]
 if(!hit){if(!study)close();return}if(playing){playing=false;toolbar()}
 let p=hit.object.userData.part||hit.object.userData.picks[hit.instanceId]
 if(study){pickTile(tiles.find(t=>t.list.includes(p)));return}
 if(mode===1){enter({name:p.g.label,list:p.g.list});return}
 card(p)
 })
 new ResizeObserver(()=>{if(mode!==3&&canvas.clientHeight&&Math.abs(camera.aspect-canvas.clientWidth/canvas.clientHeight)>.001)resize()}).observe(canvas)
 window.onresize=resize;window.onkeydown=e=>{if(document.querySelector("#torque").open)return;if(mode!==3&&e.key==='Escape'){if(study){backLevel();return}isolated=null;aside.classList.remove('open');close();view()}}
}
async function init(){
 await build(scene)
 $('#total').textContent=parts.length.toLocaleString('en-US');$('#count').textContent=parts.length.toLocaleString('en-US')+' parts';$('#groups').textContent=all().length+' groups'
 if(!canvas.getContext('webgl2',{antialias:true,alpha:true}))renderer=software(canvas,parts);else{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8))
 const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
 room.rotation.x=Math.PI/2;room.position.set(0,0,-3.5)
 for(let [x,y,z,w,h,col] of [[-5,5,-7,1.5,12,0xffe5ce],[8,3,1,2,11,0xcce1ff],[0,8,6,14,1,0xffffff],[1,-4,-5,10,.6,0xb8d6ff]]){
 let panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}));panel.material.color.multiplyScalar(5);panel.position.set(x,y,z);panel.lookAt(0,0,0);room.add(panel)
 }
 scene.environment=pm.fromScene(room,.012).texture;scene.environmentIntensity=.89;room.dispose();pm.dispose()
 let light=new T.DirectionalLight(0xfff4e9,2.05);light.position.set(3,-4,7);scene.add(light)
 let rim=new T.DirectionalLight(0xcee4ff,2.4);rim.position.set(-2,3,4);scene.add(rim)}
 controls=new OrbitControls(camera,canvas);controls.minDistance=3;controls.maxDistance=12500;controls.autoRotateSpeed=.95;controls.zoomToCursor=true;controls.rotateSpeed=.69;controls.addEventListener('change',()=>dirty=true)
 bind();ready=true;animate();switchTo(0);status.hidden=true
 let time=performance.now()
 function frame(now){
 let dt=Math.min(.45,(now-time)/1000);time=now
 if(mode===3){requestAnimationFrame(frame);return}
 if(fitting)place(now)
 if(flight){
 let a=flight,t=Math.min(1,(now-a.time)/490);t=t*t*(3-2*t)
 controls.target.lerpVectors(a.origin,a.target,t)
 camera.position.copy(a.from).applyQuaternion(new T.Quaternion().slerp(a.q,t)).multiplyScalar(a.r+(a.d-a.r)*t).add(controls.target)
 controls.update();dirty=true;if(t>=1)flight=null
 }
 const linked=mode!==2?!isolated:playing||(!motor.on&&motor.degrees>0)
 if(!study&&linked){
 const degrees=motor.degrees*(mode===2?scaleRPM:1)||(!motor.on&&mode===2&&playing?dt*speed*6:0)
 if(degrees){angle+=degrees*Math.PI/180;animate()}
 }
 if(controls.autoRotate)controls.update(dt)
 if(renderer.motion?.(!!(drag||fitting||flight||controls.autoRotate||playing||motor.rpm>1&&!isolated&&mode!==2)))dirty=true
 if(dirty)draw()
 requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
init().catch(e=>{status.textContent='3D view unavailable · '+e.message;console.error(e)})
