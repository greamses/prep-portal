# Cartesian Art: Duplicate and translate equation drawings

## Problem
The existing Transform arrows move coordinate-based shapes, not the curves and fills created in Graph. For Merry Christmas equation art, moving a copy of the R currently requires rewriting all 13 equations and their restrictions by hand.

## Requested correction
Add **Duplicate & Translate** to Graph for a selected equation drawing (a group of equations, or a filled region together with its boundary equations). Allow numeric horizontal and vertical displacement (Δx, Δy), including decimals and negative values. Provide two interactive sliders (Δx horizontal, Δy vertical) with a live graph preview as the learner drags. Pair each slider with a synchronized editable number field for precise decimal values such as 6.35277. Include a Reset to zero action and an Apply button to commit the preview. Add **Play / Pause / Replay** controls to animate the complete translation from (0,0) to the chosen (Δx, Δy), with the sliders and numeric displacement readouts updating throughout. Keep the original visible during a duplicate animation. The filled copy, including any holes, must move with its equations. Replay must not create additional copies, and Apply commits the final state only once. Keep the original intact when duplicating, and allow moving the selection without duplication as well.

- Translate the equations and their restrictions consistently. For y = f(x), the shifted curve is y = f(x − Δx) + Δy; for x = g(y), it is x = g(y − Δy) + Δx. Shift any relevant domain/range limits with the variables.
- Carry along the selected fill, including its cutouts and colour. Do not convert the drawing to coordinates or require the learner to fill it again.
- Preserve editable equations, support undo/redo, and include translated groups and fills in save/share/export.

## Acceptance test
Use the 13-equation R with a filled body and an unfilled inner window. Duplicate and translate it by Δx = 6.35277, Δy = 0. Both Rs should be visible with the same shape, scale, colour and open inner window, and the user should not need to rewrite any equation. Verify that a negative or nonzero vertical displacement works too, and that undo restores the original state.
