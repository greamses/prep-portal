# The teachers' faces

`utils/components/faces/` holds one picture per voice and a strip of 13 pictures of the head turning.
They are pictures of MakeHuman 3D heads. The heads, skins, hair and clothes used are **CC0**
(`makehuman_system_assets_cc0.zip` and the target files released as CC0 in September 2020).
No MakeHuman program code is used. The glasses are our own shapes. Do not add files from the
`_ccby` packs, and read the licence at the top of a `.mhclo` before using it.

To change a face, edit `cast.py`. Then, in an empty working folder that holds `mhdata/`
(`b/base.obj`, `t/*.target`, `skins/`, `hair/`, `eyebrows/`, `eyelashes/`, `eyes/`, `clothes/`)
and has `three` 0.170 in `three/node_modules` and Playwright installed:

    python cast.py            # cast.json: who looks like what
    python shrink.py          # mhsmall/: smaller textures
    python build.py cast.json # one head per teacher (only the ones that changed)
    YAWS=-36,-30,-24,-18,-12,-6,0,6,12,18,24,30,36 node render.cjs alice brian ...
    python pictures.py <repo>/utils/components/faces

## The faces that talk

`<name>-talk.webp` holds the still face, 34 mouths (jaw × lips, lips pressed, lip under teeth) and 12 pairs of
eyes (lids, brows, a look at the board), about 100 KB. After the steps above:

    python build.py cast.json talk        # mhdata/<name>.talk.json: the head with its moves, teeth and tongue
    python talk.py frames                 # frames.json: the pictures to take
    OPT="$(cat frames.json)" node render.cjs alice brian   # f-<name>.png
    python talk.py pack <repo>/utils/components/faces alice brian

`utils/components/speech-shapes.js` turns words into mouth shapes and times them; `talking-face.js` shows them.
If OPEN, ROUND or the boxes change in `talk.py`, change them in `talking-face.js` too.

The faces are invented people. None is made to look like a real person.
