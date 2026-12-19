"""Copy Mixamo assets with compatible clips embedded, preserving the source files."""
import json
from pathlib import Path
from struct import pack, unpack_from, pack_into

root = Path(__file__).resolve().parents[1]
source = root.parents[1] / "home/games/maze/adventure/rigs"


def read(name):
    b = (source / (name + ".glb")).read_bytes()
    n = unpack_from("<I", b, 12)[0]
    return json.loads(b[20:20+n]), bytearray(b[28+n:])


def first_hips_y(name):
    src, binary = read(name)
    clip = src["animations"][0]
    for ch in clip["channels"]:
        if src["nodes"][ch["target"]["node"]]["name"].endswith("Hips") and ch["target"]["path"] == "translation":
            acc = src["accessors"][clip["samplers"][ch["sampler"]]["output"]]
            view = src["bufferViews"][acc["bufferView"]]
            return unpack_from("<f", binary, view.get("byteOffset", 0) + acc.get("byteOffset", 0) + 4)[0]


# The stand-* clips were exported on Mixamo's Peasant Girl. Their hip height
# is rescaled to each body using the upright first frame of stand-idle.
STAND = first_hips_y("stand-idle")


def actor(body, filename, clips):
    data, buf = read(body)
    data["animations"] = []
    nodes = {v.get("name"): i for i, v in enumerate(data["nodes"])}
    hips = next(v for v in data["nodes"] if v.get("name", "").endswith("Hips"))
    for action, motion in clips.items():
        src, binary = read(motion)
        clip = src["animations"][0]
        clip["name"] = action
        mapped = []
        for ch in clip["channels"]:
            target = ch["target"]
            name = src["nodes"][target["node"]]["name"]
            if name not in nodes:
                continue
            target["node"] = nodes[name]
            mapped.append(ch)
            if name.endswith("Hips") and target["path"] == "translation" and (motion.startswith("stand-") or motion == "prisoner-idle"):
                acc = src["accessors"][clip["samplers"][ch["sampler"]]["output"]]
                view = src["bufferViews"][acc["bufferView"]]
                offset = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
                reference = STAND if motion.startswith("stand-") else unpack_from("<f", binary, offset+4)[0]
                factor = hips["translation"][1] / reference
                for k in range(acc["count"]):
                    pos = offset + k * view.get("byteStride", 12)
                    pack_into("<fff", binary, pos, *(v*factor for v in unpack_from("<fff", binary, pos)))
        assert len(mapped) > 40
        clip["channels"] = mapped
        for sampler in clip["samplers"]:
            for key in ["input", "output"]:
                sampler[key] += len(data["accessors"])
        for acc in src["accessors"]:
            acc["bufferView"] += len(data["bufferViews"])
        for view in src["bufferViews"]:
            view["byteOffset"] = view.get("byteOffset", 0) + len(buf)
        data["animations"].append(clip)
        data["accessors"].extend(src["accessors"])
        data["bufferViews"].extend(src["bufferViews"])
        buf += binary
    data["buffers"][0]["byteLength"] = len(buf)
    header = json.dumps(data, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    blob = pack("<4sIII4s", b"glTF", 2, 28+len(header)+len(buf), len(header), b"JSON")
    blob += header + pack("<I4s", len(buf), b"BIN\0") + buf
    (root / "content" / (filename+".glb")).write_bytes(blob)


# Upright, everyday movement for every survivor and prisoner.
MOVES = {"run": "stand-run", "jump": "stand-jump", "roll": "stand-roll"}
actor("ninja", "hero", {"idle": "stand-idle", **MOVES})
actor("maria", "maria", {"idle": "sword-idle", **MOVES, "run": "sword-run"})
actor("runner", "medea", {"idle": "../../assets/character/idle", "run": "../../assets/character/run"})
actor("prisoners/peasant", "iria", {"idle": "prisoner-idle", "run": "stand-run"})
actor("prisoners/girlscout", "anwen", {"idle": "prisoner-idle", "run": "stand-run"})
actor("guide", "erika", {"idle": "../../assets/guide/idle", "run": "../../assets/guide/run"})
