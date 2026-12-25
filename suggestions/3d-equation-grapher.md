# 3D equation grapher for PrepPortal

Proposed feature for the graph editor. Students should be able to switch between 2D and 3D and build a rotatable model from editable equations. Keep 2D as the default and load 3D resources on demand.

## First classroom example

Build a Christmas tree one equation at a time. Start with a tapered surface, then model one branch, repeat it at different heights and angles, and add a trunk, spherical ornaments, a star and gifts. Let students toggle individual expressions and rotate or zoom with touch controls.

For a starter cone, plot F(u,v) = ((1-v) cos(u), (1-v) sin(u), 2v) over 0 ≤ u ≤ 2π and 0 ≤ v ≤ 1. Editing the height or radius should immediately update the preview.

## Advanced classroom example — modelling Santa with equations

Let students build a rotatable character in stages. Each stage should expose the equations behind the visible parts.

1. Start with a sphere. Scale and deform the parametric surface to shape the head. Mirror an ear across the centre plane to demonstrate symmetry.
2. Define one tapered, curved beard strand as a reusable function. Repeat it with different lengths, positions and rotations. Let students adjust a shared curl parameter and see all strands update.
3. Add a hat, coat, belt, gloves, boots and a sack of gifts. Group parts around local pivots so rotating the arm moves the glove and cuff together. Keep each part independently editable.
4. Use equations to colour the cheeks and vary fabric shading. Recalculate surface normals after deformation so light follows the folds. Compare matte cloth with a reflective buckle.

Support named functions, bounded repetition, translation, rotation, scaling, reflection and nested groups. Let students isolate any group and reveal its equations, then restore the full model.

## Colour and shading

- Support a colour wheel, RGB, HSV, HSL, colour mixing and gradients. Show a swatch beside each colour expression.
- Let colours depend on x, y, z, u, v and optional animation time t. For example, use hsv(25, 0.55, 0.3 + 0.08 sin(60z + 900x)) to vary bark brightness. Use degrees for hue and values from 0 to 1 for saturation and brightness.
- Start with simple lighting. Add optional controls for roughness, metalness, opacity and emission. Enable richer effects such as procedural noise, reflections and shadows where performance permits.
- Evaluate a restricted set of mathematical expressions. Compile supported operations into cached GLSL shaders and update slider values without recompiling. Show errors beside the relevant expression and keep the last valid preview.

## Low-end devices

Start in Lite mode. Offer Standard and High settings with manual override. Adjust detail using measured frame times. Preserve equations and parameter ranges when changing quality.

- Evaluate Three.js with WebGL 2. Render stationary scenes only when something changes. Reuse repeated geometry through instancing, move expensive sampling to workers and reduce resolution during rotation.
- Without WebGL 2, offer a coarse Canvas 2D projection with CPU-sampled colours and simplified shading. Identify unavailable effects clearly and keep the 2D editor usable.
- Test on a 4 GB laptop with integrated graphics and an entry-level Android phone. Aim for 24–30 fps while rotating the sample tree in Lite mode. This target is unverified.

## Acceptance checks

Verify the cone and tree on both device classes. Record load time, memory use and frame rate during rotation. Check that idle rendering stops, colour changes work, invalid equations recover, and switching modes preserves student work. Repeat with WebGL disabled to check the fallback.

For the Santa example, rotate the head and verify that the ears, beard and hat follow while the torso stays fixed. Change the curl parameter and check that only dependent parts update. Compare the character in Lite and High modes on both device classes, recording frame times and checking that reduced detail preserves the pose and colours.
