"""captions.py LINES.json OUT_DIR W H FPS SECONDS
LINES.json: [[start, end, "words"], ...]. Draws one see-through picture per frame, to lay over the film.
Finished pictures are kept, so it can be run again after a stop; use a new OUT_DIR when the words change."""
import sys,json,os,itertools,multiprocessing as mp
from PIL import Image,ImageDraw,ImageFont,ImageFilter
src,out,W,H,fps,secs=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:6]),float(sys.argv[6])
k=W/1080;P='/usr/share/fonts/opentype/inter/InterDisplay-SemiBold.otf'
F=ImageFont.truetype(P,round(62*k)) if os.path.exists(P) else ImageFont.load_default(round(62*k));os.makedirs(out,exist_ok=True)
def wrap(x):  # the fewest lines that fit, then the most even ones
    w=x.split()
    for n in range(1,len(w)+1):
        c=[[' '.join(w[a:b]) for a,b in zip((0,)+q,q+(len(w),))] for q in itertools.combinations(range(1,len(w)),n-1)]
        best=min((max(F.getlength(l) for l in o),o) for o in c)
        if best[0]<=.8*W or n==len(w):return best[1]
L=[(a,b,wrap(x)) for a,b,x in json.load(open(src))];ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(max(0,min(1,(x-a)/(b-a))))
def frame(n):
    f=f'{out}/{n:04d}.png'
    if os.path.exists(f):return
    t=n/fps;im=Image.new('RGBA',(W,H))
    for a,b,ls in L:
        v=ss(a,a+.35,t)*(1-ss(b-.3,b,t))
        if v<.004:continue
        l=Image.new('L',(W,H));d=ImageDraw.Draw(l)
        for i,x in enumerate(ls):d.text((W/2,.725*H+(i-(len(ls)-1)/2)*76*k),x,font=F,fill=255,anchor='mm')
        s=Image.new('RGBA',(W,H),(18,10,6,0));s.putalpha(l.filter(ImageFilter.GaussianBlur(14*k)).point(lambda p:min(255,int(p*1.7*v))));im.alpha_composite(s)
        c=Image.new('RGBA',(W,H),(255,251,243,0));c.putalpha(l.point(lambda p:int(p*v)));im.alpha_composite(c)
    im.save(f+'.part','PNG',compress_level=1);os.replace(f+'.part',f)
if __name__=='__main__':
    with mp.Pool() as p:p.map(frame,range(round(fps*secs)),chunksize=8)
