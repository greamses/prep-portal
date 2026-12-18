import {attempts,gateCount} from "./seals.js";
import { cue } from "./audio.js";

const riddles = [
  ["I have your shape but none of your bones. Put out the last flame and I am gone.", "shadow", "my shadow", "a shadow"],
  ["I speak only after you do. In an empty crypt, I give your last words back to you.", "echo", "an echo"],
  ["They bury me with teeth, yet I have never bitten. Turn me once and a locked door opens.", "key"],
  ["A pale body, a blackened thread. The longer I keep the dark away, the shorter I grow.", "candle"],
  ["I show you a stranger who blinks when you blink. Break me and a hundred strangers stare back.", "mirror", "reflection"],
  ["I have a face and two hands. In a silent room you can hear my heart count down.", "clock", "watch"],
  ["I am a room with no windows. My only tenant enters lying down and never leaves.", "coffin", "casket", "tomb", "grave"],
  ["I am born of fire and rise without wings. I slip through cracks and sting the eyes.", "smoke"],
  ["I mark a path through the dust. The more steps you take, the more of me you leave behind.", "footprints", "footprint", "tracks", "footsteps"],
  ["I have a tongue of iron and no mouth to feed. Pull my rope and the whole village hears me.", "bell", "church bell"],
  ["You can hold me without your hands. In the dark, fear makes you hold me until your lungs burn.", "breath", "my breath", "your breath"],
  ["I am a net spun without a loom. My maker waits in the corner for a trembling thread.", "web", "spider web", "spiders web", "cobweb"],
  ["I am carved with two dates and a name. I stand above someone who can no longer stand.", "gravestone", "headstone", "tombstone", "grave marker"],
  ["My throat is glass, my blood is sand. Turn me over and my life begins again.", "hourglass", "sand timer"],
  ["Speak my name and you break me. Wait long enough in the crypt and I return.", "silence"],
  ["I have a spine but no bones. Open my covers to hear the voices of the long dead.", "book", "diary", "journal"],
  ["I dance without feet and feed on wood. Give me air and I grow. Give me water and I die.", "fire", "flame"],
  ["Dig me out of the earth. The more you take away from me, the larger I become.", "hole", "pit", "grave"],
];

const $ = selector => document.querySelector(selector);
const norm = text => text.toLowerCase().trim().replace(/^(a|an|the)\s+/, "").replace(/[^a-z0-9]/g, "");
let deck = [], state = null;

function checkClock(){
  if(!state)return false;
  const left=Math.ceil((state.until-performance.now())/1000);
  if(left<=0||state.remaining===0){
    const fail=state.fail;
    closeRiddle();fail();return false;
  }
  $("#mz-riddle-tag").textContent="Gate "+state.number+" / "+gateCount+" · "+left+"s · "+state.remaining+(state.remaining===1?" try":" tries");
  return true;
}

function submit() {
  if(!checkClock())return;
  const input = $("#mz-riddle-input");
  if (state.answers.some(answer => norm(answer) === norm(input.value))) {
    const solve = state.solve;
    closeRiddle();
    solve();
    return;
  }
  state.remaining--;
  if(!checkClock())return;
  cue("wrong");
  $("#mz-riddle-fb").textContent = "The seal rejects your answer.";
  input.select();
  const card = $(".mz-riddle-card");
  card.classList.remove("shake");
  void card.offsetWidth;
  card.classList.add("shake");
}

export function initRiddles() {
  $("#mz-riddle-go").addEventListener("click", submit);
  $("#mz-riddle-input").addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Enter" && !event.repeat && !event.isComposing) submit();
  });
}

export function openRiddle(solve, number, fail) {
  if (!deck.length) deck = riddles.slice();
  const [question, ...answers] = deck.splice(Math.floor(Math.random() * deck.length), 1)[0];
  state = { answers, solve, number, fail, remaining:attempts, until:performance.now()+60000 };
  checkClock();
  state.timer=setInterval(checkClock,250);
  $("#mz-riddle-q").textContent = question;
  $("#mz-riddle-fb").textContent = "";
  $("#maze-riddle").hidden = false;
  const input = $("#mz-riddle-input");
  input.value = "";
  input.focus({ preventScroll: true });
  cue("riddle");
}

export function isRiddleOpen() { return !!state; }
export function closeRiddle() {
  clearInterval(state?.timer);
  state = null;
  $("#maze-riddle").hidden = true;
  $("#mz-riddle-input").blur();
}
