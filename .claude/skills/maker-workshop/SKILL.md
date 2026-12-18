---
name: maker-workshop
description: How the Maker Workshop (engineering/maker) is built, and how to add a tool, a part, a machine it can recognise, or a picture map (robot, drone). Use for any work on that page, its cardboard, tools, parts, picture maps, test track or physics.
---

# Maker Workshop

A FREE bench (rebuilt 2026-12-14 at the user's word: "We can use tools from there to build any project we want whether given a template or not"). All DIY tools are in ONE flyout, all parts in another, and any tool works on anything at any time. A project is only a picture map to follow or ignore. Never bring back a fixed track of steps.

- State (`v: 3`): `items` `{id, kind, p, q, piece?, up?, tyre?}`, `joints` `{a, b, k: glue|screw|bolt|mask|clear, at: [places in a's own terms]}`, one `sheet`. An axle in a straw, a wheel on an axle and meshing gears are READ from where things are each time, never stored. Undo is whole snapshots.
- No screen in these; test in node: `world.js` (KINDS = the parts: shape, hole or rod, terminals, screw holes, mass; putting down, threading, resting, touching), `cuts.js` (drawn lines → what can be cut → what comes free, with its folds), `machine.js` (`study(w)` says truck, crane, plain motor or why not; then `roll` and `work` are the physics), `projects.js` (picture maps: `model()`, `apart`, `map`, `steps` with `done`), `draft.js` (does a drawing match a plan).
- The screen: `main.js` (the maker's hands: tools in `USE`, carrying, wires, keys, flyouts), `drafting.js` (instruments and pencil on the mat), `things.js` + `tools.js` (looks), `look.js` (items → meshes; bench and maps share it), `maps.js` (the card, its pictures taken live from `model()`), `trial.js` + `console.js` (trying out, each machine with its OWN controls: truck pedals, crane sticks, robot keypad, drone twin sticks).
- New tool: TOOLS + TOOL_SAY + `USE` in main.js, its look in tools.js (tip at the origin), LEAN if it is held at a slant.
- New part: KINDS in world.js, PARTS in main.js, `thing()` in things.js. It stands on its -y side, middle at the origin.
- 24 maps, six in each of four bands (`GRADES` in projects.js: 1, 4, 7, 10). Truck, crane, robot and drone are in projects.js; the other twenty are in `shelf.js` (exported as `MORE`), built with the helpers in `kit.js`. `tag` is the machine type, which is not the id. Keep the bands even and the caption outside the tile button.
- Things without a motor are types too: `stand`, `cart`, `lamp` (rules, loads and advice in `plain.js`, no screen; shown by `deeds.js`), and `hoist` is a winch with no slewing bolt, run by the crane's code in trial.js. `bear(s, kg)` is how much flat or folded card holds over its widest gap.
- Build a new map once from an EMPTY bench through the page, with real pointer and key presses (2026-12-17, the gearbox): a model loaded whole hides what goes wrong by hand. That build found a cut-out covering the next sheet, gear steps ticking with the teeth apart, a box sinking through its foot, wires laid under the foot, and turning groups swinging about whichever part was made first. Keep `deep` checking `coreOf` (the middle of thin card), gears side by side are never a bump, any gear step needs `b.meet(n)`, and a turning group turns about its rod.
- Check a new map in node: study gives its `tag`, nothing loose, nothing running through anything else, each plan fits the 21 by 17.4 cm sheet, each step ticks with its own parts, and its own machine can earn the badge.
- New map: an entry in projects.js or shelf.js. `steps[].done` looks only at what is on the bench, however it was made.
- New machine: teach `study` to recognise it, then a branch in trial.js, a list in `COURSE` (course.js) and its advice, and a picture and words for it in badge.js.
- `course.js` (no screen) has the truck's nine hurdles, the free yard's driving, the crane's JOBS, a motor's RUNS, all the advice on failures, and what counts as the same design. `scenery.js` draws the course and yard; `badge.js` the list, the report and the badge.
- `robotics.js` (no screen) has the robot and the drone: how `study` recognises them from a robot board or a flight board, `nets` (which terminals are joined), the maze (MAZE, PADS, `rove`), the flight (SKY, FLIGHT, `fly`) and their advice. `bots.js` runs them on the screen and returns a run with `tick`, `view` and `yard`; trial.js hands over to it. `gadgets.js` draws their parts. A new machine of this sort should follow the same three files.
- Robot: a motor on the other side faces the other way, so its wires must be crossed. A wall bump is a program mistake (back to the last pad), not a fault in the design. Drone: orange propellers on A and C, black on B and D; each lifts 0.48 N, so a 100 g block is too much and 50 g earns gold; two knocks on a hoop are forgiven.
- The badge (`state.badge`) belongs to the DESIGN: `sameDesign` drops it when a part, joint or wire changes; loads and moving the whole thing do not count. Saving is never blocked: unbadged work can be saved. A badge shows in My projects through the saved url (`&badge=truck-gold`).
- A new hurdle must be winnable by the TRUCK map's truck and must fail for one clear reason, with advice in the maker's own measurements.
- Cut-outs: what is cut free stays in its hole as `sheet.loose` `{id, piece, x, z, a, home}` until it is pushed out with the hand (`loose.js`, no screen: levels of a pile, drawing round a piece, flipping, taking to the table). Keys on the mat change with what is chosen. `sheet.off` means the scrap has been thrown away. `maps` count loose pieces as cut.
- Materials: `STUFF` in cut.js (weight per square cm, colours); `piece.stuff` is missing for carton. The card key opens the sheets flyout: a clean sheet, or the same drawing on another material.
- Marks: `state.marks[instrument] = [{e: edge, s: place}]`, made with the marker; the tape lying on the mat is an edge too, with its own passing marks. `points()` in drafting.js is everything the pencil and compass stop at.
- `loupe.js` is the magnifying glass: it redraws the scale cleanly in 2D from `drafting.shown`; it never enlarges the 3D picture.
- Three places, on icons with a tooltip (user, 2026-12-17: "Plan, cut, build should be icons"): Plan, Cut, Build (`where`: "plan" | "mat" | "table"). The cutting mat is drawn ONLY on Cut (user, 2026-12-17); on Build the table itself comes up to its height (`raise`). Picking a tool goes to the right one.
- Plan is the drawing board, a small CAD: `cad.js` (no screen: shapes, snapping points, trim, offset, round, resize, `strokes()` → pencil marks) and `board.js` (SVG, pointer, keys, size boxes). Its shapes are `state.draft` and it has its own undo. "Put on the card" pencils them on a sheet (`toCard`); fold lines carry `fold: true` and are dashed. A map's piece shows faintly and `check` works there too.
- Any tool that could do a job does it, and the message or the map's blue note (`best` in maps.js) names the best one (user, 2026-12-17). Knife, scissors and strippers share `slice`: wires, string, tape, glue, tyres. A map step accepts any fixing that holds; only a bolt must be a bolt.
- Tape: joints `k: "mask" | "clear"` with `strips` (the path of each), rules in `tapes.js`. A strip holds 12 g or 20 g when shaken; all strips between two things add up (`holds`). Use `kept(w, id)`, not `whole`, for what stays on in a test. Tape never holds a crane's motor or pulley. The id "tape" is the tape MEASURE.
- The spring balance is the Lever Lab's model (shared/bits.js); the multimeter asks `flow(w, closed, probe)`.
- Mistakes have consequences and are explained, not blocked. The maker draws every line; only motion is automatic.
- `touch` and `along` are slow if asked of everything about everything (it was 240 ms for a lift): ask the few that were picked up first.
- One unit is a centimetre. Everything runs by the clock, not by the frame. Sounds are made on the spot. The hand's CC BY credit must stay on the page.
- On localhost `window.__maker` gives the state, `study()` and `onScreen()` for browser tests.
- Saved through My projects, key "maker-workshop". Saves from before v3 are refused with a message (the user did not want the old work kept).

## Project cards (picker) and the truck builds by hand
- The picker shows `.pj-card` receipt cards (style in circuit-bench/style.css, shared with the Circuit Bench list) with `engineering/maker/img/projects/<id>.jpg`. These are SAVED pictures of each model's "photo" view (600x414 JPEG on the frame colour #f4ede0). When a model changes, or a project is added, retake its picture from the page's photo view.
- The project card shows no description lines: the card's tooltip carries `does`.
- Built by hand from an empty bench (Dec 2026): the truck (badge) and the hill tractor (badge, and gold with 4 blocks on the bed floor). The lessons from those builds:
  - A wheel or gear on a held axle must slide without pulling the axle along with it: `slidesOn()` in main.js `lift`.
  - A gear the motor turns that touches card on another body is caught by `rubs()` in machine.js.
  - A load bed must leave room beside the big gear. The beds are 5.4 cm wide on the 6.4 cm chassis; at 6 cm, a bed set 0.2 cm off centre sat on the gear.
  - A block stacked above the bed walls is "only lying there" and falls off on the bumps. That is right.

## Programming the robot (the code sheet is shared with the Circuit Bench)
- `engineering/shared/code/`: `program.js` (steps and the runner), `languages.js` (Arduino C++, MicroPython and JavaScript, written and read back), `blocks.js` (Blockly), and `coder.js` (the code pane: blocks or typed, the language, the note). The Circuit Bench and the Maker Workshop both use `createCoder`.
- Kits (`KITS` in languages.js): `uno` (the Circuit Bench's Arduino, pins 2–5); `motors` (the robot board for grades 10–12: pins 2/3 drive the left motor forward/back, 4/5 the right one, 6 reads the front sensor); `moves` (the robot board for grades 7–9: forward(n), back(n), left(), right(), wall_ahead(), with while and if).
- The kit follows the grade of the open picture map, or the shelf's grade. The programmed robot is 7–9 (moves) and the rover is 10–12 (pins). `state.code` keeps a separate program for each kit; the default language is Python.
- In the maze a run always starts from the start. Moves go square by square through `rove`. Pins drive continuously through `drive`: walls are felt by the robot's outline cut to 6 cm round its middle, a pad counts within 3.5 cm of its middle, and each wait splits the moment exactly where it ends (otherwise turns drift). The message gives the speed, and the seconds for a square and for a quarter turn.
- The yard keeps the hold-to-drive keypad.
- Tests: scratchpad lang.mjs (every kit in every language, written and read back, and the errors), robo.mjs (moves and timed pins through all 6 pads in node), rcode.js and rcode2.js (typed Python on the real page, robot and rover).

## The Sensor robot (grades 10–12, id `seeker`, badge kind `seeker`)
- A distance-sensor part (`eye` in world.js and gadgets.js) stands at the front: + to the board's +, − to its −, and signal to the board's new pin 6 post (`s6`). `robot()` in robotics.js gives `t.eye = { ok, why }`. `sees()` reads nothing unless `t.eye.ok`, so the rover's pin 6 now reads nothing.
- Any robot with a sensor gets `SEEK`: three new mazes in a row (`newMaze(seed)`, a perfect 7×5 maze, one pad at the far corner, with no doorstep, door or hump). Every run draws a new maze, and on each new maze the program starts again from the top. The rover keeps `r.maze` and `r.list`, and `rove`/`drive`/`wallAhead`/`sees`/`mazeFloor` use the rover's own maze.
- A left-hand-rule program works: forever, if pin 6 then turn right a quarter, else forward a square then turn left a quarter. Tests: scratchpad seek.mjs (node, 5 seeds, in both kits) and rseek.js (typed Python on the real page).

## Drawing board: merging, the Pen, sizes typed first
- `js/merge.js` holds `WAYS` and `merge(way, shapes)`: union, combine (xor), fragment, intersect, subtract (the first one chosen, less the rest) and fold (the outline of them all, with the overlaps' inner edges as fold lines). It uses `shared/vendor/polygon-clipping.js` (MIT, the UMD build wrapped as an ES module). Results are `poly` rings, plus `line` with `fold: true`.
- With two or more shapes chosen, the six buttons appear in the size box. `lift()` keeps that box above the key row, watched by a ResizeObserver.
- The Pen (P) makes corners from presses and smooth bends from press-and-drag (cubic, with mirrored handles). It gives a `poly` if every point is a corner, otherwise a sampled `free` shape. Free hand is the Pencil (W, id `pencil`).
- `ready(q)`: sizes typed before any press. Rectangle w+d, circle or equal sides r, line l+a. The shape follows the pointer, and one press places it.
- Test: scratchpad ill.mjs (real page) and merge.mjs (node).
- The Pen saves `{ t: "bez", p, hd, ring }`: its points, and each point's out-handle as an absolute point (null for a corner); the in-handle is the mirror. In cad.js, `through` maps `hd` too, so move, turn and flip carry the handles. `grips` gives the points, then both ends of each handle (`handlesOf`); `gripped` moves a point together with its handle, or turns a handle with its other half. Offset turns it into `free`. On the board, a chosen bez shows its handles, and double-pressing a point switches it between corner and bend. Test: scratchpad penedit.mjs and bez.mjs.
- Direct selection (E, id `direct`, hollow arrow): `pointNear` finds the nearest point (the chosen shape's handles first), and the drag uses `gripped(..., loose=true)`, so a rectangle's corner moves alone and equal sides become a poly. `choosing()` covers pick + direct wherever the choice and its sizes matter. Test: scratchpad direct.mjs.
- Duplicate: the copy key, Ctrl+D, or Alt-drag. `echo` remembers the last copies and their step; moving them updates the step, so the next Ctrl+D repeats it (step and repeat).
