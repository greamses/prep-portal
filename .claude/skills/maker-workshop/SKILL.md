---
name: maker-workshop
description: How the Maker Workshop (engineering/maker) is built, and how to add the next thing to make in it (crane, robot, drone). Use for any work on that page, its cardboard, tools, steps, test track or physics.
---

# Maker Workshop

Build a thing with tools, one step at a time, then test it. Made so far: the cardboard truck and the crane (2026-12-14). Agreed order after them: robot (two motors, sensors, code), drone (lift, four motors), then free building.

- `js/main.js` is the bench and runs ANY project: tools, the project shelf, saving, and one entry in `begin` and one in `press` for each kind of step (draw, cut, punch, place, glue, screw, choose, strip, wire, fold, test). PROJECTS lists them.
- A project is two files. `truck.js` / `crane.js`: the rules, no screen in them (PIECES, PLACES, SPOTS, TERMINALS, WIRES, `drive`, `judge`, STEPS, TESTS and the physics: `roll`, `work`); check them in node first. `truck-bench.js` / `crane-bench.js`: `create(k)` gives `make`, `assemble`, `choices`, `floor`, `start`, `tick`, `keys` (its panel is `console`), and any kind of step only it has (the crane's `thread`). `k` is what main lends.
- Every piece is DRAWN before it is cut: a `draw` step, then a `cut` step with the same `piece`. The maker draws the lines; only the stroke itself is automatic. `js/draft.js` (no screen) says whether strokes match a piece wherever it was drawn and however it is turned (`check`), gives the lines to cut (`edgesToCut`) and a perfect drawing for old saves (`perfect`). `js/drafting.js` is the instruments and what pencil, compass, rubber and tape do; `js/plan.js` draws the plan with sizes; `js/solid.js` makes a solid of any outline (cut pieces, offcut, gears, set squares). A piece with `free: true` is a shape of the maker's own (the truck's fin), kept in `state.shapes`.
- Finished things are worked from a control panel of their own: the project's `console(host)` builds it from `js/console.js` (ignition, pedal, stick, dial, screen, button; keyboard included). Truck: key, speedometer, two pedals. Crane: two sticks and a load gauge. The drone should get twin sticks and the robot a keypad; never reuse one project's panel for another.
- `js/sound.js`: all sounds are made on the spot and quiet.
- Steps are saved by INDEX. A step put in later must carry `added: true`, so that `brought()` in main.js can find the place of older saves (they have no `v: 2`). If steps are added AGAIN after this is live, raise `v` and tell the two lots apart.
- `js/cut.js`: shapes to cut (flat, net, tube, two circles) and fold lines. `js/things.js`: the looks. Cardboard is `cardBox`; `net` and `tube4` fold; tools stand with their tip at the origin. One unit is a centimetre. `js/hand.js`: the chemistry lab's hand.glb; its CC BY credit on the page must stay.
- Saved as { now, truck: {…}, crane: {…} }; a save from before the shelf (no `now`) is a truck.
- Everything runs by the clock, not by the frame: slow computers are common.
- Mistakes have consequences instead of being blocked: too little glue and the bumps shake a piece off, the motor's wires swapped and it drives backwards, fast gears stall under load. Each has a key that takes you back to mend it (`mend(step)`) and returns you.
- `stage` views take HALF the width and depth to be seen. `T.ringAt`, screws and wires carry an invisible fat pad for fingers.
- Saved like the Circuit Bench: My projects, key "maker-workshop" in NOT_BOOKS.
