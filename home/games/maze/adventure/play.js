import {encounter} from "./echoes.js";
import {prisoners} from "./prisoners.js";
import {scorpion,medusa,gazeGate} from "./beasts.js";
import {attempts} from "../js/seals.js";
import {judgment} from "./judgment.js";
import {countdown} from "./deadline.js";
import {bank,grip} from "./crossings.js";
import {immersive} from "../js/display.js";
import {createEngine} from "../js/engine.js";
import {loadCharacter,loadHunters,loadGuide,loadSpecialist} from "../js/character.js";
import {createPlayer} from "../js/player.js";
import {createEnemies} from "../js/enemy.js";
import {createGuide} from "../js/guide.js";
import {moveGate} from "../js/maze.js";
import {initMinimap} from "../js/minimap.js";
import {chapters} from "./story.js";
import {controls} from "./inputs.js";
import {budget} from "./performance.js";
import {combat} from "./combat.js";
import {build,point,range} from "./world.js";
import {note,mix,fx,music,toggle,soundOn} from "./sound.js";
import {puzzle,clue,code} from "./puzzles.js";
import {question,quizHTML,bindQuiz} from "./reasoning.js";

const $=id=>document.getElementById(id);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const setText=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
const bar=(id,value)=>$(id).style.width=Math.max(0,Math.min(100,value))+"%";

