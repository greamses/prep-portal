import {gateClock} from "./clock.js";
import {randomSource} from "./story.js";
import {question,quizHTML,bindQuiz} from "./reasoning.js";
import {device} from "./devices.js";
import {has3d,mount3d,controls3d} from "./devices3d.js";
import {note,fx} from "./sound.js";
const icons=["☾","✦","♛","☀","♜","♠"];
const dirs=["↑","→","↓","←"];
const names=["Ivory","Bronze","Jade","Ash"];
const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
const titles={clock:"The last hour",skulls:"The three skulls",scales:"The ferryman’s scales",bells:"The drowned choir",mirrors:"Moonlight",statues:"The silent watch",stones:"Bloodstone",gears:"The frozen gears",painting:"The buried portrait",key:"The broken key"};
const mod=(a,n)=>(a%n+n)%n;
export function code(seed,index){
  const rng=randomSource(seed+41*index);
  return Array.from({length:6},()=>Math.floor(rng()*60));
}
// "3:05" → "III:05". The clock gate reads in Roman hours.
export const roman=time=>{const [h,m]=time.split(":");return romans[h%12]+":"+m};

// The inscription states each gate's answer plainly. The reasoning
// happens before it: a QR question opens the coffer (see reasoning.js).
function answers(kind,c){
  switch(kind){
    case "skulls":return c.slice(0,3).map(v=>v%6);
    case "bells":return c.slice(0,5).map(v=>v%4);
    case "statues":return c.slice(0,4).map(v=>v%4);
    case "stones":return [0,1,2,3,4,5].map(i=>[(c[i%6]*7+i*13)%97,i]).sort((a,b)=>a[0]-b[0]).slice(0,4).map(x=>x[1]);
    case "painting":return c.slice(0,3).map(v=>v%6);
    case "key":return c.slice(0,3).map(v=>v%4);
    case "scales":{
      const goal=12+c[2]%8,w=[1,2,3,5,8,13];
      for(let a=0;a<6;a++)for(let b=0;b<6;b++)for(let d=b+1;d<6;d++)
        if(a!==b&&a!==d&&2*w[a]+w[b]+w[d]===goal)return [a,b,d];
    }
  }
  return [];
}
const bearing=["north","east","south","west"];

export function clue(kind,c){
  const a=answers(kind,c),w=[1,2,3,5,8,13];
  switch(kind){
    case "clock":return "The hands stopped at "+roman(gateClock(c).death)+".";
    case "skulls":return "Press "+a.map(i=>icons[i]).join("   ")+" from left to right.";
    case "scales":return "Place the "+w[a[0]]+" oz weight first (it counts twice), then "+w[a[1]]+" oz and "+w[a[2]]+" oz.";
    case "bells":return "Ring "+a.map(i=>names[i]).join(" · ")+".";
    case "mirrors":return "Turn the four mirrors so the beam climbs from the lower left to the upper right.";
    case "statues":return "From left to right the guards face "+a.map(i=>bearing[i]).join(", ")+".";
    case "stones":return "Set the stones "+a.map(i=>icons[i]).join("   ")+".";
    case "gears":return "Each wheel also drives its right neighbour. Align every mark to point up, from left to right.";
    case "painting":return "Hold the lantern over the canvas. Set the dials to the numerals from left to right.";
    case "key":{const o=c[3]%3;return "Join "+[0,1,2].map(k=>["Bow","Shaft","Bit"][(o+k)%3]).join(" + ")+", then turn the teeth to "+a.map(i=>dirs[i]).join("   ")+".";}
  }
}

