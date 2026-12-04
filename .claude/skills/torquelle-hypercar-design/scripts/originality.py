"""Silhouette distance between measured cars (side roof line and plan half-width), normalised so different
sizes compare: x in wheelbases from the front axle (-0.40 .. 1.30), z / H, half-width / (W_body / 2).
usage: originality.py new.json ref1.json [ref2.json ...]   -> prints distances and the reference-pair baseline"""
import json, sys
import numpy as np
U = np.linspace(-0.38, 1.28, 167)
def curves(path):
    d = json.load(open(path)); fy, WB, H, W = d["front_axle_y"], d["WB"], d["H"], d["W_body"] / 2
    P = [p for p in d["profile"] if p]
    u = np.array([(fy - p["y"]) / WB for p in P]); o = np.argsort(u)
    top = np.array([p["top"] for p in P])[o] / H
    hw = np.array([p["half_w"] for p in P])[o] / W
    # ignore rear wings and other thin add-ons above the body: clip the roof line by a running median
    top_s = np.array([np.median(top[max(0, i - 3):i + 4]) for i in range(len(top))])
    return np.interp(U, u[o], top_s), np.interp(U, u[o], hw)
def dist(a, b):
    (t1, w1), (t2, w2) = curves(a), curves(b)
    side = float(np.sqrt(np.mean((t1 - t2) ** 2))); plan = float(np.sqrt(np.mean((w1 - w2) ** 2)))
    return side, plan
if __name__ == "__main__":
    new, refs = sys.argv[1], sys.argv[2:]
    if len(refs) >= 2:
        bs, bp = dist(refs[0], refs[1])
        print(f"baseline (refs vs each other): side {bs:.4f}  plan {bp:.4f}")
    for r in refs:
        s, p = dist(new, r)
        print(f"{new} vs {r}: side {s:.4f}  plan {p:.4f}")
