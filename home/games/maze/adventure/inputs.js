import {createJoystick} from "../js/joystick.js";
export function controls(actions){
  const canvas=document.querySelector("#world");
  const keys=new Set(),joy=createJoystick(document.querySelector("#stick"),document.querySelector("#stick b"));
  let holding=null,guard=false,drag=false,origin;
  function press(){
    if(!actions.active())return;
    holding=performance.now();drag=false;
  }
  function release(){
    if(holding!=null&&!drag&&actions.active())actions.act("hit",performance.now()-holding>=400);
    holding=null;
  }
  function reset(){keys.clear();guard=false;holding=null;drag=false;joy.reset()}
  window.addEventListener("blur",()=>{reset();actions.act("cancel")});
  window.addEventListener("keydown",e=>{
    if(e.repeat||e.target.tagName==="SELECT")return;
    if(e.code==="Escape"){actions.pause();return}
    if(!actions.active())return;
    keys.add(e.code);
    if(e.code==="Space")e.preventDefault();
    if(e.code==="KeyJ")press();
    const command={KeyE:"use",KeyH:"heal",KeyI:"pack",Space:"roll",KeyF:"jump",KeyB:"bow",KeyL:"light",KeyP:"stats"}[e.code];
    if(command)actions.act(command);
  });
  window.addEventListener("keyup",e=>{
    keys.delete(e.code);if(e.code==="KeyJ")release();if(e.code==="KeyB")actions.act("loose");
  });
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="mouse")return;
    if(e.button===2)guard=true;
    if(e.button===0){origin=[e.clientX,e.clientY];press()}
  });
  canvas.addEventListener("pointermove",e=>{
    if(holding!=null&&origin&&e.pointerType==="mouse"&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>6)drag=true;
  });
  window.addEventListener("pointerup",e=>{
    if(e.pointerType!=="mouse")return;
    if(e.button===2)guard=false;
    if(e.button===0)release();
  });
  for(const button of document.querySelectorAll("[data-action]")){
    const action=button.dataset.action;
    button.onpointerdown=e=>{
      button.setPointerCapture(e.pointerId);
      if(action==="block")guard=true;
      else if(action==="hit")press();
      else actions.act(action);
    };
    button.onpointerup=()=>{
      if(action==="block")guard=false;
      if(action==="hit")release();
      if(action==="bow")actions.act("loose");
    };
    button.onpointercancel=()=>{guard=false;holding=null;actions.act("cancel")};
  }
  const key=(...codes)=>+codes.some(c=>keys.has(c));
  return {reset,read:()=>({
    x:key("KeyD","ArrowRight")-key("KeyA","ArrowLeft")+joy.value.x,
    y:key("KeyW","ArrowUp")-key("KeyS","ArrowDown")-joy.value.y,
    turn:key("KeyR")-key("KeyQ"),run:key("ShiftLeft","ShiftRight"),
    stickMag:Math.hypot(joy.value.x,joy.value.y),block:guard||key("KeyK")
  })};
}
