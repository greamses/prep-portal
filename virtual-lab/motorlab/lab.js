import {icon} from "./icons.js"
import {installControls} from "./cockpit.js"
import {clink,sound,quiet,tickSound} from './audio.js'
import {advance} from './timing.js'
export const motor={rpm:0,on:false,degrees:0}
let coasting=false
const live=()=>(run||coasting)&&!paused&&+$('#pace').value===0
import {draw} from './cut.js'
const $=s=>document.querySelector(s),steps=Array.from(document.querySelectorAll('#steps button'))
let catchTime=0,a=405,rpm=0,run=false,crank=0,paused=true,held=false,zoom=false,labels=true,dirty=true,last=''
const names=['Intake','Compression','Power','Exhaust'],colors=['#71cfff','#b2a2ff','#ffa555','#e2b49d']
const explain=['The piston moves down. Pressure inside falls and air enters through the open intake valve. The injector sprays fuel directly into the cylinder.','The piston rises with both valves shut. The trapped mixture takes up less space, raising its pressure and temperature.','Burning fuel heats the gas. The expanding gas pushes the piston down and turns the crank through the connecting rod.','The piston rises and pushes burnt gases out through the open exhaust valve. At the top, a new cycle begins.']
function select(v){a=(v+720)%720;paused=true;dirty=true;sync()}
function sync(){
 $('#pace').sync?.()
 let stage=Math.floor(a/180),flash=a>=346&&a<359,fire=a>=359&&a<=455,inject=a>35&&a<138
 let key=live()?'live'+zoom+labels:[stage,flash,fire,inject,paused,run,a%180===0,zoom,labels,$('#pace').value].join()
 $('#degrees').value=Math.floor(a)+'°';$('#phase').value=Math.floor(a)
 if(key===last)return
 last=key
 $('#lab').style.setProperty('--tone',flash?'#c8c2ff':colors[stage]);steps.forEach((b,i)=>b.classList.toggle('on',i===stage))
 $('#stroke').textContent=flash?'Ignition':fire?'Combustion':inject?'Fuel injection':names[stage]
 $('#range').textContent=names[stage]+' · '+stage*180+'–'+(stage+1)*180+'°'
 $('#explain').textContent=flash?'An electrical discharge crosses the spark plug gap just before top dead centre. It lights a small region of the compressed mixture.':fire?'The flame spreads from the spark plug. Pressure builds as the mixture burns, then expanding gases drive the piston down.':explain[stage]
 $('#facts').innerHTML=[['Piston',a%180<.0001?(a%360<.0001?'At TDC':'At BDC'):stage%2?'Rising ↑':'Falling ↓'],['Spark plug',flash?'Firing':'Off'],['Intake valve',stage===0&&a>0?'Open':'Closed'],['Exhaust valve',stage===3&&a>540?'Open':'Closed']].map(([n,v])=>'<span>'+n+'<b>'+v+'</b></span>').join('')
 if(live()){
 steps.forEach(b=>b.classList.remove('on'))
 $('#lab').style.setProperty('--tone','#71cfff')
 $('#stroke').textContent='Real time'
 $('#range').textContent='1× RPM'
 $('#explain').textContent='Each cylinder completes a cycle every two turns. Pause to inspect this instant, or choose Study to see the spark and combustion in slow motion.'
 $('#facts').innerHTML=''
 }
 $('#note').textContent=(paused?'Study frame paused':+$('#pace').value===0?'Crankshaft linked to live RPM':(720/+$('#pace').value).toFixed(1)+' s per teaching cycle')+' · '+(run?'Simulated RPM shown above.':'Engine off. Preview any stroke.')
 $('#pauseLab').innerHTML=icon(paused?'play':'pause')
 $('#zoomLab').textContent=zoom?'Full stroke':'Chamber +'
 $('#labels').classList.toggle('lit',labels)
}
function toggle(){
 coasting=live()&&rpm>0;run=!run;motor.on=run;document.body.classList.toggle('running',run);release();crank=run?.83:0;paused=!run&&!coasting
 showIgnition(run?'on':'off')
 window.dispatchEvent(new Event('motorchange'))
 if(run){catchTime=performance.now()+830;a=0;$('#pace').value='0';sound()}
 sync();dirty=true
}
const controls=[installControls('power','boost'),installControls('start','rev')]
let state='off',timer,pressedAt=0,pressure=0,slide=null,owner=null
function showIgnition(next){
 clearTimeout(timer)
 state=next
 document.body.classList.toggle('turning',state==='turn')
 document.body.classList.toggle('armedKey',state==='ready')
 for(const {key,gas} of controls){
 const label={off:'Turn key',turn:'Ignition II',ready:'Press start',on:'Turn off'}[state]
 key.querySelector('span').textContent=label
 key.setAttribute('aria-label',({off:'Turn ignition key to II',turn:'Turning ignition key',ready:'Press ENGINE START',on:'Turn key to 0 to stop engine'})[state])
 key.title=key.getAttribute('aria-label')
 gas.disabled=!run
 }
}
function release(){
 held=false;pressure=0;owner=null;slide=null
 for(const {gas} of controls){gas.style.setProperty('--tilt','0deg');gas.querySelector('span').textContent='Accelerator'}
}
function power(){
 if(state==='turn')return
 if(run||state==='ready'){toggle();return}
 sound().then(()=>clink('seat'));showIgnition('turn')
 timer=setTimeout(()=>{showIgnition('ready');clink('turn')},430)
}
function press(gas,y){
 if(!run||owner)return
 owner=gas;held=true;pressedAt=performance.now();pressure=.16;slide=y===undefined?null:{y}
}
for(const {key,gas} of controls){
 key.onclick=power
 gas.onpointerdown=e=>{if(!run||!e.isPrimary||e.button!==0)return;gas.setPointerCapture(e.pointerId);press(gas,e.clientY)}
 gas.onpointermove=e=>{
 if(owner!==gas||!slide||!e.isPrimary)return
 if(slide.origin===undefined&&Math.abs(e.clientY-slide.y)>5)slide.origin=pressure
 if(slide.origin!==undefined)pressure=Math.max(0,Math.min(1,slide.origin+(e.clientY-slide.y)/95))
 }
 gas.onpointerup=gas.onlostpointercapture=gas.onpointercancel=gas.onblur=()=>{if(owner===gas)release()}
 gas.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)press(gas)}}
 gas.onkeyup=e=>{if([' ','Enter'].includes(e.key))release()}
 gas.oncontextmenu=e=>e.preventDefault()
}
showIgnition('off')
window.addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{old=performance.now();if(document.hidden){release();quiet()}})
$('#pauseLab').onclick=()=>{paused=!paused;dirty=true;if(!run&&!+$('#pace').value)$('#pace').value='60';sync()}
$('#phase').oninput=e=>select(+e.target.value)
$('#pace').onchange=()=>{if(!run&&!+$('#pace').value){$('#pace').value='60'}paused=false;sync()}
$('#back').onclick=()=>select(Math.floor(a)-5)
$('#forward').onclick=()=>select(Math.floor(a)+5)
steps.forEach((b,i)=>b.onclick=()=>select(i*180+90))
for(let [id,v] of [['fuel',86],['spark',350],['flame',397]])$('#'+id).onclick=()=>{zoom=true;select(v)}
$('#labels').onclick=()=>{labels=!labels;dirty=true;sync()}
$('#zoomLab').onclick=()=>{zoom=!zoom;dirty=true;sync()}
$('#learn').onclick=()=>{release();paused=true;dirty=true;sync();$('#guide').showModal();quiet()}
$('#dismiss').onclick=()=>$('#guide').close()
const quiz=[
 ['Which stroke delivers work to the crankshaft?',['Compression','Power','Intake'],1,'Expanding hot gases push the piston down during the power stroke.'],
 ['Why does ignition start before the piston reaches the top?',['Burning takes time','The exhaust valve needs cooling','It opens the intake valve'],0,'The flame needs time to spread. Ignition timing changes with engine conditions.'],
 ['At 3,000 rpm, how many times does one cylinder fire each second?',['50','200','25'],2,'3,000 ÷ 60 gives 50 revolutions per second. One cycle takes two revolutions.'],
 ['Which component converts piston movement into rotation?',['Camshaft','Crankshaft','Spark plug'],1,'The connecting rod pushes on an offset crankpin.']]
