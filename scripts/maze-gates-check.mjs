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
const {puzzle,clue,code,engraving}=await import("../home/games/maze/adventure/puzzles.js");

const icons=["☾","✦","♛","☀","♜","♠"],dirs=["↑","→","↓","←"],weights=[1,2,3,5,8,13];
const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
const click=i=>panel.querySelectorAll()[i].onclick();
const dials=()=>[...panel.html.matchAll(/data-i="\d+" data-v="([^"]*)"/g)].map(m=>m[1]);
function setDial(i,want){for(let g=0;dials()[i]!==String(want);g++){assert(g<40,"dial stuck");click(i)}}
const timeOf=t=>{const [h,m]=t.split(":");return romans.indexOf(h)*60+ +m};


const solvers={
  clock(t){
    const target=(timeOf(t.slice(6))+625)%720;
    for(let g=0;g<200;g++){
      const cur=timeOf(panel.html.match(/aria-label="Selected time">([^<]+)</)[1]);
      if(cur===target)return;
      click((target-cur+720)%720>=60?0:1);
    }
    throw "clock stuck";
  },
  skulls(t){t.split(/ +/).forEach(x=>click((icons.indexOf(x)+1)%6))},
  scales(t){
    const goal=+panel.html.match(/(\d+) oz/g).map(x=>parseInt(x)).find(x=>x>=12&&x!==13||x===13);
    for(let a=0;a<6;a++)for(let b=0;b<6;b++)for(let d=b+1;d<6;d++)
      if(a!==b&&a!==d&&2*weights[a]+weights[b]+weights[d]===goal){[a,b,d].forEach(click);return}
  },
  bells(t){t.split(/ +/).reverse().forEach(n=>click("IBJA".indexOf(n)))},
  mirrors(){
    for(let g=0;g<64;g++){
      const k=dials().indexOf("0");
      if(k<0)return;click(k);
    }
    throw "mirrors stuck";
  },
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
function solve(q){
  const [a,b,c,d,e]=q.values;
  switch(q.type){
    case "hoist":return a*c/b-d;
    case "cistern":return (e-d)/(a+b-c);
    case "chain":return d/(a+b)*c;
    case "oil":return c*a/(a+b)-a*d;
    case "axles":return Math.round(e*(a/b)*(c/d));
    case "codewheel":return (b+c*d-e)%a;
  }
}
const {question}=await import("../home/games/maze/adventure/reasoning.js");
const seen={};
for(let s=1;s<=5000;s++){
  const q=question(s*2654435761>>>0);
  seen[q.type]=(seen[q.type]||0)+1;
  assert.equal(new Set(q.choices).size,4,q.type+" "+q.choices);
  assert.equal(q.choices.filter(c=>c===q.answer).length,1,q.type);
  assert.equal(String(solve(q)),q.answer,q.type+" "+JSON.stringify(q));
}
console.log("5000 diagram questions checked independently:",JSON.stringify(seen));

let failed=0;
for(const kind of Object.keys(solvers)){
  let bad=[];
  for(let seed=1;seed<=400;seed++){
    const c=code(seed*7919,seed%10);let opened=false;
    try{
      puzzle(kind,c,false,()=>opened=true,()=>{},{number:1,total:1,display:()=>"0:30",expired:()=>false,left:()=>3,miss:()=>false});
      assert(!panel.html.includes(clue(kind)),"inscription shown before the question");
      panel.querySelector("#hint").onclick();
      // The gate asks question(seed), question(seed+1)… Answer wrong once,
      // then right, as a player might.
      let qs=c.reduce((x,v)=>x*61+v,3)>>>0;
      const pick=[...panel.html.matchAll(/data-qr="(\d)">([^<]+)</g)];
      const wrong=pick.find(m=>m[2]!==String(solve(question(qs))));
      panel.els.find(e=>e.qr===wrong[1]).onclick();
      const r2=String(solve(question(qs+1)));
      panel.els.find(e=>e.qr===[...panel.html.matchAll(/data-qr="(\d)">([^<]+)</g)].find(m=>m[2]===r2)[1]).onclick();
      assert(panel.html.includes(clue(kind)),"inscription not revealed");
      solvers[kind](engraving(kind,c));
      panel.querySelector("#unlock").onclick();
      if(!opened)bad.push("rejected "+c);
    }catch(e){bad.push(String(e))}
  }
  failed+=bad.length;
  console.log(kind.padEnd(9),bad.length?bad.length+" failed · "+bad[0]:"400 / 400 opened");
}
assert.equal(failed,0,"some gates rejected a correct answer");

const {encounter}=await import("../home/games/maze/adventure/echoes.js");
const prompts=new Set();
for(let level=0;level<5;level++){
  for(const gate of [1,6]){
    const conversation=encounter({level,gate,seed:7});
    assert(conversation.you&&conversation.sister);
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
    if(gate!==7)assert.equal(refs.reason,encounter({level,gate:gate===3?1:6,seed:0}).sister);
  }
  for(const gate of [0,2,4,5,8,10])assert.equal(encounter({level,gate,seed:7}),null);
}
assert.equal(prompts.size,15);
console.log("Checked 10 conversations, 10 story decisions and 5 riddles");
