# Adds the closing title to the caption pictures (from 56.9 s; the music returns there).
import os,sys
from PIL import Image,ImageDraw,ImageFont
B='/usr/share/fonts/opentype/inter/InterDisplay-'
F=ImageFont.truetype(B+'Bold.otf',104);G=ImageFont.truetype(B+'SemiBold.otf',44)
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(max(0,min(1,(x-a)/(b-a))))
l=Image.new('L',(1080,1920));d=ImageDraw.Draw(l)
for i,x in enumerate(['The Shark','Was Never','Coming for Us']):d.text((540,800+i*122),x,font=F,fill=255,anchor='mm')
m=Image.new('L',(1080,1920));ImageDraw.Draw(m).text((540,1190),'Episode 1',font=G,fill=190,anchor='mm')
for n in range(1365,1440):
    t=n/24;im=Image.new('RGBA',(1080,1920))
    for k,v in((l,ss(56.95,57.7,t)),(m,ss(57.6,58.2,t))):
        v*=1-ss(59.5,59.95,t);c=Image.new('RGBA',(1080,1920),(240,250,250,0));c.putalpha(k.point(lambda p:int(p*v)));im.alpha_composite(c)
    im.save(f'{sys.argv[1]}/{n:04d}.png',compress_level=1)
