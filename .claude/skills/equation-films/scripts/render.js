// Draws a film from a scene file that defines start(W,H) and returns a function: t -> PNG data URL.
//   node render.js SCENE.js W H still OUTDIR t1 t2 ...          single pictures, t in seconds
//   node render.js SCENE.js W H film  OUTDIR FROM STEP END FPS  frames; pictures that already exist are skipped
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const [,,scene,W,H,mode,out,...a]=process.argv;
const soft=process.env.ENGINE==='swiftshader';
const args=soft?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']:['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--no-sandbox'];
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({args}),p=await b.newPage();p.setDefaultTimeout(0);
  p.on('console',m=>/GPU stall/.test(m.text())||console.log(m.text().slice(0,900)));
  await p.setContent('<body></body>');if(process.env.JOIN)await p.evaluate(j=>{globalThis.JOIN=j},+process.env.JOIN); // see references/smooth-scenes.md
  await p.addScriptTag({path:path.resolve(scene)});
  await p.evaluate(([w,h])=>{window.F=start(w,h)},[+W,+H]);
  const jobs=mode==='film'?Array.from({length:Math.ceil((a[2]-a[0])/a[1])},(_,k)=>+a[0]+k*+a[1]).map(n=>[n/+a[3],String(n).padStart(4,'0')]):a.map(t=>[+t,'t'+t]);
  for(const [t,n] of jobs){const f=path.join(out,n+'.png');if(mode==='film'&&fs.existsSync(f)&&fs.statSync(f).size)continue;
    const T=Date.now(),d=await p.evaluate(t=>F(t),t);fs.writeFileSync(f+'.part',Buffer.from(d.split(',')[1],'base64'));fs.renameSync(f+'.part',f);console.log(n,Date.now()-T,'ms')}
  await b.close();
})().catch(e=>{console.log('FAIL',e.message.slice(0,1500));process.exit(1)});
