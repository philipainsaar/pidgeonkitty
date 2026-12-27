"""Build fitted legwear garment GLBs (skinned to the shared rig) from each character's own body mesh.

usage: python build_legwear.py <legwear dir> <repo>
Writes <repo>/public/models/<id>-<cat|bear|penguin>.glb and previews <repo>/art/wardrobe_previews/<id>-cat.png
(then run node tools/wardrobe/shrink_previews.mjs, which makes the small copies the game loads)
"""
import io, json, struct, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE, REPO = sys.argv[1], sys.argv[2]
sys.path.insert(0, HERE)
from body import Body
from fit import foot_vertices, cover_morph
from uv import field_uv

OUT_MODELS = os.path.join(REPO, "public", "models")
OUT_PREV = os.path.join(REPO, "art", "wardrobe_previews")
CHARS = ["cat", "bear", "penguin"]
rng = np.random.default_rng(7)

# ----------------------------------------------------------------------------------------------
# Garments: region in armature rest-space height (y), offset from the skin, texture.
# Legs on this rig: sole y=0.012, ankle ~0.06, crotch ~0.15, hips/waist ~0.30.
# Layers worn together, inner to outer: tights (leggings or net) < socks < warmers; keep the eps in
# that order (>= ~0.6 mm apart) so each shell stays outside the one under it in every pose.
# skip_feet: leave the penguin's flipper feet bare. under / over: fit morphs (fit.py) that sink the
# piece under a skin-tight cover worn over it, or lift it over the cover.
UNDER = ("UnderShorts_Fit",)
TIGHTS_UNDER = UNDER + ("UnderSnowPants_Fit", "UnderSailor_Fit")  # snow pants: low front; swimsuit: open back
WAIST = 0.392  # tights waistline (armature rest y); the arms hang down to ~0.41, the tail starts ~0.23
GARMENTS = {
    "knit-socks":      dict(label="Heart Knit Socks", y0=-1.0, y1=0.145, eps=0.0045, tex="socks", under=UNDER),
    # The shorts reach the ankles on these short legs, so the warmers go over them (OverShorts_Fit).
    "leg-warmers":     dict(label="Fluffy Leg Warmers", y0=0.032, y1=0.165, eps=0.011, tex="warmers", scrunch=0.0035,
                            skip_feet=True, over=("OverShorts_Fit",)),
    # Tights rise to WAIST: tucked under the tutu's waistband (0.372-0.423) and the snowbell skirt's
    # (0.405-0.445), under the shorts / suit waist (~0.43-0.45); tops and jackets reach lower still.
    "pastel-leggings": dict(label="Pastel Leggings", y0=0.034, y1=WAIST, eps=0.0032, tex="leggings", skip_feet=True, under=TIGHTS_UNDER, field_uv=True),
    "fishnet-tights":  dict(label="Net Leggings", y0=-1.0, y1=WAIST, eps=0.0038, tex="fishnet", skip_feet=True, under=TIGHTS_UNDER, field_uv=True),
}
# Covers worn over legwear: fit morph name -> dumped cover node (work/<character>-<file>.json/.bin).
COVERS = {"UnderShorts_Fit": "shorts", "OverShorts_Fit": "shorts", "UnderSnowPants_Fit": "pants", "UnderSailor_Fit": "sailor"}
# Covers with openings: also sink the legwear seen through them (the sailor swimsuit's open back).
ISLAND_COVERS = {"UnderSailor_Fit"}
ONLY = sys.argv[3:]  # optional garment ids to rebuild (default: all)


# ----------------------------------------------------------------------------------------------
# Textures (procedural). u wraps around the leg (repeat), v runs bottom (1) -> top (0) of the piece.
def knit_ribs(w, h, base, dark, ribs, noise=10):
    x = np.arange(w)[None, :, None]
    rib = 0.5 + 0.5 * np.cos(2 * np.pi * x * ribs / w)
    img = base[None, None, :] * (1 - 0.18 * rib) + dark[None, None, :] * 0.18 * rib
    img = np.broadcast_to(img, (h, w, 3)).copy()
    # little V stitches: alternate rows shading
    y = np.arange(h)[:, None, None]
    img *= 1 - 0.05 * (0.5 + 0.5 * np.cos(2 * np.pi * y * ribs * 1.4 / w))
    img += rng.normal(0, noise, img.shape)
    return img


