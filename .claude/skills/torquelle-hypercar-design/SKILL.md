---
name: torquelle-hypercar-design
description: Design and build original Torquelle cars (Blender bpy -> Godot glb) for every slot in the lineup - track hypercar, wedge GT, mid-engine sports car, rear-engine coupé and grand hypercar - with measured, real-world proportions but without replicating any real car. Use whenever designing, modelling, reviewing or fixing any Torquelle car body (the replacement cars T2-T6, T1 revisions, new additions), or when someone asks why a car "looks wrong". Contains measured proportion envelopes per archetype, the planned lineup with computed packages, the construction math, signature-element rules, a validator and an originality check.
---

# Torquelle car design (all archetypes)

This skill covers **every Torquelle car**, not only the T1. The game's five licensed cars are being
replaced by original designs (lineup in section 7). Each replacement belongs to an **archetype**, and each
archetype has its own measured envelope (section 8), because proportions that are right for one kind of
car are wrong for another.

Sections 2–3 explain the method using the hypercar archetype. Sections 7–8 apply it to every slot.

The proportion system below is **measured**, not guessed. Two reference cars the team admires were sliced
every 1 % of their length in Blender and reduced to ratios that don't depend on size:
- **Reference A:** a McLaren Senna-class mid-engine track car.
- **Reference B:** a Lamborghini Countach LPI 800-4-class wedge GT.

The raw data, a chart and the validator output are in `reference/`.

**What we take from them is proportion and principle: where the masses sit, the angles, the ratios.** Those
are shared by the whole mid-engine genre and belong to nobody. **What we never take is any signature
element** (section 5), their surfaces, or their meshes. The reference models are licensed assets and are
used for measurement only. One of them is non-commercial.

---

## 1. Conventions

- Units are metres. Game/export axes: **x = width (+ right), y = length (+ front), z = up**, ground at z = 0.
  This is the Blender frame `t1/t1_export.py` produces, and `measure_car.py` reads it.
- **WB** = wheelbase (front axle y − rear axle y). **D** = wheel diameter = 2r. **L** = overall length.
- **H** = **body** height: the highest body point between 0.3 WB ahead of the front axle and the rear axle.
  Rear wings, roof scoops and antennas don't count. Using overall height including the wing was the T1
  measurement bug: 1.32 m wing vs 1.13 m roof.
- **W** = body width without mirrors: the max half-width at z 0.25–0.85 m, × 2.
- **u** = position along the car in wheelbases: `u = (front_axle_y − y) / WB`. So u = 0 is the front axle,
  u = 1 the rear axle, u < 0 the nose and u > 1 the tail. Every position below is in u, so it scales with
  any wheelbase.
- **t** = fraction of overall length from the nose tip (t = 0) to the tail tip (t = 1).

## 2. Measured references (what "right" looks like)

