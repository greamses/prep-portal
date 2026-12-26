#!/bin/bash
# finish.sh FRAMES_DIR CAPTIONS_DIR SOUND.wav FPS SECONDS OUT.mp4   Puts pictures, captions and sound together.
set -e; ffmpeg -v error -y -i "$3" -af loudnorm=I=-15:TP=-1.5:LRA=13 -ar 48000 "${3%.wav}.level.wav"
ffmpeg -v error -y -framerate $4 -i "$1/%04d.png" -framerate $4 -i "$2/%04d.png" -i "${3%.wav}.level.wav" -filter_complex "[0][1]overlay=format=auto,format=yuv420p" -c:v libx264 -preset slow -crf 16 -c:a aac -b:a 256k -t $5 -movflags +faststart "$6"
ffprobe -v error -show_entries stream=codec_type,width,height,nb_frames:format=duration,size -of default=nw=1 "$6"
