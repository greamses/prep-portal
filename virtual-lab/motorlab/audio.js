import {Voice} from './voice.js'
const $=id=>document.getElementById(id)
let ctx,master,send,busy=false,muted=false
export function quiet(){if(master)master.gain.setTargetAtTime(0,ctx.currentTime,.022)}
function level(){
 if(master)master.gain.setTargetAtTime(muted||document.hidden||$('guide').open?0:+$('volume').value/100,ctx.currentTime,.024)
 $('mute').textContent=muted?'Unmute':'Mute'
 $('audioBtn').textContent=muted?'Muted':'Sound on'
 $('sound').classList.toggle('muted',muted||!+$('volume').value)
 $('vol').value=$('volume').value+'%'
}
export async function sound(){
 if(busy)return
 busy=true
 try{
 ctx??=new (window.AudioContext||window.webkitAudioContext)()
 await ctx.resume()
 if(!master){
 master=ctx.createGain();master.gain.value=0
 const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=38
 const eq=ctx.createBiquadFilter();eq.type='peaking';eq.frequency.value=175;eq.gain.value=4
 const lp=ctx.createBiquadFilter();lp.frequency.value=Math.min(7350,ctx.sampleRate*.44)
 hp.connect(eq).connect(lp).connect(master).connect(ctx.destination)
 // Short stereo reflections give the transients some room without obscuring throttle changes.
 for(let [seconds,level,pan] of [[.017,.21,-.81],[.029,.18,.73],[.053,.105,-.35],[.081,.07,.45]]){
 const delay=ctx.createDelay(),gain=ctx.createGain(),panner=ctx.createStereoPanner()
 delay.delayTime.value=seconds;gain.gain.value=level;panner.pan.value=pan
 lp.connect(delay).connect(gain).connect(panner).connect(master)
 }
 try{
 await ctx.audioWorklet.addModule('./voice.js')
 const node=new AudioWorkletNode(ctx,'motor',{numberOfInputs:0,outputChannelCount:[2]})
 node.connect(hp);send=p=>node.port.postMessage(p)
 }catch{
 const node=ctx.createScriptProcessor(1024,0,2),v=new Voice(ctx.sampleRate)
 node.onaudioprocess=e=>v.fill(e.outputBuffer.getChannelData(0),e.outputBuffer.getChannelData(1))
 node.connect(hp);send=p=>v.set(p)
 }
 }
 level()
 }catch{$('audioBtn').textContent='Audio unavailable';$('mute').textContent='Retry audio';master=null}finally{busy=false}
}
export function tickSound(r,t,run,crank){send?.([r,t,run?crank?1:2:0,+$('mix').value])}
$('mute').onclick=$('audioBtn').onclick=()=>{muted=!muted;if(!muted){if(!+$('volume').value)$('volume').value=55;sound()}level()}
$('volume').oninput=()=>{muted=false;level();sound()}
$('guide').addEventListener('close',level)
document.addEventListener('visibilitychange',level)
level()
export function clink(type){
 if(!ctx||!master||muted)return
 const hz={seat:540,ratchet:1650,turn:880,miss:175}[type]||400
 for(const k of [1,2.41,3.17]){
 const key=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime
 key.frequency.value=hz*k;key.type=type==='ratchet'?'triangle':'sine'
 v.gain.value=.115/k;v.gain.exponentialRampToValueAtTime(.0001,t+(type==='seat'?.23:.075))
 key.connect(v).connect(master);key.start();key.stop(t+.25)
 }
}
