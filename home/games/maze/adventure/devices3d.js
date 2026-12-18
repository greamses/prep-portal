// Gate devices as small real-time 3D scenes (Babylon.js, already loaded by
// the game). PBR brass/bronze lit by a lantern spot over a normal-mapped
// stone wall, with soft shadows and a little look-around. One canvas stays
// mounted for the whole puzzle; puzzles.js feeds it state on every render.
//
// Gates without a 3D build (or no WebGL) fall back to the SVG devices.
const scan=f=>new URL("./scans/"+f,import.meta.url).href;
const romans=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
const dirs=["↑","→","↓","←"];

// Accessible twins of the 3D controls (keyboard / screen readers / tests).
export const controls3d={
  clock:s=>[{i:0,v:s.clock.display,label:"Hour forward"},{i:1,v:s.clock.display,label:"Minutes forward"}],
  gears:s=>[0,1,2,3].map(i=>({i,v:dirs[s.wheels[i]%4],label:"Turn gear "+(i+1)})),
  scales:s=>s.weights.map((w,i)=>({i,v:w,label:(s.selected.includes(i)?"Remove ":"Place ")+w+" ounce weight"}))
};
export const has3d=kind=>!!(window.BABYLON&&controls3d[kind]&&webgl());
let gl;
function webgl(){
  if(gl===undefined){try{gl=!!document.createElement("canvas").getContext("webgl2")}catch{gl=false}}
  return gl;
}