| Metric | Ref A | Ref B | Envelope (target) | Why it matters |
|---|---|---|---|---|
| L / WB | 1.825 | 1.733 | **1.70 – 1.85** | Total length is set by the overhangs, see below |
| H / L | 0.250 | 0.232 | **0.225 – 0.262** | Low and long. Above ~0.27 it reads "sports car", not hypercar |
| W / H | 1.87 | 2.00 | **1.78 – 2.05** | Wider than tall by ~1.9×. The single biggest "presence" number |
| Front overhang / WB | 0.466 | 0.423 | **0.40 – 0.48** | Mid-engine cars carry a long nose for aero and crash structure |
| Rear overhang / WB | 0.359 | 0.310 | **0.29 – 0.37** | |
| Rear / front overhang | 0.77 | 0.73 | **0.70 – 0.82** | **Front longer than rear** is the mid-engine tell |
| Rear wheel D / H | 0.580 | 0.653 | **0.57 – 0.67** | The body is only ~1.5–1.75 wheel diameters tall |
| Front / rear wheel D | 1.02 | 1.00 | **0.97 – 1.03** | Same-diameter rims (tyre width may stagger) |
| Track / W (front, rear) | 0.73–0.74 | 0.79 | **0.72 – 0.80** | Wheels sit *inside* wide bodywork; the arches carry the width |
| Ground clearance (mid) | 0.099 | 0.128 | **0.09 – 0.13 m** | |
| Nose top at t = 0.05, / H | 0.46 | 0.44 | **0.42 – 0.48** | |
| Top at front axle / H | 0.66 | 0.70 | **0.64 – 0.72** | Low cowl line over the front wheels |
| Top at rear axle / H | 0.75 | 0.91 | **0.73 – 0.93** | Low = track car (open deck, wing); high = wedge GT (solid haunch) |
| Plan half-width at t = 0.05 / max | 0.58 | 0.83 | **0.55 – 0.85** | Dart nose (A) vs blunt wedge nose (B) |
| Plan half-width at t = 0.95 / max | 0.89 | 0.91 | **0.86 – 0.93** | Tail stays wide and square in plan |
| Wedge angle (top rise from front to rear axle) | 2.2° | 4.9° | **2.0° – 5.5°** | `atan((top_rear − top_front) / WB)` |
| Nose plunge (front-axle top to nose at t = 0.05) | 14.3° | 17.3° | **13° – 19°** | `atan((top_front − nose) / (FOH − 0.05 L))` |
| Windscreen base (u) | −0.03 | +0.02 | **−0.06 – +0.05** | **Cab-forward: the screen starts on the front axle line** |
| Roof peak (u) | 0.45 | 0.52 | **0.42 – 0.55** | Driver sits mid-wheelbase |
| Glass/cabin ends (u) | 1.01 | 1.00 | **0.85 – 1.08** | Cabin and engine cover flow back to the rear axle |
| Cowl height / H | 0.60 | 0.69 | **0.58 – 0.70** | |
| Roof peak / H | 0.96 | 0.99 | **0.94 – 1.00** | The roof *is* the top of the body |
| Screen chord angle | 19.2° | 13.3° | **13° – 22°** from horizontal | `atan((roof − cowl) / Δy)`. Fast, almost lying down |
| Greenhouse width / W | 0.76 | 0.80 | **0.74 – 0.89** | A narrow canopy on a wide body |
| Tumblehome at mid-WB (half-width at 90 % of section top / max half-width) | 0.58 | 0.63 | **0.56 – 0.72** | The cabin is a teardrop sitting *on* the body |

Real dimensions in the measured models: Ref A L 4.74, WB 2.60, H 1.19, W 2.22.
Ref B L 4.87, WB 2.81, H 1.13, W 2.26.

### What the two references teach (the principles)

1. **Cab-forward, mid-wheelbase driver.** The screen base sits on the front axle line (u ≈ 0) and the
   roof peaks at u ≈ 0.45–0.52. This one rule separates a hypercar from a front-engine GT.
2. **Wide, low, long nose; short, wide tail.** W ≈ 1.9 H. Front overhang ≈ 0.44 WB, rear ≈ 0.33 WB.
3. **Fast, nearly flat screen** (13–22°). The windscreen chord and the bonnet form one near-continuous
   line from nose to roof (the "one-line" side view).
4. **Narrow canopy on a wide body.** The greenhouse is 0.74–0.89 of body width, with strong tumblehome:
   at 90 % of section height the cabin is only ~0.6 of the max half-width. The shoulders over the rear
   wheels are where the width lives.
5. **Wheels fill the body.** The body is only 1.5–1.75 wheel diameters tall. Same-size rims front and
   rear, with the track 0.72–0.80 of body width, so the arches visibly wrap the tyres.
6. **Two valid archetypes, pick one per car:**
   - **Track-car** (A-like): low rear deck (0.75 H at the rear axle), a dart nose in plan (0.58),
     separate high wing, gentle wedge (~2°).
   - **Wedge-GT** (B-like): rising solid haunch (0.91 H), blunt nose in plan (0.83), no big wing,
     steep wedge (~5°).
   - Mixing them halfway gives a car with no character. Choose, then push.

### T1 history: the v1 diagnosis and the v2 fix (patch 3)

T1 v1 had 13 metrics out of the envelope and read as a "sporty coupé": the cabin was too far back and too
short (screen base u 0.14, glass end u 0.71), the screen too upright (chord 29°), the nose high and blunt
(0.53 H, plan 0.88), the front overhang short (0.39 WB), the wheels sticking out (track 0.81–0.83 W) and
the rims staggered (front 0.95 of rear).

