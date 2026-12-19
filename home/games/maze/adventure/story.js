import {gateCount} from "../js/seals.js";
export const chapters = [
  {
    title:"The Awakening", theme:"dungeon", size:23, color:"#ec8a42",
    line:"You wake with ash on your tongue. Across the cell a woman strikes a match.\n\n“Medea,” she says. “You kept the keys. I kept the light. Do you remember which of us opened the door?”",
    note:"A tally cut into the gaoler’s desk reads seven prisoners, eight bowls. Someone was feeding the guards’ shadows.",
    revelation:"The first shard fits a scar in your palm. In its reflection you see your own hand turning a key.",
    puzzles:["clock","skulls"], hunters:["yaku","ghoul"], fragment:"Ember", weapon:"Archery supplies", trap:"spikes"
  },
  {
    title:"The Forgotten Grounds", theme:"grass", size:27, color:"#f5ce72",
    line:"The last house still has a roof. There is bread on its table and grass growing through the plates. A small bell rings from the empty well.",
    note:"An eviction notice bears your signature. You ordered every family out before the seventh bell.",
    revelation:"Inside the second shard, the village is alive. The families escaped because you stayed behind.",
    puzzles:["scales","bells"], hunters:["parasite","vampire"], fragment:"Dawn", weapon:"Archery supplies", trap:"blades"
  },
  {
    title:"The Whispering Woods", theme:"forest", size:29, color:"#86ddaa",
    line:"Something in the trees calls you by your old name. Medea runs toward the voice. A gate closes between you. Find the first seal to free her.",
    note:"A child carved two names in a tree. Yours is worn smooth. The other is Medea’s.",
    revelation:"“I am your sister,” Medea whispers. “You made me promise to take your memory if the ritual failed.”",
    puzzles:["mirrors","statues"], hunters:["mutant","ghoul"], fragment:"Thorn", weapon:"Archery supplies", trap:"thorns"
  },
  {
    title:"The Frozen Kingdom", theme:"ice", size:33, color:"#94deff",
    line:"A procession of frozen guards points toward the citadel. Each wears your face. Beneath the ice, seven heartbeats sound as one.",
    note:"The old pact demanded a living keeper. The first keeper tried to divide his suffering between seven prisoners.",
    revelation:"The fourth shard shows Medea breaking the seals to save you. Now the prisoners wear the shapes of their worst fears.",
    puzzles:["stones","gears"], hunters:["warrok","vampire"], fragment:"Frost", weapon:"Archery supplies", trap:"frost"
  },
  {
    title:"The Last Light", theme:"keep", size:35, color:"#ff6042",
    line:"The four shards cast a single shadow. Behind the shattered throne waits the first keeper, wearing the crown you refused. Defeat him and decide who will carry the light.",
    note:"A sentence survives on the throne. A keeper who shares the flame can end the pact, but the fortress and all its memories will burn.",
    revelation:"The keeper falls. Medea opens her hand. The four fragments hover between you.",
    puzzles:["painting","key"], hunters:["pumpkin","warrok"], fragment:"Crown", weapon:"Archery supplies", trap:"fire"
  }
];
// Start each chapter with its own two mechanisms, then cycle through
// the other four pairs so each seal has a different puzzle.
const mechanisms=chapters.flatMap(c=>c.puzzles);
chapters.forEach((chapter,i)=>{
  chapter.puzzles=mechanisms.slice(2*i).concat(mechanisms.slice(0,2*i));
});
export const endings=[
  ["Break the pact","At dawn, two strangers emerge from the ruins. You cannot recall her name. She takes your hand and, together, you walk toward the village."],
  ["Keep the flame","You take the crown. The prisoners you led to daylight are free. Every winter Medea returns with two bowls of soup, and you remember everything."]
];
export function randomSource(seed) {
  let n=seed>>>0;
  return () => (n=Math.imul(n,1664525)+1013904223>>>0)/4294967296;
}

export function fresh(level=0,seed=Math.floor(Math.random()*4294967296)){
  return {level,seed,seals:gateCount,misses:0,gate:0,health:100,heals:2,arrows:6,loot:[],notes:[],freed:[],weapon:"Recurve",hero:"Erika",bow:true};
}
const key="last-light-v1";
export function readBook(){
  try{
    const b=JSON.parse(localStorage.getItem(key));
    if(b && chapters[b.unlocked] && chapters[b.run?.level] && Array.isArray(b.run.loot)) return b;
  }catch{}
  return {unlocked:0,run:fresh(),endings:[]};
}
export function saveBook(book){
  try{localStorage.setItem(key,JSON.stringify(book));return true;}catch{return false;}
}