export function mount3d(kind,pick){
  const B=window.BABYLON;
  const canvas=document.createElement("canvas");
  canvas.className="rig3d";canvas.setAttribute("aria-hidden","true");
  const engine=new B.Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true,alpha:true},true);
  engine.setHardwareScalingLevel(1/Math.min(devicePixelRatio||1,2));
  const scene=new B.Scene(engine);
  scene.clearColor=new B.Color4(0,0,0,0);
  scene.environmentTexture=new B.EquiRectangularCubeTexture(scan("spruit_sunrise.jpg"),scene,256);
  scene.environmentIntensity=.55;
  scene.imageProcessingConfiguration.toneMappingEnabled=true;
  scene.imageProcessingConfiguration.vignetteEnabled=true;
  scene.imageProcessingConfiguration.vignetteWeight=2.2;
  scene.imageProcessingConfiguration.vignetteColor=new B.Color4(0,0,0,0);
  scene.imageProcessingConfiguration.exposure=1.1;

  const cam=new B.ArcRotateCamera("cam",-Math.PI/2,Math.PI/2-.08,9,new B.Vector3(0,0,0),scene);
  cam.fov=.5;cam.minZ=.1;
  cam.lowerAlphaLimit=-Math.PI/2-.32;cam.upperAlphaLimit=-Math.PI/2+.32;
  cam.lowerBetaLimit=Math.PI/2-.32;cam.upperBetaLimit=Math.PI/2+.12;
  cam.lowerRadiusLimit=cam.upperRadiusLimit=cam.radius;
  cam.panningSensibility=0;cam.angularSensibilityX=cam.angularSensibilityY=2600;
  cam.attachControl(canvas,true);
  cam.inputs.removeByType("ArcRotateCameraMouseWheelInput");
  cam.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");

  // Light: a warm lantern spot from the upper left, a cool fill, and an ambient.
  new B.HemisphericLight("amb",new B.Vector3(0,1,-.3),scene).intensity=.28;
  const spot=new B.SpotLight("lantern",new B.Vector3(-4.5,5,-6),new B.Vector3(.5,-.55,1),1.1,6,scene);
  spot.diffuse=new B.Color3(1,.78,.5);spot.intensity=260;spot.range=30;
  spot.shadowMinZ=1;spot.shadowMaxZ=30;
  const fill=new B.PointLight("fill",new B.Vector3(5,1,-5),scene);
  fill.diffuse=new B.Color3(.55,.65,.85);fill.intensity=18;
  const shadows=new B.ShadowGenerator(1024,spot);
  shadows.useBlurExponentialShadowMap=true;shadows.blurKernel=24;shadows.depthScale=60;shadows.darkness=.25;

  const M=materials(B,scene);
  // Stone wall behind the device, normal-mapped so the lantern rakes across it.
  const wall=B.MeshBuilder.CreatePlane("wall",{width:22,height:13},scene);
  wall.position.z=1.2;wall.isPickable=false;wall.receiveShadows=true;
  const stone=new B.PBRMaterial("stone",scene);
  stone.albedoTexture=new B.Texture(scan("old_stone_wall_diff.jpg"),scene);
  stone.bumpTexture=new B.Texture(scan("old_stone_wall_nor_gl.jpg"),scene);
  for(const t of [stone.albedoTexture,stone.bumpTexture]){t.uScale=5;t.vScale=3}
  stone.metallic=0;stone.roughness=.95;stone.albedoColor=new B.Color3(.55,.5,.45);stone.environmentIntensity=.25;
  wall.material=stone;

  const kit={B,scene,M,shadows,cast:m=>{shadows.addShadowCaster(m,true);m.receiveShadows=true;return m},label:(t,w,h,o)=>label(B,scene,t,w,h,o)};
  const build={clock,gears,scales}[kind](kit);
  if(build.camera?.beta)cam.beta=build.camera.beta;
  // Frame the whole device (never the wall) for the canvas' current aspect.
  function frame(){
    let min=new B.Vector3(1e9,1e9,1e9),max=min.scale(-1);
    for(const m of scene.meshes){
      if(m===wall||!m.isEnabled()||!m.getTotalVertices())continue;
      m.computeWorldMatrix(true);const bb=m.getBoundingInfo().boundingBox;
      min=B.Vector3.Minimize(min,bb.minimumWorld);max=B.Vector3.Maximize(max,bb.maximumWorld);
    }
    if(min.x>max.x)return;
    const size=max.subtract(min),aspect=engine.getAspectRatio(cam)||1.4,t=Math.tan(cam.fov/2);
    cam.target=min.add(max).scale(.5);
    cam.radius=Math.max(size.y/(2*t),size.x/(2*t*aspect))*1.04+size.z*.5;
    cam.lowerRadiusLimit=cam.upperRadiusLimit=cam.radius;
  }
  scene.executeWhenReady(frame);

  scene.onPointerObservable.add(pi=>{
    if(pi.type===B.PointerEventTypes.POINTERMOVE){
      const hit=scene.pick(scene.pointerX,scene.pointerY,m=>m.metadata?.i!=null);
      canvas.style.cursor=hit?.hit?"pointer":"grab";
    }
    if(pi.type!==B.PointerEventTypes.POINTERTAP)return;
    const hit=scene.pick(scene.pointerX,scene.pointerY,m=>m.metadata?.i!=null);
    if(hit?.hit)pick(hit.pickedMesh.metadata.i);
  });
  let t0=performance.now();
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now(),dt=Math.min(.05,(now-t0)/1000);t0=now;
    build.tick?.(dt,now/1000);
  });
  engine.runRenderLoop(()=>scene.render());
  const fit=new ResizeObserver(()=>{engine.resize();frame()});fit.observe(canvas);
  return {
    canvas,
    update:s=>build.update(s),
    dispose(){fit.disconnect();engine.stopRenderLoop();scene.dispose();engine.dispose();canvas.remove()}
  };
}

function materials(B,scene){
  const pbr=(name,c,metal,rough,env=1)=>{const m=new B.PBRMaterial(name,scene);m.albedoColor=B.Color3.FromHexString(c);m.metallic=metal;m.roughness=rough;m.environmentIntensity=env;return m};
  const grime=new B.Texture(scan("rusty_metal_02_diff.jpg"),scene);
  const brass=pbr("brass","#c99a48",1,.32);
  const oldBrass=pbr("oldBrass","#a77a35",1,.48);oldBrass.albedoTexture=grime;oldBrass.albedoColor=B.Color3.FromHexString("#d9a85a");
  const bronze=pbr("bronze","#8a5a30",1,.42);
  const iron=pbr("iron","#4a4d52",1,.6);iron.albedoTexture=grime;
  const black=pbr("blued","#16120e",.9,.35);
  const red=pbr("enamel","#9a1c12",0,.35);
  const wood=pbr("wood","#ffffff",0,.62,.5);
  wood.albedoTexture=new B.Texture(scan("brown_planks_03_diff.jpg"),scene);wood.albedoColor=new B.Color3(.55,.42,.32);
  const glass=pbr("glass","#ffffff",0,.04);glass.alpha=.12;glass.environmentIntensity=1.4;
  const plate=pbr("plate","#e2bd72",.35,.38,.8);
  return {brass,oldBrass,bronze,iron,black,red,wood,glass,plate,pbr};
}

