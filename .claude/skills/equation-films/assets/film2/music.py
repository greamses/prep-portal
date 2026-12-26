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

# the shadow over her: low strings, one unanswered note of the lullaby
for p in(33,45,52,57):n(4,p,.1,6.9,50)
n(5,33,.1,3,70);n(5,29,3.6,3,66)
for o,p in((1.6,76),(3.4,79),(5.2,77)):n(0,p,o,2.0,46)
# the fingers close
for p in(41,53,56,60):n(4,p,7.0,4.6,56)
n(5,29,7,4.4,78)
for i in range(18):n(2,41,8.4+i*.2,.14,40+i*2)
# 11.9 to 14.6: silence, only a heartbeat
# they press the earth: the lullaby, warm
for p,a_,d in((48,14.8,3.6),(55,14.8,3.6),(64,14.8,3.6),(41,18.4,3.8),(53,18.4,3.8),(60,18.4,3.8)):n(3,p,a_,d,50)
lull(15.0,1.25,60);arp(14.9,[48,55,60,64,60,55],42,.5);arp(18.4,[41,48,53,57,60,57],42,.5)
# rain
for k,(a_,c) in enumerate(((22.6,(45,52,60,64)),(24.9,(41,53,60,65)),(27.2,(43,55,62,67)))):
    for p in c:n(1,p,a_,2.35,60+k*9)
    n(5,c[0]-12,a_,2.3,66+k*8)
RG=np.random.default_rng(3);SC=(72,74,76,79,81,84,86,88,91)
for i in range(30):x_=22.75+i*.215;n(6,int(SC[RG.integers(9)]),x_,1.2,40+int(RG.integers(18)));
for o,p in((23,76),(24,79),(25,81),(26,79),(27.2,83),(28.2,86)):n(0,p,o,1.5,64)
# the days fly by: it runs, it climbs
CH=[(48,(60,64,67,72)),(43,(59,62,67,74)),(45,(60,64,69,76)),(41,(60,65,69,77)),(48,(64,67,72,79))]
for k in range(5):
    a_=29.5+k*1.72;b_,c=CH[k]
    for p in c:n(1,p,a_,1.8,74+k*5)
    n(5,b_-12,a_,1.7,84);n(2,b_,a_,1.7,72)
    for j in range(8):n(0,c[(j*3)%4]+12*(j%2),a_+j*.215,.5,58+k*4)
lull(30.0,1.6,84);lull(30.0,1.6,60,12)
# nobody came: it all thins out to one line, slower each time
for p in(45,57):n(3,p,38.2,4.4,38)
n(4,81,38.6,7.0,24)
lull(39.4,1.55,46,-12)
n(3,40,42.6,3.6,34);n(0,64,44.6,2.6,36)
# one small thing: a new lullaby grows inside the old one
for a_,c,d,v in((46.2,(45,52,60),2.4,42),(48.5,(41,48,57,60),2.4,50),(50.8,(43,50,59,62),2.7,58)):
    for p in c:n(3,p,a_,d,v)
arp(46.4,[45,52,57,60,64,60],46);arp(48.6,[41,48,53,57,60,57],50);arp(50.9,[43,50,55,59,62,67],54)
for o,p in((47.4,76),(48.4,79),(49.2,77),(50.2,76),(51.6,74)):n(6,p,o,1.8,44)
# listening
for p in(52,59,64):n(3,p,53.6,3.6,34)
n(4,76,54.4,3.0,26)
# "Mum?": her tune answers, very high and small, and stops half way
for o,p in((58.95,88),(59.35,91)):n(6,p,o,1,56);n(0,p-12,o,1,44)
n(3,48,58.9,1.1,46);n(3,55,58.9,1.1,46)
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
add(wind*(.7*(1-ss(11.5,12.2,t))+.35*ss(14.2,16,t)*(1-ss(28,30,t))+1.25*ss(37.6,40,t)*(1-ss(46,49,t))+.45*ss(47,49,t)*(1-ss(58.5,59,t))),0,0,.055)
dry=F([2500,7000],2,nz(60))*np.clip(np.sin(2*np.pi*.4*t)+.2,0,1)*(ss(41,44,t)*(1-ss(53.5,54,t)));add(dry,0,.3,.012)
# the hand: cloth and skin
for a_,d_ in((.8,4.),(8.2,2.8),(15.0,1.6),(20.4,1.6),(28.0,1.6)):add(F([400,1900],2,nz(d_))*np.sin(np.pi*u(d_)/d_)**2,a_,.1,.05)
for i,a_ in enumerate((9,10.1,11.2,12.2,13.15,14.0)):beat(a_,.22+.09*i)
for k in range(3):a_=17.2+.87+k*1.745;add(F([90,700],2,nz(.4))*np.exp(-u(.4)*11)*np.minimum(1,u(.4)*30),a_-.1,.2,.55);crack(a_-.05,.12,8,.2)
# water: each drop is a short rising note, then a pat on the earth
Rw=np.random.default_rng(9)
def plip(at,g,p):d=u(.13);f=700+Rw.random()*900;add(np.sin(2*np.pi*(f*d+(1800+1800*Rw.random())*d*d))*np.exp(-d*34)*np.minimum(1,d*900),at,p,g);add(F([200,1500],2,nz(.08))*np.exp(-u(.08)*60),at,p,g*.8)
for i in range(12):
    T0=22.7+i*.095;k=0
    while T0+k*.95<=27.4:plip(T0+k*.95+.86,.10+.08*Rw.random(),Rw.random()*1.2-.6);k+=1
soft=F([1500,6500],2,nz(60))*(ss(23.4,25,t)*(1-ss(28,29.4,t)));add(soft,0,0,.012)
# the days: air rushing by, once a day
for k in range(3):d_=2.7;q=u(d_);add(F([300,2400],2,nz(d_))*np.sin(np.pi*q/d_)**3,29.8+k*2.8,(-1)**k*.5,.13)
add(F([500,2600],2,nz(3))*ss(0,2.6,u(3))*(1-ss(2.6,3,u(3))),35.0,0,.10)
# inside the pod
for a_,g_ in((55.0,.35),(56.1,.45)):crack(a_-.05,g_,7,.25);thud(a_,.10,130)
for i in range(16):add(F([1500,5000],2,nz(.03))*np.exp(-u(.03)*120),56.75+i*.09,.2*(-1)**i,.10)
crack(57.2,.7,12,.5)
for a_ in(54.0,54.75,55.5,56.25,57.0):thud(a_,.10,84);thud(a_+.16,.07,92)
r=u(2.0);ir=np.stack([nz(2.0)*np.exp(-r*3.4) for _ in(0,1)],1);ir=sosfilt(butter(1,[200,5200],'band',fs=sr,output='sos'),ir,axis=0);ir/=np.sqrt((ir**2).sum(0));W=np.stack([fftconvolve(L[:,c],ir[:,c])[:N] for c in(0,1)],1)
SF=L+.30*W;SF=np.tanh(SF*.9)
cutm=(1-ss(57.25,57.65,t)*(1-ss(58.75,58.9,t)))[:,None]
x=M*cutm*1.0+SF*.42*(.25+.75*cutm);x*=(np.minimum(1,t/.3)*(1-ss(59.3,60,t)))[:,None];x=np.tanh(x*1.25)*.8
wavfile.write('mix0.wav',sr,(x*32767).astype('int16'))
for nm,a in(('music',M),('sfx',SF*.42)):print(nm,[round(20*np.log10(np.sqrt((a[int(b*sr):int((b+3)*sr)]**2).mean())+1e-6)) for b in range(0,60,3)])