**T1 v2 passes all 27 checks** (`reference/measured_t1v2.json`), with originality ≥ 0.086 side and
≥ 0.050 plan against all five references. How it was fixed (scripts in the scratchpad `t1v2/`):
- **Canopy rebuilt cab-forward:** base front at the front axle line (u 0.03), roof peak at u 0.46,
  glass runs from the cowl to the roof peak and on into a rear screen over the engine (glass end
  u 0.87). Chord 19.6°.
- **Space warp after the details are built** (`t1_warp.py`), so lamps, intakes and badges stay glued
  to the skin:
  - the nose is stretched 0.12 m ahead of the front arch with a C1 ramp, so the arch stays round
  - the nose top is lowered 0.07 m and the nose tapered in plan (0.78)
  - the tail is tapered in plan (0.92)
  - a 4.5 % waist is pulled in between the arches, on the outer skin only
- **Rear (patch 4):** the v2 deck ran flat at 0.95 m to a 0.72 m tall vertical tail face. Now:
  - the deck drops to 0.80 H over the rear axle (wedge 2.1°)
  - it then slopes about 8° down to a sharp Kamm edge; under ~12° the flow stays attached
  - the tail is 0.05 m shorter (rear overhang 0.32 WB) and tapered in plan
  - the tail face went from 1.02 m² to 0.76 m² (−26 %); the wing moves down with the deck as one piece
  - only the skin above 0.80 m moves over the arch, so the arch stays round
  Rule learned: drag comes from base area. Keep the cut-off sharp, but make the face small and approach
  it with a gentle downslope.
- **Lights (patch 5): "twin blades", the T1's signature.**
  - Front: a thin light blade with one DRL line, a low-beam line and an amber indicator. Under it, on the
    same sweep, runs a dark air blade (mesh insert) that starts behind the nose corner.
  - Rear: a full-width light blade right under the Kamm edge. Under it sit a shorter outer light blade and
    a dark air blade, the rear-arch pressure outlet.
  - The lamps are drawn in post-warp coordinates and mapped back through the warp (`pre()` in
    `t1_intakes.py`), so they fit the lowered tail.
  - Ours, not a copy: the idea of thin light blades is generic. Don't reproduce any maker's specific lamp
    outline (C-shapes, boomerangs, blades set in mesh). The family rule stays: horizontal light elements.
- **Body 5 % wider** (W/H 1.88), front track 1.68 (0.79 W).
- **Same 20" rims both ends:** rear tyre 305/30 R20, front/rear diameter 0.98.
- The interior moved forward 0.14 m with the cabin. The mirrors moved onto the new door top.

Measurement caveat: `W_body` takes the widest point at z 0.25–0.85 m, which on the T1 is the mirror
pods (2.135 m). The body alone is 2.109 m: track/W 0.797 front, 0.787 rear, both still in range.

---

### T2 history: the sports-slot convertible (patch 6)

T2 took the game's 458 Spider slot (same stats; the lineup table's "T4 / sports" package, WB 2.62,
L 4.43, H 1.15, 245/35 R21 F, 305/30 R21 R). Signatures: rear haunch above the belt, stacked twin-dash
lamps, vertical scoop ahead of the rear arch, ducktail (no wing), glass over the rear of a V8.

Lessons, each a rule for every car:

- **Tyre face inset.** Track/W is a weak check because the reference W includes mirrors. Measure the
  tyre's outer face against the body side *at the axle*: it must sit **1-3 cm** inside the arch lip.
  T2 v1 had 10 cm front and 12 cm rear (track 1.60/1.58 on a 2.04-2.12 m body). The wheels looked
  sunk, and an outside review caught it. Fixed with track 1.77/1.80. `validate_design.py` then flags
  track/W HIGH; that is expected for a car with tucked mirrors and is documented here.
- **Arch liners stop inside the skin.** A liner tube run out to `y_max + 1 cm` shows as a black flare
  around the arch. Ray-cast the body and end the liner 1 cm inside the surface at every angle.
