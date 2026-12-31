# Tamarind Close: handover

A walk-in 3D street for the browser, phones and VR glasses, made for Prep Portal. Everything is drawn from maths in JavaScript (three.js r170, no build step, no Blender models). The people are MakeHuman bodies. Money is play money and the checkout is a demo.

- Branch: `claude/boutique`. Folder: `street/`. **Do not merge into `main` until the owner says the whole street is finished.**
- Run it: serve the repository root as static files (`npx serve .`) and open `/street/`. The page has `<base href="/street/">`, so it must be served from that path.
- Choose a person in the address for testing: `?you=woman`, `man`, `girl` or `boy`.

## What is there
| Place | Folder | Notes |
|---|---|---|
| Women's, men's and children's clothes shops | `boutique/` | cloth simulation in `cloth.js`, items in `catalog.js`, dressing in `live.js`, walks in `pose.js` |
| Toy shop | `toys/` | physics by cannon-es |
| Amusement park | `park/` | `rides.js` all rides, `track.js` coaster physics, `cable.js` cable cars, `beyond.js` countryside, `games.js` game room, `chess.js` and `rules.js` chess, `race.js` car race, `climb.js` getting on and off, `world.js` layout, walls and fences |
| Shared | `shared/` | `host.js` moves you between places, `street.js` the lane, `hud.js` menu, money and prices, `power.js` picks light or full graphics, `drone.js` deliveries, `music.js` |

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

## Not built yet
1. **The owner's house**: on the lane opposite the toy shop, behind the wall (street x -22 to -7, z 19.5 to 31), with a living room, kitchen, bedroom and a wardrobe where drone deliveries arrive. Ask whether it should copy their real home.
2. **Swimming pool** in the park.
3. **Outdoor bar** in the park. Children use the same site, so soft drinks, juice and mocktails are the safe choice.
4. **Bouncing castle** in the park, with real bounce physics.
5. **More clothes**: miniskirts, very short shorts, swimsuits and bikinis; underwear, bras, panties and G-strings. The adult items belong in the adult women's and men's shops only, never in the children's shop or on the child characters. Underwear is best sold folded, boxed or on hangers, not worn by the characters. Children get ordinary swimwear such as swim shorts and sun tops.
6. Later: day and night (asked about, not confirmed), a bank, a laboratory, a zoo, and a football match on the lounge TV with invented teams and kits.

## Known faults
- From high on the rides there is a straight line where the park lawn meets the field, and the coaster's shadow stops there (`park/beyond.js`, `park/world.js`).
- A speck of skin by the laces of the children's sneakers; a slightly ragged edge on the camisole at the armpit.
- Never tried on a real phone or headset. iPhone Safari may refuse full screen and its silent switch may mute music. The coaster may cause motion sickness in VR; there is a ride speed setting.