def heart_mask(size):
    m = Image.new("L", (size * 4, size * 4), 0); d = ImageDraw.Draw(m)
    s = size * 4
    d.ellipse([0, 0, s * 0.55, s * 0.55], fill=255); d.ellipse([s * 0.45, 0, s, s * 0.55], fill=255)
    d.polygon([(s * 0.03, s * 0.38), (s * 0.97, s * 0.38), (s * 0.5, s * 0.95)], fill=255)
    return np.asarray(m.resize((size, size), Image.LANCZOS)) / 255.0


def tex_socks():
    w, h = 512, 512
    cream, cream_d = np.array([250, 244, 236.]), np.array([214, 202, 196.])
    img = knit_ribs(w, h, cream, cream_d, 16)
    pink, blue = np.array([248, 170, 200.]), np.array([160, 200, 240.])
    def band(v0, v1, col):  # v: 0 = top of the sock, 1 = sole
        img[int(v0 * h):int(v1 * h)] = knit_ribs(w, int(v1 * h) - int(v0 * h), col, col * 0.86, 16)
    band(0.00, 0.13, pink)       # cuff
    band(0.17, 0.22, blue)
    band(0.26, 0.31, pink)
    band(0.86, 1.00, pink)       # toe / sole
    hm = heart_mask(54)
    for cx in (64, 192, 320, 448):
        y0 = int(0.47 * h); x0 = cx - 27
        reg = img[y0:y0 + 54, x0:x0 + 54]
        reg[:] = reg * (1 - hm[..., None]) + np.array([240, 120, 165.]) * hm[..., None]
    return Image.fromarray(img.clip(0, 255).astype(np.uint8)), "jpeg"


