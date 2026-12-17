---
name: circuit-bench-parts
description: How to add a part, a board or a supply to the Circuit Bench (engineering/circuit-bench) so it simulates, looks real, sits in the tray and is drawn in the diagram. Use whenever adding or changing a Circuit Bench component, board kind or fixture, and to see which of the requested components are done.
---

# Adding to the Circuit Bench

The bench is `engineering/circuit-bench/`. Every new thing touches the same places.
Do them ALL, in this order, then test. A part that simulates but has no diagram
symbol, no tray key or no words is not done.

## 1. circuit.js (the physics, node-testable, no DOM)
- A part is `{ id, type, a, b, ...settings }`; a and b are hole ids ("e12", "2/a5",
  "bat+", "u5v"). Extra legs come from `legsOf(p)` → `[{ hole, pin }]`.
  Three legs in a row use the pot/npn layout (a, middle = `wiper(p)`, b, span 2).
  Chips straddle rows e/f: `p.a = e{c}`, legs from `CHIPS[p.chip].front/back`.
- Stamp it in `voltages()`: `join(x, y, g)` a conductance, `feed(x, amps)` a current
  into a node, `source(x, gnd, volts, ohms)` a supply with its insides.
  Nonlinear (on/off) parts iterate in `steady()` ONE change per pass.
