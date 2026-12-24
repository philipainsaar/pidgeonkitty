"""Even, seamless UVs for tights (used by build_legwear.py for the leggings and the net).

The old cylindrical mapping (angle around an axis that slides from each leg to the body centre)
swirls on the seat and around the tail hole, where that axis moves and the surface turns under.
Here the UVs follow two smooth directions over the mesh itself:
  v runs "down" the garment: along the gradient of a harmonic field that is 0 at the waist and 1 at
    the ankles (smooth everywhere, also over the seat and through the crotch);
  u runs around it: that direction turned 90 degrees in the surface.
u and v are then solved by least squares so their gradients match those directions at one texture
repeat per `tile` metres, which keeps the pattern the same size everywhere. To wrap around the body
and the legs the mesh is cut along hidden seams (centre back through the tail hole, both inseams);
across each seam u jumps by a whole number of repeats, so the pattern carries on unbroken.
"""
import heapq
import numpy as np
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.linalg import lsqr, spsolve


def _edges(T):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    return np.unique(np.sort(e, 1), axis=0)


def _path(X, E, start, goal, cost):
    """Shortest edge path start -> goal, edge weight = length * cost(edge midpoint)."""
    n = len(X)
    nb = [[] for _ in range(n)]
    for a, b in E:
        m = (X[a] + X[b]) / 2
        w = np.linalg.norm(X[a] - X[b]) * cost(m)
        nb[a].append((b, w)); nb[b].append((a, w))
    dist = np.full(n, np.inf); prev = np.full(n, -1); dist[start] = 0
    h = [(0.0, start)]
    while h:
        d, a = heapq.heappop(h)
        if a == goal: break
        if d > dist[a]: continue
        for b, w in nb[a]:
            if d + w < dist[b]:
                dist[b] = d + w; prev[b] = a; heapq.heappush(h, (d + w, b))
    path = [goal]
    while path[-1] != start:
        path.append(prev[path[-1]])
        if path[-1] < 0: raise RuntimeError("no seam path")
    return path[::-1]


def _boundary_loops(T):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    key = np.sort(e, 1)
    _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    return e[cnt[inv.ravel()] == 1]


def _cut(T, n, paths):
    """Split vertices along the seam paths. Returns new triangles, source vertex of every new
    vertex, and per path the (left, right) copies of each path vertex."""
    cut = {}
    for k, p in enumerate(paths):
        for a, b in zip(p[:-1], p[1:]):
            cut[(min(a, b), max(a, b))] = k
    on_cut = np.zeros(n, bool)
    for a, b in cut: on_cut[a] = on_cut[b] = True
    newT = T.copy()
    src = list(range(n))
    vert_tris = [[] for _ in range(n)]
    for t, tri in enumerate(T):
        for c in range(3):
            if on_cut[tri[c]]: vert_tris[tri[c]].append((t, c))
    for v in np.nonzero(on_cut)[0]:
        tris = vert_tris[v]
        # group the triangles around v into fans joined across non-cut edges
        parent = list(range(len(tris)))
        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]; i = parent[i]
            return i
        by_edge = {}
        for i, (t, c) in enumerate(tris):
            for w in (T[t][(c + 1) % 3], T[t][(c + 2) % 3]):
                e = (min(v, w), max(v, w))
                if e in cut: continue
                if e in by_edge: parent[find(i)] = find(by_edge[e])
                else: by_edge[e] = i
        groups = {}
        for i in range(len(tris)): groups.setdefault(find(i), []).append(i)
        for gi, members in enumerate(groups.values()):
            if gi == 0: continue
            nv = len(src); src.append(v)
            for i in members:
                t, c = tris[i]; newT[t, c] = nv
    src = np.array(src)
    # left / right copy of each path vertex: left = in the triangle that winds a -> b
    edge_tris = {}
    for t, tri in enumerate(T):
        for c in range(3):
            a, b = tri[c], tri[(c + 1) % 3]
            if (min(a, b), max(a, b)) in cut:
                edge_tris.setdefault((a, b), []).append((t, c))
    sides = []
    for k, p in enumerate(paths):
        pairs = set()
        for a, b in zip(p[:-1], p[1:]):
            left = edge_tris.get((a, b), []); right = edge_tris.get((b, a), [])
            if not left or not right: continue  # a boundary edge: nothing to join
            (tl, cl), (tr, cr) = left[0], right[0]
            # copies of a and b on each side
            la, lb = newT[tl, cl], newT[tl, (cl + 1) % 3]
            rb, ra = newT[tr, cr], newT[tr, (cr + 1) % 3]
            pairs.add((la, ra)); pairs.add((lb, rb))
        sides.append(sorted(pairs))
    return newT, src, sides


