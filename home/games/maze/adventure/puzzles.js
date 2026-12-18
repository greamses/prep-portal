import {randomSource} from "./story.js";
import {note,fx} from "./sound.js";
const icons=["☾","✦","♛","☀","♜","♠"];
const dirs=["↑","→","↓","←"];
const names=["Ivory","Bronze","Jade","Ash"];
const titles={clock:"The last hour",skulls:"The three skulls",scales:"The ferryman’s scales",bells:"The drowned choir",mirrors:"Moonlight",statues:"The silent watch",stones:"Bloodstone",gears:"The frozen gears",painting:"The buried portrait",key:"The broken key"};
const mod=(a,n)=>(a%n+n)%n;
export function code(seed,index){
  const rng=randomSource(seed+41*index);
  return Array.from({length:6},()=>Math.floor(rng()*60));
}
export function clue(kind,c){
  switch(kind){
    case "clock":return "The last bell rang at "+(c[0]%12+1)+":"+String(c[1]%12*5).padStart(2,"0")+".";
    case "skulls":return "From left to right, the dead wore "+c.slice(0,3).map(x=>icons[x%6]).join("   ");
    case "scales":return "The ferryman demands "+(12+c[2]%8)+" ounces. Choose the weights that balance his stone.";
    case "bells":return "The choir sang "+c.slice(0,5).map(x=>names[x%4]).join(" · ")+".";
    case "mirrors":return "Turn the four mirrors so the beam climbs from the lower left to the upper right.";
    case "statues":return "The first guard looks "+["north","east","south","west"][c[0]%4]+". Each guard to the right turns one quarter clockwise from the last.";
    case "stones":return "The sockets demand "+c.slice(0,4).map(v=>icons[v%6]).join("   ");
    case "gears":return "Each wheel also drives its right neighbour. Align the marks from left to right.";
    case "painting":return "Hold the lantern over the canvas. Read the numerals from left to right.";
    case "key":return "Join the three pieces. Then turn the three teeth to match "+c.slice(0,3).map(x=>dirs[x%4]).join("   ");
  }
}

