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
  scales:s=>s.weights.map((w,i)=>({i,v:w,label:(s.selected.includes(i)?"Remove ":"Place ")+w+" ounce weight"})),
  skulls:()=>["☾","✦","♛","☀","♜","♠"].map((v,i)=>({i,v,label:"Emblem "+v})),
  bells:()=>["Ivory","Bronze","Jade","Ash"].map((v,i)=>({i,v,label:"Ring "+v})),
  mirrors:s=>[0,1,2,3].map(i=>({i,v:s.ok[i]?1:0,label:"Lever "+(i+1)})),
  statues:s=>[0,1,2,3].map(i=>({i,v:dirs[s.wheels[i]%4],label:"Turn guard "+(i+1)})),
  stones:()=>["☾","✦","♛","☀","♜","♠"].map((v,i)=>({i,v,label:"Stone "+v})),
  painting:s=>[0,1,2].map(i=>({i,v:s.wheels[i]%6,label:"Wheel "+(i+1)})),
  key:s=>s.joined?[0,1,2].map(i=>({i,v:dirs[s.wheels[i]%4],label:"Turn tooth "+(i+1)})):["Bow","Shaft","Bit"].map((v,i)=>({i,v,label:v}))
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
  const build={clock,gears,scales,skulls,bells,mirrors,statues,stones,painting,key}[kind](kit);
  const glowLayer=new B.GlowLayer("glow",scene,{mainTextureSamples:2});glowLayer.intensity=.7;
  if(build.camera?.beta){cam.lowerBetaLimit=build.camera.beta-.25;cam.upperBetaLimit=build.camera.beta+.15;cam.beta=build.camera.beta}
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
    if(pi.type===B.PointerEventTypes.POINTERDOWN){
      const hit=scene.pick(scene.pointerX,scene.pointerY,m=>!!m.metadata?.lamp);
      if(hit?.hit){build.hold?.(true);cam.detachControl()}
    }
    if(pi.type===B.PointerEventTypes.POINTERUP){build.hold?.(false);cam.attachControl(canvas,true)}
    if(pi.type!==B.PointerEventTypes.POINTERTAP)return;
    const hit=scene.pick(scene.pointerX,scene.pointerY,m=>m.metadata?.i!=null);
    if(hit?.hit)pick(hit.pickedMesh.metadata.i);
  });
  let t0=performance.now();
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now(),dt=Math.min(.05,(now-t0)/1000);t0=now;
    const t=now/1000;
    spot.intensity=258+6*Math.sin(t*5)+4*Math.sin(t*13.7);
    spot.position.x=-4.5+.055*Math.sin(t*2.8);
    build.tick?.(dt,t);
  });
  engine.runRenderLoop(()=>scene.render());
  const fit=new ResizeObserver(()=>{engine.resize();frame()});fit.observe(canvas);
  return {
    canvas,
    update:s=>build.update(s),
    hold:on=>build.hold?.(on),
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

/* ── shared pieces for the remaining gates ─────────────────────── */
const icons=["☾","✦","♛","☀","♜","♠"];
const names=["Ivory","Bronze","Jade","Ash"];
const gemHex=["#c0302c","#2f6fc4","#e0a42a","#e8e2d2","#3da35a","#7a46b8"];
const glyph=(t,color="#fff6dc",size=.72,shadow="#000")=>(c,w,h)=>{
  c.font="700 "+Math.round(h*size)+"px 'Segoe UI Symbol','Noto Sans Symbols 2','DejaVu Sans',Georgia,serif";
  c.textAlign="center";c.textBaseline="middle";
  c.fillStyle=shadow;c.globalAlpha=.55;c.fillText(t,w/2+2,h/2+3);c.globalAlpha=1;
  c.fillStyle=color;c.fillText(t,w/2,h/2);
};
const ease=(a,b,dt,k=8)=>a+(b-a)*Math.min(1,dt*k);
function glowMat(B,scene,hex){const m=new B.StandardMaterial("glow"+hex,scene);m.emissiveColor=B.Color3.FromHexString(hex);m.disableLighting=true;return m}
function setGlow(meshes,on,B){for(const m of meshes)if(m.material&&"emissiveColor" in m.material)m.material.emissiveColor=on?new B.Color3(.45,.24,.05):B.Color3.Black()}
function own(mat,name){const m=mat.clone(name);return m}

/* ── The three skulls ──────────────────────────────────────────── */
function skull(kit,ivory,dark){
  const {B,scene}=kit,root=new B.TransformNode("skull",scene);
  const add=(m,mat=ivory)=>{m.parent=root;m.material=mat;m.isPickable=false;kit.cast(m);return m};
  const cranium=add(B.MeshBuilder.CreateSphere("cranium",{diameter:1,segments:32},scene));cranium.scaling.set(.92,.95,1.08);cranium.position.y=.18;
  const cheek=add(B.MeshBuilder.CreateSphere("cheek",{diameter:.8,segments:24},scene));cheek.scaling.set(.95,.6,.8);cheek.position.set(0,-.12,-.12);
  const jaw=add(B.MeshBuilder.CreateCylinder("jaw",{diameterTop:.56,diameterBottom:.44,height:.24,tessellation:32},scene));jaw.scaling.z=.75;jaw.position.set(0,-.38,-.12);
  for(const x of [-.19,.19]){const e=add(B.MeshBuilder.CreateSphere("eye",{diameter:.3,segments:16},scene),dark);e.scaling.set(1,1.15,.5);e.position.set(x,.04,-.49)}
  const nose=add(B.MeshBuilder.CreateCylinder("nose",{diameterTop:0,diameterBottom:.13,height:.16,tessellation:3},scene),dark);nose.rotation.z=Math.PI;nose.position.set(0,-.16,-.44);nose.scaling.z=.5;
  for(let k=0;k<6;k++){const t=add(B.MeshBuilder.CreateBox("tooth",{width:.06,height:.1,depth:.04},scene));t.position.set(-.16+k*.064,-.33,-.4)}
  return root;
}
function skulls(kit){
  const {B,scene,M}=kit;
  const ivory=M.pbr("ivory","#e9dcbc",0,.55,.7),dark=M.pbr("socket","#120a05",0,.9,.1);
  const shelf=B.MeshBuilder.CreateBox("shelf",{width:6.4,height:.22,depth:1.2},scene);shelf.position.set(0,.55,.4);shelf.material=M.wood;kit.cast(shelf);
  for(const x of [-2.6,2.6]){const b=B.MeshBuilder.CreateBox("bracket",{width:.16,height:.6,depth:.9},scene);b.position.set(x,.2,.55);b.material=M.iron;kit.cast(b)}
  const plates=[-2,0,2].map(x=>{const s=skull(kit,ivory,dark);s.position.set(x,1.25,.3);s.rotation.y=(x/2)*-.12;
    const p=plaque(kit,"—",.7,.3);p.plate.position.set(x,.3,-.22);return p});
  const coins=icons.map((ic,i)=>{
    const node=new B.TransformNode("coin",scene);node.position.set(-3.1+i*1.24,-1.35,-.2);
    const disc=B.MeshBuilder.CreateCylinder("coin",{diameter:.95,height:.16,tessellation:48},scene);disc.rotation.x=Math.PI/2;disc.parent=node;
    disc.material=own(M.brass,"coinMat"+i);disc.metadata={i};kit.cast(disc);
    const rim=B.MeshBuilder.CreateTorus("rim",{diameter:.9,thickness:.07,tessellation:48},scene);rim.rotation.x=Math.PI/2;rim.parent=node;rim.position.z=-.08;rim.material=M.oldBrass;rim.metadata={i};
    const face=kit.label(glyph(ic,"#3a2208",.7,"#fff2c8"),.7,.7,{res:256});face.plane.parent=node;face.plane.position.z=-.09;
    return {disc,node};
  });
  return {
    update(s){
      plates.forEach((p,k)=>p.set(s.selected[k]!=null?icons[s.selected[k]]:"—"));
      coins.forEach((c,i)=>setGlow([c.disc],s.selected.includes(i),B));
    },
    tick(dt,t){coins.forEach((c,i)=>{c.node.position.z=ease(c.node.position.z,c.disc.material.emissiveColor.r>0?-.35:-.2,dt)})}
  };
}

/* ── The drowned choir ─────────────────────────────────────────── */
function bells(kit){
  const {B,scene,M}=kit;
  const beam=B.MeshBuilder.CreateBox("beam",{width:7.6,height:.4,depth:.5},scene);beam.position.set(0,2.3,.2);beam.material=M.wood;kit.cast(beam);
  for(const x of [-3.6,3.6]){const p=B.MeshBuilder.CreateBox("post",{width:.4,height:4.6,depth:.5},scene);p.position.set(x,.2,.3);p.material=M.wood;kit.cast(p)}
  const profile=[[0,0],[.18,0],[.26,-.05],[.3,-.2],[.33,-.45],[.38,-.68],[.48,-.86],[.58,-.96],[.6,-1.02],[.54,-1.02]].map(([x,y])=>new B.Vector3(x,y,0));
  const sizes=[1.25,1.08,.94,.8];
  const swing=[0,0,0,0],vel=[0,0,0,0];
  const hung=names.map((n,i)=>{
    const x=-2.55+i*1.7,pivot=new B.TransformNode("pivot",scene);pivot.position.set(x,2.1,0);
    const rope=B.MeshBuilder.CreateCylinder("rope",{diameter:.06,height:.55},scene);rope.parent=pivot;rope.position.y=-.27;rope.material=M.pbr("rope","#6b5030",0,.9,.3);
    const bell=B.MeshBuilder.CreateLathe("bell",{shape:profile,tessellation:64,sideOrientation:B.Mesh.DOUBLESIDE},scene);
    bell.parent=pivot;bell.position.y=-.55;bell.scaling.setAll(sizes[i]*1.25);bell.material=own(M.bronze,"bellMat"+i);bell.metadata={i};kit.cast(bell);
    const lip=B.MeshBuilder.CreateTorus("lip",{diameter:1.18,thickness:.06,tessellation:64},scene);lip.parent=bell;lip.position.y=-.98;lip.material=M.bronze;lip.metadata={i};
    const clapper=B.MeshBuilder.CreateSphere("clapper",{diameter:.2},scene);clapper.parent=bell;clapper.position.y=-.95;clapper.material=M.iron;clapper.isPickable=false;
    const tag=plaque(kit,n.toUpperCase(),.95,.26);tag.plate.position.set(x,-.95,-.1);
    return {pivot,bell};
  });
  const rung=[0,1,2,3,4].map(k=>{const p=plaque(kit,"·",.95,.3);p.plate.position.set(-2.4+k*1.2,-1.7,-.1);return p});
  let last=null;
  return {
    update(s){
      rung.forEach((p,k)=>p.set(s.selected[k]!=null?names[s.selected[k]]:"·"));
      if(s.ringing!=null){vel[s.ringing]+=2.6;last=s.ringing}
    },
    tick(dt){hung.forEach((h,i)=>{vel[i]+=(-swing[i]*38-vel[i]*2.2)*dt;swing[i]+=vel[i]*dt;h.pivot.rotation.z=swing[i]*.22})}
  };
}

/* ── Moonlight (mirrors) ───────────────────────────────────────── */
function mirrors(kit){
  const {B,scene,M}=kit;
  const P=([x,y])=>new B.Vector3((x-480)/100,-(y-300)/100,-.05);
  const pts=[[52,500],[292,500],[292,300],[654,300],[654,96],[900,96]].map(P);
  const lamp=B.MeshBuilder.CreateSphere("lamp",{diameter:.42},scene);lamp.position.copyFrom(pts[0]);lamp.material=glowMat(B,scene,"#ffcc66");
  const cage=B.MeshBuilder.CreateTorus("cage",{diameter:.6,thickness:.05},scene);cage.position.copyFrom(pts[0]);cage.rotation.x=Math.PI/2;cage.material=M.iron;
  const light=new B.PointLight("lampLight",pts[0].add(new B.Vector3(0,0,-.5)),scene);light.diffuse=new B.Color3(1,.8,.45);light.intensity=6;light.range=6;
  const star=kit.label(glyph("✦","#ffe08a",.9,"#000"),.9,.9,{res:256});star.plane.position.copyFrom(pts[5]);star.plane.position.z=-.06;
  const starMat=star.plane.material;
  const mirrorMat=M.pbr("mirror","#f4f8fa",1,.04,1.6);
  const units=pts.slice(1,5).map((p,i)=>{
    const post=B.MeshBuilder.CreateBox("post",{width:.12,height:Math.max(.2,p.y+2.6),depth:.12},scene);post.position.set(p.x,(p.y-2.6)/2,.25);post.material=M.iron;post.isPickable=false;kit.cast(post);
    const mount=new B.TransformNode("mount",scene);mount.position.copyFrom(p);
    const glass=B.MeshBuilder.CreateBox("mirror",{width:.95,height:.12,depth:.3},scene);glass.parent=mount;glass.material=mirrorMat;glass.isPickable=false;kit.cast(glass);
    const frame=B.MeshBuilder.CreateBox("frame",{width:1.02,height:.06,depth:.34},scene);frame.parent=mount;frame.position.y=-.08;frame.material=M.brass;frame.isPickable=false;
    return {mount,cur:0};
  });
  const levers=[0,1,2,3].map(i=>{
    const x=-2.4+i*1.6,base=B.MeshBuilder.CreateBox("leverBase",{width:.7,height:.4,depth:.5},scene);base.position.set(x,-2.75,-.2);base.material=M.iron;base.metadata={i};kit.cast(base);
    const arm=new B.TransformNode("arm",scene);arm.position.set(x,-2.6,-.35);
    const rod=B.MeshBuilder.CreateCylinder("rod",{diameter:.09,height:.9},scene);rod.parent=arm;rod.position.y=.45;rod.material=M.brass;rod.metadata={i};kit.cast(rod);
    const knob=B.MeshBuilder.CreateSphere("knob",{diameter:.26},scene);knob.parent=arm;knob.position.y=.92;knob.material=M.red;knob.metadata={i};
    const tag=plaque(kit,["I","II","III","IV"][i],.5,.24);tag.plate.position.set(x,-3.15,-.5);
    return {arm,cur:0,goal:0};
  });
  const beamMat=glowMat(B,scene,"#ffd27a");
  let beam=null,lit=0;
  return {
    update(s){
      units.forEach((u,i)=>u.goal=s.ok[i]?-Math.PI/4:Math.PI/4);
      levers.forEach((l,i)=>l.goal=s.ok[i]?-.55:.55);
      beam?.dispose();
      beam=B.MeshBuilder.CreateTube("beam",{path:pts.slice(0,s.lit+1),radius:.045,tessellation:12},scene);beam.material=beamMat;beam.isPickable=false;
      lit=s.lit;
      starMat.emissiveColor=lit===5?new B.Color3(1,.85,.4):B.Color3.Black();
    },
    tick(dt,t){
      units.forEach(u=>{u.cur=ease(u.cur,u.goal,dt);u.mount.rotation.z=u.cur});
      levers.forEach(l=>{l.cur=ease(l.cur,l.goal,dt,10);l.arm.rotation.z=l.cur});
      light.intensity=6+Math.sin(t*9)*.6+Math.sin(t*23)*.3;
    }
  };
}

/* ── The silent watch ──────────────────────────────────────────── */
function guard(kit,bronze,steel,red){
  const {B,scene}=kit,root=new B.TransformNode("guard",scene);
  const add=(m,mat)=>{m.parent=root;m.material=mat;kit.cast(m);return m};
  const chest=add(B.MeshBuilder.CreateCylinder("chest",{diameterTop:.95,diameterBottom:.7,height:.7,tessellation:32},scene),bronze);chest.scaling.z=.6;chest.position.y=.35;
  for(const x of [-.5,.5]){const sh=add(B.MeshBuilder.CreateSphere("pauldron",{diameter:.42},scene),steel);sh.position.set(x,.62,0);sh.scaling.y=.7}
  const neck=add(B.MeshBuilder.CreateCylinder("neck",{diameter:.22,height:.2},scene),bronze);neck.position.y=.8;
  const head=add(B.MeshBuilder.CreateSphere("head",{diameter:.46},scene),bronze);head.position.y=1.06;
  const helm=add(B.MeshBuilder.CreateSphere("helm",{diameter:.56,slice:.55},scene),steel);helm.position.y=1.1;
  const brim=add(B.MeshBuilder.CreateTorus("brim",{diameter:.56,thickness:.05},scene),steel);brim.position.y=1.06;
  const visor=add(B.MeshBuilder.CreateBox("visor",{width:.36,height:.07,depth:.06},scene),steel);visor.position.set(0,1.02,.25);
  const crest=add(B.MeshBuilder.CreateBox("crest",{width:.07,height:.2,depth:.6},scene),red);crest.position.set(0,1.42,-.02);
  const spear=add(B.MeshBuilder.CreateCylinder("spear",{diameter:.05,height:1.2},scene),steel);spear.rotation.x=Math.PI/2;spear.position.set(.32,.5,.5);
  const tip=add(B.MeshBuilder.CreateCylinder("tip",{diameterTop:0,diameterBottom:.14,height:.3,tessellation:4},scene),steel);tip.rotation.x=Math.PI/2;tip.position.set(.32,.5,1.22);
  return root;
}
function statues(kit){
  const {B,scene,M}=kit;
  const stone=scene.getMaterialByName("stone");
  const steel=M.pbr("steel","#7d838a",.85,.5,.7),red=M.pbr("plume","#8e1c14",0,.7,.4),patina=M.pbr("patina","#5a4a30",.45,.62,.6);
  const turn=[0,1,2,3].map(i=>{
    const x=-3.3+i*2.2;
    const plinth=B.MeshBuilder.CreateBox("plinth",{width:1.7,height:1.4,depth:1.7},scene);plinth.position.set(x,-1.6,0);plinth.material=stone;kit.cast(plinth);
    const disc=B.MeshBuilder.CreateCylinder("rose",{diameter:1.6,height:.08,tessellation:64},scene);disc.position.set(x,-.86,0);disc.material=M.bronze;disc.metadata={i};kit.cast(disc);
    const rose=kit.label((c,w,h)=>{c.strokeStyle="#f2cf8a";c.lineWidth=4;c.beginPath();c.arc(w/2,h/2,w*.44,0,7);c.stroke();
      c.fillStyle="#f6dca0";c.font="700 "+h*.13+"px Georgia";c.textAlign="center";c.textBaseline="middle";
      [["N",0,-1],["E",1,0],["S",0,1],["W",-1,0]].forEach(([l,dx,dy])=>c.fillText(l,w/2+dx*w*.36,h/2+dy*h*.36));},1.5,1.5,{res:512});
    rose.plane.rotation.x=Math.PI/2;rose.plane.position.set(x,-.81,0);
    const g=guard(kit,patina,steel,red);g.position.set(x,-.82,0);g.scaling.setAll(1.45);
    for(const m of g.getChildMeshes())m.metadata={i};
    const tag=plaque(kit,["I","II","III","IV"][i],.6,.3);tag.plate.position.set(x,-1.7,-.88);
    return {g,cur:0,goal:0,first:true};
  });
  return {
    camera:{beta:Math.PI/2-.38},
    update(s){turn.forEach((t,i)=>{t.goal=(s.wheels[i]%4)*Math.PI/2;if(t.first){t.cur=t.goal;t.first=false}})},
    tick(dt){turn.forEach(t=>{let d=t.goal-t.cur;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;t.cur+=d*Math.min(1,dt*6);t.g.rotation.y=t.cur})}
  };
}

/* ── Bloodstone ────────────────────────────────────────────────── */
function gemMesh(kit,i,size=1){
  const {B,scene,M}=kit,root=new B.TransformNode("gem",scene);
  const mat=M.pbr("gem"+i+Math.random(),gemHex[i],.25,.08,1.8);mat.emissiveColor=B.Color3.FromHexString(gemHex[i]).scale(.06);
  const crown=B.MeshBuilder.CreateCylinder("crown",{diameterTop:.42*size,diameterBottom:.72*size,height:.16*size,tessellation:8},scene);crown.parent=root;crown.material=mat;
  const pav=B.MeshBuilder.CreateCylinder("pavilion",{diameterTop:.72*size,diameterBottom:0,height:.4*size,tessellation:8},scene);pav.parent=root;pav.position.y=-.28*size;pav.material=mat;
  root.rotation.x=-Math.PI/2+.35;
  const face=kit.label(glyph(icons[i],"#fffaf0",.62,"#000"),.36*size,.36*size,{res:128});face.plane.parent=root;face.plane.rotation.x=Math.PI/2;face.plane.position.y=.085*size;
  for(const m of [crown,pav])kit.cast(m);
  return {root,mat,parts:[crown,pav]};
}
function stones(kit){
  const {B,scene,M}=kit;
  const slab=B.MeshBuilder.CreateBox("altar",{width:6,height:2.2,depth:.6},scene);slab.position.set(0,.8,.5);slab.material=scene.getMaterialByName("stone");kit.cast(slab);
  const sockets=[0,1,2,3].map(k=>{
    const x=-2.1+k*1.4;
    const hole=B.MeshBuilder.CreateCylinder("hole",{diameter:.95,height:.1,tessellation:48},scene);hole.rotation.x=Math.PI/2;hole.position.set(x,.8,.2);hole.material=M.pbr("void","#050302",0,1,0);
    const ring=B.MeshBuilder.CreateTorus("ring",{diameter:1,thickness:.1,tessellation:48},scene);ring.rotation.x=Math.PI/2;ring.position.set(x,.8,.18);ring.material=M.oldBrass;kit.cast(ring);
    return {x,gem:null,id:null};
  });
  const velvet=M.pbr("velvet","#4a0c10",0,.95,.2);
  const tray=B.MeshBuilder.CreateBox("tray",{width:7.6,height:.2,depth:1.4},scene);tray.position.set(0,-1.55,-.6);tray.material=velvet;kit.cast(tray);
  const loose=icons.map((_,i)=>{const g=gemMesh(kit,i);g.root.position.set(-3.15+i*1.26,-1.2,-.6);for(const m of g.parts)m.metadata={i};return g});
  return {
    camera:{beta:Math.PI/2-.16},
    update(s){
      sockets.forEach((k,j)=>{
        const id=s.selected[j]??null;if(id===k.id)return;
        k.gem?.root.dispose();k.gem=null;k.id=id;
        if(id!=null){k.gem=gemMesh(kit,id,1.15);k.gem.root.position.set(k.x,.8,.05);k.gem.root.rotation.x=-Math.PI/2;for(const m of k.gem.parts)m.isPickable=false}
      });
      loose.forEach((g,i)=>g.mat.emissiveColor=B.Color3.FromHexString(gemHex[i]).scale(s.selected.includes(i)?.4:.06));
    },
    tick(dt,t){loose.forEach((g,i)=>g.root.rotation.y=Math.sin(t*.8+i)*.25)}
  };
}

/* ── The buried portrait ───────────────────────────────────────── */
function painting(kit){
  const {B,scene,M}=kit;
  const W=3,H=3.6,y=.75;
  const canvasMat=M.pbr("oil","#ffffff",0,.55,.4);canvasMat.albedoTexture=new B.Texture(scan("Medea.jpg"),scene);canvasMat.albedoColor=new B.Color3(.55,.5,.45);
  const art=B.MeshBuilder.CreatePlane("canvas",{width:W,height:H},scene);art.position.set(0,y,.3);art.material=canvasMat;art.isPickable=false;art.receiveShadows=true;
  const bar=(w,h,x,yy)=>{const b=B.MeshBuilder.CreateBox("frame",{width:w,height:h,depth:.3},scene);b.position.set(x,yy,.2);b.material=M.brass;b.isPickable=false;kit.cast(b);
    const bead=B.MeshBuilder.CreateBox("bead",{width:w*.98,height:h*.98,depth:.34},scene);bead.position.copyFrom(b.position);bead.scaling.set(w>h?1:.4,w>h?.4:1,1);bead.material=M.oldBrass;bead.isPickable=false};
  bar(W+.7,.36,0,y+H/2+.17);bar(W+.7,.36,0,y-H/2-.17);bar(.36,H,-W/2-.17,y);bar(.36,H,W/2+.17,y);
  const secret=kit.label(()=>{},W*.9,.7,{res:512});secret.plane.position.set(0,y-H*.32,.28);
  const secretMat=secret.plane.material;secretMat.alpha=0;
  // Lantern on a hook: press and hold to rake light across the varnish.
  const lamp=new B.TransformNode("lantern",scene);lamp.position.set(-3.1,.1,-.3);
  const glassMat=glowMat(B,scene,"#ffb84d");
  const body=B.MeshBuilder.CreateCylinder("lanternGlass",{diameter:.5,height:.7,tessellation:24},scene);body.parent=lamp;body.material=glassMat;body.metadata={lamp:true};
  for(const yy of [.38,-.38]){const cap=B.MeshBuilder.CreateCylinder("cap",{diameterTop:yy>0?.2:.62,diameterBottom:yy>0?.62:.62,height:.12,tessellation:24},scene);cap.parent=lamp;cap.position.y=yy;cap.material=M.iron;cap.metadata={lamp:true};kit.cast(cap)}
  for(let k=0;k<4;k++){const bar2=B.MeshBuilder.CreateBox("cageBar",{width:.04,height:.7,depth:.04},scene);bar2.parent=lamp;bar2.position.set(Math.sin(k*Math.PI/2)*.26,0,Math.cos(k*Math.PI/2)*.26);bar2.material=M.iron;bar2.metadata={lamp:true}}
  const handle=B.MeshBuilder.CreateTorus("handle",{diameter:.35,thickness:.04},scene);handle.parent=lamp;handle.position.y=.58;handle.rotation.x=Math.PI/2;handle.material=M.iron;
  const hint=plaque(kit,"HOLD",.7,.24);hint.plate.position.set(-3.1,-.6,-.3);
  const glow=new B.PointLight("lanternLight",new B.Vector3(-1.6,.6,-1.2),scene);glow.diffuse=new B.Color3(1,.72,.38);glow.intensity=0;glow.range=7;
  const drums=[0,1,2].map(i=>{
    const x=-1.3+i*1.3,spin=new B.TransformNode("drum",scene);spin.position.set(x,-1.95,-.1);
    const d=B.MeshBuilder.CreateCylinder("drum",{diameter:.9,height:.9,tessellation:6},scene);d.rotation.z=Math.PI/2;d.parent=spin;d.material=M.brass;d.metadata={i};kit.cast(d);
    const win=plaque(kit,"0",.62,.5);win.plate.position.set(x,-1.95,-.6);win.plate.metadata={i};
    return {spin,win,cur:0,goal:0};
  });
  let on=0,target=0,nums=[];
  return {
    hold(v){target=v?1:0},
    update(s){
      nums=s.numerals;
      secret.paint((c,w,h)=>{c.font="700 "+h*.7+"px Georgia";c.textAlign="center";c.textBaseline="middle";c.fillStyle="#ffe7b0";c.shadowColor="#ffb84d";c.shadowBlur=18;
        nums.forEach((n,k)=>c.fillText(n,w*(.2+.3*k),h/2))});
      drums.forEach((d,i)=>{const v=s.wheels[i]%6;d.goal=v*Math.PI/3;d.win.set(String(v))});
    },
    tick(dt,t){
      on=ease(on,target,dt,6);
      glow.intensity=on*40;secretMat.alpha=on;secretMat.emissiveColor=new B.Color3(on,on*.8,on*.5);
      glassMat.emissiveColor=new B.Color3(1,.72,.3).scale(.45+on*.55+Math.sin(t*11)*.05);
      drums.forEach(d=>{d.cur=ease(d.cur,d.goal,dt);d.spin.rotation.x=d.cur});
    }
  };
}

/* ── The broken key ────────────────────────────────────────────── */
function key(kit){
  const {B,scene,M}=kit;
  const bench=B.MeshBuilder.CreateBox("bench",{width:8,height:.3,depth:3.2},scene);bench.position.set(0,-1.6,-.6);bench.material=M.wood;kit.cast(bench);
  const tray=B.MeshBuilder.CreateBox("tray",{width:5,height:.12,depth:1.2},scene);tray.position.set(0,-1.38,.3);tray.material=M.pbr("felt","#2a1a12",0,.95,.2);kit.cast(tray);
  const piece=[
    ()=>{const t=B.MeshBuilder.CreateTorus("bow",{diameter:.9,thickness:.18,tessellation:48},scene);return t},
    ()=>{const c=B.MeshBuilder.CreateCylinder("shaft",{diameter:.16,height:1.9,tessellation:24},scene);c.rotation.z=Math.PI/2;const n=new B.Mesh("shaftRoot",scene);c.parent=n;return n},
    ()=>{const n=new B.Mesh("bitRoot",scene);const b=B.MeshBuilder.CreateBox("bit",{width:.8,height:.3,depth:.14},scene);b.parent=n;
      for(const x of [-.25,0,.25]){const t=B.MeshBuilder.CreateBox("ward",{width:.14,height:.3,depth:.14},scene);t.parent=n;t.position.set(x,-.28,0)}return n}
  ];
  const parts=[0,1,2].map(i=>{
    const m=piece[i]();m.material=M.oldBrass;
    for(const c of [m,...m.getChildMeshes()]){c.material=M.oldBrass;c.metadata={i};kit.cast(c)}
    const home=new B.Vector3(-2.5+i*2.5,-1.36,-1.3);m.position.copyFrom(home);m.scaling.setAll(1.35);
    if(i===2)m.rotation.x=Math.PI/2;
    return {m,home,goal:home.clone()};
  });
  // The finished key with three turning teeth.
  const whole=new B.TransformNode("key",scene);whole.position.set(0,.6,.1);whole.setEnabled(false);
  const bow=B.MeshBuilder.CreateTorus("bowBig",{diameter:1.5,thickness:.3,tessellation:64},scene);bow.parent=whole;bow.rotation.x=Math.PI/2;bow.position.x=-2.6;bow.material=M.brass;kit.cast(bow);
  const shaft=B.MeshBuilder.CreateCylinder("shaftBig",{diameter:.28,height:4,tessellation:32},scene);shaft.parent=whole;shaft.rotation.z=Math.PI/2;shaft.position.x=-.1;shaft.material=M.brass;kit.cast(shaft);
  const teeth=[0,1,2].map(k=>{
    const x=.9+k*.85;
    const stem=B.MeshBuilder.CreateBox("stem",{width:.26,height:.7,depth:.2},scene);stem.parent=whole;stem.position.set(x,-.45,0);stem.material=M.brass;stem.metadata={i:k};kit.cast(stem);
    const dial=B.MeshBuilder.CreateCylinder("toothDial",{diameter:.72,height:.14,tessellation:40},scene);dial.parent=whole;dial.rotation.x=Math.PI/2;dial.position.set(x,-1.05,-.04);dial.material=M.plate;dial.metadata={i:k};kit.cast(dial);
    const turn=new B.TransformNode("turn",scene);turn.parent=whole;turn.position.set(x,-1.05,-.13);
    const arrow=B.MeshBuilder.CreateCylinder("arrow",{diameterTop:0,diameterBottom:.22,height:.24,tessellation:3},scene);arrow.parent=turn;arrow.position.y=.2;arrow.scaling.z=.3;arrow.material=M.black;arrow.metadata={i:k};
    const tail=B.MeshBuilder.CreateBox("tail",{width:.05,height:.3,depth:.03},scene);tail.parent=turn;tail.material=M.black;tail.metadata={i:k};
    return {turn,cur:0,goal:0,first:true};
  });
  const north=plaque(kit,"↑ NORTH",1,.26);north.plate.position.set(1.75,-.95,.05);
  let joined=false;
  return {
    camera:{beta:Math.PI/2-.42},
    update(s){
      joined=s.joined;whole.setEnabled(joined);north.plate.setEnabled(joined);
      parts.forEach((p,i)=>{p.m.setEnabled(!joined);const k=s.selected.indexOf(i);p.goal=k<0?p.home.clone():new B.Vector3(-1.6+k*1.6,-1.05,.3)});
      teeth.forEach((t,i)=>{t.goal=-(s.wheels[i]%4)*Math.PI/2;if(t.first){t.cur=t.goal;t.first=false}});
    },
    tick(dt){
      parts.forEach(p=>B.Vector3.LerpToRef(p.m.position,p.goal,Math.min(1,dt*8),p.m.position));
      teeth.forEach(t=>{let d=t.goal-t.cur;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;t.cur+=d*Math.min(1,dt*8);t.turn.rotation.z=t.cur});
    }
  };
}
