"""Fit helpers for build_legwear.py: feet to leave bare, and fit morphs for garments worn over legwear.

A cover garment (e.g. the Starry Plush Shorts, node Base_Pants) is dumped with
  node dump_body.mjs . public/models/alien-<c>-wardrobe.glb work/<c>-shorts.json work/<c>-shorts.bin Base_Pants
Every legwear vertex the cover hides gets pulled just under the skin by a morph target
(named after the cover, e.g. UnderShorts_Fit) that the catalog sets while the cover is worn,
so the legwear can't poke through a skin-tight cover in any pose. It rises back to its normal
offset over a short band inside the cover's hem.
"""
import numpy as np
from scipy.spatial import cKDTree


def foot_vertices(body, threshold=1e-2):
    """Vertices the penguin's Feet_Tuck morph moves (its flipper feet); none on the cat and bear."""
    if "Feet_Tuck" not in body.target_names:
        return np.zeros(len(body.P), bool)
    d = body.targets[body.target_names.index("Feet_Tuck")]
    return np.linalg.norm(d, axis=1) > threshold


def _covered(origins, dirs, cover, max_dist, far=False):
    """Distance along dir from origin to the nearest (far: farthest) cover hit within max_dist, else inf
    (Moller-Trumbore)."""
    V = cover.Parm
    tri = cover.I
    a, b, c = V[tri[:, 0]], V[tri[:, 1]], V[tri[:, 2]]
    e1, e2 = b - a, c - a
    lo, hi = V.min(0) - max_dist, V.max(0) + max_dist
    hit = np.full(len(origins), np.inf)
    near = np.all((origins >= lo) & (origins <= hi), axis=1)
    idx = np.nonzero(near)[0]
    for k in range(0, len(idx), 128):
        sel = idx[k:k + 128]
        o, d = origins[sel][:, None, :], dirs[sel][:, None, :]
        p = np.cross(d, e2[None])
        det = (e1[None] * p).sum(-1)
        ok = np.abs(det) > 1e-12
        inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
        tv = o - a[None]
        u = (tv * p).sum(-1) * inv
        q = np.cross(tv, e1[None])
        v = (d * q).sum(-1) * inv
        t = (e2[None] * q).sum(-1) * inv
        h = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0) & (t < max_dist)
        hit[sel] = np.where(h.any(1), np.where(h, t, -np.inf).max(1), np.inf) if far else np.where(h, t, np.inf).min(1)
    return hit


def _above_top(Parm, cover, bins=32, axis=(0.0, 0.063), y_range=(0.25, 0.6), fade=(0.014, 0.005)):
    """0..1 per point: 1 where it is above the cover's top edge at its angle around the body axis
    (fading in from fade[0] below the edge to fade[1] below it), 0 below / outside y_range."""
    def angle_bin(p):
        th = np.arctan2(p[:, 0] - axis[0], p[:, 2] - axis[1])
        return ((th + np.pi) / (2 * np.pi) * bins).astype(int) % bins
    V = cover.Parm
    band = (V[:, 1] > y_range[0]) & (V[:, 1] < y_range[1])
    top = np.full(bins, -np.inf)  # the cover's highest point in each angle bin
    np.maximum.at(top, angle_bin(V[band]), V[band, 1])
    top[~np.isfinite(top)] = y_range[1]  # bins it doesn't reach: nothing to sink
    y = Parm[:, 1]
    e = top[angle_bin(Parm)]
    k = np.clip((y - (e - fade[0])) / (fade[0] - fade[1]), 0, 1)
    k = k * k * (3 - 2 * k)
    return np.where((y > y_range[0]) & (y < y_range[1]), k, 0.0)


def _enclosed(I, covered, leg):
    """Uncovered vertices whose uncovered region (over the mesh edges) holds no leg vertex."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    e = e[~covered[e[:, 0]] & ~covered[e[:, 1]]]
    n = len(covered)
    _, label = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    open_labels = np.unique(label[~covered & leg])
    return ~covered & ~np.isin(label, open_labels)


def cover_morph(body, cover, P, N, eps, depth=0.0012, band=(0.003, 0.012), max_dist=0.05, over=False, clearance=0.006, waist=False,
                I=None, island=False, legs_below=0.2):
    """Morph deltas (geometry units) that sink legwear vertices under the skin where `cover` hides them.

    over=True instead pushes them out to `clearance` over the cover (a thick garment worn over it,
    like leg warmers over the shorts' legs), easing back to the normal offset outside it.

    P, N: garment positions / normals (geometry space); eps: each vertex's offset from the skin
    (armature units). band: distance (armature units) inside the cover's hem over which the
    garment goes from its normal offset to fully sunk. waist=True also sinks what is above the
    cover's top edge (see _above_top). island=True (needs the garment's triangles I) also sinks
    the uncovered patches the cover surrounds (e.g. seen through a swimsuit's open back): every
    uncovered region not joined to the legs (below legs_below) over the garment's own mesh.
    """
    M = body.M_bind
    s = M[0, 0]
    Parm = (np.c_[P, np.ones(len(P))] @ M.T)[:, :3]
    Narm = N @ np.linalg.inv(M[:3, :3]).T
    Narm /= np.linalg.norm(Narm, axis=1, keepdims=True) + 1e-12
    skin = Parm - Narm * eps[:, None]
    t_hit = _covered(skin, Narm, cover, max_dist, far=over)
    covered = np.isfinite(t_hit)
    if not over:
        # also sink what rises above the cover's waistline (e.g. tights over low-front snow pants),
        # so the cover's top edge is where the legwear ends while it is worn
        above = _above_top(Parm, cover) if waist else np.zeros(len(P))
        covered = covered | (above > 0)
        if island and I is not None and (~covered).any():
            covered = covered | _enclosed(I, covered, Parm[:, 1] < legs_below)
    if not covered.any():
        return None, covered
    if covered.all():
        w = np.ones(len(P))
    elif not over and covered.any():
        dist, _ = cKDTree(Parm[~covered]).query(Parm[covered])
        w = np.zeros(len(P))
        t = np.clip((dist - band[0]) / (band[1] - band[0]), 0, 1)
        w[covered] = t * t * (3 - 2 * t)
    else:
        w = np.zeros(len(P))
    if not over and waist:
        w = np.maximum(w, above)
    n = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
    if over:
        out = np.zeros(len(P))
        out[covered] = np.maximum(t_hit[covered] + clearance - eps[covered], 0)
        # spread the push to the neighbours so the shell stays smooth (no steps at the cover's hem)
        tree = cKDTree(Parm)
        for _ in range(3):
            nb = tree.query_ball_point(Parm, 0.006)
            out = np.maximum(out, np.array([out[i].mean() for i in nb]))
        return n * (out / s)[:, None], covered
    delta = -n * ((eps + depth) / s * w)[:, None]
    return delta, covered
