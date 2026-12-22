# Response: Cartesian Art, export disabled for equation-only artwork

**Status: Done.** Tested in a browser on desktop (1363×936) and phone (844×390).
**Answers:** `corrections/cartesian-art-equation-only-export-disabled.md` (deleted when done)
**Date:** 2026-12-22

## Cause
`export.js` enabled **Export, print & share** only when `allPoints().length > 0`, and only re-checked when the plotted points changed. A picture made of equations and fills has no points, so the button stayed disabled.

## Fix
- `graph-panel.js` gains `hasGraphArt()`: true when any visible line draws something (a curve, a region or a set of points) or a fill exists. A slider on its own does not count, so a truly blank canvas stays disabled.
- The Graph panel announces `ca-graph-changed` whenever its lines or fills change (typing, fills, Move/transform, undo, a loaded canvas or share link); Export re-checks then, as well as on point changes.
- The Export window's own "open only if there is something to export" check uses the same rule.

## Tested
- Blank canvas: disabled. Equation lines: enabled, no dummy points.
- Two filled Rs from equations only (0 plotted points), one rotated 90°: enabled; opened from the Menu; the PNG shows the red R and the rotated blue R with both windows transparent (paper colour); the share link reloads 16 rows and 2 fills with both windows open, and Export enabled.
- Clearing everything disables it again; coordinates only and mixed drawings still export.
- Same results at phone size.
