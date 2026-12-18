// Gate devices drawn as one realistic SVG scene each (viewBox 1000×620),
// in the spirit of point-and-click escape rooms: the object fills the view
// and you work its knobs, coins, levers and wheels directly.
//
// Every control is <g class="ctl" data-i data-v>: data-i is the input index
// puzzles.js listens for, data-v is what the control currently shows.
export const icons=["☾","✦","♛","☀","♜","♠"];
export const dirs=["↑","→","↓","←"];
export const names=["Ivory","Bronze","Jade","Ash"];
const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
const gems=["#b8322f","#2f6fb8","#d69c2c","#ddd6c4","#3f9a52","#7444ad"];

const defs=`<defs>
<radialGradient id="br" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="#ffe9ad"/><stop offset=".38" stop-color="#c8963c"/><stop offset=".78" stop-color="#6a4410"/><stop offset="1" stop-color="#2a1904"/></radialGradient>
<linearGradient id="brl" x1="0" x2="1"><stop offset="0" stop-color="#3b2507"/><stop offset=".45" stop-color="#e9c27a"/><stop offset=".6" stop-color="#b8862f"/><stop offset="1" stop-color="#3b2507"/></linearGradient>
<radialGradient id="bz" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="#d9a46a"/><stop offset=".45" stop-color="#7a4a22"/><stop offset="1" stop-color="#21110a"/></radialGradient>
<radialGradient id="ir" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#8b8f93"/><stop offset=".5" stop-color="#3c3f43"/><stop offset="1" stop-color="#121315"/></radialGradient>
<radialGradient id="iv" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#f4ead2"/><stop offset=".6" stop-color="#c9b78f"/><stop offset="1" stop-color="#6d5b3c"/></radialGradient>
<radialGradient id="face" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#f3e6c6"/><stop offset=".7" stop-color="#d7c093"/><stop offset="1" stop-color="#9c7f4f"/></radialGradient>
<radialGradient id="glare" cx="30%" cy="22%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="pool" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".28"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>
<pattern id="wood" patternUnits="userSpaceOnUse" width="300" height="300"><image href="scans/brown_planks_03_diff.jpg" width="300" height="300"/></pattern>
<pattern id="stone" patternUnits="userSpaceOnUse" width="360" height="360"><image href="scans/old_stone_wall_diff.jpg" width="360" height="360"/></pattern>
<pattern id="rust" patternUnits="userSpaceOnUse" width="260" height="260"><image href="scans/rusty_metal_02_diff.jpg" width="260" height="260"/></pattern>
<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="4" dy="8" stdDeviation="6" flood-opacity=".7"/></filter>
<filter id="gl" filterUnits="userSpaceOnUse" x="-100" y="-100" width="1200" height="820"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="grime"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3"/><feColorMatrix values="0 0 0 0 .25 0 0 0 0 .18 0 0 0 0 .08 0 0 0 .4 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
</defs>`;

const ctl=(i,v,label,inner,cls="")=>'<g class="ctl'+(cls?" "+cls:"")+'" data-i="'+i+'" data-v="'+v+'" role="button" tabindex="0" aria-label="'+label+'">'+inner+'</g>';
const plate=(x,y,w,h,text,size=20)=>'<g filter="url(#sh)"><rect x="'+(x-w/2)+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="url(#brl)" stroke="#2a1904" stroke-width="2"/><text x="'+x+'" y="'+(y+h/2+size*.36)+'" text-anchor="middle" font-size="'+size+'" class="engrave">'+text+'</text></g>';
const knob=(x,y,r,label)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#br)" filter="url(#sh)"/><circle cx="'+x+'" cy="'+y+'" r="'+(r*.72)+'" fill="none" stroke="#3b2507" stroke-opacity=".5" stroke-dasharray="3 5" stroke-width="3"/><text x="'+x+'" y="'+(y+6)+'" text-anchor="middle" font-size="17" class="engrave">'+label+'</text>';
const wood=(x,y,w,h,shade=.45)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="url(#wood)"/><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#120804" opacity="'+shade+'"/>';
const gearPath=(r,teeth)=>{
  let d="";
  for(let i=0;i<teeth;i++){
    const a=i*2*Math.PI/teeth,s=Math.PI/teeth;
    const pts=[[r-12,a-s*.55],[r+10,a-s*.3],[r+10,a+s*.3],[r-12,a+s*.55]];
    d+=pts.map(([rr,t],k)=>(i+k?"L":"M")+(rr*Math.sin(t)).toFixed(1)+" "+(-rr*Math.cos(t)).toFixed(1)).join("");
  }
  return d+"Z";
};

