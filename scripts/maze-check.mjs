import assert from "node:assert/strict";
import {gateClock} from "../home/games/maze/adventure/clock.js";

// Check both hands against the clue for every five-minute setting. Use
// negative offsets here to exercise answers before the top of the cycle.
for(let bell=0;bell<720;bell+=5){
  const hour=Math.floor(bell/60)||12;
  const clock=gateClock([hour-1,(bell%60)/5]);
  assert.equal(clock.bell,hour+":"+String(bell%60).padStart(2,"0"));
  const answer=(bell-95+720)%720;
  for(let i=0;i<144;i++){
    const shown=(185+5*i)%720;
    assert.equal(clock.hourAngle,shown/2);
    assert.equal(clock.minuteAngle,shown%60*6);
    assert.equal(clock.display,(Math.floor(shown/60)||12)+":"+String(shown%60).padStart(2,"0"));
    assert.equal(clock.correct,shown===answer);
    clock.advance(5);
  }
  clock.advance(60);
  assert.equal(clock.display,"4:05");
  clock.reset();
  assert.equal(clock.display,"3:05");
}
console.log("Passed all 144 bell times and clock settings");

globalThis.window={BABYLON:{}};
const {layout,reshuffle}=await import("../home/games/maze/adventure/layout.js");
const {generateMaze,setWall,solutionPath}=await import("../home/games/maze/js/maze.js");
const {chapters,randomSource}=await import("../home/games/maze/adventure/story.js");

for(const {size,puzzles} of chapters){
  assert.equal(puzzles.length,10);
  assert.equal(new Set(puzzles).size,10);
  for(let seed=1;seed<=100;seed++){
    const {grid,path,cuts}=layout(size,seed);
    assert.equal(new Set(cuts).size,10);
    const old=chapters.findIndex(c=>c.size===size)+7;
    const rng=randomSource(seed);
    let first=true;
    const original=generateMaze(old,old,()=>{if(first){first=false;return .99}return rng()});
    assert.equal(solutionPath(grid).length-1,10*(solutionPath(original).length-1));
    assert.deepEqual(path[1],[1,0]);
    for(const row of grid)for(const {r,c,n,e,s,w} of row){
      assert.equal(n,grid[r-1]?.[c].s??true);
      assert.equal(s,grid[r+1]?.[c].n??true);
      assert.equal(e,grid[r][c+1]?.w??true);
      assert.equal(w,grid[r][c-1]?.e??true);
    }
    for(let i=1;i<path.length;i++){
      const [r,c]=path[i-1], [y,x]=path[i];
      assert.equal(Math.abs(y-r)+Math.abs(x-c),1);
      assert.equal(grid[r][c][x>c?"e":x<c?"w":y>r?"s":"n"],false);
    }
    for(const i of cuts){
      setWall(grid,path[i],path[i+1],true);
      assert.equal(solutionPath(grid).length,0,`Bypass in size ${size} seed ${seed}`);
      setWall(grid,path[i],path[i+1],false);
    }
    assert.ok(solutionPath(grid).length);
    const anchor=cuts[0]+1;
    const shift=reshuffle(path,anchor,seed);
    const shifted=layout(size,seed,shift);
    assert.deepEqual(shifted.path.slice(0,anchor+2),path.slice(0,anchor+2));
    assert.equal(shifted.path.length,path.length);
    assert.deepEqual(solutionPath(shifted.grid),shifted.path);
    assert.deepEqual(shifted.cuts,cuts);
    for(const i of cuts){
      setWall(shifted.grid,shifted.path[i],shifted.path[i+1],true);
      assert.equal(solutionPath(shifted.grid).length,0);
      setWall(shifted.grid,shifted.path[i],shifted.path[i+1],false);
    }
  }
}
console.log("Passed 100 layouts per chapter");
