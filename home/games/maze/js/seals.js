export const gateCount=10, attempts=3;

export function gateCuts(distance){
  return Array.from({length:gateCount},(_,i)=>Math.round(distance*(i+1)/(gateCount+1)));
}

export function closingWalls(scene,player){
  const B=window.BABYLON;
  const yaw=player.cam.rotation.y;
  const origin=player.body.position.clone();
  origin.y=1.9;
  const side=new B.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const stone=scene.getMaterialByName("wall");
  const slabs=[-1,1].map(sign=>{
    const slab=B.MeshBuilder.CreatePlane("closing stone",{width:8,height:3.8,sideOrientation:B.Mesh.DOUBLESIDE},scene);
    slab.material=stone;slab.rotation.y=yaw+Math.PI/2;
    return distance=>slab.position.copyFrom(origin).addInPlace(side.scale(sign*distance));
  });
  return t=>{
    const distance=2.12-2.08*Math.min(1,t/1.55)**2;
    for(const move of slabs)move(distance);
  };
}
