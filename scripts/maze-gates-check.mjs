// Solve every gate puzzle the way a player would: read the inscription and
// the panel, work out the answer, click it, press Unseal. Run:
//   node scripts/maze-gates-check.mjs
import assert from "node:assert/strict";

// A tiny DOM: rebuild the clickable elements from innerHTML on each render.
const panel={isConnected:true,html:"",els:[],
  set innerHTML(h){
    this.html=h;this.els=[];
    for(const m of h.matchAll(/<([a-z]+)((?:\s[^>]*)?)>/g)){
      const id=(m[2].match(/id="([^"]+)"/)||[])[1],i=(m[2].match(/data-i="([^"]+)"/)||[])[1],qr=(m[2].match(/data-qr="([^"]+)"/)||[])[1];
      if(id||i!=null||qr!=null)this.els.push({id,i,qr,dataset:{i,qr},classList:{add(){},remove(){},toggle(){}}});
    }
  },
  get innerHTML(){return this.html},
  querySelector(s){return s.startsWith("#")?this.els.find(e=>e.id===s.slice(1))||null:null},
  querySelectorAll(s="[data-i]"){return this.els.filter(e=>s==="[data-qr]"?e.qr!=null:e.i!=null)}
};
globalThis.document={querySelector:s=>s==="#panel"?panel:null,hidden:true};
globalThis.localStorage={getItem:()=>null};
globalThis.Audio=class{pause(){}};
globalThis.window={};
const {puzzle,clue,code}=await import("../home/games/maze/adventure/puzzles.js");

const icons=["☾","✦","♛","☀","♜","♠"],dirs=["↑","→","↓","←"],weights=[1,2,3,5,8,13];
const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
const click=i=>panel.querySelectorAll()[i].onclick();
const dials=()=>[...panel.html.matchAll(/data-i="\d+" data-v="([^"]*)"/g)].map(m=>m[1]);
function setDial(i,want){for(let g=0;dials()[i]!==String(want);g++){assert(g<40,"dial stuck");click(i)}}
const calc=s=>{
  s=s.trim();
  if(s.startsWith("half of "))return +s.slice(8)/2;
  return Function("return "+s.replace(/−/g,"-").replace(/×/g,"*").replace(/÷/g,"/"))();
};
const missing=eq=>{for(let x=1;x<=4;x++)if(calc(eq.split("=")[0].replace("□",x))===+eq.split("=")[1])return x};
const amount=s=>s.includes("full")?0:s.includes("¼")?1:s.includes("½")?2:s.includes("¾")?3:
  s.includes("%")?parseInt(s)/25%4:parseInt(s)/90%4;
const value=s=>s.includes("/")?s.split("/")[0]/s.split("/")[1]:s.includes("%")?parseFloat(s)/100:+s;
const timeOf=t=>{const [h,m]=t.split(":");return romans.indexOf(h)*60+ +m};

const words=["north","east","south","west"];
const solvers={
  clock(t){
    const target=timeOf(t.match(/at ([IVX]+:\d+)/)[1]);
    for(let g=0;g<200;g++){
      const cur=timeOf(panel.html.match(/aria-label="Selected time">([^<]+)</)[1]);
      if(cur===target)return;
      click((target-cur+720)%720>=60?0:1);
    }
    throw "clock stuck";
  },
  skulls(t){t.replace("Press ","").replace(/ from.*/,"").trim().split(/\s+/).forEach(x=>click(icons.indexOf(x)))},
  scales(t){[...t.matchAll(/(\d+) oz/g)].forEach(m=>click(weights.indexOf(+m[1])))},
  bells(t){t.replace("Ring ","").replace(".","").split(" · ").forEach(n=>click(["Ivory","Bronze","Jade","Ash"].indexOf(n)))},
  mirrors(){
    for(let g=0;g<64;g++){
      const k=dials().indexOf("0");
      if(k<0)return;click(k);
    }
    throw "mirrors stuck";
  },
  statues(t){t.replace(/.*face /,"").replace(".","").split(", ").forEach((w,i)=>setDial(i,dirs[words.indexOf(w)]))},
  stones(t){t.replace("Set the stones ","").replace(".","").trim().split(/\s+/).forEach(x=>click(icons.indexOf(x)))},
  gears(){for(let i=0;i<4;i++)setDial(i,"↑")},
  painting(){panel.html.match(/data-numerals="([^"]+)"/)[1].split(" ").forEach((n,i)=>setDial(i,n))},
  key(t){
    t.match(/Join (.*?),/)[1].split(" + ").forEach(n=>click(["Bow","Shaft","Bit"].indexOf(n)));
    t.replace(/.*teeth to /,"").replace(".","").trim().split(/\s+/).forEach((d,i)=>setDial(i,d));
  }
};

