# The 3D grapher makes videos

**Status: parts 1 and 2 are built.** Parts 3 to 5 (film camera, richer surfaces, scenes) have not been started: they are a project of their own, as the note says.

In the ring menu, under Screen, there is now a key called "Make a video".

- **Movement:** turn round, build it, run any one slider out and back, or stand still while time runs.
- **Build it** is a film of 20 to 60 seconds. The equations of each step are typed out as proper mathematics, and the part each one makes is traced as it is written. It ends on the finished model, its name and its number of parts. Not every equation is shown: the ones too long to read on a phone are left out, and their parts are drawn along with the others.
- **Shape:** tall 1080 x 1920, square or wide. **Length:** a dial, 3 to 20 seconds at 30 frames a second, or 20 to 60 at 24 for Build it.
- Every button is an icon, with its name beside the heading and in its tip.
- The choice plays on a small screen first. The site's address is at the bottom of every clip.
- Every frame is worked out for its own moment, so a slow machine takes longer but its video is as smooth.
- **Sound:** an orchestra plays under every video, another piece each time: six pieces, each in many keys, tempos, tunes and players. It grows as the model grows and arrives when the model is whole. The drawing has sounds of its own: a pencil while an equation is written, a harp when a part begins, bells when it is done. Music and effects can each be turned off, and a dice picks another piece.
- It saves an MP4 (H.264, with AAC sound where the browser can make it). A phone that can share files also gets a Share button.
- The pieces were written with Strudel, which stays in `tools/orchestra` because of its licence (AGPL); the site gets notes, not Strudel. The instruments are recordings from VSCO 2 Community Edition (public domain).
- No library was needed: `js/space/mp4.js` writes the file and `js/space/video.js` does the rest; `js/space/film.js` plans the Build it film. Both load only when the key is pressed.

Different from the note:

- One picture per frame, drawn larger and shrunk. A pile of only a few pictures left the edges of their shadows showing.
- There is no live recording as a second way. A browser without the video encoder says so.
- Labels are not in the video yet.

Measured on an Intel UHD 600 laptop, 5 seconds: balloon tall 34 s, jellyfish built up tall 39 s, parasol square 26 s. It has not been tried on a real phone, nor sent through WhatsApp or TikTok.

Check: `node --test scripts/check-space.mjs`.
