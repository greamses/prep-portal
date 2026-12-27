# The Shark Was Never Coming for Us

Source for a series of one-minute vertical films in which every surface is a maths formula: no 3D models, photos or generated images. They are made with the `equation-films` skill in this repository, which has its own renderer (not the PrepPortal grapher).

Videos and voice recordings are not stored here.

| File | What it holds |
|---|---|
| `parts.glsl.js` | All shapes, their looks and the underwater light: great white, orca, cage, latch, boat, diver, gloves, calf, fish, blood |
| `grade.js` | Final picture: light shafts, floating dust, sonar rings, colour |
| `stage.js` | The set for Parts 6 to 10: the larger cage with a door on each side |
| `mk.py` | Shared shot helpers, and the Episode 1 orca ending |
| `shots-ep1.js`, `ep2shots.js`, `ep3shots.js` ... | What happens in each shot; `cuts` holds the start second of each |
| `shots-orca.js` | Studio views of the orca |
| `lines-epN.json` | Captions: start, end, words |
| `title-epN.py` | Titles drawn over the caption pictures |
| `build.py` | Joins shapes, shots and the skill's starter machine into one scene file |

    ./make.sh 2 voices-part-2.mp3                 # a whole episode, into out/ep2 (about an hour on 4 cores)
    python3 mk.py && python3 build.py ep2.js film-ep2.js
    ./sheet.sh film-ep2.js test 270 480 4.7 20 58  # quick pictures at those seconds

Shots are timed to the voice recordings, so new recordings need new `cuts` and caption times.