- **Convertible = separate nodes.** The canopy grid is split *before* subsurf into the fixed part
  (windscreen and header, tonneau hump, glass over the engine), `Roof` (with the headliner joined)
  and `Glass_L`/`Glass_R`. The export keeps those three as their own glTF nodes (`t1.json`
  `"convertible"`), and the game stows them (`car.gd` `_pose_top`). The ring at the roof's rear edge
  is capped with a black bulkhead, and the fixed canopy gets a 14 mm solidify so the header has a
  real edge from above. Bake body AO with the roof hidden: the open cabin is the case that has to
  look right.
- Test renders with the top open (`render_open.py` pattern: hide `roof`, `glass_*` and the roof's
  children), not just closed.

Outside reviews (other AIs) were checked against measurements. Wheel inset and the arch flare were
real. "Cabin compressed against a long rear deck" is the mid-engine archetype itself; ignored.
Surface "ripples" are partly decimation (body ratio 0.18) and need a zebra check before acting.

### T-series rears and the arch "clay" fix (patch 8)

The user's brief for T1/T2 rears was a dark, technical tail: lit lines, black bands, exposed exhausts
up high, real diffuser fins. Built as separate modules run *after* every other part (and after the T1
warp), so they ray-cast the finished skin:

- `t1v2/t1_rear.py` (`T1_REAR=3`): full-width LED bar on a black band with a small dip over the badge,
  C-shaped corner returns, two rows of "torque tick" dashes, a carbon panel, hex outlets, a lit diffuser
  (fins with lit trailing edges, end plates inside the body width), a hex fog lamp, a carbon engine cover
  with louvres and twin hexagon pipes (`ti_heat` material) set high.
- `t2/t2_rear.py` (`T2_REAR=2`): split LED bars on a carbon band, a honeycomb strip, small red
  reflectors, a slim fog lamp, round twin pipes high on the deck, a swan-neck wing, carbon arch
  trims, and a gloss-black contrast roof.
- Old tail lamps, intakes and low exhausts are switched off by env flags, not deleted (rollback = flag).
- **Exhaust position feeds the game.** `fx.gd` `EX` = [half spacing, height, inset from body rear].
  Measure it from the `ti_heat` faces in the game blend (`pipez.py` pattern), never by eye:
  T1 [0.118, 0.815, 0.17], T2 [0.10, 0.89, 0.03].
- **Rims:** gloss black (or a coloured anodised finish) on every car, never bare silver.

**Arch "clay" shading.** It came from the bake, not the model. Decimation flattened the arch lips, and
normal transfer with `POLYINTERP_NEAREST` borrowed the black arch liner's normals. Both `bake_game.py`
files now: (1) give the decimate modifier a vertex group `dec` with weight 0 within ~wr+0.12-0.22 m of
each wheel centre (|x| > 0.45), so the lips keep their detail; (2) transfer normals with
`POLYINTERP_LNORPROJ`. The cost is about 5k extra triangles per car.

---

## 3. Building a car from numbers (hardpoint method)

Work top-down. **Never sculpt before the hardpoints validate.**

### 3.1 Primary package (choose 4 numbers, derive the rest)

```
WB             2.60 – 2.80              # wheelbase
r              0.35 – 0.37              # wheel radius, same front/rear (D = 2r)
f, ro          front / rear overhang in WB:  f 0.40–0.48,  ro 0.29–0.37,  ro/f 0.70–0.82
k_H            rear D / H, 0.57–0.67    # sets body height

H     = 2r / k_H
L     = WB × (1 + f + ro)               # length is derived, never chosen
W     = (1.78 … 2.05) × H
track = (0.72 … 0.80) × W
axles: front_y = +WB/2 + c, rear_y = −WB/2 + c, with c chosen so the nose is at  front_y + f·WB
wheel centres at z = r
```

**Worked example (all numbers computed and in the envelope):**
WB 2.68, r 0.36, f 0.44, ro 0.33, k_H 0.615.
→ H 1.171, L 4.744 (H/L 0.247), W = 1.90 H = 2.224, track = 0.76 W = 1.691.
Overhangs: FOH 1.179, ROH 0.884.
A 0.34 m tyre has its outer face at 1.015 m, 0.10 m inside the 1.112 m body half-width, so the arch
wraps it.

### 3.2 Side-view hardpoints (u from the front axle, heights as fractions of H)