// A flat plane carrying canvas-drawn text or art (engraved plaques, dials).
function label(B,scene,draw,w,h,{res=512,alpha=true,mat}={}){
  const plane=B.MeshBuilder.CreatePlane("label",{width:w,height:h},scene);
  const tex=new B.DynamicTexture("labelTex",{width:res,height:Math.round(res*h/w)},scene,true);
  tex.hasAlpha=alpha;
  const m=mat||new B.PBRMaterial("labelMat",scene);
  m.albedoTexture=tex;m.useAlphaFromAlbedoTexture=alpha;m.metallic??=0;
  if(!mat){m.metallic=0;m.roughness=.7}
  plane.material=m;plane.isPickable=false;
  const paint=d=>{const c=tex.getContext();c.clearRect(0,0,tex.getSize().width,tex.getSize().height);(d||draw)(c,tex.getSize().width,tex.getSize().height);tex.update()};
  paint();
  return {plane,paint};
}
const engraved=(text,size=.6,color="#160b03")=>(c,w,h)=>{
  c.font="700 "+Math.round(h*size)+"px Georgia, serif";c.textAlign="center";c.textBaseline="middle";
  c.fillStyle="rgba(255,236,190,.55)";c.fillText(text,w/2+1,h/2+2);
  c.fillStyle=color;c.fillText(text,w/2,h/2);
};
function plaque(kit,text,w,h){
  const {B,M}=kit;
  const plate=B.MeshBuilder.CreateBox("plaque",{width:w,height:h,depth:.04},kit.scene);
  plate.material=M.plate;kit.cast(plate);
  const face=kit.label(engraved(text),w*.94,h*.8,{res:512});
  face.plane.parent=plate;face.plane.position.z=-.021;
  return {plate,set:t=>face.paint(engraved(t))};
}

