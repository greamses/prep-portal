// Solve every gate puzzle the way a player would, in all three grade bands:
// answer the reasoning lock, read the keeper's note, work out the answer,
// click it, turn the handle. Run:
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
const {puzzle,clue,code,engraving}=await import("../home/games/maze/adventure/puzzles.js");
const {question,lastQuestion}=await import("../home/games/maze/adventure/reasoning.js");

/* ── 1. Every reasoning question has exactly one answer from its figure. ── */
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const only=(set,label)=>{const u=[...new Set(set)];assert.equal(u.length,1,label+" has "+u.length+" possible answers: "+u);return u[0]};
function solve(q){
  const d=q.data;
  switch(q.type){
    case "chain":case "sequence":{
      // Try every value in the gap; keep those that make a known pattern.
      const families=[
        t=>t.slice(2).every((v,i)=>v-2*t[i+1]+t[i]===t[2]-2*t[1]+t[0]),                 // constant 2nd difference
        t=>t.slice(2).every((v,i)=>v===t[i]+t[i+1]),                                       // each term = sum of two before
        t=>t.slice(1).every((v,i)=>v-2*t[i]===t[1]-2*t[0])                                 // double then add a constant
        ,t=>t.slice(3).every((v,i)=>t[i+3]-t[i+2]===t[i+1]-t[i])                          // alternating steps
      ];
      const use=q.type==="chain"?[t=>t.slice(1).every((v,i)=>v-t[i]===t[1]-t[0])]:families;
      const fits=range(0,6000).filter(x=>{const t=d.seq.slice();t[d.hole]=x;return use.some(f=>f(t))});
      return only(fits,q.type);
    }
    case "pyramid":{
      const L=d.levels.map(r=>r.slice()),flat=[];L.forEach((r,y)=>r.forEach((_,i)=>flat.push([y,i])));
      const [y,i]=flat[d.hole];
      if(y<L.length-1)return L[y+1][i]+L[y+1][i+1];
      return i>0?L[y-1][i-1]-L[y][i-1]:L[y-1][0]-L[y][1];
    }
    case "machine":{
      const known=d.ins.slice(0,-1).map((x,i)=>[x,d.outs[i]]);
      const fams=[];
      for(let k=-20;k<=20;k++){fams.push(x=>x+k);fams.push(x=>x*x+k);for(let m=2;m<=6;m++)fams.push(x=>m*x+k)}
      for(let m=2;m<=6;m++)fams.push(x=>m*x);
      const ok=fams.filter(f=>known.every(([x,o])=>f(x)===o));
      const last=d.ins.at(-1);
      if(!d.back)return only(ok.map(f=>f(last)),"machine");
      const out=d.outs.at(-1);
      return only(ok.flatMap(f=>range(0,30).filter(x=>f(x)===out)),"machine reverse");
    }
    case "shapes":{
      const val=(items,op,v)=>items.reduce((a,k)=>op==="×"?a*v[k]:a+v[k],op==="×"?1:0);
      const sols=[];
      for(const tri of range(1,12))for(const sq of range(1,12))for(const dot of range(1,12)){
        const v={tri,sq,dot};
        if(d.rows.slice(0,-1).every(([items,op,n])=>val(items,op,v)===n))sols.push(val(d.ask,d.op,v));
      }
      return only(sols,"shapes");
    }
    case "grid":{
      const R=[(a,b)=>a+b,(a,b)=>a-b,(a,b)=>a*b,(a,b)=>2*a+b,(a,b)=>a+2*b,(a,b)=>2*(a+b),(a,b)=>a*a+b,(a,b)=>a*a-b,(a,b)=>a*b-b,(a,b)=>a*b+a,(a,b)=>a*b-a,(a,b)=>a*b+b,(a,b)=>(a+b)*(a-b),(a,b)=>a*b*2];
      const [r0,r1,r2]=d.rows;
      return only(R.filter(f=>f(r0[0],r0[1])===r0[2]&&f(r1[0],r1[1])===r1[2]).map(f=>f(r2[0],r2[1])),"grid");
    }
    case "triangle":{
      const R=[(a,b,c)=>a+b+c,(a,b,c)=>a*b+c,(a,b,c)=>a*b-c,(a,b,c)=>a*(b+c),(a,b,c)=>(a+b)*c,(a,b,c)=>b*c-a,(a,b,c)=>a+b*c,(a,b,c)=>b+c-a,(a,b,c)=>a*b*c,(a,b,c)=>a*b+c*c,(a,b,c)=>a*c+b];
      const [s0,s1,s2]=d.sets;
      const fits=R.filter(f=>[s0,s1].every((s,k)=>f(...s)===d.centres[k]));
      return only(fits.map(f=>f(...s2)),"triangle");
    }
    case "wheel":{
      const [w0,w1,w2]=d.wheels,sum=v=>v[0]+v[2]===v[1]+v[3],prod=v=>v[0]*v[2]===v[1]*v[3];
      const rules=[[sum,(o,s1,s2)=>s1+s2-o],[prod,(o,s1,s2)=>s1*s2/o]].filter(([f])=>f(w0)&&f(w1));
      const h=d.hole,o=w2[(h+2)%4],a=w2[(h+1)%4],b=w2[(h+3)%4];
      return only(rules.map(([,g])=>g(o,a,b)),"wheel");
    }
    case "steps":{
      const go=(v,[o,k])=>o==="+"?v+k:o==="−"?v-k:o==="×"?v*k:v/k;
      if(!d.back)return d.ops.reduce(go,d.start);
      return only(range(0,1000).filter(x=>d.ops.reduce(go,x)===d.end),"steps reverse");
    }
    case "series":{
      const [a,b,c]=d.shown;
      if(d.last===undefined)return range(0,d.n-1).reduce((s,i)=>s+a+(b-a)*i,0);
      const geo=b/a===c/b&&b-a!==c-b,terms=[a];
      while(terms.at(-1)<d.last)terms.push(geo?terms.at(-1)*b/a:terms.at(-1)+b-a);
      assert.equal(terms.at(-1),d.last,"series last term");
      return terms.reduce((x,y)=>x+y,0);
    }
    case "shop":{
      const t=d.basket.reduce((s,[g,q])=>s+d.price[g]*q,0);
      return d.paid?d.paid-t:t;
    }
    case "gears":return d.turns*d.ta/d.tc;
    case "balance":return d.left.reduce((s,[x,m])=>s+x*m,0)/d.d2;
    case "totals":return d.rows[d.hr]-d.grid[d.hr].reduce((s,v,i)=>i===d.hc?s:s+v,0);
  }
  throw Error("no solver for "+q.type);
}
const seen={};
for(const tier of ["junior","middle","senior"])for(let s=1;s<=4000;s++){
  const q=question(s*2654435761>>>0,tier),key=tier+":"+q.type;
  seen[key]=(seen[key]||0)+1;
  assert.equal(new Set(q.choices).size,4,key+" "+q.choices);
  assert.equal(q.choices.filter(c=>c===q.answer).length,1,key);
  assert.equal(String(solve(q)),q.answer,key+" "+JSON.stringify(q.data));
}
console.log("12000 reasoning questions solved from their figures:");
for(const tier of ["junior","middle","senior"])console.log("  "+tier.padEnd(7),Object.entries(seen).filter(([k])=>k.startsWith(tier)).map(([k,v])=>k.split(":")[1]+" "+v).join(" · "));