def tex_warmers():
    w, h = 512, 512
    lilac = np.array([214, 190, 240.])
    img = knit_ribs(w, h, lilac, lilac * 0.72, 12, noise=12)
    # scrunch bands (match geometry rings) + fluffy cream trims
    y = np.arange(h)[:, None, None]
    img *= 0.9 + 0.1 * (0.5 + 0.5 * np.cos(2 * np.pi * y * 9 / h))
    trim = np.array([252, 246, 240.])
    for v0, v1 in ((0.0, 0.12), (0.9, 1.0)):
        n = int(v1 * h) - int(v0 * h)
        fluff = trim[None, None, :] + rng.normal(0, 16, (n, w, 3))
        img[int(v0 * h):int(v1 * h)] = fluff
    im = Image.fromarray(img.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    return im, "jpeg"


def tex_leggings():
    w, h = 512, 512
    pink = np.array([247, 196, 220.])
    img = knit_ribs(w, h, pink, pink * 0.9, 48, noise=5)
    band = np.array([236, 160, 196.])
    n = int(0.06 * h); img[:n] = knit_ribs(w, n, band, band * 0.85, 48, noise=5)  # waistband
    n = int(0.03 * h); img[h - n:] = knit_ribs(w, n, band, band * 0.85, 48, noise=5)  # ankle hem
    return Image.fromarray(img.clip(0, 255).astype(np.uint8)), "jpeg"


def tex_fishnet():
    w, h = 512, 512
    cells = 3  # diamonds per texture repeat (big, clear diamonds)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    a = (xx / w + yy / h * (w / h)) * cells
    b = (xx / w - yy / h * (w / h)) * cells
    da = np.abs(a - np.round(a)); db = np.abs(b - np.round(b))
    line = np.minimum(da, db)
    # thick lines with soft edges: blended (not cut out), so mipmaps fade the net instead of eating it
    alpha = np.clip((0.12 - line) / 0.025 + 0.5, 0, 1)
    rgb = np.zeros((h, w, 3)) + 22
    img = np.dstack([rgb, alpha * 255])
    return Image.fromarray(img.clip(0, 255).astype(np.uint8), "RGBA"), "png"


TEXTURES = {"socks": tex_socks, "warmers": tex_warmers, "leggings": tex_leggings, "fishnet": tex_fishnet}
TILE = {"socks": 0.11, "warmers": 0.12, "leggings": 0.09, "fishnet": 0.09}  # metres of u per texture repeat


# ----------------------------------------------------------------------------------------------
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def theta_seam(T, theta, r, tile, UV):
    """Cylindrical UVs: duplicate the vertices of triangles that span the theta wrap (+pi -> -pi),
    with u shifted by one turn. Returns triangles, source vertex of every vertex, UVs."""
    period = 2 * np.pi * np.maximum(r, 0.02) / tile
    newT = T.copy()
    extra = {}
    for k, t in enumerate(T):
        a = theta[t]
        if a.max() - a.min() > np.pi:  # spans the seam
            for c in range(3):
                vi = t[c]
                if theta[vi] < 0:
                    if vi not in extra:
                        extra[vi] = len(theta) + len(extra)
                    newT[k, c] = extra[vi]
    src = np.r_[np.arange(len(theta)), np.array(list(extra.keys()), int)]
    uv2 = UV[src[len(theta):]].copy(); uv2[:, 0] += period[src[len(theta):]]
    return newT, src, np.vstack([UV, uv2])


def build(body, gid, g):
    Pa, Na = body.Parm, body.Narm
    y = Pa[:, 1]
    tail = np.isin(body.J, [i for i, n in enumerate(body.joint_names) if "Tail" in n])
    tail_w = (body.W * tail).sum(1)
    inside = (y >= g["y0"]) & (y <= g["y1"])
    tailv = tail_w >= 0.3
    if g.get("skip_feet"):  # leave the penguin's flipper feet bare (stop at the ankle)
        tailv = tailv | foot_vertices(body)
    # never the arms (the paws hang down to the tights' waist): joints out at the shoulders
    arm = np.isin(body.J, [i for i, p in enumerate(body.bone_pos) if abs(p[0]) > 0.3 and p[1] > 0.4])
    tailv = tailv | ((body.W * arm).sum(1) >= 0.3)
    tri = body.I[inside[body.I].any(1) & ~tailv[body.I].any(1)]
    used = np.unique(tri)
    remap = -np.ones(len(Pa), int); remap[used] = np.arange(len(used))
    T = remap[tri]

    # clean hems: slide each vertex outside the band along its edges onto the cut plane
    Pg = body.P.copy(); Pa2 = Pa.copy()
    acc_g = np.zeros_like(Pg); cnt = np.zeros(len(Pg))
    for a_, b_ in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)):
        a, b = tri[:, a_], tri[:, b_]
        m = inside[a] & ~inside[b]
        a, b = a[m], b[m]
        yp = np.where(y[b] > g["y1"], g["y1"], g["y0"])
        t = ((yp - y[a]) / (y[b] - y[a]))[:, None]
        np.add.at(acc_g, b, body.P[a] + t * (body.P[b] - body.P[a])); np.add.at(cnt, b, 1)
    moved = cnt > 0
    Pg[moved] = acc_g[moved] / cnt[moved, None]
    Pa2[moved] = (np.c_[Pg[moved], np.ones(moved.sum())] @ body.M_bind.T)[:, :3]

    # offset along the normal (armature units -> geometry units)
    s = body.M_bind[0, 0]
    eps = np.full(len(used), g["eps"])
    if g.get("scrunch"):
        eps = eps + g["scrunch"] * (0.5 + 0.5 * np.sin(2 * np.pi * (Pa2[used, 1] - g["y0"]) / ((g["y1"] - g["y0"]) / 9)))
    P = Pg[used] + body.N[used] * (eps / s)[:, None]
    N = body.N[used]
    Jn = body.J[used]; Wn = body.W[used]
    Pu, Nu = Pa2[used], Na[used]

    # UVs: angle around a vertical axis that sits in each leg low down and moves to the body centre up top
    ly = Pu[:, 1]
    legs = Pa[(y > 0.03) & (y < 0.12)]
    cxL = legs[legs[:, 0] < 0, 0].mean(); cxR = legs[legs[:, 0] > 0, 0].mean()
    cz = legs[:, 2].mean()
    blend = smoothstep(0.13, 0.24, ly)
    cx = np.where(Pu[:, 0] < 0, cxL, cxR) * (1 - blend)
    dx, dz = Pu[:, 0] - cx, Pu[:, 2] - cz
    theta = np.arctan2(dx, dz)  # 0 = front
    r = np.hypot(dx, dz)
    tile = TILE[g["tex"]]
    u = theta * np.maximum(r, 0.02) / tile
    ytop, ybot = min(g["y1"], ly.max()), max(g["y0"], ly.min())
    v = (ytop - ly) / (ytop - ybot)
    if g["tex"] == "fishnet":
        v = (ytop - ly) / tile  # tiles vertically too (waistband at the top row)
    UV = np.stack([u, v], 1)

    if g.get("field_uv"):
        # even, seamless UVs over the whole garment (uv.py); replaces the cylindrical u/v and seam split above
        closed = g["y0"] < 0  # over the feet, no ankle opening
        newT, src, UV, _, _ = field_uv(Pu, Nu, T, ly >= ytop - 1e-4, tile, cz, ankle_y=0.05 if closed else None,
                                       stretch=g["tex"] != "fishnet")
        P, N, Jn, Wn = P[src], N[src], Jn[src], Wn[src]
        used_all, eps_all = used[src], eps[src]
    else:
        newT = None

    if newT is None:  # split the seam at the back (theta wraps from +pi to -pi)
        newT, src, UV = theta_seam(T, theta, r, tile, UV)
        P, N, Jn, Wn = P[src], N[src], Jn[src], Wn[src]
        used_all, eps_all = used[src], eps[src]
    # morph targets that move these vertices (e.g. the penguin's Feet_Tuck under boots)
    targets = []
    for name, d in zip(body.target_names, body.targets):
        dd = d[used_all]
        if np.abs(dd).max() > 2e-3:
            targets.append((name, dd))
    # fit morphs for skin-tight garments worn over the legwear (see fit.py), e.g. UnderShorts_Fit
    for name, cover in getattr(body, "covers", {}).items():
        if name in g.get("under", ()) or name in g.get("over", ()):
            # the seam copies are joined to their source (degenerate triangles) for the island search
            uniq, first = np.unique(src, return_index=True)
            twin = first[np.searchsorted(uniq, src)]  # first vertex made from the same source vertex
            links = np.nonzero(twin != np.arange(len(src)))[0]
            I_joined = np.vstack([newT, np.c_[links, twin[links], twin[links]]])
            delta, _ = cover_morph(body, cover, P, N, eps_all, over=name in g.get("over", ()), waist=True,
                                   I=I_joined, island=name in ISLAND_COVERS)
            if delta is not None:
                targets.append((name, delta))
    return dict(P=P.astype(np.float32), N=N.astype(np.float32), J=Jn.astype(np.uint16), W=Wn.astype(np.float32),
                UV=UV.astype(np.float32), I=newT.astype(np.uint32), targets=targets, Parm=(np.c_[P, np.ones(len(P))] @ body.M_bind.T)[:, :3])


