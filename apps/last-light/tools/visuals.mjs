// Refresh the Android art from the web game without changing the originals.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
const web = new URL('../../../home/games/maze/adventure/', import.meta.url);
const content = new URL('../content/', import.meta.url);
mkdirSync(new URL('icons/',content),{recursive:true});
for (const file of ['rigs/forge.glb','scans/large_castle_door.glb','scans/boulder_01.glb','scans/spruit_sunrise.jpg'])
  copyFileSync(new URL(file,web),new URL(file.split('/').pop(),content));
const html=readFileSync(new URL('index.html',web),'utf8');
const boot=readFileSync(new URL('boot.js',web),'utf8');
const save=(name,svg)=>writeFileSync(new URL('icons/'+name+'.svg',content),svg+'\n');
save('compass',boot.match(/const emblem='([^']+)'/)[1]
  .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" ')
  .replaceAll('currentColor','#ecb075'));
const icons={
 play:'<path fill="white" d="M9 5L26 16 9 27Z"/>',
 new:'<path d="M4 7q5-3 12 0 7-3 12 0v18q-5-3-12 0-7-3-12 0ZM16 7v18M22 11v8m-3-4h6"/>',
 back:'<path d="M15 6 5 16l10 10M6 16h21"/>',
 forward:'<path d="m17 6 10 10-10 10M26 16H5"/>',
 reset:'<path d="M6 13a11 11 0 1 1 1 9M5 5v9h9"/>',
 home:'<path d="m3 15 13-11 13 11M7 12v15h6v-9h6v9h6V12"/>',
 lens:'<circle cx="13.5" cy="13.5" r="9.5"/><path d="m21 21 7 7M10 14h7m-3.5-3.5v7"/>',
 close:'<path d="m7 7 18 18M7 25 25 7"/>',
 enter:'<path d="M12 9V4h14v24H12v-5M4 16h16m-6-6 6 6-6 6"/>',
 unlock:'<rect x="5" y="13" width="19" height="15" rx="3"/><path d="M11 13V9a7 7 0 0 1 14 0M15 19v3"/>',
 check:'<path d="m5 16 7 7 15-16" stroke-width="3.5"/>',
 help:'<circle cx="16" cy="16" r="13"/><path d="M11 12a5 5 0 1 1 7 4.5q-2 1-2 3M16 24v.1"/>',
 run:'<circle cx="21" cy="6" r="3"/><path d="m5 14 6-5 7 3-5 7 7 3 3 6M3 23l6 1 5-6M18 12l4 5 6-2"/>',
 hour:'<circle cx="16" cy="16" r="12"/><path d="M16 9v7h6"/>',
 north:'<path fill="white" d="M16 3 5 26l11-5 11 5Z"/>',
};
for(const [,name,body] of html.matchAll(/<symbol id="icon-([a-z]+)"[^>]*>(.*?)<\/symbol>/g))
  if(['pause','pack','chest','seal','heal','talk','light'].includes(name)) icons[name]=body;
for(let i=1;i<=3;i++) icons['tier'+i]=Array.from({length:i},(_,j)=>
  '<path d="M6 '+(18+(i-1)*4-j*8)+'l10-6 10 6"/>').join('');
for(const [name,body] of Object.entries(icons)) {
  save(name,'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="144" height="144" fill="none" stroke="white" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">'+body.replaceAll('currentColor','white')+'</svg>');
}
