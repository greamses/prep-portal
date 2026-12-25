# Hyperreal 3D: take Real Santa to photo quality

Goal: Real Santa in Cartesian Art 3D should pass for a studio photograph of a finely made figure, while every part stays an equation a learner can open and change.

Built so far, on `claude/realistic-santa`: the model in `js/space/realistic.js`, and the lighting in `js/space/studio.js`, which averages up to 96 passes of soft lamp and sky shadows. Remove each part below when it is built and tested.

## The target

A cheerful, stout man, full figure, three-quarter view, one hand raised. Laughing eyes, red cheeks and nose, open smile with teeth. A white beard in loose curls. Thick sheepskin trim. Deep red velvet coat with gold scroll embroidery. Red mittens. Worn brown leather belt and boots. A burlap sack on his back, held by a rope over the shoulder, with a wooden train, a teddy bear and a gift showing. A brass bell on his belt. He stands on a round base covered in snow, against a warm taupe backdrop, with a few snowflakes out of focus.

## Where we fall short

| | Now | Target |
|---|---|---|
| Face | Egg-shaped, blank, stern brows | Soft flesh, a real smile, lines from smiling |
| Eyes | Round, staring, flat blue | Narrowed by the cheeks, wet, small highlight |
| Beard | Straight strands, plain white | Curled locks over locks, cream in the shadows |
| Fur | Separate spikes | Dense wool with tufts |
| Cloth | Smooth, like vinyl | Velvet with creases, seams and worn patches |
| Colour | Red and white at full strength | Deep red, cream, brown, one warm light |
| Camera | No perspective, plain page behind | Portrait lens, backdrop, slight blur |

## 1. Camera, light and colour

The least work for the biggest change. Everything else is judged through it.

- **Perspective.** `camera()` in `model.js` has none, and real photographs do. Add a portrait lens (about 85 mm, 20 to 25 degrees tall) for studio models. The graph paper, labels, `webgl.js` and `raster.js` share this projection, so all must follow it.
- **Backdrop.** A curved studio wall and floor in warm taupe, lighter at the top right and darker at the edges. It hides the page and the axes in studio view; the axes button brings them back.
- **Three lights.** A large warm key light from the front left, a weak fill, and a narrow rim light behind to edge the beard and shoulders. The room in `room()` should be dark enough for these to show.
- **Light that bounces.** `studio.js` now adds a fixed amount of light in the shadows (`bounce`). Instead, let red cloth warm the beard and white fur brighten the chin: store the lit colour in the sky pass beside its depth, and use it where the sky is blocked. This is an estimate, so check it for light leaking through thin parts.
- **Colour.** Use a softer film curve (AgX) in the `film()` step so the red keeps its detail. Take the coat from `#a30f1c` to about `#7d0c16`, and hair from white to cream.
- **Depth of field.** Move the camera a little for each of the 96 passes, always aimed at the eyes. The blur then costs nothing extra.

## 2. Face

The hardest part and the most important. People notice a wrong face before anything else.

- **Shape.** Replace the egg with a skull: flatter temples, cheekbones, a jaw, full lower cheeks. Add a rounded nose tip with nostrils, and joined eyelids with thickness instead of two caps over a ball.
- **Smile.** Add a slider `s` from 0 to 1. It should lift the mouth corners and cheeks, narrow the eyes from below, deepen the fold beside the nose and spread the lines at the eyes, all together. Lift the inner ends of the eyebrows; they look angry now.
- **Mouth.** An open mouth with upper teeth, gums, tongue and a dark inside.
- **Skin.** Blur the light inside the skin by colour, red furthest and blue least. Use the shadow map to measure thickness, so ears glow when lit from behind. Add pores that follow the cheek, two layers of shine (oily and dry), patchy redness, and faint short hairs at the edge of the face.
- **Eyes.** A clear cornea over a sunken iris, a dark ring, red corners, a wet line along the lower lid, eyelashes, and a shadow from the upper lid.

## 3. Hair and beard

