# Legalé Biz: handover (the street in it is called Tamarind Close)

A walk-in 3D street for the browser, phones and VR glasses, made for Prep Portal. Everything is drawn from maths in JavaScript (three.js r170, no build step, no Blender models). The people are MakeHuman bodies. Money is play money and the checkout is a demo.

- Branch: `claude/boutique`. Folder: `street/`. **Do not merge into `main` until the owner says the whole street is finished.**
- Run it: serve the repository root as static files (`npx serve .`) and open `/street/`. The page has `<base href="/street/">`, so it must be served from that path.
- Choose a person in the address for testing: `?you=woman`, `man`, `girl` or `boy`.

## What is there
| Place | Folder | Notes |
|---|---|---|
| Women's, men's and children's clothes shops | `boutique/` | cloth simulation in `cloth.js`, items in `catalog.js`, dressing in `live.js`, walks in `pose.js` |
| Toy shop | `toys/` | physics by cannon-es |
| Amusement park | `park/` | `rides.js` all rides, `track.js` coaster physics, `cable.js` cable cars, `beyond.js` countryside, `games.js` game room, `chess.js` and `rules.js` chess, `race.js` car race, `climb.js` getting on and off, `fun.js` swimming pool, juice bar and bouncing castle, `world.js` layout, walls and fences |
| The house, number 9 | `home/` | `world.js` walls, furniture and collisions (local metres, lane to -z, garden to +z), `view.js` drawing, fire, curtains, switched light, `main.js` walking, stairs, sitting, sleeping, television, wardrobe |
| Shared | `shared/` | `host.js` moves you between places, `street.js` the lane, `hud.js` menu, money and prices, `power.js` picks light or full graphics, `drone.js` deliveries, `music.js` |

**The shops are in the new town (Ire City), not on the Close.** The Close has only homes; its ground floors are in `shared/street.js` (`front`). `shared/sites.js` says where each shop stands along the avenue. Every shop keeps its own old metres; `HOST.site` (`shared/host.js`) names the one you are in, `HOST.town` hands you in and out at the pavement, and `HOST.layers` draws the town and the shop into one picture, each in its own metres (`Film.paint`). `cars/shops.js` is what you see from outside: walls, upper floor, pavement, sign. Each has its own road (`SHOPR` in `cars/route.js`) and stopping place (`LOTS`). On the Close the boutique's inside is hidden (`HOST.tidy`).

**The lane's baked light:** `node tools/export.mjs OUT close`, `python3 tools/bake.py OUT OUT 420 map 1 street`, `python3 tools/pack.py OUT street assets/street.webp` ('close' leaves the shops out, as they no longer stand there).

Conventions: metres; `AT` in `shared/street.js` says where each place stands; each place uses its own local coordinates; `SOLID` boxes are what you cannot walk through. `LITE` and `PHONE` mean a weaker device.

**Baked light.** Fixed park surfaces take their light from `park/assets/park.webp`. If you change the fixed surfaces in `park/world.js`, bake it again: `node tools/export.mjs OUT`, `python3 tools/bake.py OUT OUT 1500 map 1 park` (needs `mitsuba`), then `python3 tools/pack.py OUT park park/assets/park.webp`. Moving things (`Kit` shapes with `sunny()`) need no baking.

After adding or removing a JavaScript file run `python3 tools/parts.py`. Addresses such as `park.webp?v=...` carry a fingerprint of the file: change the fingerprint whenever the file changes, or browsers show the old one. `tools/to-site.sh` was used to copy a working folder into this one; you can edit here directly instead.

**Tests** (`tests/`, need Playwright with Chromium): `node tests/rides.js PORT woman round` (or `wheel`, `dodge`, `coast`, `stall`, `escape`), `node tests/shops.js PORT woman`, `node tests/chess.js PORT man`, `node tests/ride-film.js PORT woman cable 0 5,20,50`, `node tests/phone-open.js PORT 10.2 16.8 park`.

## What the owner wants, always
- It must feel real: walk up to things and use your hands. Few buttons and few words; icons rather than text.
- Nothing floats, flies, or moves by itself. A hand or a machine moves it. No detached hands, no clothes peeling or clipping through the body.
- Light enough for ordinary phones. Load a place only when someone walks up to it. Do not draw what cannot be seen.
- Women walk elegantly; people move fluidly. Each place has its own music, heard only inside; none on the street.
- Children's and adults' clothes are kept apart. A child cannot enter an adult shop. An adult may enter the children's shop.
- People are never shown undressed. Children's outfits swap directly.
- Unpaid goods set off the alarm. Paid goods are packed and delivered by drone.
- Rides and games cost play money; some games pay prizes.

Short clothes (`trunks`, `bumshort`, `swimsuit`, `bikini` in `cloth.js`) are drawn without the settling step, which would let them sag. The skin pictures have dark shorts painted in, so swimwear has short legs that cover them. Underwear is sold boxed and is never worn; G-strings were left out because children use the site.

## Not built yet
1. Later: a laboratory, a zoo, and a football match on the lounge TV with invented teams and kits.

## The owner's queue (in this order)
1. **Park and pocket: DONE.** A realistic horse race and boat race in the park, with other people in them, not in the game room. Remove the money card at the top of the screen; an ATM where players check their balance. Basic phone chat and dialogs. Always start in third-person view (TPV).
2. **Beauty building, two storeys: DONE.** Manicure, pedicure, barber, hair stylist, wig sales, and different plastic surgeons. Changes to the face and body are made on the model itself (the owner named "Ara 3D gen" as the example, or anything better). Surgery is super expensive, for the very rich. No transition surgeries. Adults only; nobody is shown undressed.
3. **Futuristic hypercar showroom: DONE.** Start with three cars. Driver and automatic mode. Views: in the car, window, mirrors, outdoors. In one the player can watch TV, play games or have a drink; another is a convertible.

## The races, the cash machine, the phone
- `park/course.js` the turf oval, the lake, rails, gantry and jetty (`K` holds every size; `along(s, r)` turns distance round the course into a place). `park/steed.js` the horse (one skin, 22 bones, gallop from curves). `park/races.js` both races: rivals, start, prizes; riders are only made when someone comes near. Changing the fence or bushes in `park/world.js` means baking `park.webp` again.
- Winning: the horse tires if it is pushed all the way (`h.wind`); the rail is the shorter way round. To make rivals easier or harder change `want = 13.75 * h.form` (horses) and `.87 * b.form` (boats).
- `shared/atm.js` the cash machine by the park gate. Hold a finger on its open screen for the maker's code. `shared/hud.js` keeps the money and the last 12 payments; `onMoney` tells whoever listens.
- `shared/phone.js` contacts and answers: `WHO` is a list of [words, answer]. Those answers are only the fallback now: `shared/ask.js` asks an AI first, on the website `POST /api/ai/chat` with the signed-in student (the chat must be open to them in the access settings), on claude.ai the `sample` capability. Only the written messages, where the player is and their play money are sent. The bank is never answered by AI. The home screen and apps are in the same file. `shared/video.js` the YouTube channels, link reader and player; `home/tele.js` the television's remote and the film laid on its screen (not in a headset: a web film cannot be shown there). Netflix, Prime Video, Showmax and Disney+ forbid being shown inside other pages, so they open in their own tab. `shared/talk.js` what people in the park say. Neither the phone nor the talking works inside a headset yet; the cash machine does.
- The street opens in third person (`own.step(true)` in `boutique/main.js`).

## Known faults
- From high on the rides there is a straight line where the park lawn meets the field, and the coaster's shadow stops there (`park/beyond.js`, `park/world.js`).
- A speck of skin by the laces of the children's sneakers; a slightly ragged edge on the camisole at the armpit.
- Never tried on a real phone or headset. iPhone Safari may refuse full screen and its silent switch may mute music. The coaster may cause motion sickness in VR; there is a ride speed setting.

## Underwear and the adult check (important before merging)
Underwear (bras, panties, G-strings, boxers) is only in the grown-ups' shops. `tools/to-site.sh` writes `<html data-grown="no">`
into the website copy, and with that the underwear is not in the shop at all. When the website has verified that a visitor is an adult,
serve the page with `data-grown="yes"` (or without the attribute). Do this on the server: do not trust something a child can change.
Underwear and swimwear are cut from the body itself (`snug` in boutique/body.js): a formula says where the cloth ends.
Grown-ups can try it on indoors; at the door they are back in their own clothes (`covered` in boutique/main.js). G-strings are shown on mannequins only.

