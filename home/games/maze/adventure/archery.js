import {material,V,range} from "./world.js";
import {fx} from "./sound.js";
const B=window.BABYLON;

// Four beveled steel points with a hollow hub.
function throwingStar(scene){
  const steel=material(scene,"tempered steel","#ccd4df",.39);
  steel.specularColor=new B.Color3(1,1,1);steel.specularPower=64;
  const parts=[];
  for(let i=0;i<4;i++){
    const blade=new B.Mesh("shuriken",scene),data=new B.VertexData();
    data.positions=[-.047,0,.024, .032,0,.143, .047,0,.024, 0,.012,.04, 0,-.012,.04];
    data.uvs=[0,.2,.5,1,1,.2,.5,.3,.5,.3];
    data.indices=[0,1,3,3,1,2,2,1,4,4,1,0,0,3,2,0,2,4];data.normals=[];
    B.VertexData.ComputeNormals(data.positions,data.indices,data.normals);
    data.applyToMesh(blade);blade.rotation.y=i*Math.PI/2;parts.push(blade);
  }
  parts.push(B.MeshBuilder.CreateTorus("hub",{diameter:.062,thickness:.023,tessellation:18},scene));
  const star=B.Mesh.MergeMeshes(parts,true);star.material=steel;
  return star;
}

