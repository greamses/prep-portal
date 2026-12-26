# Hyperreal 3D Santa

**Status: in progress.** Real Santa, his strands and the many-picture lighting are merged into `grammar-cups-editing`, on one shared renderer. None of the note's eight parts is finished there yet.

For whoever continues on `claude/realistic-santa`: please start from `grammar-cups-editing` first.

- The forward renderer in `studio.js` is gone. Parts leave a record (`record` and `surfaces` in `studio.js`) and one pass lights it (`lightShader`). `improve()` in `webgl.js` averages the resting picture.
- New kinds of stuff go in `STUFF` and `surfaces`; how they answer light goes in `photograph()`. Keep noise to `mist()`, which reads a small ready-made block. Working noise out in each part's shader is what made the page freeze.
- `look` and `bounds` are gone. A model asks for this picture with `view.detail: "3"`.
- The new Real Santa and the lifelike Christmas tree (up to f0b43204) are merged. Santa now comes together piece by piece and can be turned while the rest loads.
- Still not in the shared renderer: the lens, backdrop, bounced light, AgX colours and depth of field from commit 083201ed.
- The view's keys are on the menu ring now (`js/ring.js`), and every slider is a dial (`js/range-dial.js`).

Check: `node scripts/check-space-browser.mjs --hardware --real`.
