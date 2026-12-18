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
    ["Chapters",select],["Controls",help],["Classic maze",()=>location.href="/home/games/maze/"]
  ]);
  $("veil").className="title";
  $("panel").insertAdjacentHTML("afterbegin",emblem);
  const h=$("panel").querySelector("h2");
  h.outerHTML="<h1>The Last Light</h1>";
}
function chooseHero(run){
  show("Choose your survivor",'<p>The other sister will lead you through the passages.</p><div class="survivors"><button data-hero="Erika"><img src="/home/games/maze/adventure/scans/Erika.jpg" alt="">Erika Archer <small>Recurve bow &amp; boxing</small></button><button data-hero="Medea"><img src="/home/games/maze/adventure/scans/Medea.jpg" alt="">Medea <small>Heavy blows &amp; stronger healing</small></button></div>',[["Back",home]],"The sisters");
  for(const b of $("panel").querySelectorAll("[data-hero]")){
    b.classList.toggle("chosen",run.hero===b.dataset.hero);
    b.onclick=()=>intro({...run,hero:b.dataset.hero,bow:b.dataset.hero==="Erika",weapon:b.dataset.hero==="Erika"?"Recurve":"Fists"});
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
  show("Field guide",'<p>Follow your sister to the seals. Search brass chests for journal clues. Heal before a fight and dodge flashing floor plates.</p><p class="small">WASD / stick · move　 Drag / Q R · turn<br>Shift / full stick · sprint　 E · use　 I · journal<br>Click / J · strike　 Hold and release · heavy<br>Right click / K · guard　 Space · roll<br>H · heal　 Hold B to aim, release to shoot　 L · lantern　 P · stats</p><p>Guard just before impact to parry. Chain three punches with J. Walk over spent arrows to recover them. Jump with F. Roll under falling spikes with Space. One spike hit kills.</p><p class="small">Reach the blue checkpoint before the walls crush you and the maze shifts. At quicksand, use the net at the bank and move forward to crawl across.</p><p class="small">Environment scans by Poly Haven</p>',[["Back",home]]);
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
      app=createAdventure({show,home,checkpoint,shiftMaze,recordMisses,complete,retry:()=>launch(book.run)});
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
function checkpoint(run){
  book.run=structuredClone(run);
  return saveBook(book);
}
function complete(run){
  const c=chapters[run.level];
  if(run.level<4){
    const next=fresh(run.level+1);
    next.hero=run.hero;next.bow=run.bow;
    next.heals=Math.max(2,run.heals);next.lantern=run.lantern;
    if(run.weapon!=="Dagger")next.weapon=run.weapon;
    book.unlocked=Math.max(book.unlocked,next.level);
    checkpoint(next);
    show(c.fragment+" recovered","<p>"+tale(c.revelation,run)+"</p>",[["Continue",()=>intro(next),true],["Chapters",select]],"Chapter complete");
  }else{
    show("The choice","<p>"+tale(c.revelation,run)+"</p>",endings.map(([title,text],i)=>[title,()=>{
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