function clock(s){
  const c=s.clock;
  let ticks="";
  for(let i=0;i<60;i++)ticks+='<line x1="500" y1="'+(88)+'" x2="500" y2="'+(88+(i%5?7:15))+'" stroke="#24170a" stroke-width="'+(i%5?1.4:3.4)+'" transform="rotate('+i*6+' 500 245)"/>';
  // Upright numerals: placed round the ring, never turned with it.
  const nums=romans.map((r,i)=>'<text x="'+(500+118*Math.sin(i*Math.PI/6)).toFixed(1)+'" y="'+(245-118*Math.cos(i*Math.PI/6)+9).toFixed(1)+'" font-size="'+(r.length>3?22:27)+'" text-anchor="middle" fill="#24170a" font-weight="700" font-family="Times New Roman,Georgia,serif">'+r+'</text>').join("");
  return wood(320,0,360,620,.5)+'<rect x="320" y="0" width="360" height="620" fill="none" stroke="#6b4a26" stroke-width="8"/>'
    +'<circle cx="500" cy="245" r="185" fill="url(#br)" filter="url(#sh)"/><circle cx="500" cy="245" r="171" fill="none" stroke="#2a1904" stroke-width="3"/>'
    +'<circle cx="500" cy="245" r="160" fill="url(#face)"/><circle cx="500" cy="245" r="160" fill="#000" filter="url(#grime)"/>'
    +ticks+nums
    +'<g filter="url(#sh)"><path d="M500 259 L494 245 L500 160 L506 245Z M500 172 q-15 -7 0 -24 q15 17 0 24" fill="#1b120a" transform="rotate('+c.hourAngle+' 500 245)"/>'
    +'<path d="M500 268 L496 245 L500 100 L504 245Z M500 118 q-10 -6 0 -17 q10 11 0 17" fill="#1b120a" transform="rotate('+c.minuteAngle+' 500 245)"/>'
    +'<circle cx="500" cy="245" r="12" fill="url(#br)" stroke="#2a1904"/></g>'
    +'<circle cx="500" cy="245" r="160" fill="url(#glare)"/>'
    +'<g filter="url(#sh)"><rect x="440" y="444" width="120" height="40" fill="url(#brl)" stroke="#2a1904" stroke-width="2"/><text class="engrave readout" x="500" y="472" text-anchor="middle" font-size="24" aria-label="Selected time">'+s.roman(c.display)+'</text></g>'
    +'<rect x="474" y="494" width="52" height="120" fill="#0008"/><line x1="500" y1="494" x2="500" y2="578" stroke="url(#brl)" stroke-width="5"/><circle cx="500" cy="584" r="24" fill="url(#br)" filter="url(#sh)"/>'
    +ctl(0,c.display,"Hour forward",knob(395,548,50,"HOUR"))
    +ctl(1,c.display,"Minutes forward",knob(605,548,50,"MIN"));
}

function skulls(s){
  const skull=x=>'<g transform="translate('+x+' 175)" filter="url(#sh)"><path d="M-62 0 C-62 -72 62 -72 62 0 C62 28 46 40 40 50 L40 74 L-40 74 L-40 50 C-46 40 -62 28 -62 0Z" fill="url(#iv)"/>'
    +'<ellipse cx="-24" cy="6" rx="17" ry="20" fill="#140a05"/><ellipse cx="24" cy="6" rx="17" ry="20" fill="#140a05"/><path d="M0 28 L-8 44 L8 44Z" fill="#140a05"/>'
    +[-24,-12,0,12,24].map(t=>'<line x1="'+t+'" y1="58" x2="'+t+'" y2="74" stroke="#5a4a30" stroke-width="2"/>').join("")+'</g>';
  return '<rect x="120" y="262" width="760" height="40" fill="url(#wood)" filter="url(#sh)"/><rect x="120" y="262" width="760" height="40" fill="#1a0c05" opacity=".35"/>'
    +[270,500,730].map((x,i)=>skull(x)+plate(x,312,90,46,s.selected[i]!=null?icons[s.selected[i]]:"—",30)).join("")
    +icons.map((ic,i)=>ctl(i,ic,"Emblem "+(i+1),'<circle cx="'+(175+130*i)+'" cy="500" r="50" fill="url(#br)" filter="url(#sh)"/><circle cx="'+(175+130*i)+'" cy="500" r="40" fill="none" stroke="#3b2507" stroke-width="2" stroke-dasharray="2 4"/><text x="'+(175+130*i)+'" y="514" text-anchor="middle" font-size="40" class="engrave">'+ic+'</text>',s.selected.includes(i)?"chosen":"")).join("");
}

