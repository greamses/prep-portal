import {closingWalls} from "../js/seals.js";
import {reshuffle} from "./layout.js";
import {fx} from "./sound.js";
import {point} from "./world.js";

export function countdown(world,run,ui){
  const {scene,path,gates,first,milestones}=world;
  const hud=document.querySelector("#deadline");
  const marks=[...milestones.values()];
  const cells=new Map(path.map((p,i)=>[p.join(),i]));
  let target,seconds,previous,closing;
  function reset(){
    const anchor=Math.max(first[run.gate],run.anchor||0);
    const gate=gates[run.gate];
    const end=gate?.pathIndex??path.length-1;
    target=marks.find(i=>i>anchor&&i<end)??end;
    const boss=run.level===4&&!gate&&run.defeated!==run.gate;
    seconds=Math.ceil(15+2.6*(target-anchor)+(boss||gate&&target===end?45:0));
    previous=null;hud.hidden=true;
    world.target=target===end&&gate?gate.pos:point(path[target]);
  }
  reset();
  function advance(pos,grounded,dt){
    const i=cells.get([Math.round(pos.z/4),Math.round(pos.x/4)].join());
    if(grounded&&i>=target&&target<(gates[run.gate]?.pathIndex??path.length-1)){
      run.anchor=target;ui.checkpoint(run);fx("loot");reset();
      return "saved";
    }
    return spend(dt);
  }
  function display(){
    const left=Math.max(0,Math.ceil(seconds));
    return Math.floor(left/60)+":"+String(left%60).padStart(2,"0");
  }
  function spend(dt){
    seconds-=dt;
    const left=Math.max(0,Math.ceil(seconds));
    if(previous!==left){
      hud.hidden=false;
      hud.classList.toggle("urgent",left<=10);
      hud.textContent=(left<=10?"Walls closing":"Next checkpoint")+" · "+display();
      if(left===10||left===5)fx("warn");
      previous=left;
    }
    if(seconds<=0)return "expired";
  }
  function crush(player){
    const from=Math.max(first[run.gate],run.anchor||0);
    ui.shiftMaze(reshuffle(path,from,run.seed,(run.shift?.count||0)+1));
    closing=closingWalls(scene,player);
    closing(0);fx("gate");
  }
  return {reset,advance,spend,display,crush,close:t=>closing(t)};
}
