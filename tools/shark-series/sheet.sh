#!/bin/bash
# sheet.sh FILM.js NAME W H t1 t2 ...   Draws a contact sheet of those seconds into out/NAME.png
F=$1 N=$2 W=$3 H=$4; shift 4; cd "$(dirname "$0")"; mkdir -p out
export NODE_PATH=$(npm root -g) LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=llvmpipe
node ../../.claude/skills/equation-films/scripts/render.js "$F" $W $H still "out/$N" "$@"
python3 - "$N" "$@" <<'P'
import sys;from PIL import Image,ImageDraw
n,*t=sys.argv[1:];I=[Image.open(f'out/{n}/t{x}.png').convert('RGB') for x in t];w,h=I[0].size;c=7
S=Image.new('RGB',(w*min(c,len(I)),h*((len(I)+c-1)//c)))
for i,(im,x) in enumerate(zip(I,t)):ImageDraw.Draw(im).text((5,5),x,fill='yellow');S.paste(im,(i%c*w,i//c*h))
S.save(f'out/{n}.png')
P
