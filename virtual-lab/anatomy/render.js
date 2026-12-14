// The mesh & orthographic transforms are shared between WebGL and the software renderer.
export function unpack(buffer) {
  let dv=new DataView(buffer),n=dv.getUint32(0,true),nt=dv.getUint32(4,true),p=8,short=n<65536
  if(n>200000||n<100||nt>500000||buffer.byteLength!==8+n*13+nt*(short?6:12))throw Error("Incomplete geometry")
  let xyz=new Float32Array(n*3),norm=new Float32Array(n*3),color=new Uint8Array(n*3),ids=new Uint8Array(n)
  for(let i=0;i<n;i++){
    for(let a=i*3;a<i*3+3;a++,p+=2)xyz[a]=dv.getInt16(p,true)*.0001
    for(let a=i*3;a<i*3+3;a++,p++)norm[a]=dv.getInt8(p)/127
    for(let a=i*3;a<i*3+3;a++,p++)color[a]=dv.getUint8(p)
    ids[i]=dv.getUint8(p++)
  }
  const indices=short?new Uint16Array(buffer.slice(p)):new Uint32Array(buffer.slice(p))
  return {n,xyz,norm,color,ids,indices,work:new Float32Array(6*n)}
}
// Small triangle rasterizer for classrooms without hardware acceleration.
export function raster(m,mat,rgba,depth,w,h,scale,sel=-1) {
  const {n,xyz,norm,color,ids,indices,work:t}=m
  rgba.fill(0);depth.fill(-1000)
  const a=mat[0],b=mat[4],c=mat[8],d=mat[1],e=mat[5],f=mat[9],g=mat[2],j=mat[6],k=mat[10]
  for(let i=0,v=0,u=0;i<n;i++,v+=3,u+=6) {
    let x=xyz[v],y=xyz[v+1],z=xyz[v+2]
    t[u]=(a*x+b*y+c*z+mat[12])*scale+w/2
    t[u+1]=h/2-(d*x+e*y+f*z+mat[13])*scale
    t[u+2]=g*x+j*y+k*z+mat[14]
    if(m.inside){let dep=-t[u+2];t[u]=w/2+(t[u]-w/2)/dep;t[u+1]=h/2+(t[u+1]-h/2)/dep}
    x=norm[v];y=norm[v+1];z=norm[v+2]
    let nx=a*x+b*y+c*z,ny=d*x+e*y+f*z,nz=g*x+j*y+k*z
    let l=1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-8)
    nx*=l; ny*=l; nz*=l
    let kd=Math.max(0,-.49*nx+.66*ny+.57*nz),fill=Math.max(0,.73*nx+.24*ny+.64*nz)
    let dif=.5+.62*kd+.18*fill+.05*ny
    let spec=Math.max(0,-.277*nx+.372*ny+.886*nz)
    let shiny=11*Math.pow(spec,9)+57*Math.pow(spec,58)
    let rim=Math.pow(1-Math.max(0,nz),3)*(.5+.30*ny)+.74*Math.pow(Math.max(0,.85*nx+.406*ny-.311*nz),3)
    if(m.portrait||ids[i]>=m.faceStart&&ids[i]<=m.faceEnd){shiny*=.27;rim*=.53}
    let pick=ids[i]===sel?1:0
    t[u+3]=color[v]*(dif+.046)+shiny+98*rim+pick*18
    t[u+4]=color[v+1]*dif+shiny+143*rim+pick*45
    t[u+5]=color[v+2]*(dif+.04)+shiny+161*rim+pick*42
  }
  for(let i=0;i<indices.length;i+=3) {
    let A=indices[i]*6,B=indices[i+1]*6,C=indices[i+2]*6
    let ax=t[A],ay=t[A+1],bx=t[B],by=t[B+1],cx=t[C],cy=t[C+1]
    let x1=bx-ax,y1=by-ay,x2=cx-ax,y2=cy-ay,det=x1*y2-y1*x2
    if(m.inside?(Math.abs(det)<.00001||Math.max(t[A+2],t[B+2],t[C+2])>-.025):det>=-.00001)continue
    let sx=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),ex=Math.min(w-1,Math.max(ax,bx,cx)|0)
    let sy=Math.max(0,Math.ceil(Math.min(ay,by,cy))),ey=Math.min(h-1,Math.max(ay,by,cy)|0)
    let ux=y2/det,uy=-x2/det,vx=-y1/det,vy=x1/det
    for(let j=sy;j<=ey;j++) {
      let u=(sx-ax)*ux+(j-ay)*uy,v=(sx-ax)*vx+(j-ay)*vy
      for(let x=sx,r=j*w+x;x<=ex;x++,r++,u+=ux,v+=vx){
        let l=1-u-v
        if(u<0||v<0||l<0)continue
        let z=t[A+2]*l+t[B+2]*u+t[C+2]*v
        if(depth[r]>=z)continue
        depth[r]=z;m.hit[r]=ids[A/6]
        let D=r*4
        rgba[D]=t[A+3]*l+t[B+3]*u+t[C+3]*v
        rgba[D+1]=t[A+4]*l+t[B+4]*u+t[C+4]*v
        rgba[D+2]=t[A+5]*l+t[B+5]*u+t[C+5]*v; rgba[D+3]=255
      }
    }
  }
}
