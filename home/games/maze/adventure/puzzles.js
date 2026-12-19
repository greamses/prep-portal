import {inspect} from "./lens.js";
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

// Keep the engraving separate from the method in the coffer.
function answers(kind,c){
  switch(kind){
    case "skulls":return c.slice(0,3).map(v=>v%6);
    case "bells":return c.slice(0,5).map(v=>v%4);
    case "statues":return c.slice(0,4).map(v=>v%4);
    case "stones":return stoneMass(c).map((m,i)=>[m,i]).sort((a,b)=>a[0]-b[0]).slice(0,4).map(x=>x[1]);
    case "painting":return c.slice(0,3).map(v=>v%6);
    case "key":return c.slice(0,3).map(v=>v%4);
    case "gears":return c.slice(0,4).map(v=>v%4);
    default:return [];
  }
}
const stoneMass=c=>c.map((v,i)=>6*(v%14)+i+11);
export function engraving(kind,c){
  const a=answers(kind,c);
  switch(kind){
    case "clock":return "BELL  "+roman(gateClock(c).bell);
    case "skulls":return a.map(i=>icons[(i+5)%6]).join("   ");
    case "bells":return a.reverse().map(i=>names[i][0]).join("  ");
    case "scales":return "2 : 1  /  III";
    case "statues":return a.map(i=>((i+3)%4)*90+"°").join("  ");
    case "stones":return stoneMass(c).join(" ");
    case "gears":return a.map(i=>["N","E","S","W"][(i+2)%4]).join("  ");
    case "mirrors":return "I ↝ II ↝ III ↝ IV";
    case "painting":return "III   II   I";
    case "key":return ["BOW","SHAFT","BIT"][c[3]%3]+"  /  "+a.map(i=>dirs[(i+2)%4]).join(" ");
  }
}
export function clue(kind){
  return {
    clock:"The bell tolled an hour and thirty-five minutes after his last breath. The hands stopped when he died.",
    skulls:"Each witness named the emblem just before the one they saw. The rack forms a circle.",
    scales:"Three weights paid the ferryman. The first left its mark twice as far from the pivot as the others.",
    bells:"The cavern returns five voices, the last first. A single initial survives for each echo.",
    mirrors:"The beam remembers each mirror it touches. No lever moves alone.",
    statues:"At dawn the guards faced their bearings. Each turned as far and in the same direction as a north wind swinging east.",
    stones:"Four seats rise from the smallest offering. The two heaviest were refused. The ledger follows the row.",
    gears:"The wind comes from the engraved bearings. The teeth follow the drifting ash.",
    painting:"Fire uncovers three figures. A Roman hand numbered the places, not the figures.",
    key:"Ring before stem, stem before teeth, teeth before ring. The stamp marks the beginning. The mould faces the other way."
  }[kind];
}

export function puzzle(kind,c,found,solve,leave,trial){
  const p=document.querySelector("#panel");
  const mark=engraving(kind,c);
  let read=false;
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
      ok:mirror.map((m,i)=>wheels[i]%2===m),lit,numerals:kind==="painting"?qr.answer.slice().reverse():qr.answer};
  }
  function render(){
    const left=trial?trial.left():3;
    const lamps=[0,1,2].map(k=>'<i class="'+(k<left?"":"gone")+'"></i>').join("");
    const inscription=hint
      ?'<div class="parchment"><small>Keeper’s note</small><b>'+clue(kind,c)+'</b></div>'
      :quiz?quizHTML(quiz)
      :'<div class="parchment blank"><small>Look for tool marks</small>Inspect the brass strip with the lens. Solve the lock under <b>?</b> for a hint.</div>';
    const gaze=trial?.medusa?'<strong id="medusaTime">Medusa</strong>':"";
    const strip='<span class="etching" aria-hidden="true">'+mark+'</span>';
    p.innerHTML='<div class="room">'
      +'<header class="gate-bar">'+Object.entries(hexes).map(([id,[label,d]])=>'<button class="hex" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(d)+'</button>').join("")
      +(trial?'<time id="gateTime">'+trial.display()+'</time>':'')+'<span class="lamps" aria-label="'+left+' tries left">'+lamps+'</span><h2>'+titles[kind]+'</h2></header>'
      +(three
        ?'<div class="stagebox three" id="stage3d"><div class="sr-ctl">'+controls3d[kind](state()).map(k=>'<button data-i="'+k.i+'" data-v="'+k.v+'">'+k.label+'</button>').join("")+(kind==="painting"?'<button id="reveal">Hold lantern</button>':'')+'</div>'+strip+'</div>'
        :'<div class="stagebox">'+device(kind,state())+strip+'</div>')
      +'<aside class="notebox">'+gaze+'<output id="rubbing" class="rubbing" aria-live="polite">'+(read?mark:"")+'</output>'+inscription+'<small id="feedback" role="status">'+feedback+'</small>'+'<button id="unlock" class="lever" aria-label="Unseal">'
      +'<svg viewBox="0 0 70 190" aria-hidden="true"><rect x="10" y="130" width="50" height="56" fill="#1a1008" stroke="#8d6a3a" stroke-width="3"/><rect x="31" y="22" width="9" height="130" fill="#c99a4a" transform="rotate(-14 35 150)"/><circle cx="22" cy="26" r="20" fill="#9a1e10" stroke="#2a0603" stroke-width="3"/><circle cx="16" cy="20" r="6" fill="#ff9a7a" opacity=".7"/></svg><span>UNSEAL</span></button></aside>'
      +'<nav class="rail" aria-label="Satchel"><div class="slot'+(hint?" full":"")+'" title="Inscription">'+(hint?'<svg viewBox="0 0 60 60"><path d="M12 10h30l6 6v34H12z" fill="#d9bf8a" stroke="#5a3d1a" stroke-width="2"/><path d="M18 22h22M18 29h22M18 36h16" stroke="#6b4a26" stroke-width="2"/></svg>':'')+'</div><button class="slot lens" id="lens" aria-label="Inspect engraving" aria-pressed="false" title="Magnifying glass"><svg viewBox="0 0 32 32"><circle cx="13" cy="13" r="9" fill="#bcefea33" stroke="#ebbd77" stroke-width="2.6"/><path d="M7 13Q7 7 13 7M20 20L29 29" fill="none" stroke="#ffe7b6" stroke-linecap="round" stroke-width="3"/></svg></button>'
      +(trial?'<span class="gatecount">GATE '+trial.number+' / '+trial.total+'</span>':'')+'</nav></div>';
    ringing=null;
    const bind=(id,fn)=>{const b=p.querySelector("#"+id);if(b)b.onclick=fn};
    bind("leave",()=>{if(!trial?.expired())leave()});
    bind("lens",()=>{
      const stage=p.querySelector(".stagebox"),button=p.querySelector("#lens");
      const glass=stage.querySelector(".loupe");
      button.setAttribute("aria-pressed",String(!glass));
      if(glass){glass.remove();return}
      inspect(stage,mark,()=>{read=true;p.querySelector("#rubbing").textContent=mark;fx("latch")});
    });
    bind("hint",()=>{if(!hint)quiz=quiz?null:question(quizSeed++);feedback="";render()});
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
        stones:same(selected,qr.answer),gears:match(qr.answer,4),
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
