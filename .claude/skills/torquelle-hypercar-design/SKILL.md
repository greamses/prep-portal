---
name: torquelle-hypercar-design
description: Design and build original mid-engine hypercars for the Torquelle game (Blender bpy -> Godot glb) with the proportions of the best track cars and wedge GTs, without replicating any real car. Use whenever designing, modelling, reviewing or fixing a Torquelle car body (new cars, T1 revisions, replacing the licensed cars), or when someone asks why a car "looks wrong". Contains a measured proportion envelope, the construction math, signature-element rules, a validator and an originality check.
---

# Torquelle hypercar design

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

### Diagnosis of the current T1 (validator output, `reference/validation_report.txt`)

13 metrics are out of the envelope. The T1 reads as "sporty coupé" rather than hypercar because:
- **Cabin too far back and too short:** screen base u = 0.14 (should be ≈ 0), glass ends at u = 0.71
  (should be ≈ 1.0).
- **Screen too upright:** chord 29° (should be 13–22°).
- **Nose too high and blunt:** nose top 0.53 H (should be 0.42–0.48), plan 0.88 (should be ≤ 0.85).
- **Front overhang too short:** 0.39 WB (should be ≥ 0.40). Rear/front ratio 0.86 (should be ≤ 0.82).
- **Wheels stick out:** track 0.81–0.83 of W (should be ≤ 0.80).
- **Staggered rims:** front 0.95 of rear diameter (should be 0.97–1.03).

A T1 revision should move the screen base forward ~0.37 m, lay the screen down ~10°, lower and taper
the nose, widen the arches, and match the rims.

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
6. **Originality:**
   `python3 scripts/originality.py out/measured_car.json reference/measured_senna.json reference/measured_countach.json`.
   The references differ from each other by side 0.092, plan 0.077 (normalised RMS).
   A new car must be **≥ 0.06 side AND ≥ 0.045 plan from each reference**, and **≥ 0.05 side from
   every other Torquelle car** (family resemblance yes, clones no). Current T1: 0.095 / 0.088 vs A,
   0.147 / 0.051 vs B.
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
- [ ] Narrow teardrop canopy (greenhouse 0.74–0.89 W, tumblehome 0.56–0.72)
- [ ] `validate_design.py`: 0 outside (or documented)
- [ ] `originality.py`: ≥ 0.06 side and ≥ 0.045 plan from both references
- [ ] Signature list of 3 original elements; none from section 5
- [ ] Game model baked, re-measured, metrics unchanged
