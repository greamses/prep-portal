import {V,range} from "./world.js";
import {fx} from "./sound.js";
const B=window.BABYLON;

// CMU Graphics Lab motion capture 02_07, retargeted offline by maze-mocap.py.
// Store signed 16-bit components and unpack each clip only once per scene.
function unpack(motion,nodes){
  const joints=motion.bones.map(name=>nodes.get(name));
  return motion.clips.map(({frames})=>frames.map(frame=>{
    const values=frame.map(n=>n/32767);
    return {edge:V.FromArray(values,values.length-3),
      rotations:joints.map((joint,i)=>[joint,B.Quaternion.FromArray(values,4*i).normalize()])};
  }));
}

// Aim each bone in its own coordinates after the Mixamo pose is evaluated.
// The inverse matrix includes the handedness and unit scale of the imported rig.
function kit(scene,player,run,state,prop,motion){
  const nodes=new Map(player.model.getDescendants().map(n=>[n.name.replace(/^.*:/,""),n]));
  const clips=unpack(motion,nodes);
  const weapon=new B.TransformNode("blade",scene),shield=new B.TransformNode("shield",scene);
  const blade=prop("sabre",weapon),axe=prop("hatchet",weapon);
  prop("hilt",weapon);prop("buckler",shield);
  const restored=[];
  const tumble=new B.TransformNode("tumble",scene);
  tumble.parent=player.body;player.model.parent=tumble;
  const rot=B.Quaternion;
  function aim(name,child,dir,blend){
    const joint=nodes.get(name),tip=nodes.get(child);
    if(!joint?.rotationQuaternion||!tip||!blend)return;
    const local=V.TransformNormal(dir,joint.computeWorldMatrix(true).clone().invert()).normalize();
    const q=joint.rotationQuaternion.clone();
    restored.push([joint,q]);
    const delta=rot.FromUnitVectorsToRef(tip.position.normalizeToNew(),local,new rot());
    rot.SlerpToRef(q,q.multiply(delta),blend,joint.rotationQuaternion);
    joint.computeWorldMatrix(true);
  }
  scene.onBeforeAnimationsObservable.add(()=>{
    // Unwind grip and aim corrections before restoring the base animation.
    while(restored.length){
      const [joint,q]=restored.pop();
      joint.rotationQuaternion.copyFrom(q);
    }
  });
  scene.onAfterAnimationsObservable.add(()=>{
    const yaw=player.body.rotation.y, f=new V(Math.sin(yaw),0,Math.cos(yaw)),r=new V(f.z,0,-f.x);
    const dir=(x,y,z)=>r.scale(x).add(f.scale(z)).add(new V(0,y,0));
    const swing=state.swing, t=swing?1-swing.left/swing.duration:0;
    const ramp=Math.min(1,t/.24,(1-t)/.24);
    const weight=ramp*ramp*(3-2*ramp);
    let edge=dir(.34,.83,.54).normalize();
    if(swing){
      const clip=clips[swing.index],frame=t*(clip.length-1);
      const a=clip[Math.floor(frame)],b=clip[Math.ceil(frame)],u=frame%1;
      for(let i=0;i<a.rotations.length;i++){
        const [joint,qa]=a.rotations[i];
        if(!joint?.rotationQuaternion)continue;
        const base=joint.rotationQuaternion.clone();
        restored.push([joint,base]);
        const target=rot.Slerp(qa,b.rotations[i][1],u);
        rot.SlerpToRef(base,target,weight,joint.rotationQuaternion);
      }
      const v=V.Lerp(a.edge,b.edge,u);
      edge=V.Lerp(edge,dir(v.x,v.y,v.z),weight).normalize();
    }
    const guard=state.block?1:0;
    tumble.rotation.x=state.roll>0?(1-state.roll/.52)*Math.PI*2:0;
    tumble.position.y=state.roll>0?-.23*Math.sin(Math.PI*state.roll/.52):0;
    const visible=run.health>0&&!state.roll&&!state.opening;
    weapon.setEnabled(visible);shield.setEnabled(visible);
    if(!visible)return;
    player.body.computeWorldMatrix(true);tumble.computeWorldMatrix(true);
    player.model.computeWorldMatrix(true);
    aim("RightArm","RightForeArm",dir(.39,-.9,.28),.72*(1-weight));
    aim("RightForeArm","RightHand",dir(.2,-.26,1),.84*(1-weight));
    aim("LeftArm","LeftForeArm",dir(-.4,-1+guard,.18+guard),(.62+.38*guard)*(1-weight));
    aim("LeftForeArm","LeftHand",dir(-.22+guard*.97,-.34+guard,1),(.66+.34*guard)*(1-weight));
    for(const [parent,hand] of [[shield,"LeftHand"],[weapon,"RightHand"]]){
      const bone=nodes.get(hand);
      if(bone){bone.computeWorldMatrix(true);parent.position.copyFrom(bone.getAbsolutePosition())}
    }
    shield.position.addInPlace(dir(-.06,0,.14));
    shield.rotation.y=yaw-(1-guard)*1.1;

    // The grip crosses the palm from the little finger to the index finger.
    // Anchor it to the animated knuckles so wrist motion cannot open a gap.
    const hand=nodes.get("RightHand"),middle=nodes.get("RightHandMiddle1");
    if(hand?.rotationQuaternion&&middle){
      const q=hand.rotationQuaternion.clone();
      restored.push([hand,q]);
      const local=V.TransformNormal(edge,hand.computeWorldMatrix(true).clone().invert()).normalize();
      hand.rotationQuaternion.copyFrom(q.multiply(rot.FromUnitVectorsToRef(V.Right(),local,new rot())));
      hand.computeWorldMatrix(true);
      middle.computeWorldMatrix(true);
      weapon.position.copyFrom(V.Lerp(hand.getAbsolutePosition(),middle.getAbsolutePosition(),.91));
      const palm=V.TransformNormal(V.Forward(),hand.getWorldMatrix()).normalize();
      weapon.position.addInPlace(palm.scale(.018));
      for(const finger of ["Index","Middle","Ring","Pinky"]){
        for(let i=1;i<=3;i++){
          const joint=nodes.get("RightHand"+finger+i);
          if(!joint?.rotationQuaternion)continue;
          restored.push([joint,joint.rotationQuaternion.clone()]);
          joint.rotationQuaternion.copyFrom(rot.RotationAxis(V.Right(),i===2?1.28:.86));
        }
      }
    }
    if(weight>0){
      const left=nodes.get("LeftHand"),elbow=nodes.get("LeftForeArm");
      // Preserve the recorded blade path. The runner's upper arms are shorter
      // than the performer's, so solve the support arm back onto the grip.
      const target=weapon.position.add(edge.scale(.115));
      for(let iteration=0;iteration<3;iteration++){
        for(const joint of [elbow,nodes.get("LeftArm")]){
          const inverse=joint.computeWorldMatrix(true).clone().invert();
          left.computeWorldMatrix(true);
          const from=V.TransformCoordinates(left.getAbsolutePosition(),inverse).normalize();
          const to=V.TransformCoordinates(target,inverse).normalize();
          const delta=rot.FromUnitVectorsToRef(from,to,new rot());
          const q=joint.rotationQuaternion.clone();
          restored.push([joint,q]);
          rot.SlerpToRef(q,q.multiply(delta),weight*.75,joint.rotationQuaternion);
        }
      }
      left.computeWorldMatrix(true);
      weapon.position.addInPlace(edge.scale(weight*.075));
      shield.position.copyFrom(V.Lerp(shield.position,
        V.Lerp(left.getAbsolutePosition(),elbow.getAbsolutePosition(),.53).add(dir(-.125,0,0)),weight));
      shield.rotation.y-=weight*.43;
    }
    weapon.rotationQuaternion=rot.FromUnitVectorsToRef(V.Up(),edge,new rot());
    axe.isVisible=run.weapon.includes("axe");
    blade.scaling.y=run.weapon==="Dagger"?.52:1;
    blade.isVisible=!axe.isVisible;
    blade.position.y=.105*(1-blade.scaling.y);
  });
}

