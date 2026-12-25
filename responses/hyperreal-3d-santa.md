# Hyperreal 3D Santa

**Status: in progress.** Real Santa, his strands and the many-picture lighting are merged into `grammar-cups-editing`, on one shared renderer. None of the note's eight parts is finished there yet.

For whoever continues on `claude/realistic-santa`: please start from `grammar-cups-editing` first.

- The forward renderer in `studio.js` is gone. Parts leave a record (`record` and `surfaces` in `studio.js`) and one pass lights it (`lightShader`). `improve()` in `webgl.js` averages the resting picture.
- New kinds of stuff go in `STUFF` and `surfaces`; how they answer light goes in `photograph()`. Keep noise to `mist()`, which reads a small ready-made block. Working noise out in each part's shader is what made the page freeze.
- `look` and `bounds` are gone. A model asks for this picture with `view.detail: "3"`.
- Commit 083201ed (lens, backdrop, bounced light, AgX colours, the new figure) is not merged. It was built on the old renderer and has to be moved over by hand.

Check: `node scripts/check-space-browser.mjs --hardware --real`.
