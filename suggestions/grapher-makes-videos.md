# The 3D grapher makes videos, up to cinematic films

A suggestion only. Do not build it until Daniel asks.

## The idea

A learner builds a model from equations in Cartesian Art 3D, then turns it into a
video to share. First a simple clip. Later a cinematic one: the kind of short film
that does well on X and TikTok, with a real camera, blurred background, haze and
several scenes, still made only from equations.

## What has been tried

- **From the grapher itself:** the butterfly film (54 s). A script drew each frame of the
  gallery model and the frames were joined with music. So the grapher can already draw a
  film's frames. It has no way to record them.
- **Outside the grapher:** an 8-second bacterium film and pictures for "One Minute as a Seed".
  These use a separate renderer, one shader where every surface is a formula. The grapher
  cannot make this look today.

## Build it in this order

1. **Make video button.** Records the model while time runs or a slider moves, and saves the
   clip. Tall (1080 x 1920) by default, with prepportal.com.ng small at the bottom. This is the
   most useful part: every clip shared carries the site's name.
2. **Equations typing out** while the model appears step by step, like the butterfly film.
   The lesson steps and their saved views already give the order and the camera.
3. **Film camera.** Perspective (the grapher's camera is flat, orthographic), focus blur and haze.
   Used only while making a video, never while editing.
4. **Richer surfaces:** light passing through skin, leaves and jelly, wet shine, dust in the light.
5. **Scenes.** A short timeline: several models or views in a row, with captions and a sound.

Steps 3 to 5 are a small film studio on top of the grapher, so treat them as a separate project.

## How to do it

- **Do not record the screen live.** Draw one frame at a time at an exact time `t`, then pass it to
  the browser's own video encoder (WebCodecs `VideoEncoder`). A slow machine then takes longer but
  the video is still smooth. The encoder gives raw video, so an MP4 or WebM writer is needed too.
- Where WebCodecs is missing, fall back to `canvas.captureStream()` with `MediaRecorder`. That one
  is live, so lower the quality for it.
- `t` and every slider must be set by the recorder, not by the clock, while it records.
- Reuse the renderer's build-up of several passes for clean frames.
- Show progress and a Cancel button. Say plainly if the browser cannot do it.
- Load the video code only when the button is pressed, so the page stays light.
- Follow `DESIGN.md` for the button and the panel.

## Testing on a small laptop

Daniel's laptop is small. That should not block this, because the frames do not need to be drawn live.

- Add a **Preview** size (360 x 640, 12 frames a second, first 3 seconds) and check movement with that.
- Check quality with **one still frame** at full size before drawing a whole video.
- Draw the full video once, at the end, and let it run in the background.
- For a guide: with no graphics card, on a 4-core cloud machine, a full-size bacterium frame took
  about 9 seconds and a preview frame about 1 second. A small laptop may be slower.
- Heavy films can be drawn by Claude in a cloud session, so the laptop only plays the result.
- Test the button itself on a real phone. Nothing here has been tried on one yet.

## Done when

- A gallery model with movement (the watch, or the jellyfish once it is merged) saves a 10-second clip
  that plays in WhatsApp and TikTok.
- Making a video does not slow down normal drawing.
- A cheap phone either finishes the clip or says clearly that it cannot.

When this is built and tested, delete this file only, and keep the folder.
