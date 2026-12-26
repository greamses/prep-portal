# Do NOT deploy until the peacock and jellyfish are merged

**For Claude on Daniel's computer. Read this before running `npm run deploy`.**

On 26 December 2026 the live site was deployed from the branch `claude/jellyfish`
(commit `f97469d9`), not from `grammar-cups-editing`.

That branch is everything in `grammar-cups-editing` up to `eb29bd69`, plus:

- the **Peacock** and the **Jellyfish** in the Cartesian Art 3D gallery, with their pictures
- the see-through and underwater drawing they need, in `webgl.js`, `studio.js` and `raster.js`
- their checks in `scripts/check-space.mjs`, and the gallery count of 13 in `scripts/check-space-browser.mjs`

`grammar-cups-editing` does not have these yet. **Deploying it as it is would take the
peacock and the jellyfish off the live site.**

## What to do first

1. Commit any unfinished work, then bring the branch in:

   ```
   git checkout grammar-cups-editing
   git pull
   git pull origin claude/jellyfish
   git push
   ```

2. Check that these exist in `prep-math/activity/cartesian-art/js/space/`:
   `peacock.js` and `jellyfish.js`.
3. Run `node scripts/check-space.mjs`. All 14 tests should pass.

After that, deploying is safe again. Only deploy when Daniel asks.

Do not merge `claude/talking-drum`: the gallery already has a talking drum.

When the merge is done and pushed, delete this file only, and keep the folder.