export function archery(scene,player,run,state,notify,strike){
  const wood=material(scene,"yew","#97542a",.13),brass=material(scene,"binding","#f4bf64",.23);
  const bow=new B.TransformNode("recurve",scene);
  const path=[[-.76,-.12],[-.69,-.16],[-.56,-.115],[-.36,.014],[-.17,.04],[0,0],
    [.17,.04],[.36,.014],[.56,-.115],[.69,-.16],[.76,-.12]].map(([y,z])=>new V(0,y,z));
  const limb=B.MeshBuilder.CreateTube("limbs",{path:B.Curve3.CreateCatmullRomSpline(path,4).getPoints(),
    radiusFunction:i=>.011+.016*Math.sin(Math.PI*i/40),tessellation:8,cap:3},scene);
  limb.material=wood;limb.parent=bow;
  for(const y of [-.68,-.15,.15,.68]){
    const ring=B.MeshBuilder.CreateCylinder("brass",{height:.06,diameter:Math.abs(y)>.3?.034:.062,tessellation:10},scene);
    ring.material=brass;ring.parent=bow;ring.position.set(0,y,Math.abs(y)>.3?-.16:.034);
  }
  const points=[path[0],new V(0,0,-.12),path.at(-1)];
  const string=B.MeshBuilder.CreateLines("string",{points,updatable:true},scene);
  string.color=new B.Color3(.9,.76,.57);string.parent=bow;
  const pieces=[];
  for(const [z,length,width,tip] of [[.37,.74,.016,.016],[.78,.095,.063,.002],[.055,.11,.033,.022]]){
    const m=B.MeshBuilder.CreateCylinder("shaft",{height:length,diameterBottom:width,diameterTop:tip,tessellation:6},scene);
    m.rotation.x=Math.PI/2;m.position.z=z;pieces.push(m);
  }
  const ninja=run.hero==="Ninja";
  const arrow=ninja?throwingStar(scene):B.Mesh.MergeMeshes(pieces,true);
  if(ninja){pieces.forEach(m=>m.dispose());bow.dispose()}
  else arrow.material=brass;
  arrow.setEnabled(false);
  const spent=[];
  let flight=null;
  const barriers=scene.meshes.filter(m=>["wall","door","gate"].includes(m.name));
  function clear(e){
    if(!e?.life||e.returning||range(player.body.position,e.mesh.position)>7)return false;
    const from=player.body.position.add(new V(0,.4,0));
    const delta=e.mesh.position.add(new V(0,1.08,0)).subtract(from);
    const distance=delta.length();
    const ray=new B.Ray(from,delta.normalize(),distance);
    for(const wall of barriers){
      if(wall.name!=="wall")wall.computeWorldMatrix(true);
      const {minimumWorld:lo,maximumWorld:hi}=wall.getBoundingInfo().boundingBox;
      if(ray.intersectsBoxMinMax(lo,hi)&&B.Vector3.Distance(from,B.Vector3.Clamp(from,lo,hi))<distance){
        // Babylon box rays may extend past their length. Test from both ends.
        const reverse=new B.Ray(e.mesh.position.add(new V(0,1.08,0)),delta.negate(),distance);
        if(reverse.intersectsBoxMinMax(lo,hi))return false;
      }
    }
    return true;
  }
  function cancel(){state.draw=null;if(!flight)arrow.setEnabled(false)}
  function draw(e){
    if(state.draw||flight)return;
    if(!run.arrows){notify(ninja?"No stars":"Quiver empty");return}
    if(!clear(e)){notify("No clear shot");return}
    state.draw={time:0,release:false};fx("draw");
  }
  function update(e,dt){
    state.throwTime=Math.max(0,(state.throwTime||0)-dt);
    const d=state.draw;
    if(d){
      d.time=Math.min(1,d.time+dt);
      if(!clear(e)){cancel();notify("Shot blocked")}
      else if(d.release&&d.time>=(ninja?.16:.32)){
        const start=player.body.position.add(new V(0,.45,0));
        const end=e.mesh.position.add(new V(0,1.08,0));
        flight={start,end,time:0,duration:Math.max(.1,range(start,end)/21),e,power:Math.round(24+36*d.time)};
        if(ninja){
          state.throwTime=.26;
          flight.duration=Math.max(.2,range(start,end)/16);
          flight.power=Math.round(31+28*d.time);fx("slash");
        }
        run.arrows--;state.draw=null;fx("loose");arrow.setEnabled(true);
      }
    }
    if(flight){
      const a=flight;
      a.time+=dt;
      const t=Math.min(1,a.time/a.duration);
      arrow.position.copyFrom(V.Lerp(a.start,a.end,t));arrow.position.y+=.38*t*(1-t);
      if(ninja)arrow.rotation.set(.34,a.time*48,.16);
      else arrow.lookAt(a.end.add(a.end.subtract(a.start)));
      if(t===1){
        if(a.e===e&&clear(e)&&range(a.end,e.mesh.position)<.95)strike(e,a.power,.68);
        const drop=arrow.clone("spent");drop.position.y=.09;drop.rotation.x=.09;
        drop.rotationQuaternion=null;drop.rotation.y=player.body.rotation.y;drop.setEnabled(true);
        spent.push(drop);arrow.setEnabled(false);flight=null;
      }
    }
    for(let i=spent.length-1;i>=0;i--){
      if(range(spent[i].position,player.body.position)<.95){
        spent.splice(i,1)[0].dispose();run.arrows++;notify(ninja?"Star recovered":"Arrow recovered",750);
      }
    }
  }
  function pose(nodes,dir,yaw,visible){
    if(ninja){
      arrow.setEnabled(visible&&!!(flight||state.draw));
      if(visible&&state.draw){
        arrow.position.copyFrom(nodes.get("RightHand").computeWorldMatrix(true).getTranslation());
        arrow.rotation.set(1,yaw,0);
      }
      return;
    }
    bow.setEnabled(visible);
    if(!visible){arrow.setEnabled(false);return}
    arrow.setEnabled(!!(flight||state.draw));
    if(!state.draw){
      bow.position.copyFrom(player.body.position.add(dir(0,.24,-.23)));

      // Carry diagonally across the upper back.
      bow.rotation.set(0,yaw,-.91);
      points[1].set(0,0,-.12);
    }else{
      const hand=side=>nodes.get(side+"Hand").computeWorldMatrix(true).getTranslation();
      const grip=hand("Left"),nock=hand("Right");
      bow.position.copyFrom(grip);bow.rotation.set(0,yaw,0);
      arrow.position.copyFrom(nock);arrow.lookAt(grip);
      points[1].copyFrom(V.TransformCoordinates(nock,bow.computeWorldMatrix(true).clone().invert()));
    }
    if(state.draw||string.metadata){B.MeshBuilder.CreateLines("string",{points,instance:string},scene);string.metadata=!!state.draw}
  }
  return {draw,cancel,update,pose};
}