/* ── The last hour ─────────────────────────────────────────────── */
function clock(kit){
  const {B,scene,M}=kit;
  const root=new B.TransformNode("clock",scene);
  // Long-case body with crown and plinth mouldings.
  const box=(n,w,h,d,x,y,z,m=M.wood)=>{const b=B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},scene);b.position.set(x,y,z);b.material=m;b.parent=root;b.isPickable=false;return kit.cast(b)};
  box("case",2.3,5.6,.7,0,-.4,.6);
  box("crown",2.6,.22,.85,0,2.42,.55);box("crown2",2.45,.14,.8,0,2.6,.55);
  box("plinth",2.6,.25,.9,0,-3.1,.55);
  box("hood",2.15,2.15,.12,0,1.05,.19,M.wood);
  // Brass bezel, enamel dial, glass.
  const bezel=B.MeshBuilder.CreateTorus("bezel",{diameter:1.9,thickness:.13,tessellation:72},scene);
  bezel.rotation.x=Math.PI/2;bezel.position.set(0,1.05,.08);bezel.material=M.brass;bezel.parent=root;kit.cast(bezel);
  const dialTex=kit.label((c,w,h)=>{
    const g=c.createRadialGradient(w*.42,h*.38,w*.05,w/2,h/2,w*.55);
    g.addColorStop(0,"#f6ecd2");g.addColorStop(.75,"#e0cc9f");g.addColorStop(1,"#a88a55");
    c.fillStyle=g;c.beginPath();c.arc(w/2,h/2,w/2,0,7);c.fill();
    for(let i=0;i<900;i++){c.fillStyle="rgba(90,60,20,"+Math.random()*.06+")";c.fillRect(Math.random()*w,Math.random()*h,2,2)}
    c.strokeStyle="#2a1a0a";c.lineWidth=3;
    for(const r of [.43,.36]){c.beginPath();c.arc(w/2,h/2,w*r,0,7);c.stroke()}
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30,r1=w*.43,r2=w*(i%5?.405:.385);
      c.lineWidth=i%5?2:5;c.beginPath();c.moveTo(w/2+r1*Math.sin(a),h/2-r1*Math.cos(a));c.lineTo(w/2+r2*Math.sin(a),h/2-r2*Math.cos(a));c.stroke();
    }
    c.fillStyle="#1d1208";c.textAlign="center";c.textBaseline="middle";
    romans.forEach((r,i)=>{const a=i*Math.PI/6,rr=w*.3;c.font="700 "+(r.length>3?54:66)+"px 'Times New Roman', Georgia, serif";c.fillText(r,w/2+rr*Math.sin(a),h/2-rr*Math.cos(a)+3)});
    c.font="italic 26px Georgia, serif";c.fillText("Ashgrove · Ravenmoor",w/2,h*.66);
  },1.78,1.78,{res:1024,alpha:true});
  const dial=dialTex.plane;dial.parent=root;dial.position.set(0,1.05,.11);dial.receiveShadows=true;
  const glass=B.MeshBuilder.CreateDisc("glass",{radius:.9,tessellation:64},scene);
  glass.parent=root;glass.position.set(0,1.05,.02);glass.material=M.glass;glass.isPickable=false;
  // Blued steel spade hands on pivots.
  const hand=(len,width,tip)=>{
    const pivot=new B.TransformNode("pivot",scene);pivot.parent=root;pivot.position.set(0,1.05,.07);
    const arm=B.MeshBuilder.CreateBox("arm",{width,height:len,depth:.015},scene);arm.position.y=len/2-.06;arm.parent=pivot;arm.material=M.black;
    const spade=B.MeshBuilder.CreateCylinder("spade",{diameterTop:0,diameterBottom:tip,height:tip*1.4,tessellation:4},scene);
    spade.scaling.z=.15;spade.position.y=len-.1;spade.parent=pivot;spade.material=M.black;
    const ring=B.MeshBuilder.CreateTorus("loop",{diameter:tip*.9,thickness:.018,tessellation:24},scene);ring.rotation.x=Math.PI/2;ring.position.y=len*.62;ring.parent=pivot;ring.material=M.black;
    for(const m of [arm,spade,ring]){m.isPickable=false;kit.cast(m)}
    return pivot;
  };
  const hourHand=hand(.48,.04,.12),minuteHand=hand(.72,.025,.09);
  minuteHand.position.z=.06;
  const cap=B.MeshBuilder.CreateCylinder("cap",{diameter:.09,height:.05},scene);cap.rotation.x=Math.PI/2;cap.position.set(0,1.05,.04);cap.parent=root;cap.material=M.brass;
  // Pendulum window, swinging bob.
  box("window",.7,1.7,.05,0,-1.35,.24,M.black);
  const swing=new B.TransformNode("swing",scene);swing.parent=root;swing.position.set(0,-.55,.2);
  const rod=B.MeshBuilder.CreateBox("rod",{width:.035,height:1.25,depth:.02},scene);rod.position.y=-.62;rod.parent=swing;rod.material=M.brass;
  const bob=B.MeshBuilder.CreateCylinder("bob",{diameter:.42,height:.06,tessellation:48},scene);bob.rotation.x=Math.PI/2;bob.position.y=-1.28;bob.parent=swing;bob.material=M.brass;
  for(const m of [rod,bob]){m.isPickable=false;kit.cast(m)}
  // Winding knobs and the time plaque.
  const knob=(i,x,text)=>{
    const spinner=new B.TransformNode("spin",scene);spinner.parent=root;spinner.position.set(x,-1.35,.1);
    const k=B.MeshBuilder.CreateCylinder("knob",{diameter:.5,height:.22,tessellation:40},scene);
    k.rotation.x=Math.PI/2;k.parent=spinner;k.material=M.brass;k.metadata={i};kit.cast(k);
    for(let n=0;n<12;n++){const g=B.MeshBuilder.CreateBox("grip",{width:.04,height:.24,depth:.05},scene);g.parent=k;g.rotation.y=n*Math.PI/6;g.position.set(Math.sin(n*Math.PI/6)*.25,0,Math.cos(n*Math.PI/6)*.25);g.material=M.oldBrass;g.metadata={i}}
    const face=B.MeshBuilder.CreateCylinder("face",{diameter:.3,height:.02,tessellation:32},scene);face.parent=k;face.position.y=-.12;face.material=M.plate;face.metadata={i};
    const tag=plaque(kit,text,.62,.18);tag.plate.parent=root;tag.plate.position.set(x,-1.78,.18);
    return spinner;
  };
  const knobs=[knob(0,-.82,"HOUR"),knob(1,.82,"MIN")];
  const readout=plaque(kit,"",.9,.26);readout.plate.parent=root;readout.plate.position.set(0,-.28,.15);
  let goalH=0,goalM=0,curH=0,curM=0,first=true,spin=[0,0];
  return {
    camera:{radius:11.5,target:new B.Vector3(0,-.1,0)},
    update(s){
      goalH=-s.clock.hourAngle*Math.PI/180;goalM=-s.clock.minuteAngle*Math.PI/180;
      if(first){curH=goalH;curM=goalM;first=false}
      readout.set(s.roman(s.clock.display));
      if(s.pressed!=null)spin[s.pressed]++;
    },
    tick(dt,t){
      const near=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return a+d*Math.min(1,dt*9)};
      curH=near(curH,goalH);curM=near(curM,goalM);
      hourHand.rotation.z=curH;minuteHand.rotation.z=curM;
      swing.rotation.z=.12*Math.sin(t*2.6);
      knobs.forEach((k,i)=>{k.rotation.z+=((-spin[i]*.6)-k.rotation.z)*Math.min(1,dt*8)});
    }
  };
}