let q=0,score=0
function ask(){
 let el=$('#quiz')
 if(q===quiz.length){el.innerHTML='<p>You scored '+score+' / '+q+'</p><button>Try again</button>';el.lastChild.onclick=()=>{q=score=0;ask()};return}
 let [question,answers,correct,why]=quiz[q]
 el.innerHTML='<p>'+(q+1)+'. '+question+'</p>'+answers.map(s=>'<button>'+s+'</button>').join('')+'<output></output>'
 el.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
 el.querySelectorAll('button').forEach(n=>n.disabled=true)
 score+=+(i===correct)
 el.lastChild.textContent=(i===correct?'Correct. ':'Answer — '+answers[correct]+'. ')+why
 let next=document.createElement('button');next.textContent=q===3?'See score':'Next question';next.onclick=()=>{q++;ask()};el.append(next);next.scrollIntoView({block:'nearest'})
 })
}
ask();sync()
let old=performance.now(),tick=0,first=true
function frame(now){
 let dt=Math.max(0,(now-old)*.001);old=now;motor.degrees=0;requestAnimationFrame(frame)
 if(document.hidden||$('#guide').open)return
 if(held&&slide?.origin===undefined)pressure=Math.min(1,.16+Math.max(0,performance.now()-pressedAt)/780)
 let t=held?pressure:0
 if(run||rpm>0){
 crank=Math.max(0,crank-dt)
 let target=!run?0:crank>0?230+45*Math.sin(now*.04):900+t*8100+(1-t)*950*Math.exp(-Math.max(0,now-catchTime)/270)+(1-t)*14*Math.sin(now*.008)
 const motion=advance(rpm,target,dt);rpm=motion.rpm;motor.degrees=motion.degrees
 if(!run&&rpm<2)rpm=0
 motor.rpm=rpm;tickSound(rpm,t,run,crank)
 }
 if(now-tick>32){
 $('#digits').textContent=Math.round(rpm).toLocaleString('en-US')
 $('#dial').style.setProperty('--rpm',rpm/90+'%')
 tick=now
 $('#rpm').textContent=Math.round(rpm).toLocaleString('en-US');$('#ign').textContent=!run?state==='ready'?'Ready':state==='turn'?'Key II':rpm?'Stopping':'Off':crank?'Cranking':t>.01?'Revving':rpm>1050?'Coasting':'Idle'
 $('#signal').textContent=$('#ign').textContent;$('#tach i').style.width=rpm/90+'%';$('#tach i').style.setProperty('--g',900000/Math.max(1,rpm)+'%')
 if(held)for(const {gas} of controls){gas.style.setProperty('--tilt',(-t*39)+'deg');gas.querySelector('span').textContent=Math.round(t*100)+'%'}
 $('#fires').textContent=run&&!crank?Math.round(rpm/15):'0';$('#speed').textContent=(rpm*.162/60).toFixed(1)
 }
 if(!paused){
 a=(a+(+$('#pace').value*dt||motor.degrees))%720;dirty=true
 if(document.body.classList.contains('lab'))sync()
 }
 if(coasting&&!rpm){coasting=false;if(!+$('#pace').value)paused=true;dirty=true;sync()}
 if(!document.body.classList.contains('lab'))return
 if(dirty||first){draw($('#cut'),a,labels,zoom,live());dirty=false;first=false}
}
new ResizeObserver(()=>dirty=true).observe($('#cut'))
window.addEventListener('load',()=>dirty=true)
requestAnimationFrame(frame)
export function lab(on,reset=false){
 document.body.classList.toggle('lab',on);dirty=true;if(on)sync()
 release();if(reset){if(run)toggle();showIgnition('off');quiet();rpm=motor.rpm=motor.degrees=0;tickSound(0,0,false,0);paused=true}
 if(reset){coasting=false;zoom=false;labels=true;a=405;$('#pace').value=60;sync()}
}
export function inspectCycle(angle){zoom=false;select(angle)}
