"""The faces that talk. `python talk.py frames` writes frames.json, the pictures to take of one head;
`python talk.py pack <out> <name>...` makes <name>-talk.webp from f-<name>.png (render.cjs):
the still face on top, then the lower face in every mouth shape, then the eyes.
utils/components/talking-face.js knows this order (OPEN, ROUND, EYES must agree with it)."""
import json, sys
OPEN = [0, .1, .2, .31, .44, .58]            # how far the jaw is down
ROUND = [-1, -.5, 0, .5, 1]                  # -1 lips stretched wide (ee), 1 lips pushed forward (oo)
def mouth(o, r):
    w = {"mouth-open": o, "mouth-corner-puller": -.3 - .3 * max(0, r)}
    if o: w["low"] = .015 + .1 * o; w["show"] = .045 * min(1, o * 5); w["mouth-upward-retraction"] = .28 * min(1, o * 5) * (1 - max(0, r))  # the upper teeth are what is seen
    if r < 0: w["mouth-retraction"] = .55 * -r; w["mouth-parling"] = .25 * -r
    if r > 0: w["mouth-pursing"] = .85 * r; w["mouth-protusion"] = .12 * r * (o > 0)
    if o and r <= 0: w["mouth-parling"] = w.get("mouth-parling", 0) + .2
    return w
FRAMES = [{}] + [mouth(o, r) for o in OPEN for r in ROUND] + [
    {"mouth-compression": .22, "mouth-corner-puller": -.3}, {"mouth-compression": .42, "mouth-corner-puller": -.35},   # m b p
    {"mouth-elevation": .5, "mouth-open": .06, "mouth-corner-puller": -.3}, {"mouth-elevation": .85, "mouth-open": .06, "mouth-corner-puller": -.3}]  # f v
def eyes(shut, brow, gx=0, gy=0):
    return {"eye-left-closure": shut, "eye-right-closure": shut, "eyebrows-left-up": brow, "eyebrows-right-up": brow, "eyebrows-left-inner-up": brow * .5, "eyebrows-right-inner-up": brow * .5, "gx": gx, "gy": gy}
# lids open, half, shut; then the brows up; then the same looking at the board
FRAMES += [eyes(s, b, gx, gy) for gx, gy in ((0, 0), (17, 3)) for b in (0, .45) for s in (0, .5, 1)]
MOUTHS, EYES = 1 + len(OPEN) * len(ROUND) + 4, 12
if __name__ == "__main__" and sys.argv[1] == "frames":
    json.dump({"frames": FRAMES}, open("frames.json", "w"))
elif __name__ == "__main__":
    from PIL import Image
    S, COLS = 320, 5
    # where the lower face and the eyes are in the picture, the same for every head (x, y, w, h)
    M, E = (80, 180, 160, 140), (80, 108, 160, 74)
    for k in sys.argv[3:]:
        a = Image.open(f"f-{k}.png").convert("RGBa"); s = a.width // 8  # eight pictures to a row
        f = [a.crop((i % 8 * s, i // 8 * s, i % 8 * s + s, i // 8 * s + s)).resize((S, S), Image.LANCZOS) for i in range(len(FRAMES))]
        rows = -(-(MOUTHS - 1) // COLS); er = -(-EYES // COLS)
        W = Image.new("RGBa", (M[2] * COLS, S + rows * M[3] + er * E[3]))
        W.paste(f[0], (0, 0))
        put = lambda i, j, b, top: W.paste(f[i].crop((b[0], b[1], b[0] + b[2], b[1] + b[3])), (j % COLS * b[2], top + j // COLS * b[3]))
        for i in range(1, MOUTHS): put(i, i - 1, M, S)
        for i in range(EYES): put(MOUTHS + i, i, E, S + rows * M[3])
        W.convert("RGBA").save(f"{sys.argv[2]}/{k}-talk.webp", quality=80, method=6, alpha_quality=80)
        # does anything that moves reach past its box?
        import numpy as np
        n0 = np.asarray(f[0]).astype(int)
        for name, r, b in (("mouth", range(1, MOUTHS), M), ("eyes", range(MOUTHS, len(f)), E)):
            d = np.max([np.abs(np.asarray(f[i]).astype(int) - n0).max(2) for i in r], 0) > 14
            ys, xs = np.nonzero(d); print(k, name, [int(np.abs(np.asarray(f[r[0] + 25]).astype(int) - n0)[y].max()) for y in (150, 160, 170, 176, 180, 184, 190)] if name == "mouth" else "", "moves in", xs.min(), ys.min(), xs.max(), ys.max(), "box", b)
