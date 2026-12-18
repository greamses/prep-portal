import {generateMaze,solutionPath,setWall} from "../js/maze.js";
import {randomSource} from "./story.js";

// Preserve the original route for Erika. Mark the three sections by flooding
// from the route, then open courtyards only inside a single section. Each
// locked edge remains the only path to the next seal.
export function layout(size,seed){
  const random=randomSource(seed);
  let start=true;
  const grid=generateMaze(size,size,()=>{
    if(start){start=false;return .99} // face down the first corridor
    return random();
  });
  const path=solutionPath(grid);
  const cuts=[1,2].map(k=>Math.round((path.length-1)*(k/3)));
  const zones=Array.from({length:size},()=>Array(size).fill(-1));
  const queue=path.slice();
  path.forEach(([r,c],i)=>zones[r][c]=Number(i>cuts[0])+Number(i>cuts[1]));
  for(const [r,c] of queue){
    for(const [side,y,x] of [["n",r-1,c],["e",r,c+1],["s",r+1,c],["w",r,c-1]]){
      if(!grid[r][c][side]&&zones[y][x]===-1){
        zones[y][x]=zones[r][c];queue.push([y,x]);
      }
    }
  }
  const used=new Set(),rooms=[];
  for(let i=2;i<path.length-1;i+=3){
    const [r,c]=path[i];
    for(const dy of [1,-1])for(const dx of [1,-1]){
      const corners=[[r,c],[r+dy,c],[r+dy,c+dx],[r,c+dx]];
      if(corners.some(([y,x])=>zones[y]?.[x]!==zones[r][c]||used.has(y*size+x)))continue;
      corners.forEach(([y,x],j)=>{
        used.add(y*size+x);setWall(grid,[y,x],corners[(j+1)%4],false);
      });
      rooms.push([r+dy/2,c+dx/2]);
    }
  }
  return {grid,path,cuts,rooms};
}
