// Repaint only while the lens is open. Reuse the rendered mechanism as
// the optical source instead of creating another WebGL scene.
export function inspect(stage,mark,onRead){
  const lens=document.createElement("canvas");
  lens.className="loupe";
  lens.tabIndex=0;
  lens.setAttribute("aria-label","Drag the lens over the engraving or move with the arrow keys");
  const ctx=lens.getContext("2d");
  const source=stage.querySelector(".rig3d");
  stage.append(lens);
  let x=.5,y=.54,read=false;
  function paint(){
    const w=lens.clientWidth,h=lens.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio||1,2);
    lens.width=Math.round(w*d);lens.height=Math.round(h*d);ctx.scale(d,d);
    const cx=x*w,cy=y*h,r=Math.min(w*.25,h*.29,118),zoom=2.25;
    ctx.fillStyle="#10090755";ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.beginPath();ctx.arc(cx,cy,r,0,2*Math.PI);ctx.clip();
    ctx.translate(cx,cy);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
    if(source?.width)ctx.drawImage(source,0,0,w,h);
    const plate=stage.querySelector(".etching"),sw=plate.offsetWidth,sh=plate.offsetHeight;
    ctx.translate(w/2,h*.54);
    const gold=ctx.createLinearGradient(0,-sh/2,0,sh/2);
    gold.addColorStop(0,"#ecc381");gold.addColorStop(.5,"#b48349");gold.addColorStop(1,"#76522a");
    ctx.fillStyle=gold;ctx.fillRect(-sw/2,-sh/2,sw,sh);
    ctx.font="bold "+Math.min(sh*.64,sw/(mark.length*.74))+"px Georgia,serif";
    ctx.fillStyle="#221406";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(mark,0,0,sw*.95);
    ctx.restore();
    if(!read&&Math.abs(y-.54)*h<r/zoom&&Math.abs(x-.5)*w<sw/2){
      read=true;onRead();
    }
    ctx.lineCap="round";
    for(const [color,width] of [["#241609",9],["#c49455",5],["#ffe3a2",1]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;
      ctx.beginPath();ctx.moveTo(cx+r*.7,cy+r*.7);ctx.lineTo(cx+r*1.45,cy+r*1.45);ctx.stroke();
      ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
    }
    ctx.beginPath();ctx.arc(cx,cy,r*.91,3.6,4.67);ctx.strokeStyle="#fff8";ctx.lineWidth=3;ctx.stroke();
  }
  function move(e){
    const b=lens.getBoundingClientRect();
    x=Math.min(.95,Math.max(.05,(e.clientX-b.left)/b.width));
    y=Math.min(.95,Math.max(.05,(e.clientY-b.top)/b.height));paint();
  }
  lens.onpointerdown=e=>{lens.setPointerCapture(e.pointerId);move(e)};
  lens.onpointermove=move;
  lens.onkeydown=e=>{
    const step={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1]}[e.key];
    if(!step)return;
    e.preventDefault();x=Math.min(.95,Math.max(.05,x+step[0]*.04));y=Math.min(.95,Math.max(.05,y+step[1]*.04));paint();
  };
  lens.focus({preventScroll:true});
  paint();
}
