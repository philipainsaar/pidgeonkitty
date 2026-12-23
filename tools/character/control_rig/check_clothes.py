"""Does skin poke through clothes? Old weights + shipped clips versus new weights + control-rig clips.

  blender -b --factory-startup -P check_clothes.py -- <dump dir> <control_rig_motion.json> <out.json> <shard> <shards> [tuned|unseen|weights]

  tuned    the frames used while tuning          unseen   other frames of the same four clips
  weights  clips that were NOT remade: shipped motion on both sides, only the weights differ

For every wearable: a body vertex counts as covered when, at rest, a ray along its normal meets the garment within
6 cm. It pokes through in a pose when that ray no longer meets the garment but the garment lies just behind the skin.
"""
import json, sys, time
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D, M, OUT, shard, shards, *mode = sys.argv[sys.argv.index('--') + 1:]; mode = mode[0] if mode else 'tuned'; D = Path(D); shard, shards = int(shard), int(shards)
rig = json.loads((D / 'rig.json').read_text()); new = json.loads(Path(M).read_text()); t0 = time.time()
CL = {'SnowboardCruise': (12, 36), 'SnowboardCarveLeft': (6, 30), 'SnowboardCarveRight': (6, 30), 'SnowboardOllie': (4, 10)}
if mode == 'unseen': CL = {'SnowboardCruise': (5, 16, 25, 40), 'SnowboardCarveLeft': (3, 14, 27, 35), 'SnowboardCarveRight': (3, 14, 27, 35), 'SnowboardOllie': (3, 5, 9, 14)}
if mode == 'weights': CL = {'Run': (3, 11), 'Dance_Happy': (30, 70), 'Hop_Soft': (24, 40), 'SnowboardTuck': (24,), 'SnowboardWipeout': (8, 14)}
def load(e):
    b = (D / e['file']).read_bytes(); n = e['verts']; f = np.frombuffer(b, np.float32, 19 * n)
    return f[:3 * n].reshape(n, 3).astype(float), f[3 * n:11 * n].reshape(n, 4, 2), f[11 * n:19 * n].reshape(n, 4, 2), np.frombuffer(b, np.uint32, e['indices'], 76 * n).reshape(-1, 3)
def skin(p, w, mats):
    h = np.c_[p, np.ones(len(p))]; out = np.zeros((len(p), 3))
    for k in range(4): out += w[:, k, 1:2] * np.einsum('nij,nj->ni', mats[w[:, k, 0].astype(int)][:, :3], h)
    return out
def normals(p, tri):
    n = np.zeros_like(p); f = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def pose(clip, f, isnew): return np.array((next(c for c in new['clips'] if c['name'] == clip)['deltas'] if isnew and mode != 'weights' else rig['clips'][clip]['frames'])[f]).reshape(-1, 4, 4).transpose(0, 2, 1)
P, Wo, Wn, T = load(rig['body']); key, first, inv = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True); T = inv.reshape(-1)[T]; P, Wo, Wn = P[first], Wo[first], Wn[first]
T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; N0 = normals(P, T)
poses = [(c, f, v, pose(c, f, v)) for c, fs in CL.items() for f in fs for v in (0, 1)]
body = []
for c, f, v, m in poses: q = skin(P, Wn if v else Wo, m); body.append((q, normals(q, T)))
res = []
for item in rig['items'][shard::shards]:
    parts = [load(e) for e in item['meshes']]; off = np.cumsum([0] + [len(p[0]) for p in parts]); G = np.concatenate([p[0] for p in parts]); go, gn = (np.concatenate([p[k] for p in parts]) for k in (1, 2)); gt = np.concatenate([p[3].astype(int) + o for p, o in zip(parts, off)])
    lo, hi = G.min(0) - .06, G.max(0) + .06; near = np.where(((P > lo) & (P < hi)).all(1))[0][::2]
    tree = lambda q: BVHTree.FromPolygons(q.tolist(), gt.tolist()); rest = tree(G); cov = [i for i in near if rest.ray_cast(Vector(P[i] + N0[i] * 1e-4), Vector(N0[i]), .06)[0] is not None]
    row = {'id': item['id'], 'label': item['label'], 'slot': item['slot'], 'covered': len(cov), 'old': {}, 'new': {}}
    if len(cov) >= 25:
        for (c, f, v, m), (q, n) in zip(poses, body):
            t = tree(skin(G, gn if v else go, m)); bad = 0; deep = 0.; at = []
            for i in cov:
                o, d = Vector(q[i]), Vector(n[i])
                if t.ray_cast(o + d * 1e-4, d, .10)[0] is None:
                    h = t.ray_cast(o - d * 1e-4, -d, .04)
                    if h[0] is not None and h[3] > .002: bad += 1; deep = max(deep, h[3]); at.append(P[i])
            s = row['new' if v else 'old'].setdefault(c, [0, 0.]); s[0] = max(s[0], bad / len(cov)); s[1] = max(s[1], deep)
            if v and bad / len(cov) >= row.get('worst', [0])[0]: row['worst'] = [bad / len(cov), c, f, np.mean(at, 0).round(2).tolist() if at else None]
    res.append(row)
Path(OUT).write_text(json.dumps(res)); print('SHARD', shard, len(res), round(time.time() - t0, 1), 's')