# ----------------------------------------------------------------------------------------------
def write_glb(path, body, gid, g, geo, tex_img, tex_fmt):
    chunks, views, accessors = [], [], []
    def add_view(data, target=None):
        off = sum(len(c) for c in chunks)
        chunks.append(data + b"\0" * (-len(data) % 4))
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target: v["target"] = target
        views.append(v); return len(views) - 1
    def add_acc(arr, ctype, typ, target=None, minmax=False, normalized=False):
        a = {"bufferView": add_view(np.ascontiguousarray(arr).tobytes(), target), "componentType": ctype,
             "count": int(arr.shape[0]), "type": typ}
        if minmax: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        if normalized: a["normalized"] = True
        accessors.append(a); return len(accessors) - 1

    W = geo["W"] / geo["W"].sum(1, keepdims=True)
    attrs = {
        "POSITION": add_acc(geo["P"], 5126, "VEC3", 34962, True),
        "NORMAL": add_acc(geo["N"] / np.linalg.norm(geo["N"], axis=1, keepdims=True), 5126, "VEC3", 34962),
        "TEXCOORD_0": add_acc(geo["UV"], 5126, "VEC2", 34962),
        "JOINTS_0": add_acc(geo["J"], 5123, "VEC4", 34962),
        "WEIGHTS_0": add_acc(W.astype(np.float32), 5126, "VEC4", 34962),
    }
    idx = add_acc(geo["I"].reshape(-1), 5125, "SCALAR", 34963)
    targets = [{"POSITION": add_acc(d.astype(np.float32), 5126, "VEC3", 34962, True)} for _, d in geo["targets"]]
    ibm = add_acc(body.ibm.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32), 5126, "MAT4")
    buf = io.BytesIO()
    if tex_fmt == "jpeg":
        tex_img.convert("RGB").save(buf, "JPEG", quality=88); mime = "image/jpeg"
    else:
        tex_img.save(buf, "PNG", optimize=True); mime = "image/png"
    img_view = add_view(buf.getvalue())

    # nodes: the armature and its bone tree (names + rest TRS), plus the garment under the armature
    src = body.nodes
    arm = body.d["armature"]
    keep = []
    def collect(i):
        keep.append(i)
        for c in src[i].get("children") or []:
            if not src[c].get("isMesh"):
                collect(c)
    collect(arm)
    newidx = {o: k for k, o in enumerate(keep)}
    nodes = []
    for o in keep:
        n = src[o]
        nn = {"name": n["name"]}
        for k_src, k_dst in (("t", "translation"), ("r", "rotation"), ("s", "scale")):
            if n.get(k_src): nn[k_dst] = n[k_src]
        ch = [newidx[c] for c in n.get("children") or [] if c in newidx]
        if ch: nn["children"] = ch
        nodes.append(nn)
    mesh_name = "Legwear_" + "".join(p.capitalize() for p in gid.split("-"))
    garment_node = len(nodes)
    nodes.append({"name": mesh_name, "mesh": 0, "skin": 0})
    nodes[0].setdefault("children", []).insert(0, garment_node)
    joints = [newidx[j] for j in body.joints]

    mat = {"name": mesh_name + "_Mat", "pbrMetallicRoughness": {"baseColorTexture": {"index": 0},
           "metallicFactor": 0.0, "roughnessFactor": 0.92}}
    if g["tex"] == "fishnet":
        mat.update(alphaMode="BLEND", doubleSided=True)
        mat["pbrMetallicRoughness"]["roughnessFactor"] = 0.6
    prim = {"attributes": attrs, "indices": idx, "material": 0}
    mesh = {"name": mesh_name, "primitives": [prim]}
    if targets:
        prim["targets"] = targets
        mesh["extras"] = {"targetNames": [n for n, _ in geo["targets"]]}
        mesh["weights"] = [0.0] * len(targets)
    gltf = {
        "asset": {"version": "2.0", "generator": "snow360 legwear builder"},
        "scene": 0, "scenes": [{"nodes": [0]}], "nodes": nodes, "meshes": [mesh],
        "skins": [{"joints": joints, "inverseBindMatrices": ibm}],
        "materials": [mat],
        "textures": [{"source": 0, "sampler": 0}],
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 33071 if g["tex"] != "fishnet" else 10497}],
        "images": [{"bufferView": img_view, "mimeType": mime}],
        "accessors": accessors, "bufferViews": views,
        "buffers": [{"byteLength": sum(len(c) for c in chunks)}],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    binb = b"".join(chunks)
    out = struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(binb))
    out += struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(binb), 0x004E4942) + binb
    open(path, "wb").write(out)
    return len(out)


