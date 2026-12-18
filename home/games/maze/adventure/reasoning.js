// Quantitative-reasoning locks. A right answer opens a clue coffer (or the
// gate's Clue button); the inscription inside then gives the gate answer.
import {randomSource} from "./story.js";

const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
const bearings=["north","east","south","west"];
const gcd=(a,b)=>b?gcd(b,a%b):a;
const clock=m=>romans[Math.floor(m/60)%12]+":"+String(m%60).padStart(2,"0");

export function question(seed){
  const rng=randomSource(seed);
  const int=(lo,hi)=>lo+Math.floor(rng()*(hi-lo+1));
  const mix=a=>a.map(v=>[rng(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
  // Four different options, the right one first until shuffled.
  const options=(answer,near)=>{
    const set=[answer];
    for(const v of near)if(!set.includes(v)&&set.length<4)set.push(v);
    for(let d=1;set.length<4;d++)for(const v of [answer+d,answer-d])if(v>=0&&!set.includes(v)&&set.length<4)set.push(v);
    return set;
  };
  let text,answer,choices;
  switch(int(0,7)){
    case 0:{const a=int(3,9),x=int(3,12);
      text="Find the missing number:  □ × "+a+" = "+a*x;answer=x;choices=options(x,[x+a,a*x-a,x-1]);break}
    case 1:{const s=int(1,9),d=int(3,9),geo=rng()<.35;
      const terms=Array.from({length:5},(_,i)=>geo?s*2**i:s+d*i);
      answer=geo?terms[4]*2:terms[4]+d;
      text="What comes next?  "+terms.join(", ")+", ?";choices=options(answer,[answer+(geo?terms[4]:1),answer-(geo?terms[3]:d),terms[4]+1]);break}
    case 2:{const vals=[];while(vals.length<4){const n=int(4,19);if(!vals.includes(n))vals.push(n)}
      const show=(n,f)=>f===0?(n/gcd(n,20))+"/"+(20/gcd(n,20)):f===1?String(n/20):n*5+"%";
      const big=rng()<.5,best=big?Math.max(...vals):Math.min(...vals);
      const labels=vals.map((n,i)=>show(n,i%3));
      text="Which is the "+(big?"largest":"smallest")+"?";answer=labels[vals.indexOf(best)];
      choices=[answer,...labels.filter(l=>l!==answer)];break}
    case 3:{const bell=int(12,143)*5,back=[35,50,65,95,110][int(0,4)];
      const m=(bell-back+720)%720;
      text="What time is "+back+" minutes before "+clock(bell)+"?";answer=clock(m);
      choices=[answer,clock((bell+back)%720),clock((m+60)%720),clock((m+715)%720)];break}
    case 4:{const d=int(4,9),n=int(20,90);
      text="What is the remainder when "+n+" is divided by "+d+"?";answer=n%d;
      choices=options(answer,[(n%d+1)%d,Math.floor(n/d),d-n%d]);break}
    case 5:{const start=int(0,3),deg=90*int(1,7);
      text="A guard faces "+bearings[start]+" and turns "+deg+"° clockwise. Which way does it face now?";
      answer=bearings[(start+deg/90)%4];choices=[answer,...bearings.filter(b=>b!==answer)];break}
    case 6:{const p=[10,20,25,50,75][int(0,4)],n=int(2,12)*20;
      text="What is "+p+"% of "+n+"?";answer=n*p/100;choices=options(answer,[n-answer,answer*2,answer+10]);break}
    default:{const a=int(2,9),b=int(2,9),c=int(2,9);
      text="Work it out:  "+a+" + "+b+" × "+c;answer=a+b*c;choices=options(answer,[(a+b)*c,a*b+c,a+b+c]);}
  }
  return {text,answer:String(answer),choices:mix(choices.map(String))};
}

export function quizHTML(q){
  return '<div class="lockplate"><i class="screw"></i><i class="screw"></i><i class="screw"></i><i class="screw"></i><p class="qr">'+q.text+'</p><div class="qr-choices">'+q.choices.map((c,i)=>'<button data-qr="'+i+'">'+c+'</button>').join("")+'</div></div>';
}

// Wire the choice buttons inside `root`; the answer is a string.
export function bindQuiz(root,q,right,wrong){
  for(const b of root.querySelectorAll("[data-qr]"))
    b.onclick=()=>q.choices[b.dataset.qr]===q.answer?right():wrong();
}