/* ── The frozen gears ──────────────────────────────────────────── */
function gear(kit,r,teeth,mat){
  const {B,scene}=kit,parts=[];
  const rim=B.MeshBuilder.CreateTorus("rim",{diameter:r*2-.16,thickness:.16,tessellation:teeth*4},scene);rim.rotation.x=Math.PI/2;rim.scaling.y=1.2;parts.push(rim);
  for(let k=0;k<teeth;k++){
    const a=k*2*Math.PI/teeth;
    const tooth=B.MeshBuilder.CreateBox("tooth",{width:.16,height:.2,depth:.18},scene);
    tooth.position.set(Math.sin(a)*(r+.02),Math.cos(a)*(r+.02),0);tooth.rotation.z=-a;parts.push(tooth);
  }
  for(let k=0;k<6;k++){
    const a=k*Math.PI/3;
    const spoke=B.MeshBuilder.CreateBox("spoke",{width:.11,height:r-.2,depth:.1},scene);
    spoke.position.set(Math.sin(a)*(r-.1)/2,Math.cos(a)*(r-.1)/2,0);spoke.rotation.z=-a;parts.push(spoke);
  }
  const hub=B.MeshBuilder.CreateCylinder("hub",{diameter:.42,height:.24,tessellation:32},scene);hub.rotation.x=Math.PI/2;parts.push(hub);
  const g=B.Mesh.MergeMeshes(parts,true,true);g.material=mat;
  return g;
}
function gears(kit){
  const {B,scene,M}=kit;
  const plate=B.MeshBuilder.CreateBox("plate",{width:8.6,height:3.6,depth:.12},scene);
  plate.position.set(0,-.1,.5);plate.material=M.iron;plate.isPickable=false;kit.cast(plate);
  for(const x of [-4.1,4.1])for(const y of [-1.7,1.5]){const rv=B.MeshBuilder.CreateSphere("rivet",{diameter:.16},scene);rv.position.set(x,y,.42);rv.material=M.oldBrass;rv.isPickable=false}
  const xs=[-3.03,-1.01,1.01,3.03],R=1.02,teeth=16,off=Math.PI/teeth;
  const wheels=xs.map((x,i)=>{
    const g=gear(kit,R,teeth,i%2?M.bronze:M.brass);
    g.position.set(x,-.1,.18);g.metadata={i};kit.cast(g);
    const mark=B.MeshBuilder.CreateCylinder("mark",{diameterTop:0,diameterBottom:.36,height:.5,tessellation:3},scene);
    mark.parent=g;mark.position.set(0,R-.42,-.14);mark.material=M.red;mark.metadata={i};mark.scaling.z=.4;
    const spokeMark=B.MeshBuilder.CreateBox("stripe",{width:.07,height:R-.55,depth:.04},scene);spokeMark.parent=g;spokeMark.position.set(0,(R-.55)/2+.18,-.1);spokeMark.material=M.red;spokeMark.metadata={i};
    const axle=B.MeshBuilder.CreateCylinder("axle",{diameter:.16,height:.5},scene);axle.rotation.x=Math.PI/2;axle.position.set(x,-.1,.05);axle.material=M.iron;axle.isPickable=false;
    const notch=B.MeshBuilder.CreateCylinder("notch",{diameterTop:.24,diameterBottom:0,height:.26,tessellation:3},scene);
    notch.position.set(x,1.35,.3);notch.material=M.brass;notch.isPickable=false;
    const glow=new B.StandardMaterial("glow",scene);glow.emissiveColor=new B.Color3(1,.75,.35);glow.disableLighting=true;notch.material=glow;
    return {g,offset:i%2?off:0,cur:0,goal:0,first:true};
  });
  return {
    camera:{radius:12,target:new B.Vector3(0,0,0)},
    update(s){wheels.forEach((w,i)=>{w.goal=-(s.wheels[i]%4)*Math.PI/2;if(w.first){w.cur=w.goal;w.first=false}})},
    tick(dt){wheels.forEach(w=>{
      let d=w.goal-w.cur;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
      w.cur+=d*Math.min(1,dt*7);w.g.rotation.z=w.cur+w.offset;
    })}
  };
}

