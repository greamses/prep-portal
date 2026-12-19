# Game map: web module → Godot

Web root: `home/games/maze/`. The adventure is `adventure/index.html` →
`adventure/boot.js` → `adventure/play.js`. Shared maze code is in `js/`.
Babylon.js 7 (CDN) renders it; there is no build step.

## Run structure

- 5 chapters (`story.js` `chapters`): The Awakening (dungeon, 23×23),
  Forgotten Grounds (grass, 27), Whispering Woods (forest, 29), Frozen
  Kingdom (ice, 33), The Last Light (keep, 35). Each has a theme colour,
  opening line, journal note, revelation, two signature puzzles, two
  hunter kinds, a fragment name and a trap type.
- Each chapter has **10 gates** ("seals", `js/seals.js gateCount=10`,
  `attempts=3`) evenly spaced along the solution path (`gateCuts`).
- Gate puzzle order: `story.js` rotates the 10 mechanisms so each chapter
  starts with its own pair: clock, skulls, scales, bells, mirrors, statues,
  stones, gears, painting, key.
- Run state = `fresh()` in `story.js`: `{level,seed,seals,misses,gate,health,
  heals,arrows,loot,notes,freed,weapon,hero,bow,grade}`. Saved as JSON
  under localStorage key `last-light-v1` (`readBook`/`saveBook`): `{unlocked,
  run, endings, grade}`. Mirror this in `user://save.json`.
- Two endings (`endings`): Break the pact / Keep the flame.

## Modules

| Web file | What it does | Godot counterpart |
|---|---|---|
| `adventure/story.js` | chapters, endings, `randomSource` LCG, `fresh`, save book | `story.gd` autoload (data + RNG + save) |
| `adventure/layout.js` + `js/maze.js` | seeded maze: original walk sets length, route grown by detours; `generateMaze`, `solutionPath`, `setWall` | `maze_layout.gd` (pure logic, port literally) |
| `adventure/world.js` | builds the 3D maze: walls, floor, props, coffers (`chest`), lantern light, exit portal, gates, chunks | `world.tscn` + `world_builder.gd`; use GridMap or MultiMesh walls |
| `adventure/play.js` | main loop: gates, coffers, story beats, hunters spawning, checkpoints, death, chapter end | `game.gd` state machine |
| `adventure/boot.js` | title, survivor (hero) select, grade-band picker, intro, chapter transitions | `menus/*.tscn` |
| `adventure/puzzles.js` | gate screen: device + lock + keeper's note + UNSEAL handle; `code(seed,i)` gate codes; `clue(kind,c,tier)` notes per grade band; `engraving` | `gate_screen.tscn` + `puzzles.gd` (port logic literally) |
| `adventure/devices3d.js` | the 10 devices as small 3D scenes (clock, skulls, scales, bells, mirrors, statues, stones, gears, painting, key) with `controls3d` | one `.tscn` per device under `devices/` (Godot does these better) |
| `adventure/devices.js` | SVG fallback devices | not needed in Godot |
| `adventure/reasoning.js` | QR "reasoning locks": 3 bands × 10 generators, deck dealing with no repeats, 4 choices; figures are SVG strings | `reasoning.gd` (logic) + `qr_figure.gd` drawing with `_draw()` or Control nodes |
| `adventure/lens.js` | magnifying lens over engravings (senior band) | shader on a SubViewport |
| `adventure/echoes.js` | conversations (8 lines, faces) at gates 1 and 6, decisions at 3 and 9, riddle at 7 | `echoes.gd` data + `talk.tscn` |
| `adventure/prisoners.js` | 7 caged prisoners (Mixamo), freed and following in a line, roster per chapter | `prisoner.tscn` |
| `adventure/combat.js`, `archery.js` | melee kits per hero, guard, roll, heal, arrows/throwing stars, mocap clips | milestone 2 |
| `js/enemy.js`, `adventure/beasts.js` | hunters follow corridors; scorpion and Medusa (gaze gate 4) | milestone 2 |
| `adventure/hazards.js`, `crossings.js`, `judgment.js`, `js/seals.js closingWalls` | spikes, blades, pits, quicksand, death traps on 3rd wrong answer, closing walls | milestone 2 |
| `adventure/deadline.js`, `clock.js` | checkpoint countdown; gate clock times | milestone 1 (timer) |
| `adventure/sound.js`, `js/audio.js` | two synced music stems per chapter (`music/N-air.mp3`, `N-pursuit.mp3`), procedural fx | `AudioStreamPlayer` pair with crossfade |
| `adventure/performance.js` | quality tiers + pixel budget | replace with Godot Mobile renderer settings |
| `adventure/inputs.js`, `js/joystick.js`, `js/player.js` | WASD/stick, drag to turn, third-person camera sharing heading with movement | touch joystick + drag camera; `CharacterBody3D` |
| `js/minimap.js` | corner minimap | `SubViewport` or `_draw()` map |
| `js/character.js` | Mixamo rig loading and clip retargeting by bone name | Godot imports GLB skeletons; use `AnimationLibrary` + retargeting (see assets.md) |

## Grade bands (keep exactly)

`junior` "Grades 3–5", `middle` "Grades 6–8", `senior` "Grades 9–12"
(`reasoning.js tiers`). Picked on the survivor screen, saved with the
book. Junior notes state the answer plainly, middle notes copy the
engraving and explain the rule, senior notes are cryptic and use the lens.