function scales(s){
  const a=s.slope*Math.PI/180,L=280,top=120;
  const lx=500-L*Math.cos(a),ly=top-L*Math.sin(a),rx=500+L*Math.cos(a),ry=top+L*Math.sin(a);
  const pan=(x,y,inner)=>'<line x1="'+x+'" y1="'+y+'" x2="'+(x-70)+'" y2="'+(y+150)+'" stroke="#8a6a3a" stroke-width="2"/><line x1="'+x+'" y1="'+y+'" x2="'+(x+70)+'" y2="'+(y+150)+'" stroke="#8a6a3a" stroke-width="2"/>'
    +inner+'<path d="M'+(x-86)+' '+(y+150)+' Q'+x+' '+(y+205)+' '+(x+86)+' '+(y+150)+'Z" fill="url(#br)" filter="url(#sh)"/>';
  const placed=s.selected.map((v,k)=>'<g transform="translate('+(rx-44+k*44)+' '+(ry+112)+')"><path d="M-16 38 L-12 6 Q0 -6 12 6 L16 38Z" fill="url(#br)"/><text y="30" text-anchor="middle" font-size="12" class="engrave">'+s.weights[v]+'</text></g>').join("");
  return '<rect x="486" y="110" width="28" height="380" fill="url(#brl)"/><path d="M420 540 L460 488 L540 488 L580 540Z" fill="url(#br)" filter="url(#sh)"/>'
    +'<line x1="'+lx+'" y1="'+ly+'" x2="'+rx+'" y2="'+ry+'" stroke="url(#brl)" stroke-width="14" stroke-linecap="square"/><circle cx="500" cy="'+top+'" r="18" fill="url(#br)"/>'
    +pan(lx,ly,'<path d="M'+(lx-48)+' '+(ly+148)+' L'+(lx-36)+' '+(ly+102)+' L'+(lx+6)+' '+(ly+90)+' L'+(lx+44)+' '+(ly+108)+' L'+(lx+50)+' '+(ly+148)+'Z" fill="url(#stone)" stroke="#222" filter="url(#sh)"/><text x="'+lx+'" y="'+(ly+132)+'" text-anchor="middle" font-size="22" class="chalk">'+s.goal+' oz</text>')
    +pan(rx,ry,placed)
    +plate(500,548,170,40,s.mass+" / "+s.goal+" oz",19)
    +s.weights.map((w,i)=>{const x=[95,205,315,685,795,905][i],k=s.selected.indexOf(i);
      return ctl(i,w,w+" ounce weight",'<g transform="translate('+x+' 528)" opacity="'+(k<0?1:.35)+'"><path d="M-30 60 L-24 8 Q0 -14 24 8 L30 60Z" fill="url(#br)" filter="url(#sh)"/><circle cy="-6" r="10" fill="none" stroke="url(#brl)" stroke-width="5"/><text y="44" text-anchor="middle" font-size="18" class="engrave">'+w+' oz</text></g>'+(k===0?'<text x="'+x+'" y="512" text-anchor="middle" font-size="20" class="chalk">×2</text>':''),k<0?"":"chosen")}).join("");
}

function bells(s){
  const xs=[200,400,600,800],k=[1.2,1.05,.92,.8];
  return wood(90,40,820,42,.3)+'<rect x="90" y="40" width="820" height="42" fill="none" stroke="#2a1904" stroke-width="3"/>'
    +names.map((n,i)=>{const x=xs[i],sc=k[i];
      return ctl(i,n,n+" bell",'<g class="'+(s.ringing===i?"swing":"")+'" style="transform-origin:'+x+'px 82px"><line x1="'+x+'" y1="82" x2="'+x+'" y2="150" stroke="#3b2a1a" stroke-width="5"/>'
        +'<g transform="translate('+x+' 230) scale('+sc+')" filter="url(#sh)"><path d="M-62 80 C-62 0 -46 -76 0 -76 C46 -76 62 0 62 80 L74 96 L-74 96Z" fill="url(#bz)"/><path d="M-60 66 H60" stroke="#e9b27a" stroke-opacity=".35" stroke-width="4"/><circle cy="104" r="13" fill="url(#ir)"/></g></g>'
        +plate(x,370,120,38,n.toUpperCase(),17))}).join("")
    +[0,1,2,3,4].map(j=>plate(260+120*j,500,104,44,s.selected[j]!=null?names[s.selected[j]]:"·",17)).join("")
    +'<text x="500" y="586" text-anchor="middle" font-size="18" class="chalk">Bells rung</text>';
}

