const image=new Image();image.src='./mechanics.png'
const {sin,cos,PI,sqrt,min,max}=Math
const ramp=(c,x,y,r,colors)=>{let g=c.createRadialGradient(x,y,0,x,y,r);colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g}
const noise=Float32Array.from({length:65536},()=>Math.random())
function field(x,y){
 let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,i=(a+256*b)&65535
 return (1-v)*(noise[i]*(1-u)+noise[i+1&65535]*u)+v*(noise[i+256&65535]*(1-u)+noise[i+257&65535]*u)
}
const fire=document.createElement('canvas');fire.width=188;fire.height=204
const fc=fire.getContext('2d'),tex=fc.createImageData(188,204)
function burn(a,h){
 let f=(a-348)/190,r=3+min(1,f*4)*80
 for(let j=0;j<2*h;j++)for(let i=0;i<188;i++){
 let x=i/2-47,y=j/2,t=a*.27,dist=sqrt(x*x+y*y)
 let v=field(i*.033+3*sin(j*.045+t*.05),j*.033+t)*.46+field(i*.084-t,j*.09+t)*.32+field(i*.17,j*.19-t)*.16+field(i*.46+t,j*.35)*.06
 let e=min(1,max(0,(r-dist+22*(v-.5))/6)),n=max(0,(1.6*v+.3)*(1-f*.72)*(1-.42*dist/100))
 let k=(i+188*j)*4;tex.data[k]=n*490;tex.data[k+1]=n*n*214;tex.data[k+2]=n**4*103;tex.data[k+3]=e*245*min(1,(1-f)*4)
 }
 fc.putImageData(tex,0,0)
}
export function draw(canvas,a,labels,zoom,live=false){
 if(!image.naturalWidth){image.onload=()=>draw(canvas,a,labels,zoom);return}
 let c=canvas.getContext('2d'),W=canvas.clientWidth,H=canvas.clientHeight,d=Math.min(devicePixelRatio,2)
 if(!W||!H)return
 if(canvas.width!==Math.round(W*d)||canvas.height!==Math.round(H*d)){canvas.width=Math.round(W*d);canvas.height=Math.round(H*d)}
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,W,H)
 let sc=zoom?min(W/175,H/205):min(W/245,H/404)
 const mid=zoom?21:99
 c.translate(W/2,H/2-mid*sc);c.scale(sc,sc)
 const rad=a*PI/180,x=40.5*sin(rad),cr=231-40.5*cos(rad),pin=cr-sqrt(145**2-x*x),top=pin-31.5
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function line(path,color,width=1){c.beginPath();for(let [x,y] of path)c.lineTo(x,y);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 function sprite(u,v,w,h,X,Y,w2=w,h2=h){c.drawImage(image,u*5,v*5,w*5,h*5,X,Y,w2,h2)}
 function grad(x,w,colors){let g=c.createLinearGradient(x,0,x+w,0);colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g}
 function halo(x,y,r,color){rect(x-r,y-r,r*2,r*2,ramp(c,x,y,r,[color,'#00000000']))}
 const chrome=['#363f49','#abb3bc','#f2f5ff','#737d86','#39434e','#79838b']
 halo(0,100,180,'#06080c')
 c.save();c.translate(0,231);c.rotate(rad);sprite(221,18,118,126,-59,-62);c.restore()
 c.save();c.translate(0,pin);c.rotate(-Math.asin(x/145));sprite(155,163,50,186,-25,-17);c.restore()
 rect(-47,0,94,top,grad(-47,94,['#070c11','#212b34','#141e27','#04070c']))
 let intake=a<180,ex=a>=540,ign=a>=346&&a<359,burning=a>348&&a<538
 let air=live?'#4388ae66':intake?'#008aff9c':a<360?'#328fcfba':a<540?'#fe4a1177':'#b799805c'
 c.save();c.beginPath();c.rect(-47,-1,94,top+1);c.clip();rect(-47,0,94,top,air)
 for(let i=0;i<140;i++){
 let y=((i*.617+a*.003)%1)*top,u=43*sin(i*4.7+a*.013)+3*cos(i+y*.07)
 rect(u,y,.64,.64,ex?'#ffcca388':'#d7faff99')
 }
 if(!live&&burning){burn(a,top);c.drawImage(fire,-47,0,94,102);halo(0,6,42,'#fff0a374')}
 if(!live&&ign){
 c.shadowColor='#709fff';c.shadowBlur=20;line([[0,4],[-2,5],[1,6],[-1,7],[1,8]],'#cee7ff',1.7);halo(0,7,22,'#879eff');halo(0,7,8,'white')
 }
 if(!live&&a>35&&a<138){
 for(let i=0;i<100;i++){let t=(i*.618+a*.024)%1;line([[-44+43*t,5+(13+i%28)*t],[-42+43*t,6+(13+i%28)*t]],'#eafffea8',.5)}
 }
 c.restore()
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 for(let y=0;y<2;y++)sprite(54,233,32,124,47,y*71,19,75)
 rect(47,1,3,144,grad(47,3,chrome));rect(66,1,3,144,'#252c31')
 rect(48,2,1,143,'#cddbe1')
 rect(8,-34,44,34,grad(8,44,chrome));rect(8,-4,58,5,'#79828c')
 let flow=s===-1?intake:ex
 function tube(color,w){c.beginPath();c.moveTo(23,0);c.bezierCurveTo(24,-25,42,-17,85,-38);c.lineWidth=w;c.strokeStyle=color;c.stroke()}
 tube('#191f26',23);tube('#87919b',21);tube('#4a535b',19);tube('#10161b',16)
 if(flow)tube(s<0?'#235a7f':'#673b25',13)
 for(let i=0;i<38&&flow;i++){
 let t=(i*.382+(s<0?-a:a)*.014+30)%1,y=(i%7-3)*1.3
 function point(t){return [23+3*t*(1-t)**2+57*t*t*(1-t)+62*t**3+y*.63,-75*t*(1-t)**2-51*t*t*(1-t)-38*t**3+y]}
 line([point(t),point(t+.043)],s<0?'#90e2ff':'#ffb979',.68)
 }
 if(flow)for(let j=0;j<13;j++){let t=(j*.239+(s<0?a:-a)*.012+20)%1;let k=j%2?1:-1;line([[23+k*(9+11*t),3+t*14],[23+k*(10+11*t),5+t*14]],s<0?'#8bddff':'#ffaf72',.8)}
 let lift=flow?10*sin((a%180)*PI/180)**2:0
 rect(14,-24,18,5,grad(14,18,chrome))
 sprite(294,192,26,46,12,-48+lift,22,26-lift)
 sprite(53,141,34,64,6,-59+lift)
 c.save();c.translate(23,-69);c.rotate((rad-(s===1?3.5:.5)*PI)*.5)
 c.fillStyle=grad(-12,24,chrome);c.beginPath();c.ellipse(0,4,10,15,0,0,PI*2);c.fill()
 sprite(241,216,38,38,-11,-11,22,22);c.restore()
 c.restore()
 }
 sprite(108,154,22,70,-9,-49,18,60)
 c.save();c.translate(-45,5);c.rotate(.47);rect(-22,-3.2,22,6.4,grad(-22,22,chrome));rect(-3,-2,6,4,'#cba265');c.restore()
 if(!live&&ign){c.shadowBlur=12;c.shadowColor='#aaf';line([[0,5],[-1.6,6],[1,7],[0,8.6]],'white',1.4);halo(0,7,7,'#aabbffcc');c.shadowBlur=0}
 sprite(21,30,98,67,-49,pin-35)
 if(!live&&burning){c.globalCompositeOperation='screen';c.globalAlpha=min(1,(538-a)/90);let g=c.createLinearGradient(0,top-1,0,top+14);g.addColorStop(0,'#ff8f21');g.addColorStop(1,'#ff720000');rect(-46,top-1,92,15,g);c.globalAlpha=1;c.globalCompositeOperation='source-over'}
 if(!labels)return
 let size=min(13,max(10,W*.016))/sc;c.font='500 '+size+'px Arial'
 function label(s,u,v,y,txt,color='#d5dbe1'){
 let end=min(W/(2*sc)-6,144),m=c.measureText(txt).width
 if(y<mid-H/(2*sc)+size||y>mid+H/(2*sc)-size||end-m<abs(u)+5)return
 line([[u,v],[s*(end-m-9),y],[s*(end-m-2),y]],'#aab6c47a',.6)
 c.fillStyle=color;c.beginPath();c.arc(u,v,1.25,0,PI*2);c.fill()
 c.textAlign=s<0?'left':'right';c.fillText(txt,s*end,y+size*.3)
 }
 function abs(u){return Math.abs(u)}
 label(-1,-23,-68,-51,'Intake cam');label(1,23,-68,-51,'Exhaust cam')
 label(-1,-23,0,-9,'Intake','#79cfff');label(1,23,0,-9,'Exhaust','#ffab78')
 label(1,1,6,18,'Spark plug',ign?'#aaf':'#fff')
 label(-1,-44,5,17,'Injector');label(-1,-26,pin,pin,'Piston');label(1,0,pin,pin,'Wrist pin')
 label(-1,x*.48,pin+67,163,'Rod');label(1,x,cr,219,'Crankpin');label(-1,0,231,240,'Crankshaft')
}