def _grad_ops(X, T):
    """Per triangle: area, unit normal, and the 3x3 matrix mapping its vertex values to the gradient."""
    a, b, c = X[T[:, 0]], X[T[:, 1]], X[T[:, 2]]
    n = np.cross(b - a, c - a)
    area2 = np.linalg.norm(n, axis=1) + 1e-20
    n = n / area2[:, None]
    # grad phi_i = n x (opposite edge) / (2A)
    g0 = np.cross(n, c - b) / area2[:, None]
    g1 = np.cross(n, a - c) / area2[:, None]
    g2 = np.cross(n, b - a) / area2[:, None]
    return area2 / 2, n, np.stack([g0, g1, g2], 1)  # (m,), (m,3), (m,3 verts,3 xyz)


def _harmonic(X, T, fixed, values):
    """Cotangent-Laplace solution with the given vertices fixed."""
    n = len(X)
    rows, cols, w = [], [], []
    for i, j, k in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        a, b, c = X[T[:, i]], X[T[:, j]], X[T[:, k]]
        u, v = a - c, b - c
        cot = (u * v).sum(1) / (np.linalg.norm(np.cross(u, v), axis=1) + 1e-20)
        rows += [T[:, i], T[:, j]]; cols += [T[:, j], T[:, i]]; w += [cot / 2, cot / 2]
    W = coo_matrix((np.concatenate(w), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n)).tocsr()
    L = W - coo_matrix((np.asarray(W.sum(1)).ravel(), (np.arange(n), np.arange(n))), shape=(n, n))
    free = ~fixed
    h = np.zeros(n); h[fixed] = values
    rhs = -L[free][:, fixed] @ h[fixed]
    h[free] = spsolve(L[free][:, free].tocsc(), rhs)
    return h


def _solve(Xc, Tc, target, pairs, n_seams, fixed_jumps=None, seam_weight=20.0, trust=None):
    """Least squares f on the cut mesh: grad f ~ target (per triangle), f[right] - f[left] = jump[k]
    across seam k. Unknown jumps are solved for unless fixed_jumps is given."""
    m = len(Tc); nv = len(Xc)
    area, _, G = _grad_ops(Xc, Tc)
    sw = np.sqrt(area) * (1 if trust is None else trust)
    rows, cols, vals, rhs = [], [], [], []
    r = 0
    for d in range(3):
        for i in range(3):
            rows.append(np.arange(m) + r); cols.append(Tc[:, i]); vals.append(G[:, i, d] * sw)
        rhs.append(target[:, d] * sw); r += m
    njump = 0 if fixed_jumps is not None else n_seams
    scale = np.sqrt(area.mean())
    for k, pk in enumerate(pairs):
        for left, right in pk:
            rows += [np.array([r]), np.array([r])]; cols += [np.array([right]), np.array([left])]
            vals += [np.array([seam_weight * scale]), np.array([-seam_weight * scale])]
            if fixed_jumps is None:
                rows.append(np.array([r])); cols.append(np.array([nv + k])); vals.append(np.array([-seam_weight * scale]))
                rhs.append(np.array([0.0]))
            else:
                rhs.append(np.array([seam_weight * scale * fixed_jumps[k]]))
            r += 1
    # gauge: first vertex at 0
    rows.append(np.array([r])); cols.append(np.array([0])); vals.append(np.array([scale])); rhs.append(np.array([0.0])); r += 1
    A = csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(r, nv + njump))
    x = lsqr(A, np.concatenate(rhs), atol=1e-12, btol=1e-12, iter_lim=20000)[0]
    return x[:nv], x[nv:]