function mirrors(s){
  const pts=[[52,500],[292,500],[292,300],[654,300],[654,96],[900,96]];
  const lit=s.lit;
  return '<radialGradient id="night"><stop offset=".55" stop-color="#050403" stop-opacity=".6"/><stop offset="1" stop-color="#050403" stop-opacity="0"/></radialGradient><ellipse cx="480" cy="320" rx="560" ry="360" fill="url(#night)"/>'
    +'<circle cx="52" cy="500" r="30" fill="#ffcc66" filter="url(#gl)"/><circle cx="52" cy="500" r="70" fill="url(#pool)"/>'
    +'<polyline fill="none" stroke="#ffd27a" stroke-width="7" filter="url(#gl)" points="'+pts.slice(0,lit+1).join(" ")+'"/>'
    +'<text x="900" y="112" text-anchor="middle" font-size="54" fill="'+(lit===5?"#ffe38a":"#6a5a3a")+'" '+(lit===5?'filter="url(#gl)"':'')+'>✦</text>'
    +pts.slice(1,5).map(([x,y],i)=>'<rect x="'+(x-5)+'" y="'+(y+18)+'" width="10" height="'+(560-y-18)+'" fill="url(#ir)"/><g transform="translate('+x+' '+y+') rotate('+(s.ok[i]?0:90)+')" filter="url(#sh)"><rect x="-44" y="-7" width="88" height="14" fill="#cfe9f2" stroke="#6b4a26" stroke-width="4" transform="rotate(-45)"/></g>').join("")
    +["I","II","III","IV"].map((n,i)=>{const x=200+200*i,ang=s.ok[i]?-35:35;
      return ctl(i,s.ok[i]?1:0,"Lever "+n,'<rect x="'+(x-34)+'" y="540" width="68" height="44" fill="url(#rust)" stroke="#2a1904" stroke-width="3" filter="url(#sh)"/><g transform="rotate('+ang+' '+x+' 552)"><rect x="'+(x-5)+'" y="472" width="10" height="80" fill="url(#brl)"/><circle cx="'+x+'" cy="470" r="15" fill="url(#ir)"/></g><text x="'+x+'" y="604" text-anchor="middle" font-size="18" class="chalk">'+n+'</text>')}).join("");
}

function statues(s){
  return [0,1,2,3].map(i=>{const x=170+220*i,w=s.wheels[i]%4;
    return '<rect x="'+(x-80)+'" y="400" width="160" height="200" fill="url(#stone)" filter="url(#sh)"/><rect x="'+(x-80)+'" y="400" width="160" height="200" fill="#000" opacity=".25"/>'
      +'<g transform="translate('+x+' 0)" filter="url(#sh)"><path d="M-70 196 Q-66 150 -30 140 L30 140 Q66 150 70 196Z" fill="url(#bz)" stroke="#2a160a" stroke-width="3"/>'
      +'<path d="M-30 110 Q-32 58 0 54 Q32 58 30 110 L22 136 L-22 136Z" fill="url(#bz)" stroke="#2a160a" stroke-width="3"/>'
      +'<path d="M-34 92 Q-36 40 0 36 Q36 40 34 92 L24 92 L24 120 L10 120 L10 92 L-10 92 L-10 120 L-24 120 L-24 92Z" fill="url(#ir)" stroke="#0a0a0a" stroke-width="2"/>'
      +'<path d="M-6 38 Q0 0 40 6 Q12 14 6 38Z" fill="#7a1a12" stroke="#2a0603" stroke-width="2"/><path d="M-22 98 H-10 M10 98 H22" stroke="#000" stroke-width="5"/></g>'
      +ctl(i,dirs[w],"Guard "+(i+1),'<circle cx="'+x+'" cy="290" r="96" fill="url(#bz)" filter="url(#sh)"/><circle cx="'+x+'" cy="290" r="80" fill="none" stroke="#e7b27a" stroke-opacity=".4" stroke-width="2"/>'
        +["N","E","S","W"].map((d,k)=>'<text x="'+(x+70*Math.sin(k*Math.PI/2))+'" y="'+(297-70*Math.cos(k*Math.PI/2))+'" text-anchor="middle" font-size="20" class="engrave light">'+d+'</text>').join("")
        +'<g transform="rotate('+w*90+' '+x+' 290)"><path d="M'+x+' 222 L'+(x+14)+' 256 L'+(x+5)+' 256 L'+(x+5)+' 340 L'+(x-5)+' 340 L'+(x-5)+' 256 L'+(x-14)+' 256Z" fill="url(#ir)" stroke="#0a0a0a"/></g><circle cx="'+x+'" cy="290" r="11" fill="url(#br)"/>')
      +'<text x="'+x+'" y="520" text-anchor="middle" font-size="30" class="chalk">'+["I","II","III","IV"][i]+'</text>'}).join("");
}

