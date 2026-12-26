# 3D equation grapher

**Status — In progress, 2026-12-25.** The editor and lessons are live. Verification on a physical entry-level Android phone remains open.

The [suggestion on GitHub](https://github.com/greamses/prep-portal/blob/2875a794/suggestions/3d-equation-grapher.md) is on `main`. The working branch already has the equation panel, so the new mode lives there.

## Try it

Open **Cartesian Art → Graph → 3D**. The 3D graph opens inside the studio, with its panel where the 2D one stands and built from the same rows, dots, sliders and typeset fields. The **2D** note goes back. Each model keeps its own last valid equations and view in this browser.

- Every line of maths is typeset, and is typed into as it is drawn. A surface is three lines, $x =$, $y =$ and $z =$, or one height $z =$. Its range reads 0 ≤ u ≤ 2π. Move, turn and size have a box for each axis.
- A row's dot opens its colour: one colour, a blend of two with an amount, or HSV and RGB channels. The three keys inside a row change its equation, its colour and material, and its position and copies.
- **Tree** and **Santa** open whole. The bar under the model names steps through building them. Groups fold, hide, or show on their own.
- The keys along the top add a surface, slider, function or group, open the keypad, explain what can be typed, and put a model back.
- The keys down the right zoom, return to the first view, hide the axes, set the detail, run time when a colour or surface uses t, and go fullscreen.

## Large and lifelike models

- A model may hold up to 16,384 parts (it was 256) and a part up to 8,192 copies (it was 32). The panel shows the count.
- **Copies** takes a number or a formula of the sliders, such as $n$ or $n/2$, so a slider can take a model from 256 parts to thousands. A colour may use $i$, so each copy can have its own.
- **Sunflower** is the example: up to 2,000 seeds placed by the golden angle, petals, sepals, stem and leaves, every one a formula.
- **Realistic** is a new stop on the Detail key: soft shadows, darkened creases, reflections, and two new material sliders, Relief and Thin (light coming through).
- It fits itself to the machine. It starts light, times the graphics chip, and climbs while there is time to spare. Turning the model or running a slider uses a lighter picture; the full one returns at rest. Without a graphics chip the plain picture is used and Realistic is not offered.
- Measured on an Intel UHD 600 laptop chip with 2,078 parts: about 45 to 50 frames a second turning, about 30 while the seed slider runs. With no graphics chip: about 35 turning, 10 while that slider runs. No strong gaming machine or real phone has been tried.

The renderer uses the Graph parser and local Three.js. It generates GLSL from validated operations, reuses instanced meshes and changes slider uniforms without rebuilding shaders. Normals follow the deformed surface. Lighting includes a stylised reflection and High adds grain and a projected ground shadow at rest. Canvas samples geometry and colours in a worker with simplified depth and lighting. Numeric domain checks sample nine positions at time zero and can miss singularities between samples or later in an animation.

## Browser checks

The checks use local files in headless Chromium with cloud services stubbed. They exercise the full studio and embedded graph, lazy loading, idle rendering, error recovery, editing colours, time, custom groups, lesson steps, isolation, quality switches, reloads and 2D preservation. Phone emulation also exercises pinch zoom and portrait and landscape layouts. The model tests check mirrored ears, parent pivots, strand dependencies and the Canvas raster.

The test computer has 4 GB RAM, a Celeron N4120 and Intel UHD Graphics 600. Chromium reported Intel D3D11 for hardware WebGL. Phone rows use a 390 × 844 touch viewport on the same computer. Desktop uses 1240 × 810. First frame measures the interval from opening 3D to submitting the first cone frame. Rates count frames during about 1.2 seconds of continuous rotation per model. The heap column gives the highest recorded JS heap sample and excludes total process and GPU memory.

| Run | First frame | Cone Lite | Tree Lite | Santa Lite | Santa High | JS heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop WebGL | 627 ms | 58.4 fps | 60.0 fps | 51.1 fps (20 ms) | 44.4 fps (23 ms) | 13 MB |
| Phone layout WebGL | 747 ms | 60.0 fps | 59.2 fps | 51.8 fps (19 ms) | 59.2 fps (17 ms) | 17 MB |
| Desktop Canvas | 378 ms | 37.8 fps | 28.3 fps | 29.6 fps (34 ms) | 17.3 fps (58 ms) | 34 MB |
| Phone layout Canvas | 344 ms | 39.5 fps | 32.9 fps | 33.7 fps (30 ms) | 28.8 fps (35 ms) | 36 MB |

The integrated GPU cleared the 24–30 fps Lite tree target in this short run. Performance varies by renderer. A separate desktop software WebGL trial measured 17.3 fps. A physical Android run is still needed before drawing conclusions about phone performance.

## Repeat the checks

From the repository root with Node 24, use `node --test scripts/check-space.mjs`. For the browser checks, make Playwright and its Chromium browser available. The runner accepts `CHROME_PATH` for a separate Chromium executable and `SPACE_SHOTS` for an optional existing screenshot folder.

```sh
node scripts/check-space-browser.mjs --hardware --full
node scripts/check-space-browser.mjs --hardware --phone
node scripts/check-space-browser.mjs --canvas
node scripts/check-space-browser.mjs --canvas --phone
```

The hardware flag requests Direct3D 11 on Windows. Check the printed WebGL renderer to verify the active GPU. For the physical Android check, repeat the same edits and pinch and drag the tree in Lite, then compare the head pose, beard and colours on Santa in Lite and High. Record first-frame time, the on-screen rotation rate and available memory readings for that device.
