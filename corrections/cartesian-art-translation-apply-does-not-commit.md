# Cartesian Art: equation translation previews but Apply did not commit

Observed on the live PrepPortal site in desktop Chrome, 22 December 2026.

## Reproduction
1. Load the 13 restricted equations forming the Christmas card R, with native Graph fill and the inner window unfilled.
2. In Graph, open **Duplicate and move a drawing**; select exactly the 13 equation rows and tap the original red body. The counter reads **13 lines, 1 fill**.
3. In Duplicate mode enter Δx = 6.35277, Δy = 0. The second red R appears, retaining its hole. Play also animates it correctly.
4. Click the green Apply checkmark. The equation row count remains 13, the displacement stays 6.35277, and the status does not confirm a committed copy. Closing the move panel removes the preview; only the original R remains.
5. Repeated with fresh offset entry without playing and with keyboard Enter on the Apply button; same result.

## Expected
Apply commits once: 26 nonempty equation rows and an independent second fill, with both Rs still visible after closing the panel, retaining their windows. Offset should reset to zero, status should confirm the move, and undo should remove only the duplicate.

The translation preview and animation are functioning; investigate the Apply/commit path and verify the actual row count after clicking Apply, not just the preview. No cause has been established.
