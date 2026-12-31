# Joins the light passes, smooths leftover grain without crossing surfaces, and packs them small.
import numpy as np, json, sys, glob
from PIL import Image
D=sys.argv[1]; WHO=sys.argv[2]; OUT=sys.argv[3]; m=np.mean([np.load(f) for f in sorted(glob.glob(f'{D}/{WHO}[1-9].npy'))],0); R=json.load(open(f'{D}/{WHO[:4] if WHO in ("homeL","homeB","homeF") else WHO}.rects')); H,W,_=m.shape
def fill(a): # dots shut inside something take the light of the nearest open ones
    ok=a[...,0]>=0
    if ok.all() or not ok.any(): return np.maximum(a,0)
    a=np.where(ok[...,None],a,0); w=ok.astype(float)
    for _ in range(200):
        if (w>0).all(): break
        A=np.pad(a*w[...,None],((1,1),(1,1),(0,0))); B=np.pad(w,1); n=sum(A[1+y:1+y+a.shape[0],1+x:1+x+a.shape[1]] for y in(-1,0,1) for x in(-1,0,1)); d=sum(B[1+y:1+y+a.shape[0],1+x:1+x+a.shape[1]] for y in(-1,0,1) for x in(-1,0,1)); g=(w==0)&(d>0); a[g]=n[g]/d[g][:,None]; w[g]=1
    return np.maximum(a,0)
for r in R:
    s=np.s_[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']]; m[s]=np.maximum(m[s],0) if r.get('leaf') else fill(m[s])
for r in R:
    if r.get('leaf'): # one dot per leaf: only tame the wild ones
        b=m[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']]; l=b.mean(2,keepdims=True); on=l[l>0]; b*=np.minimum(1,np.percentile(on,97)/np.maximum(l,1e-6)); continue
    if r['w']<4 and r['h']<4: m[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']]=m[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']].mean((0,1)); continue
    a=np.sqrt(np.minimum(m[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']],24)); big=r['w']*r['h']>400
    if big: # stray sparks: a dot far brighter than everything around it is an error
        for st in (1,2):
            q=np.pad(a,((st,st),(st,st),(0,0)),'edge'); n=np.stack([q[st+dy*st:st+dy*st+a.shape[0],st+dx*st:st+dx*st+a.shape[1]] for dy in (-1,0,1) for dx in (-1,0,1) if dx or dy]); md=np.median(n,0); bad=a.mean(2)>1.35*md.mean(2)+.12; a=np.where(bad[...,None],md,a)
    if WHO[:4]=='home' and not big: q=np.median(a.reshape(-1,3),0); a=np.minimum(a,(q*2+.12) if min(r['w'],r['h'])<4 else (q*3+.3)) # thin strips: no sparks
    dim=WHO[:4]=='home' and not big or big and (WHO=='park' and np.median(a)<1.7 or WHO[:4]=='home' and (WHO!='home' or np.median(a)<1.2)); tol=.45 if dim else .12 # deep shade is smooth: what looks like spots there is only grain
    for st in ((1,2,1) if dim and not big else (1,2,4,8,4,2,1) if dim else (1,2,4,1) if big else (1,)):
        num=a.copy(); den=np.ones(a.shape[:2]+(1,))
        P=np.pad(a,((2*st,2*st),(2*st,2*st),(0,0)),'edge')
        for dy in range(-2,3):
            for dx in range(-2,3):
                if not(dx or dy): continue
                b=P[2*st+dy*st:2*st+dy*st+a.shape[0],2*st+dx*st:2*st+dx*st+a.shape[1]]; w=np.exp(-(dx*dx+dy*dy)/3-((b-a).mean(2,keepdims=True)/(tol/st**.5*(a.mean(2,keepdims=True)+.15)))**2); num+=b*w; den+=w
        a=num/den
    m[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']]=a*a
srgb=lambda x:np.where(x<.0031308,12.92*x,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
save=lambda e,top,f,q:Image.fromarray((srgb(np.clip(e/top,0,1))*255+.5).astype('uint8')).save(f,quality=q,method=6,use_sharp_yuv=True)
if WHO in('homeL','homeB','homeF'): # only how bright: the colour of a lamp or a flame is one colour
    l=(m*[.3,.6,.1]).sum(2); print(WHO,np.percentile(l,[50,90,99,99.9])); np.save(f'{D}/{WHO}.grey',l); f=[f'{D}/{k}.grey.npy' for k in('homeL','homeB','homeF')]
    import os
    if all(os.path.exists(q) for q in f): a=np.concatenate([np.load(q) for q in f],0); Image.fromarray((srgb(np.clip(a/12,0,1))*255+.5).astype('uint8')).convert('RGB').save(OUT,quality=84,method=6)
    sys.exit()
if WHO in('street','park','home','cars'): # eyes and cameras do not see shade as blue as it is
    l=(m*[.3,.6,.1]).sum(2,keepdims=True); m=m*.5+l*[.515,.5,.475]
g={'street':.72,'park':.62,'home':.55}.get(WHO,.86); ref=float(np.percentile((m*[.3,.6,.1]).sum(2),75)); ref=4. if WHO=='home' else ref; l=np.maximum((m*[.3,.6,.1]).sum(2,keepdims=True),1e-4); m=m*np.where(l<ref,(l/ref)**(g-1),1).clip(1,3) # an eye opens up in the shade
print(WHO,'light',np.percentile(m,[50,90,99,99.9])); save(m,16,OUT,86)
