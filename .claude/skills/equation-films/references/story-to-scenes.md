# From any idea to scenes

## 1. Find the story (before any maths)
Fill these in with the user's idea:
- **Who is speaking?** Give the object a voice: a seed, a raindrop, a coin, a tooth.
- **What does it want?** One plain wish.
- **What stands in the way?** Something that can be seen.
- **What changes it?** The moment it cannot go back from.
- **What question is left at the end?** This is what brings people to the next part.

Shape for 60 seconds: 0-6 who and where, 6-15 the loss or leaving, 15-30 alone, and a threat, 30-42 the change, 42-51 the hardest push, 51-55 joy, 55-60 the question.

## 2. Write the narration as one piece
Write it as full sentences that lead into each other, then read it from top to bottom. Separate fragments ("She had to." "Don't move.") look strong in a table and feel choppy in the film; the first user said exactly that. Allow about 13 letters and spaces per second for a slow whispery voice, about 15 for others, and leave at least one real silence.

## 3. Turn each sentence into a shot
| Ask | Example, raindrop |
|---|---|
| What single thing do we look at? | the drop |
| What does it do in this shot? | grows and hangs lower |
| Where is the camera, and does it move in or out? | moves slowly closer |
| What is sharp, what is blurred? | drop sharp, lake blurred |
| Where does the light come from? | low sun behind |

One thing, one action, one camera move per shot. Mix wide and close.

## 4. Turn things into shapes
| To make | Start from |
|---|---|
| fruit, body, stone, seed | `egg`, plus noise for bumps |
| stem, limb, finger, wire | `rod`, joined with `smin` |
| leaf, wing, petal, cloth | a thin slab whose width follows a curve, then bent |
| drop, bubble, glass | `ball` stretched near the top, material 4 |
| ground, water, wall | height against a plane, plus noise or waves |
| many of something | a short loop with a different size and turn for each |
| crack or opening | cut one shape out of another with `max(a,-b)` |

Give each object its own material number and look. Put everything that changes in `P`, so shots can drive it.

## 5. Check before the long render
- a still from each shot, then every sixth frame of anything that moves fast or spins
- the main thing is sharp, does not float, and can be recognised at phone size
- the words fit the time (`narrate.py` says when they do not)
