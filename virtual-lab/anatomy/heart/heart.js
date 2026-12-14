// No remote imports. The initial poster, software path and WebGL path use the same mesh.
import * as THREE from './lib/three.module.min.js'
import {unpack,raster} from './raster.js'

const vertexShader=`
attribute float region;
attribute vec3 pigment;
varying vec3 n,p,c;
varying float selected;
uniform float picked;
void main(){
  n=normalMatrix*normal;
  p=position;
  c=pigment;
  selected=1.-step(.4,abs(region-picked));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
varying vec3 n,p,c;
varying float selected;
float hash(vec3 q){
  q=fract(q*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise3(vec3 q){
  vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f);
  vec3 x=vec3(1,0,0), y=x.yxz, z=x.zyx;
  return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
      mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
}
void main(){
  float coarse=noise3(p*8.);
  float grain=noise3(p*80.)-.5;
  float fibres=sin(121.*(p.y-.51*p.x+.38*sin(p.x+p.y*.57)+.084*coarse));
  vec3 N=normalize(n+vec3(grain*.066,grain*.072+fibres*.009,0.));
  float key=max(0.,dot(N,vec3(-.49,.66,.57)));
  float fill=max(0.,dot(N,vec3(.73,.24,.64)));
  float diff=.49+.62*key+.18*fill+.05*N.y;
  float spec=clamp(dot(N,vec3(-.277,.372,.886)),0.,1.);
  float shine=(.047*pow(spec,9.)+.198*pow(spec,56.)+.14*pow(spec,167.))*(.82+grain*.8);
  float rim=pow(1.-clamp(N.z,0.,1.),3.)*(.5+.3*N.y)+.74*pow(max(0.,dot(N,vec3(.85,.406,-.311))),3.);
  vec3 base=c*(1.+grain*.076+.016*fibres+.064*(coarse-.5));
  vec3 color=base*(diff+vec3(.046,0.,.04))+shine+vec3(.384,.56,.631)*rim;
  color+=selected*vec3(.07,.176,.165);
  gl_FragColor=vec4(color,1.);
}`
export function createHeart(host){
  const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-3.16,3.16,3.16,-3.16,.1,22)
  cam.position.z=9
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:{picked:{value:-1}}})
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true')
  let gl,ctx,soft,image,depth,mesh,data,lastSize,selection=-1,edge=650
  const records=new Map(),ray=new THREE.Raycaster(),ndc=new THREE.Vector2()
  function useSoftware(){
    if(ctx)return
    gl=null
    canvas.remove()
    soft=document.createElement('canvas')
    soft.setAttribute('aria-hidden','true')
    ctx=soft.getContext('2d')
    host.append(soft)
    lastSize=0
    if(mesh)draw()
  }
  try{
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(!context)throw Error('Using software drawing')
    gl=new THREE.WebGLRenderer({canvas,context,antialias:true,alpha:true,preserveDrawingBuffer:true})
    gl.debug.onShaderError=()=>{throw Error('Switching graphics mode')}
    gl.setClearColor(0,0)
    host.append(canvas)
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();useSoftware()})
  }catch{useSoftware()}
  function draw(){
    if(!mesh)return
    mesh.updateMatrixWorld()
    cam.updateMatrixWorld()
    const size=Math.round(Math.min(gl?1680:1250,Math.max(400,edge*Math.min(2,devicePixelRatio*1.12))))
    if(gl){
      try{
        if(size!==lastSize)gl.setSize(size,size,false)
        lastSize=size
        gl.render(scene,cam)
      }catch{useSoftware()}
    }else{
      if(lastSize!==size){
        soft.width=soft.height=size
        depth=new Float32Array(size*size)
        image=ctx.createImageData(size,size)
        lastSize=size
      }
      raster(data,mesh.matrixWorld.elements,image.data,depth,size,size,size/6.32,selection)
      ctx.putImageData(image,0,0)
    }
  }
  function prepare(buffer){
    const raw=unpack(buffer)
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.BufferAttribute(raw.xyz,3))
    geo.setAttribute('normal',new THREE.BufferAttribute(raw.norm,3))
    geo.setAttribute('pigment',new THREE.BufferAttribute(raw.color,3,true))
    geo.setAttribute('region',new THREE.BufferAttribute(raw.ids,1))
    geo.setIndex(new THREE.BufferAttribute(raw.indices,1))
    return {raw,obj:new THREE.Mesh(geo,material)}
  }
  return {
    set(kind,buffer){
      if(!records.has(kind))records.set(kind,prepare(buffer))
      if(mesh)scene.remove(mesh)
      const {raw,obj}=records.get(kind)
      mesh=obj;data=raw
      scene.add(mesh)
    },
    view(yaw,pitch,id,width){
      edge=width
      if(!mesh)return
      selection=id??-1
      material.uniforms.picked.value=selection
      mesh.rotation.set(pitch,yaw,0,'XYZ')
      draw()
    },
    pick(x,y){
      if(!mesh)return 0
      ndc.set(2*x-1,1-2*y)
      ray.setFromCamera(ndc,cam)
      let hit=ray.intersectObject(mesh,false)[0]
      return hit?data.ids[hit.face.a]:0
    },
    engine(){return gl?'WebGL':'software'}
  }
}