| Point | u | z / H | Example (H 1.171, WB 2.68) |
|---|---|---|---|
| Nose tip (bumper leading edge) | −f | 0.20 – 0.30 | u −0.44, z 0.29 |
| Nose top at t = 0.05 | −f + 0.05 L/WB | 0.42 – 0.48 | z 0.527 |
| Top over front axle (cowl line) | 0 | 0.64 – 0.72 | z 0.796 |
| Windscreen base (cowl) | −0.06 … +0.05 | 0.58 – 0.70 | u 0.00, z 0.738 |
| Roof peak | 0.42 – 0.55 | 0.94 – 1.00 | u 0.48, z 1.141 |
| Glass / engine-cover end | 0.85 – 1.08 | — | u 1.00 |
| Top over rear axle | 1 | 0.73 – 0.93 | z 0.937 (wedge-GT) |
| Tail top (t = 0.95) | 1 + ro − 0.05 L/WB | 0.78 – 1.0 (ex-wing) | |
| Sill / underside (mid) | 0.2 – 0.8 | 0.09 – 0.13 m | 0.11 m |

Check the derived angles before modelling:
- **Screen chord** = `atan((z_roof − z_cowl) / ((u_peak − u_ws) · WB))`. Example: atan(0.403 / 1.286) = **17.4°** ✓ (13–22).
- **Wedge** = `atan((top_rear − top_front) / WB)`. Example: atan(0.141 / 2.68) = **3.0°** ✓ (2–5.5).
- **Nose plunge** = `atan((top_front − nose) / (f·WB − 0.05 L))`. Example: atan(0.269 / 0.942) = **16.0°** ✓ (13–19).

The measured screen *surface* is steeper than the chord in the middle (A measured 25° there vs a 19° chord),
because screens are curved. Validate on the chord.

### 3.3 Curves between hardpoints

Use **cubic Hermite / Bézier segments with explicit end tangents**, never free polylines, so the
tangent at a hardpoint is a design decision.
- **Bonnet → screen → roof:** keep G1 (equal tangent) through the cowl point, so nose, bonnet and screen
  read as one line. Tangent at the cowl = the mean of the bonnet slope and the screen chord.
- **Roof → engine cover:** roof peak tangent horizontal (dz/dy = 0). Descend to the rear-axle top along a
  curve whose mid-slope is no steeper than the screen chord. A rear slope steeper than the front looks
  fastback-GT, not mid-engine.
- **Wedge line (belt/shoulder):** a straight or slightly concave line rising at the wedge angle from the
  front arch to the rear haunch. It is the car's main gesture. Keep it unbroken from axle to axle.
- **Arches:** radius = r + 0.03…0.06 m (tyre-to-lip gap 8–15 % of r), centred on the wheel. The arch lip
  peaks above the wedge line at the rear (haunch), and touches or sits just below the belt at the front.

### 3.4 Plan view

- Body half-width function w(t). Max near the rear haunch (u 0.75–1.0). At the front arch ≥ 0.95 of max.
  Nose at t = 0.05: 0.55–0.85 of max (pick dart or blunt). Tail at t = 0.95: 0.86–0.93 of max.
- Greenhouse: max width 0.74–0.89 W. Taper the canopy in plan towards the rear (a teardrop) so the
  rear haunches can be seen from above.

### 3.5 Cross-sections (lofting)

Model the body as sections lofted along y, as the T1 pipeline does. Each section is a **superellipse**
lower body plus a separate canopy:

```
lower body:   |x / a(y)|^n + |(z - z0(y)) / b(y)|^n = 1,   n = 2.6 – 3.6   (higher n = squarer shoulders)
canopy:       |x / ac(y)|^m + |(z - zc(y)) / bc(y)|^m = 1, m = 2.0 – 2.4   (rounder, teardrop in plan)
tumblehome angle at the shoulder: θ = atan((w_shoulder − w_roof) / (z_roof − z_shoulder)),  aim 35° – 55°
```

Fix a(y) from the plan function and b(y)/z0 from the side hardpoints. Check every section: half-width
at 90 % of the section top ÷ max half-width = 0.56–0.72 at mid-wheelbase.
Sill tuck-under: half-width at z = 0.2 m ≥ 0.85 of max, so the body sits on its wheels and doesn't
float on a narrow tub.

### 3.6 Air and detail (where originality lives)

