// Run with Node and @strudel/mini installed; pass the encoder and output directory.
import {mini} from '@strudel/mini';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
const [, ,encoder,out]=process.argv;
const phrases=[
  '<d4 ~ a3 f4> [~ e4] <a4 bb4 ~ g4> [~ <f4 e4>]',
  '<a4 d5> f4 [g4 a4] <~ c5> [a4 ~] e4',
  '<e4 bb3> ~ [d4 a4] ~ <g4 bb4> [e4 ~] f4 ~',
  'd5 [~ a5] e5 [g5 f5] ~ <a4 d5> [~ c5] a4',
  '<d4 a3> [~ eb4] [d4 f4] ~ [c4 a3] <bb3 e4> [d4 ~] a3'
];
let seed=73;
const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const rate=32000, tau=Math.PI*2;
for(const [stage,melody] of phrases.entries()){
 const cycle=[4,3.6,3.8,4.2,3.2][stage];
 const n=Math.round(rate*cycle*8);
 for(const stem of ['air','pursuit']){
  const mix=new Float32Array(n);
  function voice(pattern,type,gain){
   for(const event of mini(pattern).queryArc(0,8)){
    const note=event.value;
    const freq=note==='drum'?56:note==='brush'?105:440*2**(({c:0,d:2,e:4,f:5,g:7,a:9,b:11}[note[0]]+(note.includes('b',1)?-1:0)+12*(+note.at(-1)-4)-9)/12);
    const start=Math.round(+event.whole.begin*cycle*rate);
    const len=(+event.whole.end-event.whole.begin)*cycle;
    const dur=type==='strings'?len+2:type==='bell'?3.6:0.6;
    let noise=0,phase=0;
    for(let i=0;i<dur*rate;i++){
     const t=i/rate;
     phase+=tau*freq*(1+0.003*Math.sin(t*26))/rate;
     noise=0.86*noise+0.14*(rand()*2-1);
     let value;
     if(type==='strings'){
      const env=Math.min(1,t/0.85)*(1-Math.max(0,t-len)/2);
      value=env*(Math.sin(phase)+0.61*Math.sin(phase*1.006)+0.33*Math.sin(phase*2.001)+0.16*Math.sin(phase*3)+noise*0.17);
     }else if(type==='bell'){
      value=Math.min(1,t*95)*Math.exp(-1.55*t)*(Math.sin(phase)+0.4*Math.sin(phase*2.012)+0.28*Math.exp(-3*t)*Math.sin(phase*3.96));
     }else{
      value=Math.min(t*240,1)*Math.exp(-t*9)*(note==='brush'?noise*2.3:Math.sin(phase+9*(1-Math.exp(-35*t)))+noise*0.55);
     }
     mix[(start+i)%n]+=gain*value;
    }
   }
  }
  if(stem==='air'){
   voice('<d2 bb1 f2 a1 d2 g1 bb1 a1>','strings',0.118);
   voice('<a2 f2 c3 e2 a2 d2 f2 e2>','strings',0.075);
   voice(melody,'bell',0.115);
  }else{
   voice('drum [~ drum] <brush drum> ~ drum [drum ~] brush [~ <drum brush>]','hit',0.36);
   voice('<d3 bb2 f3 a2 d3 g2 bb2 a2>*4','bell',0.048);
  }
  for(const d of [0.17,0.39,0.63]){
    const delay=Math.round(d*rate),dry=mix.slice();
    for(let i=0;i<n;i++)mix[i]+=0.19*dry[(i+n-delay)%n];
  }
  const file=join(out,stage+'-'+stem+'.mp3');
  const result=spawnSync(encoder,['-loglevel','error','-y','-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0','-b:a','72k',file],{input:Buffer.from(mix.buffer)});
  if(result.status!==0)throw Error(result.error||result.stderr);
 }
}