// Answer a reasoning question from its text alone, as a player would.
const bear=["north","east","south","west"];
const rom=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
function answerOf(t,choices){
  let m;
  if((m=t.match(/□ × (\d+) = (\d+)/)))return String(m[2]/m[1]);
  if((m=t.match(/next\?\s+(.*), \?/))){const n=m[1].split(", ").map(Number);
    return String(n[2]-n[1]===n[1]-n[0]?n[4]+(n[1]-n[0]):n[4]*(n[1]/n[0]))}
  if((m=t.match(/the (largest|smallest)/))){const v=x=>x.includes("/")?x.split("/")[0]/x.split("/")[1]:x.includes("%")?parseFloat(x)/100:+x;
    return [...choices].sort((a,b)=>m[1]==="largest"?v(b)-v(a):v(a)-v(b))[0]}
  if((m=t.match(/(\d+) minutes before ([IVX]+):(\d+)/))){const t0=(rom.indexOf(m[2])*60+ +m[3]-m[1]+720)%720;
    return rom[Math.floor(t0/60)]+":"+String(t0%60).padStart(2,"0")}
  if((m=t.match(/when (\d+) is divided by (\d+)/)))return String(m[1]%m[2]);
  if((m=t.match(/faces (\w+) and turns (\d+)°/)))return bear[(bear.indexOf(m[1])+m[2]/90)%4];
  if((m=t.match(/(\d+)% of (\d+)/)))return String(m[1]*m[2]/100);
  if((m=t.match(/(\d+) \+ (\d+) × (\d+)/)))return String(+m[1]+m[2]*m[3]);
  throw "cannot read: "+t;
}
// Every reasoning question: four different choices, one of them right.
const {question}=await import("../home/games/maze/adventure/reasoning.js");
for(let s=1;s<=5000;s++){
  const q=question(s*2654435761>>>0);
  assert.equal(new Set(q.choices).size,4,q.text+" "+q.choices);
  assert.equal(q.choices.filter(c=>c===q.answer).length,1,q.text);
  assert.equal(answerOf(q.text,q.choices),q.answer,q.text);
}
console.log("5000 reasoning questions have four choices and one answer");

let failed=0;
for(const kind of Object.keys(solvers)){
  let bad=[];
  for(let seed=1;seed<=400;seed++){
    const c=code(seed*7919,seed%10);let opened=false;
    try{
      puzzle(kind,c,false,()=>opened=true,()=>{},{number:1,total:1,display:()=>"0:30",expired:()=>false,left:()=>3,miss:()=>false});
      assert(!panel.html.includes(clue(kind,c)),"inscription shown before the question");
      panel.querySelector("#hint").onclick();
      const asked=panel.html.match(/class="qr">([^<]+)</)[1];
      const pick=[...panel.html.matchAll(/data-qr="(\d)">([^<]+)</g)];
      // Answer wrong once, then right, as a player might.
      const right=answerOf(asked,pick.map(m=>m[2]));
      const wrong=pick.find(m=>m[2]!==right);
      panel.els.find(e=>e.qr===wrong[1]).onclick();
      const asked2=panel.html.match(/class="qr">([^<]+)</)[1];
      const r2=answerOf(asked2,[...panel.html.matchAll(/data-qr="(\d)">([^<]+)</g)].map(m=>m[2]));
      panel.els.find(e=>e.qr===[...panel.html.matchAll(/data-qr="(\d)">([^<]+)</g)].find(m=>m[2]===r2)[1]).onclick();
      assert(panel.html.includes(clue(kind,c)),"inscription not revealed");
      solvers[kind](clue(kind,c));
      panel.querySelector("#unlock").onclick();
      if(!opened)bad.push("rejected "+c);
    }catch(e){bad.push(String(e))}
  }
  failed+=bad.length;
  console.log(kind.padEnd(9),bad.length?bad.length+" failed · "+bad[0]:"400 / 400 opened");
}
assert.equal(failed,0,"some gates rejected a correct answer");
