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

- The model: a function in its own file in `js/space/`, added to `lessons` in `lessons.js` and put on its shelf in `shelves.js`. `still-life.js` shows the shape of one.
- `js/space/editor.js`: its name in `MODELS`, its slider names in `SLIDER_WORDS`, and its place in `WALL` with the true number of steps.
- Its picture: `img/<key>.webp`, 560 x 560, on nothing (transparent), under 130 KB.
- Keep it light. The cost is the number of *different* formulas, not the number of parts: aim for 20 or fewer, and repeat one part many times. Put anything essential in `repeat` copies, because `strands` are thinned on weak machines.
- A colour may `mix` only hex colours or other mixes. Give an `hsv(...)` colour directly.
- Run `node scripts/check-space.mjs`, and look at the picture yourself.
- PrepBoard teaches with these models: run `node scripts/board-models.mjs` when a model is added or its labels change, and `node scripts/check-whiteboard.mjs`. Words that should lead a lesson to it go in `LEADS` in `server/lib/whiteboard-prompt.js`.
- PrepBoard's laboratory glass is not in this library: each piece is one formula, its radius at each height, in `prepbot-board/js/board/glass3d.js`. What is seen in it comes from the Chemistry Bench (`virtual-lab/chemistry-2d/js/chem.js`), never from the AI: run `node scripts/board-lab.mjs` when the rules there change.
- A model with an inside has a cross section, **off until the reader presses its button**: `cut: "c"` names the slider, and `D(y,k)` in `cutaways.js` does the cutting. Labels of what is inside say `room: true`; they wait for the cut.
- Something hollow is also **entered like a room** when the reader zooms in: `room`, explained in `room.js`. One room: `eye.js`. A room within a room (the nucleus): `cell()` and `plant()` in `cutaways.js`. Several rooms joined by doors: `heart.js`, `kidney.js`, `lungs.js`, `ear.js` and `gut.js`, with `ways` (ends that meet must be equal to the last digit) and `holes` for the openings in a wall; pipes come from `pipes.js`.
- A part of the body has its real proportions: say in the file how many cm one unit is, add its sizes to the test of measured sizes in `scripts/check-space.mjs`, and tell the reader what is drawn larger than life.
- Every label with `about` names its part with `of` (`tie` in `pipes.js`) and lies **on** that part, never in the empty middle of a passage; `side` in `pipes.js` finds a place on the wall of a pipe. `look` is where the eyes go, if not to the point. What fills a space (jelly, liquid) has `leader: false` instead. `shut: true` names something only while the model is closed. The test opens each stop and fails if its point is off its part, behind something, or under the note.
- Labels with `about` take the reader to their place; `stand` says where they stand there. Keep parts from poking through each other: the reader sees it from inside.
- Changing a model that is already on the site: add the old `print` of it to `OLD` in `editor.js` only if it was put up before December 28, 2026. Later copies remember what they were made as, and update by themselves unless their owner changed them.
