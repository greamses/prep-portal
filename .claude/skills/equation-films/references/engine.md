# How the scene file works

**Parts, in order:** `COMMON` (noise, uniforms), `BAKE` (ground heights drawn once into textures), `MAP` (all shapes, `map(p)` returns distance and material number; `lit()` holds the materials), `RAY` (the camera), hairs, depth blur, bloom, `FINAL` (dust, grade). Then the JavaScript: `dark`, `day`, `base` presets, `film` (one function per shot), `cuts` (start second of each shot), `state(t)`, `start(W,H)`.

**A frame:** ray pass, second ray pass with a shifted camera only at edges, merge, hairs, depth blur twice, bloom, final.

**Shot values**
| name | meaning |
|---|---|
| `tb` | curved tubes, three rows each: start + radius, middle + material, end + radius |
| `lf` | leaves, two rows each: base + thickness, tip + width |
| `dr` | water drops: centre + radius |
| `sp0 sR sP` | seed place, turn, and [size, how far cracked 0 to 1, on] |
| `cr crp crh` | beetle place + size, distance walked, head turn |
| `hp hR fl curl` | hand place + size, turn, five rows of finger bends |
| `roc sb slit` | stone, background seeds, crack in the roof (x, z, width) |
| `SUN sunC ambA ambB RIM rimC` | main light, sky and ground light, edge light |
| `world wet shade expo focus blurK` | 0 underground or 1 day, wetness, shadow, brightness, focus distance, blur |

**Adding an object:** write `float thing(vec3 p)`, return early with a rough distance when far away, add it to `map` with a new material number, add its look to `lit`, add its uniforms to the list in `use`, and give it a `#if V_THING` switch like the others. Unused objects cost time in every pixel unless they are compiled out.

**Movement:** use `E(a,b,t)` (smooth 0 to 1 between two seconds), a slight hand-held sway (`wob`), and small shakes on impacts. Falling things need t squared.
