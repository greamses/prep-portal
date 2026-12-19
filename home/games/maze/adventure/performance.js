const modes=[
  {label:"Performance",scale:.62,cap:30,pixels:480000,radius:17},
  {label:"Balanced",scale:.82,cap:45,pixels:920000,radius:24},
  {label:"High",scale:1,cap:60,pixels:1900000,radius:34},
];
export function budget(engine,canvas){
  const stats=document.querySelector("#stats");
  let mode="auto",tier=(navigator.hardwareConcurrency||4)<=4?0:1;
  try{mode=localStorage.getItem("light-quality")||"auto"}catch{}
  if(!["auto","0","1","2"].includes(mode))mode="auto";
  if(mode!=="auto")tier=Number(mode);
  let from=0,frames=0,late=0,fast=0,previous=0,drawMs=0,quality=1;
  function resize(){
    const rect=canvas.getBoundingClientRect(),m=modes[tier];
    // Phones have 2–3 device pixels per CSS pixel. Drawing at CSS size and
    // stretching made everything blurry, so count real pixels, within budget.
    const dpr=Math.min(window.devicePixelRatio||1,3);
    const scale=Math.min(m.scale*quality*dpr,Math.sqrt(m.pixels/Math.max(1,rect.width*rect.height)));
    engine.setSize(Math.max(1,Math.round(rect.width*scale)),Math.max(1,Math.round(rect.height*scale)));
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  function frame(now){
    const interval=1000/modes[tier].cap;
    if(now-previous<interval-1)return false;
    previous=Math.max(previous+interval,now-interval);
    if(!from)from=now;
    return true;
  }
  function measure(scene,now,cost){
    drawMs+=cost;frames++;
    const seconds=(now-from)/1000;
    if(seconds<2)return;
    const fps=frames/seconds,ms=drawMs/frames;
    if(!stats.hidden){
      const draws=engine._drawCalls?.current;
      const memory=performance.memory?.usedJSHeapSize;
      stats.textContent=[modes[tier].label,Math.round(fps)+" fps",Math.round(1000/fps)+" ms",engine.getRenderWidth()+"×"+engine.getRenderHeight(),(draws??"—")+" draws",Math.round(scene.getActiveIndices()/3)+" triangles",memory?Math.round(memory/1048576)+" MB JS":"",scene.meshes.length+" meshes"].filter(Boolean).join(" · ");
    }
    if(mode==="auto"){
      late=fps<modes[tier].cap*.8?late+1:0;
      fast=fps>modes[tier].cap*.94&&ms<10?fast+1:0;
      if(late>=2){
        if(tier>0)tier--;
        else quality=.86;
        late=0;resize();
      }else if(fast>=5){
        if(quality<1)quality=1;else tier=Math.min(2,tier+1);
        fast=0;resize();
      }
    }
    from=now;frames=drawMs=0;
  }
  function set(next){
    mode=next;
    if(mode!=="auto")tier=Number(mode);
    quality=1;fast=late=0;
    try{localStorage.setItem("light-quality",mode)}catch{}
    resize();
  }
  return {frame,measure,set,get mode(){return mode},get radius(){return modes[tier].radius},
    reset(){previous=from=frames=drawMs=0},toggle(){stats.hidden=!stats.hidden}};
}
