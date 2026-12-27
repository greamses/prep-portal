# Small "Episode 10" over the opening
import sys
from PIL import Image,ImageDraw,ImageFont
G=ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-SemiBold.otf',46)
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(max(0,min(1,(x-a)/(b-a))))
m=Image.new('L',(1080,1920));ImageDraw.Draw(m).text((540,330),'Episode 10',font=G,fill=235,anchor='mm')
for n in range(0,72):
    t=n/24;v=ss(.3,.8,t)*(1-ss(2.3,2.8,t));f=f'{sys.argv[1]}/{n:04d}.png';im=Image.open(f);c=Image.new('RGBA',im.size,(240,250,250,0));c.putalpha(m.point(lambda p:int(p*v)));im.alpha_composite(c);im.save(f,compress_level=1)
