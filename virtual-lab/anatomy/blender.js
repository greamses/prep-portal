const chunks={"body": ["body0.txt", "body1.txt"], "systems": ["systems0.txt", "systems1.txt", "systems2.txt"], "pinna": ["pinna0.txt", "pinna1.txt"], "heart": ["heart0.txt", "heart1.txt", "heart2.txt"], "studies": ["studies0.txt", "studies1.txt"], "face": ["face0.txt"]}
import * as T from './heart/lib/three.module.min.js'

// Each collection is installed atomically. The procedural version stays usable on slow connections.
async function decode(files,targets){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),45000)
 let encoded
 try{
  encoded=await Promise.all(files.map(async file=>{
   const res=await fetch(new URL('./web/'+file,import.meta.url),{signal:controller.signal})
   if(!res.ok)throw Error(file)
   return (await res.text()).trim()
  }))
 }finally{clearTimeout(timer)}
 const raw=atob(encoded.join('')), bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const data=new DataView(await new Response(stream).arrayBuffer())
 let offset=0
 function u32(){offset+=4;return data.getUint32(offset-4,true)}
 function delta(){offset+=2;return data.getUint16(offset-2,true)}
 function float(){offset+=4;return data.getFloat32(offset-4,true)}
 const result=[], decoder=new TextDecoder()
 while(offset<data.byteLength){
  const len=u32(),n=u32(),count=u32()
  const low=[float(),float(),float()],scale=[float(),float(),float()]
  const label=decoder.decode(new Uint8Array(data.buffer,offset,len))
  offset+=len
  const part=targets.get(label)
  if(!part||n>65535||count%3||offset+9*n+2*count>data.byteLength)throw Error(label)
  const xyz=new Float32Array(n*3),rgb=new Uint8Array(n*3),index=new Uint16Array(count)
  for(let d=0;d<3;d++)for(let i=d,v=0;i<xyz.length;i+=3){
   v=(v+delta())&65535
   xyz[i]=low[d]+scale[d]*v
  }
  for(let d=0;d<3;d++)for(let i=d;i<rgb.length;i+=3)rgb[i]=data.getUint8(offset++)
  for(let i=0,v=0;i<count;i++){
   index[i]=v=(v+delta())&65535
   if(v>=n)throw Error(label)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(xyz,3))
  geo.setIndex(new T.BufferAttribute(index,1))
  geo.computeVertexNormals()
  result.push([part,geo,rgb])
 }
 return result
}
export async function install(parts,ears,update){
 const targets=new Map(parts.map(p=>[p.name,p]))
 for(const p of Object.values(ears).flat())targets.set('ear:'+p.name,p)
 const ready=new Set()
 async function load(keys){
  for(const key of keys){
   try{
    const list=await decode(chunks[key],targets)
    for(const [part,geo,rgb] of list)part.geo=[[geo,part.geo[0]?.[1]||'ffffff',rgb]]
    ready.add(key)
    update(list.map(entry=>entry[0]),key)
   }catch(error){console.warn('Keeping procedural anatomy',key,error)}
  }
 }
 await Promise.all([load(['pinna','face','studies']),load(['body','systems','heart'])])
 return ready
}
