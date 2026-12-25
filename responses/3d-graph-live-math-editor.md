# 3D graph: live maths editor, labels and presentation mode

**Status — In progress, 2026-12-25.** All three parts are built. Two things stay open: a check on a real Android phone, and selecting part of a line (today Ctrl+A selects the whole line).

## 1. Live editable maths

- Every line in the 3D graph is typed into as it is drawn: fractions, roots, powers, Greek letters, trig, |x|, named functions, ranges and positions. It is the 2D graph's own field, so the two behave alike.
- The picture follows each valid change. A half-typed line keeps the last picture and shows a quiet message under the line.
- **Undo and redo** are in the panel's head and on Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z. A burst of typing is one step. Undo lasts until the page is closed.
- Ctrl+A takes the whole line, then the next key replaces it. Copy and cut take the line. This works in the 2D graph too.
- The line being typed is kept in sight. Otherwise the list stays where it was scrolled.

## 2. Labels

- The tag key adds a label to the graph; the tag inside a row labels that part. Surfaces and groups can be renamed and duplicated, and a copy takes its labels with it.
- A label can hold words, maths, the maths' live value, and its coordinates. Its point is typed as x, y and z, and may use the sliders.
- A label on a part follows it through its move, turn, size and groups. It always faces the reader.
- Drag a label off its point and a line ties the two together. Size, colour, the line, and hiding behind surfaces are set in its row.
- Down the right side, one key shows or hides all labels, and the axes key goes from numbered axes, to axes without numbers, to none.

## 3. Presentation

The camera key hides the site's bars and the other keys. The graph, the equation panel and the labels stay. The same key, faint in the corner, brings everything back.

## Tested

In Chrome on a PC, on the pages as they are in this branch:

- typed a sphere into three lines with trig and π;
- edited, undid and redid by key and button; left a line half typed;
- a label with words, 3/4 and its value 0.75; dragged it, moved its part, turned the camera, reloaded, duplicated;
- a label inside a cone hides, and shows when moved above it;
- presentation on and off, at desktop and phone size;
- the existing 3D checks (`scripts/check-space.mjs`, `scripts/check-space-browser.mjs`) with and without WebGL.

## Open

- A real Android phone: only a phone-sized window has been tried.
- Selecting part of a line with the mouse or Shift+arrows.
- Automatic length and angle measurements. A label's value can be typed as a formula of the sliders, such as $\sqrt{r^2+h^2}$, but nothing measures the model by itself.
