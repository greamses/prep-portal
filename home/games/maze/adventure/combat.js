import {archery} from "./archery.js";
import {V,range} from "./world.js";
import {fx} from "./sound.js";
const B=window.BABYLON;

// CMU Graphics Lab motion capture 14_01, retargeted offline by maze-mocap.py.
// Store signed 16-bit components and unpack each clip only once per scene.
function unpack(motion,nodes){
  const joints=motion.bones.map(name=>nodes.get(name));
  return motion.clips.map(({frames})=>frames.map(frame=>{
    const values=frame.map(n=>n/32767);
    return {
      rotations:joints.map((joint,i)=>[joint,B.Quaternion.FromArray(values,4*i).normalize()])};
  }));
}

// Aim each bone in its own coordinates after the Mixamo pose is evaluated.
// The inverse matrix includes the handedness and unit scale of the imported rig.
function kit(scene,player,run,state,bow,motion,groups){
  const nodes=new Map(player.model.getDescendants().map(n=>[n.name.replace(/^.*:/,""),n]));
  const clips=motion?unpack(motion,nodes):null;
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
      const [joint,q,position]=restored.pop();
      (position?joint.position:joint.rotationQuaternion).copyFrom(q);
    }
  });
  scene.onAfterAnimationsObservable.add(()=>{
    const yaw=player.body.rotation.y, f=new V(Math.sin(yaw),0,Math.cos(yaw)),r=new V(f.z,0,-f.x);
    const dir=(x,y,z)=>r.scale(x).add(f.scale(z)).add(new V(0,y,0));
    const swing=state.swing, t=swing?1-swing.left/swing.duration:0;
    const ramp=Math.min(1,t/.24,(1-t)/.24);
    const weight=ramp*ramp*(3-2*ramp);

    if(swing&&run.hero==="Maria"){
      // Blend a complete sampled pose. The blade is already skinned to Maria's hand.
      const segment=[[groups.attack,.02,.83],[groups.slash,.16,.53],[groups.slash,.48,.94]][swing.index];
      const [group,start,end]=segment;
      const frame=group.from+(group.to-group.from)*(start+t*(end-start));
      for(const {target,animation} of group.targetedAnimations){
        if(animation.targetProperty==="position"){
          const from=target.position.clone();restored.push([target,from,true]);
          target.position.y+=(animation.evaluate(frame).y-from.y)*weight;continue;
        }
        if(!target.rotationQuaternion||animation.targetProperty!=="rotationQuaternion")continue;
        const base=target.rotationQuaternion.clone();restored.push([target,base]);
        rot.SlerpToRef(base,animation.evaluate(frame),weight,target.rotationQuaternion);
      }
    }else if(swing){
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

    }
    const guard=state.block?1:0;
    tumble.rotation.x=state.roll>0?(1-state.roll/.52)*Math.PI*2:0;
    tumble.position.y=state.roll>0?-.23*Math.sin(Math.PI*state.roll/.52):0;
    if(state.fall){
      const {type,time}=state.fall;
      const bend=(name,axis,angle)=>{
        const joint=nodes.get(name);
        if(!joint?.rotationQuaternion)return;
        const base=joint.rotationQuaternion.clone();restored.push([joint,base]);
        joint.rotationQuaternion.copyFrom(base.multiply(rot.RotationAxis(axis,angle)));
      };
      const x=V.Right(),z=V.Forward(),y=V.Up();
      const shock=Math.sin(Math.min(1,time/.48)*Math.PI),side=Math.min(1,time/.87);
      if(type==="crush"){
        const snap=delay=>Math.min(1,Math.max(0,(time-delay)*12));
        bend("LeftLeg",x,1.48*snap(.02));bend("RightUpLeg",z,-.97*snap(.09));
        bend("RightArm",y,-1.42*snap(.16));bend("LeftForeArm",z,1.88*snap(.22));
        bend("Spine",y,.57*snap(.27));bend("Neck",z,-.52*snap(.32));
      }else if(type==="sand"||type==="pit"){
        for(const [name,sign] of [["Left",-1],["Right",1]]){
          const thrash=Math.sin(10*time+sign*1.4);
          aim(name+"Arm",name+"ForeArm",dir(sign*.58,.52+.5*thrash,.32),1);
          aim(name+"ForeArm",name+"Hand",dir(sign*.25,1,.45*thrash),1);
          bend(name+"UpLeg",x,.48*thrash);
        }
        bend("Spine",z,.16*Math.sin(8*time));
      }else if(type==="sting"){
        bend("Spine",x,-.68*shock);bend("Neck",x,-.41*shock);
        bend("RightForeArm",z,1.36*side);bend("LeftArm",x,.35*Math.sin(28*time)*(1-side));
      }else if(type==="pierced"){
        bend("Spine",x,.86*shock);bend("Head",z,.5*side);
        bend("LeftArm",x,-1.34*shock);bend("RightArm",x,-1.34*shock);
      }else if(type==="twist"){
        bend("Spine",y,-1.07*side);bend("LeftLeg",x,1.2*side);bend("RightArm",z,.75*side);
      }
    }
    const visible=run.health>0&&!state.roll&&!state.opening;
    if(!visible){bow.pose(nodes,dir,yaw,false);return}
    player.body.computeWorldMatrix(true);tumble.computeWorldMatrix(true);
    player.model.computeWorldMatrix(true);
    if(state.climb){
      for(const [side,sign] of [["Right",1],["Left",-1]]){
        const reach=sign*Math.sin(state.climb.phase),lift=sign*Math.cos(state.climb.phase);
        aim(side+"Arm",side+"ForeArm",dir(.36*sign+.5*reach,.35+.46*lift,.65),1);
        aim(side+"ForeArm",side+"Hand",dir(.4*reach,.8,.52),1);
        aim(side+"UpLeg",side+"Leg",dir(.5*sign-.35*reach,-.58-.25*lift,.68),1);
        aim(side+"Leg",side+"Foot",dir(.24*reach,-.94,-.22),1);
      }
      bow.pose(nodes,dir,yaw,false);return;
    }
    if(run.hero==="Ninja"&&(state.draw||state.throwTime>0)){
      const follow=state.draw?0:1-state.throwTime/.26;
      aim("RightArm","RightForeArm",dir(.84,.23,-.38+2*follow),1);
      aim("RightForeArm","RightHand",dir(-.38,.88-1.1*follow,.31+follow),1);
      aim("LeftArm","LeftForeArm",dir(-.6,-.13,.84),1);
    }else if(state.draw){
      const pull=Math.min(1,state.draw.time/.55);
      aim("LeftArm","LeftForeArm",dir(.18,.05,1),1);
      aim("LeftForeArm","LeftHand",dir(.14,-.14,1),1);
      aim("RightArm","RightForeArm",dir(.85,.14,.7-1.3*pull),1);
      aim("RightForeArm","RightHand",dir(-1,.16,1.3-.72*pull),1);
    }else if(swing?run.hero!=="Maria":guard||!["Ninja","Maria"].includes(run.hero)){
      for(const [side,sign] of [["Right",1],["Left",-1]]){
        const up=guard||swing;
        aim(side+"Arm",side+"ForeArm",dir(sign*.34,-1,up?.58:.12),(up?.96:.3)*(1-weight));
        aim(side+"ForeArm",side+"Hand",dir(-sign*.46,up?1:-.64,up?.6:1),(up?.97:.42)*(1-weight));
        if(!up)continue;
        for(const finger of ["Index","Middle","Ring","Pinky"]){
          for(let i=1;i<=3;i++){
            const joint=nodes.get(side+"Hand"+finger+i);
            if(!joint?.rotationQuaternion)continue;
            restored.push([joint,joint.rotationQuaternion.clone()]);
            joint.rotationQuaternion.copyFrom(rot.RotationAxis(V.Right(),i===2?1.45:1.12));
          }
        }
      }
    }
    if(state.jump&&run.hero==="Ninja"){
      const k=1-state.jump/.79;
      tumble.rotation.x=Math.PI*2*k*k*(3-2*k);
    }
    if(state.jump){
      const bend=Math.sin(Math.PI*state.jump/.79);
      aim("RightUpLeg","RightLeg",dir(.06,-.45,1),bend*.87);
      aim("RightLeg","RightFoot",dir(0,-1,-.78),bend);
      aim("LeftLeg","LeftFoot",dir(0,-.65,-1),bend);
    }
    bow.pose(nodes,dir,yaw,true);
  });
}

