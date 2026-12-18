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
    const boss=run.level===4&&run.gate===2&&run.defeated!==2;
    seconds=Math.ceil(15+2.6*(target-anchor)+(boss?45:0));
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
    seconds-=dt;
    const left=Math.max(0,Math.ceil(seconds));
    if(previous!==left){
      hud.hidden=false;
      hud.classList.toggle("urgent",left<=10);
      hud.textContent=(left<=10?"Walls closing":"Next checkpoint")+" · "+Math.floor(left/60)+":"+String(left%60).padStart(2,"0");
      if(left===10||left===5)fx("warn");
      previous=left;
    }
    if(seconds<=0)return "expired";
  }
  function crush(player){
    const B=window.BABYLON;
    const from=Math.max(first[run.gate],run.anchor||0);
    ui.shiftMaze(reshuffle(path,from,run.seed,(run.shift?.count||0)+1));
    const yaw=player.cam.rotation.y;
    const origin=player.body.position.clone();
    origin.y=1.9;
    const side=new B.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const stone=scene.getMaterialByName("wall");
    closing=[-1,1].map(sign=>{
      const slab=B.MeshBuilder.CreatePlane("closing stone",{width:8,height:3.8,sideOrientation:B.Mesh.DOUBLESIDE},scene);
      slab.material=stone;slab.rotation.y=yaw+Math.PI/2;
      return distance=>slab.position.copyFrom(origin).addInPlace(side.scale(sign*distance));
    });
    close(0);fx("gate");
  }
  function close(t){
    const d=2.12-2.08*Math.min(1,t/1.55)**2;
    for(const move of closing)move(d);
  }
  return {reset,advance,crush,close};
}
