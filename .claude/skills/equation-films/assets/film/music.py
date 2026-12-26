import numpy as np,mido,subprocess
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
sr=48000;N=sr*60;t=np.arange(N)/sr;rg=np.random.default_rng(7)
# --- played instruments
ev=[]
def n(ch,p,a,d,v):ev.append((a,mido.Message('note_on',channel=ch,note=p,velocity=int(v))));ev.append((a+d,mido.Message('note_off',channel=ch,note=p)))
PR={0:0,1:48,2:42,3:49,4:44,5:43,6:14,7:52}# piano, strings, cello, slow strings, tremolo, bass, bells, choir
def arp(a,ch,v,st=.375):
    for i,p in enumerate(ch):n(0,p,a+i*st,1.6,v-(i%3)*4)
# her lullaby
def lull(a,k,v,tr=0):
    for o,p,d in((0,76,.9),(1.0,79,.45),(1.5,77,.45),(2.0,76,.9),(3.0,72,1.4)):n(0,p+tr,a+o*k,d*k*1.5,v)
lull(.5,1.0,62);arp(.5,[48,55,60,64,55,60],44,.5);arp(3.5,[45,52,57,60],42,.5)
for p in(48,55,64):n(3,p,.4,5.4,46)
# falling
for i,p in enumerate((88,84,81,77,76,72,69,65,64,60)):n(0,p,6.1+i*.33,1.2,56+i)
for p in(45,52,57,60):n(1,p,6.0,4.3,58)
n(5,33,10.1,.6,60)
# forty of us
for p in(41,53,57,60):n(3,p,12.3,3.0,44)
for o,p in((12.6,72),(13.6,69),(14.6,67)):n(0,p,o,1.8,50)
# the days: her tune comes back slower, thinner
lull(16.0,1.35,48,-12)
for p in(45,52,60):n(3,p,15.4,3.8,40)
for p in(41,48,57):n(3,p,19.0,3.6,34)
n(0,69,21.2,2.4,38)
# something walks past
for p in(33,34):n(4,p,22.6,6.6,50)
for p in(64,65):n(4,p,24.9,2.6,44)
n(5,28,22.6,2.6,64);n(5,28,27.3,1.8,56)
# the drop
n(6,88,31.45,3,76);n(6,83,33.25,2.4,58);n(6,86,34.25,2.4,58)
for p in(48,55,62,64):n(3,p,31.6,3.6,44)
# to live, I have to break
for a,c in((35,(45,52,60,64)),(37,(41,53,60,65)),(39,(48,55,64,67)),(40.7,(43,55,62,67))):
    d=2.05 if a<40 else 1.4
    for p in c:n(1,p,a,d,54+(a-35)*4)
    n(2,c[0],a,d,66)
for i,(a,p) in enumerate(((36.2,76),(37.2,77),(38.4,79),(39.2,81),(40,79),(40.8,74))):n(0,p,a,1.6,56+i*3)
# one lunch: a pulse that will not stop
B=[(42,(45,57,60,64)),(44,(41,57,60,65)),(46,(38,57,62,65)),(48,(40,56,59,64)),(49.6,(40,59,64,68))]
for k,(a,c) in enumerate(B):
    e=B[k+1][0] if k<4 else 50.95
    for p in c[1:]:n(1,p,a,e-a+.1,52+k*11)
    n(5,c[0]-12 if c[0]>40 else c[0],a,e-a,70+k*9)
    x=a
    while x<e-.05:n(2,c[0],x,.2,54+k*11);x+=.25 if a<48 else .2
for i,(a,p) in enumerate(((42.8,69),(43.8,72),(44.8,72),(45.8,74),(46.8,77),(47.8,76),(48.6,80),(49.4,83),(50.2,86))):n(0,p,a,1.4,62+i*5)
# the sun
for c,a,d in(((36,48,55,64,72,79),51.0,2.05),((41,53,57,65,72,81),53.0,2.2)):
    for p in c:n(1,p,a,d,100)
    for p in c[2:5]:n(7,p,a,d,78)
    n(5,c[0],a,d,96)
