# Porting plan

## Engine choices

- **Godot 4.4+ (stable), GDScript**, Mobile renderer (Vulkan, falls back to
  Compatibility on old GPUs). Landscape only. Target Android 8+ (API 26),
  arm64-v8a (add armeabi-v7a only if the user asks).
- Project folder in this repo: `apps/last-light/` (keeps the web deploy
  untouched; make sure the web deploy and `.vercelignore` exclude it).
- Crispness, which is the reason for the app: render at native resolution
  (`display/window/stretch/mode="canvas_items"`, `aspect="expand"`,
  3D `scaling_3d_scale=1.0`, FSR only as a low-end fallback), MSAA 2× or
  FXAA, baked lightmaps for the static maze, VRAM-compressed (ETC2/ASTC)
  textures. Measure on a mid-range phone; aim for a steady 60 fps.

## Port literally (pure logic, must match the web)

`story.js` RNG and data, `layout.js` + `js/maze.js`, `puzzles.js`
(`code`, `answers`, `engraving`, `clue`, `plain`, `rules`), `reasoning.js`
generators and deck, `echoes.js`, `clock.js`, `prisoners.js` roster/cage
indices. Write GDScript tests that compare outputs with the JS for fixed
seeds: export a JSON of JS results with a small node script, commit it as a
fixture, and assert the GDScript matches it.

## Rebuild natively (don't copy the Babylon code)

3D world, devices, characters and animation, UI, input, audio. Godot's
editor-less workflow means scenes are written as `.tscn` text or built in
code. Keep scenes small and readable.

## Milestones

1. **Chapter 1 on a phone.** Maze + walls, one hero with idle/run, touch
   stick + drag camera, 10 gates (lock → note → device → UNSEAL lever), the
   grade-band picker, chapter-1 conversations with faces, chapter-1
   prisoners, checkpoint save, CI debug APK.
2. **All 5 chapters**, all 4 heroes, hunters + combat + archery, hazards and
   traps, Medusa gate, music stems, minimap, endings.
3. **Release**: signed release APK/AAB, content-pack updates live, the
   download button on the web game, settings (quality, sound, grade).

## Status

- 2026-12-19: Milestone 1 in validation on grammar-cups-editing. Godot 4.4.1
  project in apps/last-light, Android debug workflow in .github/workflows.
  Logic checks passed in https://github.com/greamses/prep-portal/actions/runs/50475669747.
  Chapter 1 uses Ninja, Iria and Anwen. Gameplay tests and APK export are
  the next CI checks. Preserve the live web game and keep native content
  under content/ for milestone 3 updates.

- 2026-12-19: handover written. Nothing in Godot yet. Web game complete and
  deployed (commit "Vary the maze reasoning locks, lengthen the talks and
  sharpen phone graphics").
