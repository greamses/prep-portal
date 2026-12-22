# Response: Cartesian Art, Apply hit target + transformed region fidelity

**Status: Done.** Both parts fixed and tested in a browser at 1363×936.
**Answers:** `corrections/cartesian-art-transform-apply-hit-testing-and-fill.md` (deleted when done)
**Date:** 2026-12-22

## 1. The closed menu was catching clicks on Apply
Cause: the right-hand menu (`#ca-menu`) hides its items with `pointer-events: none`, but its own box still stretched down over them and took the clicks. Fix (`style.css`): the menu box lets clicks through; only its toggle, and the items once opened, take the pointer.
Tested: the Graph panel dragged under the closed menu (their boxes overlap, as in the report): clicks at the left, centre and right of Apply all reach Apply. The menu still opens and its items still work.

## 2. Rotate / reflect / dilate: gapped outline, lost fill
Cause: the moved lines were written as the inverse map substituted into the equation, e.g. `(-x) = 5.5986 + …`. That is correct, but the grapher can only trace such a line as an *implicit* curve, on a coarse grid that breaks up wherever a `{restriction}` cuts it. A letter made of short restricted pieces came out gapped, and the fill then flooded out through the gaps and disappeared.

Fix (`translate.js` → `moveExact`):
- **Reflections, dilations and quarter turns** (maps that only scale or swap the axes) are solved back into `y = …` / `x = …` form, with restriction bounds worked out as numbers: reflect in x = 0 turns `y = 8 − 2(x + 2)^2 {−4 ≤ x ≤ 0}` into `y = 8 − 2(−x + 2)^2 {0 ≤ x ≤ 4}`; dilate ×0.5 gives `y = 0.5(8 − 2((2x) + 2)^2) {−2 ≤ x ≤ 0}`.
- **Any other angle**: a restricted line becomes a **parametric curve**, the point (t, f(t)) carried through the rotation, with t over the restriction, so it draws continuously and exactly.
- Unrestricted lines at odd angles stay implicit (they have no cut ends to break up).
- Fixed a bracket bug found on the way: reflecting `y = x^2` gave `y = -x^2`; now `y = (-x)^2`.

## Tested
- Numerically: 6 line types × 8 moves (rotations 90° and 37° about a point, reflections in x = 0, y = 1, y = x, a point, dilations ×0.5 and ×−2 about a point): points of each original line, carried by the map, lie on the new line (worst error ~10⁻⁸).
- In the browser on an R-like outline with a curved top, filled body and open window, Move (no copy), Apply clicked at its centre, panel closed: rotate 90°, rotate 37° about (1, 2), reflect in x = 0, dilate ×0.5, dilate ×−1.5. Each time the body stays filled, the window stays open, the part under the curve stays filled, and Undo restores the original. Duplicate + rotate 90° keeps the original and adds a filled copy with an open window.
- Not yet tested: phone layout and PNG export of a transformed drawing (the export uses the same graph layer as the screen).
