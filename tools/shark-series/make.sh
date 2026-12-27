#!/bin/bash
# make.sh EPISODE VOICE.mp3   Draws and joins one episode (1, 2, 3 ...). Safe to run again: finished frames are kept.
# Needs scripts/setup.sh from the equation-films skill to have been run once on the machine.
set -e; n=$1 voice=$(realpath "$2"); cd "$(dirname "$0")"; K=$(realpath ../../.claude/skills/equation-films/scripts); W=out/ep$n; mkdir -p $W
python3 mk.py; python3 build.py ep$n.js film-ep$n.js
"$K/render_film.sh" film-ep$n.js 1080 1920 $W/frames 1440 24 3
ffmpeg -v error -y -i "$voice" -ar 48000 $W/sound.wav
python3 "$K/captions.py" lines-ep$n.json $W/captions 1080 1920 24 60
[ -f $W/titled ] || { python3 title-ep$n.py $W/captions; touch $W/titled; }
bash "$K/finish.sh" $W/frames $W/captions $W/sound.wav 24 60 $W/episode-$n.mp4