# ----------------------------------------------------------------------------------------------
def render_preview(path, geo, tex_img, body, size=256):
    """Tiny software rasterizer: the legwear over a faint body silhouette, front 3/4 view."""
    tex = np.asarray(tex_img.convert("RGBA")).astype(float) / 255
    th, tw = tex.shape[:2]
    yaw, pitch = np.radians(-28), np.radians(-12)
    Ry = np.array([[np.cos(yaw), 0, np.sin(yaw)], [0, 1, 0], [-np.sin(yaw), 0, np.cos(yaw)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(pitch), -np.sin(pitch)], [0, np.sin(pitch), np.cos(pitch)]])
    R = Rx @ Ry
    lower = body.Parm[:, 1] < 0.36
    body_tri = body.I[lower[body.I].all(1)]
    allp = geo["Parm"]
    c = (allp.min(0) + allp.max(0)) / 2
    def proj(p):
        q = (p - c) @ R.T
        return q
    qa = proj(allp)
    scale = (size * 0.86) / max(np.ptp(qa[:, 0]), np.ptp(qa[:, 1]))
    S = size * 2  # supersample
    zbuf = np.full((S, S), -1e9); col = np.zeros((S, S, 4))
    light = np.array([0.35, 0.6, 0.72]); light /= np.linalg.norm(light)

    def raster(P, Nrm, UV, I, colour_fn):
        q = proj(P)
        X = S / 2 + q[:, 0] * scale * 2; Y = S / 2 - q[:, 1] * scale * 2; Z = q[:, 2]
        n = Nrm @ R.T
        for t in I:
            x, y_, z = X[t], Y[t], Z[t]
            x0, x1 = int(max(min(x.min(), S - 1), 0)), int(min(max(x.max(), 0), S - 1))
            y0, y1 = int(max(min(y_.min(), S - 1), 0)), int(min(max(y_.max(), 0), S - 1))
            if x1 < x0 or y1 < y0: continue
            den = (y_[1] - y_[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y_[0] - y_[2])
            if abs(den) < 1e-9: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            l0 = ((y_[1] - y_[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y_[2])) / den
            l1 = ((y_[2] - y_[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y_[2])) / den
            l2 = 1 - l0 - l1
            m = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
            if not m.any(): continue
            zz = l0 * z[0] + l1 * z[1] + l2 * z[2]
            sub = zbuf[y0:y1 + 1, x0:x1 + 1]
            nn = l0[..., None] * n[t[0]] + l1[..., None] * n[t[1]] + l2[..., None] * n[t[2]]
            rgba = colour_fn(t, l0, l1, l2, nn)
            m &= zz > sub
            if rgba.shape[-1] == 4:
                m &= rgba[..., 3] > 0.5
            sub[m] = zz[m]
            col[y0:y1 + 1, x0:x1 + 1][m] = rgba[m] if rgba.shape[-1] == 4 else np.dstack([rgba, np.ones(m.shape)])[m]

    def body_colour(t, l0, l1, l2, nn):
        sh = np.clip((nn / (np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-9)) @ light, 0, 1) * 0.35 + 0.6
        return np.dstack([sh * 0.93, sh * 0.93, sh * 0.96, np.ones_like(sh) * 0.999])
    UV = geo["UV"]
    def garment_colour(t, l0, l1, l2, nn):
        uv = l0[..., None] * UV[t[0]] + l1[..., None] * UV[t[1]] + l2[..., None] * UV[t[2]]
        tx = (np.mod(uv[..., 0], 1) * (tw - 1)).astype(int)
        ty = (np.clip(np.mod(uv[..., 1], 1) if tex.shape[2] == 4 and tex[..., 3].min() < 0.5 else uv[..., 1], 0, 1) * (th - 1)).astype(int)
        texel = tex[ty, tx]
        sh = np.clip((nn / (np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-9)) @ light, 0, 1) * 0.45 + 0.6
        return np.dstack([texel[..., :3] * sh[..., None], texel[..., 3]])
    gN = np.c_[geo["N"]] @ np.linalg.inv(body.M_bind[:3, :3]).T
    raster(geo["Parm"], gN, UV, geo["I"], garment_colour)
    img = Image.fromarray((col.clip(0, 1) * 255).astype(np.uint8), "RGBA").resize((size, size), Image.LANCZOS)
    img.save(path)


def main():
    bodies = {c: Body(os.path.join(HERE, c + ".json"), os.path.join(HERE, c + ".bin")) for c in CHARS}
    for c, body in bodies.items():
        body.covers = {name: Body(os.path.join(HERE, f"{c}-{f}.json"), os.path.join(HERE, f"{c}-{f}.bin"))
                       for name, f in COVERS.items() if os.path.exists(os.path.join(HERE, f"{c}-{f}.json"))}
    textures = {k: f() for k, f in TEXTURES.items()}
    for gid, g in GARMENTS.items():
        if ONLY and gid not in ONLY:
            continue
        tex_img, fmt = textures[g["tex"]]
        tex_img.save(os.path.join(HERE, f"tex-{g['tex']}.png"))
        for c in CHARS:
            geo = build(bodies[c], gid, g)
            n = write_glb(os.path.join(OUT_MODELS, f"{gid}-{c}.glb"), bodies[c], gid, g, geo, tex_img, fmt)
            print(f"{gid}-{c}.glb  verts={len(geo['P'])} tris={len(geo['I'])} targets={[t for t, _ in geo['targets']]} {n // 1024} KB")
            if c == "cat":
                render_preview(os.path.join(OUT_PREV, f"{gid}-cat.png"), geo, tex_img, bodies[c])
            render_preview(os.path.join(HERE, f"prev-{gid}-{c}.png"), geo, tex_img, bodies[c])


main()
