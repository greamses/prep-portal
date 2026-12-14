import * as T from './three.module.js'
const {PI,cos,sin,sqrt}=Math,tau=2*PI
export const parts=[],groups={},moves=[],root=new T.Group(),batches=[],vec=T.Vector3
const mats={Porcelain:0xedece4,'Satin blue':0x185c83,'Cast aluminium':0xbac0c6,'Polished alloy':0xe4e8ea,Graphite:0x474e56,Rubber:0x202329,'Heat tinted steel':0xd3aa87,'Yellow enamel':0xffbd12,Recess:0x121319,Brass:0xe2ab57,Steel:0xb2bbc3}
const base=new T.MeshStandardMaterial({metalness:.49,roughness:.35}), U=new vec(1,1,1)
function node(parent,x=0,y=0,z=0,a=0){let o=new T.Object3D;parent.add(o);o.position.set(x,y,z);o.rotation.y=a;return o}
function group(name,x,y,z,internal=true){
 let o=node(root);o.dir=new vec(x,y,z);o.internal=internal;o.label=name;o.list=[];groups[name]=o;return o
}
let G
function add(o,n,m,geo,meta=''){
 const p={id:String(parts.length+1).padStart(4,'0'),o,n,m,g:G,geo,meta,col:new T.Color(mats[m]??0xaaaaaa)}
 parts.push(p);G.list.push(p);o.userData.part=p;return p
}
export const cylinders=[]
function texture(){
 const n=256,b=new Uint8Array(n*n*4)
 for(let i=0;i<b.length;i+=4){let v=128+55*(Math.random()+Math.random()-1);b[i]=b[i+1]=b[i+2]=v;b[i+3]=255}
 let t=new T.DataTexture(b,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
}
const finishes={'Polished alloy':[.96,.175],Steel:[.93,.255],Graphite:[.79,.31],'Heat tinted steel':[.88,.24],Brass:[.91,.22],'Cast aluminium':[.78,.391],Rubber:[.015,.62],Recess:[0,.88],'Satin blue':[.58,.32]}
function finish(m){
 let mat=base.clone();[mat.metalness,mat.roughness]=finishes[m]||[.12,.32]
 return mat
}
export async function build(scene){
 const rough=texture(),ambient=await fetch('./ambient.bin').then(r=>r.ok?r.arrayBuffer():null).then(b=>new Uint8Array(b)).catch(()=>[]);let start=0

 const resp=await fetch('./motor.bin');if(!resp.ok)throw Error('Engine geometry missing')
 const buf=await new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),b=new Uint8Array(buf),dec=new TextDecoder
 for(let h=0;h<b.length;){
 let end=h+1+b[h],[g,n,m,v,t]=JSON.parse(dec.decode(b.subarray(h+1,end)));h=end
 let data=new Int16Array(buf.slice(h,h+12*v)),pos=new Float32Array(3*v),norm=new Float32Array(3*v);h+=12*v
 for(let i=0;i<v;i++)for(let j=0;j<3;j++){pos[i*3+j]=data[i*6+j]/40;norm[i*3+j]=data[i*6+j+3]/32767}
 let geo=new T.BufferGeometry;geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(norm,3));geo.setIndex(new T.BufferAttribute(new Uint16Array(buf.slice(h,h+2*t)),1));h+=2*t
 geo.computeBoundingBox();let center=geo.boundingBox.getCenter(new vec);geo.translate(...center.clone().negate().toArray())
 let s=g.startsWith('Left')?-1:1
 G=groups[g]||group(g,...(g.includes('plenum')?[s*155,0,495]:g.includes('runners')?[s*80,0,250]:g.includes('head')?[s*340,0,220]:g.includes('header')?[s*540,0,10]:g.includes('Rear')?[0,480,0]:g.includes('Front')?[0,-320,0]:g.includes('drive')?[0,-610,0]:[0,0,-270]),false)
 let mat=finish(m)
 let uv=new Float32Array(2*v),color=new Float32Array(3*v)
 for(let i=0;i<v;i++){
 const k=i*3,ao=(ambient[start+i]??255)/255
 color.fill(ao,k,k+3)
 uv[i*2]=(pos[k]+pos[k+2]*.54)/192;uv[i*2+1]=(pos[k+1]+pos[k+2]*.71)/192
 }
 start+=v;geo.setAttribute('color',new T.BufferAttribute(color,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 mat.vertexColors=true
 if(m==='Satin blue'||m==='Cast aluminium'||m==='Heat tinted steel'){
 mat.bumpMap=rough;mat.bumpScale=m==='Satin blue'?.18:.22
 }

 let o=new T.Mesh(geo,mat);o.position.copy(center);G.add(o);const p=add(o,n,m,geo);mat.color.copy(p.col);p.shell=true
 }
 mechanics()
 details()
 drives()
 const map=new Map
 for(let p of parts)if(!p.shell){let key=p.geo.uuid+p.m;if(!map.has(key))map.set(key,[]);map.get(key).push(p)}
 for(let list of map.values()){let mesh=new T.InstancedMesh(list[0].geo,finish(list[0].m),list.length);mesh.frustumCulled=false;mesh.userData.list=list;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);batches.push(mesh);scene.add(mesh)}
 scene.add(root)
}
const hex=new T.CylinderGeometry(1,1,1,6),fine=new T.CylinderGeometry(1,1,1,64),cyl=new T.CylinderGeometry(1,1,1,24),box=new T.BoxGeometry(),ring=new T.TorusGeometry(1,.041,6,32),steel='Steel',alloy='Polished alloy',brass='Brass',dark='Graphite',red='Satin blue'
let meta=''
function piece(o,n,m,geo,x,y,z,a,b,c){
 let u=node(o,x,y,z);u.scale.set(a,b,c);add(u,n,m,geo,meta);return u
}
function disc(o,n,m,x,y,z,r,h,up=false){let u=piece(o,n,m,n.includes("hex")?hex:r>=9?fine:cyl,x,y,z,r,h,r);if(up)u.rotation.x=PI/2;return u}
function rect(o,n,m,...args){return piece(o,n,m,box,...args)}
function loop(o,n,m,z,r){let u=piece(o,n,m,ring,0,0,z,r,r,r);return u}
function mechanics(){
 let shaft=group('Crankshaft',0,0,-80),cr=node(shaft,0,0,96);G=shaft
 moves.push(a=>cr.rotation.y=a)
 for(let i=0;i<5;i++)disc(cr,'Main journal',alloy,0,(i-2)*102,0,23,64)
 for(let j=0;j<4;j++){
 let y=(j-1.5)*102,d=j===0||j===3?1:-1
 disc(cr,'Crankpin',alloy,0,y,40.5*d,18,52)
 for(let k of [-1,1]){
 rect(cr,'Crank web',steel,0,y+k*31,9*d,46,14,106)
 disc(cr,'Counterweight',dark,0,y+k*31,-33*d,30,16)
 }
 }
 let plugs=[]
 for(let s of [-1,1]){
 let side=s===1?'Right':'Left',bank=s*PI/4
 let pg=group(side+' pistons',s*90,0,65),vg=group(side+' valvetrain',s*182,0,180)
 let bankNode=node(pg,0,0,96,bank),head=node(vg,0,0,96,bank)
 for(let k of [-1,1]){
 G=vg;meta=k===1?'Exhaust cam':'Intake cam'
 let cam=node(head,k*24,0,312)
 disc(cam,'Camshaft',steel,0,0,0,10,446)
 moves.push(a=>cam.rotation.y=a/2)
 for(let i=-2;i<=2;i++)disc(cam,'Cam journal',alloy,0,i*102,0,14,16)
 }
 for(let j=0;j<4;j++){
 const y=(j-1.5)*102+s*10,phase=j===0||j===3?0:PI,offset=(j>=2?tau:0)
 meta='Cylinder '+(j+1+(s===1?4:0));G=pg
 let piston=node(bankNode,0,y),rod=node(bankNode,0,y)
 disc(piston,'Piston skirt',steel,0,0,3,43,48,true);disc(piston,'Piston crown',alloy,0,0,31,44,10,true)
 for(let z of [10,16,22])loop(piston,z===10?'Oil control ring':'Compression ring',dark,z,43)
 disc(piston,'Wrist pin',alloy,0,0,0,9,90)
 for(let k of [-1,1]){
 disc(piston,'Pin retainer',brass,0,k*45,0,7,2)
 disc(rod,'Rod bolt',alloy,k*17,0,-14,3,24,true)
 }
 rect(rod,'Connecting rod',steel,0,0,73,19,13,145)
 for(let k of [-1,1])rect(rod,'Rod flange',alloy,k*9,0,73,4,18,127)
 disc(rod,'Big end',steel,0,0,0,25,18);disc(rod,'Rod bearing',brass,0,0,0,19,20);disc(rod,'Small end',brass,0,0,145,14,16)
 moves.push(a=>{let q=a+phase-bank,x=40.5*sin(q),z=40.5*cos(q);rod.position.set(x,y,z);rod.rotation.y=-Math.asin(x/145);piston.position.z=z+sqrt(145**2-x*x)})
 G=vg
 const event={label:meta,piston,phase:0};cylinders.push(event);plugs.push({head,y,event,vg})
 moves.push(a=>event.phase=((a+phase-bank+offset+tau)%(2*tau))*180/PI)
 for(let k of [-1,1])for(let r of [-1,1]){
 let v=node(head,k*24,y+r*19,235),fixed=node(head,k*24,y+r*19,235)
 let name=k===1?'Exhaust':'Intake'
 disc(v,name+' valve',alloy,0,0,0,15,4,true);disc(v,'Valve stem',steel,0,0,26,3,52,true)
 disc(v,'Spring retainer',brass,0,0,48,11,3,true);disc(v,'Bucket tappet',steel,0,0,55,12,10,true)
 disc(fixed,'Valve guide',brass,0,0,14,6,17,true);disc(fixed,'Stem seal','Rubber',0,0,23,7,3,true)
 loop(fixed,'Valve seat',alloy,1,15)
 for(let e of [-1,1])rect(v,'Valve keeper',dark,e*3,0,50,3,6,5)
 let points=Array.from({length:81},(_,i)=>new vec(9*cos(i*.5),9*sin(i*.5),22*i/80))
 let spring=piece(fixed,'Valve spring',steel,new T.TubeGeometry(new T.CatmullRomCurve3(points),80,1.4,5),0,0,24,1,1,1)
 let cam=node(head,k*24,y+r*19,312)
 disc(cam,'Cam lobe',dark,0,0,-5,14,14)
 moves.push(a=>{let q=a+phase-bank+offset-(k===1?1.5:2.5)*PI,lift=9*Math.max(0,cos(q/2)*3.4142-2.4142);v.position.z=235-lift;spring.scale.z=1-lift/22;cam.rotation.y=q/2})
 }
 }
 G=group(side+' timing chain',s*60,s===1?-210:-110,20)
 let chain=node(G,0,s===1?-244:-228,96,bank)
 const L=312,R=33,len=L*2+tau*R,N=200,pitch=len/N
 for(let k of [0,L]){
 meta=k?'Upper drive':'Lower drive'
 let gear=node(chain,0,0,k);disc(gear,'Sprocket',steel,0,0,0,R-2,7);disc(gear,'Sprocket hub',brass,0,0,0,13,14)
 for(let i=0;i<50;i++){let a=i*tau/50;rect(gear,'Sprocket tooth',alloy,32*sin(a),0,32*cos(a),2,6,3).rotation.y=a}
 moves.push(a=>gear.rotation.y=a)
 }
 function locate(o,d){
 d%=len
 let x,z,t
 if(d<L){x=-R;z=d;t=0}
 else if(d<L+PI*R){t=(d-L)/R;x=-R*cos(t);z=L+R*sin(t)}
 else if(d<2*L+PI*R){x=R;z=2*L+PI*R-d;t=PI}
 else{t=PI+(d-2*L-PI*R)/R;x=-R*cos(t);z=R*sin(t)}
 o.position.set(x,0,z);o.rotation.y=t
 }
 for(let i=0;i<N;i++){
 meta='Link '+(i+1);let l=node(chain)
 disc(l,'Chain pin',steel,0,0,0,.8,12);disc(l,'Chain bushing',brass,0,0,0,1.2,8);disc(l,'Chain roller',dark,0,0,0,1.75,7)
 for(let k of [-1,1]){
 rect(l,i%2?'Outer link plate':'Inner link plate',i%2?steel:alloy,0,k*(4+i%2),pitch/2,3.5,.9,pitch+1)
 disc(l,'Pin end cap',brass,0,k*6,0,1.1,.6)
 }
 moves.push(a=>locate(l,i*pitch+a*R))
 }
 }

 for(const {head,y,event,vg} of plugs){
 G=vg;meta=event.label
 disc(head,'Spark plug shell',alloy,0,y,254,8,25,true)
 disc(head,'Spark plug hex',steel,0,y,269,10,8,true)
 disc(head,'Spark plug insulator','Porcelain',0,y,286,6,27,true)
 disc(head,'Spark plug terminal',brass,0,y,303,3.7,8,true)
 disc(head,'Centre electrode',alloy,0,y,238,1.4,8,true)
 rect(head,'Ground electrode',steel,4,y,237,2,2,12)
 rect(head,'Ground strap',steel,2,y,231,6,2,1.8)
 }
 for(let p of parts)if(p.meta.startsWith('Cylinder '))p.cylinder=cylinders.find(c=>c.label===p.meta)
}

