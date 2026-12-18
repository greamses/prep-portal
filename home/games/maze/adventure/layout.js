import {gateCuts} from "../js/seals.js";
import {generateMaze,solutionPath,setWall} from "../js/maze.js";
import {randomSource} from "./story.js";

// Use the original seeded walk as the unit of length. Grow a simple route
// by replacing edges with three sides of an unused square.
export function layout(size,seed,shift){
  const random=randomSource(seed);
  let start=true;
  const old=7+[23,27,29,33,35].indexOf(size);
  const original=generateMaze(old,old,()=>{if(start){start=false;return .99}return random()});
  const distance=10*(solutionPath(original).length-1);
  const id=([y,x])=>y*size+x;
  let path;
  for(let trial=0;trial<12;trial++){
    path=[[0,0],[1,0]];
    const used=new Set([0,size]);
    let r=1,c=0;
    while(r<size-1||c<size-1){
      if(r===size-1||(c<size-1&&random()<.5))c++;else r++;
      path.push([r,c]);used.add(r*size+c);
    }
    while(path.length-1<distance){
      const before=path.length;
      const order=Array.from({length:path.length-2},(_,i)=>i+1);
      for(let j=order.length-1;j>0;j--){
        const k=Math.floor(random()*(j+1));[order[k],order[j]]=[order[j],order[k]];
      }
      const insert=new Map();
      for(const i of order){
        const [y,x]=path[i],[v,u]=path[i+1];
        const sign=random()<.5?1:-1;
        for(const d of [sign,-sign]){
          const dy=d*(u-x),dx=d*(v-y);
          const pair=[[y+dy,x+dx],[v+dy,u+dx]];
          if(pair.some(([a,b])=>a<0||b<0||a>=size||b>=size||used.has(a*size+b)))continue;
          insert.set(i,pair);pair.forEach(p=>used.add(id(p)));break;
        }
        if(used.size===distance+1)break;
      }
      path=path.flatMap((p,i)=>[p,...(insert.get(i)||[])]);
      if(before===path.length)break;
    }
    if(path.length===distance+1)break;
  }
  // Dense seeds can fill all neighbouring squares. An alternating traversal
  // of column pairs covers every even route length up to the grid capacity.
  if(path.length!==distance+1){
    path=[[0,0]];
    let x=0,y=0,extra=(distance-2*(size-1))/2;
    while(y<size-1)path.push([++y,0]);
    while(x+2<size){
      const h=Math.min(size-1,extra);extra-=h;
      path.push([y,++x]);
      for(let i=0;i<h;i++)path.push([--y,x]);
      path.push([y,++x]);
      for(let i=0;i<h;i++)path.push([++y,x]);
    }
    if(x<size-1)path.push([y,++x]);
  }
  if(shift?.route?.length===path.length)path=shift.route;
  const branch=shift?randomSource(seed+shift.count*7919):random;
  const grid=Array.from({length:size},(_,r)=>Array.from({length:size},(_,c)=>({r,c,n:true,e:true,s:true,w:true})));
  const visited=new Set(path.map(id));
  for(let i=1;i<path.length;i++)setWall(grid,path[i-1],path[i],false);
  // Attach each side corridor to one branch only. No shortcut skips a seal.
  const fringe=path.slice();
  while(fringe.length){
    const i=Math.floor(branch()*fringe.length),p=fringe[i],[r,c]=p;
    const free=[[r+1,c],[r-1,c],[r,c+1],[r,c-1]].filter(q=>grid[q[0]]?.[q[1]]&&!visited.has(id(q)));
    if(!free.length){fringe[i]=fringe.at(-1);fringe.pop();continue}
    const q=free[Math.floor(branch()*free.length)];
    visited.add(id(q));setWall(grid,p,q,false);fringe.push(q);
  }
  return {grid,path,cuts:gateCuts(distance)};
}

// Flip bends into unused cells. The prefix, checkpoint, exit and gate
// distances stay fixed. Side passages are rebuilt independently on retry.
export function reshuffle(path,from,seed,count=1){
  const rng=randomSource(seed+count*65537);
  const route=path.slice(),occupied=new Set(route.map(p=>p.join()));
  const start=Math.max(2,from+2);
  for(let i=start;i<route.length-1;i++){
    const [a,b]=route[i-1],[r,c]=route[i],[x,y]=route[i+1];
    if(a===x||b===y||rng()<.16)continue;
    const other=[a+x-r,b+y-c];
    if(occupied.has(other.join()))continue;
    occupied.delete(route[i].join());occupied.add(other.join());
    route[i]=other;
  }
  return {count,route};
}
