// Per-sample crank clock. Alternate exhaust banks feed separate damped pipe delays.
export class Voice{
 constructor(sr){
 this.sr=sr;this.phase=0;this.order=0;this.r=0;this.t=0;this.time=0;this.pop=0;this.amp=0;this.mix=0;this.s=0;this.flutter=0;this.rush=0
 this.banks=[.0057,.00623].map(d=>({pipe:new Float32Array(Math.round(sr*d)),pos:0,low:0,air:0,env:0,hit:0,dc:0,tail:0}))
 this.set([0,0,0,0])
 }
 set([rpm,t,state,mix]){
 if(this.state===2&&state===2&&this.throttle-t>.3&&rpm>3100)this.burst=.39
 if(this.state!==state){this.hit=1;this.time=0;this.burst=0}
 this.state=state;this.target=rpm;this.throttle=t;this.mode=mix
 }
 fill(L,R){
 let dt=1/this.sr,rand=Math.random
 for(let i=0;i<L.length;i++){
 this.time+=dt
 this.r+=(this.target-this.r)*dt*37;this.t+=(this.throttle-this.t)*dt*22
 this.amp+=((this.state?1:0)-this.amp)*dt*(this.state?80:8)
 this.s+=((this.state===1?1:0)-this.s)*dt*40
 this.mix+=(this.mode-this.mix)*dt*15
 let f=this.r/9000,noise=rand()*2-1
 this.flutter+=(noise-this.flutter)*dt*320
 this.rush+=(noise-this.rush)*dt*6800
 this.phase+=dt*this.r/15*(1+this.flutter*(.09+.23*(1-f))+.003*Math.sin(this.time*81)+.013*(1-f)*Math.sin(this.time*24))
 if(this.phase>=1){
 this.phase--;this.order=(this.order+1)%8
 let b=this.banks[this.order%2]
 b.env=(.78+.41*rand())*(this.state===2?1:.21)
 b.hit=1
 }
 if(this.burst>0){this.burst-=dt;if(rand()<dt*11)this.pop=.6+rand()*.5}
 this.pop*=1-68*dt;this.hit*=1-95*dt
 let a=(this.phase+this.order)*Math.PI/2
 let starter=this.s*(.22*Math.sin(a*12+.4*Math.sin(a*4))+.14*Math.sin(a*8)+noise*.16+.26*Math.sin(this.time*1780+15*Math.sin(a)))
 let mechanical=this.rush*(.04+.34*this.t)+starter+this.hit*(noise+.4*Math.sin(2460*this.time))+.034*Math.sin(a*6)*(1+f)
 for(let k=0;k<2;k++){
 let b=this.banks[k]
 b.env*=1-dt*(330+f*670);b.hit*=1-dt*1900
 let pulse=b.env*(1+(.18+this.t*.36)*noise)+this.pop*noise
 b.dc+=(pulse-b.dc)*dt*230
 let d=b.pipe[b.pos];b.low+=(d-b.low)*dt*8600
 b.pipe[b.pos]=Math.tanh((pulse-b.dc)*1.8+.61*b.low);if(++b.pos===b.pipe.length)b.pos=0
 b.tail+=(pulse-b.dc+.68*b.low-b.tail)*dt*(3400+f*7800+this.t*3200)
 b.air+=(noise-b.air)*dt*1200
 b.out=b.tail*(1.4+.54*this.t)+(.16+.28*this.t)*b.low+b.air*(.055+.28*this.t)
 mechanical+=b.hit*noise*(.22+this.mix*.63)
 }
 let x=this.banks[0].out,y=this.banks[1].out
 let m=mechanical*(.65+.55*this.mix),vol=this.amp*.69,drive=1.12-.31*this.mix
 L[i]=vol*Math.tanh((x+.64*y)*drive+m)
 R[i]=vol*Math.tanh((y+.64*x)*drive+m)
 }
 }
}
if(typeof AudioWorkletProcessor!=='undefined'){
 registerProcessor('motor',class extends AudioWorkletProcessor{
 constructor(){super();this.v=new Voice(sampleRate);this.port.onmessage=e=>this.v.set(e.data)}
 process(_,out){this.v.fill(...out[0]);return true}
 })
}