function details(){
 const lip=new T.TorusGeometry(1,.018,8,64)
 function bead(o,n,m,x,y,z,r){piece(o,n,m,lip,x,y,z,r,r,r).rotation.x=PI/2}
 G=groups['Accessory drive']
 for(let [x,z,r] of [[0,96,78],[-196,146,48],[-78,238,34],[86,243,39],[198,139,53],[5,197,22]]){
 meta='Pulley Ø '+2*r+' mm'
 for(let f of [.44,.755,.91])bead(G,'Turned rim',f===.91?steel:alloy,x,f<.5?-330:f<.8?-325:-320,z,f*r)
 for(let j=0;j<8;j++)bead(G,'Bore chamfer',steel,x+r*.61*cos(j*PI/4),-328,z+r*.61*sin(j*PI/4),r*.1)
 }
 G=groups['Rear flywheel'];meta=''
 for(let r of [96,99,126,131])bead(G,'Friction track',steel,0,268.5,132,r)
 for(let j=0;j<12;j++){
 let x=72*sin(j*PI/6),z=132+72*cos(j*PI/6)
 disc(G,'Balance pocket','Recess',x,274,z,10,1);bead(G,'Bore chamfer',alloy,x,274.6,z,10)
 }
 for(let s of [-1,1]){
 let side=s>0?'Right':'Left'
 G=groups[side+' four into one header']
 for(let r of [37,50])bead(G,'Collector lip',alloy,s*365,416,94,r)
 for(let j=0;j<6;j++){
 let x=s*365+46*sin(j*PI/3),z=94+46*cos(j*PI/3)
 disc(G,'Flange hex bolt',steel,x,418,z,5.4,6)
 disc(G,'Socket recess','Recess',x,421,z,2.8,.5)
 }
 for(let j=0;j<4;j++){
 let x=s*(344+43*(j%2)),z=72+43*Math.floor(j/2)
 for(let y of [292,296,312])bead(G,'Weld seam',y===296?brass:steel,x,y,z,20.3)
 }
 G=groups[side+' intake plenum']
 let o=node(G,s*90,0,489,s*.29)
 for(let y of [281,286,292,298,303,310])bead(o,'Intake cuff',y===281||y===303?alloy:'Rubber',0,y,6,48)
 disc(o,'Throttle plate',brass,0,314,6,39,2)
 rect(o,'Throttle spindle',steel,0,316,6,81,4,6)
 for(let x of [-20,20])disc(o,'Plate screw',dark,x,319,6,3,2)
 }
 for(let c of cylinders){
 G=groups[c.label.split(' ')[1]>4?'Right pistons':'Left pistons'];meta=c.label
 for(let z of [-16,-13,-10,-7,6,13,19,25])piece(c.piston,'Machining band',z<0?steel:alloy,lip,0,0,z,43,43,18)
 for(let k of [-1,1])bead(c.piston,'Pin circlip',dark,0,k*46,0,6.6)
 }
 for(let p of parts)if(p.meta.startsWith('Cylinder '))p.cylinder=cylinders.find(c=>c.label===p.meta)
}

// Re-parent stationary mesh data around local drive axes without changing part IDs.
function drives(){
 const fly=groups['Rear flywheel'],wheel=node(fly,0,0,132)
 for(let p of fly.list){p.o.position.z-=132;wheel.add(p.o)}
 moves.push(a=>wheel.rotation.y=a)
 const group=groups['Accessory drive']
 for(let [x,z,r] of [[0,96,78],[-196,146,48],[-78,238,34],[86,243,39],[198,139,53],[5,197,22]]){
 const hub=node(group,x,0,z)
 for(let p of group.list){
 let v=p.o.position
 if(p.o.parent!==group||p.n==='Belt rib'||v.y>-280||Math.hypot(v.x-x,v.z-z)>r*.98)continue
 v.x-=x;v.z-=z;hub.add(p.o)
 }
 moves.push(a=>hub.rotation.y=a*78/r)
 }
}
