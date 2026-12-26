# Speed optimisations

**Status: in progress.** Part 5 (3D on low-end devices) is partly built. Part 3 is built except for its smallest version. Parts 1, 2, 4 and 6 have not been started.

Built, for Real Santa in the Realistic picture, measured on an Intel UHD 600 laptop:

- Shaders are prepared in the background, one part at a time, with a loading note that counts up. The first picture took about 13 to 15 seconds instead of 38, and the longest the page stopped answering was about 1.3 seconds instead of the whole time. The biggest single gain was reading noise from a small ready-made block instead of working it out in every part's shader.
- The resting picture is timed too: a slow machine drops to fewer strands and passes, and stops after 6 seconds.
- Without WebGL the strands are left out and the shapes under them stand in.

Still open in part 5: working out `R(i)` once, skipping strands too small to see, and loading the studio code only when it is needed.

Check: `node scripts/check-space-browser.mjs --hardware --real`.

Part 3: `three.core.js` and `three.module.js` went from 425 KB to 198 KB compressed. Every export and all the shader text are the same as before; MotorLab and the 3D graph were checked with them. To redo it after an update: `esbuild FILE --minify --format=esm --legal-comments=inline`.

Real Santa now comes together piece by piece: the first parts show after about 2.5 seconds, all of it is there after about 18, and the page never stops answering for more than 1.3 seconds. It can be turned while the rest arrives.