- Things that change with time (capacitor charge, coil current, a generator's
  wave, a timer's state) live in `dyn` and move in `step(parts, res, dyn, dt)`;
  `settle()` fast-forwards when nothing is running. Use backward-Euler companions
  (capacitor: g = C/dt with feed g·Vprev; coil: g = dt/L with feed −Iprev) so a
  tiny R never goes unstable.
- Report what it does in the result (`loads`, `meters`, a new map) and in
  `explain()` words; add a CHALLENGE when it teaches something.
- Breakable parts go in `BREAKS` + the burn checks in `simulate()`.
- Test it with a node script first (scratchpad `cbt.mjs` / `sbt.mjs` pattern:
  `setSupplies(fixtures)`, `simulate(parts)`, `explain(parts, res)`).

- A part made of several LEDs (or other simple parts): return them from `inner(p)`;
  `steady()` solves the opened-up bench, results come back under "id:key" with `of`.

## 2. models.js (what it looks like)
- Real proportions and real markings (part numbers, polarity stripes, colour
  codes). Study a photo in your head first: body, legs, print, colours.
- Add a function, then a line in `part()`'s dispatch. Legs: `leg()`, `stems()`,
  `tube()`; print: `painted()` + `kept()` so textures are made once.
- Boards/fixtures: `FIXTURES[kind]` with `family` and `posts` (with y);
  board kinds share the breadboard's holes.

## 3. bench.js
- Picture radii table in `pictures()` for tray icons; `layHoles` per family.

## 4. main.js
- `SPAN[type]` (columns between a and b), `RIGID` if its legs are fixed,
  `TOOLS[type]` words (what it is, how to use it), `defaults(type)`,
  tap behaviour in `pointerUp` (switch it, turn it, reset it),
  messages for adding fixtures.

## 5. diagram.js
- `SIZE[type]` and a `case` in the symbol switch with the textbook symbol.

## 6. index.html
- A `.cb-slot` key in the right `.cb-fam`; icon-only button, words in
  `aria-label` + `data-tip`, short `.cb-value` under it. No emojis.

## 6b. Tray icons are saved files
- `img/tray/<tool>[-chip|-colour|-ohms].png`; a key with no file is rendered live
  (slow, ~3 s each). After adding keys, run scratchpad `icons.js` (opens
  `?fresh`, waits for `body[data-tray-painted]`, saves every icon) and commit them.

## 7. Test (silent, light)
- Node test of the physics; then Playwright with `--mute-audio`, launched
  BelowNormal through PowerShell `Start-Process`, `python -m http.server 8877`.
  Seed `localStorage['circuit-bench']` with `{ parts, fixtures, ... }`, screenshot,
  LOOK at it, crop and zoom the new part. Check the tray icon painted.
- Regressions: LED+330 Ω = 21 mA; LED with no resistor on 9 V burns; shorts caught.

## 7b. Things that change every frame (AC)
- Never call `bench.show` every frame: new see-through meshes (labels, glow patches,
  water) are not drawn for a frame or two after they are made, so they blink. Use
  `bench.relight(parts, look, ids)`, which redraws only the parts named (each part has
  its own holder node), and throttle it (~7 a second).

## 8. Ship
- Commit per batch of five, push `grammar-cups-editing`. Deploy with
  `npm run deploy` if allowed (it has been blocked by the permission classifier:
  then say so and leave it to the user).

## Requested list (2026-12-11) and progress
Batch 1 boards ✔ (2026-12-11): strip, perf, PCB (VCC/GND planes), peg board, logic trainer (ls/ll posts), spring board, 4xAA holder (tap: 1–4 cells)
Batch 2 ✔: SPDT, DPDT (straddles e/f like a chip), slide switch, resettable breaker (0.5 A, tap resets), bench PSU (0–12 V knob by tap, 1 A CC limit, LCD drawn in bench.show)
Batch 3 ✔: function generator (fixture "fgen", ±5 V behind 50 Ω, tap cycles FGEN.modes; time = setClock() from main live()), solar panel (emf+ohms by light, tap), NTC/PTC (thermOhms, tap temp), rain plate (RAIN.ohms, tap wet)
Batch 4 ✔: bi-colour LED, RGB LED (rgbcc / rgbca, 4 legs in a row), 7-segment (seg7, CC, straddles 5), 5×7 dot matrix (straddles 7). Many-LED parts open up via `inner(p)` into LEDs "id:key"; main `gather()` folds them back into `look.inner`
Batch 5 ✔: servo (3 legs −,+,S; code block cb_servo → servos map → setServos; angle kept on p.angle), piezo (clicks on change, listen()), solenoid (load, pulls >0.12 A), relay (straddles 3, st.relay pass, click), optocoupler (straddles 2, inner IR LED + st.opto pass)
Batch 6 ✔: ccap/ecap (backward-Euler companions, dyn.caps), coil (dyn.coils), xup/xdown (straddle 3; secondary = n × high-passed primary, dyn.xf), zener (inner: diode + "zen" reverse valve). TIME: anything stateful needs dyn.dt — main.live sets it per frame, settle() uses 0.02; step() must carry every dyn map AND dt on. LEDs follow time via live()'s relight path (`waving` covers TIMED parts). Result keys are one namespace: never reuse a key (relay coil volts are `relayCoils`, coil amps `coils`).
Batch 7 ✔: pnp (BJTS set + pol(p) = −1 flips every feed; same legs C B E), nmos (2N7000 legs S G D, st.mos pass), chips xor/nor (GATES), t555 (latch: st.outs within a solve, dyn.latch across frames; DIS output `null` = floating), amp LM358 (VCCS stamp in voltages + st.amp lin/hi/lo pass; res.ampOut), bcd 74HC4511 (DIGITS table). A new CHIPS entry needs: legs (front = pins 1..n, back = pins 2n..n+1), chipState branch, chipWords, CHIP_TOOLS words, a data-chip tray key.
Batch 8 ✔: scope (legs GND CH1 CH2, inner 1 MΩ inputs, res.scopes; main scopeBuf → bench.trace() redraws a per-id DynamicTexture on meshes with metadata.scope; tap = scope/logic), probe (legs − + TIP, res.probes level high/low/float/off, PULSE lamp from main probesLook + relight), LM741 (chip a741, one amp). ALL items on the user's list are now done.
Update this list as batches land.

## Code languages + projects (2026-12-11)
- `js/languages.js`: LANGS.ino / .py / .js each `write(steps)` and `read(text)` (throws CodeError with .line). Reading covers ONLY what the blocks can say; a new block type must be added to all three writers AND readers, plus `toBlocks()`. Node round-trip test: scratchpad lang.mjs.
- The code sheet (`#codePane.cb-coder`) slides up full width (`--coder` height); `.is-coding` lifts the actions bar, diagram and rails above it. Blocks ⇄ typed code via #viewBlocks/#viewText; `lang` and `typing` are saved.
- PROJECTS (circuit.js): `parts` = a tested reference build, `draw` = hand layout for `drawSchematic` (diagram.js), `works(parts, burnt, pins)` flips the input both ways. Done ids are `pj:<id>` in `done`.

## Soldering iron (perfboard)
- Tool key `data-tool="iron"` (img/iron.svg), drawn only (skipped in SAMPLES/paintTray like the cutter).
- A perfboard fixture carries `joints` (soldered holes) and `bridges` ("a3|a4", neighbours only). setSupplies builds JOINTS + PADS (union-find of bridged pads); nodeOf("perf") maps a hole to its pad group.
- steady() runs `dried(parts)`: every leg resting in an unsoldered perf hole is renamed `<hole>~<partId>` (legsOf/wiper apply `p.dry`), and nodeOf gives it a node of its own. So nothing on a perfboard conducts until it is soldered AND bridged (or wired).
- main.js: tap = solderAt (toggle; removing a joint removes its bridges), drag to a neighbour = bridgeAt. models.solderMark / bridgeMark ride on the board node via cutMarks().

## Irons, power and the socket (2026-12-12)
- Fixture family "tool": `socket` (2 outlets, tap = on/off), `station` + `feeder` (mains: tap = plug in/out), `cordless` (button mesh act "switch" = on/off; tap the dock = plug in/out to charge). Models in models.js `tool(kind, f)`; constants SOCKET, OUTLETS, CABLE_AT, IRONS.
- buildFixture keeps `metadata.lit` (bloom) and `metadata.act` (a sub-control) and tags every descendant mesh; at() returns `act` for tool fixtures; pointerDown stores it on down.fixture.
- Plugged irons fill outlets in table order, two per socket (`socketOf`); bench `drawLeads()` draws plug + lead, redrawn in setFixtures/moveFixture.
- main.js heat model: HEATS (set temp, tau), `heat` map, `tempOf()` exponential approach; `heatStep()` every 250 ms sets f.state off/heating/ready, drains/charges the cordless battery, rebuilds fixtures only when a look changes. `ironNotReady()` gates soldering (>= 250 °C) with the exact reason.
- The iron in the hand = hottest iron (`ironInHand`), hidden from its stand (`f.inHand`), drawn by bench.handIron(kind, hole) on hover; bench.feedWire shows solder wire for 450 ms per joint.
- Drawn (SVG) tray keys: DRAWN_KEYS in main.js (cutter, iron, socket).
- Project pictures: img/projects/<id>.jpg are renders of each project's reference build, switched on and running. Re-make them after changing a project or a model: `node tools/pjshots.mjs [id]` (needs playwright + `python -m http.server 8877` from the repo root). The card toggles circuit / picture (`pview`); `holesOf(pj)` lists the holes; tapping the picture opens it big (`showBig`).
- Build guide: `buildSteps(pj)` (circuit.js) orders a project's build (parts, wires, battery wires last, then iron/solder/bridge on a perfboard, then try); each project has `tryIt` words. main.js `guideHtml` shows step n with img/projects/<id>/<n>.jpg (the new part outlined yellow), `stepWords`, and a tick when `stepDone` sees the bench match; `guideFollow()` in update() redraws only when a tick changes. A project change needs `node tools/pjshots.mjs <id>` again (whole picture + steps).

## Solid things: nothing passes through anything (2026-12-12)
- `js/solids.js` turns a model's triangles into cubes of space (a quarter hole each). bench.js: `shapeOf(part)`, `bump(part, parts)` (what it would pass through: `{part}` / `{fixture}` / null), `fixtureBump(key, parts)`. main `refusal()` calls bump, so a new part is checked by its real model with nothing to add. Meshes named label/patch/drop are not solid.
- Bodies meant to have a plug in the NEXT row must be at most 1.0 deep (switch, SPDT are 0.98). Bigger ones (buzzer, pot, button, rain plate) need a row or two clear: space a project's parts for it.
- Wires: `routeWire` tries arcs (lift, bow) from lowest up until none of its path is in a filled cube; `layWires` does them in order after the solid parts. Several plugs on one battery post stack (1.75 each); a plug with another on top has its lead out of the side.
- Mains leads go round fixtures with `wayRound` (A* on the table).
- Check every project after changing a model or a build: scratch script calling `bench.bump` for each part and reading `bench.wires` hits (want none).

## Weather: shower + hair dryer (2026-12-12)
- Fixtures `shower` (flow 0–3, FLOWS in js/weather.js) and `dryer` (air 0 off / 1 cool / 2 hot, mains: plugged, `live`). Both have `hx, hz`, the head's place from the stand; meshes with act "head" drag it (main pointerMove, `reach()`), a tap works it. `hang(f)` puts a new one over the rain plate (dryer: or a thermistor).
- weather.js follows every drop and lands it in the same filled cubes; `bench.weather(dt, parts)` returns hits per part id. main `weatherStep()` turns hits into `part.wet` (continuous 0–2, `rainOhms`, `rainWord`), dries it, and sets a thermistor's `part.c` (°C, `tempOfPart`, `thermWord`). `follow(ids)` = `update({ only })`: re-solve and relight only what changed.
- The plate's beads are made once and sized by `models.setWet`. `models.water()` is a StandardMaterial whose Fresnel opacity is ADDED to alpha (keep alpha ~0.02).
- Shadows refresh only after `stirred()`, and the glow layer is off when nothing is lit: call `stirred()` from anything new that changes the scene.
- Projects tried with the weather tools carry `tools: ["shower", "dryer"]`: the guide gets a step for them, and tools/pjshots.mjs stands them on the table in the pictures.
- tools/pjshots.mjs: on a slow computer pass a few ids at a time with `--resume=<minutes>`. It waits out bare pictures (under 30 KB) and retries a page that will not load.

## Plugs, leads and the mains (2026-12-12)
- Power starts at the `wall` fixture (always live). The extension (`socket`) has a plug of its own (`plugged`, `at`), a switch (`on`) and is `live` only when both are right: its lamp follows `live`, not `on`. main: `holderOf`, `socketLive`, `noPower`, `freeOutlets` (an extension goes only in the wall), `plugInto`, `power()` (puts an extension and a wall on the table), `settlePlugs()` (old saves).
- A plug is `at: "fixtureId|outlet"`, or lies at `loose` (from its tool; default LOOSE). bench `drawLeads` draws every plug and lead; plugs carry act "plug" and are dragged with `holdPlug`/`dropPlug` (green rings on the free outlets). A new mains tool needs: PLUGS/MAINS, CABLE_AT (a point just inside its skin + the way out), LOOSE, and BODY (its solid foot).
- Every wire and cord uses models `smooth()` (centripetal). Babylon's CreateCatmullRomSpline swings wide where a short piece meets a long one, so wires missed their plugs. Start and end cords INSIDE the boot or grommet.
- `wayRound` keeps doubles and a closed list: with a Float32Array of costs it queued squares for ever and froze the page.

## The clothes line (2026-12-13)
- Fixture `airer` has posts of its own, `mp` and `mn`. circuit `lineMotors(fixtures)` gives a virtual motor between them, and main `wired()` (parts + those) goes to simulate, step, explain, works and the diagram; `parts` alone stays what the learner placed. A new fixture with a load in it can do the same.
- main `linesStep` moves `f.in` (0 out, 1 in) from the motor's spin; bench `moveLine` slides it. Washing is solid to rain only where it is (`clothAt`), and its whole way is closed to other things (`metadata.way`). Hits arrive as `cloth:<n>:<key>` and fill `f.wet`.
- A project with a big thing of its own on the table sets `stand` and `fixtures` (with dx, dz): its guide starts with that step.
- A rain plate counts as wet from 0.2, and at that it must already run a transistor AND a motor (28 kΩ): do not raise that resistance.

## My projects (2026-12-14)
- The folder key (`#mine`) and the save key on a finished project's card (`#psave`) open the ONE saved-files window, utils/components/workbook/myworkbooks.js, with `as` (words, pictures, how to open). Same server shelf as the workbooks (/api/wbfiles) with wb "circuit-bench"; its NOT_BOOKS list keeps the two apart. Another page can keep its own things the same way: add its key there.
- A save is main `snapshot()`; anything new that belongs to the bench must go in there. Opening writes it to localStorage and reloads (`leaving` stops keep() writing over it).

## Leads, wind and the fan (2026-12-14)
- A part may carry `far: { x, y, z, n, on, span }`: it stands away from the board on two leads, still joined to its `a` and `b` (the solver never looks at `far`). `on` is the key of the fixture it stands on and x/z are measured from that fixture, so it moves with it. `LEADABLE` (main.js) lists the two-legged parts that can; `clipOn(p)` puts it on and back. Never use `spot(p.a)` for where a part IS: use `bench.whereIs(p)`.
- `bench.surface(clientX, clientY)` is what the finger is on, with its slope; `bench.topAt(x, z, wide, key)` is how high things stand there (a shower or dryer head is raised over it: `hy`).
- Wind is one function, `windAt(x, y, z)` in main.js, from dryers and fans. It moves the cloth (`bench.blow` then `models.flutter`), dries things and pushes the rain sideways.
- `LINE.k` is how big the clothes line is drawn; its posts stay plug-sized. Everything in LINE is before that scale.
- `joinUp` (bench.js) merges what never moves into one mesh for each material: give moving pieces a node of their own, and names "roof", "cloth" or "patch" to be left alone.
- `shared/pace.js` draws coarser on slow graphics chips while things move. `frame()` fits the corners of everything at its real height.

## Arduino projects (2026-12-17)
- Nine of them in js/arduino.js (`uno: true`), shown under the Arduino tab of the project list. Each has `draw`, `parts`, `code` (program.js steps), `shot` (pins held for its picture) and `works(parts, burnt, pins, program)`, which runs the learner's own program fast-forward (`watch`) and looks only at what the circuit does.
- A build is tested again with a weak pull on every pin that is read: one that only works because a floating pin happened to behave fails, and the card says "Nearly" (`floats`). So every button needs its pull-down.
- Steps come from `unoSteps` in circuit.js (part, wire, pin, supply, code, tools, try). Any hole of a rail counts as the same hole.
- Pictures: `node tools/pjshots.mjs <ids>`.
