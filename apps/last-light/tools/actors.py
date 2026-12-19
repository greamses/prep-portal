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


def actor(body, idle, filename, run="shadow-run"):
    data, buf = read(body)
    data["animations"] = []
    nodes = {v.get("name"): i for i, v in enumerate(data["nodes"])}
    for action, motion in [("idle", idle), ("run", run)]:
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
            if name.endswith("Hips") and target["path"] == "translation" and body not in ("ninja", "maria"):
                acc = src["accessors"][clip["samplers"][ch["sampler"]]["output"]]
                view = src["bufferViews"][acc["bufferView"]]
                offset = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
                factor = data["nodes"][nodes[name]]["translation"][1] / unpack_from("<f", binary, offset+4)[0]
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


actor("ninja", "shadow-idle", "hero")
actor("prisoners/peasant", "prisoner-idle", "iria")
actor("prisoners/girlscout", "prisoner-idle", "anwen")
actor("maria", "sword-idle", "maria", "sword-run")
