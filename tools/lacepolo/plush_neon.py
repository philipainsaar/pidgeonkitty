# Lace polo look: black -> neon green with a plush pile (fuzzy colour, plush normal map, velvet sheen).
# The green stripes are drawn by LP_Fabric where there is no lace layer and by the lace texture's band
# where the lace layer covers the fabric (tools: uvfix + teeth remove the fabric there), so both get
# the same pile, scaled to each one's UV density (lace UVs are ~0.62x as dense as the fabric's).
import json, struct, sys, io
import numpy as np
from PIL import Image
src, dst, outdir = sys.argv[1:4]
N = 1024
NEON = np.array([57, 255, 20], float)
LACE_SCALE = 3.12 / 5.02

def band(rng, sigma_px):  # periodic (tileable) gaussian-filtered white noise, normalised
    f = np.fft.fft2(rng.standard_normal((N, N)))
    k = np.fft.fftfreq(N); kx, ky = np.meshgrid(k, k)
    g = np.real(np.fft.ifft2(f * np.exp(-2 * (np.pi * sigma_px) ** 2 * (kx ** 2 + ky ** 2))))
    return (g - g.mean()) / g.std()

def pile(scale, seed):
    rng = np.random.default_rng(seed)
    clumps, fibres = band(rng, 9.0 * scale), band(rng, 2.5 * scale)
    height = 0.75 * np.tanh(clumps * 1.1) + 0.35 * fibres
    return height, (height - height.min()) / np.ptp(height), fibres

def normal_map(h, strength, mask=None):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    if mask is not None: dx, dy = dx * mask, dy * mask
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).round().astype(np.uint8)

def plush_green(lum, h01, fibres):
    shade = np.clip(1 + (lum - 25) / 25 * 0.15, 0.9, 1.06)[..., None]   # ignore the source's blotchy variation
    base = NEON * shade * (0.8 + 0.3 * h01[..., None])
    base = base + np.array([40, 0, 25]) * np.clip(fibres[..., None] - 1.2, 0, 1)
    return np.clip(base, 0, 255)

def black_mask(rgb):
    return np.clip((80 - rgb.mean(-1)) / 45, 0, 1)

def recolor(rgba, p):
    a = rgba.astype(float); rgb = a[..., :3]; t = black_mask(rgb)[..., None]
    a[..., :3] = rgb * (1 - t) + plush_green(rgb.mean(-1), p[1], p[2]) * t
    return a.round().astype(np.uint8)

def webp(arr, mode, q=90):
    buf = io.BytesIO(); Image.fromarray(arr, mode).save(buf, "WEBP", quality=q, method=6); return buf.getvalue()

fab_pile, lace_pile = pile(1.0, 7), pile(LACE_SCALE, 11)
b = open(src, "rb").read()
jl = struct.unpack_from("<I", b, 12)[0]; j = json.loads(b[20:20 + jl])
bl = struct.unpack_from("<I", b, 20 + jl)[0]; binc = bytearray(b[28 + jl: 28 + jl + bl])
new, lace_normal = {}, None
for im in j["images"]:
    bv = j["bufferViews"][im["bufferView"]]; o = bv.get("byteOffset", 0)
    arr = np.asarray(Image.open(io.BytesIO(bytes(binc[o:o + bv["byteLength"]]))).convert("RGBA"))
    if im["name"] == "LacePolo_Fabric_Color":
        out = recolor(arr, fab_pile)[..., :3].copy(); new[im["bufferView"]] = webp(out, "RGB")
    elif im["name"] == "LacePolo_Lace":
        out = recolor(arr, lace_pile); new[im["bufferView"]] = webp(out, "RGBA")
        # pile bumps only on the green band, the lace itself stays smooth
        lace_normal = normal_map(lace_pile[0], 7.0 * LACE_SCALE, black_mask(arr[..., :3].astype(float)))
        Image.fromarray(lace_normal).save(f"{outdir}/LacePolo_Lace_Normal.png")
    elif im["name"] == "LacePolo_Fabric_Normal":
        out = normal_map(fab_pile[0], 7.0); new[im["bufferView"]] = webp(out, "RGB", 92)
    else: continue
    Image.fromarray(out).save(f"{outdir}/{im['name']}.png")
for idx in sorted(new, key=lambda i: -j["bufferViews"][i].get("byteOffset", 0)):
    bv = j["bufferViews"][idx]; o = bv.get("byteOffset", 0); L = bv["byteLength"]
    data = new[idx]; pad = (-(len(data) - L)) % 4; delta = len(data) + pad - L
    binc[o:o + L] = data + b"\0" * pad
    for other in j["bufferViews"]:
        if other is not bv and other.get("buffer", 0) == 0 and other.get("byteOffset", 0) > o: other["byteOffset"] += delta
        ext = other.get("extensions", {}).get("EXT_meshopt_compression")
        if ext and ext.get("buffer", 0) == 0 and ext.get("byteOffset", 0) > o: ext["byteOffset"] += delta
    bv["byteLength"] = len(data)
# append the lace normal map as a new image / texture
while len(binc) % 4: binc.append(0)
data = webp(lace_normal, "RGB", 92)
j["bufferViews"].append({"buffer": 0, "byteOffset": len(binc), "byteLength": len(data)}); binc += data
j["images"].append({"name": "LacePolo_Lace_Normal", "mimeType": "image/webp", "bufferView": len(j["bufferViews"]) - 1})
lace_tex = next(m["pbrMetallicRoughness"]["baseColorTexture"]["index"] for m in j["materials"] if m["name"] == "LP_Lace")
j["textures"].append({**{k: v for k, v in j["textures"][lace_tex].items() if k != "extensions"},
                      "extensions": {"EXT_texture_webp": {"source": len(j["images"]) - 1}}})
lace_normal_tex = len(j["textures"]) - 1
while len(binc) % 4: binc.append(0)
j["buffers"][0]["byteLength"] = len(binc)
SHEEN = {"sheenColorFactor": [0.75, 1.0, 0.55], "sheenRoughnessFactor": 0.45}
for m in j["materials"]:
    if m["name"] in ("LP_Fabric", "LP_Lace"):
        m["pbrMetallicRoughness"]["roughnessFactor"] = 1.0
        m.setdefault("extensions", {})["KHR_materials_sheen"] = dict(SHEEN)
        m.setdefault("extras", {})["look"] = "neon green #39FF14 plush pile"
    if m["name"] == "LP_Fabric": m["normalTexture"]["scale"] = 1.0
    if m["name"] == "LP_Lace": m["normalTexture"] = {"index": lace_normal_tex, "scale": 1.0}
    if m["name"] == "LP_Tape": m.pop("normalTexture", None)  # white sleeve stripes stay smooth
if "KHR_materials_sheen" not in j.setdefault("extensionsUsed", []): j["extensionsUsed"].append("KHR_materials_sheen")
js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * ((-len(js)) % 4)
out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binc)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(binc), 0x004E4942) + bytes(binc)
open(dst, "wb").write(out); print("glb", len(b), "->", len(out))
