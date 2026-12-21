# Cartesian Art: Fill and subtract regions made from equations

## Why
In the equation-art lesson, 13 restricted equations form the outside of an R and its inner window. The outline looks closed, but Paint does not fill it directly. The current workaround samples coordinates from the curves, pastes them into Coordinates, and uses **Close loop** before painting. Learners should be able to finish the artwork without switching from equations to points.

## Suggested behaviour
- **Fill closed region:** Let the learner select or tap a bounded region made by one equation or by several equation segments that meet. Preview the region and apply a chosen colour directly on the graph. Keep the original equations editable. If the boundary is open, explain why the fill cannot be applied instead of spilling into the unbounded graph.
- **Subtract region:** Let the learner select a base region **A**, then a cutter region **B**. Preview and apply **A − B**: keep the parts of A outside B and leave the overlap unfilled. A cutter wholly inside A creates a hole, as in the R. If they overlap only partly, remove only the shared area. Do not delete the source equations.

## Acceptance checks
1. A closed region made from restricted straight and quadratic equations fills without entering or pasting coordinates.
2. Subtracting the inner loop of the R leaves a transparent window, including in the exported artwork.
3. With two partially overlapping regions, subtraction removes only the overlap from the selected base. Non-overlapping regions leave the base unchanged.
4. An open boundary is not fillable, and undo restores the previous result.