lull(51.0,.95,92,12);lull(51.0,.95,84)
for i,p in enumerate((60,64,67,72,76,79,84,88)):n(6,p+12,51.05+i*.09,1.5,54)
# the shadow
for p in(33,45,52,57,59):n(4,p,55.1,3.3,62)
for p in(29,41,44,53):n(1,p,56.3,2.1,84)
n(5,29,56.3,2.1,100)
for o,p in((56.7,76),(57.35,79),(58.0,77)):n(0,p,o,1.0,58)   # her tune again, not finished
n(0,76,58.75,1.25,48);n(0,45,58.75,1.25,40)
m=mido.MidiFile(ticks_per_beat=960);tr=mido.MidiTrack();m.tracks.append(tr);tr.append(mido.MetaMessage('set_tempo',tempo=1000000))
for c,p in PR.items():tr.append(mido.Message('program_change',channel=c,program=p))
for c,p in((0,60),(1,54),(2,40),(3,72),(4,64),(5,64),(6,80),(7,64)):tr.append(mido.Message('control_change',channel=c,control=10,value=p));tr.append(mido.Message('control_change',channel=c,control=91,value=70))
q=0
for a,x in sorted(ev,key=lambda e:(e[0],e[1].type=='note_on')):k=round(a*960);tr.append(x.copy(time=k-q));q=k
m.save('m.mid');subprocess.run('fluidsynth -ni -q -g 0.7 -r 48000 -F m0.wav /usr/share/sounds/sf2/FluidR3_GM.sf2 m.mid',shell=True,check=True,stdout=subprocess.DEVNULL)
M=wavfile.read('m0.wav')[1].astype(float);M=M/np.abs(M).max();M=np.pad(M,((0,max(0,N-len(M))),(0,0)))[:N]
# --- sounds of the world
L=np.zeros((N,2));F=lambda k,o,x:sosfilt(butter(o,k,'low' if np.isscalar(k) else 'band',fs=sr,output='sos'),x)
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
def add(x,at=0,p=0,g=1):
    i=int(at*sr);x=x[:max(0,N-i)];L[i:i+len(x),0]+=g*x*np.cos((p+1)*np.pi/4);L[i:i+len(x),1]+=g*x*np.sin((p+1)*np.pi/4)
def nz(d):return rg.normal(size=int(d*sr))
def u(d):return np.arange(int(d*sr))/sr
def crack(at,g=1,k=14,sp=.35):
    for _ in range(k):
        d=u(.05);add(F([900+rg.random()*2600,5200],2,nz(.05))*np.exp(-d*(90+rg.random()*160)),at+rg.random()**2*sp,rg.random()-.5,g*(.3+rg.random()))
def thud(at,g=1,f=62):d=u(.5);add((np.sin(2*np.pi*(f*d+2.2*(1-np.exp(-d*22))))+.35*np.tanh(3*np.sin(2*np.pi*f*2*d)))*np.exp(-d*11)*np.minimum(1,d*500),at,0,g);add(F([120,900],2,nz(.2))*np.exp(-u(.2)*28),at,0,g*.8)
def beat(at,g):thud(at,g*.75,56);thud(at+.24,g*.5,64)
w=nz(60);wind=F([240,1100],2,w)*(.5+.5*np.sin(2*np.pi*.13*t)**2)
add(wind*((1-ss(5.8,6.2,t))+.8*ss(51,52,t)*(1-ss(58.2,58.4,t))),0,0,.05)
crack(1.35,.5);crack(2.4,.6);crack(3.62,.9,5,.03);thud(3.64,.25,120)
add(F([500,2600],2,nz(4.2))*ss(0,3.6,u(4.2))*(1-ss(3.7,4.2,u(4.2)))*(.7+.3*np.sin(2*np.pi*2.4*u(4.2))),6.1,0,.20)
thud(11.67,1.0);crack(11.68,.25,12,.4);thud(12.02,.3,90)
rumb=F([55,190],2,nz(60))*(ss(10.4,11,t)*(1-ss(50.6,51,t)));add(rumb,0,0,.10)
# steps: six feet
for a,b,g in((22.8,25.25,.55),(27.3,29.3,.5)):
    x=a
    while x<b:
        d=u(.06);add(F([1400,5200],2,nz(.06))*np.exp(-d*110),x,.8-1.2*(x-a)/(b-a),g);add(np.sin(2*np.pi*190*d)*np.exp(-d*80),x,.5-.9*(x-a)/(b-a),g*.7);x+=.105+.05*rg.random()
