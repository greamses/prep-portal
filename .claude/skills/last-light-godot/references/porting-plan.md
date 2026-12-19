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

- 2026-12-19: Claude matched the Godot look to the web game (run
  50500294680 passed). Warm dungeon lighting, castle-door gates and the
  forge coffer. Title and survivor screens use the web's word buttons and
  portraits; Ninja and Maria are playable. Gates use the stone-wall room
  with hex toolbar, try-lamps, rusty rail, pinned parchment, iron handle
  and UNSEAL plate. Locks use the cream exam card. Still different from
  the web: the gate devices themselves. The web draws richer 3D props
  (wooden clock case, pendulum, shelves) in devices3d.js; port those next.
  Buttons may show an icon OR words (the web uses words), never both.
  Button text colour in Godot is "font_color", not "font_normal_color".

- 2026-12-19 — [Public Chapter 1 preview](https://www.prepportal.com.ng/downloads/last-light.apk)
  on the 3D Games tab and the title screen. The redirect in vercel.json
  points to the 92.2 MB debug APK on the GitHub prerelease. To promote
  another successful branch build, update .github/last-light-preview.json
  with its run ID, full commit and a new version. After publication verify
  the asset, then update the redirect and size labels. Keep APKs out of Git.

- 2026-12-19 — Milestone 1 built on `grammar-cups-editing` at 7c51c727.
  [Download the debug APK (ZIP)](https://github.com/greamses/prep-portal/actions/runs/50486291952/artifacts/17309171952)
  from [the GitHub Actions run](https://github.com/greamses/prep-portal/actions/runs/50486291952).
  The run also includes gameplay previews and the version 1 data pack.
- `apps/last-light/` contains the native Godot 4.4.1 project and is excluded
  from Vercel. Chapter 1 uses Ninja, Iria and Anwen. The 10 devices, grade
  bands, face conversations, story decisions, rescues, checkpoint restore
  and timeout reshuffles are in place. No website changes or local SDK.
- CI passed the GDScript ports of both web checks. Coverage includes 500
  layouts and reshuffles, clocks, conversations, 12,000 reasoning questions
  and 9,000 gate solutions. The virtual display test uses simulated input
  and jumps between gates to exercise the chapter, including save/reload.
  The APK signature, launcher, permissions and packaged story data were
  checked separately. CI runs Godot Mobile with software Vulkan. The editor
  logged a render-thread finalize error at import shutdown. The separate
  gameplay process and export passed. Check this again on engine upgrade.
- CI generates `last-light-content` from `content/story.json`. For a future
  story update, increment CONTENT_VERSION in the workflow. Publish the PCK
  first, then manifest.json at https://www.prepportal.com.ng/apps/last-light/updates/
  using a separate hosting route since the project is excluded from Vercel.
  The Android client checks on launch and mounts verified updates on the
  following launch. Pack integrity, mounting and fallback passed CI. The
  endpoint is not published yet. Asset packs and live rollout remain for
  milestone 3. Keep the release key in GitHub secrets when needed.
- Next, play-test touch input, visual quality and frame rate on an ARM64
  phone. The CI Gradle build targets API 34 and requires Android 8+ (API
  26). Each run has a fresh debug key, so replacing debug builds
  may require an uninstall which clears the local checkpoint. Continue with
  milestone 2 for the other chapters, heroes, combat, hazards and audio.
