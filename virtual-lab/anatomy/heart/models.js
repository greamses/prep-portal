// Parts are base64 text so the same static files work without a binary build step.
export async function loadModel(type,signal){
  if(!['cut','whole'].includes(type))throw Error('Unknown model')
  const parts=await Promise.all([0,1,2,3].map(async i=>{
    const url=new URL('./models/'+type+'.part0'+i,import.meta.url)
    const r=await fetch(url,{signal})
    if(!r.ok)throw Error('Model unavailable')
    const raw=atob((await r.text()).trim())
    const bytes=new Uint8Array(raw.length)
    for(let k=0;k<bytes.length;k++)bytes[k]=raw.charCodeAt(k)
    return bytes
  }))
  const result=new Uint8Array(parts.reduce((sum,p)=>sum+p.length,0))
  let offset=0
  for(const part of parts){result.set(part,offset);offset+=part.length}
  if(result.length!==(type==='whole'?1614479:1627766))throw Error('Incomplete heart model')
  return result.buffer
}
