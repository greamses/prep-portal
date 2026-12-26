#!/bin/bash
# render_film.sh SCENE.js W H OUTDIR FRAMES FPS [PROCESSES]   Safe to run again: it carries on where it stopped.
S=$1 W=$2 H=$3 O=$4 N=$5 R=$6 P=${7:-3}; here=$(cd "$(dirname "$0")" && pwd)
export NODE_PATH=${NODE_PATH:-$(npm root -g)} LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=llvmpipe
mkdir -p "$O"
for try in 1 2 3 4 5 6; do
  pids=(); for ((k=0;k<P;k++)); do node "$here/render.js" "$S" "$W" "$H" film "$O" $k $P $N $R > "$O/log$k.txt" 2>&1 & pids+=($!); done; wait "${pids[@]}"
  miss=0; for ((n=0;n<N;n++)); do [ -s "$O/$(printf %04d $n).png" ] || miss=$((miss+1)); done; [ $miss = 0 ] && break
done
echo "missing: $miss"; grep -h FAIL "$O"/log*.txt; [ $miss = 0 ]
