import {V,material,range,point} from "./world.js";
import {fx} from "./sound.js";
const B=window.BABYLON;
const {PI,sin,cos}=Math;
function sculpt(scene){
  const node=(parent,x,y,z)=>{
    const m=new B.TransformNode("joint",scene);m.parent=parent;m.position.set(x,y,z);return m;
  };
  function shell(parent,mat,x,y,z,w,h,d){
    const m=B.MeshBuilder.CreateSphere("carapace",{diameterX:w,diameterY:h,diameterZ:d,segments:8},scene);
    m.material=mat;m.parent=parent;m.position.set(x,y,z);m.isPickable=false;
    return m;
  }
  function curve(parent,mat,points,radii){
    const path=B.Curve3.CreateCatmullRomSpline(points.map(p=>new V(...p)),4,false).getPoints();
    const m=B.MeshBuilder.CreateTube("spine",{path,radiusFunction:i=>{
      const a=i*(radii.length-1)/(path.length-1),j=Math.min(Math.floor(a),radii.length-2);
      return radii[j]+(radii[j+1]-radii[j])*(a-j);
    },tessellation:8,cap:B.Mesh.CAP_ALL},scene);
    m.material=mat;m.parent=parent;m.isPickable=false;
    return m;
  }
  return {node,shell,curve};
}

export function scorpion(scene){
  const {node,shell,curve}=sculpt(scene);
  const root=node(null,0,0,0),body=node(root,0,.5,0);
  const scale=material(scene,"obsidian","#372231",.11),rim=material(scene,"bronze chitin","#a44c25",.16);
  const bone=material(scene,"venom","#efbd77",.22),eyes=material(scene,"embers","#ff6923",1.45);
  scale.specularColor=new B.Color3(.76,.46,.37);scale.specularPower=35;
  scale.bumpTexture=scene.getMaterialByName("wall").bumpTexture;
  const legs=[],claws=[];
  for(let i=0;i<7;i++){
    const z=.36-i*.18,r=1-.012*i*i;
    shell(body,rim,0,0,z-.04,1.09*r,.61*r,.37);
    shell(body,scale,0,.04,z,1.14*r,.62*r,.39);
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const out=.41-j*.27,leg=node(body,.34*s,-.04,.38-j*.3);
      curve(leg,scale,[[0,0,0],[s*.32,.08,out*.5],[s*.68,.24,out],[s*.88,-.18,out*1.45],[s*.97,-.48,out*1.7]],[.115,.13,.078,.05,.009]);
      shell(leg,rim,s*.68,.24,out,.19,.19,.19);legs.push({leg,phase:PI*(j+(s===1?1:0))});
    }
    const arm=node(body,s*.37,.02,.5);
    curve(arm,rim,[[0,0,0],[s*.35,-.09,.12],[s*.53,.03,.51]],[.17,.135,.17]);
    shell(arm,scale,s*.52,.06,.62,.52,.44,.74);
    curve(arm,rim,[[s*.66,0,.7],[s*.74,.07,1.02],[s*.54,.09,1.3]],[.18,.109,.008]);
    const thumb=node(arm,.36*s,.08,.79);
    curve(thumb,scale,[[0,0,0],[-.12*s,.03,.27],[.04*s,0,.5]],[.125,.08,.008]);
    claws.push({arm,thumb,s});
    for(let j=0;j<3;j++)shell(body,eyes,s*(.09+j*.08),.22-j*.032,.47+j*.005,.066,.07,.08);
    curve(body,bone,[[.12*s,0,.48],[s*.14,-.13,.68],[s*.05,-.17,.75]],[.073,.06,.002]);
  }
  const tail=node(body,0,0,-.81);
  let parent=tail;
  const joints=[];
  for(let i=0;i<6;i++){
    const joint=node(parent,0,i?.385:0,0);
    joint.rotation.x=i===0?-.64:.44;
    const r=.34-.013*i;
    shell(joint,rim,0,.02,0,r,r*.82,r);
    shell(joint,scale,0,.2,0,r*1.18,.43,r*1.17);
    joints.push(joint);parent=joint;
  }
  shell(parent,rim,0,.54,0,.41,.55,.4);
  curve(parent,bone,[[0,.63,0],[0,.86,.12],[0,.93,.49]],[.16,.09,.003]);
  let motion="idle",time=0,bite=0;
  const tick=scene.onBeforeRenderObservable.add(()=>{
    if(!root.isEnabled())return;
    const dt=Math.min(.06,scene.getEngine().getDeltaTime()/1000);
    time+=dt*(motion==="run"?11:2);
    bite=Math.max(0,bite-dt);
    const jab=sin(PI*bite/.46)**3;
    body.position.y=.5+.025*sin(time*2);
    legs.forEach(({leg,phase})=>{
      leg.rotation.y=motion==="run"?.26*sin(time+phase):0;
      leg.position.y=-.04+(motion==="run"?.21*Math.max(0,cos(time+phase)):0);
    });
    for(const {arm,thumb,s} of claws){
      arm.rotation.y=-s*(.09+.35*jab);arm.position.z=.5+.34*jab;
      thumb.rotation.y=s*(.16+.13*sin(time)+.35*jab);
    }
    tail.rotation.z=.12*sin(time*.6);
    joints[0].rotation.x=-.64+.13*sin(time)+1.08*jab;
  });
  root.onDisposeObservable.addOnce(()=>scene.onBeforeRenderObservable.remove(tick));
  return {root,footOffset:0,groups:{},kind:{name:"Emperor scorpion",pace:1.32,reach:1.3,scorpion:true},
    play(name){motion=name;if(name==="bite")bite=.46}};
}

