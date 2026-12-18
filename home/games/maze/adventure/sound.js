// Music streams from two synchronized, pre-rendered Strudel stems.
const tracks=["air","pursuit"].map(()=>new Audio());
let ctx,master,noise,stage=-1,muted=false,pressure=0,stride=0,pulse=0;
try{muted=localStorage.getItem("light-silent")==="1"}catch{}
export function music(level){
  if(stage!==level){
    stage=level;
    tracks.forEach((t,i)=>{
      t.pause();
      t.src=new URL("./music/"+level+"-"+(i?"pursuit":"air")+".mp3",import.meta.url);
      t.loop=true;t.volume=i?0:0.55;
    });
  }
  if(muted||document.hidden)return;
  if(!ctx&&window.AudioContext){
    ctx=new AudioContext();
    master=ctx.createGain();master.gain.value=.48;master.connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const a=noise.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  }
  ctx?.resume().catch(()=>{});
  for(const t of tracks)t.play().catch(()=>{});
}
export function silence(){
  for(const t of tracks)t.pause();
  ctx?.suspend();
}
export function toggle(){
  muted=!muted;
  try{localStorage.setItem("light-silent",muted?"1":"0")}catch{}
  if(muted)silence();else music(stage);
}
export const soundOn=()=>!muted;
export function note(hz,end,seconds,volume=.23,type="sine",delay=0){
  if(!ctx||muted||ctx.state!=="running")return;
  const at=ctx.currentTime+delay;
  const g=ctx.createGain();
  const hiss=type==="noise";
  const src=hiss?ctx.createBufferSource():ctx.createOscillator();
  const filter=hiss?ctx.createBiquadFilter():src;
  if(hiss){src.buffer=noise;src.loop=true;src.connect(filter);}
  else src.type=type;
  filter.frequency.setValueAtTime(hz,at);
  filter.frequency.exponentialRampToValueAtTime(end,at+seconds);
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(volume,at+.007);
  g.gain.exponentialRampToValueAtTime(.0001,at+seconds);
  filter.connect(g).connect(master);src.start(at);src.stop(at+seconds);
}
export function fx(kind){
  switch(kind){
    case "clang":for(const f of [630,890,1340])note(f,f*.97,.65,.13);break;
    case "draw":note(98,252,.68,.09,"triangle");break;
    case "loose":note(275,71,.24,.32,"triangle");note(4800,428,.25,.33,"noise");break;
    case "slash":note(3000,150,.34,.47,"noise");break;
    case "hit":note(165,31,.32,.55,"triangle");note(1400,65,.3,.5,"noise");break;
    case "warn":note(200,60,.9,.3,"triangle");break;
    case "gate":note(800,80,1,.52,"noise");note(110,35,.95,.2,"triangle");break;
    case "latch":note(1850,560,.1,.32,"noise");note(470,116,.21,.26,"triangle",.06);break;
    case "hinge":note(143,57,.73,.16,"triangle");note(880,226,.69,.16,"noise");note(152,43,.25,.4,"triangle",.72);break;
    case "loot":for(const [i,f] of [392,587,784].entries())note(f,f,.74,.14,"sine",i*.11);break;
    case "win":for(const [i,f] of [294,349,440,587,880].entries())note(f,f,2,.15,"sine",i*.22);break;
  }
}
export function mix(dt,distance,travel,ice){
  pressure+=(Math.max(0,1-distance/13)-pressure)*(1-Math.exp(-dt*3));
  tracks[1].volume=.78*pressure;tracks[0].volume=.56-pressure*.19;
  if(Math.abs(tracks[0].currentTime-tracks[1].currentTime)>.15 && tracks.every(t=>t.readyState>=3&&!t.paused))tracks[1].currentTime=tracks[0].currentTime;
  if((stride+=travel)>1.18){
    stride%=1.18;note(120,38,.15,.24);note(ice?3700:1400,160,.17,.25,"noise");
  }
  if((pulse-=dt)<=0&&pressure>.35){
    pulse=1.2-.68*pressure;
    note(98,38,.21,.27*pressure);note(84,45,.18,.24*pressure,"sine",.16);
  }
}