Choose deliberately:
- intake placement: door scallop, shoulder, roof
- light signature shape
- wing type: none, integrated ducktail, or high wing on pylons
- diffuser and fin language
- door type

Each must be **ours** (section 5). Detail never fixes bad proportion. Validate proportions first.

---

## 4. Workflow (scripts in `scripts/`)

1. **Spec:** write the primary package and hardpoints from section 3 as a dict/JSON in the build
   script. Check the three angles by hand (3.2).
2. **Build:** bpy loft from sections (pattern: the T1 build). Origin at ground centre, front = +y.
   Wheels are separate objects named `wheel_fl/fr/rl/rr`.
3. **Export** with `t1/t1_export.py` conventions: materials named `Paint`, `BrakeLight`, `*glass*`,
   `tyre`, `rim`, `carbon`, `chrome`; json sidecar with wheel pos/radius/width and body min/max.
4. **Measure:**
   `bpyenv/bin/python scripts/measure_car.py car.glb car.json out/measured_car.json`
   (one Blender process per car; never name a script `inspect.py`).
5. **Validate:** `python3 scripts/validate_design.py out/measured_car.json`. Target **0 outside the
   envelope**, or every exception written down as an intentional choice.
6. **Originality** (always against all five measured references, plus the other Torquelle cars):
   `python3 scripts/originality.py out/measured_car.json reference/measured_{senna,countach,f458,gt3,chiron}.json`.
   Validate proportions with the car's own archetype:
   `python3 scripts/validate_design.py --archetype=sports out/measured_car.json`.
   The references differ from each other by side 0.092, plan 0.077 (normalised RMS).
   A new car must be **≥ 0.06 side AND ≥ 0.045 plan from each reference**, and **≥ 0.05 side from
   every other Torquelle car** (family resemblance yes, clones no). Current T1: 0.095 / 0.088 vs A,
   0.147 / 0.051 vs B. T1 v2: 0.086 / 0.076 vs A, 0.132 / 0.053 vs B.
7. **Compare visually:** run `python3 scripts/plot_study.py name=#hex` from a folder holding the measured
   jsons. It overlays the new car on the references in side, plan and section.
8. **Game model:** bake AO and decimate with `t1/bake_game.py` (~60k tris hero, ~20k LOD). Re-measure
   the baked model: the decimation must not move any metric by more than 0.01.

## 5. Signature elements: never reproduce

Being in the envelope is the point. Being recognisable as a real car is the failure. Before modelling,
write a **3-item signature list** for the new car: its own light graphic, intake idea and tail/wing idea.
Check it against these lists.

**Reference A (Senna-class) signatures to avoid:**
- glass panels in the lower door skins
- the specific teardrop-and-rib canopy with a roof snorkel
- an exposed "skeletal" double-deck front splitter / headlight cluster of that shape
- the twin-pylon swan-neck active wing over a low open deck
- high-mounted central exhausts in that arrangement

**Reference B (Countach-class) signatures to avoid:**
- the single straight wedge line from nose tip to tail with no break
- angular trapezoid/hexagonal wheel-arch cut-outs
- NACA ducts in the door side
- the stepped "periscope" roof
- hexagon-themed tail lights in that layout
- the classic scissor-door silhouette combined with those cues

**Generic: fine for anyone:**
- mid-engine layout, cab-forward stance
- wedge profile in general, dihedral/scissor/butterfly doors in general
- side intakes, rear diffusers, fixed or active wings
- carbon splitters, LED light strips
- (just not in the specific combinations and shapes listed above)

**Brand:** no badges, script, crest shapes, colour-name trade dress, or model names that echo real cars.
Torquelle cars use our own mark and naming (T1, T2…).

If a reviewer can name the real car in one glance, it fails, whatever the metrics say.

## 6. Quick checklist

- [ ] Archetype chosen (track-car / wedge-GT) and written down
- [ ] Package numbers in range; L derived from WB·(1 + f + ro)
- [ ] Screen base on the front axle line, roof peak at u 0.42–0.55, cabin ends at u ≈ 1
- [ ] Screen chord 13–22°, wedge 2–5.5°, nose plunge 13–19°
- [ ] W ≈ 1.9 H, track 0.72–0.80 W, rims equal, arches wrap the tyres
- [ ] Tyre outer face 1–3 cm inside the body side at each axle; arch liners end inside the skin
- [ ] Narrow teardrop canopy (greenhouse 0.74–0.89 W, tumblehome 0.56–0.72)
- [ ] `validate_design.py --archetype=<type>`: 0 outside (or documented)
- [ ] `originality.py`: thresholds met against all five references and the other Torquelle cars
- [ ] Signature list of 3 original elements; none from section 5
- [ ] Game model baked, re-measured, metrics unchanged

