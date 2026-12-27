# Make a video: the butterfly look, both shapes, and close-ups

**Status: parts 1, 2, 3.1, 3.2 and 3.4 are built. 3.3 (finer drawing up close) is not started.**

- **The look.** "Build it" now has the numbered list, five rows tall and nine wide, set out again for each shape. The list scrolls, a long equation slides while it is typed, and **no equation is left out**: Real Santa's film shows all 99 of its rows. A finished row's part fades in over 4 frames. A slider's row runs its number while the model moves.
- **Rows.** A function is shown just before the first part that uses it, a mirror or a repeat of a group has its own row, and an equation used twice is typed once. The butterfly comes to 23 rows, not 25, for that reason.
- **The end.** The list runs back to its top, a slider runs, the camera goes in close, and the last caption is prepportal.com.ng. The music arrives with that last caption.
- **Left out on purpose:** the coloured bar at the left of the row being typed. Daniel does not want bars at the left edge anywhere on the site. The blue ground and the dot mark the row.
- **Both shapes.** "Tall and wide" makes two files from one press, with the shape in each name and the same music.
- **The camera.** `camera()` takes `x`, `y` and `rise`, all 0 by default (`rise` is added to `z`, which stays the middle of the model, so the sunlight does not move with the reader). The wheel or a pinch goes to the part under the pointer, dragging turns around it, more gently close up, and a double-click or double-tap goes back. `pick.js` finds the part from its equations, so it also works without WebGL.
- **Close-up.** Zoom in on something, open "Make a video", and "Close-up" is there: from the whole model into that place, 2 s with the part's name and equation, and back.
- **Seeing inside.** The human eye (`js/space/eye.js`) opens as the reader zooms in, and closes on the way out. Any model can do it: `follow: { c: { zoom: [1.05, 1.6], shut: [1, 0, 0] } }` ties the slider `c` to the zoom (`shut` is the side from which it stays closed), and films follow it too. A fourth number in `views` is the zoom of a step.
- **Looking around.** A label with `about` (words to read), `near` (zoom) and `from` ([yaw, pitch]) takes the reader to its place when it is tapped, with arrows to the next one.
- **Rooms, not cuts.** Daniel finds walking about inside better than a cut, so zooming into the eye or the cell now goes in through the pupil or the membrane (`js/space/room.js`: a camera with perspective, a lamp the reader carries, walls that stop them). "Go inside" is also a movement for videos. Solid things (tooth, kidney, volcano, Earth) still open.
- **The cross section is a switch.** It no longer opens by zooming: a button turns it on, and it stays off otherwise. Zooming in goes into the rooms. A "Build it" film of a solid model shows the inside only if the cut is on when the film is made.