/* ── 2. Every gate opens from the note a learner gets in each band. ─────── */
const icons=["☾","✦","♛","☀","♜","♠"],dirs=["↑","→","↓","←"],weights=[1,2,3,5,8,13];
const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"],names=["Ivory","Bronze","Jade","Ash"];
const bearing=["north","east","south","west"],count={never:0,once:1,twice:2,"3 times":3};
const click=i=>panel.querySelectorAll()[i].onclick();
const dials=()=>[...panel.html.matchAll(/data-i="\d+" data-v="([^"]*)"/g)].map(m=>m[1]);
function setDial(i,want){for(let g=0;dials()[i]!==String(want);g++){assert(g<40,"dial stuck");click(i)}}
const timeOf=t=>{const [h,m]=t.split(":");return romans.indexOf(h)*60+ +m};
function setClock(target){
  for(let g=0;g<200;g++){
    const cur=timeOf(panel.html.match(/aria-label="Selected time">([^<]+)</)[1]);
    if(cur===target)return;
    click((target-cur+720)%720>=60?0:1);
  }
  throw "clock stuck";
}
const goalOf=()=>+panel.html.match(/(\d+) oz/g).map(x=>parseInt(x)).find(x=>x>=12);
function scalesBySearch(){
  const goal=goalOf();
  for(let a=0;a<6;a++)for(let b=0;b<6;b++)for(let d=b+1;d<6;d++)
    if(a!==b&&a!==d&&2*weights[a]+weights[b]+weights[d]===goal){[a,b,d].forEach(click);return}
}
// Middle and senior learners decode the engraving.
const decode={
  clock(t){setClock((timeOf(t.slice(6))+625)%720)},
  skulls(t){t.split(/ +/).forEach(x=>click((icons.indexOf(x)+1)%6))},
  scales:scalesBySearch,
  bells(t){t.split(/ +/).reverse().forEach(n=>click("IBJA".indexOf(n)))},
  mirrors(){for(let g=0;g<64;g++){const k=dials().indexOf("0");if(k<0)return;click(k)}throw "mirrors stuck"},
  statues(t){t.split(/ +/).forEach((v,i)=>setDial(i,dirs[(parseInt(v)/90+1)%4]))},
  stones(t){t.split(" ").map((v,i)=>[+v,i]).sort((x,y)=>x[0]-y[0]).slice(0,4).forEach(x=>click(x[1]))},
  gears(t){t.split(/ +/).forEach((v,i)=>setDial(i,dirs[("NESW".indexOf(v)+2)%4]))},
  painting(){panel.html.match(/data-numerals="([^"]+)"/)[1].split(" ").reverse().forEach((n,i)=>setDial(i,n))},
  key(t){
    const [first,teeth]=t.split("  /  ");
    for(let i=0;i<3;i++)click((["BOW","SHAFT","BIT"].indexOf(first)+i)%3);
    teeth.split(" ").forEach((d,i)=>setDial(i,dirs[(dirs.indexOf(d)+2)%4]));
  }
};
// Junior learners follow the note word for word.
const follow={
  clock(t){setClock(timeOf(t.match(/to ([IVX]+:\d\d)/)[1]))},
  skulls(t){[...t.matchAll(/[☾✦♛☀♜♠]/g)].forEach(m=>click(icons.indexOf(m[0])))},
  scales(t){[...t.matchAll(/(\d+) oz/g)].forEach(m=>click(weights.indexOf(+m[1])))},
  bells(t){t.slice(5,-1).split(" · ").forEach(n=>click(names.indexOf(n)))},
  mirrors(t){[...t.matchAll(/\b(IV|III|II|I)\b/g)].forEach(m=>click(["I","II","III","IV"].indexOf(m[1])))},
  statues(t){t.split("face ")[1].replace(".","").split(", ").forEach((b,i)=>setDial(i,dirs[bearing.indexOf(b)]))},
  stones(t){[...t.matchAll(/[☾✦♛☀♜♠]/g)].forEach(m=>click(icons.indexOf(m[0])))},
  gears(t){[...t.matchAll(/wheel (IV|III|II|I) (never|once|twice|3 times)/g)].forEach(m=>{for(let k=0;k<count[m[2]];k++)click(["I","II","III","IV"].indexOf(m[1]))})},
  painting(){panel.html.match(/data-numerals="([^"]+)"/)[1].split(" ").forEach((n,i)=>setDial(i,n))},
  key(t){
    t.match(/Join (.*?),/)[1].split(" + ").forEach(n=>click(["Bow","Shaft","Bit"].indexOf(n)));
    t.split("teeth to ")[1].replace(".","").split(/ +/).forEach((d,i)=>setDial(i,d));
  }
};
const choices=()=>[...panel.html.matchAll(/data-qr="(\d)"><b>[A-D]<\/b>([^<]+)</g)];
let failed=0;
for(const tier of ["junior","middle","senior"]){
  console.log("Gates · "+tier);
  for(const kind of Object.keys(decode)){
    const bad=[];
    for(let seed=1;seed<=300;seed++){
      const c=code(seed*7919,seed%10);let opened=false;
      try{
        puzzle(kind,c,false,()=>opened=true,()=>{},{grade:tier,number:1,total:1,display:()=>"0:30",expired:()=>false,left:()=>3,miss:()=>false});
        assert(!panel.html.includes("Keeper’s note"),"note shown before the lock");
        panel.querySelector("#hint").onclick();
        // Answer wrong once, then right, as a player might.
        const q1=lastQuestion();
        assert(panel.html.includes(tier==="junior"?"Grades 3–5":tier==="middle"?"Grades 6–8":"Grades 9–12"),"wrong band on the lock");
        panel.els.find(e=>e.qr===choices().find(m=>m[2]!==String(solve(q1)))[1]).onclick();
        const r2=String(solve(lastQuestion()));
        panel.els.find(e=>e.qr===choices().find(m=>m[2]===r2)[1]).onclick();
        assert(panel.html.includes("Keeper’s note"),"note not revealed");
        const note=clue(kind,c,tier);
        assert(panel.html.includes(note),"panel shows a different note");
        if(tier==="junior")follow[kind](note);
        else{
          if(tier==="middle")assert(note.includes(engraving(kind,c)),"middle note lacks the engraving");
          decode[kind](engraving(kind,c));
        }
        panel.querySelector("#unlock").onclick();
        if(!opened)bad.push("rejected "+c);
      }catch(e){bad.push(String(e))}
    }
    failed+=bad.length;
    console.log("  "+kind.padEnd(9),bad.length?bad.length+" failed · "+bad[0]:"300 / 300 opened");
  }
}
assert.equal(failed,0,"some gates rejected a correct answer");

