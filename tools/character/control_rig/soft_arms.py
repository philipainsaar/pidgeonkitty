"""Soft arms: spreads the turn of an arm over its three bones, so it bends like a plush arm instead of folding at the shoulder.

Only moves whose pose says where a paw goes (`paw_L` / `paw_R` in moves.py) use this. In all others the whole arm turns in one
piece. Places are glTF axes (+Y up, +Z the front), metres, seen from the resting chest. How the skin is shared between the
three bones is in components/snow360LegField.js."""
import numpy as np
CHAIN = {'L': ('Bone_013', 'Bone_012', 'Bone_011'), 'R': ('Bone_018', 'Bone_017', 'Bone_016')}
AT = (0., .09, .175); PAW = .2                                       # where along the arm the three bones sit, and the middle of the paw
TURNED = (.4, .75, 1)                                                # how much of the whole turn each of them has done
def turn(axis, ang): K = np.array(((0, -axis[2], axis[1]), (axis[2], 0, -axis[0]), (-axis[1], axis[0], 0))); return np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
def way_of(R):
    ang = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)); a = np.array((R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1])); n = np.linalg.norm(a); return (a / n if n > 1e-9 else np.array((0, 1., 0))), ang
def between(a, b): c = np.cross(a, b); n = np.linalg.norm(c); return np.eye(3) if n < 1e-9 else turn(c / n, np.arctan2(n, a @ b))

REACH = PAW                                                          # as far as a paw gets from its shoulder: arms keep their length
def slid(k, slide): return np.array((-k * slide[0], slide[2] if len(slide) > 2 else 0, slide[1]))
def held(side, chest, arm, place, slide=(0, 0), on=1, reach=REACH):
    """For bent(): a paw that holds on to `place` = (out, up, front) in the world, wherever the chest (its move, 4 x 4) goes. Out of reach it lets go."""
    k = -1 if side == 'L' else 1; p = np.linalg.inv(chest) @ np.array((k * place[0], place[1], place[2], 1.)); S = np.array((.35 * k, .564, .1)) + slid(k, slide); d = p[:3] - S; far = np.linalg.norm(d)
    p = S + d * min(1, reach / far); return dict(on=on, at=(k * p[0], p[1], p[2]), slide=slide, to=d / far)

def bent(side, arm, on, at, lift=0, fwd=0, slide=(0, 0), to=None):
    """The three bones as moves (4 x 4) from the resting arm, seen from the chest.
    arm = the arm in one piece, as the controls have it; on 0..1 = how far it goes over to the bent one; at = (out, y, z) of the paw's middle;
    lift, fwd = how the paw is turned (radians, like up and fwd of an arm), or to = where the arm points; slide = (in, forward, up), how far the shoulder goes along."""
    k = -1 if side == 'L' else 1; S = np.array((.35 * k, .564, .1)); W = np.array((.791 * k, -.561, .246)); W /= np.linalg.norm(W)
    if on < 1e-6: return [arm] * 3
    axis0, ang0 = way_of(arm[:3, :3]); start = turn(axis0, ang0 * (1 - on)); R = turn(np.array((0, 1., 0)), -k * fwd * on) @ turn(np.array((0, 0, 1.)), k * lift * on) @ start
    if to is not None: R = turn(*way_of(between(start @ W, to) @ start)[:1], way_of(between(start @ W, to) @ start)[1] * on) if on < 1 else between(start @ W, to) @ start
    P0 = S + (1 - on) * (arm[:3, :3] @ S + arm[:3, 3] - S) + slid(k, slide) * on
    straight = P0 + R @ W * PAW; P1 = straight + (np.array((k * at[0], at[1], at[2])) - straight) * on; far = np.linalg.norm(P1 - P0); axis, ang = way_of(R)
    ends = (P0, turn(axis, ang * (1 + (TURNED[0] - 1) * on)) @ W * far, P1, R @ W * far); out = []
    for u, share in zip(AT, TURNED):                                 # a smooth curve from the shoulder to the paw
        t = u / PAW; p = sum(x * y for x, y in zip((2*t**3 - 3*t*t + 1, t**3 - 2*t*t + t, -2*t**3 + 3*t*t, t**3 - t*t), ends)); g = sum(x * y for x, y in zip((6*t*t - 6*t, 3*t*t - 4*t + 1, -6*t*t + 6*t, 3*t*t - 2*t), ends))
        Q = turn(axis, ang * (1 + (share - 1) * on)); Q = between(Q @ W, g / np.linalg.norm(g)) @ Q; M = np.eye(4); M[:3, :3] = Q; M[:3, 3] = p - Q @ (S + u * W); out.append(M)
    return out
