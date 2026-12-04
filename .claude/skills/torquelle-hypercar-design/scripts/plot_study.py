import json, sys
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
cars = {"measured_senna": ("#e8a33d", "Reference A"), "measured_countach": ("#4aa3df", "Reference B"), "measured_t1": ("#e5484d", "Torquelle T1")}
extra = sys.argv[1:]          # more measured cars to overlay (name=colour)
for e in extra:
    n, c = e.split("="); cars[n] = (c, n)
fig, ax = plt.subplots(3, 1, figsize=(11, 12), facecolor="#111")
for a in ax:
    a.set_facecolor("#111"); a.tick_params(colors="#aaa"); [s.set_color("#444") for s in a.spines.values()]; a.grid(color="#2a2a2a")
for c, (col, lab) in cars.items():
    d = json.load(open(c + ".json")); fy = d["front_axle_y"]; WB = d["WB"]
    P = [p for p in d["profile"] if p]
    u = [(fy - p["y"]) / WB for p in P]
    ax[0].plot(u, [p["top"] for p in P], color=col, lw=2, label=lab); ax[0].plot(u, [p["bottom"] for p in P], color=col, lw=1, alpha=.6)
    ax[1].plot(u, [p["half_w"] for p in P], color=col, lw=2, label=lab)
    g = d.get("glass")
    if g: ax[0].plot([(fy - g["front_y"]) / WB, (fy - g["peak_y"]) / WB, (fy - g["rear_y"]) / WB], [g["ws_base_z"], g["peak_z"], g["low_z"]], "o", color=col, ms=5)
    for k, ls in [("front_axle", "-"), ("rear_axle", "--")]:
        sec = [s for s in d["sections"][k] if s[1] is not None]
        ax[2].plot([s[1] for s in sec], [s[0] for s in sec], color=col, lw=2 if ls == "-" else 1.2, ls=ls, label=f"{lab} {k.replace('_', ' ')}")
for x in (0, 1):
    ax[0].axvline(x, color="#666", ls=":"); ax[1].axvline(x, color="#666", ls=":")
ax[0].set_title("Side profile (m): roof & underside vs position in wheelbases from the front axle (dots: screen base, roof peak, glass end)", color="#ddd", fontsize=9)
ax[1].set_title("Plan view: half-width (m) at 0.25-0.85 m height", color="#ddd", fontsize=9)
ax[2].set_title("Cross-sections: half-width (x, m) vs height (y, m); solid = front axle, dashed = rear axle", color="#ddd", fontsize=9)
ax[0].set_aspect("equal", adjustable="datalim")
for a in ax: a.legend(facecolor="#1a1a1a", labelcolor="#ddd", fontsize=8)
plt.tight_layout(); plt.savefig("proportion_study.png", dpi=110, facecolor="#111")
print("ok")
