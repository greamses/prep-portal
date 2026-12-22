# Cartesian Art: Apply hit target + transformed region fidelity

Tested live production 2026-12-22, Chrome 1363×936 CSS viewport, after the translation update. Translation itself is verified: 13 restricted equation rows + one red R with an open window, Duplicate + Δx 6.35277 + Δy 0 + Play + Apply gives 26 nonempty rows and two red Rs; both remain after closing the Graph dock. Undo returns to 13 and Redo to 26.

## 1. Invisible closed menu intercepts Apply
In Graph → Duplicate & move, after selecting the 13 lines and fill and entering the exact shift, green Apply’s rectangle was x=1286–1330, y=393–425. A real click at its center (1308,410) did nothing even after waiting. DOM hit-testing showed that #ca-menu (rect x=1305–1351, y=88–494) was on top: left ~19px of the button hit #eq-move-apply; center/right hit #ca-menu despite the menu being closed. Clicking (1297,410) immediately committed. The new Working/confirmation logic works when the event actually reaches Apply.
- Keep the closed menu’s invisible container/children from intercepting pointer events outside the visible toggle; ensure opened menu behaves normally.
- Acceptance: real center clicks on Apply and other underlying Graph controls work in desktop, tablet and phone layouts. Test with the dock open, the menu closed, and a scrolled equation list.

## 2. Rotate, reflect and dilate: correct preview, broken committed result
Using the same two red Rs, select only all 13 original R equations and its fill; use Move (no copy). Each operation previewed beautifully but the committed result was not faithful:
- Rotate 90° around (0,0): preview was red rotated R with its open window; after Apply and “Rotated. Undo puts it back.” the outline was broken into visibly gapped segments and red fill entirely disappeared. Example transformed first row begins `(-x)=5.5986+0.2001*(y-0.0088)…`.
- Undo; Reflect in x=0: preview was a filled left-facing R to the left of the y-axis, window open; after Apply and “Reflected” an unfilled, largely original/right-facing outline appeared instead.
- Undo; Dilate k=0.5 around (0,0): preview was a filled half-size R; after Apply and closing the move panel the smaller outline had gaps and no fill. First row begins `(2y)=5.5986+0.2001*(2x-0.0088)…`.
- Undo restored the pair; the unselected R remained unchanged throughout.

Investigate rendering of transformed explicit lhs expressions (e.g. -x, 2y), transformed restrictions, and the fill mask/rebuild pipeline. Consider preserving exact explicit forms for axis-aligned maps and ensuring general rotated restrictions render continuously; avoid coordinate point-entry workarounds.

Acceptance: on the actual 13-curve R test, apply each transform, close the panel then compare to the preview. Correct position, continuous boundaries, preserved fill and transparent window, editable equations, original unaffected for Duplicate, and Undo/Redo remain correct. Repeat on mobile and export. Test arbitrary angles as well as 90° and negative dilation. Do not mark done solely because the preview looks correct.
