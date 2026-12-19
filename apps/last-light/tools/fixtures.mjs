// Read the web spec without editing or bundling the site. Run from the app directory.
import fs from 'node:fs';
import vm from 'node:vm';
globalThis.window={BABYLON:{}};
globalThis.document={hidden:true};
globalThis.localStorage={getItem:()=>null};
globalThis.Audio=class{pause(){}};
const base=new URL('../../../home/games/maze/adventure/',import.meta.url);
const web=f=>import(new URL(f+'.js',base));
const raw=f=>fs.readFileSync(new URL(f+'.js',base),'utf8');
const {chapters,endings,fresh}=await web('story');
const {encounter}=await web('echoes');
const {layout,reshuffle}=await web('layout');
const {question,tiers,bank}=await web('reasoning');
const {code,clue,engraving}=await web('puzzles');
const extract=(file,start,end,out)=>{
 const s=raw(file);
 return vm.runInNewContext(s.slice(s.indexOf(start),s.indexOf(end))+'\n;('+out+')',{}, {timeout:1000});
};
const {accounts,riddles}=extract('echoes','const accounts','export function encounter','{accounts,riddles}');
const {roster,inmates}=extract('prisoners','const inmates','export function cageIndices','{roster,inmates}');
const {icons,dirs,names,romans,titles,handle}=extract('puzzles','const icons','export function code','{icons,dirs,names,romans,titles,handle}');
const kinds=chapters[0].puzzles;
const rules={},cryptic={};
for(const k of kinds){
 rules[k]=clue(k,code(1,1),'middle').split('<')[0];
 cryptic[k]=clue(k,code(1,1),'senior');
}
const content={chapters,endings,accounts,riddles,roster,inmates,icons,dirs,names,romans,titles,rules,cryptic,tiers,bank};
const full=process.argv.includes('--all');
const write=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
if(!full){
 write('content/story.json',content);
 fs.writeFileSync('content/handle.svg',handle.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="340" height="540" ').replace(/<filter .*?<\/filter>/g,'').replace(/ filter=".*?"/g,''));
}
const maze=(size,seed)=>{
 const {path,cuts,grid}=layout(size,seed);
 const shift=reshuffle(path,cuts[0]+1,seed);
 const walls=g=>g.flat().map(c=>(+c.n+2*c.e+4*c.s+8*c.w).toString(16)).join('');
 return {size,seed,path,cuts,walls:walls(grid),shift:shift.route,changed:walls(layout(size,seed,shift).grid)};
};
const gates=(seed,index,kind)=>{
 const c=code(seed,index);
 return {seed,index,kind,c,mark:engraving(kind,c),notes:Object.keys(tiers).map(t=>clue(kind,c,t))};
};
const locks=[];
for(const band in tiers)for(let s=1;s<=(full?4000:20);s++){
 const seed=Math.imul(s,2654435761)>>>0;
 const {svg,...q}=question(seed,band);
 locks.push({seed,q});
}
if(full){
 const file=fs.openSync('tests/oracle.ndjson','w');
 const line=v=>fs.writeSync(file,JSON.stringify(v)+'\n');
 for(const v of locks)line(v);
 for(const kind of kinds)for(let i=1;i<=300;i++)line(gates(i*7919,i%10,kind));
 fs.closeSync(file);
}else{
 write('tests/fixtures.json',{mazes:chapters.map(({size},i)=>maze(size,[91,12345,42,0,4294967295][i])),
 locks,gates:kinds.map((k,i)=>gates(4294967295,i,k)),run:fresh(0,91),
 events:chapters.flatMap((_,level)=>[1,3,6,7,9].map(gate=>({level,gate,value:encounter({level,gate,seed:91})})))});
}