def field_uv(X, N, T, top, tile, axis_z, ankle_y=None, bottom_below=0.13, stretch=False):
    """UVs (one repeat per `tile` metres in both directions) for a tights mesh.

    X, N: rest positions / normals (armature space, y up); T: triangles; top: vertex mask of the
    waist; the ankles are the other open edges below bottom_below (or the soles); axis_z: z of the legs' centre line (front is +z).
    ankle_y: for tights over the feet (no ankle opening), "down" below it simply follows -y.
    Returns new triangles, source vertex of every (new) vertex, UV, and the seam paths.
    """
    # weld: the body mesh is split along its own texture seams; join coincident vertices so the
    # garment is one connected surface (the output uses one copy of each)
    _, rep, canon = np.unique(np.round(X, 6), axis=0, return_index=True, return_inverse=True)
    canon = canon.ravel()
    X, N, top = X[rep], N[rep], top[rep]
    T = canon[T]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])]
    bottom = np.zeros(len(X), bool)
    edge_v = np.unique(_boundary_loops(T))
    bottom[edge_v[X[edge_v, 1] < bottom_below]] = True
    bottom |= X[:, 1] <= X[:, 1].min() + 0.004
    bottom &= ~top
    n = len(X)
    E = _edges(T)
    # --- seams --------------------------------------------------------------------------------
    back = X[:, 2] < axis_z
    ytop = X[top, 1].max()
    waist_back = np.nonzero(top & back)[0]
    waist_back = waist_back[np.argmin(np.abs(X[waist_back, 0]))]
    mid = np.abs(X[:, 0]) < 0.02
    crotch_c = np.nonzero(mid & (X[:, 1] > 0.08))[0]
    crotch = crotch_c[np.argmin(X[crotch_c, 1] + 0.3 * np.abs(X[crotch_c, 2] - axis_z))]
    bd = _boundary_loops(T)
    bverts = np.unique(bd)
    tail = bverts[(~top[bverts]) & (~bottom[bverts]) & back[bverts] & (X[bverts, 1] > X[crotch, 1] + 0.02)]
    stem_cost = lambda m: 1 + 400 * abs(m[0]) + (0 if m[2] < axis_z else 50)
    paths = []
    if len(tail):
        t_top = tail[np.argmax(X[tail, 1])]; t_bot = tail[np.argmin(X[tail, 1])]
        paths.append(_path(X, E, waist_back, t_top, stem_cost))
        paths.append(_path(X, E, t_bot, crotch, stem_cost))
    else:
        paths.append(_path(X, E, waist_back, crotch, stem_cost))
    for side in (-1, 1):
        leg = (np.sign(X[:, 0]) == side) & bottom
        cx = X[leg, 0].mean()
        # inner side of this leg's bottom: the bottom vertex closest to the body's centre line
        if ankle_y is None:
            end = np.nonzero(leg)[0][np.argmin(np.abs(X[leg, 0]) + 2 * np.abs(X[leg, 2] - axis_z))]
        else:  # closed over the foot: run the inseam down to the sole
            end = np.nonzero(leg)[0][np.argmin(X[leg, 1])]
        inseam_cost = (lambda s, cx: lambda m: 1 + 300 * abs(m[2] - axis_z) + (0 if np.sign(m[0]) == s and abs(m[0]) < abs(cx) else 30))(side, cx)
        paths.append(_path(X, E, crotch, end, inseam_cost))
    newT, src, pairs = _cut(T, n, paths)
    Xc = X[src]
    # --- directions -----------------------------------------------------------------------------
    if ankle_y is None:
        h = _harmonic(X, T, top | bottom, np.where(top[top | bottom], 0.0, 1.0))
    else:
        fixed = top | (X[:, 1] < ankle_y)
        h = _harmonic(X, T, fixed, np.where(top[fixed], 0.0, 1.0 + (ankle_y - X[fixed, 1]) / (ytop - ankle_y)))
    area, nrm, G = _grad_ops(X, T)
    tri_n = N[T].sum(1)
    flip = (nrm * tri_n).sum(1) < 0
    nrm[flip] *= -1
    gh = (G * h[T][:, :, None]).sum(1)
    gl = np.linalg.norm(gh, axis=1)
    down = gh / (gl[:, None] + 1e-20)
    # where the field barely changes (under the soles) its direction means little: let it count less
    trust = np.clip(gl / np.median(gl), 0.05, 1) ** 2
    around = np.cross(nrm, down)
    # --- solve -----------------------------------------------------------------------------------
    nseam = len(paths)
    v, _ = _solve(Xc, newT, down / tile, pairs, nseam, fixed_jumps=np.zeros(nseam), trust=trust)
    u, jumps = _solve(Xc, newT, around / tile, pairs, nseam, trust=trust)
    u, _ = _solve(Xc, newT, around / tile, pairs, nseam, fixed_jumps=np.round(jumps), trust=trust)
    v -= v[np.isin(src, np.nonzero(top)[0])].mean()
    if stretch:  # one stretch of the texture from the waist (v 0) to the ankles (v 1)
        v /= v[np.isin(src, np.nonzero(bottom)[0])].mean()
    return newT, rep[src], np.stack([u, v], 1), paths, np.round(jumps)
