---
name: maker-workshop
description: How the Maker Workshop (engineering/maker) is built, and how to add the next thing to make in it (crane, robot, drone). Use for any work on that page, its cardboard, tools, steps, test track or physics.
---

# Maker Workshop

Build a thing with tools, one step at a time, then test it. Made so far: the cardboard truck and the crane (2026-12-14). Agreed order after them: robot (two motors, sensors, code), drone (lift, four motors), then free building.

- `js/main.js` is the bench and runs ANY project: tools, the project shelf, saving, and one entry in `begin` and one in `press` for each kind of step (cut, punch, place, glue, screw, choose, strip, wire, fold, test). PROJECTS lists them.
- A project is two files. `truck.js` / `crane.js`: the rules, no screen in them (PIECES, PLACES, SPOTS, TERMINALS, WIRES, `drive`, `judge`, STEPS, TESTS and the physics: `roll`, `work`); check them in node first. `truck-bench.js` / `crane-bench.js`: `create(k)` gives `make`, `assemble`, `choices`, `floor`, `start`, `tick`, `keys` (a key may be `hold`), and any kind of step only it has (the crane's `thread`). `k` is what main lends.
- `js/cut.js`: shapes to cut (flat, net, tube, two circles), fold lines, following a line with a blade. `js/things.js`: the looks. Cardboard is `cardBox`; `net` and `tube4` fold; tools stand with their tip at the origin. One unit is a centimetre. `js/hand.js`: the chemistry lab's hand.glb; its CC BY credit on the page must stay.
- Saved as { now, truck: {…}, crane: {…} }; a save from before the shelf (no `now`) is a truck.
- Everything runs by the clock, not by the frame: slow computers are common.
- Mistakes have consequences instead of being blocked: too little glue and the bumps shake a piece off, the motor's wires swapped and it drives backwards, fast gears stall under load. Each has a key that takes you back to mend it (`mend(step)`) and returns you.
- `stage` views take HALF the width and depth to be seen. `T.ringAt`, screws and wires carry an invisible fat pad for fingers.
- Saved like the Circuit Bench: My projects, key "maker-workshop" in NOT_BOOKS.
