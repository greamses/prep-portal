import {cageIndices} from "./prisoners.js";
import {hazards,blood} from "./hazards.js";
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
  Object.assign(CFG,{scene:chapter.theme,cols:chapter.size,rows:chapter.size,camDist:3.6});
  Object.assign(CFG.themes,{
    keep:{sky:"#241120",fog:"#481c2b",fogD:.058,wallTint:"#775869",ground:"#685463"},
    grass:{sky:"#aac3c5",fog:"#abb5a5",fogD:.038,wallTint:"#ac987b",ground:"#73855b"},
    forest:{sky:"#183133",fog:"#203e39",fogD:.058,wallTint:"#668164",ground:"#524e42"},
    ice:{sky:"#7687ac",fog:"#9fb2cd",fogD:.045,wallTint:"#accee8",ground:"#a5bbd7"}
  });
  const scene=createScene(engine);
  const {grid,path:route}=layout(chapter.size,run.seed,run.shift);
  const info=buildMaze(scene,grid,route),path=info.path,gates=info.gates;
  if(run.seals!==gates.length){
    // Older saves recorded thirds of the route. Credit every gate behind
    // the old checkpoint without moving the survivor back to the entrance.
    const old=run.gate;
    const distance=path.length-1;
    run.anchor=Math.max(run.anchor||0,old?Math.round(distance*old/3)+1:0);
    run.gate=gates.filter(g=>g.pathIndex<run.anchor).length;
    run.defeated=run.defeated===old?run.gate:-1;
    run.loot=run.loot.map(id=>id<2?id:id+gates.length-2);
    run.misses=0;run.seals=gates.length;
  }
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
  for(let i=0;i<gates.length;i++){
    const index=first[i]+1, pos=point(path[index]),next=point(path[index+1]);
    const side=next.subtract(pos).normalize();
    pos.addInPlace(new V(side.z*1.07,0,-side.x*1.07));
    chest(pos,i,i===1?"Holy lantern":i%2||!run.bow?"Medicine":chapter.weapon);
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
  const rootURL="/home/games/maze/adventure/scans/";
  const texture=id=>new B.Texture(rootURL+id+".jpg",scene);
  const stone=scene.getMaterialByName("wall");
  stone.diffuseTexture=texture(run.level===2?"mossy_stone_wall_diff":"old_stone_wall_diff");
  stone.bumpTexture=texture("old_stone_wall_nor_gl");stone.bumpTexture.level=.45;
  stone.diffuseColor=B.Color3.FromHexString(CFG.theme().wallTint);
  const ground=scene.getMeshByName("ground").material;
  ground.diffuseTexture=texture("stone_floor_diff");
  ground.bumpTexture=texture("stone_floor_nor_gl");ground.bumpTexture.level=.55;
  const obstacle=run.level===1||run.level===2?"dead_tree_trunk":"boulder_01";
  const [doors,rocks,stoneFall]=await Promise.all(["large_castle_door",obstacle,...(obstacle==="boulder_01"?[]:["boulder_01"])].map(name=>
    B.SceneLoader.ImportMeshAsync("",rootURL,name+".glb",scene)));
  const template=doors.meshes[0],rock=rocks.meshes[0];
  const boulder=stoneFall?.meshes[0]||rock;
  template.setEnabled(false);rock.setEnabled(false);boulder.setEnabled(false);
  const solids=items.map(item=>({pos:item.pos,r:.61}));
  function doorway(parent,angle=0){
    const model=template.clone("gateway",parent);
    model.setEnabled(true);
    model.scaling.scaleInPlace(1.42);model.scaling.x*=1.49;
    model.rotationQuaternion=null;model.rotation.y=angle;
    model.position.set(0,-CFG.wallH/2,0);
    for(const child of model.getChildMeshes()){
      if(!child.name.includes("frame"))child.rotationQuaternion=B.Quaternion.Identity();
    }
    return model;
  }
  for(const panel of [info.door,...gates.map(g=>g.mesh)]){
    panel.isVisible=false;
    const bounds=panel.getBoundingInfo().boundingBox.extendSize;
    doorway(panel,bounds.x<bounds.z?Math.PI/2:0);
  }
  const hazardsLive=hazards(scene,path,grid,gates,prop,run.anchor);
  const clear=new Set(hazardsLive.list.flatMap(h=>path.slice(h.index-1,h.index+3).map(k=>k.join())));
  for(const i of cageIndices(first,run.level))clear.add(path[i].join());
  for(const row of grid)for(const k of row){
    const pos=point([k.r,k.c]);
    if(!pathCells.has([k.r,k.c].join())&&[k.n,k.e,k.s,k.w].filter(Boolean).length===3&&items.length<gates.length+7){
      chest(pos,items.length,items.length%2||!run.bow?"Medicine":"Arrows");
      solids.push({pos,r:.61});continue;
    }
    if(clear.has([k.r,k.c].join())||rng()>.09||k.r===0&&k.c===0||range(pos,info.goalPos)<5)continue;
    const wall=k.w?-1:k.e?1:0;
    if(!wall)continue;
    pos.x+=wall*1.46;
    if(items.some(o=>range(pos,o.pos)<2))continue;
    const m=rock.clone("debris",null);
    m.rotationQuaternion=null;m.rotation.y=obstacle==="dead_tree_trunk"?Math.PI/2:rng()*Math.PI;
    m.scaling.scaleInPlace(obstacle==="dead_tree_trunk"?.84:.62);
    m.position.copyFrom(pos);m.setEnabled(true);
    decor.push({mesh:m,detail:true,center:pos});
    for(const child of m.getChildMeshes()){
      child.computeWorldMatrix(true);
      const box=child.getBoundingInfo().boundingBox;
      solids.push({pos:box.centerWorld.clone(),ext:box.extendSizeWorld.clone()});
    }
  }
  scene.mazeSolids=solids;
  scene.spill=blood(scene);
  // The doorway is anchored to the final passage. Daylight falls through
  // its frame from the far side, independent of the player camera.
  const forward=info.goalPos.subtract(point(path.at(-2))).normalize();
  const portal=node("exit",info.goalPos.add(forward.scale(1.45)));
  portal.position.y=CFG.wallH/2;portal.rotation.y=Math.atan2(forward.x,forward.z);
  const frame=doorway(portal);
  for(const child of frame.getChildMeshes())child.isVisible=child.name.includes("frame");
  const ring=B.MeshBuilder.CreatePlane("daybreak",{width:3.58,height:3.88,sideOrientation:B.Mesh.DOUBLESIDE},scene);
  ring.parent=portal;ring.position.z=.12;
  const dawn=texture("spruit_sunrise");
  dawn.wrapU=dawn.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  dawn.uScale=dawn.vScale=.65;
  dawn.vOffset=.175;
  // Keep the horizon distant as the player moves across the opening.
  ring.onBeforeRenderObservable.add(()=>{
    const camera=scene.activeCamera.position;
    const offset=(camera.x-portal.position.x)*forward.z-(camera.z-portal.position.z)*forward.x;
    dawn.uOffset=.175-Math.max(-.17,Math.min(.17,offset*.065));
  });
  ring.material=material(scene,"sunrise","#ffffff");ring.material.disableLighting=true;ring.material.emissiveTexture=dawn;
  const exitLight=new B.SpotLight("dawn",info.goalPos.add(new V(0,2.55,0)),forward.scale(-1).add(new V(0,-.5,0)),2.35,1.1,scene);
  exitLight.diffuse=new B.Color3(1,.81,.53);exitLight.range=9;exitLight.intensity=5;
  const walls=scene.meshes.filter(m=>m.name==="wall");
  // Batch by material and spatial sector. Retain wall bounds for camera queries.
  const chunks=decor;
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
  batch(walls,true);
  return {hazardsLive,boulder,prop,scene,grid,info,path,gates,first,items,traps,lantern,portal,ring,chunks};
}
