// node jump.js SCENE.js SECONDS [FPS] [LIMIT] [JOIN SECONDS...]   Finds sudden jumps in seconds, before anything is drawn.
// Works on any scene file with a state(t) function above start(W,H). For each number that drives the picture it prints
// the biggest change between two neighbouring frames and when it happens. Planned cuts (the "cuts" list)
// and the join seconds you name (dissolves) are left out, so that they cannot hide a smaller jump.
const s=require('fs').readFileSync(process.argv[2],'utf8'),secs=+process.argv[3],fps=+(process.argv[4]||24),lim=+(process.argv[5]||.1);
const i=s.indexOf('function start(');if(i<0)throw Error('no start(W,H) in the scene file');
const {st,cuts}=new Function(s.slice(0,i)+';return{st:state,cuts:typeof cuts=="undefined"?[]:cuts}')();
const flat=x=>[x].flat(3).filter(v=>typeof v==='number'),skip=new Set([...cuts,...process.argv.slice(6).map(Number)].map(c=>Math.ceil(c*fps-1e-6))),w={},len=new Set();let P;
for(let n=0;n<secs*fps;n++){const q=st(n/fps);if(P&&!skip.has(n))for(const k in q){if(k==='time')continue;const a=flat(q[k]),b=flat(P[k]??[]);
  if(a.length!==b.length){len.add(`${k} ${b.length}->${a.length} at ${(n/fps).toFixed(2)}s`);continue}
  let d=0;a.forEach((v,j)=>d=Math.max(d,Math.abs(v-b[j])));if(!w[k]||d>w[k][0])w[k]=[d,n/fps]}P=q}
for(const [k,[d,t]] of Object.entries(w).sort((a,b)=>b[1][0]-a[1][0]))if(d>1e-4)console.log(d>lim?'LOOK':'ok  ',k.padEnd(8),d.toFixed(3),'at',t.toFixed(2)+'s');
if(len.size)console.log('Things that appear or vanish (fine if off screen or tiny):\n  '+[...len].join('\n  '));