d=u(1.5);add(F([700,2600],2,nz(1.5))*(np.sin(2*np.pi*17*d)>.55)*np.sin(np.pi*d/1.5),25.5,-.3,.20) # it feels the air
for a in np.arange(24.6,29.4,.62):beat(a,.55 if 25.2<a<27.3 else .35)
for a,g in((31.45,.9),(33.25,.5),(34.25,.5)):
    d=u(.35);add(np.sin(2*np.pi*np.cumsum(520+900*np.exp(-((d-.05)/.05)**2)+1400*d)/sr)*np.exp(-d*17)*np.minimum(1,d*600),a,.1,g*.6);thud(a,g*.4,95)
add(F([1800,7000],2,nz(60))*(rg.random(N)>.9985)*30*(ss(33,35,t)*(1-ss(41,42,t))),0,.2,.03)
crack(36.0,1.0,16,.25);crack(37.0,1.0,16,.25);crack(38.2,1.1,34,1.2);thud(36,.5,80);thud(37,.5,80)
add(F([300,1500],2,nz(4))*np.sin(np.pi*u(4)/4)*(.6+.4*np.sin(2*np.pi*7*u(4))),38,.2,.07)
for k,a in enumerate(np.cumsum(np.linspace(.95,.42,13))+42.0):
    if a<50.9:beat(a,.45+.035*k)
g=ss(47,50.2,t)*(1-ss(50.7,51,t));add(F([80,420],2,nz(60))*g*(.5+.5*(np.sin(2*np.pi*11*t)>0)),0,-.1,.42);crack(49.7,.7,30,1.1)
add(F([400,6000],2,nz(1.4))*u(1.4)**3/2.7,49.6,0,.35)
d=u(1.6);add(F([300,7000],2,nz(1.6))*np.exp(-d*3.6),51.0,0,.20);thud(51.0,.8)
sh=ss(55.0,58.3,t)*(t<58.4);ph=2*np.pi*np.cumsum(92-34*ss(55,58.3,t))/sr;add((np.sin(ph)+.5*np.sin(2*ph+.4)+.3*np.sin(3*ph))*sh,0,0,.26);add(F([90,500],2,nz(60))*sh,0,0,.30)
for a in(55.6,56.5,57.3,58.0):beat(a,.8)
thud(58.42,1.3,52)
r=u(2.0);ir=np.stack([nz(2.0)*np.exp(-r*3.4) for _ in(0,1)],1);ir=sosfilt(butter(1,[200,5200],'band',fs=sr,output='sos'),ir,axis=0);ir/=np.sqrt((ir**2).sum(0));W=np.stack([fftconvolve(L[:,c],ir[:,c])[:N] for c in(0,1)],1)
SF=L+.30*W;SF=np.tanh(SF*.9)
cutm=(1-ss(58.36,58.42,t)*(t<58.7))[:,None]
x=M*cutm*1.0+SF*.42;x*=(np.minimum(1,t/.3)*(1-ss(59.3,60,t)))[:,None];x=np.tanh(x*1.25)*.8
wavfile.write('mix0.wav',sr,(x*32767).astype('int16'))
for nm,a in(('music',M),('sfx',SF*.42)):print(nm,[round(20*np.log10(np.sqrt((a[int(b*sr):int((b+3)*sr)]**2).mean())+1e-6)) for b in range(0,60,3)])
