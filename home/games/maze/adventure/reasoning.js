// Quantitative-reasoning DIAGRAM locks, in the style of entrance-exam QR
// papers: number triangles, wheels, pyramids, grids, arrow machines and
// figure sequences. A right answer opens a clue coffer (or a gate's Clue
// button); the inscription inside then gives the gate answer.
import {randomSource} from "./story.js";

const ink="#2a1806",paper="#efdfb8";
const T=(x,y,s,size=20,extra="")=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" font-size="'+size+'" font-weight="700" fill="'+(s==="?"?"#9a1e10":ink)+'" '+extra+'>'+s+'</text>';
const svg=(w,h,body)=>'<svg class="qr-fig" viewBox="0 0 '+w+' '+h+'" role="img" font-family="Georgia,serif"><rect width="'+w+'" height="'+h+'" fill="'+paper+'"/>'+body+'</svg>';
const line='stroke="'+ink+'" stroke-width="2.4" fill="none"';

export function question(seed){
  const rng=randomSource(seed);
  const int=(lo,hi)=>lo+Math.floor(rng()*(hi-lo+1));
  const pick=a=>a[int(0,a.length-1)];
  const mix=a=>a.map(v=>[rng(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
  // Four different whole-number options: the answer and likely slips.
  const options=(answer,near)=>{
    const set=[answer];
    for(const v of near)if(Number.isInteger(v)&&v>=0&&!set.includes(v)&&set.length<4)set.push(v);
    for(let d=1;set.length<4;d++)for(const v of [answer+d,answer-d])if(v>=0&&!set.includes(v)&&set.length<4)set.push(v);
    return set;
  };
  let q;
  switch(int(0,5)){
    case 0:{ // Number triangles: the middle comes from the three corners.
      const rules=[
        [(a,b,c)=>a+b+c,"sum"],[(a,b,c)=>a*b+c,"ab+c"],[(a,b,c)=>(a+b)*c,"(a+b)c"],
        [(a,b,c)=>a*b-c,"ab-c"],[(a,b,c)=>a*(b+c),"a(b+c)"]
      ];
      const [rule,name]=pick(rules);
      const tri=()=>{let t;do t=[int(1,9),int(1,9),int(1,9)];while(rule(...t)<=0);return t};
      // Re-roll until no other rule fits both examples with a different answer.
      let sets;
      do sets=[tri(),tri(),tri()];
      while(rules.some(([r])=>r!==rule&&r(...sets[0])===rule(...sets[0])&&r(...sets[1])===rule(...sets[1])&&r(...sets[2])!==rule(...sets[2])));
      const answer=rule(...sets[2]);
      const fig=sets.map((t,k)=>{const x=60+105*k;const mid=k<2?rule(...t):"?";
        return '<path d="M'+x+' 18 L'+(x+46)+' 112 L'+(x-46)+' 112Z" '+line+'/>'+T(x,30,t[0],17)+T(x-34,102,t[1],17)+T(x+34,102,t[2],17)+T(x,78,mid,22)}).join("");
      q={type:"triangle",rule:name,sets,text:"Each triangle follows the same rule. Find the missing number.",
        svg:svg(330,130,fig),answer,choices:options(answer,rules.filter(r=>r[1]!==name).map(r=>r[0](...sets[2])))};
      break;
    }
    case 1:{ // Wheels: opposite sectors balance by the same rule.
      const prod=rng()<.5;
      const wheel=()=>{
        if(prod){const x=int(2,6),y=int(2,6),z=int(2,6);return [x*y,x*z,z,y]} // top·bottom = right·left
        const a=int(2,15),c=int(2,15),b=int(2,a+c-2);return [a,b,c,a+c-b];
      };
      // The example wheel must not also fit the other rule.
      const fits=(v,p)=>p?v[0]*v[2]===v[1]*v[3]:v[0]+v[2]===v[1]+v[3];
      let w;do w=[wheel(),wheel()];while(fits(w[0],!prod));
      const hole=int(0,3),answer=w[1][hole];
      const fig=w.map((v,k)=>{const cx=85+160*k,cy=75,r=58;
        return '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" '+line+'/><path d="M'+(cx-r*.707)+' '+(cy-r*.707)+' L'+(cx+r*.707)+' '+(cy+r*.707)+' M'+(cx+r*.707)+' '+(cy-r*.707)+' L'+(cx-r*.707)+' '+(cy+r*.707)+'" '+line+'/>'
          +[[0,-36],[36,0],[0,36],[-36,0]].map(([dx,dy],j)=>T(cx+dx,cy+dy,k===1&&j===hole?"?":v[j],18)).join("")}).join("");
      const o=w[1],opp=(hole+2)%4,side=[(hole+1)%4,(hole+3)%4];
      const wrong=prod?[o[side[0]]+o[side[1]]-o[opp],o[side[0]]*o[side[1]]]:[o[side[0]]*o[side[1]]/o[opp],o[opp]+o[side[0]]];
      q={type:"wheel",rule:prod?"product":"sum",wheels:w,hole,text:"Opposite parts of both wheels follow the same rule. Find the missing number.",
        svg:svg(330,150,fig),answer,choices:options(answer,wrong)};
      break;
    }
    case 2:{ // Number pyramid: each brick is the sum of the two below it.
      const base=[int(2,12),int(2,12),int(2,12)],mid=[base[0]+base[1],base[1]+base[2]],top=mid[0]+mid[1];
      const cells=[[165,22,top],[130,62,mid[0]],[200,62,mid[1]],[95,102,base[0]],[165,102,base[1]],[235,102,base[2]]];
      const hole=int(0,5),answer=cells[hole][2];
      const fig=cells.map(([x,y,v],j)=>'<rect x="'+(x-35)+'" y="'+(y-18)+'" width="70" height="36" '+line+'/>'+T(x,y,j===hole?"?":v,18)).join("");
      q={type:"pyramid",cells:cells.map(c=>c[2]),hole,text:"Each brick is the sum of the two bricks below it. Find the missing number.",
        svg:svg(330,128,fig),answer,choices:options(answer,[answer+base[1],Math.abs(answer-base[1]),answer*2])};
      break;
    }
    case 3:{ // Grid: every row follows one rule.
      const rules=[[(a,b)=>a+b,"a+b"],[(a,b)=>a*b,"a×b"],[(a,b)=>2*a+b,"2a+b"],[(a,b)=>a*b-a,"ab-a"],[(a,b)=>(a+b)*2,"2(a+b)"]];
      const [rule,name]=pick(rules);
      let rows;
      do rows=[0,1,2].map(()=>{const a=int(2,9),b=int(2,9);return [a,b,rule(a,b)]});
      while(rules.some(([r])=>r!==rule&&r(rows[0][0],rows[0][1])===rows[0][2]&&r(rows[1][0],rows[1][1])===rows[1][2]&&r(rows[2][0],rows[2][1])!==rows[2][2]));
      const answer=rows[2][2];
      const fig=rows.map((r,y)=>r.map((v,x)=>'<rect x="'+(75+60*x)+'" y="'+(8+44*y)+'" width="60" height="44" '+line+'/>'+T(105+60*x,30+44*y,y===2&&x===2?"?":v,19)).join("")).join("");
      q={type:"grid",rule:name,rows,text:"Each row follows the same rule. Find the missing number.",
        svg:svg(330,148,fig),answer,choices:options(answer,rules.filter(r=>r[1]!==name).map(r=>r[0](rows[2][0],rows[2][1])))};
      break;
    }
    case 4:{ // Arrow machine: input → output by one rule; sometimes run it backwards.
      const m=int(2,5),k=int(-3,7),f=x=>m*x+k;
      const ins=mix([2,3,4,5,6,7,8]).slice(0,3);
      const back=rng()<.4,answer=back?ins[2]:f(ins[2]);
      const fig=ins.map((x,j)=>{const y=24+42*j,last=j===2;
        return '<rect x="70" y="'+(y-15)+'" width="56" height="30" '+line+'/>'+T(98,y,last&&back?"?":x,18)
          +'<path d="M134 '+y+' H198 M190 '+(y-6)+' L198 '+y+' L190 '+(y+6)+'" '+line+'/>'
          +'<rect x="206" y="'+(y-15)+'" width="56" height="30" '+line+'/>'+T(234,y,last&&!back?"?":f(x),18)}).join("");
      q={type:"machine",m,k,ins,back,text:"The machine changes each number by the same rule. Find the missing number.",
        svg:svg(330,140,fig),answer,choices:options(answer,back?[ins[2]+1,f(ins[2])-k,Math.round(f(ins[2])/m)]:[f(ins[2])-k,m*ins[2]+k+m,ins[2]+k])};
      break;
    }
    default:{ // Figure sequence: numbered shapes in a row with one missing.
      const kind=int(0,2),s=int(1,8),d=int(2,6);
      const terms=Array.from({length:6},(_,i)=>kind===0?s+d*i:kind===1?s+i*(i+1)/2*(d>3?2:1)+i:s*2**Math.min(i,5));
      const seq=kind===2?Array.from({length:5},(_,i)=>s*2**i):terms.slice(0,5);
      const hole=int(2,4),answer=seq[hole];
      const fig=seq.map((v,j)=>{const x=37+64*j,shape=j%2?'<rect x="'+(x-25)+'" y="40" width="50" height="50" '+line+'/>':'<circle cx="'+x+'" cy="65" r="27" '+line+'/>';
        return shape+T(x,65,j===hole?"?":v,18)}).join("");
      q={type:"sequence",seq,hole,text:"The numbers in the shapes follow a pattern. Find the missing number.",
        svg:svg(330,130,fig),answer,choices:options(answer,[seq[hole-1]*2,seq[hole-1]+seq[1]-seq[0]+1,answer+2])};
    }
  }
  return {...q,answer:String(q.answer),choices:mix(q.choices.map(String))};
}

export function quizHTML(q){
  return '<div class="lockplate"><i class="screw"></i><i class="screw"></i><i class="screw"></i><i class="screw"></i><p class="qr">'+q.text+'</p>'+q.svg+'<div class="qr-choices">'+q.choices.map((c,i)=>'<button data-qr="'+i+'">'+c+'</button>').join("")+'</div></div>';
}

// Wire the choice buttons inside `root`; the answer is a string.
export function bindQuiz(root,q,right,wrong){
  for(const b of root.querySelectorAll("[data-qr]"))
    b.onclick=()=>q.choices[b.dataset.qr]===q.answer?right():wrong();
}
