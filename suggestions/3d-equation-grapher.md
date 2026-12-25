# 3D equation grapher for PrepPortal

Proposed feature for the graph editor. Students should be able to switch between 2D and 3D and build a rotatable model from editable equations. Keep 2D as the default and load 3D resources on demand.

## First classroom example

Build a Christmas tree one equation at a time. Start with a tapered surface, then model one branch, repeat it at different heights and angles, and add a trunk, spherical ornaments, a star and gifts. Let students toggle individual expressions and rotate or zoom with touch controls.

For a starter cone, plot F(u,v) = ((1-v) cos(u), (1-v) sin(u), 2v) over 0 ≤ u ≤ 2π and 0 ≤ v ≤ 1. Editing the height or radius should immediately update the preview.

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
