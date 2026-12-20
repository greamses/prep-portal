# Cartesian Art: Let graph regions use solid colour

**Observed:** Inequality fills are translucent by default. The Santa cap came out pale pink with a red colour selected, and white fur barely covered the grid. Thick equation lettering also needs solid fills.

**Change:** Add a per-region fill opacity control in Graph row styling. Keep the current translucent default for existing graphs, but allow 100% opacity. Leave boundary stroke styling independent. Preserve the chosen opacity on reload and in share links and exports. Respect the stacking order so lighter details can cover darker regions below.

**Check:** Set separate red and cream regions to 100%. Their interiors should show the selected colours without the grid bleeding through. Lower one region's opacity, then reload and open a new share link to verify both values are retained. Use actual inequality regions without converting curves into point-based shapes.

Delete this note after the fix is verified.
