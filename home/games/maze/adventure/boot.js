import {immersive,onFirstPlay} from "../js/display.js";
import {chapters,readBook,fresh,saveBook,endings} from "./story.js";
import {music,soundOn,toggle,silence} from "./sound.js";

const $=id=>document.getElementById(id);
const book=readBook();
// Fit short landscape screens even after a font loads or a puzzle changes.
const panel=$("panel"),veil=$("veil");
function fitPanel(){
  if(!panel.offsetHeight)return;
  const available=veil.clientHeight-2*parseFloat(getComputedStyle(veil).paddingTop);
  panel.style.transform="scale("+Math.min(1,available/panel.offsetHeight)+")";
}
const fit=new ResizeObserver(fitPanel);
fit.observe(panel);fit.observe(veil);
onFirstPlay($("stage"));
$("expand").onclick=()=>{immersive($("stage"));$("expand").hidden=true};
const portrait=matchMedia("(orientation: portrait) and (pointer: coarse), (orientation: portrait) and (max-width: 760px)");
function orient(){
  $("stage").classList.toggle("portrait-mode",portrait.matches);
  if(portrait.matches)app?.pause(true);
  $("expand").hidden=!!(document.fullscreenElement||document.webkitFullscreenElement);
}
portrait.addEventListener("change",orient);
document.addEventListener("fullscreenchange",orient);
let app,busy=false,inMenu=true;
function show(title,body,buttons,tag="Dread Maze"){
  $("veil").hidden=false;
  $("veil").className="";
  $("panel").innerHTML='<div class="eyebrow">'+tag+'</div><h2>'+title+'</h2>'+body+'<div class="row"></div>';
  const row=$("panel").lastChild;
  for(const [label,fn,primary] of buttons){
    const b=document.createElement("button");
    b.textContent=label;b.onclick=fn;
    if(primary)b.className="primary";
    row.append(b);
  }
  $("veil").scrollTop=0;
}
const emblem='<svg class="emblem" viewBox="0 0 120 120" fill="none" stroke="currentColor"><circle cx="60" cy="60" r="45"/><circle cx="60" cy="60" r="51" stroke-width="4" stroke-dasharray="1 5"/><path d="M60 0 88 60 60 120 32 60Z M0 60 60 32 120 60 60 88Z M20 20 100 100 M20 100 100 20"/><path d="M60 19 68 53 98 60 68 67 60 101 52 67 22 60 52 53Z" fill="#ffda8a"/></svg>';
function home(){
  inMenu=true;
  app?.close();
  $("hud").hidden=true;
  const resume=book.run;
  show("The Last Light",'<p>Four shards. Seven prisoners. One name you cannot remember.</p>',[
    [resume.anchor||resume.gate||book.unlocked?"Continue · "+chapters[resume.level].title:"Begin the escape",()=>chooseHero(resume),true],
    ["Chapters",select],["Controls",help]
  ]);
  $("veil").className="title";
  $("panel").insertAdjacentHTML("afterbegin",emblem);
  const h=$("panel").querySelector("h2");
  h.outerHTML="<h1>The Last Light</h1>";
  $("panel").insertAdjacentHTML("beforeend",'<a class="apk-preview" href="/downloads/last-light.apk">Download Android APK <small>Chapter 1 preview · 96 MB</small></a>');
}
function chooseHero(run){
  // Medea is the guide (an NPC), so she is never on this list.
  const cast=[
    ["Erika","Erika Archer","Recurve bow","Recurve"],
    ["Maria","Maria","Sword combos","Sword"],
    ["Ninja","Ninja","Stars & swift rolls","Steel stars"]
  ];
  // The grade band sets how much help the gates and locks give.
  run.grade=run.grade||book.grade||"senior";
  const bands=[["junior","Grades 3–5","The note gives the answer"],["middle","Grades 6–8","The note explains the rule"],["senior","Grades 9–12","Cryptic notes and harder locks"]];
  const grades='<fieldset class="grades"><legend>Who is playing?</legend>'+bands.map(([id,label,hint])=>'<button type="button" data-grade="'+id+'" aria-pressed="'+(run.grade===id)+'">'+label+'<small>'+hint+'</small></button>').join("")+'</fieldset>';
  const portraits=cast.map(([id,title,role])=>'<button data-hero="'+id+'"><img src="/home/games/maze/adventure/scans/'+id+'.jpg" alt="">'+title+'<small>'+role+'</small></button>').join("");
  show("Choose your survivor",grades+'<div class="survivors">'+portraits+'</div>',[["Back",home]],"The escape");
  for(const g of $("panel").querySelectorAll("[data-grade]"))g.onclick=()=>{
    run.grade=book.grade=g.dataset.grade;saveBook(book);
    for(const o of $("panel").querySelectorAll("[data-grade]"))o.setAttribute("aria-pressed",String(o===g));
  };
  for(const b of $("panel").querySelectorAll("[data-hero]")){
    const hero=b.dataset.hero;
    b.classList.toggle("chosen",run.hero===hero);
    b.onclick=()=>intro({...run,grade:run.grade,hero,bow:hero==="Erika"||hero==="Ninja",weapon:cast.find(c=>c[0]===hero)[3]});
  }
}
function tale(text,run){return run.hero==="Medea"?text.replaceAll("Medea","Erika"):text}
function select(){
  show("Chapters",'<div class="stack" id="list"></div>',[["Back",home]]);
  chapters.forEach((chapter,index)=>{
    const b=document.createElement("button");
    b.disabled=index>book.unlocked;
    b.textContent=(index+1)+" · "+chapter.title+(b.disabled?" · Locked":"");
    b.onclick=()=>chooseHero(fresh(index));
    $("list").append(b);
  });
}
function help(){
  show("Field guide",'<p>Follow your sister to the seals. Free captives at iron cages. Use the lens at each gate to inspect engravings. Solve the coffer locks for hints.</p><p class="small">WASD / stick · move　 Drag / Q R · turn<br>Shift / full stick · sprint　 E · use　 I · journal<br>Click / J · strike　 Hold and release · heavy<br>Right click / K · guard　 Space · roll<br>H · heal　 Hold B to aim, release to shoot　 L · lantern　 P · stats</p><p>Guard just before impact to parry. Chain attacks with J. B draws Erika’s bow or a ninja star. Recover projectiles by walking over them. Jump with F.</p><p class="small">Reach the blue checkpoint before the walls crush you and the maze shifts.</p><p class="small">Environment scans by Poly Haven</p>',[["Back",home]]);
}
function intro(run){
  music(run.level);
  const c=chapters[run.level];
  show(c.title,'<p>'+tale(c.line,run)+'</p><p class="small">'+(run.anchor||run.gate?'Checkpoint · '+run.gate+' seals open':'Break all ten seals. The clock keeps running at each gate. Three wrong answers trigger a death trap.')+'</p>',
    [["Enter",()=>launch(run),true],["Back",home]],"Chapter "+(run.level+1)+" / 5");
}
function library(src){
  return new Promise((resolve,reject)=>{
    const s=document.createElement("script");s.src=src;s.onload=resolve;
    s.onerror=()=>{s.remove();reject(Error("Could not download the game engine."))};
    document.head.append(s);
  });
}
async function launch(run){
  if(busy)return;
  busy=true;inMenu=false;
  music(run.level);
  show(chapters[run.level].title,"<p>Opening the passage…</p>",[]);
  try{
    if(!window.BABYLON)await library("https://cdn.jsdelivr.net/npm/babylonjs@7/babylon.js");
    if(!window.BABYLON.GLTFFileLoader)await library("https://cdn.jsdelivr.net/npm/babylonjs-loaders@7/babylonjs.loaders.min.js");
    if(!app){
      const {createAdventure}=await import("./play.js");
      app=createAdventure({show,home,checkpoint,casualties,shiftMaze,recordMisses,complete,retry:()=>launch(book.run)});
    }
    await app.start(structuredClone(run));
  }catch(err){
    console.error(err);
    show("The passage is closed","<p>Check your connection and WebGL support, then try again.</p>",[["Retry",()=>launch(run)],["Back",home]]);
  }finally{busy=false}
}
function recordMisses(misses){
  book.run.misses=misses;
  saveBook(book);
}
function shiftMaze(shift){
  book.run.shift=shift;
  saveBook(book);
}
function casualties(ids){
  if(!ids.length)return;
  book.run.freed=(book.run.freed||[]).filter(id=>!ids.includes(id));
  book.run.lost=[...new Set([...(book.run.lost||[]),...ids])];
  saveBook(book);
}
function checkpoint(run){
  book.run=structuredClone(run);
  return saveBook(book);
}
function complete(run){
  const c=chapters[run.level];
  if(run.level<4){
    const next={...fresh(run.level+1),grade:run.grade};
    next.freed=run.freed.slice();
    next.hero=run.hero;next.bow=run.bow;
    next.heals=Math.max(2,run.heals);next.lantern=run.lantern;
    if(run.weapon!=="Dagger")next.weapon=run.weapon;
    book.unlocked=Math.max(book.unlocked,next.level);
    checkpoint(next);
    show(c.fragment+" recovered","<p>"+tale(c.revelation,run)+"</p><p class=small>"+run.freed.length+" of seven prisoners reached safety.</p>",[["Continue",()=>intro(next),true],["Chapters",select]],"Chapter complete");
  }else{
    show("The choice","<p>"+tale(c.revelation,run)+"</p><p class=small>"+run.freed.length+" of seven prisoners reached safety.</p>",endings.map(([title,text],i)=>[title,()=>{
      if(!book.endings.includes(i))book.endings.push(i);
      book.run=fresh(4);saveBook(book);
      show(title,"<p>"+tale(text,run)+"</p>",[["Chapters",select],["Return",home]],"Endings found · "+book.endings.length+" of 2");
    }]));
  }
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){app?.pause(true);silence()}
  else if(!inMenu)music(book.run.level);
});
orient();
home();
