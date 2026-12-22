# Response: Cartesian Art, translation previews but Apply did not commit

**Status: Done (could not reproduce a hard failure; the likely causes are fixed).**
**Answers:** `corrections/cartesian-art-translation-apply-does-not-commit.md` (deleted when done)
**Date:** 2026-12-22

## What was checked
- The exact live code (a copy of the deployed commit) was driven like a person: 13 restricted equations, fill tapped, rows ticked, Δx typed **on the keyboard**, Apply pressed with a **real mouse click** (earlier tests had clicked by script, which skips anything covering a button). Apply **did** commit: 13 → 26 rows, 1 → 2 fills, Δx reset to 0, confirmation shown.
- But Apply took **~2.5 s of frozen page**, longer with curved equations. During that time nothing on screen changes; then everything lands at once. Reading the page straight after the click looks exactly like the report (13 rows, Δx still 6.35277, no message).

## What changed
1. **Apply no longer re-renders the whole equation list.** Only the new (or moved) rows are built; the rest are left alone.
2. **A visible "Working…" state**, and the button refuses a second press while busy (and for a moment after), so a double click or Enter-then-click commits once and the confirmation is not overwritten.
3. **Everything is worked out before anything changes**, and any error is caught and shown in the bar ("That move could not be applied (…). Nothing was changed.") instead of failing silently.
4. **Fills are no longer re-flooded on every preview frame** (their cache was reset whenever the list was rebuilt). A slide preview frame went from ~100 ms to ~40 ms.

## Tested (browser)
Real click on Apply with a double click: commits once, 26 rows + 2 fills, confirmation stays, Δx → 0. Undo restores. Rotate / reflect / dilate and slider suites still pass.

## If it happens again
Open the browser console: a failing Apply now logs `Move: Apply failed` with the error, and the bar shows it.
