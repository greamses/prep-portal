"""narrate.py LINES.json OUT.wav CAPTIONS.json [VOICE] [MUSIC.wav] [SECONDS]
Reads each line aloud with the free Kokoro voices, puts it at its start time, lowers the music under it,
and writes caption times that match the voice. Needs: pip install kokoro-onnx soundfile scipy, and in
$KOKORO (default ~/.cache/kokoro) model.onnx and voices.bin, from the "model-files-v1.0" release of
github.com/thewh1teagle/kokoro-onnx (kokoro-v1.0.int8.onnx, voices-v1.0.bin).
Voices: af_nicole (whispery), af_heart, af_bella, bf_emma, bm_george and more. LINES end times are limits: a
line is spoken faster, up to a point, to fit; if it still does not fit it says so, and the words need trimming.
A line may have a fourth value, its pitch: 1.2 sounds like a small child, 0.9 like a bigger person."""
import sys,json,os,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfilt
from scipy.ndimage import uniform_filter1d as smooth
src,out,caps=sys.argv[1:4];voice=sys.argv[4] if len(sys.argv)>4 else 'af_heart';music=sys.argv[5] if len(sys.argv)>5 else None
L=json.load(open(src));secs=float(sys.argv[6]) if len(sys.argv)>6 else L[-1][1]+1;sr=48000;N=int(sr*secs)
from kokoro_onnx import Kokoro
d=os.path.expanduser(os.environ.get('KOKORO','~/.cache/kokoro'));K=Kokoro(d+'/model.onnx',d+'/voices.bin');V=np.zeros(N);T=[]
for a,b,t,*up in L:
    up=up[0] if up else 1
    for sp in (1.0,1.1,1.2,1.3):
        x,r=K.create(t.replace('’',"'"),voice=voice,speed=sp,lang='en-gb' if voice[0]=='b' else 'en-us');e=np.where(np.abs(x)>.012*np.abs(x).max())[0];x=x[max(0,e[0]-600):e[-1]+1800]
        if len(x)/r/up<=b-a:break
    else:print(f'TOO LONG by {len(x)/r/up-(b-a):.1f}s, trim: {t}')
    x=resample_poly(x,sr//r,1);x=resample_poly(x,100,round(100*up)) if up!=1 else x;x=sosfilt(butter(2,95,'high',fs=sr,output='sos'),x);x*=(np.maximum(np.sqrt(smooth(x**2,2400)),.02)/.12)**-.45
    x*=.11/np.sqrt((x[np.abs(x)>.02]**2).mean());i=int(a*sr);x=x[:N-i];V[i:i+len(x)]+=x;T.append([a,round(max(a+len(x)/sr+.25,a+1.2),2),t])
v=np.stack([V,V],1)
if music:
    M,r=sf.read(music,always_2d=True);assert r==sr,'music must be 48000 Hz';M=np.pad(M[:N],((0,max(0,N-len(M))),(0,0)))[:,[0,-1]];on=np.zeros(N)
    for a,b,_ in T:on[int(max(0,a-.25)*sr):int(b*sr)]=1
    on=smooth(on,int(.3*sr));e=np.sqrt(smooth((M**2).mean(1),sr)+1e-9);v=v+M*(1-on+on*np.clip(.027/e,.13,1))[:,None]
sf.write(out,np.tanh(v),sr);json.dump(T,open(caps,'w'),ensure_ascii=False)
for x in T:print(*x)
