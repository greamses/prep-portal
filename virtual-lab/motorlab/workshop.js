import {clink,sound} from './audio.js'
const $=s=>document.querySelector(s)
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
// Side view of a mechanic's glove, with the grip centred on the tool shaft.
const glove=`<g stroke="#11151b" stroke-width="1.6" stroke-linejoin="round">
<path fill="url(#rub)" d="M47-22L109-29 118 26 45 23Z"/>
<path fill="url(#grip)" d="M-26-26Q-15-47 11-38L61-26 60 25Q42 38 7 35L-18 28Z"/>
<path fill="url(#cloth)" d="M17-33Q43-29 66-26L61 25Q34 36 12 26L-7-1Z"/>
<path fill="#1c2026" d="M50-26L72-25 70 25 48 30 43 19Z"/>
<path d="M60-20L57 20M65-19L62 19" stroke="#515660" fill="none" stroke-width="2"/>
<g fill="url(#rub)">
<rect x="-34" y="-35" width="53" height="19" rx="9" transform="rotate(7)"/>
<rect x="-39" y="-17" width="60" height="20" rx="10" transform="rotate(4)"/>
<rect x="-36" y="2" width="56" height="18" rx="9"/>
<rect x="-29" y="19" width="47" height="16" rx="8" transform="rotate(-3)"/>
</g>
<path d="M-17-35l-2 14m-1 5-1 17m2 3 1 13m6 5 1 10" stroke="#646871" fill="none" stroke-width="2"/>
<path fill="url(#grip)" d="M46-19Q13-49-16-38Q-31-32-22-23Q-18-18-5-19L9-14Q-6-12-6-1Q-4 12 9 10L31 6Q47 1 46-19Z"/>
<path d="M4-30Q17-30 37-14L33-3 17-2 19-13Z" fill="url(#cloth)" stroke="none"/>
<path d="M35 13l-4 10m-4-9-4 10" stroke="#fff" stroke-width="3"/>
</g>`
const defs=`<defs>
<linearGradient id="rub" x2="0" y2="1"><stop stop-color="#13171d"/><stop offset=".31" stop-color="#515966"/><stop offset=".58" stop-color="#303741"/><stop offset="1" stop-color="#101217"/></linearGradient>
<linearGradient id="grip" x2=".4" y2="1"><stop stop-color="#626c79"/><stop offset=".47" stop-color="#303641"/><stop offset="1" stop-color="#0b1016"/></linearGradient>
<linearGradient id="cloth" x2="0" y2="1"><stop stop-color="#ff5741"/><stop offset=".5" stop-color="#dc2f24"/><stop offset="1" stop-color="#82100f"/></linearGradient>
<linearGradient id="satin" x2=".85" y2=".45"><stop stop-color="#656d79"/><stop offset=".22" stop-color="#e4e9f2"/><stop offset=".5" stop-color="#868f98"/><stop offset=".77" stop-color="#f5f5f2"/><stop offset="1" stop-color="#737e8a"/></linearGradient>
<linearGradient id="chrome" x2="0" y2="1"><stop stop-color="#363d44"/><stop offset=".18" stop-color="white"/><stop offset=".38" stop-color="#9faab4"/><stop offset=".56" stop-color="#444c55"/><stop offset=".76" stop-color="#b0b7bc"/><stop offset=".93" stop-color="white"/><stop offset="1" stop-color="#414852"/></linearGradient>
<radialGradient id="rim"><stop stop-color="#c6d0da"/><stop offset=".7" stop-color="#aab4c0"/><stop offset=".76" stop-color="#454b54"/><stop offset=".88" stop-color="#d6dbe2"/><stop offset=".97" stop-color="#747f88"/><stop offset="1" stop-color="#101317"/></radialGradient>
</defs>`
const ring=`<path d="M26-12 Q41-8 63-8L164-10Q174-18 188-17L177-6 181 5 195 6 Q183 23 164 10L57 8Q37 8 26 12Z" fill="url(#chrome)" stroke="#4d5661"/>
<path d="M45 0H155" stroke="#424950" stroke-width="5"/><path d="M46 2H156" stroke="#fff" stroke-width="1"/>
<circle cy="2" r="27" fill="none" stroke="#272c34" stroke-width="10"/>
<circle r="27" fill="none" stroke="url(#satin)" stroke-width="10"/>
<circle r="30" fill="none" stroke="#fff" stroke-opacity=".7"/>`
const driver=`<path d="M0-3L14-6H97V6H14L0 3Z" fill="url(#chrome)" stroke="#373c43"/>
<path d="M76-12L86-15 96-12 123-20H177Q197-18 196 0Q197 18 177 20H123L96 12 86 15 76 12Z" fill="url(#rub)" stroke="#151920"/>
<rect x="80" y="-14" width="8" height="28" rx="3" fill="url(#cloth)"/>
<path d="M110-10H185M110 8H185" stroke="#ef4336" stroke-width="6" stroke-linecap="round"/>`
const panel=document.createElement('dialog')
panel.id='torque'
document.body.append(panel)
const hand=document.createElement('div')
hand.id='handGrip'
hand.innerHTML='<svg viewBox="-47 -46 170 92">'+defs+glove+'</svg>'
$('section').append(hand)
export function holdAt(x,y,release=false){
 hand.style.left=x+'px';hand.style.top=y+'px';hand.hidden=false
 hand.classList.toggle('released',release)
}
hand.hidden=true
export function hideHand(){hand.hidden=true}
export function fasteners(tile){
 const tools=[]
 for(const [kind,match] of [['Spanner',/bolt/i],['Screwdriver',/screw/i]]){
 const matches=tile.list.filter(p=>match.test(p.n))
 if(matches.length)tools.push({kind,part:matches[0],count:matches.length})
 }
 return tools
}
let cancel=()=>{}
export function resetTool(){cancel();hideHand()}
export function tighten(jobs,finish,undo){
 if(!jobs.length){finish();return}
 const {kind,part,count}=jobs[0],bolt=kind==='Spanner'
 let progress=0,engaged=false,held=false,frame=0,last=0,step=0,ended=false
 panel.innerHTML=`<div class="toolTitle"><div><small>FASTENING &nbsp; / &nbsp; #${part.id}</small><h2>${part.n}</h2></div><button id="unseat">Undo fit</button></div>
 <div class="toolScene">
 <svg viewBox="0 0 400 228" aria-label="Animated fastening close-up">
 <g transform="translate(108 114)">
 <path d="M-115-59H-45Q0-84 45-59H302V59H45Q0 84-45 59H-115Z" fill="url(#chrome)" stroke="#13171c" stroke-width="4"/>
 <path d="M-115-49H-42Q0-73 42-49H302V49H42Q0 73-42 49H-115Z" fill="url(#satin)"/>
 <circle r="48" fill="#363e48"/><circle r="44" fill="url(#rim)"/>
 <circle r="29" fill="#151a20"/>
 <g id="thread" stroke="#1c232c" stroke-width="1.6">
 ${bolt?'<path d="M-21 0L-10.5-18.2H10.5L21 0 10.5 18.2H-10.5Z" fill="url(#chrome)"/><circle r="16" fill="url(#satin)"/><path d="M0-13V-8" stroke-width="3"/>':'<circle r="22" fill="url(#rim)"/><path d="M-4-14H4V-4H14V4H4V14H-4V4H-14V-4H-4Z" fill="#12171e"/>'}
 </g>
 <circle id="toolSeat" r="56" fill="none" stroke="#ff4937" stroke-dasharray="6 4" stroke-width="3"/>
 <g id="turner" visibility="hidden"><g id="shaft">${bolt?ring:driver}</g><g id="gauntlet" transform="translate(132 0) rotate(12) scale(.92)">${glove}</g></g>
 </g></svg></div>
 <div class="toolLine"><i></i></div>
 <p aria-live="polite" id="advice">Drag the correct tool to the fastener, or tap the tool.</p>
 <div class="toolPair"><button data-tool="Spanner"><svg viewBox="-35 -37 245 74">${ring}</svg>Spanner</button><button data-tool="Screwdriver"><svg viewBox="-12 -37 231 74">${driver}</svg>Screwdriver</button></div>
 <button id="turnFastener" hidden>Hold to tighten</button>
 <p class="caption">Illustrative close-up · ${count>1?'One example represents '+count+' similar fasteners.':'One fastener.'}</p>`
 // Share the metallic gradients inside the modal, even while the loose-part glove is hidden.
 panel.querySelector('svg').insertAdjacentHTML('afterbegin',defs.replaceAll('id="','id="tool-'))
 panel.innerHTML=panel.innerHTML.replaceAll('url(#','url(#tool-')
 const turn=$('#turnFastener'),advice=$('#advice'),scene=$('.toolScene')
 function clean(){ended=true;cancelAnimationFrame(frame);panel.oncancel=null;panel.close();cancel=()=>{}}
 cancel=clean
 function rollback(){clean();undo()}
 panel.oncancel=e=>{e.preventDefault();rollback()}
 $('#unseat').onclick=rollback
 function mount(tool){
 if(engaged||ended)return
 if(tool!==kind){advice.textContent=bolt?'A hex head needs the spanner.':'Use the screwdriver on the recessed head.';clink('miss');return}
 engaged=true;$('.toolPair').hidden=true;turn.hidden=false
 $('#toolSeat').setAttribute('visibility','hidden');$('#turner').setAttribute('visibility','visible')
 $('#turner').setAttribute('transform','rotate(-22)')
 advice.textContent='Hold to tighten. Release to pause.'
 turn.focus({preventScroll:true});clink('seat')
 }
 panel.querySelectorAll('[data-tool]').forEach(b=>{
 let start,ghost
 function reset(){ghost?.remove();ghost=null;start=null}
 b.onpointerdown=e=>{sound();b.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY]}
 b.onpointermove=e=>{
 if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])<5)return
 if(!ghost){ghost=b.querySelector('svg').cloneNode(true);ghost.classList.add('ghostTool');panel.append(ghost)}
 ghost.style.left=e.clientX-panel.getBoundingClientRect().left+'px';ghost.style.top=e.clientY-panel.getBoundingClientRect().top+'px'
 }
 b.onpointerup=e=>{
 if(!start)return
 const r=scene.getBoundingClientRect(),inside=Math.hypot(e.clientX-r.x-r.width*.27,e.clientY-r.y-r.height*.5)<Math.max(38,r.width*.18)
 if(!ghost||inside)mount(b.dataset.tool)
 else advice.textContent='Drop the tool over the red ring.'
 reset()
 }
 b.onpointercancel=reset;b.onclick=e=>{if(!e.detail)mount(b.dataset.tool)}
 })
 function tick(){
 const now=performance.now()
 if(!held||ended)return
 progress=Math.min(1,progress+Math.max(0,(now-last)/1000)/1.85);last=now
 const phase=progress*4%1,drive=Math.min(1,phase/.72),arc=phase<.72?drive:(1-phase)/.28
 const turns=Math.floor(progress*4)+drive
 if(!reduced()){
 $('#turner').setAttribute('transform','rotate('+(bolt?-28+52*arc:-22+4*arc)+')')
 if(!bolt){
 $('#shaft').setAttribute('transform','scale(1 '+(.92+.08*Math.cos(turns*6.28))+')')
 $('#gauntlet').setAttribute('transform','translate(132 '+(arc-0.5)*13+') rotate('+(arc*26-13)+') scale(.92)')
 }
 $('#thread').setAttribute('transform','rotate('+turns*(bolt?52:135)+') scale('+(1.06-.06*progress)+')')
 }
 if(Math.floor(progress*12)>step){step=Math.floor(progress*12);clink(bolt?'ratchet':'turn')}
 $('.toolLine i').style.width=progress*100+'%';turn.textContent='Tightening · '+Math.round(progress*100)+'%'
 if(progress>=1){
 held=false;turn.textContent='Secured ✓';advice.textContent='Fastener seated.';clink('seat')
 setTimeout(()=>{if(!ended){clean();tighten(jobs.slice(1),finish,undo)}},420)
 }else frame=requestAnimationFrame(tick)
 }
 function start(){if(held||progress===1||ended)return;sound();held=true;last=performance.now();frame=requestAnimationFrame(tick)}
 function stop(){if(!held)return;cancelAnimationFrame(frame);tick();held=false;cancelAnimationFrame(frame);if(progress<1)turn.textContent='Hold to continue · '+Math.round(progress*100)+'%'}
 turn.onpointerdown=e=>{turn.setPointerCapture(e.pointerId);start()}
 turn.onpointercancel=turn.onpointerup=turn.onlostpointercapture=stop
 turn.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();start()}}
 turn.onkeyup=turn.onblur=stop;turn.oncontextmenu=e=>e.preventDefault()
 panel.showModal()
}
