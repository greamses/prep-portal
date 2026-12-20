# Cartesian Art: Hide point markers without hiding the finished artwork

**Observed:** In Save & share, turning off **Outline & points** hid the painted shapes and fills as well. There was no way in that view to keep the finished illustration while hiding just the dots and labels.

**Change:** Add a separate **Show points and labels** option, independent of outlines and fills. Turning it off should remove point markers and coordinate labels only. Keep plotted equation curves, shape outlines, and painted region fills. Apply the option to the finished-board view and any artwork exports that use this setting; do not delete coordinates or change the editable shapes.

**Check:** Paint a closed shape with visible vertices and coordinate labels. On the final board and in an export, turn points and labels off: the same outline and fill should remain with no dots or labels. Turn the option back on and verify that the original points still appear.

Delete this note after the fix is verified.