/* ── The ferryman's scales ─────────────────────────────────────── */
function scales(kit){
  const {B,scene,M}=kit;
  const plinth=B.MeshBuilder.CreateBox("plinth",{width:2.4,height:.35,depth:1.2},scene);plinth.position.set(0,-2.55,0);plinth.material=M.wood;kit.cast(plinth);
  const foot=B.MeshBuilder.CreateCylinder("foot",{diameterTop:.5,diameterBottom:1.1,height:.35,tessellation:48},scene);foot.position.set(0,-2.2,0);foot.material=M.brass;kit.cast(foot);
  const pillar=B.MeshBuilder.CreateCylinder("pillar",{diameter:.16,height:3.6,tessellation:24},scene);pillar.position.set(0,-.25,0);pillar.material=M.brass;kit.cast(pillar);
  const finial=B.MeshBuilder.CreateSphere("finial",{diameter:.3},scene);finial.position.set(0,1.72,0);finial.material=M.brass;
  const beamPivot=new B.TransformNode("beamPivot",scene);beamPivot.position.set(0,1.5,-.05);
  const beam=B.MeshBuilder.CreateBox("beam",{width:4.6,height:.12,depth:.12},scene);beam.parent=beamPivot;beam.material=M.brass;kit.cast(beam);
  const pointer=B.MeshBuilder.CreateCylinder("pointer",{diameterTop:0,diameterBottom:.1,height:.7},scene);pointer.parent=beamPivot;pointer.position.y=.4;pointer.material=M.black;
  const hanger=side=>{
    const end=new B.TransformNode("end",scene);end.parent=beamPivot;end.position.x=side*2.2;
    const h=new B.TransformNode("hang",scene);h.parent=end;
    for(const a of [0,2.1,4.2]){
      const chain=B.MeshBuilder.CreateCylinder("chain",{diameter:.025,height:1.7},scene);
      chain.parent=h;chain.position.set(Math.sin(a)*.34,-.85,Math.cos(a)*.34);
      chain.rotation.set(Math.cos(a)*-.2,0,Math.sin(a)*.2);chain.material=M.oldBrass;chain.isPickable=false;
    }
    const pan=B.MeshBuilder.CreateCylinder("pan",{diameterTop:1.25,diameterBottom:.8,height:.14,tessellation:48},scene);
    pan.parent=h;pan.position.y=-1.72;pan.material=M.brass;kit.cast(pan);
    return {end,h,pan};
  };
  const L=hanger(-1),Rt=hanger(1);
  // The ferryman's stone (Poly Haven boulder scan), else a rough polyhedron.
  const stone=new B.TransformNode("stone",scene);stone.parent=L.h;stone.position.y=-1.6;
  B.SceneLoader?.ImportMeshAsync?.("",scan(""),"boulder_01.glb",scene).then(r=>{
    const top=r.meshes[0];top.parent=stone;
    const {min,max}=top.getHierarchyBoundingVectors(true);const size=max.subtract(min);
    const k=.62/Math.max(size.x,size.y,size.z);top.scaling.scaleInPlace(k);
    top.position.y=-min.y*k;
    for(const m of r.meshes){m.isPickable=false;kit.cast(m)}
  }).catch(()=>{
    const rock=B.MeshBuilder.CreatePolyhedron("rock",{type:2,size:.3},scene);rock.parent=stone;rock.position.y=.25;rock.material=M.iron;kit.cast(rock);
  });
  const tag=kit.label((c,w,h)=>{c.fillStyle="#e8d6a8";c.fillRect(0,0,w,h);c.strokeStyle="#6b4a26";c.lineWidth=6;c.strokeRect(3,3,w-6,h-6);engraved("",.5)(c,w,h)},.5,.26,{res:256,alpha:false});
  tag.plane.parent=L.h;tag.plane.position.set(.42,-1.3,-.5);tag.plane.rotation.z=.15;
  const readout=plaque(kit,"",1.5,.3);readout.plate.position.set(0,-2.55,-.62);
  // Six bell weights on a tray; a placed weight hops onto the right pan.
  const tray=B.MeshBuilder.CreateBox("tray",{width:6.6,height:.12,depth:1.1},scene);tray.position.set(0,-2.8,-1.6);tray.material=M.wood;kit.cast(tray);
  const weights=[1,2,3,5,8,13].map((w,i)=>{
    const s=.75+Math.sqrt(w)*.18;
    const node=new B.TransformNode("w",scene);
    const body=B.MeshBuilder.CreateCylinder("bell",{diameterTop:.26*s,diameterBottom:.42*s,height:.42*s,tessellation:32},scene);
    body.parent=node;body.position.y=.21*s;
    const neck=B.MeshBuilder.CreateCylinder("neck",{diameter:.12*s,height:.12*s},scene);neck.parent=node;neck.position.y=.47*s;
    const ring=B.MeshBuilder.CreateTorus("ring",{diameter:.2*s,thickness:.05*s,tessellation:24},scene);ring.parent=node;ring.position.y=.6*s;
    for(const m of [body,neck,ring]){m.material=M.brass;m.metadata={i};kit.cast(m)}
    const num=kit.label(engraved(w+" oz",.62),.5,.2,{res:256});num.plane.parent=node;num.plane.position.set(0,.2*s,-.2*s-.01);num.plane.rotation.x=-.25;
    const home=new B.Vector3(-2.85+i*1.14,-2.74,-1.6);
    node.position.copyFrom(home);
    return {node,home,s,goal:home.clone()};
  });
  const x2=kit.label((c,w,h)=>{c.font="700 "+h*.8+"px Georgia";c.textAlign="center";c.textBaseline="middle";c.fillStyle="#ffd27a";c.fillText("×2",w/2,h/2)},.5,.32,{res:256});
  x2.plane.setEnabled(false);
  let tilt=0,goalTilt=0,placed=[];
  return {
    camera:{radius:13.5,target:new B.Vector3(0,-.55,0),beta:Math.PI/2-.12},
    update(s){
      goalTilt=s.slope*Math.PI/180;placed=s.selected;
      readout.set(s.mass+" / "+s.goal+" oz");
      tag.paint((c,w,h)=>{c.fillStyle="#e8d6a8";c.fillRect(0,0,w,h);c.strokeStyle="#6b4a26";c.lineWidth=6;c.strokeRect(3,3,w-6,h-6);engraved(s.goal+" oz",.55)(c,w,h)});
      x2.plane.setEnabled(placed.length>0);
    },
    tick(dt){
      tilt+=(goalTilt-tilt)*Math.min(1,dt*3);
      beamPivot.rotation.z=-tilt;L.h.rotation.z=tilt;Rt.h.rotation.z=tilt;
      const pan=Rt.pan.getAbsolutePosition();
      weights.forEach((w,i)=>{
        const k=placed.indexOf(i);
        if(k<0)w.goal.copyFrom(w.home);
        else w.goal.set(pan.x-.36+(k%3)*.36,pan.y+.07,pan.z-.05+(k%2)*.1);
        B.Vector3.LerpToRef(w.node.position,w.goal,Math.min(1,dt*10),w.node.position);
        if(k===0){x2.plane.position.set(w.node.position.x,w.node.position.y+.75*w.s,w.node.position.z-.3)}
      });
    }
  };
}
