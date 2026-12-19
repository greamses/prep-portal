import {inspect} from "./lens.js";
import {gateClock} from "./clock.js";
import {randomSource} from "./story.js";
import {question,quizHTML,bindQuiz,tierOf} from "./reasoning.js";
import {device} from "./devices.js";
import {has3d,mount3d,controls3d} from "./devices3d.js";
import {note,fx} from "./sound.js";
const icons=["☾","✦","♛","☀","♜","♠"];
const dirs=["↑","→","↓","←"];
const names=["Ivory","Bronze","Jade","Ash"];
const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
const titles={clock:"The last hour",skulls:"The three skulls",scales:"The ferryman’s scales",bells:"The drowned choir",mirrors:"Moonlight",statues:"The silent watch",stones:"Bloodstone",gears:"The frozen gears",painting:"The buried portrait",key:"The broken key"};
const mod=(a,n)=>(a%n+n)%n;
const handle='<svg viewBox="0 0 170 270" aria-hidden="true"><defs>'
  +'<linearGradient id="hBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".22" stop-color="#e8bf6a"/><stop offset=".55" stop-color="#a8762c"/><stop offset=".8" stop-color="#6e4612"/><stop offset="1" stop-color="#c7964a"/></linearGradient>'
  +'<radialGradient id="hRose" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff3cf"/><stop offset=".35" stop-color="#dcae58"/><stop offset=".75" stop-color="#7a4f17"/><stop offset="1" stop-color="#3d2405"/></radialGradient>'
  +'<linearGradient id="hIron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a524a"/><stop offset=".5" stop-color="#2c2723"/><stop offset="1" stop-color="#171411"/></linearGradient>'
  +'<filter id="hRust" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .27  0 0 0 0 .1  0 0 0 1.6 -.75"/><feComposite in2="SourceGraphic" operator="in"/><feBlend in2="SourceGraphic" mode="multiply"/></filter>'
  +'<filter id="hShade" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="3" dy="6" stdDeviation="3.5" flood-color="#000" flood-opacity=".75"/></filter></defs>'
  +'<g filter="url(#hShade)"><path d="M28 18h56l10 14v206l-10 14H28l-10-14V32z" fill="url(#hIron)" stroke="#0c0a08" stroke-width="2"/>'
  +'<path d="M28 18h56l10 14v206l-10 14H28l-10-14V32z" fill="#7a4a22" filter="url(#hRust)" opacity=".85"/>'
  +'<path d="M30 24h52l7 10v202l-7 10H30l-7-10V34z" fill="none" stroke="#8a7f72" stroke-opacity=".45" stroke-width="1.4"/>'
  +[[32,34],[80,34],[32,234],[80,234]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="5.2" fill="url(#hRose)" stroke="#1a1006"/><circle cx="'+(x-1.5)+'" cy="'+(y-1.6)+'" r="1.6" fill="#fff6d8" opacity=".8"/>').join("")
  +'<g transform="translate(56 186)"><ellipse rx="15" ry="19" fill="url(#hRose)" stroke="#2a1806" stroke-width="1.5"/><circle cy="-5" r="5.4" fill="#070504"/><path d="M-3.4 -2 L-5 11 H5 L3.4 -2Z" fill="#070504"/></g>'
  +'<circle cx="56" cy="96" r="22" fill="url(#hRose)" stroke="#2a1806" stroke-width="2"/><circle cx="56" cy="96" r="15" fill="none" stroke="#5b3a0e" stroke-width="1.5" opacity=".7"/>'
  +'<g class="grip"><path d="M50 88 C78 82 112 82 140 90 C152 94 160 104 157 116 C155 124 147 126 143 120 C141 112 136 108 128 106 C106 102 80 104 56 106 Z" fill="url(#hBrass)" stroke="#3a2306" stroke-width="2"/>'
  +'<path d="M60 91 C88 86 116 86 138 93" fill="none" stroke="#fff6d6" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>'
  +'<circle cx="56" cy="96" r="10" fill="url(#hRose)" stroke="#2a1806" stroke-width="1.6"/><circle cx="53" cy="93" r="3" fill="#fff6d8" opacity=".85"/></g></g></svg>';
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
// Three bands of help. Junior notes state the answer, middle notes copy
// the engraving and explain the rule, senior notes stay cryptic.
const weightsOz=[1,2,3,5,8,13];
export function scaleTriple(c){
  const goal=12+c[2]%8,w=weightsOz;
  for(let a=0;a<6;a++)for(let b=0;b<6;b++)for(let d=b+1;d<6;d++)
    if(a!==b&&a!==d&&2*w[a]+w[b]+w[d]===goal)return [a,b,d];
  return [];
}
// Presses that solve a chain where each wheel also turns its right neighbour back.
function chainPresses(target,n){
  const w=[2,1,3,2],p=[];
  for(let i=0;i<4;i++){const k=mod(target[i]-w[i],n);p.push(k);w[i]+=k;if(i<3)w[i+1]-=k}
  return p;
}
const times=k=>["never","once","twice","3 times"][k];
const bearings=["north","east","south","west"];
function plain(kind,c){
  const a=answers(kind,c);
  switch(kind){
    case "clock":return "Set the hands to "+roman(gateClock(c).death)+".";
    case "skulls":return "Press "+a.map(i=>icons[i]).join("  ")+" from left to right.";
    case "scales":{const t=scaleTriple(c);return "Put the "+weightsOz[t[0]]+" oz weight on first (it counts twice), then "+weightsOz[t[1]]+" oz and "+weightsOz[t[2]]+" oz.";}
    case "bells":return "Ring "+a.map(i=>names[i]).join(" · ")+".";
    case "mirrors":{const p=chainPresses([c[0]%2,c[1]%2,c[2]%2,c[3]%2],2);const pulls=p.map((k,i)=>k?["I","II","III","IV"][i]:null).filter(Boolean);
      return pulls.length?"Pull lever"+(pulls.length>1?"s ":" ")+pulls.join(", ")+" once each, from left to right.":"The mirrors are already lined up. Turn the handle.";}
    case "statues":return "From left to right the guards face "+a.map(i=>bearings[i]).join(", ")+".";
    case "stones":return "Set the stones "+a.map(i=>icons[i]).join("  ")+" in that order.";
    case "gears":{const p=chainPresses(a,4);return "Turn wheel I "+times(p[0])+", wheel II "+times(p[1])+", wheel III "+times(p[2])+" and wheel IV "+times(p[3])+", in that order.";}
    case "painting":return "Hold the lantern over the canvas. Set the dials to the numbers you see, from left to right.";
    case "key":return "Join "+[0,1,2].map(k=>["Bow","Shaft","Bit"][(c[3]%3+k)%3]).join(" + ")+", then turn the teeth to "+a.map(i=>dirs[i]).join("  ")+".";
  }
}
const rules={
  clock:"The strip shows when the bell rang. Set the hands 1 hour 35 minutes earlier.",
  skulls:"Each emblem on the strip sits one place before the right one on the rack, which loops round. Press the emblem that comes next.",
  scales:"Use three weights. The first one you place counts twice. Make the pan match the goal.",
  bells:"The strip gives the bells’ first letters in reverse. Ring them starting from the last letter.",
  mirrors:"Each lever also turns the next mirror. Work from lever I to IV until the beam reaches the star.",
  statues:"Each angle is a guard’s bearing before a quarter turn. Add 90° clockwise. 0° is north.",
  stones:"The strip lists the weight of each stone in rack order. Set the four lightest, lightest first.",
  gears:"Each mark must point the opposite way to its letter (N is up). A turned wheel also turns its right-hand neighbour back one step.",
  painting:"The numbers under the lantern are written backwards. Set the dials in the reverse order.",
  key:"Join the pieces in the loop Bow → Shaft → Bit, starting from the piece on the strip. Turn each tooth to face opposite its arrow."
};
export function clue(kind,c,tier="senior"){
  tier=tierOf(tier);
  if(tier==="junior"&&c)return plain(kind,c);
  if(tier==="middle"&&c)return rules[kind]+'<span class="etch-copy">'+engraving(kind,c)+'</span>';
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
  const tier=tierOf(trial?.grade);
  const mark=tier==="junior"?"":engraving(kind,c);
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
      ok:mirror.map((m,i)=>wheels[i]%2===m),lit,numerals:kind==="painting"&&tier!=="junior"?qr.answer.slice().reverse():qr.answer};
  }
  function render(){
    const left=trial?trial.left():3;
    const lamps=[0,1,2].map(k=>'<i class="'+(k<left?"":"gone")+'"></i>').join("");
    const inscription=hint
      ?'<div class="parchment"><small>Keeper’s note</small><b>'+clue(kind,c,tier)+'</b></div>'
      :'<div class="parchment blank"><small>'+(quiz?"Reasoning lock":tier==="junior"?"Locked note":"Look for tool marks")+'</small>'
        +(quiz?"Answer the lock on the wall to read the keeper’s note.":tier==="junior"?"Press <b>?</b> and answer a question to read the note.":"Inspect the brass strip with the lens. Solve the lock under <b>?</b> for a hint.")+'</div>';
    const sheet=quiz&&!hint?'<div class="qr-sheet">'+quizHTML(quiz)+(feedback?'<small class="qr-feedback" role="status">'+feedback+'</small>':'')+'</div>':"";
    const gaze=trial?.medusa?'<strong id="medusaTime">Medusa</strong>':"";
    const strip=(mark?'<span class="etching" aria-hidden="true">'+mark+'</span>':'')+sheet;
    p.innerHTML='<div class="room">'
      +'<header class="gate-bar">'+Object.entries(hexes).map(([id,[label,d]])=>'<button class="hex" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(d)+'</button>').join("")
      +(trial?'<time id="gateTime">'+trial.display()+'</time>':'')+'<span class="lamps" aria-label="'+left+' tries left">'+lamps+'</span><h2>'+titles[kind]+'</h2></header>'
      +(three
        ?'<div class="stagebox three" id="stage3d"><div class="sr-ctl">'+controls3d[kind](state()).map(k=>'<button data-i="'+k.i+'" data-v="'+k.v+'">'+k.label+'</button>').join("")+(kind==="painting"?'<button id="reveal">Hold lantern</button>':'')+'</div>'+strip+'</div>'
        :'<div class="stagebox">'+device(kind,state())+strip+'</div>')
      +'<aside class="notebox">'+gaze+'<output id="rubbing" class="rubbing" aria-live="polite">'+(read?mark:"")+'</output>'+inscription+'<small id="feedback" role="status">'+feedback+'</small>'+'<button id="unlock" class="lever" aria-label="Turn the handle to unseal">'+handle+'<span>UNSEAL</span></button></aside>'
      +'<nav class="rail" aria-label="Satchel"><div class="slot'+(hint?" full":"")+'" title="Inscription">'+(hint?'<svg viewBox="0 0 60 60"><path d="M12 10h30l6 6v34H12z" fill="#d9bf8a" stroke="#5a3d1a" stroke-width="2"/><path d="M18 22h22M18 29h22M18 36h16" stroke="#6b4a26" stroke-width="2"/></svg>':'')+'</div><button class="slot lens" id="lens"'+(mark?'':' hidden')+' aria-label="Inspect engraving" aria-pressed="false" title="Magnifying glass"><svg viewBox="0 0 32 32"><circle cx="13" cy="13" r="9" fill="#bcefea33" stroke="#ebbd77" stroke-width="2.6"/><path d="M7 13Q7 7 13 7M20 20L29 29" fill="none" stroke="#ffe7b6" stroke-linecap="round" stroke-width="3"/></svg></button>'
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
    bind("hint",()=>{if(!hint)quiz=quiz?null:question(quizSeed++,tier);feedback="";render()});
    if(quiz&&!hint)bindQuiz(p,quiz,()=>{hint=true;quiz=null;fx("latch");render()},()=>{
      note(118,45,.4);feedback="Not quite. Try this one.";quiz=question(quizSeed++,tier);render();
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
