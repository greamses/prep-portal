#!/bin/bash
# preview.sh SCENE.js SHEET.png W H FROM TO STEP [COLUMNS]   Small pictures every STEP seconds, 3 at a time, on one sheet.
set -e; S=$1 O=$2 W=$3 H=$4 A=$5 B=$6 D=$7 C=${8:-8}; here=$(cd "$(dirname "$0")" && pwd)
export NODE_PATH=${NODE_PATH:-$(npm root -g)} LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=llvmpipe
T=($(python3 -c "import sys;a,b,d=map(float,sys.argv[1:]);print(*[round(a+i*d,3) for i in range(int((b-a)/d+1e-6)+1)])" $A $B $D)); n=${#T[@]}; d=$(mktemp -d)
p=(); for k in 0 1 2; do t=(); for ((i=k;i<n;i+=3)); do t+=(${T[i]}); done; [ ${#t[@]} = 0 ] || { node "$here/render.js" "$S" $W $H still "$d" ${t[@]} > "$d/l$k" 2>&1 & p+=($!); }; done
wait "${p[@]}" || true; grep -h -A1 FAIL "$d"/l* && exit 1
for ((i=0;i<n;i++)); do ln -s "t${T[i]}.png" "$d/$(printf s%04d $i).png"; done
ffmpeg -v error -y -i "$d/s%04d.png" -vf "tile=${C}x$(((n+C-1)/C))" -frames:v 1 "$O"; echo "$n pictures -> $O"
