# 3D equation grapher

**Status — In progress, 2026-12-25.** The editor and lessons are implemented locally on `grammar-cups-editing`. Verification on a physical entry-level Android phone remains open.

The [suggestion on GitHub](https://github.com/greamses/prep-portal/blob/2875a794/suggestions/3d-equation-grapher.md) is on `main`. The working branch already has the equation panel, so the new mode lives there.

## Try it

Open **Cartesian Art → Graph → 3D**. Drag or use the arrow keys to turn. Pinch, scroll or use the zoom buttons to change the view. **Back to 2D** returns to the previous drawing. The 3D code loads on demand. Each model keeps its own last valid equations and camera in this browser, separate from 2D share links and canvases.

- **Cone** starts with the proposed surface. Change the radius and height sliders, the formula or the four range limits.
- **Tree** and **Santa** open on the complete model. Pick step 1 to build up the scene. In Tree, edit the single branch in step 2, then advance to repeat that same patch across five tiers. In Santa, turn the head with a, wave with b and change the beard curl with c. Isolate a group to inspect its local transforms, then select **Whole model**.
- **My graph** starts with an editable wave. Add a surface or group, choose its parent and adjust translation, rotation and signed scale. Copy indices start at zero. Each item allows 1–32 copies, with a limit of 256 instances including groups.
- The colour swatch opens the site's wheel. Expressions support RGB, HSV, HSL, gradients and mixing. Try `hsv(60t, 0.8, 1)`, then **Play t**. The equation guide lists the supported inputs.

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
