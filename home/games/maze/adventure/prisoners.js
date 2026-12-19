import {point,range,material,V} from "./world.js";
import {fx} from "./sound.js";
import {loadPrisoner} from "../js/character.js";
const B=window.BABYLON;
const inmates=[
  ["Iria","My hands built these locks. I thought they would keep the dead outside.","Who holds the keys?","No one. Find the tiny marks on the brass with your glass. The coffers teach you how to read them."],
  ["Anwen","My sister rang the fifth bell. I watched her turn to stone.","What did she see?","At the fifth gate, a woman with serpents in her hair. There were statues on our side. None beyond it."],
  ["Sela","The village well went dry when the keeper came. Then we heard claws below.","How do we fight them?","My spear splintered against its shell. By the time I found another, the stinger had come down twice."],
  ["Nell","The trees have been calling in my mother's voice. I know she is gone.","Which way is safe?","The paths moved in the night. Only the blue marks were still where I remembered them."],
  ["Hester","I kept the lamps burning until the last of the oil froze.","What is in the lantern?","Light that stuns a hunter. Save it for a narrow passage."],
  ["Vera","They made me count every heartbeat beneath this ice. I heard yours twice.","Twice?","Your sister gave up half her life to keep you here. Bring her out with you."],
  ["Ada","The keeper said you would come back wearing his crown.","What did you tell him?","That you have two hands. One for your sister and one to break the crown."]
];
const roster=[[0,1],[2],[3,4],[5],[6]];
// One Mixamo character per prisoner, in the same order as `inmates`.
const bodies=["peasant.glb","girlscout.glb","survivor.glb","akai.glb","lola.glb","eve.glb","kachujin.glb"];
export function cageIndices(first,level){
  return roster[level].map((_,i)=>first[i*5]+3);
}
function cage(scene,at,facing,iron){
  const root=new B.TransformNode("iron cage",scene);
  root.position.copyFrom(at);root.rotation.y=facing;
  const hinge=new B.TransformNode("hinge",scene);hinge.parent=root;hinge.position.set(-.48,0,.42);
  const parts=[],door=[];
  function bar(points,r,gate=false){
    const m=B.MeshBuilder.CreateTube("wrought iron",{path:points,radius:r,tessellation:7,cap:B.Mesh.CAP_ALL},scene);
    m.material=iron;(gate?door:parts).push(m);
  }
  for(let i=0;i<=16;i++){
    const a=.86+i*(2*Math.PI-1.72)/16,x=Math.sin(a),z=Math.cos(a);
    bar([new V(.64*x,0,.64*z),new V(.64*x,1.91,.64*z),new V(.47*x,2.14,.47*z),new V(.08*x,2.28,.08*z)],.024);
  }
  for(const y of [.09,.27,1.83,1.97])bar(Array.from({length:33},(_,i)=>new V(.65*Math.sin(i*Math.PI/16),y,.65*Math.cos(i*Math.PI/16))),.042);
  for(let i=0;i<=5;i++)bar([new V(i*.19,.27,0),new V(i*.19,1.83,0)],.024,true);
  for(const y of [.31,1.07,1.8])bar([new V(0,y,0),new V(.95,y,0)],.035,true);
  B.Mesh.MergeMeshes(parts,true).parent=root;B.Mesh.MergeMeshes(door,true).parent=hinge;
  return {root,hinge};
}