---

## 7. The Torquelle lineup (replacements for the licensed cars)

One original car per slot. Each slot keeps the **gameplay role** (stats in `car.gd` spec) of the car it
replaces, but takes **none of its design**.

All packages below were computed with the 3.1/3.2 formulas and pass their archetype envelope with
0 failures (`reference/lineup.json`). They are deliberately offset from each slot's reference so the
silhouettes don't converge on it.

| Slot | Replaces (role) | Archetype | WB | r f / r | L | H | W | Track | Wedge | Nose plunge | Screen chord |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **T1** | (ours, keep and revise) | hyper / wedge | 2.65 | 0.340 / 0.358 | 4.59 | 1.13 | 2.04 | 1.70 | 3.2° | 14.2° | 29.4° (fix to ≤ 22°) |
| **T2** | Senna (track weapon) | hyper / track | 2.64 | 0.355 / 0.360 | 4.752 | 1.171 | 2.248 | 1.675 | 2.7° | 15.0° | 18.3° |
| **T3** | Countach (wedge flagship) | hyper / wedge | 2.74 | 0.365 / 0.365 | 4.795 | 1.141 | 2.247 | 1.741 | 4.5° | 16.9° | 15.2° |
| **T4** | 458 (agile all-rounder) | sports | 2.62 | 0.350 / 0.355 | 4.428 | 1.183 | 2.201 | 1.574 | 3.0° | 17.2° | 19.4° |
| **T5** | 911 GT3 (precise, light) | rear | 2.48 | 0.340 / 0.355 | 4.526 | 1.235 | 1.852 | 1.408 | 4.8° | 17.3° | 23.7° |
| **T6** | Chiron (top-speed king) | grand | 2.76 | 0.360 / 0.375 | 4.720 | 1.250 | 2.325 | 1.790 | 2.9° | 15.3° | 21.5° |

Hardpoints per slot, as fractions of H; u in wheelbases from the front axle:

| Slot | Nose (t=0.05) | Top @ front axle | Top @ rear axle | Cowl | Screen base u | Roof peak u | Roof / H |
|---|---|---|---|---|---|---|---|
| T2 | 0.445 | 0.665 | 0.770 | 0.610 | −0.02 | 0.47 | 0.975 |
| T3 | 0.440 | 0.690 | 0.880 | 0.665 | +0.01 | 0.50 | 0.985 |
| T4 | 0.455 | 0.675 | 0.790 | 0.630 | −0.08 | 0.35 | 0.965 |
| T5 | 0.460 | 0.660 | 0.830 | 0.655 | +0.10 | 0.44 | 0.955 |
| T6 | 0.515 | 0.690 | 0.800 | 0.665 | +0.02 | 0.33 | 0.935 |

**Signature briefs.** These are starting points, each original. Refine them, but keep three per car and
check every one against section 5 and 8.

- **T2 (track):**
  - Nose: a split-blade nose with a single central air rib, and headlights as two thin vertical slashes at
    the front-arch tips.
  - Wing: a single high wing carried on a **central dorsal fin** running from the roof to the tail (no twin
    pylons).
  - Intakes: flow-through channels cut over the top of the doors into the rear haunches.
- **T3 (wedge):**
  - A single horizontal blade crease at belt height wrapping the whole car.
  - Full-width light bars front and rear with a centre notch.
  - Roof-to-haunch air channels feeding the engine; butterfly doors; no wing.
- **T4 (sports):**
  - Soft muscular surfaces, with the rear arch rising higher than the belt.
  - Stacked twin LED dashes for headlights.
  - A vertical side intake that starts inside the rear arch line; integrated ducktail.
- **T5 (rear-engine):**
  - A flat bonnet *below* the wing tops; rectangular quad-dot headlights (never round).
  - Louvred rear glass over the engine; a fixed wing on two outboard posts with a small gurney.
  - Narrow hips that flare hard at the rear arch.
