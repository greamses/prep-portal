import {CFG} from "../js/config.js";
import {layout} from "./layout.js";
import {buildMaze} from "../js/maze.js";
import {createScene} from "../js/engine.js";
import {randomSource,chapters} from "./story.js";
const B=window.BABYLON;
export const V=B.Vector3;
export function point([r,c]){return new V(c*4,0,r*4)}
export const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function material(scene,name,color,glow=0){
  const m=new B.StandardMaterial(name,scene);
  m.diffuseColor=B.Color3.FromHexString(color);
  m.emissiveColor=m.diffuseColor.scale(glow);
  m.specularColor=new B.Color3(.14,.12,.1);
  return m;
}
export function box(scene,mat,parent,pos,size){
  const [width,height,depth]=size;
  const m=B.MeshBuilder.CreateBox("detail",{width,height,depth},scene);
  m.material=mat;m.parent=parent;m.position.set(...pos);m.isPickable=false;
  return m;
}

export async function build(engine,run){
  const chapter=chapters[run.level],rng=randomSource(run.seed);
  Object.assign(CFG,{scene:chapter.theme,cols:chapter.size,rows:chapter.size,gateCount:2,camDist:3.6});
  Object.assign(CFG.themes,{
    keep:{sky:"#241120",fog:"#481c2b",fogD:.058,wallTint:"#775869",ground:"#685463"},
    grass:{sky:"#aac3c5",fog:"#abb5a5",fogD:.038,wallTint:"#ac987b",ground:"#73855b"},
    forest:{sky:"#183133",fog:"#203e39",fogD:.058,wallTint:"#668164",ground:"#524e42"},
    ice:{sky:"#7687ac",fog:"#9fb2cd",fogD:.045,wallTint:"#accee8",ground:"#a5bbd7"}
  });
  const scene=createScene(engine);
  const {grid,path:route,rooms}=layout(chapter.size,run.seed);
  const info=buildMaze(scene,grid,route),path=info.path,gates=info.gates;
  const lantern=new B.PointLight("lantern",new V(0,1.55,0),scene);
  lantern.diffuse=B.Color3.FromHexString(chapter.color);lantern.intensity=.95;lantern.range=6;
  if(run.level===4)scene.getLightByName("hemi").intensity=.47;
  const bronze=material(scene,"brass","#bb8646",.25),wood=material(scene,"walnut","#673420"),
    blue=material(scene,"silver","#c7dfeb",.23),black=material(scene,"iron","#241e24"),
    green=material(scene,"beacon","#65ffbf",1),hot=material(scene,"rune",chapter.color,1.05);
  const node=(name,pos)=>{const n=new B.TransformNode(name,scene);n.position.copyFrom(pos);return n};
  const library=await B.SceneLoader.ImportMeshAsync("", "/home/games/maze/adventure/rigs/", "forge.glb",scene)
    .catch(error=>{scene.dispose();throw error});
  const parts=new Map(library.meshes.map(m=>[m.name,m]));
  const finish=material(scene,"burnished metal","#ffffff",.075);
  finish.specularColor=new B.Color3(.72,.74,.8);finish.specularPower=42;
  const leather=material(scene,"stained oak","#ffffff",.09);
  for(const m of library.meshes)m.setEnabled(false);
  function prop(name,parent,mat=finish){
    const mesh=parts.get(name).clone(name,parent,true);
    mesh.parent=parent;mesh.material=mat;mesh.isPickable=false;
    mesh.setEnabled(true);return mesh;
  }
  const gold=material(scene,"old gold","#ffdc88",.76);
  gold.specularColor=new B.Color3(1,.87,.5);
  const items=[],traps=[],decor=[];
  const first=[0,...gates.map(g=>g.pathIndex+1)];
  const pathCells=new Set(path.map(a=>a.join()));
  function chest(pos,id,reward){
    const root=node("coffer",pos);
    prop("coffer",root,leather);
    const hinge=node("hinge",new V(0,.46,.31));
    hinge.parent=root;
    const lid=prop("lid",hinge,leather);
    lid.position.set(0,-.46,-.31);
    const coins=prop("treasure",root,gold);
    coins.setEnabled(false);
    const item={id,reward,pos,root,hinge,coins,open(){
      hinge.rotation.x=1.91;coins.setEnabled(false);
    }};
    if(run.loot.includes(id))item.open();
    items.push(item);
  }
  for(let i=0;i<2;i++){
    const index=first[i]+1, pos=point(path[index]),next=point(path[index+1]);
    const side=next.subtract(pos).normalize();
    pos.addInPlace(new V(side.z*1.07,0,-side.x*1.07));
    chest(pos,i,i===0?chapter.weapon:"Holy lantern");
    const at=Math.max(index+1,gates[i].pathIndex-1);
    const trapPos=point(path[at]);
    const root=node("trap",trapPos);
    prop("sockets",root);
    const warn=material(scene,"warning","#f45127");
    for(const sign of [-1,1])box(scene,warn,root,[sign*1.1,.052,0],[.075,.04,2.18]);
    const teeth=prop("pikes",root,run.level===3?blue:run.level===4?hot:run.level===2?wood:finish);
    teeth.position.y=.035;
    traps.push({pos:trapPos,warn,teeth,base:teeth.position.y,phase:rng()*3});
  }
  // Flush ritual circles leave collision paths clear in each courtyard.
  for(const [r,c] of rooms){
    for(const radius of [1.35,1.55]){
      const seal=B.MeshBuilder.CreateTorus("seal",{diameter:radius*2,thickness:.035,tessellation:32},scene);
      seal.material=radius<1.5?hot:bronze;seal.position.set(c*4,.025,r*4);
      decor.push(seal);
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const rune=box(scene,bronze,null,[c*4+Math.sin(a),.025,r*4+Math.cos(a)],[.085,.03,i%2?.24:.52]);
      rune.rotation.y=a;decor.push(rune);
    }
  }
  for(const row of grid)for(const k of row){
    const pos=point([k.r,k.c]);
    if(!pathCells.has([k.r,k.c].join())&&[k.n,k.e,k.s,k.w].filter(Boolean).length===3&&items.length<7)
      chest(pos,items.length,items.length%2?"Medicine":"Arrows");
    if(rng()>.58)continue;
    const wall=k.w?-1:k.e?1:0;
    if(!wall)continue;
    const x=pos.x+wall*1.69,z=pos.z;
    const add=(m,p,size)=>decor.push(box(scene,m,null,p,size));
    if(run.level===1||run.level===2){
      add(wood,[x,2.9,z],[.3,5.8,.32]);
      for(let i=0;i<3;i++){
        const leaf=B.MeshBuilder.CreateCylinder("pine",{height:2.65,diameterTop:.13,diameterBottom:2.7-i*.51,tessellation:8},scene);
        leaf.material=scene.getMaterialByName("pine")||material(scene,"pine",run.level===2?"#245345":"#627039");
        leaf.position.set(x,4+i*1.05,z);decor.push(leaf);
      }
    }else if(run.level===3){
      for(let i=0;i<3;i++){
        const shard=B.MeshBuilder.CreateCylinder("ice",{height:1+rng()*2,diameterTop:0,diameterBottom:.45,tessellation:5},scene);
        shard.position.set(x,.5,z+i*.42);shard.material=blue;shard.rotation.z=rng()*.45;decor.push(shard);
      }
    }else{
      add(black,[x,1.9,z],[.28,3.8,.38]);
      for(const y of [.2,2.8,3.65])add(bronze,[x,y,z],[.35,.14,.45]);
      add(hot,[x-wall*.17,2.21,z],[.09,.6,.12]);
    }
  }
  const portal=node("exit",info.goalPos);
  for(const sign of [-1,1])box(scene,bronze,portal,[sign*1.12,1.58,0],[.23,3.16,.24]);
  box(scene,bronze,portal,[0,3.12,0],[2.51,.21,.33]);
  const ring=B.MeshBuilder.CreateTorus("light",{diameter:1.86,thickness:.09,tessellation:40},scene);
  ring.parent=portal;ring.position.y=1.62;ring.rotation.x=Math.PI/2;ring.material=green;
  const exitLight=new B.PointLight("exit-light",info.goalPos.add(new V(0,1.8,0)),scene);
  exitLight.diffuse=green.diffuseColor;exitLight.range=4;exitLight.intensity=1.6;
  const walls=scene.meshes.filter(m=>m.name==="wall");
  // Batch by material and spatial sector. Retain wall bounds for camera queries.
  const chunks=[];
  function batch(meshes,keep){
    const groups=new Map();
    for(const m of meshes){
      const key=[m.material.uniqueId,Math.floor(m.position.x/16),Math.floor(m.position.z/16)].join("/");
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(m);
    }
    for(const group of groups.values()){
      const combined=B.Mesh.MergeMeshes(group,!keep,true);
      if(!combined)continue;
      if(keep)for(const m of group)m.setEnabled(false);
      combined.freezeWorldMatrix();
      chunks.push({mesh:combined,detail:!keep,center:combined.getBoundingInfo().boundingSphere.centerWorld});
    }
  }
  batch(walls,true);batch(decor,false);
  return {prop,scene,grid,info,path,gates,first,items,traps,lantern,portal,ring,chunks};
}
