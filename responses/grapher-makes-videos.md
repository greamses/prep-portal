# The 3D grapher makes videos

**Status: part 1 is built.** Parts 3 to 5 (film camera, richer surfaces, scenes) have not been started: they are a project of their own, as the note says. Of part 2, the model does appear step by step with the camera of the lesson; the equations typing out are still to do.

In the ring menu, under Screen, there is now a key called "Make a video".

- **Movement:** turn round, build it step by step with the step names on it, run any one slider out and back, or stand still while time runs.
- **Shape:** tall 1080 x 1920, square or wide. **Length:** 5, 10 or 15 seconds, at 30 frames a second.
- The choice plays on a small screen first. The site's address is at the bottom of every clip.
- Every frame is worked out for its own moment, so a slow machine takes longer but its video is as smooth.
- It saves an MP4 (H.264, no sound). A phone that can share files also gets a Share button.
- No library was needed: `js/space/mp4.js` writes the file and `js/space/video.js` does the rest. Both load only when the key is pressed.

Different from the note:

- One picture per frame, drawn larger and shrunk. A pile of only a few pictures left the edges of their shadows showing.
- There is no live recording as a second way. A browser without the video encoder says so.
- Labels are not in the video yet.

Measured on an Intel UHD 600 laptop, 5 seconds: balloon tall 34 s, jellyfish built up tall 39 s, parasol square 26 s. It has not been tried on a real phone, nor sent through WhatsApp or TikTok.

Check: `node --test scripts/check-space.mjs`.