const {encounter}=await import("../home/games/maze/adventure/echoes.js");
const prompts=new Set();
for(let level=0;level<5;level++){
  for(const gate of [1,6]){
    const conversation=encounter({level,gate,seed:7});
    assert(conversation.lines.length>=8&&conversation.lines.every(([w,t])=>["you","her"].includes(w)&&t.length>2));
    assert.equal(encounter({level,gate:gate+1,seed:7})?.title??null,gate===1?null:"The whispering stone");
  }
  for(const gate of [3,7,9]){
    const refs=encounter({level,gate,seed:0});
    prompts.add(refs.question);
    for(let i=0;i<3;i++){
      const q=encounter({level,gate,seed:i<<gate});
      assert.equal(new Set(q.choices).size,3);
      assert.equal(q.choices[q.correct],refs.choices[refs.correct]);
      assert(q.result&&q.reason);
    }
    if(gate!==7)assert(encounter({level,gate:gate===3?1:6,seed:0}).lines.some(([,t])=>t===refs.reason),"the wrong-answer reason is a line from the talk");
  }
  for(const gate of [0,2,4,5,8,10])assert.equal(encounter({level,gate,seed:7}),null);
}
assert.equal(prompts.size,15);
console.log("Checked 10 conversations, 10 story decisions and 5 riddles");
