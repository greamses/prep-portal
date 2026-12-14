// Groups retain their original identities. Break repeated parts into manageable sets.
export function divide(list,whole=false){
 if(list.length<2)return []
 let by=new Map()
 for(let p of list){
 const key=whole?p.g.label:p.meta||p.n
 if(!by.has(key))by.set(key,[])
 by.get(key).push(p)
 }
 if(!whole&&by.size===1){
 by.clear()
 for(let p of list){
 if(!by.has(p.n))by.set(p.n,[])
 by.get(p.n).push(p)
 }
 }
 let items=by.size===1?list.map(p=>({name:p.n,list:[p]})):[...by].map(([name,list])=>({name,list}))
 if(!whole&&items.length>12&&list.every(p=>p.meta===list[0].meta)&&list[0].meta.startsWith('Cylinder ')){
 const families=new Map()
 for(const p of list){
 const key=p.g.label.endsWith('pistons')?
 (/^Rod |^Connecting|^Big end|^Small end/.test(p.n)?'Connecting rod and bearings':/pin|retainer|circlip/i.test(p.n)?'Wrist pin and retainers':/ring/i.test(p.n)?'Piston rings':'Piston body and finish'):
 (/plug|electrode|strap/i.test(p.n)?'Spark plug':/spring|retainer|keeper|tappet/i.test(p.n)?'Valve springs and tappets':/cam/i.test(p.n)?'Cam lobes':'Valves and guides')
 if(!families.has(key))families.set(key,[])
 families.get(key).push(p)
 }
 if(families.size>1)items=[...families].map(([name,list])=>({name,list}))
 }
 if(!whole&&items.length>12){
 const size=Math.ceil(items.length/Math.min(10,Math.ceil(items.length/8)))
 const chunks=[]
 for(let i=0;i<items.length;i+=size){
 let chunk=items.slice(i,i+size),last=chunk.at(-1)
 chunks.push({name:chunk[0].name===last.name?chunk[0].name+' '+(i+1)+'–'+(i+chunk.length):chunk[0].name+' … '+last.name,list:chunk.flatMap(c=>c.list)})
 }
 items=chunks
 }
 for(let x of items)if(x.list.length===1)x.name=x.list[0].n+' #'+x.list[0].id
 return items
}
