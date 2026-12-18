import {pit,quicksand} from "./crossings.js";
import {point,range,V} from "./world.js";
import {fx} from "./sound.js";
const B=window.BABYLON;
const clamp=x=>Math.max(0,Math.min(1,x));

export function hazards(scene,path,grid,gates,prop,anchor=0){
  const list=[],pits=new Map();
  const positions=[],indices=[],uvs=[],normals=[];
  // Subdivide only at the lips of pits. The shaft is open geometry.
  function floor(x,z,w,d,y=0){
    const i=positions.length/3;
    for(const [a,b] of [[x,z],[x+w,z],[x+w,z+d],[x,z+d]]){
      positions.push(a,y,b);normals.push(0,1,0);uvs.push(a/4,b/4);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  let order=0,sand;
  for(let i=7;i<path.length-5;i+=13){
    if(Math.abs(anchor-i)<2){i-=12;continue}
    // Leave room before the seal for the floor spikes and after it for the coffer.
    if(gates.some(g=>i>=g.pathIndex-4&&i<=g.pathIndex+3)){i-=12;continue}
    const [r,c]=path[i],cell=grid[r][c];
    const prev=point(path[i-1]),next=point(path[i+1]);
    if(prev.x!==next.x&&prev.z!==next.z) {i-=12;continue}
    const xAxis=prev.x!==next.x;
    const kind=["pit","wall","drop","sand"][order%4];
    const wall=xAxis?new V(0,0,cell.n?-1:cell.s?1:0):new V(cell.w?-1:cell.e?1:0,0,0);
    if(kind==="sand"&&!(xAxis?cell.n&&cell.s:cell.w&&cell.e)){i-=12;continue}
    order++;
    const pos=point(path[i]),direction=next.subtract(prev).normalize();
    const h={index:i,kind,pos,xAxis,direction,elapsed:-1,spent:false};
    list.push(h);
    if(kind==="pit"||kind==="sand"){
      pits.set(cell,h);
      if(kind==="sand"){
        sand??=quicksand(scene);
        sand.add(h,wall);
      }
      continue;
    }
    const root=new B.TransformNode("rack",scene);
    root.position.copyFrom(pos);h.root=root;
    if(kind==="wall"){
      root.position.y=1.24;
      if(xAxis){root.position.z-=1.81;root.rotation.x=Math.PI/2}
      else{root.position.x-=1.81;root.rotation.z=-Math.PI/2}
    }else{root.position.y=3.25;root.rotation.x=Math.PI}
    const plate=prop("sockets",root);
    const teeth=prop("pikes",root);
    // The rack retracts within its socket without protruding into the
    // next passage. Mesh coordinates extend down from the tips.
    teeth.scaling.y=.18;
    teeth.position.y=.26;h.teeth=teeth;
    if(kind==="drop"){
      // A pressure tread is raised slightly above the road.
      const tread=prop("sockets",null);
      tread.position.copyFrom(pos);tread.scaling.set(1.45,2,1.45);
      h.tread=tread;
    }
    h.plate=plate;
  }
  const ground=scene.getMeshByName("ground");

  floor(-2,-24,4,22);
  for(const row of grid)for(const cell of row){
    const x=4*cell.c-2,z=4*cell.r-2,h=pits.get(cell);
    if(!h){floor(x,z,4,4);continue}
    if(h.kind==="pit")pit(h,scene,ground.material);
  }
  const data=new B.VertexData();Object.assign(data,{positions,indices,uvs,normals});
  const surface=new B.Mesh("causeway",scene);data.applyToMesh(surface);
  surface.material=ground.material;surface.material.backFaceCulling=false;
  ground.setEnabled(false);
  function update(pos,s,dt,notify){
    sand?.animate(dt);
    for(const h of list){
      const d=range(pos,h.pos);
      if(h.spent||d>7&&h.elapsed<0)continue;
      const along=h.xAxis?pos.x-h.pos.x:pos.z-h.pos.z;
      const across=h.xAxis?pos.z-h.pos.z:pos.x-h.pos.x;
      if(Math.abs(across)>1.98&&h.elapsed<0)continue;
      if(h.kind==="sand"){
        if(!s.climb&&Math.abs(along)<2.43&&pos.y<.96)return "sand";
        if(Math.abs(along)<5.6)notify(s.climb?"Move forward to crawl":"Quicksand - grab the wall net",240);
        continue;
      }
      if(h.kind==="pit"){
        if(Math.abs(along)<.8&&pos.y<.96)return "pit";
        if(Math.abs(along)<3.4)notify("Jump the gap",220);
        continue;
      }
      const drop=h.kind==="drop";
      if(h.elapsed<0){
        if(Math.abs(along)<4.3)notify(drop?"Pressure plate · roll as it clicks":"Spikes in the wall · dodge",300);
        if(Math.abs(along)>(drop?1.68:2.1))continue;
        h.elapsed=0;fx("latch");
        if(drop)h.tread.scaling.y=.55;
      }
      h.elapsed+=dt;
      const t=h.elapsed;
      const lift=clamp(Math.min((t-.32)/.14,(1.15-t)/.4));
      h.teeth.position.y=.26+lift*(drop?2.67:3.21);
      h.teeth.scaling.y=h.teeth.position.y/1.26;
      if(t>=.39&&!h.checked&&drop){
        h.checked=true;
        if(!s.roll)return "drop";
      }
      if(!drop&&Math.abs(across)<1.98&&lift>.55&&!s.roll&&Math.abs(along)<1.15&&across<lift*3.21-1.16)return "wall";
      if(t>1.2){h.elapsed=-1;h.checked=false;h.spent=drop}
    }
    return null;
  }
  return {list,update};
}

export function blood(scene){
  const texture=new B.DynamicTexture("blood",256,scene,false),ctx=texture.getContext();
  texture.hasAlpha=true;
  ctx.fillStyle="#750809";
  for(let i=0;i<115;i++){
    const a=Math.random()*Math.PI*2,r=Math.random()**2*114;
    ctx.beginPath();ctx.ellipse(128+r*Math.cos(a),128+r*Math.sin(a),2+Math.random()*(1-r/120)*22,1+Math.random()*8,a,0,Math.PI*2);ctx.fill();
  }
  texture.update();
  const mat=new B.StandardMaterial("blood",scene);
  mat.diffuseTexture=texture;mat.useAlphaFromDiffuseTexture=true;mat.specularColor=new B.Color3(.25,.02,.02);
  const pool=[];
  return (p,size)=>{
    const m=pool.length<14?B.MeshBuilder.CreateGround("spill",{width:1,height:1},scene):pool.shift();
    m.material=mat;m.position.set(p.x,.014+Math.random()*.006,p.z);m.rotation.y=Math.random()*6;
    m.scaling.set(size,1,size);pool.push(m);
  };
}
