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
  sand.bumpTexture=texture("nor_gl");sand.bumpTexture.level=.38;
  sand.diffuseTexture.uScale=sand.diffuseTexture.vScale=1.6;
  sand.specularColor=new B.Color3(.43,.34,.25);
  sand.specularPower=42;
  sand.bumpTexture.uScale=sand.bumpTexture.vScale=1.6;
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
  // A damp, sagging centre with a rough crumbling lip. Clones share one
  // dynamic buffer. Only the nearest pool needs to react to footsteps.
  const pool=B.MeshBuilder.CreateGround("quicksand",{width:4,height:5.18,subdivisions:36,updatable:true},scene);
  const p=pool.getVerticesData("position"),colors=[],indices=pool.getIndices(),normals=pool.getVerticesData("normal");
  const vertices=[],pools=[];
  for(let i=0;i<p.length;i+=3){
    const x=p[i],z=p[i+2];
    const grain=Math.sin(x*43+z*37)*Math.cos(z*62-x*14);
    const r=Math.hypot(x+.15*Math.sin(z*3),z*.73+.19*Math.sin(2*x));
    const edge=clamp(Math.min(2-Math.abs(x),2.58-Math.abs(z))/.75);
    const soft=clamp((2.22-Math.abs(z))/.52)*edge;
    const dry=1-soft;
    const y=.026+dry*(.046+.041*grain+.024*Math.sin(6*x+3*z))-
      soft*(.025+.215*Math.exp(-1.65*r*r))+.008*grain;
    const light=.33+.59*dry+.18*clamp(r/1.8)+.075*grain;
    colors.push(light,light*(1-.11*soft),light*(1-.19*soft),1);
    p[i+1]=y;
    vertices.push({x,z,y,soft,phase:r*11+Math.sin(3*x+z)});
  }
  pool.setVerticesData("color",colors,false,4);
  pool.material=sand;pool.setEnabled(false);
  function deform(t,x,z,pressure){
    for(let i=0;i<vertices.length;i++){
      const v=vertices[i];
      const d=(v.x-x)**2+(v.z-z)**2;
      const sink=pressure*(.21*Math.exp(-6*d)-.058*Math.exp(-10*(d-.45)**2));
      p[3*i+1]=v.y+v.soft*(.013*Math.sin(v.phase+t*1.85)+.008*Math.sin(v.z*6-t)-sink);
    }
    B.VertexData.ComputeNormals(p,indices,normals);
    pool.updateVerticesData("position",p);pool.updateVerticesData("normal",normals);
  }
  deform(0,0,0,0);
  let elapsed=0,last=0;
  return {add(h,wall){
    h.wall=wall;pools.push(h);
    const web=net.clone("rope net");
    web.position.copyFrom(h.pos).addInPlace(wall.scale(1.71));
    web.rotation.y=h.xAxis?0:Math.PI/2;web.setEnabled(true);
    const patch=pool.clone("sinking sand");
    patch.position.copyFrom(h.pos);patch.rotation.y=h.xAxis?Math.PI/2:0;patch.setEnabled(true);
  },animate(dt,pos){
    elapsed+=dt;
    if(elapsed-last<.062)return;
    last=elapsed;
    let nearest=11,near;
    for(const h of pools){
      const d=Math.hypot(pos.x-h.pos.x,pos.z-h.pos.z);
      if(d<nearest){nearest=d;near=h}
    }
    if(!near)return;
    const dx=pos.x-near.pos.x,dz=pos.z-near.pos.z;
    deform(elapsed,near.xAxis?-dz:dx,near.xAxis?dx:dz,clamp((1.2-pos.y)*3));
  }};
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
