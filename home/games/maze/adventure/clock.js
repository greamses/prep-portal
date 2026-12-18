const cycle=12*60;
const initial=3*60+5;

function format(minutes){
  const hour=Math.floor(minutes/60)||12;
  return hour+":"+String(minutes%60).padStart(2,"0");
}

export function gateClock(code){
  // Existing journal clues encode the hours 1–12 as 0–11.
  const bell=((code[0]+1)%12)*60+(code[1]%12)*5;
  let minutes=initial;
  return {
    bell:format(bell),
    death:format((bell-95+cycle)%cycle),
    reset(){minutes=initial},
    advance(delta){minutes=(minutes+delta)%cycle},
    get hourAngle(){return minutes/2},
    get minuteAngle(){return (minutes%60)*6},
    get display(){return format(minutes)},
    get correct(){return (minutes+95)%cycle===bell}
  };
}
