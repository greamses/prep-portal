import {randomSource} from "./story.js";

const ink="#2a1806",paper="#efdfb8";
const T=(x,y,s,size=20,extra="")=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" font-size="'+size+'" font-weight="700" fill="'+(s==="?"?"#9a1e10":ink)+'" '+extra+'>'+s+'</text>';
const svg=(w,h,body)=>'<svg class="qr-fig" viewBox="0 0 '+w+' '+h+'" role="img" font-family="Georgia,serif"><rect width="'+w+'" height="'+h+'" fill="'+paper+'"/>'+body+'</svg>';
// Generate integer solutions first. The other choices represent mistakes
// such as ignoring the empty vessel, leakage, or the second axle.
function apparatus(type,int,options){
  const line='stroke="#71461c" stroke-width="3" fill="none"';
  const bar=(x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="3" fill="#ab7542" stroke="#4a2810" stroke-width="2"/>';
  const wheel=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#d8a657" stroke="#593918" stroke-width="6" stroke-dasharray="6 3"/><circle cx="'+x+'" cy="'+y+'" r="'+(r-4)+'" '+line+'/>';
  let text,fig,answer,near,values;
  if(type==="cistern"){
    const a=int(5,12),b=int(4,9),leak=int(1,4),start=int(8,27),time=int(5,14),total=start+(a+b-leak)*time;
    values=[a,b,leak,start,total];answer=time;
    text="Both pumps run while the drain leaks. How many minutes until the tank fills?";
    fig=bar(58,36,12,84)+bar(70,108,190,12)+bar(260,36,12,84)+'<path d="M70 82Q121 71 166 82T260 82V108H70Z" fill="#72a7a0"/>'+T(165,64,total+" L capacity",16)+T(165,95,start+" L now",16)+T(81,17,"+"+a+" L/min ↓",16)+T(224,17,"+"+b+" L/min ↓",16)+T(171,133,"Leak −"+leak+" L/min",15);
    near=[time+1,time-1,Math.ceil(total/(a+b-leak)),Math.round((total-start)/(a+b))];
  }else if(type==="hoist"){
    const a=int(2,6),b=int(2,5),weight=int(4,11)*b,empty=int(2,5),load=weight*a/b-empty;
    values=[a,b,weight,empty];answer=load;
    text="Balance the hoist. The empty basket already weighs "+empty+" kg. How many kg must go inside?";
    fig='<path d="M165 54l-18 68h36z" fill="#73522d"/>'+bar(165-21*a,44,21*(a+b),11)+T(165-11*a,24,a+" m",16)+T(165+11*b,24,b+" m",16)+'<path d="M'+(165-21*a)+' 55v38m'+(21*(a+b))+' -38v38" '+line+'/>'+bar(130-21*a,88,70,35)+bar(130+21*b,88,70,35)+T(165-21*a,105,weight+" kg",16)+T(165+21*b,105,"? kg",16);
    near=[load+empty,load+2*empty,Math.round(weight*b/a),load-1];
  }else if(type==="axles"){
    const a=int(2,4)*6,b=int(5,8)*6,c=int(2,4)*6,d=int(5,8)*6,turns=b*d/36*int(2,5);
    values=[a,b,c,d,turns];answer=turns*a*c/(b*d);
    text="The numbers are tooth counts. B and C share a shaft. A turns "+turns+" times. How many turns does D make?";
    fig=[a,b,c,d].map((n,j)=>wheel(44+j*80,64,32)+T(44+j*80,64,n,17)+T(44+j*80,116,"ABCD"[j],16)).join("")+bar(152,58,27,12)+'<path d="M76 64h16m144 0h16" '+line+'/>';
    near=[turns*a/b,turns*c/d,answer+2,answer-2];
  }else if(type==="oil"){
    const a=int(2,6),b=int(2,5),batch=int(4,9),burn=int(1,3),total=(a+b)*batch;
    values=[a,b,total,burn];answer=a*(batch-burn);
    text="The lamps share "+total+" mL of oil in the ratio shown. Each burns "+burn+" mL per hour. How much remains in A after "+a+" hours?";
    fig=[0,1].map(j=>{const x=87+156*j;return bar(x-30,99,60,9)+bar(x-27,38,54,8)+'<path d="M'+(x-20)+' 46q-14 25 0 53h40q14-28 0-53Z" '+line+'/>'+T(x,71,j?"B":"A",23)}).join("")+T(165,22,a+"  :  "+b,22);
    near=[a*batch,b*batch-a*burn,answer+burn,answer-1];
  }else if(type==="codewheel"){
    const stop=int(10,24),step=int(5,9),start=int(0,stop-1),turn=int(5,12),back=int(7,17);
    values=[stop,start,step,turn,back];answer=((start+step*turn-back)%stop+stop)%stop;
    text="A dial runs from 0 to "+(stop-1)+". Advance "+step+" notches "+turn+" times, then reverse "+back+". Where does it stop?";
    fig=wheel(165,72,54)+T(165,72,start,30)+T(165,102,"START",12)+T(60,70,"+"+step+" × "+turn,17)+T(269,70,"−"+back,18);
    near=[(answer+1)%stop,(answer+back)%stop,(answer+stop-1)%stop,(answer+2)%stop];
  }else{
    const a=int(2,5),b=int(6,10),c=int(2,4),w=int(3,7),sum=(a+b)*w,removed=c*w;
    values=[a,b,c,sum];answer=removed;
    text="The two chain lengths total "+sum+" m. Both have identical links. How many metres are "+c+" links?";
    fig=[a,b].map((n,k)=>Array.from({length:n},(_,i)=>'<ellipse cx="'+(30+i*28)+'" cy="'+(40+57*k)+'" rx="19" ry="'+(i%2?7:13)+'" fill="none" stroke="#71502d" stroke-width="5"/>').join("")).join("");
    near=[sum/b*c,sum/a*c,answer+w,answer-w,answer+1];
  }
  return {type,values,text,answer,svg:svg(330,148,fig),choices:options(answer,near)};
}
export function question(seed){
  const rng=randomSource(Math.imul(seed,2654435761));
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
  const q=apparatus(pick(["cistern","hoist","axles","oil","codewheel","chain"]),int,options);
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