## The country round the park
Woods: `park/woods.js`. Near trees are drawn leaf by leaf; far ones are pictures of the same trees taken when the park opens.
Mountains, fields and shade: `park/beyond.js`. Cable cars: `park/cable.js`.

## The house
Tests: `node street/tests/house.js PORT woman use NAME` (or `dress`, `send`).
Daylight is in `home/assets/home.webp`; the lamps, the two bedside lamps and the fire are three grey bands in `home/assets/lamps.webp`, added up in the shader (`switched` in `home/view.js`), so each can be switched. After changing fixed things in `home/world.js`:
`node tools/export.mjs OUT`, `python3 tools/bake.py OUT x 640 map 1 home`, then `python3 tools/pack.py OUT home home/assets/home.webp` and the same for `homeL`, `homeB`, `homeF` with `home/assets/lamps.webp`.
What the drone takes away lands in `HOST.sent`, arrives on the bench in the dressing room, and hangs on the rail once unpacked. `HOST.closet` (boutique/main.js) knows what hangs there and dresses the person.
Lying still in bed for five seconds closes your eyes; a touch opens them. It is always daytime outside; the bedroom curtains make it dark.

## The beauty house
`beauty/world.js` sizes, seats (`SEATS`), walls; `beauty/view.js` what it looks like, wigs and prices; `beauty/main.js` walking, treatments, staff. `shared/look.js` changes a face or body: `sculptor` pulls the skin round a point, softly, `hairOf` styles; `shared/hair.js` grows the strands. No child can go in. Its light: `beauty` in `tools/export.mjs`, `bake.py`, `pack.py`.
Surgery changes size and shape only (nose, lips, chin, bust, hips); there are no transition surgeries, by the owner's wish.

## Horses, water, houses
`races.hacks` are free horses, ridden without a race, mounted from the ground (`plan`, name `hack`, in `park/climb.js`); `graze` in `park/course.js` says where they may go. `races.block` keeps people out of horses. The lake draws what stands round it a second time, upside down (`Water.mirror`; things on layer 9), only when you are near and never in a headset.

## Newest work

- **Talking.** `shared/talk.js`: touch a person, then type or use the microphone. Each place gives its people through `crowd()` (`park/main.js`, `beauty/main.js`). Answers come from `shared/ask.js` (AI) or, without it, from each person's own small list. The mouth is `uMouth` in `boutique/pose.js`. In the beauty house, asking for a style sits you down and begins it (`serve()`).
- **Beauty house.** `beauty/work.js` is the work itself: hair strand by strand, beard, lashes, lids, lips, nails, surgery. The panel and the dials are in `beauty/main.js`, their look in `style.css`.
- **Boats.** `park/boat.js` is the sports boat; foam and wake are in `park/course.js`.
- **Car house: DONE.** `cars/view.js` the building (gates, turning plate, paint balls, card readers), `cars/main.js` everything that happens in it: getting in and out, the four views, self-driving, home and self-parking, the free five-minute test drive, paint, buying, the saleswoman, traffic, mirrors. `cars/car.js` the bodies (`SPEC`), `cockpit.js` the insides, television and cup, `ayo.js` the game, `drive.js` how a car moves and the self-driver, `route.js`/`road.js` the 1:1 road. Light: `node tools/export.mjs`, `tools/bake.py`, `tools/pack.py`, all with `cars`. In the console `carsTest` moves everything by hand.
- **Open world.** You leave the close by the great gate (it swings open) or by the park; never through the back wall. The showroom stands about 10 km away, past the hill tunnel, in a town (`cars/far.js`). Roads are `cars/route.js`; the ground moves under the player inside the tunnel so numbers stay small (`shift` in `cars/main.js`). A cab waits at the gate, the park and the showroom.
- **Inside a car.** `cars/cabin.js`: every surface (leather, stitches, wood, carbon, suede, metal), the door cards, the wheel, and the sunlight through the windows. `cars/cockpit.js`: the three screens (dials with the road ahead, map, clock and music). `cars/remote.js`: the side ring of the car and its key.
- The showroom's baked light stands alone: `node tools/export.mjs OUT cars`, then `bake.py`, then `pack.py`.
- **Bank and airport.** `cars/room.js` is the light for new halls, worked out in the shader (no baked picture): `indoor`, `outdoor`, `glazing`, `quad`, `board`, `sliders`. `cars/bank.js` the bank: cash machines (`HOST.bankATM`), savings (1% a day, `keep('save')`), the strongroom. `cars/air.js` the terminal, apron and runway; `cars/jet.js` the aircraft, its cabin, and its paths (`ROUNDTRIP` for the others, `TOUR` for the flight with you). In `cars/main.js`: `HALLS`, `crew` (everybody who works out there), `serveBank`, `serveAir`, `serveCup`, `book`, `boardJet`, `flying`. In the console `carsTest.book()` buys a ticket and `carsTest.fly.t` moves the flight along.

