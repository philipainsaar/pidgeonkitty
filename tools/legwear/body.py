"""Load a dumped character body (dump_body.mjs) into numpy, in armature rest space."""
import json
import numpy as np


def quat_to_mat(q):
    x, y, z, w = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ])


def trs(n):
    m = np.eye(4)
    m[:3, :3] = quat_to_mat(n.get("r") or [0, 0, 0, 1]) * np.array(n.get("s") or [1, 1, 1])
    m[:3, 3] = n.get("t") or [0, 0, 0]
    return m


class Body:
    def __init__(self, json_path, bin_path):
        d = json.load(open(json_path))
        raw = open(bin_path, "rb").read()

        def get(rec):
            dt = np.float32 if rec["type"] == "f32" else np.uint32
            return np.frombuffer(raw, dt, count=rec["length"], offset=rec["offset"]).astype(np.float64 if dt == np.float32 else np.int64)

        self.d = d
        p = d["prims"][0]
        self.P = get(p["POSITION"]).reshape(-1, 3)
        self.N = get(p["NORMAL"]).reshape(-1, 3)
        self.J = get(p["JOINTS_0"]).reshape(-1, 4).astype(int)
        self.W = get(p["WEIGHTS_0"]).reshape(-1, 4)
        self.I = get(p["indices"]).reshape(-1, 3).astype(int)
        self.targets = [get(t).reshape(-1, 3) for t in p["targets"]]
        self.target_names = d["targetNames"]
        self.ibm = get(d["ibm"]).reshape(-1, 4, 4).transpose(0, 2, 1)  # column-major -> row-major
        nodes = d["nodes"]
        self.nodes = nodes
        self.joints = d["joints"]
        self.joint_names = [nodes[i]["name"] for i in self.joints]
        parent = {}
        for i, n in enumerate(nodes):
            for c in n.get("children") or []:
                parent[c] = i
        self.parent = parent
        arm = d["armature"]

        def rest_arm(i):
            m = np.eye(4)
            while i is not None and i != arm:
                m = trs(nodes[i]) @ m
                i = parent.get(i)
            return m
        self.bone_rest = np.array([rest_arm(i) for i in self.joints])  # armature space
        # geometry -> armature rest space (same for every joint of a proper skin)
        mb = self.bone_rest[0] @ self.ibm[0]
        self.M_bind = mb
        self.Parm = (np.c_[self.P, np.ones(len(self.P))] @ mb.T)[:, :3]
        self.Narm = self.N @ np.linalg.inv(mb[:3, :3]).T
        self.Narm /= np.linalg.norm(self.Narm, axis=1, keepdims=True) + 1e-12
        self.bone_pos = self.bone_rest[:, :3, 3]
