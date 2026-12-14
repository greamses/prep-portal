import * as T from './three.module.js'
export function software(canvas,parts){
 let ctx=canvas.getContext('2d'),w,h,img,z,rgba,pts=new Float32Array(4*100000)
 const model=new T.Matrix4(),nm=new T.Matrix3(),rgb=new T.Color()
 let width,height,reduced=false
 function setSize(W,H){
 width=W;height=H
 const s=Math.min(reduced?1:1.5,Math.sqrt((reduced?385000:1600000)/(width*height)))
 w=canvas.width=Math.round(width*s);h=canvas.height=Math.round(height*s);img=ctx.createImageData(w,h);rgba=new Uint32Array(img.data.buffer);z=new Float32Array(w*h)
 }
 function render(scene,camera){
 camera.updateMatrixWorld();z.fill(0);rgba.fill(0)
 let f=h*.5*camera.projectionMatrix.elements[5]
 for(let p of parts){
 if(!p.on)continue
 model.multiplyMatrices(camera.matrixWorldInverse,p.o.matrixWorld)
 let a=model.elements,n=nm.getNormalMatrix(model).elements
 let g=p.geo,ao=g.attributes.color?.array,vs=g.attributes.position.array,ns=g.attributes.normal.array,idx=g.index.array
 rgb.copy(p.paint).convertLinearToSRGB()
 let polished=['Polished alloy','Steel','Brass','Heat tinted steel','Graphite'].includes(p.m),cast=p.m==='Cast aluminium',metal=polished||cast
 let R=rgb.r*255,G=rgb.g*255,B=rgb.b*255
 for(let i=0,j=0;i<vs.length;i+=3,j+=4){
 let x=vs[i],y=vs[i+1],t=vs[i+2],v=-1/(a[2]*x+a[6]*y+a[10]*t+a[14])
 pts[j]=w*.5+f*v*(a[0]*x+a[4]*y+a[8]*t+a[12])
 pts[j+1]=h*.5-f*v*(a[1]*x+a[5]*y+a[9]*t+a[13]);pts[j+2]=v
 x=ns[i];y=ns[i+1];t=ns[i+2]
 let l=n[0]*x+n[3]*y+n[6]*t,m=n[1]*x+n[4]*y+n[7]*t,q=n[2]*x+n[5]*y+n[8]*t
 let L=1/(Math.sqrt(l*l+m*m+q*q)||1);l*=L;m*=L;q*=L
 // Reflected studio panels, softened on the castings
 let u=2*l*q,vv=2*m*q,edge=1-Math.abs(q)
 let strip=Math.max(0,1-Math.abs(u+.57)*4.6)*Math.max(0,.94+.5*vv)
 let top=Math.max(0,1-Math.abs(vv-.76)*4),bounce=Math.max(0,1-Math.abs(vv+.58)*7)
 let spec=strip+top+Math.max(0,1-Math.abs(u-.88)*8)+.66*bounce
 let diffuse=Math.max(0,.55*q+.67*m-.48*l)
 pts[j+3]=Math.sqrt(ao?.[i]??1)*(metal?(cast?.32:.19)+diffuse*(cast?.56:.43)+(cast?.47:.89)*spec+.41*edge*edge:.42+.63*diffuse+.26*spec+.21*edge)

 }
 for(let k=0;k<idx.length;k+=3){
 let i=idx[k]*4,j=idx[k+1]*4,l=idx[k+2]*4
 let x=pts[i],y=pts[i+1],u=pts[j],v=pts[j+1],r=pts[l],s=pts[l+1]
 let det=(u-x)*(s-y)-(r-x)*(v-y)
 if(det>=-.0001||pts[i+2]<=0||pts[j+2]<=0||pts[l+2]<=0)continue
 let x0=Math.max(0,Math.ceil(Math.min(x,u,r))),x1=Math.min(w-1,Math.floor(Math.max(x,u,r))),y0=Math.max(0,Math.ceil(Math.min(y,v,s))),y1=Math.min(h-1,Math.floor(Math.max(y,v,s)))
 if(x1<x0||y1<y0)continue
 let du=(s-y)/det,dv=(y-v)/det
 for(let py=y0;py<=y1;py++){
 let A=(x0-x)*du-(py-y)*(r-x)/det,C=(x0-x)*dv+(py-y)*(u-x)/det
 for(let px=x0,e=py*w+x0;px<=x1;px++,e++,A+=du,C+=dv){
 let D=1-A-C;if(A<-.00001||C<-.00001||D<-.00001)continue
 let depth=A*pts[j+2]+C*pts[l+2]+D*pts[i+2];if(depth<=z[e])continue
 z[e]=depth
 let t=A*pts[j+3]+C*pts[l+3]+D*pts[i+3],light=Math.max(0,t-(metal?.9:1.08))*(metal?108:190)+((Math.imul(e,2654435761)>>>28)-7)*(cast?1.2:.41)
 rgba[e]=0xff000000|Math.min(255,t*R+light)|(Math.min(255,t*G+light)<<8)|(Math.min(255,t*B+light+3)<<16)
 }
 }
 }
 }
 const offsets=[1,-1,w,-w,3*w+3,-3*w-3,3*w-3,-3*w+3,8,-8,8*w,-8*w,14*w+10,-14*w-10,14*w-10,-14*w+10]
 for(let e=0;e<z.length;e++)if(z[e]){
 let factor=1
 for(let j=0;j<16;j++){let d=z[e+offsets[j]]/z[e];if(d>1.003&&d<1.25)factor-=.041}
 let col=rgba[e];rgba[e]=0xff000000|((col&255)*factor)|(((col>>8&255)*factor)<<8)|(((col>>16&255)*factor)<<16)
 }
 ctx.putImageData(img,0,0)
 }
 return {render,setSize,motion(active){if(reduced!==active){reduced=active;setSize(width,height);return true}}}
}
