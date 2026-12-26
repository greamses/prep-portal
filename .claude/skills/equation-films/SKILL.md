---
name: equation-films
description: Make hyperreal pictures and short story films where every surface is a maths formula, with no 3D models, no Blender and no AI images. Covers the look, the camera, captions, music, sound effects and the finished vertical MP4. Use it whenever the user wants a film, reel, animation or realistic image made "from equations", "from pure maths" or "from graphs", asks to rebuild a photo or object as formulas, wants a realistic hand, seed, insect, plant or landscape in maths, or wants another episode of the seed story, even if they do not say "raymarching" or "shader".
---

# Films from equations

Each object is a formula that gives the distance from any point to its surface (a signed distance function). For each pixel, a WebGL2 shader walks along a ray until it meets a surface, then works out light, shadow and colour. Headless Chromium draws the frames, Python makes captions and sound, ffmpeg joins them.

This is a separate renderer. It is not prepportal's own grapher. Say so if someone may think otherwise, because the honesty of "only equations" is the whole point of these films. For the same reason, never slip in a mesh, a photo texture or a generated image. A real model or photo may be measured for proportions; tell the user when you did that.

## Order of work

1. **Story first.** Write it as a table: seconds, what we see, caption (under about 8 words, first person works well). Give it one question that the last shot leaves open. Show it to the user before building.
2. **Stills.** Draw one picture per shot at 540x960 and look at every one yourself. Fix shapes before motion.
3. **Approval of the hard thing.** If a shot depends on something people know well (a hand, a face), send a picture of it alone and wait for approval. People forgive an odd rock; they do not forgive an odd hand.
4. **Motion.** Make each shot a function of time and look at a contact sheet of about 3 moments per shot.
5. **Time one full-size frame**, multiply, and tell the user how long the film will take.
6. **Render in the background** with `scripts/render_film.sh`. Make sound and captions meanwhile.
7. **Join** with `scripts/finish.sh`, check a contact sheet from the finished MP4, its length and its loudness, then send it. Say what was not checked (for example, that you cannot listen to the music).

## Tools

Run `scripts/setup.sh` on a new machine, then:

```bash
export NODE_PATH=$(npm root -g) LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=llvmpipe
node scripts/render.js scene.js 540 960 still out 0.5 14 58.3     # pictures at those seconds
scripts/render_film.sh scene.js 1080 1920 frames 1440 24          # whole film, can be resumed
scripts/finish.sh frames captions sound.wav 24 60 film.mp4
```

Keep `GALLIUM_DRIVER=llvmpipe`: on a 4-core machine with no graphics card it drew the same picture about 5 times faster than Chromium's default (SwiftShader). `ENGINE=swiftshader` is the fallback if it will not start. On the first frame the shader compiles, which can take over a minute, so judge speed from the second frame.

## Starting points

- `assets/film/scene.js`: the full engine and the 60-second film "One Minute as a Seed, Part 1". Copy it and change the shots. Keep `start(W,H)`, which returns `t => PNG`.
- `assets/film/captions.py`, `assets/film/music.py`: captions and the score with sound effects for that film. The times in them must match `cuts` in the scene file.
- `assets/hand/`: a realistic hand. `node study.js NAME W H rest|reach|flat TURN TILT` (make a folder `st` beside it first) draws it in studio light within seconds. Use the same idea for any hero object: a small shader with only that object makes improving it quick.

Read `references/engine.md` before editing the scene file, and `references/realism.md` when something looks fake.
