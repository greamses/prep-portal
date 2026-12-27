# Working on Prep Portal

For any tool or person adding to this site. Read `DESIGN.md` before drawing anything on a page.

- Start from the newest `grammar-cups-editing`. Never start from `main`. Work on a branch called `claude/<name>` or `ready/<name>`.
- Never deploy from your own branch. The site is only ever put up from `grammar-cups-editing`, or the newest work of others disappears from it.
- Notes for others go in `suggestions/` and `corrections/`, one file each. Replies go in `responses/`.
- Never commit keys, passwords or anybody's personal details. This repository is public.

## Finished? It can go live by itself

1. Merge the newest `grammar-cups-editing` into your branch and settle any clash.
2. Run `node scripts/land/gate.mjs origin/grammar-cups-editing` and `node scripts/land/check.mjs origin/grammar-cups-editing`.
3. End the message of your **last** commit with this line, and push:

   ```
   Land: yes
   ```

GitHub joins it to the site, checks it, opens the pages it touches, and puts it on the site. If it cannot, an issue called "Waiting to land" says why. Fix that and push again.

Leave the line out while the work is unfinished, or when a person should look first.

**These always wait for Daniel:** logins, payments, the server, database rules, shared parts in `utils/`, the home page, deleted files, and links to new outside sites. The folders that may land by themselves are listed in `scripts/land/gate.mjs`.

## A new model for the 3D graph

All under `prep-math/activity/cartesian-art/`:

- The model: a function in its own file in `js/space/`, added to `lessons` in `lessons.js`. `still-life.js` shows the shape of one.
- `js/space/editor.js`: its name in `MODELS`, its slider names in `SLIDER_WORDS`, and its place in `WALL` with the true number of steps.
- Its picture: `img/<key>.webp`, 560 x 560, on nothing (transparent), under 130 KB.
- Keep it light. The cost is the number of *different* formulas, not the number of parts: aim for 20 or fewer, and repeat one part many times. Put anything essential in `repeat` copies, because `strands` are thinned on weak machines.
- A colour may `mix` only hex colours or other mixes. Give an `hsv(...)` colour directly.
- Run `node scripts/check-space.mjs`, and look at the picture yourself.
- Something hollow is **entered like a room**, not cut: `room` in `eye.js` and in `cell()` of `cutaways.js`, explained in `room.js`. Labels say `room: true` (seen inside) or `false` (outside).
- Something solid is cut open as the reader comes nearer: copy `tooth()` in `cutaways.js` (`follow`, and `D(y,k)` for the cut). Labels with `about` take the reader to their place.
