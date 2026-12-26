# Scenes that connect

The first film cut between ten shots. The user liked it but asked for scenes that join properly, "no skips or jumps". Part 2 was built that way and is the example: `assets/film2/scene.js`, from `trk` down to `film`.

## One unbroken take
Do not write one function per shot. Write one function `take(t)` for the whole stretch, and give every number (camera, look point, hand place, finger bends, droop, light) its own list of keys, read with `trk` from `assets/motion.js`:

- Keys at different seconds for different things. If camera, hand and light all start and stop together, it still feels like separate shots.
- Two equal keys in a row make a rest. A hand that pauses before touching looks thoughtful; one that never rests looks like a machine.
- Continue the last film's final picture: same camera, same pose, same light in second 0.
- Nothing appears at full size. It grows from almost nothing, or enters from outside the picture and leaves the same way before being switched off.
- Time passing: run the sun across, darken between days, and add a day counter in the captions. The plant grows through it all. Fewer, slower days (three or four in eight seconds) are kinder to the eye than many quick flashes.

## When two takes must meet
If the next scene needs a different object (leaves become a pod), draw about one second twice and melt them together. Match height, tilt, colour and sun first, so that the melt reads as change and not as a cut.

```js
const film=[t=>t<(globalThis.JOIN??46.5)?take(t):pod(t-46)];   // take until 46.5 s; JOIN=0 draws the pod instead
```
```bash
scripts/render_film.sh scene.js 1080 1920 frames 1416 24
JOIN=0 node scripts/render.js scene.js 1080 1920 film next 1092 1 1116 24     # the same second, from the next take
python3 scripts/dissolve.py frames next 1092 1115
```

## Check before the long render
1. `node scripts/jump.js scene.js 59 24 .1 46.5` takes seconds (46.5 is where two takes are melted together, so it is left out). Camera and main object should stay near 0.02 per frame. Explain every line marked LOOK: a sun that crosses at night or a hand removed outside the picture is fine; anything else is a visible jump.
2. `scripts/preview.sh scene.js sheet.png 216 384 0 58 1.5` draws the whole film small. Look for things that float, pop in, or leave the frame.
3. After joining, compare neighbouring frames of the MP4. Day and night changes score high by design; look at the pictures round any other peak.

## Touching and pouring
- Work out where fingertips really are instead of guessing. `tipOf(hand,i)` in the Part 2 scene follows the finger bones and gives the point; start drops there. Drops placed by eye began at the knuckles.
- A drop swells and hangs for about a third of a second, then falls with t squared.
- For a hand to press the ground, bring it lower and nearer the camera than seems right, then check a still: fingers easily float just above the soil.
- Hand scenes are the slowest to draw (about 7 seconds a frame at full size on 4 cores, against 3 or less without the hand), so do not estimate the film from an easy frame, and do not estimate it from a hand frame either: time one of each.

## A plant that lives and dries
`plant(t,H,n,droop,lean,wind)` gives a stem and leaf pairs for any height. `n` may be 2.4: the third pair is then partly grown. `dry` goes 0 to 1 on leaves and stem, from the edges in.

## A second voice
A fourth value in a `lines.json` row raises the pitch: `[57.75,58.9,"Mum?",1.22]` turns the same narrator into a small child. Leave near silence before it.

## Series
Keep one folder per part. Leave finished parts alone unless asked, start each part from the last picture of the one before, and end on a new question.
