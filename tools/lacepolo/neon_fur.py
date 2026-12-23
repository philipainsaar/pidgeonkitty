# Lace Polo v3 -> louder neon + hair fur settings.
# usage: python tools/lacepolo/neon_fur.py <lace-polo.glb from lace-polo-v3-game.zip> public/models/lace-polo.glb
# - pushes the green of LacePolo_Fabric_Plush_Color / LacePolo_Lace_Plush toward neon #39FF14 (keeps the fuzz variation)
# - LP_Fabric gets a little green glow (emissive = its own colour) so it stays neon under the bright studio light
# - LP_Fabric and LP_Lace get extras.fur: Snow360SkinnedWardrobe grows shell fur (hair strands) on green texels
import json, struct, sys, io
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]
# density = hair strands per UV unit (per axis); the lace UVs are ~0.62x as dense as the fabric's, so fewer hairs per unit there
FUR = {"shells": 28, "length": 0.055, "droop": 0.45, "curl": 0.35, "greenOnly": True}
DENSITY = {"LP_Fabric": 42, "LP_Lace": 26}

def neon(rgba):
    a = rgba.astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.clip((g - np.maximum(r, b) - 40) / 60, 0, 1)[..., None]       # 1 on the green, 0 on white lace / edges
    boosted = np.clip(a[..., :3] * np.array([1.3, 1.32, 0.85]) + np.array([4, 0, 0]), 0, 255)
    a[..., :3] = a[..., :3] * (1 - m) + boosted * m
    return a.round().astype(np.uint8)

def webp(arr, mode):
    buf = io.BytesIO(); Image.fromarray(arr, mode).save(buf, "WEBP", quality=92, method=6); return buf.getvalue()

b = open(src, "rb").read()
jl = struct.unpack_from("<I", b, 12)[0]; j = json.loads(b[20:20 + jl])
bl = struct.unpack_from("<I", b, 20 + jl)[0]; binc = bytearray(b[28 + jl: 28 + jl + bl])
new = {}
for im in j["images"]:
    if im["name"] not in ("LacePolo_Fabric_Plush_Color", "LacePolo_Lace_Plush"): continue
    bv = j["bufferViews"][im["bufferView"]]; o = bv.get("byteOffset", 0)
    src_img = Image.open(io.BytesIO(bytes(binc[o:o + bv["byteLength"]])))
    arr = np.asarray(src_img.convert("RGBA")); mode = "RGBA" if src_img.mode == "RGBA" else "RGB"
    out = neon(arr); new[im["bufferView"]] = webp(out if mode == "RGBA" else out[..., :3].copy(), mode)
for idx in sorted(new, key=lambda i: -j["bufferViews"][i].get("byteOffset", 0)):
    bv = j["bufferViews"][idx]; o = bv.get("byteOffset", 0); L = bv["byteLength"]
    data = new[idx]; pad = (-(len(data) - L)) % 4; delta = len(data) + pad - L
    binc[o:o + L] = data + b"\0" * pad
    for other in j["bufferViews"]:
        if other is not bv and other.get("buffer", 0) == 0 and other.get("byteOffset", 0) > o: other["byteOffset"] += delta
        ext = other.get("extensions", {}).get("EXT_meshopt_compression")
        if ext and ext.get("buffer", 0) == 0 and ext.get("byteOffset", 0) > o: ext["byteOffset"] += delta
    bv["byteLength"] = len(data)
while len(binc) % 4: binc.append(0)
j["buffers"][0]["byteLength"] = len(binc)
for m in j["materials"]:
    if m["name"] == "LP_Fabric":
        m["emissiveTexture"] = {"index": m["pbrMetallicRoughness"]["baseColorTexture"]["index"]}
        m["emissiveFactor"] = [0.12, 0.35, 0.1]
    if m["name"] in ("LP_Fabric", "LP_Lace"):
        m.setdefault("extras", {})["fur"] = {**FUR, "density": DENSITY[m["name"]]}
js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * ((-len(js)) % 4)
out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binc)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(binc), 0x004E4942) + bytes(binc)
open(dst, "wb").write(out); print("glb", len(b), "->", len(out))
