import {V,material} from "./world.js";
const B=window.BABYLON;
const clamp=x=>Math.min(1,Math.max(0,x));

// Join two chipped stone lips to the floor. Several progressively darker
// rings down each face give the shaft depth even without real-time shadows.
export function pit(h,scene,stone){
  const positions=[],indices=[],colors=[],uvs=[],normals=[];
  const steps=27;
  for(const side of [-1,1]){
    let prev;
    for(const [radius,y,shade] of [[2,0,1],[1.29,0,.9],[1.09,.018,1.27],[.88,-.035,1.09],[.78,-.29,.78],[.92,-1,.27],[1.1,-3,.04],[1.1,-7,0],[0,-7,0]]){
      const start=positions.length/3;
      for(let i=0;i<=steps;i++){
        const lateral=4*i/steps-2;
        const noise=Math.sin(113*i+h.index+side*37)*Math.cos(17*i+y);
        const along=side*(radius+(radius>0&&radius<2?noise*.17:0));
        const px=h.pos.x+(h.xAxis?along:lateral),pz=h.pos.z+(h.xAxis?lateral:along);
        const depth=y+(y<0?noise*.09:y>0?noise*.075:0);
        positions.push(px,depth,pz);
        uvs.push((px+(h.xAxis?side*depth:0))/4,(pz+(h.xAxis?0:side*depth))/4);
        colors.push(shade,shade,shade,1);
        if(prev!=null&&i){
          const a=prev+i,b=start+i;
          const tris=[a-1,a,b,b,b-1,a-1];
          if(side!==(h.xAxis?1:-1))tris.reverse();
          indices.push(...tris);
        }
      }
      prev=start;
    }
  }
  B.VertexData.ComputeNormals(positions,indices,normals);
  const mesh=new B.Mesh("fractured stone",scene);
  const data=new B.VertexData();
  Object.assign(data,{positions,indices,colors,uvs,normals});data.applyToMesh(mesh);
  mesh.material=stone;mesh.freezeWorldMatrix();
}

export function quicksand(scene){
  const sand=material(scene,"silt","#f2be73",.04);
  const texture=id=>new B.Texture(new URL("./scans/sandy_gravel_"+id+".jpg",import.meta.url).href,scene);
  sand.diffuseTexture=texture("diff");
  sand.bumpTexture=texture("nor_gl");sand.bumpTexture.level=.55;
  sand.diffuseTexture.uScale=sand.diffuseTexture.vScale=1.6;
  sand.specularColor=new B.Color3(.35,.22,.1);
  const hemp=material(scene,"hemp","#ce9955",.19);
  hemp.diffuseTexture=scene.getMeshByName("ground").material.diffuseTexture;
  const strands=[];
  function rope(path,radius){
    const m=B.MeshBuilder.CreateTube("strand",{path,radius,tessellation:6},scene);
    m.material=hemp;strands.push(m);
  }
  // All nets share the same woven, slightly sagging geometry.
  for(let i=0;i<=14;i++){
    const x=4*(i/14-.5);
    rope(Array.from({length:10},(_,j)=>new V(x,.22+j*.27-.09*(1-x*x/4),Math.sin(j*2+i)*.015)),i%14?.019:.04);
  }
  for(let j=0;j<=9;j++){
    rope(Array.from({length:15},(_,i)=>{
      const x=4*(i/14-.5);
      return new V(x,.22+j*.27-.09*(1-x*x/4),.023*((i+j)%2?1:-1));
    }),j%9?.021:.04);
  }
  const net=B.Mesh.MergeMeshes(strands,true);
  net.setEnabled(false);
  const pool=B.MeshBuilder.CreateGround("quicksand",{width:4,height:4.92,subdivisions:28},scene);
  const p=pool.getVerticesData("position"),colors=[];
  for(let i=0;i<p.length;i+=3){
    const r=Math.hypot(p[i],p[i+2]*.81);
    const edge=clamp((1.62-r)*2);
    p[i+1]=.023+edge*(.035*Math.sin(22*r+Math.atan2(p[i],p[i+2]))-.13/(r+.5));
    const ring=Math.sin(16*r+2*Math.atan2(p[i],p[i+2]));
    const light=.27+.73*clamp(r/1.55)+.17*edge*ring;
    colors.push(light,light,light,1);
  }
  pool.setVerticesData("position",p);pool.setVerticesData("color",colors,false,4);
  pool.createNormals();pool.material=sand;pool.setEnabled(false);
  return {add(h,wall){
    h.wall=wall;
    const web=net.clone("rope net");
    web.position.copyFrom(h.pos).addInPlace(wall.scale(1.71));
    web.rotation.y=h.xAxis?0:Math.PI/2;web.setEnabled(true);
    const patch=pool.clone("sinking sand");
    patch.position.copyFrom(h.pos);patch.rotation.y=h.xAxis?Math.PI/2:0;patch.setEnabled(true);
  },animate(dt){sand.bumpTexture.vOffset+=.047*dt}};
}

export function bank(list,p){
  return list.find(h=>{
    if(h.kind!=="sand")return false;
    const delta=p.subtract(h.pos),d=Math.abs(V.Dot(delta,h.direction));
    return d>=2.43&&d<5.25&&Math.abs(V.Dot(delta,h.wall))<1.53;
  });
}

export function grip(h,player,s){
  const p=player.body.position,origin=p.clone();
  const axis=h.direction.scale(V.Dot(p.subtract(h.pos),h.direction)<0?1:-1);
  const angle=Math.atan2(axis.x,axis.z);
  let mount=0,progress=0;
  player.stop();
  s.climb={phase:0,move(input,dt){
    const old=p.clone();
    mount=clamp(mount+dt*1.65);
    if(mount===1)progress+=Math.min(1,Math.max(-1,input.y||input.x))*dt*1.35;
    const distance=progress-1.9;
    const blend=clamp((distance-1.82)/.94);
    const pose=s.climb;
    pose.phase=progress*7;
    const target=h.pos.add(axis.scale(distance)).add(h.wall.scale(1.27*(1-blend)));
    target.y=.9+(.37+.05*Math.cos(pose.phase*2))*(1-blend);
    V.LerpToRef(origin,target,mount*mount*(3-2*mount),p);
    player.face(angle);
    player.body.rotation.y=Math.atan2(h.wall.x,h.wall.z);
    if(progress<0||blend===1){
      if(progress<0)p.copyFrom(origin);
      player.face(angle);s.climb=null;
    }
    return V.Distance(old,p);
  }};
}
