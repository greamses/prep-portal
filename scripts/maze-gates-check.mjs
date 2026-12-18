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

// Solve each diagram question from the numbers it shows, the way a pupil
// would: find the rule from the worked examples, then apply it.
const triRules=[(a,b,c)=>a+b+c,(a,b,c)=>a*b+c,(a,b,c)=>(a+b)*c,(a,b,c)=>a*b-c,(a,b,c)=>a*(b+c)];
const rowRules=[(a,b)=>a+b,(a,b)=>a*b,(a,b)=>2*a+b,(a,b)=>a*b-a,(a,b)=>(a+b)*2];
const only=list=>{const set=[...new Set(list)];assert.equal(set.length,1,"ambiguous: "+set);return set[0]};
function solve(q){
  switch(q.type){
    case "triangle":{const [e1,e2,t]=q.sets;const mids=[q.svg.match(/font-size="22"[^>]*>(\d+)</g)].flat().map(x=>+x.match(/>(\d+)</)[1]);
      return only(triRules.filter(r=>r(...e1)===mids[0]&&r(...e2)===mids[1]).map(r=>r(...t)))}
    case "grid":{const [r1,r2,r3]=q.rows;return only(rowRules.filter(r=>r(r1[0],r1[1])===r1[2]&&r(r2[0],r2[1])===r2[2]).map(r=>r(r3[0],r3[1])))}
    case "wheel":{const [e,w]=q.wheels,h=q.hole,o=(h+2)%4,s1=(h+1)%4,s2=(h+3)%4,out=[];
      if(e[0]*e[2]===e[1]*e[3])out.push(w[s1]*w[s2]/w[o]);
      if(e[0]+e[2]===e[1]+e[3])out.push(w[s1]+w[s2]-w[o]);
      return only(out)}
    case "pyramid":{const c=q.cells.slice();const h=q.hole;
      const eq=[[0,1,2],[1,3,4],[2,4,5]]; // top=mid0+mid1, mid0=b0+b1, mid1=b1+b2
      for(let n=0;n<3;n++)for(const [s,x,y] of eq){
        if(h===s)return c[x]+c[y];
        if(h===x&&s!==h)return c[s]-c[y];
        if(h===y&&s!==h)return c[s]-c[x];
      }
      break}
    case "machine":{const [x1,x2,x3]=q.ins,f=x=>q.m*x+q.k;const m=(f(x2)-f(x1))/(x2-x1),k=f(x1)-m*x1;
      return q.back?(f(x3)-k)/m:m*x3+k}
    case "sequence":{const v=q.seq.map((x,i)=>i===q.hole?null:x),fits=[];
      for(const guess of [...new Set(q.choices.map(Number))]){
        const t=v.map(x=>x??guess),d=t.slice(1).map((x,i)=>x-t[i]),dd=d.slice(1).map((x,i)=>x-d[i]);
        if(d.every(x=>x===d[0])||dd.every(x=>x===dd[0])||t.slice(1).every((x,i)=>x===t[i]*2))fits.push(guess);
      }
      return only(fits)}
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
console.log("5000 diagram questions solved from their figures:",JSON.stringify(seen));

let failed=0;
for(const kind of Object.keys(solvers)){
  let bad=[];
  for(let seed=1;seed<=400;seed++){
    const c=code(seed*7919,seed%10);let opened=false;
    try{
      puzzle(kind,c,false,()=>opened=true,()=>{},{number:1,total:1,display:()=>"0:30",expired:()=>false,left:()=>3,miss:()=>false});
      assert(!panel.html.includes(clue(kind,c)),"inscription shown before the question");
      panel.querySelector("#hint").onclick();
      // The gate asks question(seed), question(seed+1)… Answer wrong once,
      // then right, as a player might.
      let qs=c.reduce((x,v)=>x*61+v,3)>>>0;
      const pick=[...panel.html.matchAll(/data-qr="(\d)">([^<]+)</g)];
      const wrong=pick.find(m=>m[2]!==String(solve(question(qs))));
      panel.els.find(e=>e.qr===wrong[1]).onclick();
      const r2=String(solve(question(qs+1)));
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