- **Locks.** Build in three levels: about 150 large curls, each splitting into smaller locks, each made of hairs. A lock is a spiral that tightens towards the tip. Today's `K(i)` gives one level only.
- **Layers.** Short hairs at the lip and cheek, long ones over them. Add 3 to 5% stray hairs outside the shape.
- **Number.** Aim for 40,000 finer beard hairs on High, against 11,000 now. The limit in `model.js` is 12,000 a part, so raise it or split the beard into layers.
- **Shine.** Use a real hair model: one highlight off the surface, one coloured highlight through it, and light passing through from behind. Light must also scatter between hairs, or white hair turns grey inside.
- **Moustache.** Two swept halves with curled tips, parted under the nose.

## 4. Fur trim

- Two layers: a dense, short wool underneath and longer curled hairs above. No backing should be visible.
- Gather hairs into tufts of uneven size, using noise and not a repeating sine.
- Make the trim about twice as thick as now, and let it flatten where the belt and arms press on it.
- Blunt the tips. Sharp tapered tips are what make it look like spikes.

## 5. Velvet and leather

- **Velvet.** Dark when seen face on and bright at the edges. Give it a direction, so brushed patches look lighter or darker, and add a fine fuzz along the outline.
- **Folds.** Sine waves look like ripples. Use folds with narrow ridges and wide valleys that start from a cause: the belt, elbow, armpit or shoulder. Give each fold a start, a direction and a length.
- **Tailoring.** Seams at the shoulder and side, stitches, pocket edges and belt loops.
- **Embroidery.** Gold scrolls along the front and hem. A spiral repeated along the edge, slightly raised, with thread lines. It makes a good lesson by itself.
- **Leather.** Brown, with fine cracks where it bends, lighter worn edges, scratches, stitches and thickness at the cut edge. The boots need folded cuffs, a strap and buckle, a welt and a heel.
- **Brass.** Darker in the hollows and brighter on worn edges, with small dents.

## 6. The rest of the model

- Red mittens instead of black gloves: one hand waving, the other closed round the rope.
- The sack on his back, sagging with weight, with the rope passing over the shoulder and pressing into the coat.
- The train, teddy bear, gift and bell. Each can be a small group a learner can open alone.
- The hat's tip falling to his right, with a heavy fold and a soft pom-pom.
- Weight on one leg, hips and shoulders tilted slightly. He stands like a post now.
- A round base with stepped edges and uneven snow, some of it on his boots.

## 7. Detail from pictures, where equations run out

Skin, burlap and leather can be made from noise, but scanned textures look better. If they are used:

- Use only images whose licence allows it (CC0 is simplest), and record the source.
- Load them only for studio models on Standard and High.
- Keep the shape an equation. The picture adds only surface grain.

## 8. A "Photo" button

Live 3D and a finished photograph need different amounts of work, so separate them.

- **Turning:** the quick picture, as now.
- **Standing still:** the present 96 passes, with parts 1 to 5.
- **Photo:** the learner presses a button, sees progress, and can stop at any time. It uses all the hairs and 500 or more passes, removes leftover grain, and saves a PNG.
- True path tracing (following light through several bounces) could be tried here. It needs the equations turned into a fixed mesh first, and tens of thousands of hairs may be too much memory for a phone. Try it on the head alone before committing.
- Light mode and the Canvas view keep the simple look. Never start Photo automatically.

## How close can it get?

Parts 1 to 5 should bring the clothes, fur, metal and leather close to the target in a still picture. The face will take several rounds and may stay a step behind. The target looks like a finished illustration, with no need to turn, move or run on a phone, so matching it exactly from every side is not a fair test.

## Checking the work

- Keep one fixed camera that matches the target's pose, and save a picture after every part.
- Compare face, beard, trim, coat and boots as separate close-ups beside the target. A full figure hides mistakes.
- Look at it in grey as well. If the light is wrong, it shows there first.
- Show it to someone who has not seen it and ask what looks wrong. Fix the first thing they name.
- Check that the sliders, steps, every typed line, dark mode, the phone layout and the Canvas view still work (`scripts/check-space.mjs` and `scripts/check-space-browser.mjs`).
- Record the time per pass and memory on an entry-level Android phone and a 4 GB laptop. Neither has been tested yet.

## Order

1, then the smile and eyes from 2, then 3 and 4, then 5 and 6. Leave 7 and 8 until the shapes are right: more passes and finer textures will not rescue a stiff face.
