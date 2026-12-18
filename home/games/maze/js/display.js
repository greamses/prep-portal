// Browsers require a trusted gesture to enter fullscreen. Keep the stage
// usable even where fullscreen or orientation locking is unavailable.
export async function immersive(stage){
  try{
    if(!document.fullscreenElement&&!document.webkitFullscreenElement){
      const request=stage.requestFullscreen||stage.webkitRequestFullscreen;
      if(request)await request.call(stage);
    }
  }catch{}
  try{await screen.orientation?.lock?.("landscape")}catch{}
}

export function onFirstPlay(stage){
  function enter(event){
    if(!event.isTrusted||event.target.closest?.("a,#maze-fs,#expand")||event.key==="Escape")return;
    stage.removeEventListener("click",enter,true);
    window.removeEventListener("keydown",enter,true);
    immersive(stage);
  }
  stage.addEventListener("click",enter,true);
  window.addEventListener("keydown",enter,true);
}
