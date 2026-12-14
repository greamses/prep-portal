const chunks={"feet":["feet0.txt"],"hands":["hands0.txt"],"body": ["body0.txt", "body1.txt"], "systems": ["systems0.txt", "systems1.txt", "systems2.txt"], "pinna": ["pinna0.txt", "pinna1.txt"], "heart": ["heart0.txt", "heart1.txt", "heart2.txt"], "studies": ["studies0.txt", "studies1.txt"], "face": ["face0.txt"]}
import * as T from './heart/lib/three.module.min.js'

// Each collection is installed atomically. The procedural version stays usable on slow connections.
async function decode(files,targets,controller){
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
// The two large overview upgrades replace their procedural geometry permanently.
// Optional studies return to their original geometry when evicted.
export function loader(parts,ears,update,spares=1){
 const targets=new Map(parts.map(p=>[p.name,p]))
 for(const p of Object.values(ears).flat())targets.set('ear:'+p.name,p)
 const pending=new Map(),active=new Map()
 const permanent=key=>key==='body'||key==='systems'
 function request(key){
  if(active.has(key)){
   const saved=active.get(key)
   active.delete(key);active.set(key,saved)
   return Promise.resolve(true)
  }
  if(pending.has(key))return pending.get(key).promise
  const job={controller:new AbortController()}
  pending.set(key,job)
  job.promise=decode(chunks[key],targets,job.controller).then(list=>{
   if(pending.get(key)!==job)return null
   const restore=permanent(key)?[]:list.map(([p])=>[p,p.geo])
   for(const [part,geo,rgb] of list)part.geo=[[geo,part.geo[0]?.[1]||'ffffff',rgb]]
   active.set(key,restore)
   update(list.map(entry=>entry[0]),key)
   return true
  }).catch(error=>{
   if(pending.get(key)!==job)return null
   console.warn('Keeping procedural anatomy',key,error)
   return false
  }).finally(()=>{if(pending.get(key)===job)pending.delete(key)})
  return job.promise
 }
 request.ready=key=>active.has(key)
 request.retain=keys=>{
  for(const [key,job] of pending)if(!keys.has(key)){
   pending.delete(key);job.controller.abort()
  }
  const unused=[...active.keys()].filter(key=>!keys.has(key)&&!permanent(key))
  for(const key of unused.slice(0,Math.max(0,unused.length-spares))){
   const removed=active.get(key)
   for(const [part,geo] of removed){part.geo[0][0].dispose();part.geo=geo}
   active.delete(key)
   update(removed.map(([p])=>p),key)
  }
 }
 return request
}
