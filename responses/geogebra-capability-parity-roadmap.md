# Response: GeoGebra-level dynamic mathematics roadmap

**Status: In progress.** Section 2 (sliders, animation, transformations), the roadmap's first priority, is largely built. The rest is tracked below.
**Answers:** `suggestions/geogebra-capability-parity-roadmap.md` (kept: the roadmap is long-running)
**Updated:** 2026-12-25

Legend: ✅ done · 🟡 partial · ⬜ missing. "Where" = the page or file that has it today.

## Built for this roadmap (2026-12-22)
- **Transformations of equation drawings** (Graph → Duplicate & move): slide by (Δx, Δy), **rotate** about any centre by any angle, **reflect** in x = c, y = c, y = x, y = −x or a point, **dilate** from a centre with a signed scale. Each works as a copy or a move, with a live preview, Play/Pause/Replay animation from "not moved", a single Apply, and undo/redo. Equations stay editable (the inverse map is substituted, so explicit, implicit, region and restricted lines all move correctly), and fills move with their holes. Centre and mirror can be typed or tapped on the graph. (`cartesian-art/js/translate.js`, `graph-panel.js`)
- **Slider playback**: modes back-and-forth / loop / once, speed ½×–4×, step back / step on, reset to the value Play started from. Several sliders can play together, and playback adds no undo entries per frame.
- **The 13-equation R acceptance test**: duplicate, slide 6.35277, play the movement, keep the window and the original. See `responses/cartesian-art-equation-group-translation.md`.

## 1. Shared foundation
| Capability | Status | Where / note |
|---|---|---|
| Named numbers, functions, sliders referenced by other lines | 🟡 | Cartesian Art Graph (`a = 2`, `f(x) = …`, "add slider" for an undefined letter). Not shared with Geometry / Algebra Moves / 3D |
| One parser + typesetting across tools | 🟡 | Graph uses `expr.js` + `math-linear.js`; Algebra Moves has its own parser; the box-math input is shared (`utils/components/box-math-input.js`) |
| Cross-tool dependency graph, live recompute | ⬜ | Within Graph only |
| Select / group / duplicate / hide / colour / opacity / undo | 🟡 | Graph rows (style strip, Move bar group selection, fill undo); no named groups or layers yet |
| Graph ↔ table sync | 🟡 | Algebra Moves table of values → Graph (one way) |

## 2. Sliders, animation, transformations (first priority)
| Capability | Status | Where / note |
|---|---|---|
| Sliders: min / max / step, exact value, dragging, slider for an undefined parameter | ✅ | Graph |
| Play / pause / step / speed / once·repeat·ping-pong / reset / several together | ✅ | Graph (new) |
| Angle sliders | 🟡 | DEG/RAD switch; no dedicated angle slider type |
| Trace a moving point / locus | ⬜ | Next |
| Translate / rotate / reflect / dilate a group, copy or move, preview | ✅ | Graph Move bar (new) |
| Transforms of fills, restrictions, holes | ✅ | |
| Composition of transformations | 🟡 | Apply again on the selected copy; no single composed map |
| Transform parameters bound to named sliders | ⬜ | Next |
| Showing the translation vector / ghost outline | 🟡 | Live preview of the result; no vector arrow drawn |

## 3. Graphing and equation art
| Capability | Status | Where / note |
|---|---|---|
| Explicit, implicit, parametric, polar, piecewise, inequalities, restrictions, points, tables | ✅ | Graph |
| Complex numbers, sequences, vectors as objects | ⬜ | |
| Roots, extrema, intercepts, intersections (hover) | ✅ | Graph grey points for the selected line |
| Tangent, normal, gradient at a point, area, arc length, curvature | ⬜ | |
| Viewport: pan, zoom, per-axis stretch, square, first-quadrant | ✅ | |
| Region fill, add (union), cut (subtract), open-boundary diagnostics | ✅ | Graph fill bucket |
| Region intersection, complement | ⬜ | |
| Save / share link / export with fills and transforms | ✅ | |

## 4. 2D geometry constructions
| Capability | Status | Where / note |
|---|---|---|
| Free points, lines, circles, perpendiculars, bisectors, measurements under dragging | ⬜ | Fixed studios exist (Circle Theorems, Pythagoras, Transversals, Polygon Angles); no general construction tool yet |
| Construction protocol / replay, custom tools | ⬜ | |

## 5. CAS, algebra, calculus
| Capability | Status | Where / note |
|---|---|---|
| Student-led steps: solve, expand, factorise, simultaneous, matrices | 🟡 | Algebra Moves |
| Exact CAS (simplify, solve, factor on demand) | ⬜ | |
| Matrices, derivatives, integrals (numeric) | 🟡 | Site calculator |
| Limits, series, differential equations, vector fields | ⬜ | |

## 6. Probability, statistics, spreadsheet
| Capability | Status | Where / note |
|---|---|---|
| Descriptive statistics, charts | 🟡 | Statistics Workbook (worked chapters) |
| Spreadsheet with formulas, CSV, linked plots | ⬜ | |
| Distributions, simulation, tests | 🟡 | Workbook probability chapters; no interactive calculator |

## 7. 3D mathematics
| Capability | Status | Where / note |
|---|---|---|
| 3D solids, nets, surface area and volume | 🟡 | Surface Area activity |
| 3D graphing (surfaces, planes, lines), 3D transforms | 🟡 | [Graph → 3D](3d-equation-grapher.md) supports parametric surfaces, height graphs and nested transforms. [Labels, undo and a presentation mode](3d-graph-live-math-editor.md) are in. Dedicated line and plane constructions remain open. |

## 8. Classroom, authoring, interoperability
| Capability | Status | Where / note |
|---|---|---|
| Interactive worksheets, tasks, hints, answer checking | 🟡 | Workbooks, Activities, Exam Maker |
| Live class sessions | 🟡 | Algebra Moves live lessons (`utils/live/`) |
| Several saved canvases per tool | ✅ | `utils/components/canvas-shelf.js` (Graph, Algebra Moves, Graph Predictor) |
| Share links, PNG export, print | ✅ | Cartesian Art |
| GeoGebra file import / embed | ⬜ | Licensing to check first, as the roadmap says |

## Suggested next steps (in roadmap order)
1. **Trace and locus** for a point driven by a slider, plus **transform parameters as named sliders** (finishes section 2).
2. **Tangent / normal / area under a curve** tools on the selected Graph line, and **region intersection / complement** (section 3).
3. A **general 2D construction canvas** sharing Graph's parser and object model (section 4); this is where the shared dependency model should start.
