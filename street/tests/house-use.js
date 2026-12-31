module.exports=async({p,E,save})=>{let ok=0,bad=0;const t=(n,v,x='')=>{v?ok++:bad++;console.log(v?'ok  ':'BAD ',n,x)};
const kind=(k,q='')=>E(([k,q])=>{const f=K.things.find(t=>t.k===k&&(!q||eval(q)));K.act(f);},[k,q]);
// real finger: aim the camera at a thing, then see that find() meets it
const sees=(k,x,z,l,i=0)=>E(([k,x,z,l,i])=>{const f=K.things.filter(t=>t.k===k)[i],c=f.b().getCenter(K.cam.position.clone());pk(x,z,0,0,l);const e=[x,l+1.6,z],d=[c.x-e[0],c.y-e[1],c.z-e[2]];K.turn(Math.atan2(-d[0],-d[2]),Math.atan2(d[1],Math.hypot(d[0],d[2])));const h=K.find(K.aim(0,0));return h&&h.k+(h.i??'')},[k,x,z,l,i]);
for(const [k,x,z,l,i] of [['light',2.5,-2.9,0,0],['light',.6,-1.5,0,1],['light',.4,3.2,3.06,2],['light',1.2,-1.7,3.06,3],['light',2.9,1.6,3.06,4],['light',3.6,-2.6,0,5],['fire',.9,2.2,0],['bedside',-3.6,.3,3.06,0],['curtain',-2,2.6,3.06,0],['tv',-2.6,-.2,0],['fridge',.9,-2.3,0],['tap',-2.7,-2.6,0],['seat',-2.4,1.6,0,1]]) {const h=await sees(k,x,z,l,i||0);t('reach '+k+(i??''),h&&h.startsWith(k),h)}
await E(()=>pk(1.0,1.2,Math.PI,-.1,0));await E(()=>step(40));await save();
await E(()=>{K.act(K.things.find(t=>t.k==='fire'));K.act(K.things.find(t=>t.k==='light'));step(80)});await save();t('fire and lamps go out',await E(()=>K.state.fire===0&&K.lit[0]===0));
await E(()=>{K.act(K.things.find(t=>t.k==='fire'));K.act(K.things.find(t=>t.k==='light'));step(80)});t('and come back',await E(()=>K.state.fire===1&&K.lit[0]===1));
// bedroom: curtains, bedside, bed
await E(()=>pk(.9,3.5,1.15,-.12,3.06));await E(()=>step(30));await save();await E(()=>{K.act(K.things.find(t=>t.k==='curtain'));step(80)});await save();await E(()=>{K.act(K.things.find(t=>t.k==='bedside'));step(70)});await save();
await E(()=>{K.act(K.things.find(t=>t.k==='bedside'));pk(-2.2,.4,1,0,3.06);step(3);K.act(K.things.find(t=>t.s&&t.s.lie))});await E(()=>step(170));t('lying',await E(()=>K.state.lie===1));await save();await E(()=>step(330));t('asleep',await E(()=>K.state.asleep===1),await E(()=>JSON.stringify(K.state)));
await p.keyboard.down('ArrowUp');await E(()=>step(150));await p.keyboard.up('ArrowUp');t('up again',await E(()=>!K.seat&&K.state.asleep===0&&K.level>3));
await E(()=>{K.outside(true);pk(-2.2,.4,1,0,3.06);step(3);K.act(K.things.find(t=>t.s&&t.s.lie));step(200);K.turn(-2.2,-.45);step(30)});await save();
console.log('ok',ok,'bad',bad)}
