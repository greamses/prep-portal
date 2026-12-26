from PIL import Image,ImageDraw,ImageFont,ImageFilter
import os
os.makedirs('c',exist_ok=True);P='/usr/share/fonts/opentype/inter/'
F=lambda n,s:ImageFont.truetype(P+n+'.otf',s)
big,huge,num,small,tag=F('InterDisplay-SemiBold',74),F('InterDisplay-Bold',150),F('Inter-SemiBold',64),F('Inter-Medium',28),F('Inter-Medium',32)
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(max(0,min(1,(x-a)/(b-a))))
def put(im,y,txt,f,a,sp=0,gap=1.22):
    if a<=.004:return
    l=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(l)
    for k,line in enumerate(txt.split('\n')):
        w=sum(d.textlength(c,font=f)+sp for c in line)-sp if sp else d.textlength(line,font=f);x=540-w/2;yy=y+k*f.size*gap
        if sp:
            for c in line: d.text((x,yy),c,font=f,fill=(255,251,243,255));x+=d.textlength(c,font=f)+sp
        else: d.text((x,yy),line,font=f,fill=(255,251,243,255))
    m=l.getchannel('A');s=Image.new('RGBA',im.size,(18,10,6,0));s.putalpha(m.filter(ImageFilter.GaussianBlur(14)).point(lambda v:min(255,int(v*1.7*a))))
    im.alpha_composite(s);l.putalpha(m.point(lambda v:int(v*a)));im.alpha_composite(l)
C=[(.7,4.2,'My mother let\ngo of me today.'),(7.0,9.6,'She had to.'),(12.6,15.2,'There were\nforty of us.'),(18.7,22.1,'I’m the last\none breathing.'),(24.9,27.2,'Don’t move.'),(32.0,34.7,'Then something\ntouched me.'),(36.2,38.2,'To live,'),(38.4,41.4,'I have to break.'),(42.8,46.3,'I have one lunch.\nShe packed it.'),(48.2,50.5,'Not like this.'),(52.7,55.0,'I made it.'),(56.7,58.4,'Mum?')]
def frame(n):
    t=n/24;im=Image.new('RGBA',(1080,1920),(0,0,0,255 if t>=58.4 else 0))
    if t<.5: im=Image.new('RGBA',(1080,1920),(0,0,0,int(255*(1-ss(0,.5,t)))))
    put(im,196,'ONE MINUTE AS A',small,ss(.3,.8,t)*(1-ss(4.6,5.2,t)),5);put(im,238,'SEED',num,ss(.3,.8,t)*(1-ss(4.6,5.2,t)),4)
    for a,b,x in C:
        e=1 if b==58.4 else 1-ss(b-.35,b,t)
        if t<58.4: put(im,1330-(37 if '\n' in x else 0),x,big,ss(a,a+.4,t)*e)
    if 15.6<t<22.6:
        a=ss(15.6,16.1,t)*(1-ss(22.1,22.5,t));put(im,196,'DAY',small,a,5);put(im,238,str(round(1+96*ss(15.9,21.2,t)**1.6)),num,a)
    if 42.2<t<51:
        a=ss(42.3,42.8,t)*(1-ss(50.4,50.8,t));v=max(1,round(31-29.4*min(1,(t-42.6)/7.4)));put(im,196,'FOOD LEFT',small,a,5);put(im,238,f'{v}%',num,a)
    if t>=58.4:
        put(im,830,'PART 2',huge,ss(58.6,58.75,t));put(im,1040,'soon',big,ss(59.0,59.3,t)*.8);put(im,1700,'Every scene is made of equations',tag,ss(58.9,59.2,t)*.75);put(im,1750,'prepportal.com.ng',tag,ss(58.9,59.2,t)*.95)
    im.save(f'c/{n:04d}.png',compress_level=1)
import multiprocessing as mp
if __name__=='__main__':
    with mp.Pool(2) as p:p.map(frame,range(1440))
