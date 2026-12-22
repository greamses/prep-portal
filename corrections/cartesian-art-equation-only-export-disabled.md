# Cartesian Art: export disabled for equation-only artwork

Live Chrome retest 2026-12-22: translation by 6.35277, rotation by 90° and 37°, reflection in x=0, and dilation by 0.5 all successfully preserve the filled 13-equation R and its open window. Apply centre works, Undo restores. The original regression is fixed.

One remaining issue: after closing Graph and opening Menu, **Export, print & share** is disabled on a fully rendered equation-only artwork. No coordinates were entered, as intended. A read-only DOM check confirmed the button really is disabled. The current `prep-math/activity/cartesian-art/js/export.js` sets `openBtn.disabled = allPoints().length === 0` (around line 327). An equation drawing has zero coordinate points, even with 26 valid equations and two native fills.

Please allow export whenever there is renderable graph artwork, not just plotted points; refresh availability when equation rows, graph fills, transformations or canvas state change. Keep it disabled for a truly blank canvas. Avoid requiring dummy coordinates.

Acceptance: start an equation-only canvas with two filled Rs, transform one, close Graph, open Menu, and export PNG/share link. PNG shows both fills, correct transformed position and transparent windows; no dummy points. Reload share link and compare. Verify coordinate-only and mixed drawings still export and empty canvas is disabled. Verify on mobile as well. No application code changed in this report.