export function prisoners(world,run,player){
  const {scene,path,first}=world;
  run.freed??=[];
  const party=[];
  const colors=["#803622","#174b53","#463260","#204e35","#2b365c","#695728","#551733"];
  // A tinted copy of the hero stands in if a prisoner's model fails to load.
  function standIn(id){
    const rig=world.hero.copy();
    for(const m of rig.root.getChildMeshes()){
      if(/sword/i.test(m.name))m.setEnabled(false);
      m.renderOverlay=true;m.overlayColor=B.Color3.FromHexString(colors[id]);m.overlayAlpha=.4;
    }
    return rig;
  }
  function dress(a,rig){
    if(scene.isDisposed){rig.root.dispose();return}
    rig.root.parent=a.holder;rig.root.position.y=-rig.footOffset;
    for(const g of Object.values(rig.groups))g.stop();
    a.rig=rig;
    if(a.holder.isEnabled())rig.play(a.pose);
    if(a.dead)rig.play("death");
  }
  function recruit(id,at,bars=null,facing=0){
    const holder=new B.TransformNode(inmates[id][0],scene);
    holder.rotation.y=facing;
    const free=run.freed.includes(id);
    if(free&&bars)bars.hinge.rotation.y=-1.8;
    holder.position.copyFrom(free?player.body.position:at);holder.position.y=0;
    holder.setEnabled(false);
    const a={id,at,bars,rig:null,holder,free,trail:[],distance:0,exit:0,pose:"idle"};
    party.push(a);
    loadPrisoner(scene,bodies[id]).then(rig=>dress(a,rig),()=>{if(!scene.isDisposed)dress(a,standIn(id))});
  }
  const iron=material(scene,"cage","#c7a382",.12);
  iron.diffuseTexture=new B.Texture(new URL("./scans/rusty_metal_02_diff.jpg",import.meta.url).href,scene);
  cageIndices(first,run.level).forEach((idx,j)=>{
    const id=roster[run.level][j],at=point(path[idx]),cell=world.grid[path[idx][0]][path[idx][1]];
    const side=cell.w?new V(-1,0,0):cell.e?new V(1,0,0):cell.n?new V(0,0,-1):new V(0,0,1);
    at.addInPlace(side.scale(1.08));
    const facing=Math.atan2(-side.x,-side.z);
    const bars=cage(scene,at,facing,iron);
    scene.mazeSolids.push({pos:at,r:.63});
    if(run.lost?.includes(id)){bars.hinge.rotation.y=-1.8;return}
    recruit(id,at,bars,facing);
  });
  function nearby(p){return party.find(a=>!a.free&&range(a.at,p)<1.96)}
  function talk(a,show,resume,save){
    const [name,line,question,reply]=inmates[a.id];
    function free(){
      if(a.free)return;
      a.free=true;a.exit=.65;run.freed.push(a.id);save(run);fx("hinge");resume();
    }
    const options=[["Open cage",free,true],["Leave",resume]];
    show(name,"<p>“"+line+"”</p>",[[question,()=>show(name,"<p>“"+reply+"”</p>",options,"Behind the bars")],...options],"Prisoner "+(a.id+1)+" / 7");
  }
  // Measure spacing along the player's exact route, including jumps.
  // Counting frames instead makes the last follower lag on slower phones.
  function update(dt,pos,finish=false){
    let order=0;
    const yaw=player.cam.rotation.y;
    for(const a of party){
      const p=a.holder.position;
      if(a.bars)a.bars.root.setEnabled(range(a.at,pos)<26);
      let moving=false;
      if(a.free){
        if(a.bars)a.bars.hinge.rotation.y=Math.max(-1.8,a.bars.hinge.rotation.y-4*dt);
        const lag=(finish ? .65 : 1.28)*++order;
        const last=a.trail.at(-1);
        if(!last||range(pos,last)>.1){
          const step=pos.clone();step.y=Math.max(0,step.y-.9);
          a.distance+=V.Distance(last||p,step);a.trail.push(step);
        }
        a.exit-=dt;
        let travel=a.exit>0?0:Math.min(dt*8.6,a.distance-lag);
        while(travel>0&&a.trail.length){
          const target=a.trail[0],d=V.Distance(target,p);
          if(d>.015)a.holder.rotation.y=Math.atan2(target.x-p.x,target.z-p.z);
          moving=true;a.distance-=Math.min(d,travel);
          if(d<=travel){p.copyFrom(target);a.trail.shift();travel-=d}
          else{V.LerpToRef(p,target,travel/d,p);travel=0}
        }
      }
      // Keep tracking off-camera companions without evaluating their bones.
      const depth=(p.x-pos.x)*Math.sin(yaw)+(p.z-pos.z)*Math.cos(yaw);
      const visible=depth>-4.5&&range(p,pos)<20&&(!a.free||range(p,pos)>.56);
      const pose=moving?"run":"idle";
      if(visible!==a.holder.isEnabled()){
        a.holder.setEnabled(visible);
        if(a.rig){if(visible)a.rig.groups[a.pose].play(true);else a.rig.groups[a.pose].pause()}
      }
      if(!visible)continue;
      if(pose!==a.pose){a.rig?.play(pose);a.pose=pose}
      player.frameActor(a.holder);
    }
  }
  function casualties(){
    const ids=[];
    for(const a of party){
      if(!a.free||a.dead)continue;
      ids.push(a.id);a.dead=true;
      a.holder.setEnabled(true);
      a.rig?.play("death",1+.07*(a.id%4));
      scene.spill(a.holder.position,.88);
    }
    run.freed=run.freed.filter(id=>!ids.includes(id));
    return ids;
  }
  return {party,nearby,update,talk,casualties};
}