export const gazeGate=4;
export function medusa(world){
  const {scene,gates,path,hero}=world;
  const g=gates[gazeGate],before=point(path[g.pathIndex]);
  const dir=point(path[g.pathIndex+1]).subtract(before).normalize(),right=new V(dir.z,0,-dir.x);
  const {node,shell,curve}=sculpt(scene);
  const root=node(null,0,0,0),rig=hero.copy();
  root.position.copyFrom(before).addInPlace(dir.scale(.98)).addInPlace(right.scale(1.29));
  root.rotation.y=Math.atan2(-dir.x,-dir.z);
  rig.root.parent=root;rig.root.position.y=-rig.footOffset;
  for(const part of rig.root.getChildMeshes()){
    if(/sword/i.test(part.name))part.setEnabled(false);
    part.renderOverlay=true;part.overlayColor=new B.Color3(.1,.37,.22);part.overlayAlpha=.46;
  }
  const green=material(scene,"viper","#3b7451",.25),gold=material(scene,"gorgon","#d6ab42",.24);
  const glow=material(scene,"gaze","#a3ff6a",1.2);
  const hair=node(root,0,1.53,0);
  const head=rig.root.getDescendants().find(n=>n.name.endsWith(":Head"));
  for(let i=0;i<11;i++){
    const a=2*PI*i/11,x=cos(a),z=sin(a),h=.36+.17*sin(7*a);
    curve(hair,i%3?green:gold,[[0,.04,0],[.19*x,.2,.2*z],[.35*x,h,.33*z],[.41*x,h-.09,.4*z]],[.065,.052,.038,.044]);
    shell(hair,green,.41*x,h-.09,.4*z,.127,.11,.16);
    shell(hair,glow,.41*x,h-.075,.4*z+.073,.047,.032,.022);
  }
  green.bumpTexture=scene.getMaterialByName("wall").bumpTexture;
  green.specularColor=new B.Color3(.47,.68,.33);
  const coils=Array.from({length:77},(_,i)=>{
    const a=i*PI/10,r=.49-i*.004;
    return [cos(a)*r,.115+.0081*i+.036*sin(a*2.2),sin(a)*r];
  });
  curve(root,green,coils,[.015,.11,.132,.15,.143,.109]);
  const inside=p=>Math.abs(p.x-before.x)<2&&Math.abs(p.z-before.z)<2;
  const light=new B.PointLight("serpents",root.position.add(new V(0,1.74,0)),scene);
  light.diffuse=new B.Color3(.35,1,.48);light.range=4;
  let left=0,started=false,escaped=false;
  function tick(p,dt){
    if(escaped)return;
    const offset=p.subtract(before);
    if(g.passable&&V.Dot(offset,dir)>2.15&&Math.abs(V.Dot(offset,right))<1.95){
      root.setEnabled(false);light.setEnabled(false);escaped=true;return "escaped";
    }
    const near=range(before,p)<22;
    root.setEnabled(near);light.setEnabled(near);
    if(!started&&inside(p)){
      started=true;left=65;fx("warn");
    }
    if(!started)return;
    left=Math.max(0,left-dt);
    if(head){
      const local=V.TransformCoordinates(head.computeWorldMatrix(true).getTranslation(),root.computeWorldMatrix(true).clone().invert());
      hair.position.copyFrom(local);hair.position.y+=.16;
    }
    hair.rotation.y=.14*sin(left*2);
    root.rotation.y=Math.atan2(p.x-root.position.x,p.z-root.position.z)+PI*Math.min(1,left/8);
    light.intensity=1.7+sin(left*3)*.45+(left<8?2:0);
    if(left<=0)return "seen";
  }
  return {tick,get remaining(){return started&&!escaped?Math.ceil(left):null}};
}
