// Quantitative-reasoning locks, drawn like entrance-exam diagram questions.
// Three bands: junior (grades 3–5), middle (6–8) and senior (9–12). Every
// question stores the data behind its figure so the test can re-solve it.
import {randomSource} from "./story.js";

export const tiers={
  junior:{label:"Grades 3–5",name:"Apprentice"},
  middle:{label:"Grades 6–8",name:"Seeker"},
  senior:{label:"Grades 9–12",name:"Keeper"}
};
export const tierOf=t=>tiers[t]?t:"senior";

const ink="#24170b",red="#a3241a",paper="#fbf3df",soft="#efe2c2";
const T=(x,y,s,size=26,fill=ink,weight=700)=>s==="?"
  ?'<circle cx="'+x+'" cy="'+y+'" r="'+(size*.62)+'" fill="#f6d6c8" stroke="'+red+'" stroke-width="2" stroke-dasharray="4 3"/><text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" font-size="'+size+'" font-weight="700" fill="'+red+'">?</text>'
  :'<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'">'+s+'</text>';
const S='stroke="'+ink+'" stroke-width="2.4" stroke-linejoin="round"';
const box=(x,y,w,h,fill=paper)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" '+S+'/>';
const arrow=(x1,y1,x2,y2)=>{const a=Math.atan2(y2-y1,x2-x1),h=10;
  return '<path d="M'+x1+' '+y1+'L'+(x2-h*.8*Math.cos(a))+' '+(y2-h*.8*Math.sin(a))+'" '+S+' fill="none"/><path d="M'+x2+' '+y2+'L'+(x2-h*Math.cos(a-.42))+' '+(y2-h*Math.sin(a-.42))+'L'+(x2-h*Math.cos(a+.42))+' '+(y2-h*Math.sin(a+.42))+'Z" fill="'+ink+'"/>'};
const figure=(w,h,body)=>'<svg class="qr-fig" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Diagram" font-family="Georgia,\'Times New Roman\',serif"><rect width="'+w+'" height="'+h+'" fill="'+paper+'"/>'+body+'</svg>';

