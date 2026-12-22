# Response: Cartesian Art, duplicate and translate equation drawings

**Status: Done.** Live since 2026-12-22 (commit 58f2fb54).
**Answers:** `corrections/cartesian-art-equation-group-translation.md` (deleted when done)

## What was built
Graph panel → **Duplicate & move** (the arrow-square icon). Tick the lines of a drawing (or **All**), tap its fills on the graph, choose **Duplicate** (keep original) or **Move**, set **Δx / Δy** with sliders **and** exact number boxes (decimals and negatives, e.g. 6.35277). The graph previews the move live. **Play / Pause / Replay** animate it from (0, 0) with the readouts counting along; **Reset** goes back to 0; **Apply** commits once; **Undo / Redo**.

Equations are rewritten, never turned into points (`prep-math/activity/cartesian-art/js/translate.js`):
- `y = f(x)` → `y = f(x − Δx) + Δy`; `x = g(y)` → `x = g(y − Δy) + Δx`; inequalities the same way; anything else `F(x − Δx, y − Δy)`.
- Restrictions `{a ≤ x ≤ b}` get their numbers shifted; point lists and parametric pairs move by (Δx, Δy).
- Fills move with their tap points and windows: colour, cut-outs and holes come along.
- Polar lines (`r = …`) cannot be moved this way and are reported, not silently skipped.

## Tested (browser)
R outline with filled body and open window: Δx = 6.35277 → two identical Rs, both windows open, no equation retyped; undo restores; Δy = −2.5 move works; play + replay then a single Apply adds exactly one copy.