export function combat(scene,player,run,foes,notify,motion,groups){
  const sword=run.hero==="Maria",ninja=run.hero==="Ninja";
  const s={energy:100,jump:0,roll:0,combo:0,block:false,swing:null,invincible:0,flash:0,light:0};
  const bow=run.bow?archery(scene,player,run,s,notify,strike):{draw(){},pose(){},update(){},cancel(){}};
  kit(scene,player,run,s,bow,motion,groups);
  let nextCombo=0,guardWindow=0,regen=0,exhausted=false;
  const spend=n=>{
    if(s.energy<n){notify("Catch your breath");return false}
    s.energy-=n;regen=.6;return true;
  };
  function hurt(amount){
    if(s.roll||s.invincible>0||run.health<=0)return;
    run.health=Math.max(0,run.health-amount);
    scene.spill(player.body.position,.74);
    s.invincible=.85;s.flash=1;fx("hit");
    notify("−"+amount+" health");
  }
  function strike(e,power,stun){
    scene.spill(e.mesh.position,e.life<=power?1.56:.85);
    e.life-=power;e.stun=e.kind.scorpion?Math.min(stun,.32):stun;e.wind=0;e.recover=e.kind.scorpion?.32:.85;
    e.play("idle");fx("hit");
    if(e.life<=0){
      e.life=0;e.stun=Infinity;e.awake=false;e.dead=true;
      if(e.kind.scorpion){e.mesh.scaling.y=.38;e.mesh.rotation.z=.19}
      else e.mesh.rotation.x=-1.38;
      notify(e.boss?"The keeper has fallen":"Hunter defeated");
    }
  }
  function act(action,heavy=false){
    if(run.health<=0||s.roll||s.jump||s.climb)return;
    if(action==="jump"){
      if(!s.swing&&spend(14)){bow.cancel();s.jump=.79;s.block=false;fx("slash")}
      return;
    }
    const e=foes.enemies.find(a=>a.awake&&!a.returning);
    if(action==="heal"){
      if(run.health>=100||!run.heals){notify(run.heals?"Health is full":"No medicine");return}
      run.heals--;run.health=Math.min(100,run.health+(run.bow?45:65));fx("loot");return;
    }
    if(action==="light"){
      if(!run.lantern||s.light>0){notify(!run.lantern?"Find the holy lantern":"Lantern recharging");return}
      if(e&&e.life>0&&range(e.mesh.position,player.body.position)<7){
        strike(e,8,3);s.light=16;fx("clang");notify("Blinded");
      }else notify("No hunter nearby");
      return;
    }
    if(action==="cancel"){bow.cancel();return}
    if(action==="loose"){if(s.draw)s.draw.release=true;return}
    if(action==="roll"&&canDefend())s.swing=null;
    if(action==="hit"&&s.swing&&s.swing.left<=s.swing.duration*.7)s.swing.queued={heavy};
    if(action==="roll"||action==="hit")bow.cancel();
    if(s.swing)return;
    if(action==="roll"&&spend(ninja?16:25)){s.roll=.52;s.block=false;fx("slash")}
    if(action==="bow"){bow.draw(e);return}
    if(action==="hit"&&spend(heavy?29:12)){
      s.combo=nextCombo>0?s.combo%3+1:1;
      const index=heavy?2:s.combo-1;
      const duration=sword?[.76,.84,1.03][index]:heavy?.67:index===2?.59:.43;
      s.swing={index,impact:sword?[.55,.55,.44][index]:motion.clips[index].impact,heavy,duration,left:duration,landed:false};nextCombo=duration+.52;
    }
  }
  // Keep the strike committed until the cutting edge clears its target.
  function canDefend(){
    return s.swing?.landed&&s.swing.left<=s.swing.duration*.27;
  }
  function tick(input,dt,protectedNow){
    const pos=player.body.position;
    s.jump=Math.max(0,s.jump-dt);
    const air=s.jump/.79;
    pos.y=.9+4.8*air*(1-air);
    for(const key of ["roll","flash","invincible","light"])s[key]=Math.max(0,s[key]-dt);
    nextCombo-=dt;guardWindow-=dt;regen-=dt;
    if(regen<=0&&!s.block)s.energy=Math.min(100,s.energy+dt*19);
    if(s.energy<1)exhausted=true;
    if(s.energy>20)exhausted=false;
    if(input.block&&canDefend())s.swing=null;
    if(input.block)bow.cancel();
    const block=input.block&&!s.climb&&!s.roll&&!s.swing&&!exhausted;
    if(block&&!s.block)guardWindow=.26;
    s.block=block;
    if(block)s.energy=Math.max(0,s.energy-3*dt);
    if(s.jump)input.speed=ninja?6.5:5.6;
    else if(s.roll){
      if(Math.hypot(input.x,input.y)<.1)input.y=1;
      input.speed=ninja?8.7:6.4;
    }else if(s.swing)input.speed=0;
    else if(block||s.draw)input.speed=1.55;
    else if(exhausted)input.speed=3.35;
    else if(input.run||input.stickMag>.85){
      if(Math.hypot(input.x,input.y)>.1){s.energy=Math.max(0,s.energy-12*dt);regen=.45}
    }
    const e=foes.enemies.find(a=>a.awake&&!a.returning),dist=e?range(e.mesh.position,pos):Infinity;
    if(e&&(s.draw||((block||s.swing)&&dist<3)))input.face=Math.atan2(e.mesh.position.x-pos.x,e.mesh.position.z-pos.z);
    if(s.draw)input.aim=input.face;
    const travel=s.climb?s.climb.move(input,dt):player.update(input,dt*60);
    bow.update(e,dt);
    if(s.swing){
      const a=s.swing;a.left-=dt;
      if(!a.sound&&a.left<a.duration*.64){a.sound=true;fx("slash")}
      if(!a.landed&&a.left<=a.duration*(1-a.impact)){
        a.landed=true;
        const yaw=player.body.rotation.y;
        const ahead=e&&(e.mesh.position.x-pos.x)*Math.sin(yaw)+(e.mesh.position.z-pos.z)*Math.cos(yaw);
        if(e&&e.life>0&&ahead>=dist*.4&&foes.inReach(e,pos,sword?2.48:1.72)){
          const damage=(sword?[37,42,51]:run.bow?[18,23,27]:[26,32,39])[s.combo-1];
          strike(e,damage*(a.heavy?2:1)+(s.combo===3?12:0),a.heavy?.85:.24);
        }
      }
      if(a.left<=0){
        s.swing=null;
        if(a.queued)act("hit",a.queued.heavy);
      }
    }
    if(e){
      e.recover-=dt;
      if(e.stun>0){
        e.stun-=dt;

      }else if(e.wind>0){
        e.wind-=dt;
        if(e.wind<=0){
          e.recover=e.kind.scorpion?.58:e.boss?.8:1.25;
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
  return {s,hurt,tick,act,cancelDraw:bow.cancel};
}
