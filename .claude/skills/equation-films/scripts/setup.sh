#!/bin/bash
# What a fresh Linux machine needs. Chromium and Playwright are expected to be there already.
apt-get update -qq; apt-get install -y libgl1-mesa-dri libegl1 libegl-mesa0 ffmpeg fluidsynth fluid-soundfont-gm fonts-inter
python3 -m pip install -q numpy scipy pillow mido soundfile kokoro-onnx opencv-python-headless