function gem(x,y,r,i){
  const c=gems[i];
  return '<g transform="translate('+x+' '+y+')" filter="url(#sh)"><path d="M0 '+(-r)+' L'+(r*.87)+' '+(-r/2)+' L'+(r*.87)+' '+(r/2)+' L0 '+r+' L'+(-r*.87)+' '+(r/2)+' L'+(-r*.87)+' '+(-r/2)+'Z" fill="'+c+'" stroke="#1a0c05" stroke-width="3"/>'
    +'<path d="M0 '+(-r*.55)+' L'+(r*.48)+' '+(-r*.28)+' L'+(r*.48)+' '+(r*.28)+' L0 '+(r*.55)+' L'+(-r*.48)+' '+(r*.28)+' L'+(-r*.48)+' '+(-r*.28)+'Z" fill="#fff" opacity=".18"/>'
    +'<text y="'+(r*.3)+'" text-anchor="middle" font-size="'+(r*.8)+'" fill="#fff8e6" style="paint-order:stroke" stroke="#0006" stroke-width="3">'+icons[i]+'</text></g>';
}
function stones(s){
  return '<rect x="170" y="70" width="660" height="250" fill="url(#stone)" filter="url(#sh)"/><rect x="170" y="70" width="660" height="250" fill="#000" opacity=".3"/>'
    +[0,1,2,3].map(k=>{const x=290+140*k;return '<circle cx="'+x+'" cy="195" r="58" fill="#0d0805"/><circle cx="'+x+'" cy="195" r="58" fill="none" stroke="#5a4a3a" stroke-width="5"/>'+(s.selected[k]!=null?gem(x,195,44,s.selected[k]):"")}).join("")
    +icons.map((ic,i)=>ctl(i,ic,"Stone "+ic,gem(165+134*i,480,52,i),s.selected.includes(i)?"chosen":"")).join("");
}

function gears(s){
  return [0,1,2,3].map(i=>{const x=200+200*i,w=s.wheels[i]%4;
    return '<path d="M'+x+' 120 l-12 -22 h24z" fill="#ffd27a" filter="url(#gl)"/>'
      +ctl(i,dirs[w],"Gear "+(i+1),'<g transform="translate('+x+' 300) rotate('+(w*90+(i%2?11.25:0))+')" filter="url(#sh)"><path d="'+gearPath(96,16)+'" fill="url('+(i%2?"#bz":"#br")+')" stroke="#2a1904" stroke-width="2"/><circle r="62" fill="none" stroke="#2a1904" stroke-opacity=".5" stroke-width="3"/>'
        +[0,1,2,3,4,5].map(k=>'<circle cx="'+(38*Math.sin(k*Math.PI/3))+'" cy="'+(-38*Math.cos(k*Math.PI/3))+'" r="12" fill="#140a05"/>').join("")
        +'<g transform="rotate('+(i%2?-11.25:0)+')"><path d="M0 -92 L12 -64 L-12 -64Z" fill="#b8231a" stroke="#200"/></g><circle r="16" fill="url(#ir)"/></g>')}).join("");
}

