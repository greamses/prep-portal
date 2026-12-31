module.exports=async({p,E,save})=>{let ok=0,bad=0;const t=(n,v,x='')=>{v?ok++:bad++;console.log(v?'ok  ':'BAD ',n,x)};
// walk upstairs with the keys
await E(()=>{K.outside(true);pk(4.75,-2.9,Math.PI,-.17,0);step(5)});await p.keyboard.down('ArrowUp');await E(()=>step(75));await save();await E(()=>step(190));await p.keyboard.up('ArrowUp');const l=await E(()=>K.level);t('up the stairs',l>3,l+' '+await E(()=>K.me.position.toArray().map(v=>v.toFixed(2))));
await E(()=>{K.outside(false);pk(-1.9,-3.0,Math.PI-.5,-.1,3.06);step(20)});const n=await E(()=>K.rail.length);t('clothes on the rail',n>1,n);await save();
const L=await E(()=>K.rail.map(r=>r.o.id));t('names',1,L.join());
await E(()=>0);const seen=await E(()=>{const r=K.rail[1],c=r.box.getCenter(K.cam.position.clone());pk(c.x,-2.6,Math.PI,0,3.06);const e=[c.x,4.66,-2.6];K.turn(Math.atan2(-(c.x-e[0]),-(c.z-e[2])),Math.atan2(c.y-e[1],Math.abs(c.z-e[2])));const h=K.find(K.aim(0,0));return h&&h.k});t('rail in reach',seen==='wear',seen);
await E(()=>{K.outside(true);pk(-.9,-1.9,1.2,-.1,3.06);step(30);K.act({k:'wear',o:K.rail[0]});step(22)});await save();await E(()=>step(60));t('worn',await E(i=>Object.values(boutiqueTest.avatar.wear).some(w=>w&&w.id===i),L[0]),await E(()=>JSON.stringify(Object.fromEntries(Object.entries(boutiqueTest.avatar.wear).filter(e=>e[1]).map(e=>[e[0],e[1].id])))));t('old thing hung up',await E(()=>K.rail.length)>=n-1);await E(()=>{pk(-.4,-2.45,-1.57,-.1,3.06);step(30)});await save();
const b=await E(()=>{const C=street.HOST.closet;for(const e of [...K.rail]){K.act({k:'wear',o:e});step(75)}return JSON.stringify(Object.keys(boutiqueTest.avatar.wear).filter(k=>boutiqueTest.avatar.wear[k]))});t('everything tried in turn, still dressed',/dress|top.*bottom|bottom.*top/.test(b),b);await E(()=>step(20));await save();
// downstairs: sit and watch
await E(()=>{K.outside(false);pk(-2.6,1.75,-1.57,0,0);step(3);K.act(K.things.filter(t=>t.k==='seat')[1]);step(120);if(!K.tv)K.act(K.things.find(t=>t.k==='tv'));K.turn(1.57,-.05);step(20)});await save();
console.log('ok',ok,'bad',bad)}
