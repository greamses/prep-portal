# What made things look real, and what broke

- **Measure, then shape.** Real proportions first (bone lengths, widths), detail second. Wrong proportions cannot be hidden by texture.
- **Hands:** bones in the back of the hand, webbing starting a third of the way down each finger, slight bends that increase towards the little finger, curved nails set into the skin with a pale edge, short uneven creases at joints. Straight tubes look like wooden posts. Big joints look skeletal; keep them subtle.
- **Skin:** weak, broad shine. A strong highlight makes metal. Let red light wrap further round the shadow edge than green and blue. Darken knuckles, lighten the palm side. Skin lines very fine: too deep looks like cracked mud.
- **Veins and tendons:** blend them deep into the surface. On top they look like worms.
- **Things must touch.** Rest objects in the ground with contact shadow; anything floating breaks the picture.
- **Regular patterns look fake.** Rotate noise in space, or you see wood-grain rings where a surface runs along the noise grid. Stretched low-detail noise shows as square pixels.
- **Dark scenes** need a coloured edge light so shapes can be read on a phone. "Dark" should still show the outline.
- **Depth blur** hides a cheap background and tells people where to look. Keep the main object inside the sharp zone.
- **Dust** in the light gives scale.
- **Sound:** phone speakers lose anything under about 150 Hz, so give heartbeats and thuds some higher tone. Leave real silences before scares. Level to about -15 LUFS. Let the main tune come back broken at the end.
- **Long renders:** containers restart. Skip finished frames, write to a temporary name first, and check that no frame is missing before joining.
- **Check every few frames of anything that spins.** The seed looked right in stills, then vanished or turned into a blue bubble when it tumbled end-on to the camera. Cause: bending the shape (`q.y += k*x*x`) made far distances too large, so rays jumped through it. Clamp the bend to the size of the object and multiply the distance by a smaller number.
- **Glow and blur:** sampling bright points in a fixed pattern draws dots around shiny things. Take glow from shrunken copies of the picture, and never average distances at edges.
- **Outer balls:** wrap each detailed object in a rough ball test. It is faster and stops ghost shapes far from the object.
