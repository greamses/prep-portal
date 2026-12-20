# Cartesian Art: Show formatted equations as students type

**Observed:** A Graph row is plain text while it has focus. The formatted version appears only after moving out of the row.

**Change:** Keep the text field editable and add a typeset preview beneath or beside it while the row is focused. Update it as the expression becomes valid, without moving the caret, stealing focus, or requiring Enter. While a student types an incomplete expression, avoid flashing a prominent error; let them finish.

**Check:** Type `y = 8 - 2(x + 2)^2 {-4 <= x <= 0}` and `x = 2sin(3pi*y/8-pi/2) {0 <= y <= 8}` on phone and desktop. The formatted maths should appear while the same row is still focused. Editing should remain usable with the on-screen keypad, and graph updates and saved equations should still work.

Delete this note after the fix is verified.
