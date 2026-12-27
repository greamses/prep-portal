# Make a video: the butterfly look, both shapes, and close-ups

Daniel asked for this. The grapher already makes videos ("Make a video", see
`responses/grapher-makes-videos.md`). This note says how "Build it" should look, and adds two
things it cannot do yet. Do not deploy unless Daniel asks.

The model to copy is `butterfly-video/butterfly-typing.mp4` (54 s, with sound; a 720 x 1280 copy).
It was drawn by a script from the gallery butterfly, outside the grapher.

- `butterfly-video/tall-moments.jpg`: six moments, at 2.6, 8.3, 17.8, 32.6, 41 and 46 s.
- `butterfly-video/wide-sketch.jpg`: a sketch of the same look, wide. Pasted together from
  frames to show the layout only; no wide video has been made.

## 1. The look

Sizes are for a tall picture 720 wide and 1280 high.

| Part | Where | How |
| --- | --- | --- |
| Name | top 58 | "Prep Portal", 24, bold serif, #8d8478, centred |
| Equation list | 60 to 370 | five rows, each 58 high with a gap of 4, 20 in from each side |
| Row | | #efecf2; number, a dot in the part's own colour, then the equation as set mathematics |
| Row being typed | | #d6e6f8, a bar in the part's colour on the left, a thin blue cursor |
| Model | 380 to 1280 | paper #fffef9, axes and floor grid showing |
| Caption | 28 from the bottom | one short line, 31, bold serif, on a pale rounded plate |

How it moves:

- The list is the grapher's own list. It scrolls up a row at a time, so the row being typed is
  always in view. A long equation slides left as it is typed and is **never left out**. Today
  "Build it" leaves out equations too long to read on a phone.
- When a row is finished, its part fades in over 4 frames.
- A slider row moves its number while the model moves with it ("One number folds the wings").
- Captions say what a part is, in plain words: "One wing", "Six legs", "One petal, 13 times".
- Typing ends at about 33 s. The list then runs back to the top while the finished model turns,
  a slider runs, the camera goes in close, and the last caption is prepportal.com.ng.

**Wide, 1920 x 1080:** list on the left, about 40% of the width, ten rows; model and caption on
the right. Do not crop the tall one: lay it out again.

## 2. Save both shapes

Daniel wants every video in 9:16 and 16:9. Add a "Tall and wide" choice that makes both from one
press, one after the other, and saves two files with the shape in the name. It takes about twice as long,
so show which one is being made. Plan each shape separately (`planFilm` already takes w and h).

## 3. Zoom in to inner features

The camera (`camera()` in `model.js`) always looks at the z axis: a view has `z` but no x or y.
Zooming therefore closes in on the middle, and a small part to one side slides out of the picture.

1. **A point to look at.** Add x and y to the view, 0 by default so that saved models do not change.
   The zoom sets it (below), so it reaches an eye, a gear or a single hair.
   **Wheel zooms, drag inspects** (Daniel's words):
   - The wheel or a pinch zooms towards the part under the pointer, not towards the middle.
   - Dragging turns the model around the point being looked at, so a part that has been zoomed in on
     stays in the picture while it is seen from every side.
   - Drag less far per turn as the zoom grows, so that close up it moves gently.
   - Double-click (or double-tap) goes back to the whole model. No button for it.
2. **Seeing inside.** Either fade the outer parts (each step or part gets an "outside" mark), or cut
   the model open with a plane that a slider moves. The cut also shows that surfaces are hollow, so
   start with fading.
3. **Finer drawing up close.** Draw only the parts in view, more finely as the zoom grows. Otherwise
   curves show flat edges. The zoom stops at 10 today; raise it only once this works.
4. **In a video:** a "Close-up" movement. Pick a part; the camera starts on the whole model, goes in,
   holds for 2 s with the part's name and equation, and comes back.

Good first tests: the pocket watch (gears behind the dial) and the butterfly (hairs on the body).

## Check

- Tall and wide of the butterfly, side by side with the pictures here.
- All 25 rows of the butterfly appear, none left out.
- A saved model from before opens looking exactly the same.
- A part away from the middle stays in the picture all the way in.