export function createAdventure(ui){
  const canvas=$("world"),engine=createEngine(canvas,true);
  const perf=budget(engine,canvas),map=initMinimap($("map"));
  let mode="closed",world,run,player,guide,foes,fight,episode;
  let now=0,elapsed=0,last=0,alertUntil=0,shieldUntil=0,nextMap=0,action,doorState;
  let opening=null,death,trapScene,stopPuzzle,puzzleAt;
  let pending=false,spawned=-1,bossDown=false,clock=0;
  const input=controls({active:()=>mode==="live",act,pause});
  $("pause").onclick=()=>pause();
  $("pack").onclick=()=>act("pack");
  $("use").onclick=()=>act("use");
  function notify(text,ms=2200){
    setText("notice",text);alertUntil=now+ms;
  }
  function suspend(next){
    fight?.cancelDraw();input.reset();mode=next;player.stop();
    guide?.update(player.body.position,false,0);
    $("veil").hidden=false;
    mix(1,Infinity,0,false);
  }
  function resume(){
    document.querySelector('[data-action="bow"]').hidden=!run.bow;
    document.querySelector('[data-action="light"]').hidden=!run.lantern;
    canvas.focus({preventScroll:true});
    input.reset();$("veil").hidden=true;
    mode="live";last=performance.now();perf.reset();
    music(run.level);
  }
  function pause(force=false){
    if(mode==="pause"&&!force){resume();return}
    if(mode!=="live"&&mode!=="pause")return;
    suspend("pause");
    ui.show("Rest a moment",'<p class="small">Move · WASD　 Turn · drag / Q R　 Interact · E<br>Attack · click / J　 Guard · right click / K<br>Dodge · Space　 Sprint · Shift　 Heal · H<br>Bow · B　 Lantern · L　 Journal · I</p><label>Graphics <select id="quality"><option value="auto">Automatic</option><option value="0">Performance</option><option value="1">Balanced</option><option value="2">High</option></select></label>',
      [["Resume",resume,true],["Fullscreen",()=>immersive($("stage"))],[soundOn()?"Mute":"Sound on",()=>{toggle();pause(true)}],["Stats",()=>perf.toggle()],["Restart checkpoint",ui.retry],["Title",ui.home]],episode.title);
    $("quality").value=perf.mode;$("quality").onchange=e=>perf.set(e.target.value);
  }
  function act(kind,heavy){
    if(mode!=="live")return;
    if(kind==="pack"){
      suspend("journal");
      const notes=run.notes.map(i=>"Gate "+(i+1)+" - "+clue(episode.puzzles[i],code(run.seed,i),run.grade).replace(/<[^>]+>/g," ")).join("\n");
      ui.show("Field journal","<p>"+episode.note+"</p><p>"+(notes||"Search the brass chests to record clues.")+"</p><p class='small'>"+run.weapon+" · Guard · "+run.heals+" medicine"+(run.bow?" · "+run.arrows+(run.hero==="Ninja"?" stars":" arrows"):"")+(run.lantern?" · Lantern":"")+"<br>Shards carried · "+run.level+" / 4<br>Prisoners freed · "+run.freed.length+" / 7</p>",[["Return",resume,true]],episode.title);
    }else if(kind==="use")action?.();
    else if(kind==="stats")perf.toggle();
    else fight.act(kind,heavy);
  }
  function close(){
    stopPuzzle?.();stopPuzzle=trapScene=null;
    $("sentence").hidden=true;$("gaze").hidden=true;
    mode="closed";opening=null;input.reset();
    world?.scene.dispose();world=null;player=guide=foes=fight=action=null;
    $("hud").hidden=true;$("stats").hidden=true;$("stage").style.setProperty("--pain",0);
    mix(1,Infinity,0,false);
  }
  async function start(data){
    close();mode="loading";run=data;episode=chapters[run.level];
    const sister=run.hero==="Medea"?"Erika":"Medea";
    episode={...episode,note:episode.note.replaceAll("Medea",sister)};
    now=elapsed=clock=alertUntil=shieldUntil=nextMap=0;
    death=null;spawned=-1;pending=bossDown=false;
    world=await build(engine,run);
    const {scene,grid,info,gates,path,first}=world;
    map.setMaze(grid,4);
    for(const g of gates.slice(0,run.gate)){
      g.open();scene.stopAnimation(g.mesh);g.mesh.position.y=8;
    }
    const startIndex=Math.max(first[run.gate],Math.min(run.anchor||0,(gates[run.gate]?.pathIndex??path.length-1)-1));
    const milestones=new Map();
    for(const hazard of world.hazardsLive.list){
      const index=hazard.index+2;
      milestones.set(path[index].join(),index);
    }
    world.milestones=milestones;
    world.timer=countdown(world,run,ui);
    if(run.defeated===run.gate){spawned=run.gate;bossDown=run.level===4&&run.gate===world.gates.length}
    doorState=startIndex?"sealed":"shut";
    const specialist=run.hero==="Maria"||run.hero==="Ninja";
    const playerLoader=specialist?scene=>loadSpecialist(scene,run.hero):run.hero==="Medea"?loadCharacter:loadGuide;
    for(const [action,name,icon] of [
      ["bow",run.hero==="Ninja"?"Throw star":"Bow",run.hero==="Ninja"?"star":"bow"],
      ["hit",run.hero==="Maria"?"Sword strike":"Punch",run.hero==="Maria"?"blade":"hit"]
    ]){
      const button=document.querySelector('[data-action="'+action+'"]');
      button.title=name;button.setAttribute("aria-label",name);
      button.querySelector("use").setAttribute("href","#icon-"+icon);
    }
    const guideLoader=run.hero==="Medea"?loadGuide:loadCharacter;
    const [hero,motion]=await Promise.all([playerLoader(scene,true),
      run.hero==="Maria"?null:fetch(new URL("./rigs/boxing.json",import.meta.url)).then(response=>{
        if(!response.ok)throw Error("Boxing animation unavailable");
        return response.json();
      })]);
    world.hero=hero;
    world.factories=new Map();
    player=createPlayer(scene,canvas,startIndex?point(path[startIndex]):info.startPos,hero,grid,info.entrance,
      ()=>doorState==="lifting"?"shut":doorState);
    if(startIndex){info.door.position.y=1.9;player.face(heading(point(path[startIndex]),point(path[startIndex+1])))}
    world.rescue=prisoners(world,run,player);
    if(run.gate===gazeGate)world.gorgon=medusa(world);
    foes=createEnemies(scene,grid,{returnLimit:14,speed:.043+run.level*.002});
    fight=combat(scene,player,run,foes,notify,motion,hero.groups);
    function bringGuide(){
      guideLoader(scene,true).then(rig=>{
        if(scene.isDisposed)return;
        guide=createGuide(scene,rig,path,gates,startIndex);
      }).catch(err=>{if(!scene.isDisposed)console.warn("Medea unavailable",err)});
    }
    world.bringGuide=bringGuide;
    if(run.level!==2||run.gate)bringGuide();
    await scene.whenReadyAsync();
    if(scene.isDisposed)return;
    $("hud").hidden=false;
    setText("chapter",(run.level+1)+" / 5 · "+episode.title);
    $("drawPower").hidden=true;$("danger").hidden=true;$("use").hidden=true;
    $("notice").textContent="";
    const saved=ui.checkpoint(run);
    resume();
    if(run.pendingStory&&storyBeat())return;
    notify(!saved?"Local saves unavailable":startIndex?"Checkpoint restored":run.level===2?"Find the seal to free "+sister:"Move to the gate · drag to turn",3500);
  }

  // Load a single pursuer at a time, even when racing between seals.
  async function spawn(){
    const level=run.level,section=run.gate,current=world;
    const boss=level===4&&section===current.gates.length;
    if(section===gazeGate||current.gorgon?.remaining!=null)return;
    if(pending||spawned===section||(!boss&&section===current.gates.length)||foes.enemies.some(e=>!e.returning&&!e.dead))return;
    pending=true;
    const id=boss?"pumpkin":section===1||section===6?"scorpion":episode.hunters[section%episode.hunters.length];
    try{
      let make=current.factories.get(id);
      if(!make){
        make=id==="scorpion"?()=>scorpion(current.scene):await loadHunters(current.scene,id,true);
        current.factories.set(id,make);
      }
      if(world!==current||run.gate!==section||mode==="ending")return;
      const model=make();
      if(boss)model.root.scaling.scaleInPlace(1.18);
      const i=run.anchor>world.first[section]?Math.max(world.first[section],run.anchor-3):
        section?Math.min(world.first[section]+3,world.gates[section]?.pathIndex??world.path.length-2):0;
      const cell=world.path[i];
      foes.spawn(model,{cell,awake:false,waiting:section>0&&!(run.anchor>world.first[section]),wakeAt:now+4200,
        facing:i?heading(point(cell),point(world.path[i-1])):0});
      const e=foes.enemies.at(-1);
      const max=boss?250:id==="scorpion"?184+level*17:72+level*13;
      Object.assign(e,{section,life:max,max,boss,stun:0,recover:1,wind:0,
        power:boss?37:18+level*3,reach:1.3+(model.kind.reach||.82)*.44,
        warning:id==="scorpion"?.39:boss?.65:id==="vampire"?.48:id==="warrok"?1.05:.8});
      spawned=section;

      if(!section)notify("Footsteps behind you · the hunt begins");
    }catch(err){
      if(current!==world)return;
      console.warn(err);spawned=section;
      if(boss){suspend("error");ui.show("The keeper could not load","<p>Your checkpoint is safe.</p>",[["Retry",ui.retry],["Title",ui.home]])}
      else notify("Hunter unavailable in this passage");
    }finally{if(world===current)pending=false}
  }
  // Clue coffers are locked by a quantitative-reasoning question. A wrong
  // answer jams the lock for 5 s of the checkpoint clock and asks another.
  function unlockCoffer(item,seed=(run.seed^(item.id+1)*2654435761)>>>0,note=""){
    suspend("lock");
    const q=question(seed,run.grade);
    ui.show("A locked coffer",'<p class="small">Answer to spring the lock.</p>'+quizHTML(q)+'<small id="feedback" role="status">'+note+'</small>',[["Leave it",resume]],"Reasoning lock");
    bindQuiz($("panel"),q,()=>{item.unlocked=true;fx("latch");resume();loot(item)},()=>{
      fx("warn");
      if(world.timer.spend(5)==="expired"){condemn(true);return}
      unlockCoffer(item,seed+7,"The lock jams. −5 s. Try this one.");
    });
  }
  function loot(item){
    if(mode!=="live"||run.loot.includes(item.id)||fight.s.roll||fight.s.swing)return;
    if(item.id<world.gates.length&&!item.unlocked)return unlockCoffer(item);
    fight.cancelDraw();mode="opening";clock=0;action=null;input.reset();player.stop();
    $("hud").hidden=true;
    const B=window.BABYLON,{scene}=world;
    const pos=player.body.position;
    const angle=range(pos,item.pos)>.2?heading(pos,item.pos):player.cam.rotation.y;
    item.root.rotation.y=angle;
    item.coins.setEnabled(true);
    const camera=new B.FreeCamera("cofferDetail",item.pos.clone(),scene);
    camera.minZ=.025;camera.fov=.93;
    const glow=new B.PointLight("treasure",item.pos.add(new B.Vector3(0,.53,0)),scene);
    glow.diffuse=new B.Color3(1,.58,.18);glow.intensity=0;glow.range=2;glow.renderPriority=10;
    scene.activeCamera=camera;
    // Keep nearby actors out of the close-up, including the held equipment.
    const actors=[player.model,guide?.holder,...world.rescue.party.map(a=>a.holder),...foes.enemies.map(e=>e.mesh)].filter(Boolean);
    const hidden=actors.filter(a=>a.isEnabled());
    for(const actor of hidden)actor.setEnabled(false);
    fight.s.opening=true;
    opening={item,camera,glow,angle,hidden};
    fx("latch");
  }
  function animateChest(dt){
    const {item,camera,glow,angle,hidden}=opening;
    const before=clock;clock+=dt;
    if(before<.19&&clock>=.19)fx("hinge");
    if(before<.94&&clock>=.94)fx("loot");
    const t=Math.max(0,Math.min(1,(clock-.19)/.77));
    const k=t*t*(3-2*t);
    item.hinge.rotation.x=k*1.91+.065*Math.sin(Math.PI*4*t)*t;
    item.coins.position.y=k*.155;
    glow.intensity=k*(2.1+.14*Math.sin(15*clock));
    const d=1.48-.34*k;
    camera.position.set(item.pos.x-d*Math.sin(angle),1.15+.57*k,item.pos.z-d*Math.cos(angle));
    camera.setTarget(item.pos.add(new window.BABYLON.Vector3(0,.41+.12*k,0)));
    if(clock<1.57)return;
    world.scene.activeCamera=player.cam;
    camera.dispose();glow.dispose();
    for(const actor of hidden)actor.setEnabled(true);
    fight.s.opening=false;opening=null;
    $("hud").hidden=false;
    mode="live";shieldUntil=Math.max(shieldUntil,now+700);
    item.open();run.loot.push(item.id);
    if(item.id<world.gates.length)run.notes.push(item.id);
    if(item.reward==="Medicine")run.heals++;
    else if(item.reward==="Holy lantern")run.lantern=true;
    else if(item.reward==="Arrows")run.arrows+=3;
    else if(item.reward==="Archery supplies")run.arrows+=6;
    const reward=run.hero==="Ninja"&&["Arrows","Archery supplies"].includes(item.reward)?"Steel stars":item.reward;
    if(item.id<world.gates.length){
      suspend("journal");
      ui.show(reward,"<p>"+clue(episode.puzzles[item.id],code(run.seed,item.id),run.grade)+"</p><p class='small'>Inscription copied into your journal.</p>",[["Take and continue",resume,true]],"Coffer opened");
    }else notify("Found "+reward);
  }
  function guideName(){return run.hero==="Medea"?"Erika":"Medea"}
  function gaze(dt){
    if(!world.gorgon)return false;
    const result=world.gorgon.tick(player.body.position,dt);
    const left=world.gorgon.remaining;
    $("gaze").hidden=left==null;
    if(left!=null)setText("gaze","Medusa · "+left+"s");
    const warning=$("medusaTime");
    if(warning)warning.textContent="Medusa "+left+"s";
    if(result==="seen"){condemn(false,true);return true}
    if(result==="escaped"){
      ui.checkpoint(run);notify("You escaped Medusa");
    }
    return false;
  }
  function condemn(timeout,seen=false){
    stopPuzzle?.();stopPuzzle=null;
    $("veil").hidden=true;$("hud").hidden=true;
    mode=timeout?"crushing":"judgment";clock=0;
    fight.cancelDraw();
    Object.assign(fight.s,{climb:null,roll:0,swing:null,block:false});
    input.reset();player.stop();mix(1,Infinity,0,false);
    if(timeout){
      death="crushed";world.timer.crush(player);
    }else{
      if(!seen){run.misses=0;ui.recordMisses(0)}
      const g=world.gates[seen?gazeGate:run.gate];
      player.face(heading(player.body.position,g.pos));
      trapScene=judgment(world,player,run,seen);
      if(trapScene.frozen)fight.s.opening=true;
      death=seen?"seen":"judgment";
      $("sentence").hidden=false;
      setText("sentence",trapScene.name);
    }
  }
  // Keep wall time at the lock, even on slow devices. Check again before
  // accepting a click so an answer cannot beat a delayed render frame.
  function puzzleExpired(){
    if(mode!=="puzzle")return true;
    const time=performance.now();
    const dt=(time-puzzleAt)/1000;
    if(gaze(dt))return true;
    const expired=world.timer.spend(dt);
    puzzleAt=time;
    if(expired){condemn(true);return true}
    setText("gateTime",world.timer.display());
    return false;
  }
  // Trigger only after the seal is open. Reading time never comes out
  // of the next passage, and reloading a pending choice cannot skip it.
  function storyBeat(){
    const beat=encounter(run);
    if(!beat)return false;
    suspend("conversation");
    const done=()=>{
      run.pendingStory=false;ui.checkpoint(run);
      resume();shieldUntil=now+1700;
    };
    const tag=episode.title+" · Seal "+run.gate;
    if(beat.lines){
      // Faces, not names: the hero's portrait on the left, the sister's on the right.
      const face={you:run.hero,her:guideName()};
      // One turn at a time, like a carousel: back and next arrows.
      const arrow=d=>'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
      let at=0;
      const turn=()=>{
        if(mode!=="conversation")return;
        const [who,words]=beat.lines[at],last=at===beat.lines.length-1;
        const line='<div class="talk one"><div class="line '+who+'"><img src="/home/games/maze/adventure/scans/face-'+face[who]+'.jpg" alt="'+(who==="you"?"You":face[who])+'"><p>'+words+'</p></div></div>';
        const nav='<div class="talk-nav"><button type="button" data-go="-1" aria-label="Previous line" title="Previous line"'+(at?'':' disabled')+'>'+arrow("M15 5 8 12l7 7")+'</button><span>'+(at+1)+' / '+beat.lines.length+'</span><button type="button" class="primary" data-go="1" aria-label="'+(last?"Continue":"Next line")+'" title="'+(last?"Continue":"Next line")+'">'+arrow(last?"M5 12.5 10 17l9-10":"M9 5l7 7-7 7")+'</button></div>';
        ui.show(beat.title,line+nav,[],tag);
        for(const b of document.querySelectorAll("#panel [data-go]"))b.onclick=()=>{
          if(b.dataset.go==="1"&&last)return done();
          at=Math.max(0,at+ +b.dataset.go);turn();
        };
      };
      turn();
      return true;
    }
    function choose(index){
      if(mode!=="conversation")return;
      mode="verdict";
      if(index===beat.correct){
        run.heals++;fx("loot");
        ui.show("Safe passage","<p>"+beat.result+"</p><p class='small'>+1 medicine</p>",[["Continue",done,true]],tag);
        return;
      }
      run.health=Math.max(0,run.health-55);fx("hit");
      const fatal=!run.health;
      ui.show("The keeper strikes","<p>"+beat.reason+"</p><p class='small'>−55 health</p>",
        [[fatal?"Face the keeper":"Continue",()=>{
          if(!fatal){done();return}
          resume();death="memory";world.scene.spill(player.body.position,1);
          player.stop();world.hero.play("death",run.hero==="Maria"?1.6:1.1);mode="fallen";clock=0;
        },true]],tag);
    }
    ui.show(beat.title,"<p>"+beat.question+"</p><p class='small'>"+run.health+" health · A mistake costs 55</p>",
      beat.choices.map((label,i)=>[label,()=>choose(i)]),tag);
  }
  function gate(g){
    if(mode!=="live"||g!==world.gates[run.gate]||g.solved)return;
    const index=run.gate;
    suspend("puzzle");fx("clang");
    puzzleAt=performance.now();
    const trial={
      medusa:index===gazeGate,grade:run.grade,number:index+1,total:world.gates.length,display:world.timer.display,
      expired:puzzleExpired,left:()=>attempts-run.misses,
      miss(){
        if(++run.misses>=attempts){condemn(false);return true}
        ui.recordMisses(run.misses);
        return false;
      }
    };
    const dismiss=puzzle(episode.puzzles[index],code(run.seed,index),run.notes.includes(index),()=>{
      stopPuzzle();run.misses=0;action=null;g.open();run.gate++;run.anchor=0;world.timer.reset();fx("gate");
      const hunter=foes.enemies.find(e=>!e.returning&&!e.dead);
      if(hunter){
        hunter.mesh.rotation.x=0;hunter.stun=hunter.wind=0;foes.retreat();
      }
      shieldUntil=now+2400;
      if(run.level===2&&index===0)world.bringGuide();
      run.health=Math.min(100,run.health+22);
      if(run.gate===gazeGate)world.gorgon=medusa(world);
      if(index===gazeGate){
        resume();notify("The serpents stir",1600);return;
      }
      run.pendingStory=!!encounter(run);
      const saved=ui.checkpoint(run);
      if(run.pendingStory){storyBeat();return}
      resume();notify((run.level===2&&!index?guideName()+" freed · ":"Seal broken · ")+(saved?"checkpoint saved":"storage unavailable"));
    },()=>{stopPuzzle();resume()},trial);
    const interval=setInterval(puzzleExpired,200);
    stopPuzzle=()=>{clearInterval(interval);dismiss();stopPuzzle=null};
  }
  function interactions(pos){
    const g=world.gates[run.gate];
    let text="",icon;
    action=null;
    const net=bank(world.hazardsLive.list,pos);
    const captive=world.rescue.nearby(pos);
    if(captive){
      icon="talk";text="Talk to prisoner";
      action=()=>{
        suspend("conversation");action=null;
        world.rescue.talk(captive,ui.show,resume,ui.checkpoint);
      };
    }else if(net){
      icon="net";text="Grab net";action=()=>{
        const s=fight.s;
        if(s.swing||s.roll||s.jump||s.climb)return;
        fight.cancelDraw();grip(net,player,s);fx("latch");
        action=null;$("use").hidden=true;
      };
    }else if(g&&range(pos,g.pos)<1.93){
      icon="seal";text="Examine seal";action=()=>gate(g);
    }else{
      const item=world.items.find(i=>!run.loot.includes(i.id)&&range(pos,i.pos)<1.65);
      if(item){icon="chest";text="Open chest";action=()=>loot(item)}
    }
    const button=$("use");
    button.hidden=!action;
    if(action&&button.title!==text){
      button.title=text;
      button.setAttribute("aria-label",text);
      button.querySelector("use").setAttribute("href","#icon-"+icon);
    }
  }
  function finish(){
    fight.cancelDraw();mode="ending";clock=0;
    input.reset();player.stop();guide?.update(player.body.position,false,0);
    for(const e of foes.enemies)e.play("idle");
    $("hud").hidden=true;mix(1,Infinity,0,false);fx("win");
  }
  function update(dt){
    const pos=player.body.position;
    const {scene,info,lantern,portal,ring,chunks,traps}=world;
    if(mode==="opening"){animateChest(dt);return}
    if(mode==="judgment"){
      clock+=dt;trapScene.move(clock);
      if(clock>=trapScene.impact){
        run.health=0;mode="fallen";clock=0;fx("hit");
        if(!trapScene.frozen){
          scene.spill(pos,1.85);world.hero.play("death",run.hero==="Maria"?1.6:1.1);
          $("stage").style.setProperty("--pain",.85);
        }
      }
      return;
    }
    if(mode==="crushing"){
      clock+=dt;world.timer.close(clock);
      if(clock>=1.46){
        run.health=0;scene.spill(pos,2);fx("hit");mode="fallen";clock=0;
        world.hero.play("death",run.hero==="Maria"?1.6:1.1);$("stage").style.setProperty("--pain",.9);
      }
      return;
    }
    if(mode==="ending"){
      world.rescue.update(dt,pos,true);
      clock+=dt;
      const k=Math.min(1,clock/1.8);
      ring.material.emissiveColor.set(k,k*.94,k*.85);
      $("shade").style.background="rgba(194,255,222,"+Math.pow(k,3)+")";
      if(k===1){
        $("shade").style.background="";mode="complete";ui.complete(run);
      }
      return;
    }
    now+=dt*1000;
    if(now>alertUntil)setText("notice","");
    const safe=now<shieldUntil;
    const {e,dist,travel}=fight.tick(input.read(),dt,safe);
    const {s}=fight;
    if(gaze(dt))return;
    world.rescue.update(dt,pos);
    $("drawPower").hidden=!s.draw;
    if(s.draw){
      bar("charge",s.draw.time*100);
      $("drawPower").firstElementChild.textContent=s.draw.time>=1?"Full draw":"Release to fire";
    }
    if(doorState==="shut"&&pos.z>-3){
      doorState="lifting";moveGate(info.door,7);fx("gate");
    }else if(doorState==="lifting"&&info.door.position.y>4.2)doorState="open";
    else if(doorState==="open"&&pos.z>-.4){
      doorState="sealed";moveGate(info.door,1.9);fx("gate");
    }
    if(doorState==="sealed"&&(run.gate||Math.hypot(pos.x,pos.z)>3.2))spawn();
    if(!e||(!e.stun&&!e.wind&&(!e.recover||dist>e.reach*.78))){
      foes.update(pos,now,dt*60,safe,()=>{notify("A hunter stirs");fx("warn")});
    }
    if(run.defeated!==run.gate&&foes.enemies.some(h=>h.dead&&h.section===run.gate)){
      run.defeated=run.gate;
      if(run.health>0)ui.checkpoint(run);
    }
    if(!bossDown&&foes.enemies.some(h=>h.boss&&h.life<=0)){bossDown=true;notify("The keeper falls.")}
    for(const enemy of foes.enemies)player.frameActor(enemy.mesh);
    if(guide){
      guide.update(pos,doorState==="sealed",dt*60);
      const p=guide.holder.position;
      p.y=0;
      for(const hazard of world.hazardsLive.list)if(hazard.kind==="pit"&&range(p,hazard.pos)<1.7)
        p.y=1.05*(1-Math.pow(range(p,hazard.pos)/1.7,2));
      player.frameActor(guide.holder);
    }
    const hazard=world.hazardsLive.update(pos,s,dt);
    if(hazard){
      run.health=0;fx("hit");
      death=hazard;
      if(hazard!=="pit"&&hazard!=="sand")scene.spill(pos,1.55);
    }
    for(const trap of traps){
      const t=(now/1000+trap.phase)%3.8;
      const height=Math.min(1,Math.max(0,Math.min((t-2.84)/.12,(3.66-t)/.32)));
      const armed=height>.42;
      trap.warn.emissiveColor.copyFromFloats(t>2.1?1:.16,.035,.01);
      trap.teeth.position.y=trap.base+1.14*height*height*(3-2*height);
      if(armed&&range(pos,trap.pos)<1.33&&pos.y<1.96&&!s.roll){death="spikes";run.health=0;scene.spill(pos,1.55);fx("hit")}

    }
    if(!run.health){
      fight.cancelDraw();$("drawPower").hidden=true;
      mode="fallen";clock=0;input.reset();player.stop();
      s.climb=null;player.model.setEnabled(true);
      world.hero.play(death==="sand"||death==="pit"?"idle":"death",run.hero==="Maria"?1.6:1.1);fx("hit");mix(1,Infinity,0,false);
      return;
    }
    if(!s.jump&&!s.climb)interactions(pos);else{action=null;$("use").hidden=true}
    const exit=info.goalPos;
    const ready=run.gate===world.gates.length&&(run.level!==4||bossDown);
    if(ready&&range(pos,exit)<1.65){finish();return}

    if(doorState==="sealed"){
      const result=world.timer.advance(pos,!s.jump&&!s.roll&&!s.climb,dt);
      if(result==="saved")notify("Checkpoint reached",1200);
      if(result==="expired"){condemn(true);return}
    }
    lantern.position.set(pos.x,1.55,pos.z);
    lantern.intensity=s.light>15?3:run.lantern?1.24:.94;
    mix(dt,e?.life?dist:Infinity,travel,run.level===3);
    if(now>=nextMap){
      nextMap=now+120;
      for(const chunk of chunks){
        chunk.mesh.setEnabled(range(pos,chunk.center)<perf.radius+(chunk.detail?2:13));
      }
      map.update(pos.x,pos.z,player.cam.rotation.y,foes.enemies.filter(a=>a.life>0).map(a=>a.mesh.position),
        world.items.filter(i=>!run.loot.includes(i.id)).map(i=>i.pos),world.target);
      setText("gear",run.hero+" · "+run.heals+" heals"+(run.bow?" · "+run.arrows+(run.hero==="Ninja"?" stars":" arrows"):""));
      setText("objective",ready?"Reach daylight":run.gate===world.gates.length?"Defeat the first keeper":"Open seal "+(run.gate+1)+" of "+world.gates.length);
    }
    bar("hp",run.health);bar("energy",s.energy);
    $("stage").style.setProperty("--pain",s.flash);
    $("danger").hidden=!e||dist>10;
    if(e){
      bar("foe",100*e.life/e.max);
      $("danger").classList.toggle("windup",e.wind>0);
      $("danger").firstElementChild.textContent=e.wind>0?"Incoming":e.stun?"Stunned":e.boss?"The First Keeper":e.kind.name;
    }
  }
  engine.runRenderLoop(()=>{
    if(document.hidden||$("stage").classList.contains("portrait-mode")||!world||!["live","fallen","ending","opening","crushing","judgment"].includes(mode))return;
    const t=performance.now();
    if(!perf.frame(t))return;
    const dt=Math.max(.001,Math.min(.08,(t-last)/1000));last=t;
    if(mode==="fallen"){
      if(clock===0){
        const cause=death==="crushed"||trapScene?.crush?"crush":
          ["pit","sand"].includes(death)?death:
          trapScene?.frozen?"stone":death==="spikes"||death==="drop"||death==="wall"||trapScene?.name==="Iron spikes"?"pierced":
          foes.enemies.some(e=>e.kind.scorpion&&e.awake)?"sting":Math.random()<.5?"twist":"collapse";
        fight.s.fall={type:cause,time:0};
        if(cause==="crush"){
          for(const delay of [.09,.21,.33])note(810,60,.12,.52,"noise",delay);
        }
        const lost=world.rescue.casualties();
        ui.casualties(lost);
        if(lost.length){
          $("sentence").hidden=false;
          setText("sentence",lost.length===1?"Your companion has fallen":"Your companions have fallen");
        }
      }
      clock+=dt;fight.s.fall.time=clock;
      if(death==="crushed"||trapScene?.crush){
        const t=Math.min(clock/.56,1);

        player.body.scaling.y=1-.45*t;
        player.body.position.y=.9*player.body.scaling.y;
        const eye=player.cam.position,pivot=player.body.position;
        player.cam.rotation.x=Math.atan2(eye.y-(.84-.62*t),Math.max(.4,range(eye,pivot)));
        if(t===1&&!fight.s.broken){
          fight.s.broken=true;fx("hit");
          const p=player.body.position;
          for(let i=0;i<5;i++)world.scene.spill(p.add(new window.BABYLON.Vector3(.66*Math.sin(4*i),0,.71*Math.cos(4*i))),.72);
        }
        const retract=Math.max(0,1.54-1.25*Math.max(0,clock-.38));
        if(death==="crushed")world.timer.close(retract);
        if(trapScene?.walls)trapScene.move(retract);
      }
      if(death==="pit"||death==="sand"){
        const depth=death==="pit"?5*clock*clock:.52*clock+.38*clock*clock;
        if(death==="sand")world.hazardsLive.sink?.(dt,player.body.position);
        player.body.position.y=.9-Math.min(5,depth);
      }
      if(clock>(run.hero==="Maria"?2.9:2.35)){
        mode="lost";$("sentence").hidden=true;
        if(death==="seen"){
          ui.show("Medusa saw you","<p>Another statue stands at the fifth seal.</p>",[["Retry",ui.retry,true],["Title",ui.home]],"Gate 5");
          return;
        }
        if(death==="judgment"){
          ui.show(trapScene.name,"<p>Three wrong answers triggered the trap. Retry from your checkpoint with three fresh attempts.</p>",[["Retry",ui.retry,true],["Title",ui.home]],"Gate "+(run.gate+1));
          return;
        }
        const hint=death==="crushed"?"The walls closed. The maze has shifted.":death==="sand"?"The sand swallowed the last of the light.":death==="pit"?"Your lantern vanished into the dark.":"The light slipped from your hands.";
        ui.show(death==="crushed"?"Buried alive":"The light fades","<p>"+hint+"</p>",[["Retry",ui.retry,true],["Title",ui.home]],episode.title);
      }
    }else update(dt);
    world.scene.render();
    perf.measure(world.scene,t,performance.now()-t);
  });
  return {start,close,pause};
}
