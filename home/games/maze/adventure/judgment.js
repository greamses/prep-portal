import {closingWalls} from "../js/seals.js";
import {material,V} from "./world.js";
import {note,fx} from "./sound.js";

const B=window.BABYLON;
const names=["Falling stone","Iron spikes","Medusa’s gaze","Falling gallows","Closing walls"];
const clamp=x=>Math.min(1,Math.max(0,x));

function gallows(scene){
  const frame=new B.TransformNode("gallows",scene);
  const timber=material(scene,"weathered beam","#b48555",.13);
  timber.diffuseTexture=new B.Texture(new URL("./scans/brown_planks_03_diff.jpg",import.meta.url).href,scene);
  const hemp=material(scene,"hemp","#c69958",.18);
  function strand(points,radius,mat=hemp){
    const tube=B.MeshBuilder.CreateTube("rigging",{path:points,radius,tessellation:10,cap:B.Mesh.CAP_ALL},scene);
    tube.material=mat;tube.parent=frame;
  }
  strand([new V(-1.65,0,0),new V(1.65,0,0)],.19,timber);
  for(const side of [-1,1]){
    strand([new V(1.28*side,0,0),new V(1.28*side,4,0)],.055);
    strand([new V(1.28*side,.78,0),new V(.51*side,0,0)],.09,timber);
  }
  strand([new V(0,.12,0),new V(0,-.56,0)],.033);
  strand(Array.from({length:49},(_,i)=>new V(.056*Math.sin(i*.79),-.3-i*.006,.056*Math.cos(i*.79))),.02);
  strand(Array.from({length:37},(_,i)=>{
    const t=i*Math.PI/18;
    return new V(.245*Math.sin(t)*(1-.35*Math.cos(t)),-.91+.35*Math.cos(t),0);
  }),.032);
  return frame;
}

// Only build a death trap on the third rejected answer.
export function judgment(world,player,run,seen=false){
  const {scene,hero,prop,boulder}=world;
  const p=player.body.position;
  const type=seen?2:(run.gate+run.level)%names.length;
  let move,impact=1.42;
  if(type===0){
    const rock=boulder.clone("keystone",null);
    rock.setEnabled(true);
    const bounds=rock.getHierarchyBoundingVectors(true);
    const scale=2.48/Math.max(...bounds.max.subtract(bounds.min).asArray());
    rock.scaling.scaleInPlace(scale);
    const center=bounds.min.add(bounds.max).scale(scale/2);
    rock.position.set(p.x-center.x,0,p.z-center.z);
    move=t=>{rock.position.y=5.8-5.05*clamp((t-.32)/1.1)**2-center.y};
    fx("gate");note(160,26,1.6,.4,"noise");
  }else if(type===1){
    const rack=prop("pikes",null);
    rack.position.copyFrom(p);
    rack.scaling.y=1.45;
    move=t=>{rack.position.y=.03+1.8*clamp((t-.93)/.18)};
    impact=1.05;fx("latch");note(330,1530,.27,.4,"noise",.91);
  }else if(type===2){
    const stone=material(scene,"petrified","#a4b7a3",.25);
    stone.diffuseTexture=scene.getMaterialByName("wall").diffuseTexture;
    const parts=player.model.getChildMeshes().filter(m=>m.getTotalVertices()>0);
    stone.backFaceCulling=false;
    const light=new B.PointLight("gaze",p.add(new V(0,1.7,0)),scene);
    light.diffuse=new B.Color3(.44,1,.54);light.range=5;light.renderPriority=30;
    // Compile the skinned stone shader before taking the live rig off its
    // original materials. The first shader compile can span several frames.
    const swap=Promise.all(parts.map(m=>stone.forceCompilationAsync(m)))
      .then(()=>true,()=>false);
    let frozen=false;
    move=t=>{
      light.intensity=6*Math.sin(Math.PI*clamp(t/1.5));
      if(t>.64&&!frozen){
        frozen=true;
        for(const group of Object.values(hero.groups))group.pause();
        swap.then(ready=>{
          if(scene.isDisposed)return;
          for(const mesh of parts){
            if(ready)mesh.material=stone;
            else{mesh.overlayColor=new B.Color3(.49,.54,.51);mesh.overlayAlpha=.84;mesh.renderOverlay=true}
          }
        });
        fx("clang");
      }
    };
    note(5400,240,1.8,.64,"noise");note(220,40,1.6,.35,"triangle");
  }else if(type===3){
    const frame=gallows(scene);
    frame.position.copyFrom(p);
    move=t=>{
      const f=clamp((t-.24)/1.18);
      frame.position.y=4.05-2.05*f*f;
      frame.rotation.set(.18*Math.sin(t*6)*(1-f),player.cam.rotation.y,.11*Math.cos(t*7)*(1-f));
    };
    fx("hinge");note(880,57,1,.35,"noise",.4);
  }else{
    move=closingWalls(scene,player);fx("gate");impact=1.5;
  }
  move(0);
  return {name:names[type],move,impact,frozen:type===2,walls:type===4,crush:type===0||type===4};
}