- **T6 (grand):**
  - A long tapering boat-tail rear; a smooth glass roof with no spine.
  - A full-width front mouth with horizontal vanes.
  - One sweeping crease from the front arch to the rear deck. The car's bulk is read through surface, not
    vents.

**Family DNA** (shared by every Torquelle car, so the lineup reads as one brand):
- the Torquelle mark on the nose centre and tail
- a light signature built from **horizontal LED dashes**
- a thin red accent line in the lower intake
- wheel designs from the Torquelle set (no copies of real rims)

Shape, stance and signatures must still differ car to car (originality ≥ 0.05 side between Torquelle
cars).

**Build order:**
1. T2 and T3: they share the hyper archetype, so build them back to back to keep them distinct.
2. T4, then T6, then T5: the rear-engine car is the hardest to keep away from its reference.
3. Revise T1 last, now that the family exists.

## 8. Archetype envelopes (`reference/archetypes.json`)

`hyper` is the two-reference envelope from section 2. The other three are single-reference envelopes:
the measured value ±8 % for ratios, ±0.06 for u values and clearance, ±3.5° for angles. They are wide
enough for an original car and narrow enough to keep the archetype's character.

What makes each archetype what it is (measured):

| Metric | hyper (A / B) | sports (458-class) | rear (911-class) | grand (Chiron-class) |
|---|---|---|---|---|
| H / L | 0.250 / 0.232 | 0.273 | 0.286 | 0.258 |
| W / H | 1.87 / 2.00 | 1.81 | **1.45** (narrow, tall) | 1.83 |
| Rear / front overhang | 0.77 / 0.73 | 0.70 | **1.00** (engine behind the axle) | **0.95** |
| Front overhang / WB | 0.47 / 0.42 | 0.42 | 0.43 | **0.36** (short nose) |
| Screen base u | −0.03 / +0.02 | **−0.11** (ahead of the axle) | **+0.12** (cab-rearward) | +0.01 |
| Roof peak u | 0.45 / 0.52 | 0.33 | 0.43 | **0.32** |
| Glass / cabin ends u | 1.01 / 1.00 | 1.21 (glass engine cover) | 1.17 (fastback glass) | **0.67** (short cabin, long deck) |
| Screen chord | 19° / 13° | 20° | **26°** (most upright) | 20° |
| Nose top / H | 0.47 / 0.44 | 0.47 | 0.47 | **0.54** (tall, blunt nose) |
| Plan nose (t = 0.05) | 0.58 / 0.83 | 0.69 | 0.74 | **0.56** |
| Plan tail (t = 0.95) | 0.89 / 0.91 | 0.80 | 0.80 | **0.69** (tapering tail) |
| Front / rear wheel D | 1.02 / 1.00 | 1.00 | **0.95** | **0.95** |
| Tumblehome (mid) | 0.58 / 0.63 | 0.59 | 0.71 | 0.70 |

Readings:
- **Sports** is a shorter, slightly taller hypercar with the cabin pulled forward.
- **Rear-engine** is narrow and tall, with equal overhangs, a rearward upright cabin and staggered rims.
- **Grand** has a short blunt nose, a short cabin, a long tapering deck and staggered rims.

Signature elements to **never** reproduce for the new references (same rules as section 5):
- **458-class:**
  - the specific swept headlight shape running back over the arch top
  - triple centre exhausts in a single housing
  - the winglet "moustache" intakes at the front corners
  - the C-shaped side intake line
- **911-class:**
  - round or oval headlights on raised front wings either side of a lower bonnet ("frog-eye")
  - the classic single-arc fastback roofline continuing unbroken into the tail
  - a full-width tail light strip combined with a vertical-slat engine grille
  - the "swan-neck" wing on tall centre posts
- **Chiron-class:**
  - the horseshoe grille
  - the large C-shaped side sweep line
  - a central spine/fin running the length of the roof
  - quad-element headlights in a stacked strip
  - the two-tone split along that sweep line

Originality: run `originality.py` against **all five** references. A car must be ≥ 0.06 side and
≥ 0.045 plan from its own archetype's reference(s), and ≥ 0.05 side from every other reference and
every other Torquelle car.
