---
name: equation-films
description: Make hyperreal pictures and short story films where every surface is a maths formula, with no 3D models, no Blender and no AI images. Covers the look, the camera, captions, music, sound effects and the finished vertical MP4. Use it whenever the user wants a film, reel, animation or realistic image made "from equations", "from pure maths" or "from graphs", asks to rebuild a photo or object as formulas, wants a realistic hand, seed, insect, plant or landscape in maths, or wants another episode of the seed story, even if they do not say "raymarching" or "shader".
---

# Films from equations

Each object is a formula that gives the distance from any point to its surface (a signed distance function). For each pixel, a WebGL2 shader walks along a ray until it meets a surface, then works out light, shadow and colour. Headless Chromium draws the frames, Python makes captions and sound, ffmpeg joins them.

This is a separate renderer. It is not prepportal's own grapher. Say so if someone may think otherwise, because the honesty of "only equations" is the whole point of these films. For the same reason, never slip in a mesh, a photo texture or a generated image. A real model or photo may be measured for proportions; tell the user when you did that.

## Order of work

1. **Story first.** Write it as a table: seconds, what we see, narration (flowing first-person sentences, not fragments). Give it one question that the last shot leaves open. Show it to the user before building.
2. **Stills.** Draw one picture per shot at 540x960 and look at every one yourself. Fix shapes before motion.
3. **Approval of the hard thing.** If a shot depends on something people know well (a hand, a face), send a picture of it alone and wait for approval. People forgive an odd rock; they do not forgive an odd hand.
4. **Motion that connects.** Read `references/smooth-scenes.md`. Prefer one unbroken take over cuts: viewers notice every skip. Run `scripts/jump.js`, then `scripts/preview.sh` over the whole film, and look at it.
5. **Time full-size frames**, one from the heaviest scene and one from an easy one, work out the total, and tell the user how long the film will take.
6. **Render in the background** with `scripts/render_film.sh`. Make sound and captions meanwhile.
7. **Join** with `scripts/finish.sh`, check a contact sheet from the finished MP4, its length and its loudness, then send it. Say what was not checked (for example, that you cannot listen to the music).

## Tools

Run `scripts/setup.sh` on a new machine, then:

```bash
export NODE_PATH=$(npm root -g) LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=llvmpipe
node scripts/render.js scene.js 540 960 still out 0.5 14 58.3     # pictures at those seconds
node scripts/jump.js scene.js 60                                   # sudden jumps, found in seconds
scripts/preview.sh scene.js sheet.png 216 384 0 58 1.5             # the whole film, small, on one sheet
scripts/render_film.sh scene.js 1080 1920 frames 1440 24          # whole film, can be resumed
python3 scripts/narrate.py lines.json sound.wav captions.json af_nicole music.wav 60   # voice over music
python3 scripts/captions.py captions.json captions 1080 1920 24 60
scripts/finish.sh frames captions sound.wav 24 60 film.mp4
```

The voice is Kokoro: free and offline, set up as described at the top of `narrate.py`. Let the user hear a few voices before choosing. Changing words, voice or music never needs the pictures drawn again; say so, because people worry about it.

Keep `GALLIUM_DRIVER=llvmpipe`: on a 4-core machine with no graphics card it drew the same picture about 5 times faster than Chromium's default (SwiftShader). `ENGINE=swiftshader` is the fallback if it will not start. On the first frame the shader compiles, which can take over a minute, so judge speed from the second frame.

## Starting points

**With `/equation-films` and an idea** ("/equation-films a coin that wants to go home"), begin at step 1 with that idea. With no idea given, ask for one.

**A new story: start from `assets/starter/scene.js`.** It is a small complete film (a raindrop, 6 seconds, 3 shots) with three marked parts to replace: SHAPES, LOOKS and shots. It uses simple cuts to stay short; for longer films join the scenes with `assets/motion.js`. Read `references/story-to-scenes.md` first; it turns any idea into a story, narration, shots and shapes. `assets/starter/captions.json` shows the form of the words.

**The seed story, or a scene with soil, light shafts, plants, insects or a hand:** `assets/film/` is "One Minute as a Seed, Part 1" in full: `scene.js`, `captions.json` (the spoken lines and their times), `captions.py` (its own titles and counters) and `music.py`. Times must match `cuts` in the scene file.

**The next part of a story, or scenes that flow without cuts:** `assets/film2/` is Part 2: a hand that presses the earth and waters the plant, days flying past, a plant that grows and dries, a pod that opens, and a child's voice. It has the same files as `assets/film/`, plus `lines.json` for `narrate.py`. `music.py` writes `mix0.wav`.

**A hand:** `assets/hand/`. `node study.js NAME W H rest|reach|flat TURN TILT` (make a folder `st` beside it first) draws it in studio light within seconds. Use the same idea for any hero object: a small shader with only that object makes improving it quick.

Read `references/engine.md` before editing the seed film's scene file, and `references/realism.md` when something looks fake.
