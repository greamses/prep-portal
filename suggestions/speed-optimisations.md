# Make the site load and run faster

Each part below can be built and shipped by itself. Remove a part from this file when it is built and tested, and delete the file when none are left.

## What was measured

Live `/prep-math/activity/cartesian-art/`, first visit, desktop size, 25 December 2026, from a cloud machine. Google's Firebase files were blocked there, so real page loads include more than this.

| | |
|---|---|
| Files loaded from our own site | 75 (63 are JavaScript) |
| Size of those files | 1,275 KB, about 311 KB compressed |
| Longest chain of files that each import the next | 7 |
| First content on screen | 1.6 s |
| Page finished loading | 2.5 s |
| Cache rule on every JS and CSS file | `max-age=0, must-revalidate` |

The size is reasonable. The cost is in the number of files, the chain, and checking every file again on every visit. This hurts most on a slow phone connection, where each check is a separate wait.

Only Cartesian Art was measured. Measure the home page and one workbook the same way before choosing where to start on those.

## 1. Let browsers keep files that have not changed

Do this first. It needs the least work, and `scripts/version-assets.mjs` already does half of it: it puts `?v=<hash>` on the game pages' modules, so changed code gets a new address.

- Extend the script to Cartesian Art, then to the other busy pages. Cover CSS links as well as modules, and every shared module a page imports, not only the ones in its `SHARED` list.
- In `vercel.json`, send `public, max-age=31536000, immutable` for JS and CSS requests that carry a `v` query (a `has` rule of type `query`). Keep `max-age=0` for everything without one.
- Never give the long rule to an address without a version. New HTML running old code is the failure that script was written to prevent.

**Done when:** a second visit asks the server for the HTML and nothing else that is versioned, and changing one shared module changes its address on every page that uses it.

## 2. Load fewer files

- Add a build step (esbuild is enough) that bundles each page's entry modules, with code splitting so shared code is stored once. Write the results to a build folder with hashed names. Keep the source files as they are.
- Keep Firebase out of the bundle; it comes from the import map.
- Keep the existing lazy `import()` calls lazy. 3D mode, the keypad and MathJax should not join the first load.
- The site is served from the repository root (`outputDirectory: "."`), and `deploy.sh` refuses a dirty tree. Decide whether built files are committed or `outputDirectory` moves before writing any code.
- As a smaller first step, add `<link rel="modulepreload">` for the page's modules. That removes the chain of 7 without a build. The addresses must match the versioned ones from part 1, or files will download twice.

**Done when:** Cartesian Art opens with 15 or fewer files of our own, and every tool on the page still works.

## 3. Shrink the 3D library

`virtual-lab/motorlab/three.core.js` and `three.module.js` are not minified. They load the first time 3D opens.

| Version | Compressed (gzip) |
|---|---|
| Now | 417 KB |
| Minified | 196 KB |
| Only the parts 3D graphs use | 133 KB |

- Minify both files as they are. This is safe for every page that uses them.
- For the smallest version, bundle only the names `js/space/` imports. Other pages may need more of the library, so give them the minified full copy.
- Keep the licence notice at the top of each file.

**Done when:** the cone, tree, both Santas and the motor lab look the same as before.

## 4. Load PrepBot when it is wanted

PrepBot's scripts (`prepbot.js`, `prepbotcss.js`, `prepbot-teacher.js` and the page's own `prepbot.js`) are 228 KB, about 53 KB compressed. That is roughly a sixth of the page.

- Show the PrepBot button straight away from a small file. Fetch the rest when the button is pressed, or when the browser is idle.
- Move the styles in `prepbotcss.js` to an ordinary CSS file loaded with it.
- If PrepBot is pressed before it has loaded, open it as soon as it is ready. Do not lose the press.

**Done when:** the page can be used before PrepBot's code arrives, and lessons that start PrepBot themselves still do.

## 5. Keep 3D smooth on low-end devices

Applies to `prep-math/activity/cartesian-art/js/space/`. The Real Santa is the heaviest model, with about 71,000 hairs and fur strands on High.

- Test Real Santa on an entry-level Android phone and a 4 GB laptop first. Its speed on real hardware is unknown: it has only been run on a machine with no graphics card.
- Load `studio.js` only when a model has `look: "studio"`. At present `webgl.js` always imports it.
- Prepare the shaders with `renderer.compileAsync` before the first frame, and show a short loading note, so opening Santa does not freeze the page.
- In Automatic, the detail level is judged only while the model is being turned. Judge the still frames as well: if they are slow, draw fewer strands and stop after fewer passes.
- Work out each strand's scatter `R(i)` once and store it in a buffer or texture. It is now worked out again for every corner of every strand.
- Skip strands that are too small to see when the camera is far away.

**Done when:** turning Real Santa stays at 24 frames a second or better on both devices in Automatic, and the picture stops drawing once it has settled.

## 6. Stop it creeping back

- Add a check script that opens the main pages and reports file count, compressed size and time to first content.
- Set a limit for each page and fail the check when a page goes over it.

**Done when:** `npm run check:speed` prints these numbers and fails if a page is over its limit.

## Order

Part 1, then 3, then 4. Part 2 brings the biggest change but touches the deploy, so do it once the others are live. Measure again after each part, on the same page and in the same way.
