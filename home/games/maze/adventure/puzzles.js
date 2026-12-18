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
    case "scales":return "The ferryman demands "+(9+c[2]%8)+" ounces. Choose the weights that balance his stone.";
    case "bells":return "The choir sang "+c.slice(0,5).map(x=>names[x%4]).join(" · ")+".";
    case "mirrors":return "Turn the two mirrors so the beam climbs from the lower left to the upper right.";
    case "statues":return "The first guard looks "+["north","east","south","west"][c[0]%4]+". Each guard to the right turns one quarter clockwise from the last.";
    case "stones":return "The sockets demand "+c.slice(0,4).map(v=>icons[v%6]).join("   ");
    case "gears":return "Each wheel also drives its right neighbour. Align the marks from left to right.";
    case "painting":return "Hold the lantern over the canvas. Read the numerals from left to right.";
    case "key":return "Join the three pieces. Then turn the three teeth to match "+c.slice(0,3).map(x=>dirs[x%4]).join("   ");
  }
}

export function puzzle(kind,c,found,solve,leave){
  const p=document.querySelector("#panel");
  const target=c.map(v=>v%6),time=[c[0]%12,c[1]%12];
  const mirror=[c[0]%2,c[1]%2];
  let wheels=[2,1,3,2],selected=[],playing=false,hint=found,joined=false;
  let turns=0;
  const input=()=>[...p.querySelectorAll("[data-i]")];
  const marks=(set,count)=>wheels.slice(0,count).map((w,i)=>'<button class="dial" data-i="'+i+'">'+set[w%set.length]+'</button>').join("");
  function render(){
    let task="",art="";
    switch(kind){
      case "clock":{
        task="Set the clock to the time in the gaoler’s log.";
        const hand=(angle,length,width)=>'<path transform="rotate('+angle+' 80 80)" d="M80 84 V'+(80-length)+'" stroke="currentColor" stroke-width="'+width+'"/>';
        art='<svg viewBox="0 0 160 160" width="152" fill="none"><circle cx="80" cy="80" r="74" stroke="currentColor"/>'+Array.from({length:12},(_,i)=>'<text x="'+(80+60*Math.sin(i*Math.PI/6))+'" y="'+(85-60*Math.cos(i*Math.PI/6))+'" text-anchor="middle" fill="currentColor" font-size="13">'+(i||12)+'</text>').join("")+hand((wheels[0]+1)*30+wheels[1]*2.5,33,5)+hand(wheels[1]*30,49,2)+'</svg><div class="row"><button data-i="0">Hour +1</button><button data-i="1">Minute +5</button></div>';
        break;
      }
      case "skulls":task="Turn each skull’s seal to match the burial inscription.";art='<div class="skulls">☠　☠　☠</div>'+marks(icons,3);break;
      case "scales":{
        task="Balance both pans.";
        const weight=selected.reduce((a,i)=>a+[1,2,3,5,8][i],0);
        art='<div class="scale" style="transform:rotate('+Math.sign(weight-9-c[2]%8)*8+'deg)">'+(9+c[2]%8)+' oz　 ═══╪═══　 '+weight+' oz</div>'+[1,2,3,5,8].map((v,i)=>'<button data-i="'+i+'" class="'+(selected.includes(i)?"chosen":"")+'">'+v+'</button>').join("");
        break;
      }
      case "bells":
        task="Listen, then repeat the five notes.";
        art='<button id="listen">Play melody</button><div class="row">'+names.map((name,i)=>'<button data-i="'+i+'">'+name+'</button>').join("")+'</div><small>'+(selected.map(i=>names[i]).join(" · ")||"—")+'</small>';break;
      case "mirrors":{
        task="Route the beam to the star. Turn each mirror.";
        const a=wheels[0]%2===mirror[0],b=wheels[1]%2===mirror[1];
        art='<svg viewBox="0 0 260 122" width="235"><path d="M10 100 H117 '+(a?'V22 H'+(b?242:15):'V122')+'" fill="none" stroke="#ffe495" stroke-width="3"/><g stroke="#d9edf1" stroke-width="6">'+[100,22].map((y,i)=>'<path d="M103 '+(y+14)+'l28 -28" transform="rotate('+(wheels[i]%2===mirror[i]?0:90)+' 117 '+y+')"/>').join("")+'</g><text x="230" y="29" fill="#ffb855">✦</text></svg><div class="row"><button data-i="0">Lower</button><button data-i="1">Upper</button></div>';break;
      }
      case "statues":task="Turn all four stone sentinels.";art=marks(dirs,4);break;
      case "stones":task="Fit the four bloodstones to the inscription.";art=marks(icons,4);break;
      case "gears":task="Point all gear marks upwards.";art=marks(dirs,4);break;
      case "painting":
        task="Reveal the hidden numerals and set the lock.";
        art='<div class="portrait">'+c.slice(0,3).map(x=>x%6).join("　")+'</div><button id="reveal">Hold lantern</button><div class="row">'+marks([0,1,2,3,4,5],3)+'</div>';break;
      case "key":task="Rebuild the key and align its teeth.";art=joined?marks(dirs,3):'<button id="join">Join bow + shaft + teeth</button>';break;
    }
    p.innerHTML='<div class="eyebrow">Seal mechanism</div><h2>'+titles[kind]+'</h2><p>'+task+'</p><div class="device">'+art+'</div><p class="small">'+(hint?clue(kind,c):"Search the nearby chest for the inscription or ask for a hint.")+'</p><small id="feedback" role="status"></small><div class="row"><button id="leave">Back</button><button id="hint">Hint</button><button class="primary" id="unlock">Unseal</button></div>';
    const bind=(id,fn)=>{const b=p.querySelector("#"+id);if(b)b.onclick=fn};
    bind("leave",leave);
    bind("hint",()=>{hint=true;render()});
    bind("join",()=>{joined=true;fx("clang");render()});
    bind("listen",()=>{
      if(playing)return;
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
      if(playing)return;
      turns++;
      const i=Number(b.dataset.i);
      if(kind==="bells"){if(selected.length===5)selected=[];selected.push(i);ring(i)}
      else if(kind==="scales")selected=selected.includes(i)?selected.filter(x=>x!==i):[...selected,i];
      else{
        wheels[i]++;
        if(kind==="gears"&&i<3)wheels[i+1]=mod(wheels[i+1]-1,4);
        note(420,115,.12);
      }
      render();
    };
    bind("unlock",()=>{
      const match=(vals,n)=>vals.every((v,i)=>wheels[i]%n===v);
      const ok={
        clock:match(time,12), skulls:match(target.slice(0,3),6),
        scales:selected.reduce((a,i)=>a+[1,2,3,5,8][i],0)===9+c[2]%8,
        bells:selected.length===5&&selected.every((x,i)=>x===c[i]%4),
        mirrors:match(mirror,2),statues:match([0,1,2,3].map(i=>(c[0]+i)%4),4),
        stones:match(target.slice(0,4),6),gears:match([0,0,0,0],4),
        painting:match(target.slice(0,3),6),key:joined&&match(c.slice(0,3).map(x=>x%4),4)
      }[kind];
      if(ok){playing=false;solve()}
      else{note(118,45,.4);p.querySelector("#feedback").textContent=turns?"The seal holds. Check each mark.":"Examine the mechanism first."}
    });
  }
  function ring(i,delay=0){const f=[294,370,440,587][i];note(f,f,1,.32,"sine",delay);note(f*2.01,f*2,.5,.1,"sine",delay)}
  render();
}
