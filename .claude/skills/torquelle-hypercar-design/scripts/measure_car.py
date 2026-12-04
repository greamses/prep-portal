"""Measure a game car glb: side profile (roof/underside), plan width, cross-sections, glasshouse.
usage: measure_car.py <car.glb> <car.json> <out.json>"""
import sys, json, math
import numpy as np
import bpy

glb, side, out = sys.argv[1], sys.argv[2], sys.argv[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
info = json.load(open(side))
dg = bpy.context.evaluated_depsgraph_get()

def is_wheel(o):
    p = o
    while p:
        if p.name.startswith("wheel_"): return True
        p = p.parent
    return False

body, glass = [], []
for o in bpy.context.scene.objects:
    if o.type != "MESH" or is_wheel(o): continue
    m = o.evaluated_get(dg).to_mesh()
    M = o.matrix_world
    co = np.array([(M @ v.co)[:] for v in m.vertices])
    if len(co) == 0: continue
    body.append(co)
    def glassy(mt):
        if mt is None: return False
        n = mt.name.lower()
        if any(k in n for k in ("light", "head", "lens", "int_")): return False
        if "glass" in n: return True
        if mt.use_nodes and "Principled BSDF" in mt.node_tree.nodes:
            return mt.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value < 0.6
        return False
    gidx = {i for i, s in enumerate(o.material_slots) if glassy(s.material)}
    if gidx:
        vs = set()
        for p in m.polygons:
            if p.material_index in gidx: vs.update(p.vertices)
        if vs: glass.append(co[sorted(vs)])
P = np.concatenate(body)
G = np.concatenate(glass) if glass else np.zeros((0, 3))
# orientation: game convention x = width, y = length (front +), z = up. Detect from the wheels if import rotated it.
fy = info["wheel_fl"]["pos"][1]; ry = info["wheel_rl"]["pos"][1]
ext = P.max(0) - P.min(0)
print("extent", ext.round(3), "glass verts", len(G))
if ext[1] < ext[0]:  # length along x: rotate
    P = P[:, [1, 0, 2]]; G = G[:, [1, 0, 2]] if len(G) else G
# front must be +y: front axle y from json; check body mass of a nose vs tail by comparing to json
ymin, ymax = P[:, 1].min(), P[:, 1].max()
if abs((ymax - fy)) > abs((ymin - fy)) and abs(ymin - fy) < abs(ymin - ry): P[:, 1] *= -1; G[:, 1] *= -1 if len(G) else 1
ymin, ymax = P[:, 1].min(), P[:, 1].max()
L = ymax - ymin
r_f = info["wheel_fl"]["radius"]; r_r = info["wheel_rl"]["radius"]
WB = fy - ry
# drop mirrors from the width: they stick out at mirror height near the A-pillar
res = {"L": L, "W_overall": float(P[:, 0].max() - P[:, 0].min()), "H": float(P[:, 2].max()),
       "WB": WB, "front_axle_y": fy, "rear_axle_y": ry, "nose_y": float(ymax), "tail_y": float(ymin),
       "r_front": r_f, "r_rear": r_r,
       "track_f": abs(info["wheel_fl"]["pos"][0] - info["wheel_fr"]["pos"][0]),
       "track_r": abs(info["wheel_rl"]["pos"][0] - info["wheel_rr"]["pos"][0]),
       "tyre_w_f": info["wheel_fl"]["width"], "tyre_w_r": info["wheel_rl"]["width"]}
# profiles every 1% of length (t = 0 nose -> 1 tail)
prof = []
for i in range(101):
    y = ymax - L * i / 100.0
    sl = P[np.abs(P[:, 1] - y) < L * 0.006]
    if len(sl) == 0: prof.append(None); continue
    # half width at a "body" height band (above wheel centre, below 0.8 m) to skip mirrors
    band = sl[(sl[:, 2] > 0.25) & (sl[:, 2] < 0.85)]
    prof.append({"t": i / 100.0, "y": float(y), "top": float(sl[:, 2].max()), "bottom": float(sl[:, 2].min()),
                 "half_w": float(np.abs(band[:, 0]).max()) if len(band) else float(np.abs(sl[:, 0]).max())})
res["profile"] = prof
# body width without mirrors = max half width over profile
res["W_body"] = 2 * max(p["half_w"] for p in prof if p)
# cross-sections at stations: half width vs height in 2 cm bins
def section(y):
    sl = P[np.abs(P[:, 1] - y) < 0.03]
    out = []
    for z in np.arange(0.05, res["H"] + 0.02, 0.04):
        b = sl[np.abs(sl[:, 2] - z) < 0.025]
        out.append([round(float(z), 3), round(float(np.abs(b[:, 0]).max()), 3) if len(b) else None])
    return out
st = {"front_axle": fy, "cockpit": None, "rear_axle": ry, "mid_wheelbase": (fy + ry) / 2}
# glasshouse: only glass in the cabin zone (drops lamp covers in the nose and low door windows)
if len(G):
    G = G[(G[:, 2] > 0.55 * res["H"]) & (G[:, 1] < fy + 0.3) & (G[:, 1] > ry - 0.6)]
if len(G):
    top = G[G[:, 2] > np.percentile(G[:, 2], 60)]
    peak = G[G[:, 2].argmax()]
    ws_base = G[G[:, 1].argmax()]          # most forward glass point = windscreen base
    gh = {"front_y": float(G[:, 1].max()), "rear_y": float(G[:, 1].min()), "peak_y": float(peak[1]), "peak_z": float(peak[2]),
          "ws_base_z": float(ws_base[2]), "low_z": float(G[:, 2].min()), "half_w_max": float(np.abs(G[:, 0]).max())}
    # windscreen rake: fit z(y) on the centre strip of glass ahead of the peak
    cs = G[(np.abs(G[:, 0]) < 0.25) & (G[:, 1] > peak[1] + 0.1)]
    if len(cs) > 10:
        a, b = np.polyfit(cs[:, 1], cs[:, 2], 1)
        gh["windscreen_rake_deg_from_horizontal"] = float(math.degrees(math.atan(abs(a))))
    st["cockpit"] = float(peak[1])
    res["glass"] = gh
res["sections"] = {k: section(v) for k, v in st.items() if v is not None}
# robust envelopes: 16 cm slice, outer hull per height bin, at fractions u of the wheelbase behind the front axle
def envelope(u):
    y = fy - u * WB
    sl = P[np.abs(P[:, 1] - y) < 0.08]
    zs = np.arange(0.06, res["H"] + 0.001, 0.03)
    hw = []
    for z in zs:
        b = sl[np.abs(sl[:, 2] - z) < 0.02]
        hw.append(float(np.abs(b[:, 0]).max()) if len(b) else 0.0)
    hw = np.array(hw)
    top = float(sl[:, 2].max()) if len(sl) else 0.0
    k = int(hw.argmax())
    return {"u": u, "top": top, "shoulder_z": float(zs[k]), "max_half_w": float(hw[k]),
            "half_w_at_0.2m": float(hw[np.abs(zs - 0.2).argmin()]),
            "half_w_at_90pct_top": float(hw[np.abs(zs - 0.9 * top).argmin()]),
            "curve": [[round(float(z), 3), round(float(h), 3)] for z, h in zip(zs, hw)]}
res["envelopes"] = {str(u): envelope(u) for u in (0.0, 0.3, 0.5, 0.75, 1.0)}
json.dump(res, open(out, "w"), indent=1)
print("OK", out)