export function puzzle(kind,c,found,solve,leave,trial){
  const p=document.querySelector("#panel");
  const qr={answer:answers(kind,c)};
  let quiz=null,quizSeed=c.reduce((x,v)=>x*61+v,3)>>>0;
  const clock=kind==="clock"?gateClock(c):null;
  const goal=12+c[2]%8;
  const weights=[1,2,3,5,8,13];
  const locks=["Bow","Shaft","Bit"];
  const keyOrder=[c[3]%3,(c[3]+1)%3,(c[3]+2)%3];
  const mirror=[c[0]%2,c[1]%2,c[2]%2,c[3]%2];
  let wheels=[2,1,3,2],selected=[],hint=found,joined=false,ringing=null;
  let feedback="";
  const veil=document.querySelector("#veil");
  // Mechanical gates render as live 3D when WebGL is there; SVG otherwise.
  const three=has3d(kind);let rig=null,lastPress=null;
  veil?.classList.add("gate");
  const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
  const hexes={leave:["Back","M15 5 8 12l7 7"],hint:["Clue: answer a question","M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7V15M12 18.2v.6"],reset:["Reset","M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"]};
  function state(){
    const mass=selected.reduce((a,v,i)=>a+weights[v]*(i?1:2),0);
    let lit=1;while(lit<5&&wheels[lit-1]%2===mirror[lit-1])lit++;
    return {pressed:lastPress,clock,roman,selected,wheels,joined,ringing,weights,goal,mass,slope:Math.max(-12,Math.min(12,(mass-goal)*2)),
      ok:mirror.map((m,i)=>wheels[i]%2===m),lit,numerals:qr.answer};
  }
  function render(){
    const left=trial?trial.left():3;
    const lamps=[0,1,2].map(k=>'<i class="'+(k<left?"":"gone")+'"></i>').join("");
    const inscription=hint
      ?'<div class="parchment"><small>Copied from the coffer lid</small><b>'+clue(kind,c)+'</b></div>'
      :quiz?quizHTML(quiz)
      :'<div class="parchment blank"><small>No inscription yet</small>Open the nearby coffer, or press <b>?</b> and answer a question to read it.</div>';
    p.innerHTML='<div class="room">'
      +'<header class="gate-bar">'+Object.entries(hexes).map(([id,[label,d]])=>'<button class="hex" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(d)+'</button>').join("")
      +(trial?'<time id="gateTime">'+trial.display()+'</time>':'')+'<span class="lamps" aria-label="'+left+' tries left">'+lamps+'</span><h2>'+titles[kind]+'</h2></header>'
      +(three
        ?'<div class="stagebox three" id="stage3d"><div class="sr-ctl">'+controls3d[kind](state()).map(k=>'<button data-i="'+k.i+'" data-v="'+k.v+'">'+k.label+'</button>').join("")+(kind==="painting"?'<button id="reveal">Hold lantern</button>':'')+'</div></div>'
        :'<div class="stagebox">'+device(kind,state())+'</div>')
      +'<aside class="notebox">'+inscription+'<small id="feedback" role="status">'+feedback+'</small>'+'<button id="unlock" class="lever" aria-label="Unseal">'
      +'<svg viewBox="0 0 70 190" aria-hidden="true"><rect x="10" y="130" width="50" height="56" fill="#1a1008" stroke="#8d6a3a" stroke-width="3"/><rect x="31" y="22" width="9" height="130" fill="#c99a4a" transform="rotate(-14 35 150)"/><circle cx="22" cy="26" r="20" fill="#9a1e10" stroke="#2a0603" stroke-width="3"/><circle cx="16" cy="20" r="6" fill="#ff9a7a" opacity=".7"/></svg><span>UNSEAL</span></button></aside>'
      +'<nav class="rail" aria-label="Satchel"><div class="slot'+(hint?" full":"")+'" title="Inscription">'+(hint?'<svg viewBox="0 0 60 60"><path d="M12 10h30l6 6v34H12z" fill="#d9bf8a" stroke="#5a3d1a" stroke-width="2"/><path d="M18 22h22M18 29h22M18 36h16" stroke="#6b4a26" stroke-width="2"/></svg>':'')+'</div><div class="slot"></div><div class="slot"></div><div class="slot"></div>'
      +(trial?'<span class="gatecount">GATE '+trial.number+' / '+trial.total+'</span>':'')+'</nav></div>';
    ringing=null;
    const bind=(id,fn)=>{const b=p.querySelector("#"+id);if(b)b.onclick=fn};
    bind("leave",()=>{if(!trial?.expired())leave()});
    bind("hint",()=>{if(!hint&&!quiz)quiz=question(quizSeed++);render()});
    if(quiz&&!hint)bindQuiz(p,quiz,()=>{hint=true;quiz=null;fx("latch");render()},()=>{
      note(118,45,.4);feedback="Not quite. Try this one.";quiz=question(quizSeed++);render();
    });
    bind("reset",()=>{clock?.reset();feedback="";selected=[];joined=false;wheels=[2,1,3,2];render()});
    const lamp=p.querySelector("#reveal");
    if(lamp){
      const glow=on=>{p.querySelector(".portrait")?.classList.toggle("lit",on);rig?.hold(on)};
      lamp.onpointerdown=e=>{try{lamp.setPointerCapture(e.pointerId)}catch{}glow(true)};
      lamp.onlostpointercapture=()=>glow(false);
      lamp.onkeydown=()=>glow(true);lamp.onkeyup=()=>glow(false);
    }
    if(three){
      rig??=mount3d(kind,i=>press(i));
      p.querySelector("#stage3d").prepend(rig.canvas);
      rig.update(state());lastPress=null;
    }
    for(const b of p.querySelectorAll("[data-i]"))b.onclick=()=>press(Number(b.dataset.i));
    function press(i){
      if(!p.isConnected)return;
      lastPress=i;
      feedback="";
      if(clock){
        clock.advance(i===0?60:5);
        note(420,115,.12);
      }
      else if(kind==="key"&&!joined){
        if(i===keyOrder[selected.length])selected.push(i);else selected=[];
        if(selected.length===3){joined=true;fx("clang")}
      }
      else if(kind==="stones"||kind==="skulls"){
        if(selected.length===(kind==="stones"?4:3))selected=[];
        selected.push(i);fx("latch");
      }
      else if(kind==="bells"){if(selected.length===5)selected=[];selected.push(i);ring(i);ringing=i}
      else if(kind==="scales")selected=selected.includes(i)?selected.filter(x=>x!==i):[...selected,i];
      else{
        wheels[i]++;
        if((kind==="gears"||kind==="mirrors")&&i<3)wheels[i+1]=mod(wheels[i+1]-1,4);
        note(420,115,.12);
      }
      render();
    }
    // SVG controls take Enter / Space like buttons.
    for(const b of p.querySelectorAll('[role="button"]'))
      b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();b.id==="reveal"?b.onpointerdown?.(e):b.onclick?.()}};
    bind("unlock",()=>{
      if(trial?.expired())return;
      const match=(vals,n)=>vals.every((v,i)=>wheels[i]%n===v);
      const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
      const ok={
        clock:clock?.correct,
        skulls:same(selected,qr.answer),
        scales:selected.length===3&&selected.reduce((a,v,i)=>a+weights[v]*(i?1:2),0)===goal,
        bells:same(selected,qr.answer),
        mirrors:match(mirror,2),statues:match(qr.answer,4),
        stones:same(selected,qr.answer),gears:match([0,0,0,0],4),
        painting:match(qr.answer,6),key:joined&&match(qr.answer,4)
      }[kind];
      if(ok)solve();
      else{
        if(trial?.miss())return;
        note(118,45,.4);
        feedback=clock?"You set "+roman(clock.display)+". Check the inscription.":"The seal holds. Check the inscription.";
        render();
      }
    });
  }
  function ring(i,delay=0){const f=[294,370,440,587][i];note(f,f,1,.32,"sine",delay);note(f*2.01,f*2,.5,.1,"sine",delay)}
  render();
  return ()=>{veil?.classList.remove("gate");rig?.dispose();rig=null};
}
