# Assets

All paths are under `home/games/maze/`. Everything is GLB, so Godot imports
it directly. Copy (don't move) into `apps/last-light/content/`; the web game
still uses the originals.

## Characters (Mixamo skeletons, bone names `mixamorig:*`)

- Heroes: Erika (`assets/character/base.glb` + idle/run/walk/strafe/death
  clips, scaled 0.01 armature), Medea (`assets/guide/guide.glb` + idle/run/walk),
  Maria (`adventure/rigs/maria.glb`, sword-* clips), Ninja
  (`adventure/rigs/ninja.glb`, shadow-* clips). Extra clips:
  `rigs/runner.glb`, `sneak.glb`, `forge.glb`, `yaku.glb`; mocap JSON
  `rigs/boxing.json`, `rigs/swordplay.json` (signed 16-bit packed, see
  `combat.js unpack`).
- Prisoners (`adventure/rigs/prisoners/`): peasant, girlscout, survivor,
  akai, lola, eve, kachujin → Iria, Anwen, Sela, Nell, Hester, Vera, Ada.
  Idle `rigs/prisoner-idle.glb` (Mixamo Sad Idle), run/death
  `rigs/shadow-run.glb`, `rigs/shadow-death.glb`.
- Hunters (`assets/hunters/<id>/body.glb` + idle/run/attack): ghoul, mutant,
  parasite, pumpkin (boss), vampire, warrok. Zombie set in `assets/zombie/`.
  Scorpion and Medusa are built procedurally in `beasts.js`.

### Two skeleton conventions (this cost a day)

- Medea/Erika clips from `assets/character/`: Hips rotation
  `(-0.71,0,0,0.71)` under an `Armature` rotated `(0.71,0,0,0.71)` scale 0.01.
- FBX2glTF conversions (Maria, Ninja, prisoners): Hips identity under an
  identity `RootNode`.
- Mixing clips across the two conventions lays the character flat or makes
  them giant. In Godot, use a `SkeletonProfileHumanoid` BoneMap on import
  for every character and retarget all clips to it; that removes the
  problem. Hip height differs per skeleton: scale root motion or the hip
  track to each body's rest height (the web does this in
  `js/character.js loadPrisoner`).

### Getting more Mixamo assets

The user is logged in to mixamo.com in Chrome. The Mixamo API works from
that tab (`localStorage.access_token`, headers `Authorization: Bearer`,
`X-Api-Key: mixamo2`; export `POST /api/v1/animations/export`, poll
`/api/v1/characters/{id}/monitor`). Chrome allows only one automatic
download per tab, so use a fresh tab for each file. Convert FBX with
`fbx2gltf` and shrink textures with `gltf-transform resize --width 512` +
`gltf-transform webp` (for Godot, prefer PNG/JPG + VRAM compression over
WebP).

## Other

- Portraits: `adventure/scans/{Erika,Medea,Maria,Ninja}.jpg` (full body) and
  `face-*.jpg` (128 px face crops, used in conversations).
- Textures (`adventure/scans/`): stone floor/wall diff + normal, mossy wall,
  planks, rusty metal, sandy gravel, sky `spruit_sunrise.jpg`. Props:
  `boulder_01.glb`, `dead_tree_trunk.glb`, `large_castle_door.glb`.
- Music: `adventure/music/{0..4}-air.mp3` and `-pursuit.mp3`, two stems
  per chapter played in sync and crossfaded when a hunter is near.
  Convert to OGG for Godot.
