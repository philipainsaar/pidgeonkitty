"""Build the control rig shared by all six Alien friends, animate it from moves.py, bake to the game's own 25 bones.

  blender -b --factory-startup -P build_control_rig.py -- <dump root> <out dir> [<i>/<n>] [<moves module>]

With <i>/<n> it only bakes that share of the moves to part_<i>.json (run the shares at the same time, then merge_motion.py).

<dump root>/<character>/ comes from dump_rig_data.mjs (the SHIPPED models, read-only). Writes
Aliens_ControlRig.blend and aliens_motion.json into <out dir>; no game file is touched.
Blender axes: +Z up, -Y front. "_L" is x < 0, as in the existing bone names. The rider's
travel direction is +X; the game owns travel, banking, jump height and flips.
"""
import bpy, json, math, sys, re
import numpy as np
from pathlib import Path
from mathutils import Matrix, Vector, Euler, Quaternion

ARGS = sys.argv[sys.argv.index('--') + 1:]; ROOT, OUT = map(Path, ARGS[:2]); PART = [int(x) for x in ARGS[2].split('/')] if len(ARGS) > 2 else None; OUT.mkdir(parents=True, exist_ok=True); DUMP = ROOT / 'cat'
sys.path.insert(0, str(Path(__file__).parent)); sys.dont_write_bytecode = True; import importlib; from soft_arms import CHAIN, bent, held; TAU = math.tau
if len(ARGS) > 3: sys.path.insert(0, str(Path(ARGS[3]).parent))
TABLE = importlib.import_module(Path(ARGS[3]).stem if len(ARGS) > 3 else 'moves'); MOVES, ON_SNOW = TABLE.MOVES, TABLE.ON_SNOW
REPO = Path(__file__).resolve().parents[3]
data = json.loads((DUMP / 'rig.json').read_text()); BONES = data['bones']; FPS = 24
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); Ci = C.inverted()   # glTF -> Blender
mat = lambda a: Matrix([a[i::4] for i in range(4)])                                       # column-major list
bind = {b: mat(data['bind'][b]) for b in BONES}
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene; scene.render.fps = FPS; scene.render.fps_base = 1
def link(o): scene.collection.objects.link(o); return o
def activate(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

# ---------------------------------------------------------------- the game's skeleton, bind pose
deform = link(bpy.data.objects.new('SmartRigArmature', bpy.data.armatures.new('SmartRigArmature')))
activate(deform); bpy.ops.object.mode_set(mode='EDIT')
for b in BONES:
    e = deform.data.edit_bones.new(b); e.head = (0, 0, 0); e.tail = (0, .06, 0); e.matrix = (C @ bind[b]).normalized()
# Left unparented on purpose: an Armature constraint adds to whatever a parent already did, so parented
# bones would move twice. The bake below rebuilds the game's real hierarchy from data['parent'].
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- control rig
rig = link(bpy.data.objects.new('Aliens_ControlRig', bpy.data.armatures.new('Aliens_ControlRig')))
activate(rig); bpy.ops.object.mode_set(mode='EDIT'); EB = rig.data.edit_bones
def bone(name, head, tail, parent=None, roll=0):
    e = EB.new(name); e.head = head; e.tail = tail; e.roll = roll; e.use_deform = False
    if parent: e.parent = EB[parent]
    return e
Y = Vector((0, .1, 0)); pos = lambda b: (C @ bind[b]).translation
bone('CTRL_root', (0, 0, 0), (0, .2, 0))
def flat(name, head, parent): h = Vector(head); return bone(name, h, h + Y, parent)      # axes = world axes
flat('CTRL_hips', (0, -.063, .27), 'CTRL_root'); flat('CTRL_chest', (0, -.063, .45), 'CTRL_hips')
flat('CTRL_head', (0, -.063, .75), 'CTRL_chest').inherit_scale = 'NONE'          # squash and breathing never touch face, arms or legs
for s, k, arm, ant in (('L', -1, ('Bone_013', 'Bone_012', 'Bone_011'), 'ACATX_Antenna_L_'), ('R', 1, ('Bone_018', 'Bone_017', 'Bone_016'), 'ACATX_Antenna_R_')):
    hip, knee, ankle = Vector((k * .200, -.062, .262)), Vector((k * .216, -.100, .155)), Vector((k * .216, -.068, .050))
    flat('CTRL_foot_' + s, ankle, 'CTRL_root'); flat('CTRL_knee_' + s, (k * .34, -.60, .155), 'CTRL_root')
    bone('MCH_thigh_' + s, hip, knee, 'CTRL_hips').inherit_scale = 'NONE'; bone('MCH_shin_' + s, knee, ankle, 'MCH_thigh_' + s).use_connect = True
    parent = 'CTRL_chest'
    for part, b in zip(('arm', 'forearm', 'hand'), arm): flat(f'CTRL_{part}_{s}', pos(b), parent).inherit_scale = 'NONE'; parent = f'CTRL_{part}_{s}'
    base, tip = pos(ant + 'Base'), pos(ant + 'Tip')
    bone('CTRL_antenna1_' + s, base, tip, 'CTRL_head'); bone('CTRL_antenna2_' + s, tip, tip + (tip - base), 'CTRL_antenna1_' + s).use_connect = True
base, tip = pos('ACATX_Tail_Base'), pos('ACATX_Tail_Tip')
bone('CTRL_tail1', base, tip, 'CTRL_hips').inherit_scale = 'NONE'; bone('CTRL_tail2', tip, tip + (tip - base) * .6, 'CTRL_tail1').use_connect = True
bpy.ops.object.mode_set(mode='OBJECT'); PB = rig.pose.bones
for p in PB: p.rotation_mode = 'XYZ' if p.name.startswith('CTRL_') and not re.search('antenna|tail', p.name) else 'QUATERNION'

def ik(angle):
    for s in 'LR':
        c = PB['MCH_shin_' + s].constraints.get('IK') or PB['MCH_shin_' + s].constraints.new('IK')
        c.target = rig; c.subtarget = 'CTRL_foot_' + s; c.pole_target = rig; c.pole_subtarget = 'CTRL_knee_' + s; c.chain_count = 2; c.use_stretch = False; c.pole_angle = angle[s]
def rest_error(s): return (PB['MCH_shin_' + s].head - rig.data.bones['MCH_shin_' + s].head_local).length
best = {}
for s in 'LR':                                         # pole angle = the one that leaves the rest pose alone
    trial = {}
    for a in [math.radians(x) for x in range(-180, 180, 4)]:
        ik({'L': a, 'R': a}); bpy.context.view_layer.update(); trial[a] = rest_error(s)
    best[s] = min(trial, key=trial.get)
ik(best); bpy.context.view_layer.update()

DRIVEN = {'Bone_000': 'CTRL_hips', 'Bone_001': 'CTRL_hips', 'Bone_010': 'CTRL_chest', 'Bone_009': 'CTRL_chest', 'Bone_008': 'CTRL_chest',
          'Bone_015': 'CTRL_head', 'Bone_014': 'CTRL_head', 'Bone_004': 'MCH_thigh_L', 'Bone_003': 'MCH_shin_L', 'Bone_002': 'CTRL_foot_L',
          'Bone_007': 'MCH_thigh_R', 'Bone_006': 'MCH_shin_R', 'Bone_005': 'CTRL_foot_R', 'Bone_013': 'CTRL_arm_L', 'Bone_012': 'CTRL_forearm_L', 'Bone_011': 'CTRL_hand_L',
          'Bone_018': 'CTRL_arm_R', 'Bone_017': 'CTRL_forearm_R', 'Bone_016': 'CTRL_hand_R', 'ACATX_Tail_Base': 'CTRL_tail1', 'ACATX_Tail_Tip': 'CTRL_tail2',
          'ACATX_Antenna_L_Base': 'CTRL_antenna1_L', 'ACATX_Antenna_L_Tip': 'CTRL_antenna2_L', 'ACATX_Antenna_R_Base': 'CTRL_antenna1_R', 'ACATX_Antenna_R_Tip': 'CTRL_antenna2_R'}
# Stubby plush legs: a full knee bend folds them like shorts. Each leg bone follows a soft mix of the
# hips, its IK bone and the locked foot instead, so the leg squashes and bulges like a stuffed toy.
SOFT = {f'MCH_{part}_{s}': ((f'MCH_{part}_{s}', ik_), ('CTRL_hips', h), (f'CTRL_foot_{s}', f)) for s in 'LR' for part, ik_, h, f in (('thigh', .50, .30, .20), ('shin', .50, .10, .40))}
for b, c in DRIVEN.items():
    k = deform.pose.bones[b].constraints.new('ARMATURE'); k.use_deform_preserve_volume = True
    for sub, w in SOFT.get(c, ((c, 1),)): t = k.targets.new(); t.target = rig; t.subtarget = sub; t.weight = w

# control shapes + colours: yellow centre, red x<0, blue x>0
def shape(name, pts, loops):
    m = bpy.data.meshes.new(name); m.from_pydata(pts, loops, []); o = bpy.data.objects.new(name, m); o.use_fake_user = True; return o
ring = [(math.cos(a), math.sin(a), 0) for a in np.linspace(0, math.tau, 32, endpoint=False)]; redge = [(i, (i + 1) % 32) for i in range(32)]
circle = shape('WGT_circle', ring, redge)
box = shape('WGT_box', [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], [(0, 1), (0, 2), (1, 3), (2, 3), (4, 5), (4, 6), (5, 7), (6, 7), (0, 4), (1, 5), (2, 6), (3, 7)])
ball = shape('WGT_ball', [(c * r[0], c * r[1], 0) for c in (1,) for r in ring] + [(r[0], 0, r[1]) for r in ring] + [(0, r[0], r[1]) for r in ring], [(i + 32 * k, (i + 1) % 32 + 32 * k) for k in range(3) for i in range(32)])
groups = {n: rig.data.collections.new(n) for n in ('Body', 'Legs', 'Arms', 'Dynamics', 'Mechanism')}
for p in PB:
    n = p.name; s = n[-2:]; w = circle; size = (.1,) * 3; g = 'Body'
    if n == 'CTRL_root': size = (.62, .62, .62)
    elif n == 'CTRL_hips': size = (.50, .44, .4)
    elif n == 'CTRL_chest': size = (.44, .40, .4)
    elif n == 'CTRL_head': size = (.62, .56, .5)
    elif 'foot' in n: w, size, g = box, (.19, .24, .05), 'Legs'
    elif 'knee' in n: w, size, g = ball, (.035,) * 3, 'Legs'
    elif 'arm' in n or 'hand' in n: w, size, g = ball, ((.13,) * 3 if 'CTRL_arm' in n else (.10,) * 3 if 'fore' in n else (.075,) * 3), 'Arms'
    elif 'antenna' in n or 'tail' in n: w, size, g = ball, (.06,) * 3, 'Dynamics'
    groups['Mechanism' if n.startswith('MCH') else g].assign(rig.data.bones[n])
    if n.startswith('MCH'): continue
    p.custom_shape = w; p.custom_shape_scale_xyz = size; p.use_custom_shape_bone_size = False
    p.color.palette = 'THEME01' if s == '_L' else 'THEME04' if s == '_R' else 'THEME09'
groups['Mechanism'].is_visible = False; rig.show_in_front = True; deform.hide_viewport = False

# ---------------------------------------------------------------- animation (hand-editable keys on controls)
EULER = ['root', 'hips', 'chest', 'head'] + [f'{p}_{s}' for p in ('arm', 'forearm', 'hand') for s in 'LR']

def curves(action):
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags: yield from bag.fcurves
def put(p, frame, **v):
    for path, x in v.items(): setattr(p, path, x); p.keyframe_insert(path, frame=frame, group=p.name)
def apply(pose, frame):
    for name in EULER: put(PB['CTRL_' + name], frame, rotation_euler=pose[name])
    put(PB['CTRL_root'], frame, location=pose['root@']); q, b = pose['squash'], pose['breath']
    put(PB['CTRL_hips'], frame, location=pose['hips@'], scale=(1 + .6 * q, 1 + .6 * q, 1 - q)); put(PB['CTRL_chest'], frame, scale=(1 + b, 1 + 1.3 * b, 1 + .4 * b))
    for s in 'LR':
        x, y, z, toe = pose['foot_' + s]; put(PB['CTRL_foot_' + s], frame, location=(x, y, z), rotation_euler=(toe, 0, 0))
        # 'knees': the point a knee looks at turns with the foot. For legs that trail behind, or it would lie in line with them and the knees turn apart.
        a = toe * pose.get('knees', 0); put(PB['CTRL_knee_' + s], frame, location=(x, y - .532 * (math.cos(a) - 1) - .105 * math.sin(a), z - .532 * math.sin(a) + .105 * (math.cos(a) - 1)))
def keyed(keys, f, what):
    k = sorted(keys); a = max(x for x in k if x <= f); b = min(x for x in k if x >= f); u = 0 if a == b else (f - a) / (b - a); return [p + (q - p) * u for p, q in zip(keys[a][what], keys[b][what])]
def blinks(n):                                         # quick natural blinks for moves without a shipped blink track
    c = [0] * (n + 1)
    for at in (.12, .56):
        for d, v in ((-2, .35), (-1, .85), (0, 1), (1, .7), (2, .25)): c[round(at * n) + d] = v
    return c

# "Dynamics": damped springs that chase each chain, like the video's Chain module
CHAINS = [(('CTRL_antenna1_L', 'CTRL_antenna2_L'), 2.5, .20, 2.6), (('CTRL_antenna1_R', 'CTRL_antenna2_R'), 2.6, .20, 2.6), (('CTRL_tail1', 'CTRL_tail2'), 2.9, .24, 2.0)]
def simulate(names, hz, damp, gain, parents, loop):
    """parents: per-frame matrix of the control the chain hangs from. Returns per-frame local quaternions per bone."""
    B = [rig.data.bones[n] for n in names]; PR = B[0].parent.matrix_local; n = len(parents); sub = 12; dt = 1 / FPS / sub
    rel = [PR.inverted() @ b.matrix_local for b in B]; tails = [PR.inverted() @ b.tail_local for b in B]
    goal = lambda f, i: parents[f] @ tails[i]
    state = [[goal(0, i).copy(), Vector()] for i in range(2)]; laps = 5 if loop else 1; out = []
    for lap in range(laps):
        out = []
        for f in range(n - 1 if loop else n):
            P = parents[f]; Pi = P.inverted(); qs = []; acc = Matrix.Identity(4)
            for i in range(2):                                     # aim each bone at its (exaggerated) spring point
                g = tails[i]; q = g + (Pi @ state[i][0] - g) * gain
                M = acc @ rel[i]; want = (q - M.translation).normalized(); now = (M.to_3x3() @ Vector((0, 1, 0))).normalized()
                turn = now.rotation_difference(want); axis, ang = turn.to_axis_angle(); ang = max(-.55, min(.55, ang)); turn = Quaternion(axis, ang)
                qs.append((M.to_quaternion().inverted() @ turn @ M.to_quaternion())); R4 = Matrix.Translation(M.translation) @ turn.to_matrix().to_4x4() @ Matrix.Translation(-M.translation); acc = R4 @ acc
            out.append(qs); nf = (f + 1) if f + 1 < n else f
            for k in range(sub):
                u = (k + 1) / sub
                for i in range(2):
                    w = TAU * hz * (1 if i == 0 else .82); g = goal(f, i).lerp(goal(nf, i), u); x, v = state[i]
                    v += ((g - x) * w * w - v * 2 * damp * w) * dt; x += v * dt
    if loop: out.append(out[0])
    return out

# ---------------------------------------------------------------- what the controls cannot do: worked out on the baked bones
def soft(W, pose):
    """Arms in one piece, or bent softly to where the pose wants the paw; a head pressed down like a cushion (`press`)."""
    D = {b: np.array(W[b] @ bind[b].inverted()) for b in BONES}; new = {}
    for s, chain in CHAIN.items():
        new.update({b: D[chain[0]] for b in chain[1:]})
        paw = pose and pose.get('paw_' + s)
        if paw:
            arm = np.linalg.inv(D['Bone_008']) @ D[chain[0]]
            if 'place' in paw: paw = held(s, D['Bone_008'], arm, **paw)
            new.update({b: D['Bone_008'] @ m for b, m in zip(chain, bent(s, arm, **paw))})
    q = pose.get('press', 0) if pose else 0
    if q:
        at = np.eye(4); at[:3, 3] = (0, .72, .07); squash = np.diag((1 + .45 * q, 1 - q, 1 + .45 * q, 1)); flat = D['Bone_015'] @ at @ squash @ np.linalg.inv(at) @ np.linalg.inv(D['Bone_015'])
        for b in BONES:
            if b in ('Bone_015', 'Bone_014') or 'Antenna' in b: new[b] = flat @ D[b]
    for b, d in new.items(): W[b] = Matrix(d.tolist()) @ bind[b]
    return W
def firm():
    """The points of the cat that carry it: no ears, antennae or tail, which fold on the snow (components/snow360SnowFold.js)."""
    e = data['body']; n = e['verts']; f = np.frombuffer((DUMP / e['file']).read_bytes(), np.float32, 19 * n); p = f[:3 * n].reshape(n, 3); w = f[11 * n:].reshape(n, 4, 2); swing = sum(w[:, k, 1] * np.isin(w[:, k, 0], [i for i, b in enumerate(BONES) if b.startswith('ACATX')]) for k in range(4))
    keep = np.flatnonzero((swing < .02) & ~((p[:, 1] > 1.28) & (abs(p[:, 0]) > .2)))[::3]; return np.c_[p[keep], np.ones(len(keep))], w[keep, :, 0].astype(int), w[keep, :, 1]
FIRM = firm()
def on_snow(rows, sink):
    """Puts every frame on the snow, `sink` metres deep (soft things give way), and smooths the way."""
    p, ix, w = FIRM; low = []
    for W in rows: M = np.array([W[b] @ bind[b].inverted() for b in BONES]); low.append(np.einsum('vk,vkj,vj->v', w, M[ix][:, :, 1, :], p).min())
    up = -np.array(low) - np.array(sink); up = np.convolve(np.r_[up[-2], up, up[1]], (.25, .5, .25), 'valid'); up[0] = up[-1] = 0
    for W, y in zip(rows, up):
        for b in BONES: W[b] = Matrix.Translation((0, float(y), 0)) @ W[b]

motions = []; report = {}
if PART: MOVES = dict(sorted(MOVES.items(), key=lambda m: -m[1][0])[PART[0]::PART[1]])       # longest first, so the shares take equally long
rig.animation_data_create()
for name, (end, loop, src, step, antenna, tail, about) in MOVES.items():
    a = bpy.data.actions.new(name); a.use_fake_user = True; rig.animation_data.action = a
    keys = {f: src(f / end) for f in range(0, end + 1, step)} if callable(src) else src; shut = [src(f / end)['eyes'] for f in range(end + 1)] if callable(src) else [keyed({k: {'eyes': [p['eyes']]} for k, p in src.items()}, f, 'eyes')[0] for f in range(end + 1)] if all(p['eyes'] is not None for p in src.values()) else [None]
    for f, pose in keys.items(): apply(pose, f)
    for fc in curves(a):
        for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED' if not loop else 'AUTO'
        if loop: fc.modifiers.new('CYCLES')
        fc.update()
    parents = {'CTRL_head': [], 'CTRL_hips': []}
    for f in range(end + 1):
        scene.frame_set(f)
        for k in parents: parents[k].append(PB[k].matrix.copy())
    for names, hz, damp, gain in CHAINS:
        is_tail = 'tail' in names[0]; sim = simulate(names, hz, damp, gain * (tail if is_tail else antenna), parents[rig.data.bones[names[0]].parent.name], loop); extra = 'tail' if is_tail else 'ant_' + names[0][-1]
        for f, qs in enumerate(sim):
            side, lift = src(f / end)[extra] if callable(src) else keyed(keys, f, extra)
            for i, (n, q) in enumerate(zip(names, qs)):                 # springs + the keyed swish, both split over the chain
                M = rig.data.bones[n].matrix_local.to_quaternion(); turn = Euler((-lift * .5, 0, side * .5) if is_tail else (lift * .5, side * .5, 0)).to_quaternion()
                put(PB[n], f, rotation_quaternion=M.inverted() @ turn @ M @ q)
    a.use_frame_range = True; a.frame_start = 0; a.frame_end = end; a.use_cyclic = loop
    rows = []; raised = []
    for f in range(end + 1):                                       # bake: world(bone) = delta * bind
        scene.frame_set(f); W = {}; raised.append([round(.55 + PB['CTRL_arm_L'].rotation_euler.y, 3), round(.55 - PB['CTRL_arm_R'].rotation_euler.y, 3)])
        for b in BONES:
            d = deform.pose.bones[b].matrix @ deform.data.bones[b].matrix_local.inverted(); W[b] = Ci @ d @ C @ bind[b]
        rows.append(soft(W, src(f / end) if callable(src) else None))
    if name in ON_SNOW: on_snow(rows, [src(f / end).get('sink', 0) for f in range(end + 1)])
    channels = []; times = [round(f / FPS, 6) for f in range(end + 1)]; local = {}
    for b in BONES:
        par = data['parent'].get(b); T, Q, S = [], [], []; prev = None; local[b] = []
        for W in rows:
            t, q, s = ((W[par].inverted() @ W[b]) if par else W[b]).decompose()
            if prev and prev.dot(q) < 0: q.negate()
            prev = q; T.append([round(x, 6) for x in t]); Q.append([round(x, 6) for x in (q.x, q.y, q.z, q.w)]); S.append([round(x, 5) for x in s]); local[b].append(Matrix.LocRotScale(t, q, s))
        for path, v in (('translation', T), ('rotation', Q), ('scale', S)):
            if all(max(abs(x - y) for x, y in zip(row, v[0])) < 2e-5 for row in v): channels.append({'node': b, 'path': path, 'times': [0], 'values': v[:1]})
            else: channels.append({'node': b, 'path': path, 'times': times, 'values': v})
    played = []; skew = 0                               # what the game will really show: local tracks multiplied back up
    for f, W in enumerate(rows):
        G = {}
        def up(b):
            if b not in G: par = data['parent'].get(b); G[b] = (up(par) @ local[b][f]) if par else local[b][f]
            return G[b]
        for b in BONES: skew = max(skew, max(abs(x) for r in range(3) for x in (up(b) - W[b])[r]))
        played.append(G)
    shipped = name in data['clips']; eyes = [round(x, 3) for x in shut] if any(x is not None for x in shut) else None if shipped else blinks(end)
    motions.append({'name': name, 'duration': end / FPS, 'frames': end + 1, 'loop': loop, 'new': not shipped, 'description': about, 'eyes': eyes, 'raise': raised, 'channels': channels,
                    'deltas': [[[round(x, 5) for col in (G[b] @ bind[b].inverted()).col for x in col] for b in BONES] for G in played]})
    foot = [max(abs(x) for r in range(3) for x in ((W[b] @ bind[b].inverted()) - Matrix.Identity(4))[r]) for W in rows for b in ('Bone_002', 'Bone_005')]
    ang = lambda b: math.degrees(max((W[b] @ bind[b].inverted()).to_quaternion().angle for W in rows))
    ant = [(W['ACATX_Antenna_L_Tip'].to_quaternion().rotation_difference(W['Bone_014'].to_quaternion()) @ (bind['ACATX_Antenna_L_Tip'].to_quaternion().rotation_difference(bind['Bone_014'].to_quaternion())).inverted()).angle for W in rows]
    report[name] = {'foot_move': round(max(foot), 4), 'skew': round(skew, 4), 'thigh_deg': round(ang('Bone_004'), 1), 'shin_deg': round(ang('Bone_003'), 1), 'hips_drop': round(max(-(W['Bone_000'] @ bind['Bone_000'].inverted()).translation.y for W in rows), 4),
                    'antenna_deg': round(math.degrees(max(min(x, TAU - x) for x in ant)), 1), 'loop_gap': max(abs(x) for b in BONES for r in range(4) for x in (rows[0][b] - rows[-1][b])[r]) if loop else None}
(OUT / (f'part_{PART[0]}.json' if PART else 'aliens_motion.json')).write_text(json.dumps({'fps': FPS, 'source': 'Aliens_ControlRig.blend', 'coordinateSystem': 'glTF local TRS, +Y up, +Z front', 'bones': BONES, 'bind': data['bind'], 'parent': data['parent'], 'clips': motions}, separators=(',', ':')))
print('POLE', {k: round(math.degrees(v)) for k, v in best.items()})
for k, v in report.items(): print('CLIP', k, json.dumps(v))

if PART: print('PART DONE'); sys.stdout.flush(); import os; os._exit(0)

# ---------------------------------------------------------------- the bodies, weighted with the new rule
def load(where, entry):
    b = (where / entry['file']).read_bytes(); n = entry['verts']; f = np.frombuffer(b, np.float32, 3 * n + 16 * n).copy()
    return f[:3 * n].reshape(n, 3), f[3 * n:11 * n].reshape(n, 4, 2), f[11 * n:19 * n].reshape(n, 4, 2), np.frombuffer(b, np.uint32, entry['indices'], 19 * n * 4).reshape(-1, 3)
def add_mesh(name, where, entry, colour, BONES):
    p, _, w, tri = load(where, entry); key_, first, inv = np.unique(np.round(p, 5), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    m = bpy.data.meshes.new(name); m.from_pydata([(a, -c, b) for a, b, c in p[first]], [], [t for t in inv[tri].tolist() if len(set(t)) == 3]); m.validate(); m.shade_smooth()
    o = link(bpy.data.objects.new(name, m)); mt = bpy.data.materials.new(name); mt.diffuse_color = (*colour, 1)
    bs = next(x for x in mt.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); bs.inputs['Base Color'].default_value = (*colour, 1); bs.inputs['Roughness'].default_value = .8; m.materials.append(mt)
    vg = [o.vertex_groups.new(name=b) for b in BONES]
    for i, row in enumerate(w[first]):
        for b, x in row:
            if x > 0: vg[int(b)].add([i], float(x), 'ADD')
    o.parent = deform; md = o.modifiers.new('Skeleton', 'ARMATURE'); md.object = deform; return o
for c, colour in {'cat': (.55, .74, .30), 'bear': (.50, .27, .12), 'penguin': (.30, .58, .85), 'koala': (.72, .76, .88), 'kangaroo': (.90, .78, .38), 'tiger': (.92, .48, .08)}.items():
    d = json.loads((ROOT / c / 'rig.json').read_text()); o = add_mesh('Body_' + c, ROOT / c, d['body'], colour, d['bones']); o.hide_set(c != 'cat'); o.hide_render = c != 'cat'
deform.hide_set(True); activate(rig); rig.animation_data.action = bpy.data.actions['Idle_Breathe']; scene.frame_start, scene.frame_end = 0, 119; scene.frame_set(0)
bpy.ops.object.mode_set(mode='POSE')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'Aliens_ControlRig.blend'), compress=True); print('SAVED')