function painting(s){
  return '<rect x="300" y="10" width="400" height="440" fill="url(#br)" filter="url(#sh)"/><rect x="316" y="26" width="368" height="408" fill="none" stroke="#3b2507" stroke-width="4"/>'
    +'<image href="scans/Medea.jpg" x="332" y="42" width="336" height="376" preserveAspectRatio="xMidYMid slice"/>'
    +'<g class="portrait" data-numerals="'+s.numerals.join(" ")+'"><rect x="332" y="42" width="336" height="376" class="varnish"/>'
    +s.numerals.map((n,k)=>'<text x="'+(410+90*k)+'" y="380" text-anchor="middle" font-size="46" class="hidden-num">'+n+'</text>').join("")+'</g>'
    +'<g id="reveal" role="button" tabindex="0" aria-label="Hold lantern" class="lamp"><rect x="96" y="250" width="120" height="200" fill="transparent"/><path d="M126 290 h60 l-10 -26 h-40z" fill="url(#ir)"/><rect x="128" y="290" width="56" height="96" fill="#ffcf6a" opacity=".75" stroke="url(#ir)" stroke-width="7" class="flame"/><rect x="118" y="386" width="76" height="16" fill="url(#ir)"/><path d="M156 264 v-26 a16 16 0 0 1 0 -2" stroke="#555" stroke-width="5" fill="none"/><text x="156" y="440" text-anchor="middle" font-size="16" class="chalk">HOLD</text></g>'
    +[0,1,2].map(i=>{const x=380+120*i,v=s.wheels[i]%6;
      return ctl(i,v,"Wheel "+(i+1),'<rect x="'+(x-44)+'" y="478" width="88" height="122" fill="url(#brl)" filter="url(#sh)"/><rect x="'+(x-34)+'" y="490" width="68" height="98" fill="#1a1006"/><text x="'+x+'" y="508" text-anchor="middle" font-size="20" fill="#7a5a2a">'+(v+5)%6+'</text><text x="'+x+'" y="555" text-anchor="middle" font-size="44" fill="#f4dfae" font-family="Georgia">'+v+'</text><text x="'+x+'" y="584" text-anchor="middle" font-size="20" fill="#7a5a2a">'+(v+1)%6+'</text>')}).join("");
}

function key(s){
  const parts=["Bow","Shaft","Bit"];
  const draw=[
    (x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="46" fill="none" stroke="url(#br)" stroke-width="20" filter="url(#sh)"/>',
    (x,y)=>'<rect x="'+(x-90)+'" y="'+(y-11)+'" width="180" height="22" fill="url(#brl)" filter="url(#sh)"/>',
    (x,y)=>'<path d="M'+(x-50)+' '+(y-24)+' h100 v24 h-18 v28 h-18 v-28 h-16 v28 h-18 v-28 h-30z" fill="url(#br)" filter="url(#sh)"/>'
  ];
  const bench=wood(0,330,1000,290,.35)+'<rect x="0" y="330" width="1000" height="8" fill="#000" opacity=".5"/>';
  if(!s.joined){
    return bench+'<rect x="230" y="70" width="540" height="150" fill="#0c0705aa" stroke="#6b4a26" stroke-width="3"/>'
      +s.selected.map((p,k)=>draw[p](330+170*k,145)).join("")
      +'<text x="500" y="250" text-anchor="middle" font-size="18" class="chalk">Assembly tray</text>'
      +parts.map((n,i)=>{const x=210+290*i;return ctl(i,n,n,'<rect x="'+(x-120)+'" y="400" width="240" height="170" fill="transparent"/>'+draw[i](x,470)+'<text x="'+x+'" y="560" text-anchor="middle" font-size="22" class="chalk">'+n.toUpperCase()+'</text>',s.selected.includes(i)?"chosen":"")}).join("");
  }
  return bench+'<circle cx="190" cy="200" r="70" fill="none" stroke="url(#br)" stroke-width="28" filter="url(#sh)"/><rect x="255" y="186" width="560" height="28" fill="url(#brl)" filter="url(#sh)"/>'
    +[0,1,2].map(i=>{const x=600+110*i,w=s.wheels[i]%4;
      return ctl(i,dirs[w],"Tooth "+(i+1),'<rect x="'+(x-14)+'" y="214" width="28" height="60" fill="url(#br)"/><circle cx="'+x+'" cy="330" r="50" fill="url(#br)" filter="url(#sh)"/>'
        +'<g transform="rotate('+w*90+' '+x+' 330)"><path d="M'+x+' 286 L'+(x+12)+' 316 L'+(x-12)+' 316Z" fill="#1b120a"/><rect x="'+(x-4)+'" y="312" width="8" height="30" fill="#1b120a"/></g><circle cx="'+x+'" cy="330" r="8" fill="url(#ir)"/>')}).join("")
    +'<text x="700" y="430" text-anchor="middle" font-size="18" class="chalk">↑ is north</text>';
}

const draw={clock,skulls,scales,bells,mirrors,statues,stones,gears,painting,key};
export function device(kind,state){
  return '<svg class="rig" viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid meet" font-family="Georgia,serif">'+defs+'<ellipse cx="500" cy="300" rx="520" ry="360" fill="url(#pool)"/>'+draw[kind](state)+'</svg>';
}