export function puzzle(kind,c,found,solve,leave,trial){
  const p=document.querySelector("#panel");
  const target=c.map(v=>v%6);
  const minutes=mod((c[0]%12)*60+c[1]%12*5-95,720);
  const time=[Math.floor(minutes/60),minutes%60/5];
  const teeth=c.slice(0,3).map(x=>x%4);
  const stoneOrder=[target[3],target[0],target[2],target[1]];
  const goal=12+c[2]%8;
  const weights=[1,2,3,5,8,13];
  const locks=["Bow","Shaft","Bit"];
  const keyOrder=[c[3]%3,(c[3]+1)%3,(c[3]+2)%3];
  const row=(items,cls)=>'<div class="hardware '+cls+'">'+items.map((name,i)=>'<button data-i="'+i+'" class="'+(selected.includes(i)?"chosen":"")+'">'+name+'</button>').join("")+'</div>';
  const mirror=[c[0]%2,c[1]%2,c[2]%2,c[3]%2];
  let wheels=[2,1,3,2],selected=[],playing=false,hint=found,joined=false;
  let feedback="";
  const input=()=>[...p.querySelectorAll("[data-i]")];
  const marks=(set,count)=>wheels.slice(0,count).map((w,i)=>'<button class="dial" data-i="'+i+'">'+set[w%set.length]+'</button>').join("");
  function render(){
    let task="",art="";
    switch(kind){
      case "clock":{
        task="The last bell rang 95 minutes after the murder. Set the hands to the moment of death.";
        const hand=(angle,length,width)=>'<path transform="rotate('+angle+' 80 80)" d="M80 84 V'+(80-length)+'" stroke="currentColor" stroke-width="'+width+'"/>';
        art='<svg viewBox="0 0 160 160" width="152" fill="none"><circle cx="80" cy="80" r="74" stroke="currentColor"/>'+Array.from({length:12},(_,i)=>'<text x="'+(80+60*Math.sin(i*Math.PI/6))+'" y="'+(85-60*Math.cos(i*Math.PI/6))+'" text-anchor="middle" fill="currentColor" font-size="13">'+(i||12)+'</text>').join("")+hand((wheels[0]+1)*30+wheels[1]*2.5,33,5)+hand(wheels[1]*30,49,2)+'</svg><div class="row"><button data-i="0">Hour +1</button><button data-i="1">Minute +5</button></div>';
        break;
      }
      case "skulls":
        task="The burial list was written facing the dead. Stand in their place and press the emblems in reverse order.";
        art='<div class="skulls">'+[0,1,2].map(i=>'<span>&#9760;<small>'+(icons[selected[i]]||"&#8212;")+'</small></span>').join("")+'</div>'+row(icons,"coins");break;
      case "scales":{
        task="Match the stone using exactly three weights. The first weight counts twice.";
        const mass=selected.reduce((a,v,i)=>a+weights[v]*(i?1:2),0);
        const slope=Math.max(-12,Math.min(12,(mass-goal)*2));
        art='<svg viewBox="0 0 300 118" width="290"><path d="M150 16L133 110H167Z" fill="#997039"/><g transform="rotate('+slope+' 150 24)" stroke="#ebc68b" fill="none" stroke-width="2"><path d="M41 24H259M12 73L48 24L84 73M216 73L252 24L288 73"/><path fill="#78502b" d="M12 73Q48 112 84 73ZM216 73Q252 112 288 73Z"/></g></svg><div>'+goal+' oz &nbsp; / &nbsp; '+mass+' oz</div>'+row(weights,"weights");break;
      }
      case "bells":
        task="Echo the melody backwards.";
        art='<button id="listen">Play melody</button><div class="row">'+names.map((name,i)=>'<button class="bell" data-i="'+i+'">'+name+'</button>').join("")+'</div><small>'+(selected.map(i=>names[i]).join(" · ")||"—")+'</small>';break;
      case "mirrors":{
        task="Reflect the beam through four mirrors. Moving one also flips the next.";
        const points=[[10,115],[85,115],[85,68],[198,68],[198,18],[275,18]];
        let lit=1;
        while(lit<5&&wheels[lit-1]%2===mirror[lit-1])lit++;
        art='<svg viewBox="0 0 290 132" width="320"><polyline fill="none" stroke="#ffcc66" stroke-width="4" points="'+points.slice(0,lit+1).join(" ")+'"/>'+points.slice(1,5).map(([x,y],i)=>'<path d="M-10 10L10 -10" stroke="#cef2fc" stroke-width="6" transform="translate('+x+' '+y+') rotate('+(wheels[i]%2===mirror[i]?0:90)+')"/>').join("")+'<text x="267" y="24" fill="gold">&#10022;</text></svg>'+row(["I","II","III","IV"],"levers");break;
      }
      case "statues":task="The second and fourth sentinels face away from their appointed bearings.";art=marks(dirs,4);break;
      case "stones":task="Start at the last socket of the inscription. Alternate the outermost remaining stones, starting from the left.";
        art='<div class="sockets">'+[0,1,2,3].map(i=>'<span>'+(icons[selected[i]]||"&#9675;")+'</span>').join("")+'</div>'+row(icons,"gems");break;
      case "gears":task="Align all four teeth. The clutch drives the next wheel backwards.";art='<div class="cogs">'+marks(dirs,4)+'</div>';break;
      case "painting":
        task="Hold the lantern. The hidden numerals are a reflection. Reverse them before setting the lock.";
        art='<div class="portrait">'+c.slice(0,3).map(x=>x%6).join("　")+'</div><button id="reveal">Hold lantern</button><div class="row">'+marks([0,1,2,3,4,5],3)+'</div>';break;
      case "key":task=joined?"The mould reverses the teeth. Turn each one half a revolution from its mark.":"Assemble the key from the "+locks[keyOrder[0]]+" onwards, cycling through bow, shaft, bit.";
        art=joined?marks(dirs,3):'<div class="sockets">'+selected.map(i=>locks[i]).join(" + ")+'</div>'+row(locks,"pieces");break;
    }
    const status=trial?'<div class="trial"><span>Gate '+trial.number+' / '+trial.total+'</span><time id="gateTime">'+trial.display()+'</time><span>'+trial.left()+' '+(trial.left()===1?'try':'tries')+' left</span></div>':'';
    p.innerHTML=status+'<h2>'+titles[kind]+'</h2><p>'+task+'</p><div class="device">'+art+'</div><p class="small">'+(hint?clue(kind,c):"Search the nearby chest for the inscription or ask for a hint.")+'</p><small id="feedback" role="status">'+feedback+'</small><div class="row"><button id="leave">Back</button><button id="reset">Reset</button><button id="hint">Clue</button><button class="primary" id="unlock">Unseal</button></div>';
    const bind=(id,fn)=>{const b=p.querySelector("#"+id);if(b)b.onclick=fn};
    bind("leave",()=>{playing=false;if(!trial?.expired())leave()});
    bind("hint",()=>{hint=true;render()});
    bind("reset",()=>{feedback="";selected=[];joined=false;wheels=[2,1,3,2];render()});
    bind("listen",()=>{
      if(playing||!p.isConnected)return;
      playing=true;selected=[];render();
      c.slice(0,5).forEach((x,i)=>{
        ring(x%4,i*.52);
        setTimeout(()=>{if(!playing)return;const b=input()[x%4];b?.classList.add("chosen");setTimeout(()=>b?.classList.remove("chosen"),320)},i*520);
      });
      setTimeout(()=>playing=false,2600);
    });
    const lamp=p.querySelector("#reveal");
    if(lamp){
      const glow=on=>p.querySelector(".portrait")?.classList.toggle("lit",on);
      lamp.onpointerdown=e=>{lamp.setPointerCapture(e.pointerId);glow(true)};
      lamp.onlostpointercapture=()=>glow(false);
      lamp.onkeydown=()=>glow(true);lamp.onkeyup=()=>glow(false);
    }
    for(const b of input())b.onclick=()=>{
      if(playing||!p.isConnected)return;
      feedback="";
      const i=Number(b.dataset.i);
      if(kind==="key"&&!joined){
        if(i===keyOrder[selected.length])selected.push(i);else selected=[];
        if(selected.length===3){joined=true;fx("clang")}
      }
      else if(kind==="stones"||kind==="skulls"){
        if(selected.length===(kind==="stones"?4:3))selected=[];
        selected.push(i);fx("latch");
      }
      else if(kind==="bells"){if(selected.length===5)selected=[];selected.push(i);ring(i)}
      else if(kind==="scales")selected=selected.includes(i)?selected.filter(x=>x!==i):[...selected,i];
      else{
        wheels[i]++;
        if((kind==="gears"||kind==="mirrors")&&i<3)wheels[i+1]=mod(wheels[i+1]-1,4);
        note(420,115,.12);
      }
      render();
    };
    bind("unlock",()=>{
      if(playing||trial?.expired())return;
      const match=(vals,n)=>vals.every((v,i)=>wheels[i]%n===v);
      const ok={
        clock:match(time,12), skulls:selected.length===3&&selected.every((v,i)=>v===target[2-i]),
        scales:selected.length===3&&selected.reduce((a,v,i)=>a+weights[v]*(i?1:2),0)===goal,
        bells:selected.length===5&&selected.every((x,i)=>x===c[4-i]%4),
        mirrors:match(mirror,2),statues:match([0,1,2,3].map(i=>(c[0]+i+2*(i%2))%4),4),
        stones:selected.length===4&&selected.every((v,i)=>v===stoneOrder[i]),gears:match([0,0,0,0],4),
        painting:match(target.slice(0,3).reverse(),6),key:joined&&match(teeth.map(x=>(x+2)%4),4)
      }[kind];
      if(ok){playing=false;solve()}
      else{
        if(trial?.miss())return;
        note(118,45,.4);
        feedback="The seal holds. Check the inscription.";
        render();
      }
    });
  }
  function ring(i,delay=0){const f=[294,370,440,587][i];note(f,f,1,.32,"sine",delay);note(f*2.01,f*2,.5,.1,"sine",delay)}
  render();
  return ()=>{playing=false};
}
