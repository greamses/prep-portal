---
name: maker-workshop
description: How the Maker Workshop (engineering/maker) is built, and how to add the next thing to make in it (crane, robot, drone). Use for any work on that page, its cardboard, tools, steps, test track or physics.
---

# Maker Workshop

Build a thing with tools, one step at a time, then test it. First project: the cardboard truck (2026-12-14). Agreed order after it: crane (pulleys, winch, tipping), robot (two motors, sensors, code), drone (lift, four motors), then free building.

- `js/truck.js`: no screen in it. PIECES and their nets, cutting (`cutLine`, `cutTo`, `neatness`), PLACES, glue SPOTS, TERMINALS, `drive(wires)` (runs on the Circuit Bench's own solver), STEPS, the track and `roll()` (motor push against speed, gear ratio, slope, load). Check it in node.
- `js/things.js`: the looks. Cardboard is `cardBox` (its edges show the wavy middle); `net()` folds on hinges; tools stand with their working tip at the origin. One unit is a centimetre.
- `js/main.js`: one entry in `begin` (what a kind of step lays out) and one in `press` (what a press does) for each `kind`. Kinds: cut, punch, place, glue, screw, gears, strip, wire, fold, test. A new project should reuse the kinds and bring its own file like truck.js.
- Mistakes have consequences instead of being blocked: too little glue and the bumps shake a piece off, the motor's wires swapped and it drives backwards, fast gears stall under load. Each has a key that takes you back to mend it (`mend(step)`) and returns you.
- `stage` views take HALF the width and depth to be seen. `T.ringAt`, screws and wires carry an invisible fat pad for fingers.
- Saved like the Circuit Bench: My projects, key "maker-workshop" in NOT_BOOKS.