- **Three interiors.** `cars/inner.js`: `pit` + `yoke` (IJI, race cockpit), `deck` + `helm` (AFEFE, wood, painted metal, round dials), `sky` (AAFIN, stars in the roof). `SCREENS` says where flat screens sit; cars not listed there use the long bent glass. `clocks` in `cars/cockpit.js` draws the needles.
- **In the car.** The bulb button goes through the cabin colours (`MOOD` in `cars/main.js`) and moves you inside; the view button starts with third person; the remote folds the mirrors away. Looking round stays where you leave it.
- **Hands and knees.** `boutique/pose.js` has a wrist: give a reach target `fingers` and `palm` (directions in the body's space) and the hand is laid that way. The target is the middle of the palm. Stair rails, the steering wheel and the beauty staff use it.
- **Phone.** `shared/bank.js` is the Bank app (send, ask, savings goals, bills, freeze, week, payments). Chat in `shared/phone.js`: search, group, photos, money, place, stickers, calls, ticks; an entry is `[me, text, time, kind, data, by, heart]`.

- **Robots.** `shared/robot.js` `makeRobot({accent, legs, tall})` gives the same `{q, P}` as a person, so all staff code works with it. Every service is done by a robot; people stay only where you pay (bank teller and manager, airport desk) and as the three doctors. `beauty/consult.js` is the talking corner in every surgery: sit down there and the doctor talks, then the robot operates in the big chair. `#getup` is the way out of any chair; after an operation you are helped up by yourself.
- **You never drive.** `driver()` in `cars/main.js` puts a robot at the wheel of every car; you sit on the other side. `order()` and `told_()` are the five buttons (`#orders`: go, left, stop, right, back; keys F, Q, Space, E is out, R back); the stick steers the robot freely.
- **Voices.** `shared/voice.js`. Robots, and everybody outside Prep Portal, speak with the best voice the browser has (`grade`). On Prep Portal people speak through `/api/tts/elevenlabs` (key on the server, signed-in and allowed users only), with the browser's voice when that says no.
- **Shadows of people.** `shared/shadow.js`: the body as it stands, seen from the sun or the lamp, laid on the floor. `casts(group, joints)` gives anybody one.
- **No freezing.** `shared/calm.js` has every surface's program built early and never draws one before it is ready. `bites` in `toys/sdf.js` does long sums in small pieces.
- **Hair.** `single()` in `shared/hair.js` draws the separate wavy strands over a dark undercoat; `breeze` moves them, set each frame in `shared/host.js`.

## The map
- `shared/atlas.js` draws the whole country from above (land, water, park, houses, roads, route). The big map and the screen in every car both use it, so they always agree. Colours are in `INK`; shop outlines in `FOOT`.
- `shared/map.js` is the map you touch: drag, pinch, wheel, search, pins. Places are the list `P` (name, what it is, sign, where, which car stop, from which zoom it shows, corner of the paths by its door). Add a place there and it appears on the map, in the search and as somewhere to go. `N` and `LINKS` are the footpaths.
- It opens from the location button in the main menu, the location button beside the car, the screen on the dashboard, or the M key.
- Going somewhere: in a car, `HOST.ride.go(stop)` drives there. On foot a small arrow at the top shows the way; for the other town it leads to the cab, and the cab then knows where you want to go.
- Television channels are the list `CHANNELS` in `shared/video.js`.

## The zoo
- `cars/zoo.js` is the place (positions in metres from the gate, `ZOO`): `LAND` the enclosures, `WATER` the pools (same formula in JS `deep()` and in the ground shader), `ROCKS`, `WHO` the animals and where they start, `Life` what each does all day (graze, walk, lie, swim, come to a visitor with food), `Zo.tick` the gate, the food and the guests. It is only built when you come within about 640 m.
- `cars/beasts.js` makes the animals: `KINDS` holds for each kind its joints, its skin as a distance formula, and its coat as GLSL drawn on the skin at rest. `breed(name, rest)` builds one kind in small bites, `new Beast(...)` is one animal, `pose(dt, look)` moves it (feet are held to the ground by the leg solver). `lioness` and `calf` reuse the skin of `lion` and `elephant`. The shadow is the animal itself flattened along the sun.
- In `cars/main.js`: `zooTicket` (₦3,000, kept for the day under `keep('zoo')`), `hireZoo`, `pick` (food in the hand), `atZoo` (every frame). Voices are `roar`, `trumpet`, `lowing`, `honk`, `bray`, `hissing` in `park/sound.js`.
- Road: `ZOOR` in `cars/route.js`; it is the pattern to copy for the next place (route, `TOWN` and `LOTS` in drive.js, the road list in far.js, `TOWNS` in main.js, `P` and `ROADS` in map.js, the shapes in atlas.js, `TOWN` in phone.js, people in talk.js).

## Airport boarding
Walking up to the gate 2 desk from any side with a ticket boards you (cars/main.js, `gd`). The gate robot is hired first. Four aircraft stand at x -58, -18, 22, 62 (cars/air.js `still`, same numbers in the ground shader and cones).

## Buying a car, and the test drive
Beside a car that is not yours, in the car house or sitting in it, the ring shows a card (`wish` in cars/main.js): the first press tells the price, the second within nine seconds pays. A test drive lasts `TEST` seconds (three minutes); the flag in the ring ends it sooner (`finish`). The car then takes you home, the long way back passes while you doze, and you step out. While `f.over` is set nothing can turn it round. The card reader on each stand still works.

## The football academy (cars/pitch.js)
- `ACAD` places it on the avenue, 200 m past the zoo; gate at local z = 0, +z goes in. Pitch 100 x 64 m round (0, 45). The robot keeper has the goal at x = -50.
- `Ball` is the whole ball: gravity, drag, spin (Magnus), bounce, rolling, posts, net, fence and whatever `bodies` holds. `aimAt` finds the strike by trying it out ahead; `strike` goes over or round the wall.
- `buildPitch().tick(dt, you, velocity, heading, playing)` moves everything and returns events (`kick`, `goal`, `save`, `ran`...); `atPitch` in cars/main.js turns them into sounds and words.
- Dribbling: each touch sends the ball just far enough to be caught up with. Keeper: waits a moment, guesses, dives; `keeper.level` rises when you score.
- Drills start by themselves: cross the yellow line with the ball (cones), stand in the yellow circle (passing). Bests are kept in `keep('ball')`, the day's session in `keep('foot')`.
- Body: `RUN` and `KICK` in boutique/pose.js. Running blends in above 2.55 m/s, so walking is as before.

## Boxing hall (cars/boxing.js)
- `GYM` is where it stands; `buildGym` makes the building, the bags, the ring and Rotimi. The road past it is `GYMR`, the stop is `LOTS.box`.
- Everything that moves (gloves, bags, ropes, pads) uses `indoor(..., { moving: true })`, so it gets the light of the hall, not of the street.
- `flight()` is the way a fist travels (straight, hook, upper); `A.punch` starts one, `land` and `strike` decide what it meets. Your arms come from `A.hold` (before the body is posed) and the gloves from `A.follow` (after it). A curl of 2 folds the hand away inside the glove (boutique/pose.js).
- Bags are pendulums (`swing`), the speed bag bounces off its board (`beat`). `foe` is Rotimi: `foe.start('pads' | 'spar', child)`. Children only do pads. Leaning on the ropes for a moment ends a bout, so nobody is locked in.
- In a headset your own hands throw the punches (`A.mine`); both fists by the face is the guard. Not yet tried on a real one.
- Buttons `#fistl`, `#fistr`: tap, slide sideways (hook), slide up (uppercut), hold (guard). Keys: Q, E, with Shift or C; Space guards.
- Kept: `box` (the day of the pass), `boxing` (best pads, wins, power, speed bag).

## National kits (boutique/kit.js, cars/kitroom.js)
- `NATIONS` holds twelve countries: colours, pattern, flag. The designs are our own; no real crest or maker's mark. Add a line there and a place in `BAYS` for another country.
- `kitMat(part, i)` paints the cloth: one picture round the body (front in the middle, back at both ends), sleeves below it. `KIT.no` is the number on the back. `kitCuts` are the patterns: shirt, shorts, socks (`snug` on the leg) and boots with studs.
- Catalogue items `kitshirt`, `kitshorts`, `kitsocks`, `kitboots` (children: `kkitshirt`, `kkitshorts`) carry `kit: 1`, so the boutique does not hang them. A new slot `socks`. A kit shirt always hangs over the shorts; socks are not drawn under long trousers.
- `buildKits` is the room left of the academy gate. Touch a kit: it is paid once (`keep('kits')`) and hangs in the cubicle; step in and the curtain closes; `HOST.closet.suit(list)` changes everything at once behind it, `plainly()` gives back what you came in. The kit then also hangs in the wardrobe at home, and stays on in every place and sport.
- Tobe (`kitman`, `serveKit`) fetches a country's kit when asked and prints a number from 1 to 99.

## Sitting in the back, the cab app, tracks and smoke, the rotate key
- You never sit in front. `s.rear` in `SPEC` (cars/car.js) is your place; IJI and AFEFE were lengthened by `LONG` for it, and a low footrest (`stool` in cars/inner.js) stands where the front passenger's seat was. The `#pov` button switches between your own eyes and the view from outside; `nextView` goes through inside, window and mirror.
- `shared/cab.js` is the Cab app. It talks to `HOST.cab` in cars/main.js: `trip(lot)` gives road, time and fare, `book`, `cancel`, `state`. Nobody boards the cab without a booking, except in a headset, where the cab takes the card itself.
- `cars/trail.js`: `under(spec)` is a car's shadow (its outline at eight heights laid out away from the sun, only the dark underneath when indoors or in the tunnel); `leave` makes exhaust, tyre smoke and rubber marks from gas, brake and slip; `puff` is one puff of smoke for anybody; `touch` is the smoke when an aircraft lands. AAFIN and the cab are electric, so they have no exhaust. Marks are a ring of `WAYS` pieces, the oldest go first; `wipe` empties everything when the world is moved.
- `shared/turn.js` is the rotate key. It asks the browser to turn the screen; if that is refused the page itself lies down (style sheet, sizes and touches are swapped, see `lie` and `patch`).

## The keyboard in the page
`shared/keys.js`: on touch devices every text field gets `inputmode="none"` and the page shows its own letters, because a phone's keyboard does not turn when only the page is turned (`shared/turn.js`). In the phone it sits inside the phone, elsewhere at the foot of the screen (`--kb` is its height). It types through `setRangeText` and an `input` event; its last key sends an Enter `keydown` and then submits the form. New text fields need nothing. The band of the round menu follows the icons through `--r`, set in `shared/hud.js`.

## Walking onto the plane, two classes, and your own driver
- **cars/jetway.js**: the covered way from gate 2 to the plane door (floor heights, walls, room for the camera). Its walls are a little thicker for the walker than they look, so the eye never goes through the glass.
- **cars/flight.js**: `Cabin` holds the other passengers (they wait at the gate, board, sit and walk off); `Flight` is you on board: walking, sitting, getting up, the bed, eating and drinking. What is held (glass, fork) is placed at the hand every frame.
- **cars/classes.js** and **cars/service.js**: the shapes of a suite, a meal, a snack and the trolley, and the two robots who serve. First class: welcome drink, lunch on a laid table, a bed. Economy: called second, a trolley with a snack, a curtain between the two. Asking for the bed while the table is laid makes the robot clear it first.
- **cars/jet.js** `PUSH` and `TOUR` are the course: pushback, taxi through the near crossing at x -400, take-off, round the valley, landing, back to gate 2. `node --input-type=module --check` and a timing page are the quickest way to test a change there.
- The plane does not leave until the first-class robot is back in the galley, so any new job must bring it home.
- **Your driver**: buying a car calls `HOST.phone.meet('driver')`. Every message to Zuri goes to `HOST.driver(text)` in cars/main.js, which answers in plain words and really sends the car (`LOTS` nearest to you, 9.5 m short of the cab's place). `HOST.phone.tell(id, text)` lets the game write a message first.


## Six airports, and Ife in person

- `cars/towns.js` holds the five other cities (Lagos, Abuja, Kano, Nairobi, London): name, fare, ground, scenery, walls, strollers, map plan and words. All are drawn by code, in the airport's own metres (hall front at z = 17, you walk out towards +z). They are my own versions, not surveys. `CITIES` is the list to extend: add an entry there, one in `LAYS`, `LASTS`, `MAKE`, `PEOPLE`, `PLAN`, and `LOCALS` in `cars/main.js`.
- Only one city exists at a time. `voyage(to)` in `cars/main.js` builds it while the aircraft taxies, `cloud()` closes round the windows half way, `settleIn(T)` swaps everything that is not the airport, and the cloud opens again. Going home drops the city and shows Ire City again. If a city cannot be built the flight turns back and the fare returns.
- The ticket machine has two pages: where to, then economy or first class (`air.screen`, `air.at_`). Amina (home), Nneka (away) and Chidi sell the same tickets by speech.
- `HOST.away` is the key of the city you are in, or ''. The cab app, the driver, the map, the shops and the phone all look at it. A reload starts at home.
- `shared/ife.js`: Ife is a person. Ask in the chat ("Come and meet me") and they walk up from a spot you are not looking at, along the path you took yourself, so they never go through walls. "Walk with me", "Wait here for me" and "Go home" work face to face. They sit across the aisle on a flight, and step back out of sight while you ride or drive.
- Ife leaves when you say goodbye (`BYE` in `shared/talk.js`, in the chat and face to face): back along the path they came by, or to their own car, and they vanish only out of your sight. "This car is for you" (`gift`), or "Give a car" behind the plus in their chat, hands over one of your cars: `HOST.garage` and `HOST.ifeCar` in `cars/main.js`, kept as `hers` in `keep('cars')`. After that they come to you by car wherever cars can stop.

## Day and night
- `shared/night.js` keeps the hour (`sky.h`, one game minute is two seconds, kept as `keep('sky')`) and the table `K` of what each hour looks like. The places stay lit for the day; `Dusk` is one pass over the finished picture, run by `shared/film.js` only when it is not full day: depth gives the place of every dot, and that gets moonlight, the nearest lamps (`lampAt`, `postAt`), headlights (`BEAMS`) or stays as it is inside a lit room (`roomAt_`). Lamps and rooms are in metres from the middle of the park; `HOST.by()` takes the place you are in there.
- A dot with alpha under .9 gives its own light: screens (`tame` in film.js) and windows (`gGlow`, `gLamp` in the shaders of `cars/room.js`, `cars/far.js`, `cars/towns.js`). `park/lights.js` has the posts, strings and ride bulbs.
- Weak machines without the film get a dark veil instead (`plain`); a headset stays in daylight.
- "Night outside" in the shade of the phone jumps between 9 in the evening and 9 in the morning; sleeping in the bed wakes you at 7. The phone shows the hour of the game (`sky.when`).
- Tests: `carsTest.visit('kano')` puts you in a city at once.

## Football boots
`boutique/boots.js` sews a boot round the real foot of whoever wears it: `lastOf` measures the foot, `shape` and `upperAt` make the upper, `bootArt` draws its colours and relief, `sewBoots` adds lining, tongue, crossing laces, pull loop, plate and studs. `collarOf` tells the socks where to end. Our own design, no maker's marks.

## Golf club (cars/golf.js, cars/links.js)

- `links.js` is only numbers: the height of the land (`golfAt`), what grows where, three holes, the clubs, and how a ball flies, spins, bounces, rolls and drops. `golf.js` draws it and holds the game (`A`). `main.js` has the player's side: `golfFeet`, `golfStand`, `golfEye`, `carting`, `atGolf`.
- One button (`#golf`). By your ball: hold to swing back, let go at the white mark, slide sideways to bend it, a quick tap changes the club, turning aims. Away from your ball the same button is the buggy: under 30 m you walk, further you ride on the back bench and Tayo, the robot caddie, drives. Space does the same on a keyboard. In a headset you swing the club yourself.
- The fee is 5,000 for the day, paid to Bukola at the desk or on the card reader. Ten strokes or fewer for the round pay 8,000. Nine strokes on a hole and the ball is picked up. Water and the fence cost one stroke.
- The grip follows the length of the arms (`pose.H`, `pose.len` in `A.hold`), so a child and a grown-up both keep two hands on the club. The caddie finds the line of short putts (`A.line`) and most of it on longer ones.
- Kept: `links` (the day of the fee), `golfbest` (fewest strokes for a round).

## Your garage (cars/garage.js)
- Beside number 9, outside the iron gate, in metres measured from the middle of the park: `GAR`, four bays `DENS`, walls `DENWALLS`, the paved court `onCourt`. Drawn into the country behind the park, so it is also seen from the gate and the garden.
- Every car you own lives there (`place: 'den'`), nose to the road. `front: 1` means it waits outside its door. `leaveDen`, `toFront`, `goHome`, `enterDen` in cars/main.js are the four moves; a move is a list of legs, and the leg `way` follows a line (`placeAt`) forwards or backwards. `tidy` brings a newly bought car home once you are away from the showroom.
- One robot and one number in the phone for each car: `CHAUF` (Zuri, Bayo, Simi, Dayo). Who drives what is kept in `cars.crew`. A fifth car needs a fifth bay and a fifth name.
- The doors roll up for a car, and for you when you walk up to one.
- Robots go round a car that stands on a one-way road, and back off first if they are too close (`think` in cars/drive.js). In the car park by the park the cab stands on the left (`CABLOT`) and your own cars on the right (`MINE`).
- There is no door from inside the house into the garage: you walk out of the iron gate.

## Phone: browser, app store, bookings (shared/web.js)
- `CO` lists the companies (id, address, cab stop, colour, words people search). `PAGE[id]` draws the booking page; the browser and the company's own app show the same page. Photos: assets/web/<id>.webp, 560 x 315, taken in the game.
- Paying and gates go through `HOST.desk` (cars/main.js): flights (`trip`, `fly`, `cancel`), day passes (`fee`, `pass`, `enter`), cars (`cars`, `buy`). Park rides bought ahead are in `rides`, a kept chair at the Beauty House in `chair`, fetched apps in `apps` (localStorage, all `tamarind-`).
- A ticket survives closing the street; one bought in another city is paid back, because you wake up at home.
- `notify(id, title, text)` shows the notice from above; `beat()` says when a flight boards or a chair is ready.

## Tennis club (cars/tennis.js, cars/rally.js, cars/racket.js)

- "Ire City Tennis Club", Court Lane, off the avenue at x 230 (`TENNIS` in `rally.js`). Grass court, clay court (two robots rally there), clubhouse with four rackets to choose from, stand, scoreboard, an umpire robot who calls the score, and a rover that picks up balls. Ireti (a person, at the hatch) sells the day pass; Wale (robot) is your partner.
- `rally.js` is only numbers: the court, the net, how a ball flies, spins, bounces and hits the net (`TBall`), which stroke lands a ball at a chosen spot (`stroke`), in or out, and the score. `racket.js` is the racket and the strokes of the arm. `tennis.js` draws the place and holds the game (`A`). `main.js` has the player's side: `tenFeet`, `tenStand`, `tenEye`, `tenPress`, `tenLet`, `atTennis`.
- One button (`#ten`, Space on a keyboard). First press starts a friendly rally; ask Wale for a match (first to three games, children two). Hold as the ball comes, let go at the white mark; slide sideways to aim, up for a lob, down for a drop shot. Serving: hold throws the ball up, let go at the mark; a badly timed serve often goes long. The feet go to the ball by themselves unless the stick is pushed. In a headset the racket is in the right hand and the left hand throws the ball.
- `tenFeet` runs before the body moves and `tenStand` after it: the second sets the speed again, because the ordinary walk is too slow to start for tennis.
- Kept: `court` (the day of the pass), `tennis` (best rally, matches won). Pass 3,000, win 6,000 play money.
- Not there yet: spectators, doubles, playing from the far side. Headset play has not been tried on a real one.

## The Cage, basketball (cars/hoops.js, cars/basket.js)

- Place `HOOP` (x 112, z -20), road `HOOPR` ("Hoop Lane"), stop `hoop`. Pass 3,000 from Simi at the container; kept as `cage` (day) and `hoops` (best shoot-out, games won).
- `hoops.js` is only numbers: ball, ring (a circle with thickness), glass, post, fence; `shotAt` finds the throw that drops in, `stray` is how far a badly timed or contested one misses. Within 2.3 m the throw leaves steeply, or it would hit the ring from below.
- `basket.js` draws the court and runs three modes: `free` (Dayo brings the ball back), `shoot` (60 s, five spots, 25 balls, every fifth counts two, 15 points pay 4,000, children 10), `duel` (first to 7, children 5, pays 6,000). `mind` is what Dayo does: `serveMe`, `attack`, `guard`, `fetch`. Each ball carries its own shot in `q.air`.
- `WAYS` holds the jumps: when the feet leave, how fast, and `n`, the best moment to let go. `pose()` gives ball and palms for you and for Dayo. The player's height is `hoop.up`, added in `place()` and `you.deep` (cars/main.js).
- `hoopFeet` runs before the body moves, `hoopStand` after. A wish of `feet()` with `hard` wins over the stick (last steps of a lay-up, spots of the shoot-out).
- Headset: `mine()` holds the ball in the right hand and lets go when the throw slows down. Never tried on a real headset.

## Music hall (cars/music.js, cars/notes.js)

- Place `MUS` (x 665, z -12), road `MUSR` ("Melody Way"), stop `mus`. Pass 2,000 from Amara at the desk; first finished lesson on each instrument pays 3,000. Kept as `tunes` (day) and `music` (lessons done).
- `notes.js` makes every sound by calculation (no recordings): struck strings for the piano, plucked strings for the guitar with real chord shapes, drums, cymbals, talking drum. `Band` plays them through a limiter and follows the effects volume.
- `music.js` holds the room, the four instruments and the lessons. `LESSONS` are public-domain or own tunes, cut in phrases: Seun plays one (`tell`), you answer (`you`), a wrong note repeats the phrase. `arms()` gives the hands, `view()` the camera for each seat, `vrTip()` playing with real hands or controllers in a headset.
- cars/main.js: `sitTo`, `getUp`, `playing`, `pressNote`/`slideNote`/`liftNote` for fingers (several at once), `PK`/`DK`/`TK` for the computer keyboard.
- Not done: the foot does not move the kick pedal; three lessons for each instrument; never tried on a real headset; sounds were measured, not listened to.

## How the body moves (boutique/pose.js)

- Elbows (`elbow`, `pole` in boutique/pose.js): an arm that reaches bends its elbow back when it hangs, down when it points ahead, forward when it is up, never inward.
- Handles: give a reach `grip` (the handle's radius in metres) and its point is the middle of the handle. The hand rolls round it until the wrist is in line with the forearm (`wristed`), the fingers close to that thickness, and the elbow lifts when the forearm would have to turn too far (`S.lift`). Used by golf and tennis.
- `uFist.z` is how much further out the fingers lie than the knuckles with the thumb (`fingersAt`).
- `walk()` bends every person. Curves: GAIT (walk, by man/woman/child), ARMS (shoulder and elbow while walking), RUN (from about 2.1 m/s; elbows near a right angle, both feet off the ground between steps).
- Sideways is its own step (`beside`): the leading leg reaches, the other closes up. It fades in as the movement turns sideways (`SN.lat`).
- `STANCE = { k, wide, step, turn }` is how the player stands: sink into the knees, feet apart, left (1) or right (-1) foot ahead, turning on the spot. Tennis and boxing set it each frame (cars/tennis.js `footing`, cars/main.js) and it must go back to 0 afterwards. `STANCE.drop` is how far the hips sank: hands that hold something in the world add it back.
- `uSplit`: how wide the cloth between the legs is shared. .03 for skirts and long coats, .005 for trousers and bare legs (`HOST.person.legged()`).
- `another()` gives somebody else joints of their own. ANY memory added to `S`, `SN`, `STANCE` or `KICK` must be swapped there too: when it was not, people standing near slowed the player's run to a walk.
- In cars/pitch.js the kick clock (`A.kick.t`) must be set after `...s`: the shot carries a flight time with the same name.


## Speed on phones, and the outside view (latest)
- Passengers of the aircraft (`air.cabin.G`) are drawn only within 72 m of the airport; seated ones only from the covered way or on board.
- `shared/hair.js`: a phone gets the light hair; every hair geometry carries `userData.thin`, a thinned index for the shadow pass (`shared/shadow.js`).
- `shared/film.js`: phones get the plain finish (no second scene pass, MSAA 2). `shared/host.js`: sharpness 1.5 down to .8, reacts at 27 ms; shop interiors only within 70 m on a phone (150 m elsewhere).
- `toys/you/you.js` `camera()`: when there is no room behind you the view swings round or rises (`SWING`) and turns to keep you in the picture; with no room at all it uses your own eyes. It never enters the head.

## Cities are copies of Ire City (latest)
- `shared/city.js`: `CITY`, `local(text)` (writes "Ire City" as the city you are in; use `Ire\u00a0City` where home is really meant), `onCity`, `arrive`, `LOOKS` (colours per city), `paintWorld`. Every canvas sign that carries the name is painted again on arrival (`board()` in cars/room.js).
- `cars/main.js settleIn(T)`: the whole avenue, cabs, shops and clubs stay; towers (`east.skyline(key)`), trees (`east.woods.dress`), ground colour and names change. Your own cars, the close and the park stay at home.
- Landmarks (`cars/towns.js`) stand in their own district at `SIGHT` (cars/route.js), cab stop and map pin `sight`, only when away.
- `STADIUM` and its lay-by `STADR`: see the stadium below; `ARENA_` is the bowl's middle and half sizes.

## Stadium (cars/stadium.js, cars/match.js, cars/squad.js)
- `match.js` is the football as plain numbers (11 v 11, referee, two linesmen; two halves of `HALFTIME` seconds). `step(dt)` gives back what happened: kick, shot, save, goal, post, net, out, corner, foul, whistle, half, full. Nothing in it draws, so it can be tried in node and used again for the console game.
- `squad.js` draws many people at once: one dressed figure is boiled down (`boil`), every copy bends by a row of numbers in a small picture (`Table`, `troupe`). The far crowd are pictures of real figures taken once at load (`snapshots`, `audience`), sitting or cheering.
- `stadium.js` is the bowl (one cross-section drawn round a rectangle), roof, pitch, nets, boards, gate, and `aim` (a finger on a seat). People are only made when you come near. `GAMES` says who plays in which city; `play(key)` changes sides, colours and signs.
- main.js: `atArena` (gate, sounds, the voice calling goals), `sitDown`/`perching` (sitting, the glasses that follow the ball), `bowled` (nothing outside the bowl is drawn while you are in it). Ticket: `TICKET`, kept for the day as `match`.
- Shirts are invented designs, no badges or real players' names.

## The school (Ire City Schools)
- A compound of its own beside University Way (`SCH` in `campus/plan.js`): six blocks of classes (`k: 'cls'`, i 0-5) round a yard and the principal's block (i 6). Downstairs Primary 1-6, upstairs JSS 1-3 and SS 1-3 (Grade 1-12 in Kenya, Year 1-12 in the UK: `className`). It is built by the campus engine, so it is the same in every country.
- Lessons: `uni/schools.js` (12 classes, Maths, English and Science each, written like `courses.js`); `course('P1' ... 'S3')` reads them. Primary has no homework, secondary has.
- Robots teach (Ada downstairs, Musa upstairs). Principal, nurse, counsellor and so on are the `campoffice` robots (`SOFFICE`, `POFFICE` in `campus/inside.js`, words in `campus/life.js`). Pupils in uniform: `buildPeople(HOST, rest, true)`.
- Only children go in (`A.kid`, `A.keep`, event `grown`); children are stopped at the university's gate. The phone's Campus app shows children their classes instead of the portal.

## The university's floors, portal and doors
- `campus/plan.js`: `b.fl` the height of each floor, `b.walls` downstairs, `b.up` upstairs, `floorAt(x, z, y)`, `hallAt`. `campus/inside.js`: kinds `fac`, `facup`, `cls`. `makeInside` is a generator; `campus.js` runs it in slices of 5 ms so that nothing freezes.
- Applying, paying, photo and units are on the phone (`portal` in `campus/life.js`, page in `uni/app.js`). Every building is open to every grown-up. The doors of the classrooms are `CLASSDOORS` (campus/plan.js) and `swing`, `shutAt` (campus/campus.js): one set of three leaves hung on the floor you are on. A class opens when `registered(id, unit)`; otherwise it stays shut and `notYours` (campus/life.js) is the notice. Rooms without a unit stand open. Somebody inside is always let out. The houses are solid boxes for cars only: `bump(x, z, r, walking)` leaves them out on foot.

## What is drawn
- People of the campus and school have two copies, a fine one near you and a light one further off; whoever is behind you is not drawn (`campus/people.js`).
- `A.peep`: houses wholly behind others are not drawn. `screen_` in `cars/main.js`: districts you cannot see from inside the campus or school are not drawn. Only the floor you are on is drawn.
- `shared/wait.js`: the ring with the percentage. Wrap any slow work in `HOST.job(pieces, () => needed here)` and call `step()`.

## Ife
- `shared/ife.js` `wander`: beside or ahead of you while you walk, off on small strolls while you stand. On stairs, round corners and when far behind they take your path (`trail`).

## The university's courses and its lecturer (uni/)
- 21 courses, 7 in each country (`LANDS` in `uni/courses.js`), 8 units each, two a year. The words are in `uni/nigeria.js`, `kenya.js`, `britain.js`, fetched only when needed. How a unit is written is explained at the top of `courses.js`. Every unit needs 3 outcomes, 3 parts, an example, 3 terms, a check question, an assignment and 4 points with words that show them.
- `uni/lecture.js`: the board (courses, units, lecture) and the pace of the lecture. It knows nothing of the building; `school.js` gives it the board, `main.js` (`lectures`, `lecturerOf`, `handOut`) the voice, the talking, the notes and the assignment.
- `uni/tutor.js`: the student's record (`keep('campus')`), answers and marks. Each has two ways: the AI (`ask(sys, L, {max, temp})`) with the unit's notes as its guide, and, where it cannot be reached, a search through the notes and marking by the points' words. What a student writes is marked, never obeyed.
- `uni/notes.js`, `uni/pdf.js`: notes, handbook, all notes, a marked assignment as real PDF files, written here without any library. On claude.ai saving needs the `downloads` capability.
- `uni/app.js`: the Campus app on the phone: read, listen, ask, hand in, keep as PDF.
- In a game, not an accredited degree. Law, tax and medicine change: check those units against current sources now and then.
- A phone held upright: a seated student sees the board from the back of the room (`tall` in `perching`), because it is six metres wide.

## What every city must have
A new city is a copy of Ire City, so it gets these by itself. Anything new that belongs in a city goes on this list and in the shared avenue, never in one city only:
airport; bank with counter and cash machines; university with primary and secondary school; stadium; car house; cabs; beauty house; zoo; football training; boxing hall; golf; lawn tennis; basketball; music hall; shops; its own money (`CASH` in shared/city.js) and its own colours and landmarks.

## Money abroad (shared/city.js, hud.js, bank.js)
`card` pays from the foreign wallet when `H.city` uses other money; `home` is always the naira account; `swap` changes (1% fee). Pounds or shillings can be bought anywhere in the Bank app; changing back needs a bank counter (`H.atBank`) or the teller. Nobody is stranded: the flight home is free when neither wallet nor account can pay. Never tell the player that the money is play money.

## The phone (shared/os.js and the apps)
os.js: settings (`prefs`), notifications (`push`, `drop`), the shade, panels (`sheet`), Settings app, and `reg`, the list of apps. An app is one entry in `reg` ({name, tile, run, core, cat, mb, tells}); the store, the home screen, the app menu and Settings all read it. gallery.js: photos and own songs (IndexedDB). phone.js: chats, groups (`S.G`), calls, camera, photos. yarn.js: the social app. tunes.js: music. store.js: the store. web.js: the browser and the companies' apps. trade.js: markets; prices are made by this world from the clock, not real ones.

## Voices
- `voice.say` (shared/voice.js) tries a recorded line first (free), then ElevenLabs through Prep Portal (people only, `from: 'street'`), then the browser's own voice. Robots never use ElevenLabs.
- Recorded lines: `tools/voices/lines.cjs` collects every fixed sentence, `tools/voices/record.py` records them with Kokoro and writes `assets/voices/` and `shared/spoken.js`. Run both again after changing what people say; a line that was not recorded is simply spoken the other way.
- ElevenLabs' default voices ended on 2026-12-31. The game uses the Infinity voices that replaced them. A new voice goes in `V` and `CAST` in shared/voice.js and in `INFINITY` in Prep Portal's server/routes/tts.js.

## Who may enter on Prep Portal
- `tools/site/door.js` is the only thing that starts the game there. Feature `street` (the whole game) and `street-grown` (the underwear) are both "off": the admin comes in, and whoever the admin grants them to in the Users panel. Any doubt keeps the door shut.
- Speaking to people (talk.js and calls in phone.js) goes through shared/listen.js. Phones end speech recognition after the first short pause, so it is restarted and the pieces joined until 1.7 s of quiet.
- Live voices: a long answer is asked for in two pieces so the first sentence starts early, and `voice.meet` wakes the server route. On Prep Portal the admin starts with unlimited money (tools/site/door.js).

## The look of the phone (phone.css)
- `style.css` holds the bones of the phone (grids, sizes, landscape); `phone.css` comes after it and holds the look: tokens on `#cell`, touch feedback, notices, and a face for every app.
- Every company in the browser has a `data-look` (`LOOK` in `shared/web.js`): sky, noir, mode, fair, field, poster, club, crest, stage. A new company needs one line there. `facts()` shows its day pass, cab time and fare.
- A new surface with its own colour or photo must be added to the dark-mode list (light apps are inverted, pictures turned back).
- Notices (`shared/os.js`): `push()`; chats (`go: ['chat', id]`) can be answered in the banner (`answers()`); the shade groups by app, swipes away, and shows `live()` cards (cab, flight, chair).
- Faces: `mug(id)` -> `assets/face/*.webp`, rendered from the people in the game. City pictures: `assets/web/to-*.webp`.
- Booking times show minutes left, not the town's clock: a day there lasts 48 minutes.
- Fonts in `assets/type/` are under the SIL Open Font License 1.1: Plus Jakarta Sans (Project Authors, 2020), Bricolage Grotesque (Project Authors, 2022), Bodoni Moda (Project Authors, 2020), Anton (Project Authors, 2020); cut down to the letters used here. Bodoni has no naira sign: keep it to names.

## Cars on the campus and in other places
- The university has a one-way road inside (`RINGR` in cars/route.js: gate, drive, ring, out) with six lay-bys (`RSTOPS`, `BAY` in cars/drive.js); campus/plan.js draws them (`BAYS`) and `onRoad(x, z)` says where the tarmac is. Cabs use the lay-by nearest to you; your own driver comes along the inner roads. A new stop is one line in `RSTOPS`, a name in `TOWNS` (cars/main.js) and room for the bay in the plan. Walkers wait at the kerb, robots brake for walkers (`careful`), the shuttle waits for cars.
- `INN` in cars/main.js lists the places with a gate a car may pass once there is a ticket for the day: zoo, football academy, golf club. The gate stops the car (`gated`) and the dial shows the card. Tennis, basketball, the park and the halls are for people on foot.

## The map shows what is inside (shared/rooms.js)
Zoomed in, a place shows its walls, furniture and room names, one floor at a time (`storeys` in shared/map.js). The walls are the same boxes that stop you, so a plan is always true; only the names are written by hand. Home, beauty house and the shops are fetched the first time the map opens (`more`).

## Groups, videos, looks
- Chats has two tabs. `OPEN` in shared/phone.js lists the groups anybody can join, `FOLK` the people in them; joined and own groups live in `S.G`.
- Videos: the camera films the game (`roll`, 30 s at most), `picker()` takes a picture or video from the device; gallery.js keeps both (`addClip`, `clipOf`, `show`). Everything stays in the player's browser.
- No two people look the same: `vary()` in shared/look.js gives every `HOST.stranger` skin, hair, beard, glasses, hat or mask unless the call says otherwise (`look: 0` nothing, `{ only: 1 }` exactly this). Crowd figures carry all of it and switch parts on and off copy by copy (`traits` in campus/people.js, parts 11 to 14 in cars/squad.js).
- In a car the view button goes between your eyes (`in`) and yourself in the seat (`self`); the car menu also has window, mirror and outside.

## Messages (shared/chat.js)
Hold a message (or right-click) for reactions, reply, forward, copy, select, screenshot, delete; slide it right to answer it; double tap gives a heart. A message may carry an eighth part `{ r: { emoji: [who] }, re: { t, by, s }, fw }`. Kinds added: `stick` (a sticker, drawn on a canvas from `STICK`), `log` (several messages sent on together). `paint()` draws the screenshot by hand, so a new kind of message needs a line there, in `body()` and in `told()` (what the AI reads). #msgs is inverted in dark mode: colours there are written for the light look.
The street's keyboard marks a pressed key with `dn`; `hit` belongs to rows in lists and would stretch it. From a seat nobody looks lower than `LOWEST` (cars/main.js), or the eye sees into the collar.

## Under your thumbs (shared/pads.js, tools/pads.py)
- The stick, buttons, steering pad and dials are pictures worked out from height maps: `python3 tools/pads.py [name]` writes `assets/pads`. Everything round shares one rule block in style.css ("under your thumbs"); a new button only joins the lists there.
- `PADS` names the controls a player can set up; size, opacity and place (per orientation, as a share of the screen) are kept under `tamarind-pads` and reach the style sheet as `--s --o --mx --my`. Settings > Controls, or the gamepad sign in the menu, opens the editor.
- The stick keeps hold of a thumb outside its circle. A touch on its half of the scene that slides 9 px takes the stick along, unless that finger holds something (`ptr` entry with held, carry, you, g or none) or a second finger came down with it.
- `spread()` lays a ring of signs on the part of the circle that is on the screen, so both rings work from any place. Menu: five signs, `mscreen` and `mhands` open into more (`MORE`). Car: `dial.page` is main, look or cabin. Keep a ring at six signs or fewer.

## The driver (cars/main.js, cars/drive.js, shared/places.js)
- `findPlace` understands a place in a sentence; `mark()` makes a stop as near to any point as a car gets. He stays on the tar: inside the university that is `INNERS` in cars/route.js, three one-way roads off the ring that pass every entrance. `DOORS` in cars/drive.js keeps him 6.5 m clear of the way in, at the kerb beside it. `Pilot.bk` is backing up, `far` the whole way left. AI answers may end with [go: place], [come], [stop].
- You board by the door you touched or stand at (`sideOf`, `doorOf`, `trip.sd`), or the other one if there is no room, and slide across to the one seat with a clear view.

## Groups that talk by themselves (shared/gang.js)
`TALK` holds the written scenes, `SAY` how each person answers when no AI can be reached. `beat()` runs them: quick while the thread is open, slow and nearly silent when it is not. `missed()` fills in what was said while you were away. When all scenes were heard the AI writes the next minute. `who()` decides who answers you; sometimes nobody does.

## The smart house (home/smart.js, robot.js, bath.js, sky.js)
- `makeSmart` (also `HOST.house`) holds the state `keep('house')`: `bot` and `brush` (bought), `clean` dust spots, `planted`, `week`, `plates`, `sky`, `later` (jobs asked for while the house was not loaded). `buy(k)` takes effect at once.
- **Clothes:** every piece you own is in `HOST.closet.open()`; `o.at` says where it is: nothing = rail, `bag`, `boot`, `locker`, `basket`, `washer`, `dryer`, `iron`. `HOST.closet.list()` is what the phone's Home app shows. It is stored per person (`hung-woman` and so on).
- **Robot (Tobi):** `SCRIPT` in robot.js, one generator a job; `N` and `E` are the ways through the house, stairs included. Flowers change with `week()`. It starts jobs itself when it sees plates, washing, dust or an old week in the beds.
- **Ada** answers in the house (also to "Alexa"): `command(text)` does the work without an AI; other questions go to the AI as with everybody else.
- **Remote** is the house key on the round menu: pages bulb, room, water, sky, scene, robot.
- **Ceiling pictures:** `SKIES` in sky.js, a shader on the bedroom ceiling and walls, seen only in the dark.
- **Mirrors:** wrap every `Reflector` in `wholly()` (boutique/pose.js), or you have no head in it while looking through your own eyes.
- After changing walls or furniture in home/world.js bake again: `node tools/export.mjs OUT home`, `python3 tools/bake.py OUT OUT 760 map 7 home`, then `tools/pack.py` with `home` to `home/assets/home.webp` and `homeL homeB homeF` to `lamps.webp`.

## The driver and your clothes (cars/valet.js)
What you take off away from home goes into a bag in your hand (`closet.sack`). When one of your own cars stands within 13 m, its driver gets out, takes the bag, lays it in the boot and sits down again; `HOST.sent` then brings it to the bench in your house. The boot is `car.doors[3]` (`f.boot`), cut into the tail in `build()`; `doors[2]` is the lid in front. Football kit does not go into the bag: those clothes wait in the `locker`.

## The robot company
`PAGE.bots` in shared/web.js (tamarindrobotics.ng). It has no building, so no cab goes there.

## Save and Continue (shared/save.js)
The Save button in the ring calls `HOST.save()`: place, position, hour, clothes, city and car go to `tamarind-spot`. The character screen then shows Continue (`#carry`), which calls `HOST.resume()`.

## Feet that step (shared/feet.js)
`Feet.run` plants each foot in the world and moves it in short steps; it gives `walk(..., act)` its legs. Boxing and football both use it. `own` hands a foot over to be led by hand.

## Boxing, how it moves (cars/fight.js)
- `Fighter` is the trunk: twist, bend, sink, sway, dodges, jump, falling. You have one (`gym.me`), Ayo (`gym.man`) has one.
- Gloves: tap straight, slide out hook, up uppercut, down body; from one glove over the other a combo (`COMBOS`, `MORE`). `#dodge` and `#jump` sit above. Keys: Q E (Shift, C, X), R T combos, F dodge, V jump, Space guard.
- Rotimi (robot) holds pads; adults spar with Ayo, or do the dodge drill (`foe.start('slip')`). Children only do pads. `boxEye` is the side camera.
- Kits: `kit: 2` in boutique/kit.js (`CORNERS`, `boxIds`), on the rail at the back. `boxKit(i)` changes behind a short black (`#dim`); nobody is ever seen undressed.

## Football, feet on the ball (cars/footwork.js)
- `HIT` is the moment the foot meets the ball, `LEG` its way there and through. `SKILLS`: step-overs, roulette, flick, drag back, elastico; while one lasts the ball follows the foot (`pitch.lead`), then `pitch.loose`.
- `#skill`: tap roulette, slide left/right step-over, there and back elastico, up flick, down drag back. Key Z with A D C S Shift. Skills queue up as combos.
- Drills `skill` and `aim` (rings in the goal) start through the coach (`pitch.train`). Anything said outside `tick` goes to `pitch.later`.

## One thing after the other (home/ritual.js)
Nothing in the house changes by itself. One touch starts a row of steps that you see: walk to the mirror, shoes off one at a time, each old thing off, each new thing on, and then to bed or into the bath. `makeRitual` runs generator steps (`go`, `face`, `for`, `until`, `now`). Pushing the stick for half a second stops it at once. The shoes stand where you took them off and the day clothes lie folded (`makePile`) until you get dressed. Children are never undressed: their clothes change directly. Men swim in shorts and a vest. The toilet does not flush by itself and the bath does not drain by itself.

## Shopping from the phone (shared/orders.js)
`SELLS` are the shops with their own web page. An order has legs: 0 to the shop, 1 packing, 2 on the way home, 3 at the door. `by` is a driver (free) or `drone` (1,500). When you can see the car it really drives (`HOST.errand` in `cars/main.js`); when you cannot, only the clock runs. An order waits at most 180 seconds for a car in sight, then it goes on. Orders are kept (`tamarind-orders`) and go on after a reload.

## The robot takes it in (home/robot.js, job `parcels`)
With a robot the shopping waits at the front door. It opens the door, carries the bag upstairs and hangs each thing; toys go on the top shelf. Without one the shopping lies on the bench in the dressing room.

## Cameras (home/cctv.js, app `cctv`)
Seven cameras, none in the bathroom. `HOST.cctv.shoot(i, canvas)` draws one picture, also when you are away from home. The list below the pictures is `H.log` in `home/smart.js`.

## The balloon at Nairobi (cars/balloon.js)
`makeBalloon(T, AT, say)` hangs on the town as `town.balloon`, in the town's own metres. Hot air lifts it: `heat` .5 floats, `burn` adds, `vent` lets out. `windAt(y)`: low out over the plain, middle to the east, high back home; that is the only steering. `pilots()` flies whenever you have not touched the burner for 24 s; `home()` brings it back, and at the field the crew walk it in (`caught`). In `cars/main.js`: `flyUp` (pay and walk in), `aloftBy` (each frame), `#burn` and `#vent` (Space or B, X), touch Juma to go home. Children stand on a step (`A.small`).
Binoculars: `spying`, `#zoom`, at the rail and in the basket. `WILD` is the safari list (kept as `tamarind-safari`); all ten pay `PRIZE`. What is behind the wicker does not count (`A.hides`).

## Hands on the piano
Fingers are three straight bones with three joints for every hand in the game (`knuckles` in boutique/pose.js, mirrored in JS as `knuckled`). Measure, do not guess: elbow level with the keys, forearm flat (under 6 degrees), wrist straight, only the fingers curve down. `music.bench` is the height of the bench; `way`, `finger`, `pianists` in cars/music.js.

## First person at the instruments
- **Guitar arm:** `STRUM` in cars/music.js has one lap height and one arm for women, men and children; the strumming forearm goes over its top edge; `roll` lifts the elbow out past the body. Both were found together by search, so if you move one, measure again that no arm point is inside the body (`bent` in boutique/pose.js gives each skin point after posing).
`belowShoulder` in cars/main.js turns the view so the picture ends at the bottom of the shoulder: no head, neck or shoulder. Only the guitar and the talking drum hide the head itself.

## The newer animals (cars/wilder.js) and the longer zoo
Lion, lioness, cheetah, rhino, hippo and wildebeest are described in `more()` and bred by cars/beasts.js. `fur` gives shell fur (only drawn near you), `mane` a mane of locks over a soft volume. The zoo is 134 m deep: hippos at the back left (they sink into the pool, `WADE`), cheetahs at the back right. Voices: `VOICE` in cars/main.js, sounds in park/sound.js.

## Aquarium (cars/aqua.js, cars/fish.js)
- Place `SEA` (x 166, z -6.5), road `SEAR` ("Coral Way"), stop `sea`. Ticket 4,000 from Marina at the desk, kept as `reef` (day). `seaPay`, `serveSea`, `atSea` in cars/main.js.
- One tank `TANK` 48 x 20 x 8.7 m, a walk-through tunnel `TUN`, a 48 m wall of glass, two round jellyfish tanks. Everything under water uses one piece of shader, `WATER` (light, ripples, colour lost with distance); `uAt` is the middle of the building.
- `REEF` holds the small fish (outline, fins, pattern), `BIG` dolphin, turtle and manta ray. `n: [full, phone]` is how many. The swimming itself is in the vertex shader, the steering in `sealife().tick`; `room()` is the distance to the nearest glass, rock or tunnel, and noses are clamped inside.
- A dolphin comes to whoever stands at the glass (`hello`). Touch a creature for its name and a fact (`pick`).
- The reef and the animals are made when you come within 260 m and drawn only when you are inside or at the door.

## Recording the game (shared/record.js)
The round menu, under Screen, has a record button. It copies the drawn picture (`HOST.draw` is wrapped while it runs) onto a sheet of its own, long side 1280, so buttons, words and the phone are never in the film. `#dim` and `#doze` are painted in as black, a loading page pauses it, leaving the page ends it, five minutes is the most. Sound comes from `hear` in shared/gallery.js; voices that play as their own `Audio` are led in by `lend`. The browser's built-in speech cannot be recorded. The film goes to Photos in the phone and can be saved or shared from the card.

## The lion's face
It is modelled long and pushed back (`z > 1.05` is divided by .6) in `skin`, `coat` and `bald` in cars/wilder.js. Change all three together, with `eye` and the whiskers.

## Sleeping, the Guide app, The Square
- `home/sleep.js`: seven ways to lie (`P`), changed every 5 to 8 seconds while asleep (`Sleeper`). `underBody` is the soft shadow on the sheet. Children lie lower (`you.B.H < 1.5` in `home/main.js`).
- `shared/help.js`, the Guide: `HOW` holds every topic: name, words that find it, what to do, and the buttons to press in order (`@cab` is an app on the phone). Add a line there for every new thing in the game. The AI answers only from that list and ends with `[key]`; when it cannot be reached the words are matched instead. `teach(path, HOST)` rings the real button.
- `shared/square.js`, The Square: real people, through `utils/live` (Firebase Realtime Database, room `live/street/square`). Messages are `m…` keys of the room's state, the last 60 are kept. `clean()` takes out links, addresses, numbers and bad words, both when sending and when showing. Three reports hide a message for everybody. It opens only on the site for somebody who is signed in. Free plan of Firebase: 100 people at once.
- `cars/squad.js` borrows the bending code of `boutique/pose.js` but declares the joints itself: a new uniform there must be declared and set here as well, or nobody is drawn in the stadium and on the campus.

## Power bikes and private jets
- `cars/bike.js` holds the three bikes (shapes), `cars/bikes.js` the showroom beside Tamarind Motors and the riding: walking up, leg over, helmet on, hands on the bars, lean, side stand. What is owned, its colour and where it stands is kept under `bikes`. Called from the phone a bike comes by itself along the road (`bring`). Not ridden in the headset yet; it says so. Grown-ups only.
- `cars/bizjet.js` holds the hangar beside the airport (`HANGAR`), the two jets (`Biz`; `e` is how much longer the cabin is) and the flight (`Private`, the same interface as `Flight` in `cars/flight.js`). Stepping on the steps takes you on board; the screen on the cabin wall sells the jet, and shows the cities once it is yours. Its way through the air is `TOURLIST` of `cars/jet.js` with its own start and end. The hangar is built when you come within 420 m of it. Owned jets and colours are kept under `jets`. A flight of your own needs no ticket.
- Both shops have a page in the phone's browser (`PAGE.bikes`, `PAGE.jets` in `shared/web.js`), a row in the map, a seller (`bikedesk`, `jetdesk` in `shared/talk.js`) and a topic in Guide.

## The harbour end of the town: house, yachts, spelling (cars/eastend.js)
- `cars/eastend.js` joins four things and is the only one `cars/main.js` talks to: `harbour.js` (sea, quay, lighthouse island, dolphins), `yacht.js`, `homes.js`, `bee.js`. Places are measured from the car house and live in `cars/route.js` (COAST, QUAY, PLOT, BEE, PORTR).
- House: `cars/homeplan.js` holds the three houses without three.js, so the phone can use it; `drawPlan(put, ...)` draws the same plan on a canvas and in the PDF (`homepdf.js`). `homes.js` shows everything from one number, 0 to 1. Time counts while you are away. Saved as `keep('estate')`. The engineer's answers are `serve` in `homes.js`; the AI gets the state of the work in `as`.
- Yachts: `Sail` has the same shape as a flight, with `boat: 1`. Saved as `keep('yachts')`.
- Spelling: words in `shared/words.js`, one champion per real year, saved as `keep('bee')`. A child spells, a grown-up judges.
- The spelling hall is run like a television final, in three files: `cars/beehall.js` (the building; the wall of light is a shader, `HEX`, and the stage floor mirrors the same function), `cars/beeui.js` (the graphics over the picture, classes start with `s-`) and `cars/bee.js` (what happens). `shared/words.js` also holds the origin and type of each word (`FACTS`): a new word needs both.
- While it runs `bee.pose` says where the player is (chair, microphone, judges' table) and where the television camera stands; `beeing()` in `cars/main.js` obeys it. `SHOT` in `bee.js` lists the cameras. In a headset there is no television picture: you stand in the place itself and use the board.
- The finalists are seven (five on weak phones: `FIELD`). The parents are two figures drawn many times (`makeCrowd`). Ninety seconds a word, no questions in the last thirty; word meanings every third round from the city round on; a spell-off when two are left after four rounds of the final. Name and look are our own, not those of any real competition.
- `HOST.openCo(id, { k })` opens a company's page on the phone, with one thing chosen.
- Photos in `assets/web/` were taken in the game.

## Touching things in the house
`find` in `home/main.js` gives back the thing that was touched with its distance in `d`. What it is, is in `what`. Test touches with real pointer events on the canvas, not by calling `act`: a name clash there once left the whole bathroom dead.

## The Boutique app (shared/orders.js, `wearPage`)
Women, Men and Children in one app, each rail with its own bag; it is on the phone from the start (`co:wear`). Inner wear (`slot: 'under'`) is sold there only when `GROWN` is true and the player is not a child. At home it goes into the drawer (`HOST.closet.drawer`, saved as `drawer-<who>`), not on the rail.

### No freeze when the picture gets simpler, and your whole body in the jets
- `shared/film.js`: a machine that stays slow gets `film.lean` (no glow, no fine edges) into the same picture. Never set `film.on = false` while playing: every surface would build its program again in one frame (6.5 s measured, 45 ms now). The plain picture also goes through `calm`.
- `cars/bizjet.js`: `Private.behind()` is the outside view while you stand or walk in a private jet; where the cabin has no room, the near plane moves forward so that walls between the eye and you are left out. `Private.clear()` says where the eye may be.
