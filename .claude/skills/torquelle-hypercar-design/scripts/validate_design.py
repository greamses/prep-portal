"""Check a measured car (measure_car.py output) against a Torquelle archetype's proportion envelope.
usage: validate_design.py [--archetype=hyper|sports|rear|grand] car.json [car2.json ...]   (default hyper)
Each metric: value, target range, PASS / LOW / HIGH. Ranges come from the measured reference study (SKILL.md)."""
import json, math, sys

def metrics(d):
    WB, L, W = d["WB"], d["L"], d["W_body"]
    fy, ry = d["front_axle_y"], d["rear_axle_y"]
    P = [p for p in d["profile"] if p]
    # body height H = highest point of the body between 0.3 WB ahead of the front axle and the rear axle:
    # rear wings and roof scoops behind the cabin are add-ons, not the body
    H = max(p["top"] for p in P if -0.3 <= (fy - p["y"]) / WB <= 1.0)
    def at_t(t): return next(p for p in P if p["t"] >= t)
    def at_u(u):
        y = fy - u * WB; return min(P, key=lambda p: abs(p["y"] - y))
    foh, roh = d["nose_y"] - fy, ry - d["tail_y"]
    g = d.get("glass", {})
    m = {
        "body_height_H_m": H,
        "L/WB": L / WB,
        "H/L": H / L,
        "W/H": W / H,
        "front_overhang/WB": foh / WB,
        "rear_overhang/WB": roh / WB,
        "rear/front_overhang": roh / foh,
        "rear_wheel_dia/H": 2 * d["r_rear"] / H,
        "front/rear_wheel_dia": d["r_front"] / d["r_rear"],
        "track_f/W": d["track_f"] / W,
        "track_r/W": d["track_r"] / W,
        "ground_clearance_m": min(p["bottom"] for p in P if 0.3 < p["t"] < 0.7),
        "nose_top(5%L)/H": at_t(0.05)["top"] / H,
        "top@front_axle/H": at_u(0.0)["top"] / H,
        "top@rear_axle/H": at_u(1.0)["top"] / H,
        "tail_top(95%L)/H": at_t(0.95)["top"] / H,
        "plan_halfw(5%L)/max": at_t(0.05)["half_w"] / (W / 2),
        "plan_halfw(95%L)/max": at_t(0.95)["half_w"] / (W / 2),
        # angles (deg): wedge = rise of the body top from front to rear axle; nose plunge = drop from the
        # front-axle top to the nose point at 5% of length; screen chord = cowl -> roof peak straight line
        "wedge_angle_deg": math.degrees(math.atan((at_u(1.0)["top"] - at_u(0.0)["top"]) / WB)),
        "nose_plunge_deg": math.degrees(math.atan((at_u(0.0)["top"] - at_t(0.05)["top"]) / (foh - 0.05 * L))),
    }
    if g:
        m.update({
            "screen_base_u": (fy - g["front_y"]) / WB,
            "roof_peak_u": (fy - g["peak_y"]) / WB,
            "glass_end_u": (fy - g["rear_y"]) / WB,
            "cowl/H": g["ws_base_z"] / H,
            "roof_peak/H": g["peak_z"] / H,
            "screen_chord_deg": math.degrees(math.atan((g["peak_z"] - g["ws_base_z"]) / max(1e-3, g["front_y"] - g["peak_y"]))),
            "greenhouse_w/W": 2 * g["half_w_max"] / W,
        })
    env = d.get("envelopes", {}).get("0.5")
    if env: m["tumblehome(halfw@90%top / max) mid"] = env["half_w_at_90pct_top"] / max(env["max_half_w"], 1e-3)
    return m

# target envelope (reference study: Senna-class track car + Countach-class wedge GT, plus tolerance)
RANGES = {
    "L/WB": (1.70, 1.85), "H/L": (0.225, 0.262), "W/H": (1.78, 2.05),
    "front_overhang/WB": (0.40, 0.48), "rear_overhang/WB": (0.29, 0.37), "rear/front_overhang": (0.70, 0.82),
    "rear_wheel_dia/H": (0.57, 0.67), "front/rear_wheel_dia": (0.97, 1.03),
    "track_f/W": (0.72, 0.80), "track_r/W": (0.72, 0.80), "ground_clearance_m": (0.09, 0.13),
    "nose_top(5%L)/H": (0.42, 0.48), "top@front_axle/H": (0.64, 0.72), "top@rear_axle/H": (0.73, 0.93),
    "tail_top(95%L)/H": (0.78, 1.05), "plan_halfw(5%L)/max": (0.55, 0.85), "plan_halfw(95%L)/max": (0.86, 0.93),
    "wedge_angle_deg": (2.0, 5.5), "nose_plunge_deg": (13.0, 19.0),
    "screen_base_u": (-0.06, 0.05), "roof_peak_u": (0.42, 0.55), "glass_end_u": (0.85, 1.08),
    "cowl/H": (0.58, 0.70), "roof_peak/H": (0.94, 1.00), "screen_chord_deg": (13.0, 22.0), "greenhouse_w/W": (0.74, 0.89),
    "tumblehome(halfw@90%top / max) mid": (0.56, 0.72),
}

if __name__ == "__main__":
    import os
    args = sys.argv[1:]
    arch = "hyper"
    for a in list(args):
        if a.startswith("--archetype="): arch = a.split("=", 1)[1]; args.remove(a)
    af = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "reference", "archetypes.json")
    if os.path.exists(af):
        RANGES = {k: tuple(v) for k, v in json.load(open(af))[arch]["ranges"].items()}
    print(f"archetype: {arch}")
    for path in args:
        m = metrics(json.load(open(path)))
        fails = 0
        print(f"\n== {path}")
        for k, v in m.items():
            lo, hi = RANGES.get(k, (None, None))
            tag = "" if lo is None else ("PASS" if lo <= v <= hi else ("LOW " if v < lo else "HIGH"))
            fails += tag in ("LOW ", "HIGH")
            rng = "" if lo is None else f"[{lo:g} .. {hi:g}]"
            print(f"  {k:40s} {v:8.3f}  {rng:16s} {tag}")
        print(f"  -> {fails} outside the envelope")