// Shapes for picture equations.
const shape={
  tri:(x,y,s=19)=>'<path d="M'+x+' '+(y-s)+'L'+(x+s*1.1)+' '+(y+s*.8)+'L'+(x-s*1.1)+' '+(y+s*.8)+'Z" fill="#d9773f" '+S+'/>',
  sq:(x,y,s=16)=>'<rect x="'+(x-s)+'" y="'+(y-s)+'" width="'+2*s+'" height="'+2*s+'" fill="#4f86b8" '+S+'/>',
  dot:(x,y,s=17)=>'<circle cx="'+x+'" cy="'+y+'" r="'+s+'" fill="#6aa35a" '+S+'/>'
};
// One equation row: shapes joined by an operator, then "= value".
function equation(y,items,op,value){
  let x=60,out="";
  items.forEach((k,i)=>{if(i){out+=T(x+6,y,op,24);x+=34}out+=shape[k](x+22,y);x+=48});
  return out+T(x+22,y,"=",26)+T(x+70,y,value,26);
}
// A gear with real teeth.
function gear(cx,cy,r,teeth,fill){
  const pts=[],inner=r-8,step=Math.PI*2/teeth;
  for(let i=0;i<teeth;i++){
    const a=i*step;
    for(const [f,rr] of [[0,inner],[.2,r],[.5,r],[.7,inner]])
      pts.push((cx+rr*Math.cos(a+f*step)).toFixed(1)+" "+(cy+rr*Math.sin(a+f*step)).toFixed(1));
  }
  return '<path d="M'+pts.join("L")+'Z" fill="'+fill+'" '+S+'/><circle cx="'+cx+'" cy="'+cy+'" r="'+(r*.5)+'" fill="'+paper+'" '+S+'/>';
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
const machineRules=[],range30=Array.from({length:31},(_,i)=>i);
for(let k=-20;k<=20;k++){machineRules.push(x=>x+k,x=>x*x+k);for(let m=2;m<=6;m++)machineRules.push(x=>m*x+k)}

const apply=(v,o,k)=>o==="+"?v+k:o==="−"?v-k:o==="×"?v*k:v/k;
const inverse={"+":"−","−":"+","×":"÷","÷":"×"};
// The pattern families a learner is expected to know. A sequence is fair only
// if exactly one value fills the gap across every family.
export const seqFamilies=[
  t=>t.slice(2).every((v,i)=>v-2*t[i+1]+t[i]===t[2]-2*t[1]+t[0]),
  t=>t.slice(2).every((v,i)=>v===t[i]+t[i+1]),
  t=>t.slice(1).every((v,i)=>v-2*t[i]===t[1]-2*t[0]),
  t=>t.slice(3).every((v,i)=>v-t[i+2]===t[i+1]-t[i])  // steps alternate: +a, −b, +a, −b
];
function seqAnswers(seq,hole){
  const out=new Set();
  for(let x=0;x<=6000;x++){const t=seq.slice();t[hole]=x;if(seqFamilies.some(f=>f(t)))out.add(x)}
  return [...out];
}
const item={
  pencil:(x,y)=>'<g transform="translate('+(x-20)+' '+(y-6)+')"><rect width="30" height="12" fill="#e0b13a" '+S+'/><path d="M30 0L42 6L30 12Z" fill="#f1dcb0" '+S+'/><rect x="-6" width="6" height="12" fill="#d77" '+S+'/></g>',
  book:(x,y)=>'<g transform="translate('+(x-16)+' '+(y-14)+')"><rect width="32" height="28" fill="#4f86b8" '+S+'/><path d="M5 0V28" '+S+'/></g>',
  ball:(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="14" fill="#d9773f" '+S+'/><path d="M'+(x-14)+' '+y+'Q'+x+' '+(y-8)+' '+(x+14)+' '+y+'" fill="none" '+S+'/>',
  cup:(x,y)=>'<path d="M'+(x-12)+' '+(y-13)+'H'+(x+12)+'L'+(x+9)+' '+(y+13)+'H'+(x-9)+'Z" fill="#6aa35a" '+S+'/><path d="M'+(x+11)+' '+(y-7)+'q9 0 8 8t-10 6" fill="none" '+S+'/>'
};

/* ── Generators. Each returns {type,data,text,svg,answer,near}. ─────────── */
const G={
  // A chain of numbers that rises or falls by the same step.
  chain(r){
    const d=r.int(2,9)*(r.int(0,2)?1:-1),n=5;
    const s=d>0?r.int(1,25):r.int(-d*(n-1)+1,-d*(n-1)+30);
    const seq=Array.from({length:n},(_,i)=>s+d*i),hole=r.int(1,n-1);
    let body="";
    seq.forEach((v,i)=>{const x=58+91*i;
      if(i)body+='<path d="M'+(x-60)+' 94Q'+(x-45)+' 54 '+(x-30)+' 94" fill="none" '+S+'/>';
      body+='<circle cx="'+x+'" cy="124" r="32" fill="'+soft+'" '+S+'/>'+T(x,124,i===hole?"?":v,24)});
    const a=seq[hole];
    return {type:"chain",data:{seq,hole},text:"Find the missing number in the chain.",svg:figure(480,180,body),answer:a,near:[a+d,a-d,a+1,a-1]};
  },
  // Each brick is the sum of the two below it.
  pyramid(r,tier){
    const junior=tier==="junior",rows=junior?3:4;
    const base=Array.from({length:rows},()=>r.int(junior?1:3,junior?9:15)),levels=[base];
    while(levels[0].length>1)levels.unshift(levels[0].slice(1).map((v,i)=>v+levels[0][i]));
    const flat=levels.flat(),hole=r.int(0,flat.length-1);
    const w=junior?96:86,h=46;
    let k=0,body="";
    levels.forEach((row,y)=>row.forEach((v,i)=>{
      const x=240-(row.length*w)/2+i*w,yy=16+y*h,mine=k++;
      body+=box(x,yy,w,h,mine===hole?"#fbe7dd":soft)+T(x+w/2,yy+h/2,mine===hole?"?":v,22);
    }));
    const a=flat[hole];
    return {type:"pyramid",data:{levels,hole},text:"Each brick is the sum of the two bricks below it. Find the missing number.",svg:figure(480,32+rows*h,body),answer:a,near:[a+base[0],Math.abs(a-base[1]),a+1,a*2]};
  },
  // A function machine: several inputs, one hidden rule.
  machine(r,tier){
    let rule,label;
    if(tier==="junior"){
      const add=r.int(0,1),k=add?r.int(2,12):r.int(2,5);
      rule=add?x=>x+k:x=>x*k;label=add?"x+"+k:k+"x";
    }else if(tier==="middle"){
      const m=r.int(2,5),k=r.int(1,9)*(r.int(0,2)?1:-1);rule=x=>m*x+k;label=m+"x"+(k>0?"+":"")+k;
    }else{
      const sq=r.int(0,1),m=r.int(2,6),k=r.int(1,12)*(r.int(0,1)?1:-1);
      rule=sq?x=>x*x+k:x=>m*x+k;label=(sq?"x²":m+"x")+(k>0?"+":"")+k;
    }
    const pool=tier==="junior"?[1,2,3,4,5,6,7,8,9,10]:[2,3,4,5,6,7,8,9,11,12];
    const ins=r.mix(pool).slice(0,tier==="senior"?4:3);
    if(ins.some(x=>rule(x)<0))return G.machine(r,tier);
    const back=tier!=="junior"&&r.int(0,2)===0,last=ins.length-1;
    // Reject sets where another simple rule fits the examples but not the answer.
    const known=ins.slice(0,last);
    for(const f of machineRules)if(known.every(x=>f(x)===rule(x))&&(back?machineRules&&range30.some(x=>f(x)===rule(ins[last])&&x!==ins[last]):f(ins[last])!==rule(ins[last])))return G.machine(r,tier);
    const rowH=tier==="senior"?40:50,top=34+(176-rowH*ins.length)/2;
    let body=box(198,top-10,88,rowH*ins.length+20,"#e6d3a8")+gear(242,top+rowH*ins.length/2,28,12,"#c9a25a")+'<text x="242" y="'+(top+rowH*ins.length/2)+'" text-anchor="middle" dominant-baseline="central" font-size="20" font-weight="700" fill="'+ink+'">f</text>';
    body+=T(80,top-24,"IN",14,"#6b5430")+T(400,top-24,"OUT",14,"#6b5430");
    ins.forEach((x,i)=>{const y=top+rowH*i+rowH/2;
      body+=box(48,y-rowH/2+5,64,rowH-10)+T(80,y,i===last&&back?"?":x,20)+arrow(118,y,192,y)
        +arrow(292,y,362,y)+box(368,y-rowH/2+5,64,rowH-10)+T(400,y,i===last&&!back?"?":rule(x),20)});
    const out=rule(ins[last]),answer=back?ins[last]:out;
    return {type:"machine",data:{ins,outs:ins.map(rule),back,label},text:back?"The machine does the same thing to every number. Which number went in?":"The machine does the same thing to every number. Which number comes out?",
      svg:figure(480,224,body),answer,near:back?[ins[last]+1,ins[last]-1,out-ins[last],Math.round(out/2)]:[out+1,out-1,ins[last]+rule(ins[0])-ins[0],out+2]};
  },
  // Picture equations: find the value of a shape group.
  shapes(r,tier){
    const v={tri:r.int(2,9),sq:r.int(1,9),dot:r.int(2,9)};
    let rows,ask,answer,op="+";
    if(tier==="junior"){
      rows=[[["tri","tri"],"+",2*v.tri],[["tri","sq"],"+",v.tri+v.sq]];
      const pick=r.int(0,2);
      ask=[["sq"],["sq","sq","sq"],["tri","sq","sq"]][pick];answer=[v.sq,3*v.sq,v.tri+2*v.sq][pick];
    }else if(tier==="middle"){
      rows=[[["sq","sq"],"+",2*v.sq],[["sq","tri","tri"],"+",v.sq+2*v.tri],[["tri","dot"],"+",v.tri+v.dot]];
      ask=["dot","sq","dot"];answer=2*v.dot+v.sq;
    }else{
      rows=[[["tri","tri"],"×",v.tri*v.tri],[["tri","sq"],"+",v.tri+v.sq],[["sq","dot"],"×",v.sq*v.dot]];
      ask=["dot","tri"];answer=v.dot*v.tri;op="×";
    }
    rows.push([ask,op,"?"]);
    const body=rows.map(([items,o,val],i)=>(i===rows.length-1?'<path d="M40 '+(12+i*54)+'H440" stroke="#b59a6a" stroke-dasharray="6 5"/>':"")+equation(40+i*54,items,o,val)).join("");
    return {type:"shapes",data:{v,rows,ask,op},text:"Each shape stands for a number. Find the value of the last line.",svg:figure(480,rows.length*54+16,body),answer,near:[answer+v.sq,answer-1,answer+v.tri,answer*2]};
  },
  // Each row of the grid follows the same rule.
  grid(r,tier){
    const rules=tier==="senior"
      ?[[(a,b)=>a*a+b,"a²+b"],[(a,b)=>a*b-b,"ab−b"],[(a,b)=>a*a-b,"a²−b"],[(a,b)=>(a+b)*(a-b),"(a+b)(a−b)"]]
      :tier==="middle"?[[(a,b)=>2*a+b,"2a+b"],[(a,b)=>a*b,"a×b"],[(a,b)=>a+2*b,"a+2b"],[(a,b)=>(a+b)*2,"2(a+b)"]]
      :[[(a,b)=>a+b,"a+b"],[(a,b)=>a-b,"a−b"],[(a,b)=>a*b,"a×b"]];
    const others=[(a,b)=>a+b,(a,b)=>a-b,(a,b)=>a*b,(a,b)=>2*a+b,(a,b)=>a+2*b,(a,b)=>2*(a+b),(a,b)=>a*a+b,(a,b)=>a*a-b,(a,b)=>a*b-b,(a,b)=>a*b+a,(a,b)=>a*b-a,(a,b)=>a*b+b,(a,b)=>(a+b)*(a-b),(a,b)=>a*b*2];
    const [rule,name]=r.pick(rules);
    let rows;
    const pair=()=>{const b=r.int(2,tier==="junior"?9:8),a=b+r.int(1,tier==="junior"?8:5);return [a,b,rule(a,b)]};
    do rows=[pair(),pair(),pair()];
    while(rows[0][0]===rows[1][0]||others.some(f=>f(rows[0][0],rows[0][1])===rows[0][2]&&f(rows[1][0],rows[1][1])===rows[1][2]&&f(rows[2][0],rows[2][1])!==rows[2][2]));
    let body="";
    rows.forEach((row,y)=>row.forEach((v,x)=>{const X=90+x*100+(x===2?20:0);
      body+=box(X,14+54*y,100,54,x===2?"#f3e6c8":paper)+T(X+50,41+54*y,y===2&&x===2?"?":v,24)}));
    body+='<path d="M300 14V176" stroke="'+ink+'" stroke-width="2.4"/>';
    const answer=rows[2][2];
    return {type:"grid",data:{rows,name},text:"Every row follows the same rule. Find the missing number.",svg:figure(480,190,body),answer,
      near:[...others.map(f=>f(rows[2][0],rows[2][1])),answer+1]};
  },
  // The middle of each triangle comes from its three corners.
  triangle(r,tier){
    const rules=tier==="senior"
      ?[[(a,b,c)=>b*c-a,"bc−a"],[(a,b,c)=>a*(b+c),"a(b+c)"],[(a,b,c)=>(a+b)*c,"(a+b)c"],[(a,b,c)=>a*b+c*c,"ab+c²"]]
      :[[(a,b,c)=>a+b+c,"a+b+c"],[(a,b,c)=>b+c-a,"b+c−a"],[(a,b,c)=>a*b+c,"ab+c"],[(a,b,c)=>a+b*c,"a+bc"]];
    const others=[(a,b,c)=>a+b+c,(a,b,c)=>a*b+c,(a,b,c)=>a*b-c,(a,b,c)=>a*(b+c),(a,b,c)=>(a+b)*c,(a,b,c)=>b*c-a,(a,b,c)=>a+b*c,(a,b,c)=>b+c-a,(a,b,c)=>a*b*c,(a,b,c)=>a*b+c*c,(a,b,c)=>a*c+b];
    const [rule,name]=r.pick(rules);
    const tri=()=>{let t;do t=[r.int(2,9),r.int(1,9),r.int(1,9)];while(rule(...t)<=0);return t};
    let sets;
    do sets=[tri(),tri(),tri()];
    while(others.some(f=>f(...sets[0])===rule(...sets[0])&&f(...sets[1])===rule(...sets[1])&&f(...sets[2])!==rule(...sets[2])));
    const body=sets.map((t,k)=>{const x=86+154*k,mid=k<2?rule(...t):"?";
      return '<path d="M'+x+' 18L'+(x+72)+' 158L'+(x-72)+' 158Z" fill="'+soft+'" '+S+'/>'+T(x,42,t[0],20)+T(x-46,144,t[1],20)+T(x+46,144,t[2],20)+T(x,106,mid,24)}).join("");
    const answer=rule(...sets[2]);
    return {type:"triangle",data:{sets,name,centres:[rule(...sets[0]),rule(...sets[1])]},text:"The middle number in each triangle is made from its corners in the same way. Find the missing number.",
      svg:figure(480,176,body),answer,near:others.map(f=>f(...sets[2]))};
  },
  // Opposite parts of each wheel balance by the same rule.
  wheel(r,tier){
    const prod=tier==="senior";
    const make=()=>{
      if(prod){const x=r.int(2,6),y=r.int(2,6),z=r.int(2,6),w=r.int(2,6);return [x*y,x*z,z*w,y*w]}
      const a=r.int(3,20),c=r.int(3,20),b=r.int(2,a+c-2);return [a,b,c,a+c-b];
    };
    const fits=(v,p)=>p?v[0]*v[2]===v[1]*v[3]:v[0]+v[2]===v[1]+v[3];
    let w;
    do w=[make(),make(),make()];while((fits(w[0],!prod)||fits(w[1],!prod)||new Set(w[2]).size<4));
    const hole=r.int(0,3),answer=w[2][hole];
    const body=w.map((v,k)=>{const cx=84+156*k,cy=94,R=68,d=R*.707;
      return '<circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" fill="'+soft+'" '+S+'/><path d="M'+(cx-d)+' '+(cy-d)+'L'+(cx+d)+' '+(cy+d)+'M'+(cx+d)+' '+(cy-d)+'L'+(cx-d)+' '+(cy+d)+'" '+S+'/>'
        +[[0,-42],[42,0],[0,42],[-42,0]].map(([dx,dy],j)=>T(cx+dx,cy+dy,k===2&&j===hole?"?":v[j],k===2&&j===hole?18:21)).join("")}).join("");
    const o=w[2],opp=o[(hole+2)%4],s1=o[(hole+1)%4],s2=o[(hole+3)%4];
    return {type:"wheel",data:{wheels:w,hole,prod},text:"In every wheel, opposite numbers are linked by the same rule. Find the missing number.",
      svg:figure(480,188,body),answer,near:prod?[s1+s2-opp,s1*s2,answer+1,answer*2]:[s1+s2,opp+s1,answer+2,Math.abs(s1-s2)]};
  },
  // Sequences. Grades 3–5 get alternating steps, doubling and growing gaps;
  // older bands add sum-of-two and double-plus-a-constant.
  sequence(r,tier){
    const kinds=tier==="junior"?["alternate","double","growing"]:tier==="middle"?["growing","alternate","sum","double"]:["growing","sum","double","alternate"];
    const kind=r.pick(kinds);let seq;
    if(kind==="growing"){const s=r.int(1,12),d=r.int(1,tier==="junior"?3:6),e=r.int(1,tier==="senior"?4:tier==="junior"?1:3);seq=Array.from({length:6},(_,i)=>s+d*i+e*i*(i-1)/2)}
    else if(kind==="alternate"){const a=r.int(3,tier==="junior"?9:15),b=r.int(1,a-1),s=r.int(2,20);seq=[s];while(seq.length<7)seq.push(seq.at(-1)+(seq.length%2?a:-b))}
    else if(kind==="sum"){const a=r.int(1,6),b=r.int(2,8);seq=[a,b];while(seq.length<7)seq.push(seq.at(-1)+seq.at(-2))}
    else{const a=r.int(2,7),c=tier==="junior"?0:r.int(1,3)*(r.int(0,1)?1:-1);seq=[a];while(seq.length<6)seq.push(seq.at(-1)*2+c)}
    if(seq.some(v=>v<1))return G.sequence(r,tier);
    const n=seq.length,hole=r.int(2,n-1),answer=seq[hole];
    if(seqAnswers(seq,hole).length!==1)return G.sequence(r,tier);
    const gap=440/n;
    const body=seq.map((v,i)=>{const x=20+gap*(i+.5),sq=i%2;
      return (sq?box(x-28,64,56,56,soft):'<circle cx="'+x+'" cy="92" r="30" fill="'+soft+'" '+S+'/>')+T(x,92,i===hole?"?":v,v>99?17:21)}).join("");
    return {type:"sequence",data:{seq,hole,kind},text:"The numbers follow a pattern. Find the missing number.",svg:figure(480,180,body),answer,
      near:[answer+1,answer-1,2*seq[hole-1]-seq[hole-2],seq[hole-1]+seq[1]-seq[0]]};
  },
  // Multistep: a number passes through two to four operations in turn.
  steps(r,tier){
    const n=tier==="junior"?r.int(2,3):tier==="middle"?3:4,back=r.int(0,tier==="junior"?3:tier==="middle"?2:1)===0;
    const start=r.int(tier==="junior"?2:3,tier==="junior"?15:25);let v=start;const ops=[];
    for(let i=0;i<n;i++){
      const opts=[["+",r.int(2,tier==="junior"?15:30)],["−",r.int(2,Math.min(v-1,tier==="junior"?9:20))],["×",r.int(2,tier==="junior"?3:5)]];
      if(tier!=="junior")for(const k of [2,3,4,5])if(v%k===0&&v>k){opts.push(["÷",k]);break}
      const ok=opts.filter(([o,k])=>{const w=apply(v,o,k);return w>0&&w<=(tier==="senior"?400:tier==="middle"?200:120)&&k>=2&&(!ops.length||ops.at(-1)[0]!==o&&ops.at(-1)[0]!==inverse[o])});
      if(!ok.length)return G.steps(r,tier);
      const op=r.pick(ok);ops.push(op);v=apply(v,...op);
    }
    const end=v,items=n+2,w=460/items;
    let body="";
    for(let i=0;i<items;i++){
      const x=10+w*(i+.5);
      if(i)body+=arrow(x-w+w*.36,90,x-w*.36,90);
      if(i===0||i===items-1){const label=i===0?(back?"?":start):(back?end:"?");
        body+='<circle cx="'+x+'" cy="90" r="'+Math.min(30,w*.3)+'" fill="'+soft+'" '+S+'/>'+T(x,90,label,label>99?17:21)}
      else{const [o,k]=ops[i-1];body+=box(x-w*.28,66,w*.56,48,"#e6d3a8")+T(x,90,o+k,w<70?17:20)}
    }
    body+=T(10+w*.5,140,"IN",13,"#6b5430")+T(10+w*(items-.5),140,"OUT",13,"#6b5430");
    const answer=back?start:end,rev=ops.slice().reverse().reduce((x,[o,k])=>apply(x,o,k),back?end:start);
    return {type:"steps",data:{start,end,ops,back},text:back?"A number went through every step and came out as "+end+". Which number went in?":"Start at the left and do each step in order. Which number comes out?",
      svg:figure(480,160,body),answer,near:[Number.isInteger(rev)?rev:answer+2,answer+ops[0][1],answer-1,answer+1]};
  },
  // Series: add every term of a growing pattern.
  series(r,tier){
    if(tier==="junior"){
      const s=r.int(1,3),d=r.int(1,2),n=r.int(5,7),u=13,shown=[s,s+d,s+2*d];
      let body="";
      shown.forEach((h,k)=>{const x=60+k*84;for(let j=0;j<h;j++)body+=box(x,150-u*(j+1),u*2,u,"#d9a95a");body+=T(x+u,166,"Step "+(k+1),13,"#6b5430",400)});
      body+=T(310,100,"…",30)+box(346,66,116,68,soft)+T(404,88,"Steps 1–"+n,15,"#6b5430")+T(404,114,"?",24);
      const answer=n*s+d*n*(n-1)/2;
      return {type:"series",data:{shown,n,geo:false},text:"Each step has the same number more blocks than the step before. How many blocks are in steps 1 to "+n+" altogether?",
        svg:figure(480,180,body),answer,near:[s+d*(n-1),answer-(s+d*(n-1)),answer+s+d*n,n*shown[2]]};
    }
    const geo=tier==="senior"&&r.int(0,1)===1;
    let terms,n;
    if(geo){const s=r.int(1,5),q=r.int(2,3);n=r.int(5,q===2?8:6);terms=Array.from({length:n},(_,i)=>s*q**i)}
    else{const s=r.int(1,9),d=r.int(2,6);n=tier==="senior"?r.int(10,20):r.int(6,12);terms=Array.from({length:n},(_,i)=>s+d*i)}
    const shown=terms.slice(0,3),last=terms.at(-1),answer=terms.reduce((a,b)=>a+b,0);
    const cells=[...shown,"…",last],w=74;let body="";
    cells.forEach((v,i)=>{const x=24+i*(w+16);
      if(i)body+=T(x-8,80,"+",22);
      body+=v==="…"?T(x+w/2,80,"…",26):box(x,52,w,56,soft)+T(x+w/2,80,v,v>999?16:21)});
    body+=T(240,140,"= ?",26);
    return {type:"series",data:{shown,last,geo},text:"The terms follow one pattern from the first to the last. Add them all.",
      svg:figure(480,170,body),answer,near:[answer-last,answer+last,last*n,answer+shown[0]]};
  },
  // Shopping: read the price tags, total the basket, maybe give change.
  shop(r,tier){
    const goods=r.mix(["pencil","book","ball","cup"]).slice(0,3),junior=tier==="junior";
    const price={};for(const g of goods)price[g]=junior?r.int(2,12):r.int(5,40);
    const kinds=junior?2:3,basket=goods.slice(0,kinds).map(g=>[g,r.int(junior?1:2,junior?3:5)]);
    const total=basket.reduce((s,[g,q])=>s+price[g]*q,0);
    const change=!junior||r.int(0,1)===1;
    const paid=change?[20,50,100,200,500,1000].find(x=>x>total):null;
    let body="";
    goods.forEach((g,i)=>{const x=46+i*150;body+=item[g](x,52)+'<path d="M'+(x+24)+' 40h56l12 14l-12 14h-56z" fill="#fff8e8" '+S+'/>'+T(x+52,54,"₦"+price[g],18)});
    body+='<path d="M30 100H450" stroke="#b59a6a" stroke-dasharray="6 5"/>';
    basket.forEach(([g,q],i)=>{const x=50+i*118;body+=T(x+14,140,q+" ×",20)+item[g](x+62,140)});
    if(paid)body+=box(380,118,84,46,"#cfe0c0")+T(422,141,"₦"+paid,18);
    const answer=paid?paid-total:total;
    return {type:"shop",data:{price,basket,paid},text:paid?"The basket shows what Ada buys. She pays with the note on the right. How much change does she get?":"The basket shows what Ada buys. How much does she spend altogether?",
      svg:figure(480,180,body),answer,near:paid?[total,answer+price[basket[0][0]],Math.abs(answer-price[basket[1][0]]),answer+10]:[total-price[basket[0][0]],basket.reduce((s,[g])=>s+price[g],0),total+1,total+price[basket[1][0]]]};
  },
  // Gear trains: teeth decide how many times the last wheel turns.
  gears(r){
    const [ta,tc]=r.pick([[12,24],[10,20],[16,8],[12,36],[15,30],[18,12],[20,10],[24,8],[16,24],[30,20]]);
    const tb=r.pick([9,14,21,25].filter(x=>x!==ta&&x!==tc));
    const turns=tc/gcd(ta,tc)*r.int(1,3),answer=turns*ta/tc;
    const rad=t=>16+t*1.3,ra=rad(ta),rb=rad(tb),rc=rad(tc);
    const xa=ra,xb=xa+ra+rb-5,xc=xb+rb+rc-5,cy=0,span=xc+rc;
    const scale=Math.min(1,420/span,150/(2*Math.max(ra,rb,rc)));
    const body='<g transform="translate('+(240-span*scale/2)+' 96) scale('+scale.toFixed(3)+')">'
      +gear(xa,cy,ra,ta,"#d1a857")+gear(xb,cy,rb,tb,"#b9c3c9")+gear(xc,cy,rc,tc,"#d1a857")
      +T(xa,cy,ta,20/scale>26?26:20/scale)+T(xb,cy,tb,20/scale>26?26:20/scale)+T(xc,cy,tc,20/scale>26?26:20/scale)+'</g>'
      +T(240-span*scale/2+xa*scale,186,"A",16)+T(240-span*scale/2+xb*scale,186,"B",16)+T(240-span*scale/2+xc*scale,186,"C",16);
    return {type:"gears",data:{ta,tb,tc,turns},text:"The numbers show how many teeth each wheel has. A turns "+turns+" times. How many times does C turn?",svg:figure(480,204,body),answer,
      near:[turns*ta/tb,turns*tb/tc,turns,turns*tc/ta].map(v=>Math.round(v))};
  },
  // A beam balances when the turning effects on both sides match.
  balance(r){
    const d2=r.int(1,4),two=r.int(0,1);
    const left=two?[[r.int(1,2),r.int(2,6)],[r.int(3,4),r.int(2,6)]]:[[r.int(1,4),r.int(2,9)]];
    const moment=left.reduce((s,[d,m])=>s+d*m,0);
    if(moment%d2||moment/d2>30)return G.balance(r);
    const answer=moment/d2,u=46,cx=240;
    let body='<path d="M'+cx+' 92L'+(cx-24)+' 160H'+(cx+24)+'Z" fill="#8a6a3a" '+S+'/>'+box(cx-4*u-14,82,8*u+28,11,"#c69a55");
    for(let i=-4;i<=4;i++)if(i)body+='<path d="M'+(cx+i*u)+' 76V82" '+S+'/>'+T(cx+i*u,64,Math.abs(i),13,"#6b5430",400);
    const hang=(x,label)=>'<path d="M'+x+' 93V116" '+S+'/><path d="M'+(x-21)+' 160L'+(x-14)+' 116H'+(x+14)+'L'+(x+21)+' 160Z" fill="#59656c" '+S+'/>'+(label==="?"?T(x,140,"?",15):T(x,140,label,14,"#fff"));
    left.forEach(([d,m])=>body+=hang(cx-d*u,m+"kg"));
    body+=hang(cx+d2*u,"?");
    return {type:"balance",data:{left,d2},text:"The beam balances. The marks are 1 m apart. How many kilograms hang on the right?",svg:figure(480,174,body),answer,
      near:[left.reduce((s,[,m])=>s+m,0),answer+d2,moment,answer-1]};
  },
  // Rows add up to the totals at their ends.
  totals(r){
    const g=[0,1,2].map(()=>[0,1,2].map(()=>r.int(1,9)));
    const rows=g.map(x=>x[0]+x[1]+x[2]),hr=r.int(0,2),hc=r.int(0,2),answer=g[hr][hc];
    let body="";
    g.forEach((row,y)=>row.forEach((v,x)=>body+=box(100+60*x,16+52*y,60,52,y===hr&&x===hc?"#fbe7dd":paper)+T(130+60*x,42+52*y,y===hr&&x===hc?"?":v,22)));
    rows.forEach((s,y)=>body+=arrow(292,42+52*y,330,42+52*y)+box(338,22+52*y,60,40,soft)+T(368,42+52*y,s,22));
    return {type:"totals",data:{grid:g,hr,hc,rows},text:"Each row adds up to the number at its end. Find the missing number.",svg:figure(480,188,body),answer,near:[answer+1,answer+2,rows[hr]-answer,answer-1]};
  }
};
export const bank={
  junior:["steps","sequence","shop","series","chain","pyramid","machine","shapes","totals","grid"],
  middle:["steps","sequence","series","shop","triangle","wheel","grid","machine","shapes","pyramid"],
  senior:["wheel","triangle","grid","machine","shapes","sequence","gears","balance","steps","series"]
};

// The locks deal from a shuffled deck per band, so a type comes back only
// after every other type has had its turn, and no figure is ever repeated.
const decks={},shown=new Set();
let latest=null;
// The question most recently dealt; the test harness solves it from its data.
export const lastQuestion=()=>latest;
function deal(tier,rng){
  let d=decks[tier];
  if(!d||!d.length){
    const last=d?.last;
    d=bank[tier].map(t=>[rng(),t]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
    if(d[0]===last)d.push(d.shift());
    decks[tier]=d;
  }
  const t=d.shift();d.last=t;return t;
}

export function question(seed,tier="senior"){
  tier=tierOf(tier);
  const rng=randomSource(Math.imul(seed>>>0,2654435761)>>>0);
  const int=(lo,hi)=>lo+Math.floor(rng()*(hi-lo+1));
  const r={int,pick:a=>a[int(0,a.length-1)],mix:a=>a.map(v=>[rng(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1])};
  const type=deal(tier,rng);
  let q;
  for(let tries=0;tries<20;tries++){q=G[type](r,tier);if(!shown.has(type+JSON.stringify(q.data)))break}
  shown.add(type+JSON.stringify(q.data));
  const set=[q.answer];
  for(const v of q.near)if(Number.isInteger(v)&&v>=0&&!set.includes(v)&&set.length<4)set.push(v);
  for(let d=1;set.length<4;d++)for(const v of [q.answer+d,q.answer-d])if(v>=0&&!set.includes(v)&&set.length<4)set.push(v);
  return latest={type:q.type,data:q.data,tier,text:q.text,svg:q.svg,answer:String(q.answer),choices:r.mix(set).map(String)};
}

export function quizHTML(q){
  return '<div class="lockplate exam"><header><span>Reasoning lock</span><em>'+tiers[q.tier].label+'</em></header>'
    +'<p class="qr">'+q.text+'</p>'+q.svg
    +'<div class="qr-choices">'+q.choices.map((c,i)=>'<button data-qr="'+i+'"><b>'+"ABCD"[i]+'</b>'+c+'</button>').join("")+'</div></div>';
}

// Wire the choice buttons inside `root`; the answer is a string.
export function bindQuiz(root,q,right,wrong){
  for(const b of root.querySelectorAll("[data-qr]"))
    b.onclick=()=>q.choices[b.dataset.qr]===q.answer?right():wrong();
}