export function combat(scene,player,run,foes,notify,prop,motion){
  const s={energy:100,roll:0,combo:0,block:false,swing:null,invincible:0,flash:0,light:0};
  kit(scene,player,run,s,prop,motion);
  let nextCombo=0,guardWindow=0,regen=0,exhausted=false;
  const spend=n=>{
    if(s.energy<n){notify("Catch your breath");return false}
    s.energy-=n;regen=.6;return true;
  };
  function hurt(amount){
    if(s.roll||s.invincible>0||run.health<=0)return;
    run.health=Math.max(0,run.health-amount);
    s.invincible=.85;s.flash=1;fx("hit");
    notify("−"+amount+" health");
  }
  function strike(e,power,stun){
    e.life-=power;e.stun=stun;e.wind=0;e.recover=.85;
    e.play("idle");fx("hit");
    if(e.life<=0){
      e.life=0;e.stun=e.boss?Infinity:6;
      e.mesh.rotation.x=-1.38;
      notify(e.boss?"The keeper has fallen":"Hunter down · six seconds to escape");
    }
  }
  function act(action,heavy=false){
    if(run.health<=0||s.roll)return;
    const e=foes.enemies.find(a=>a.awake&&!a.returning);
    if(action==="heal"){
      if(run.health>=100||!run.heals){notify(run.heals?"Health is full":"No medicine");return}
      run.heals--;run.health=Math.min(100,run.health+45);fx("loot");return;
    }
    if(action==="light"){
      if(!run.lantern||s.light>0){notify(!run.lantern?"Find the holy lantern":"Lantern recharging");return}
      if(e&&e.life>0&&range(e.mesh.position,player.body.position)<7){
        strike(e,8,3);s.light=16;fx("clang");notify("Blinded");
      }else notify("No hunter nearby");
      return;
    }
    if(action==="roll"&&canDefend())s.swing=null;
    if(s.swing)return;
    if(action==="roll"&&spend(25)){s.roll=.52;s.block=false;fx("slash")}
    if(action==="bow"){
      if(!run.bow||!run.arrows){notify(run.bow?"Quiver empty":"Find the bow");return}
      if(!e||!e.life||!foes.inReach(e,player.body.position,7)){notify("No clear shot");return}
      run.arrows--;strike(e,40,.8);fx("slash");return;
    }
    if(action==="hit"&&spend(heavy?29:12)){
      s.combo=nextCombo>0?s.combo%3+1:1;
      const index=heavy?2:s.combo-1;
      const duration=heavy?.89:index===2?.83:.64;
      s.swing={index,impact:motion.clips[index].impact,heavy,duration,left:duration,landed:false};nextCombo=duration+.52;
    }
  }
  // Keep the strike committed until the cutting edge clears its target.
  function canDefend(){
    return s.swing?.landed&&s.swing.left<=s.swing.duration*.27;
  }
  function tick(input,dt,protectedNow){
    const pos=player.body.position;
    for(const key of ["roll","flash","invincible","light"])s[key]=Math.max(0,s[key]-dt);
    nextCombo-=dt;guardWindow-=dt;regen-=dt;
    if(regen<=0&&!s.block)s.energy=Math.min(100,s.energy+dt*19);
    if(s.energy<1)exhausted=true;
    if(s.energy>20)exhausted=false;
    if(input.block&&canDefend())s.swing=null;
    const block=input.block&&!s.roll&&!s.swing&&!exhausted;
    if(block&&!s.block)guardWindow=.26;
    s.block=block;
    if(block)s.energy=Math.max(0,s.energy-3*dt);
    if(s.roll){
      if(Math.hypot(input.x,input.y)<.1)input.y=1;
      input.speed=6.4;
    }else if(s.swing)input.speed=0;
    else if(block)input.speed=1.55;
    else if(exhausted)input.speed=3.35;
    else if(input.run||input.stickMag>.85){
      if(Math.hypot(input.x,input.y)>.1){s.energy=Math.max(0,s.energy-12*dt);regen=.45}
    }
    const e=foes.enemies.find(a=>a.awake&&!a.returning),dist=e?range(e.mesh.position,pos):Infinity;
    if(e&&(block||s.swing)&&dist<3)input.face=Math.atan2(e.mesh.position.x-pos.x,e.mesh.position.z-pos.z);
    const travel=player.update(input,dt*60);
    if(s.swing){
      const a=s.swing;a.left-=dt;
      if(!a.sound&&a.left<a.duration*.64){a.sound=true;fx("slash")}
      if(!a.landed&&a.left<=a.duration*(1-a.impact)){
        a.landed=true;
        const yaw=player.body.rotation.y;
        const ahead=e&&(e.mesh.position.x-pos.x)*Math.sin(yaw)+(e.mesh.position.z-pos.z)*Math.cos(yaw);
        if(e&&e.life>0&&ahead>=dist*.4&&foes.inReach(e,pos,run.weapon==="Dagger"?1.65:2.1)){
          const damage=run.weapon==="Dagger"?18:run.weapon.includes("axe")?33:26;
          strike(e,damage*(a.heavy?2:1)+(s.combo===3?12:0),a.heavy?.85:.24);
        }
      }
      if(a.left<=0)s.swing=null;
    }
    if(e){
      e.recover-=dt;
      if(e.stun>0){
        e.stun-=dt;
        if(e.stun<=0&&!e.life){e.life=e.max;e.mesh.rotation.x=0;e.recover=1}
      }else if(e.wind>0){
        e.wind-=dt;
        if(e.wind<=0){
          e.recover=e.boss?.8:1.25;
          if(!protectedNow&&foes.inReach(e,pos,e.reach+.35)){
            if(s.block&&guardWindow>0){strike(e,28,1.65);notify("Parry");fx("clang")}
            else if(s.block&&s.energy>=16){spend(16);fx("clang")}
            else hurt(e.power);
          }
        }
      }else if(!protectedNow&&e.recover<=0&&foes.inReach(e,pos,e.reach)){
        e.wind=e.warning;e.mesh.rotation.y=Math.atan2(pos.x-e.mesh.position.x,pos.z-e.mesh.position.z);
        e.play("bite",1.3);fx("warn");
      }
    }
    return {travel,dist,e};
  }
  return {s,hurt,tick,act};
}
