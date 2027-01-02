"""Every move of the Alien friends, as poses on the control rig. Edit numbers here, then run build_control_rig.py.

All six characters share one skeleton, so each move is written once. Angles are radians, distances metres.
Body axes: x = the rider's travel direction, -y = the character's front, z = up.
  pitch + leans forward, roll + leans toward +x, yaw + turns toward +x
  arms: up 0 = hanging, 1.1 = straight out, 2 = raised high; fwd + swings toward the front (1.5 = paws on the tummy)
  paw_L / paw_R: a softly bent arm (soft_arms.py); press: the head squashed like a cushion (.15 = 15% flatter); sink: metres pressed into the snow
  eyes: 0 open, LASH = happily closed (a full 1 hides the lash line, half closed looks sly)
"L" is x < 0 and "R" is x > 0, as in the existing bone names.
"""
import math
TAU = math.tau; sin, cos = math.sin, math.cos; LASH = .95

def smooth(a, b, v): u = min(1, max(0, (v - a) / (b - a))) if b != a else float(v >= b); return u * u * (3 - 2 * u)
def tr(t, *keys):
    """Eased track through (time 0..1, value) keys that wraps around, so every loop closes exactly."""
    t %= 1; k = [(keys[-1][0] - 1, keys[-1][1]), *keys, (keys[0][0] + 1, keys[0][1])]
    for (a, x), (b, y) in zip(k, k[1:]):
        if a <= t <= b: return x + (y - x) * smooth(a, b, t)
    return keys[0][1]
def flow(t, *k):
    """A smooth way through (time, value) keys that never overshoots and does not stop at each of them."""
    n = len(k); d = [(k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]) for i in range(n - 1)]; m = [0] + [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d, d[1:])] + [0]
    for i in range(n - 1):
        if t <= k[i + 1][0] or i == n - 2: h = k[i + 1][0] - k[i][0]; u = min(1, max(0, (t - k[i][0]) / h)); return k[i][1] * (1 + 2 * u) * (1 - u) ** 2 + h * m[i] * u * (1 - u) ** 2 + k[i + 1][1] * u * u * (3 - 2 * u) + h * m[i + 1] * u * u * (u - 1)
def pulse(t, a, b, c, d): return smooth(a, b, t) * (1 - smooth(c, d, t))      # rise a-b, hold, fall c-d

def pose(z=0, y=0, x=0, pitch=0, roll=0, yaw=0, chest=0, croll=0, cyaw=0, head=0, hroll=0, hyaw=0,
         L=(0, 0), R=(0, 0), squash=0, breath=0, root=(0, 0, 0), spin=0, footL=(0, 0, 0, 0), footR=(0, 0, 0, 0), tail=(0, 0), antL=(0, 0), antR=(0, 0), eyes=None):
    """L / R = (up, fwd, bend, twist, hand); foot = (x, y, z, toe pitch); tail and antennae = (sideways, up / forward) on top of the springs.
    knees=1 beside it: the knees turn with the feet, for legs that trail behind."""
    L, R = (tuple(a) + (0,) * (5 - len(a)) for a in (L, R))
    return {'root@': root, 'root': (0, 0, spin), 'hips@': (x, y, z), 'hips': (pitch, roll, yaw), 'squash': squash, 'breath': breath,
            'chest': (chest, croll, cyaw), 'head': (head, hroll, hyaw),
            'arm_L': (L[3], -.55 + L[0], L[1]), 'arm_R': (R[3], .55 - R[0], -R[1]),
            'forearm_L': (0, L[2] * .6, L[2]), 'forearm_R': (0, -R[2] * .6, -R[2]), 'hand_L': (0, L[4], 0), 'hand_R': (0, -R[4], 0),
            'foot_L': footL, 'foot_R': footR, 'tail': tail, 'ant_L': antL, 'ant_R': antR, 'eyes': eyes}

# ------------------------------------------------------------------ riding loops
def cruise(t):
    p = TAU * t; b = .075 * sin(2 * p - 1.2)
    return pose(-.044 + .012 * sin(2 * p), .012 + .005 * sin(2 * p - .5), .016 * sin(p), 0, .012 + .045 * sin(p), .05 + .02 * sin(p),
                .09 + .035 * sin(2 * p - .7), -.055 * sin(p - .5), .04 + .035 * sin(p - .4), -.07 - .03 * sin(2 * p - 1.3), .035 * sin(p - .9), .17 + .05 * sin(p - .8),
                (.17 + b + .05 * sin(p), .14 + .05 * sin(p - .8), .05 * sin(2 * p - 2)), (.21 + b - .05 * sin(p), .16 - .05 * sin(p - .8), .05 * sin(2 * p - 2)))
def carve_left(t):                                      # heel side: sit back, chest and arms forward
    p = TAU * t; b = sin(2 * p)
    return pose(-.054 + .008 * b, .058 + .005 * b, .006 * sin(p), .07, -.03, .05, .15 + .03 * sin(2 * p - .7), .03 * sin(p - .5), .06,
                -.10 - .02 * sin(2 * p - 1.3), .03 * sin(p - .9), .22 + .03 * sin(p - .8),
                (.27 + .06 * sin(2 * p - 1.2), .30 + .03 * sin(p), .08 + .04 * sin(2 * p - 2)), (.42 + .06 * sin(2 * p - 1.4), .24 + .03 * sin(p - .6), .05 + .04 * sin(2 * p - 2)))
def carve_right(t):                                     # toe side: hips and knees press over the toes, chest open
    p = TAU * t; b = sin(2 * p)
    return pose(-.050 + .008 * b, -.052 - .005 * b, .006 * sin(p), -.09, .03, .04, -.07 + .035 * sin(2 * p - .7), -.03 * sin(p - .5), .05,
                .07 - .025 * sin(2 * p - 1.3), -.03 * sin(p - .9), .26 + .03 * sin(p - .8),
                (.44 + .06 * sin(2 * p - 1.2), -.04 + .03 * sin(p), .03 * sin(2 * p - 2)), (.36 + .06 * sin(2 * p - 1.4), .06 + .03 * sin(p - .6), .03 * sin(2 * p - 2)))
def tuck(t):                                            # small and fast: low, arms swept back, eyes on the slope
    p = TAU * t; b = sin(2 * p); q = sin(6 * p)
    return pose(-.066 + .006 * b + .0015 * q, .020, .005 * sin(p), .08, .012 * sin(p), .06, .20 + .02 * sin(2 * p - .6), -.015 * sin(p - .5), .05,
                -.20 - .015 * sin(2 * p - 1.2), .02 * sin(p - .8), .16 + .02 * sin(p - .8),
                (.16 + .03 * sin(2 * p - 1) + .008 * q, -.34), (.19 + .03 * sin(2 * p - 1.2) - .008 * q, -.30))
def board_idle(t):                                      # waiting at the start: soft knees, a look down the slope
    p = TAU * t; b = sin(2 * p); look = tr(t, (0, 0), (.14, 0), (.26, 1), (.46, 1), (.60, -.45), (.76, -.45), (.90, 0))
    return pose(-.022 + .008 * b, .004, .012 * sin(p), 0, .025 * sin(p), .04 * look, .035 + .012 * sin(2 * p - .6), -.03 * sin(p - .5), .05 * look,
                -.03 - .012 * sin(2 * p - 1.1), -.07 * look + .015 * sin(p), .22 * look, (.10 + .04 * sin(2 * p - 1), .05), (.10 + .04 * sin(2 * p - 1.1), .05), breath=.010 * b)

# ------------------------------------------------------------------ one-shots on the board: (frame: pose)
def air(z, y=0, x=0, roll=0, pitch=0, chest=0, head=0, up=.17, fwd=.14, lead=0, yaw=0, bend=0, squash=0):
    return pose(z, y, x, pitch, roll, .05 + yaw, chest, -roll * .5, .04 + yaw, head, -roll * .4, .17, (up, fwd, bend), (up + lead, fwd, bend), squash)
# The game starts Ollie after take-off and shows about 0.3 s unless a flip runs: pop first, then tuck.
OLLIE = {0: air(-.060, .010, chest=.15, head=-.09, up=.04, fwd=-.06), 2: air(-.026, .004, .008, -.05, chest=.06, head=-.06, up=.28, fwd=.08, lead=.06),
         4: air(.010, -.006, .014, -.10, chest=-.09, head=.05, up=.56, fwd=.12, lead=.08), 7: air(-.046, .006, .006, -.05, chest=.08, head=-.06, up=.50, fwd=.22, lead=.04, bend=.05),
         10: air(-.064, .014, chest=.15, head=-.10, up=.42, fwd=.26, bend=.08), 13: air(-.054, .010, chest=.11, head=-.07, up=.46, fwd=.20, bend=.05),
         16: air(-.016, .002, chest=.04, head=-.03, up=.36, fwd=.14), 18: air(-.044, .012, chest=.10, head=-.07, up=.22, fwd=.14)}
FLY = air(-.030, .006, chest=.05, head=-.04, up=.40, fwd=.14)                                    # neutral mid-air pose shared by the tricks
LANDING = {0: air(-.018, chest=.03, head=-.03, up=.50, fwd=.12), 2: air(-.074, .020, chest=.20, head=-.12, up=.95, fwd=.24, squash=.050), 3: air(-.078, .022, chest=.23, head=-.13, up=.85, fwd=.26, squash=.055),
           6: air(-.020, .002, chest=.02, head=-.02, up=.20, fwd=.10, squash=-.022), 9: air(-.054, .014, chest=.12, head=-.08, up=.22, fwd=.16, squash=.012), 12: air(-.044, .012, chest=.09, head=-.07, up=.18, fwd=.14)}
def grab(n, hold):                                      # reach, squeeze into the grab, a tiny pulse while held, let go
    a, b = hold(0), hold(1); return {0: FLY, 2: air(-.010, chest=-.02, head=.02, up=.62, fwd=.08), round(n * .32): a, round(n * .54): b, round(n * .74): a, n: FLY}
INDY = grab(18, lambda k: pose(-.066 - .004 * k, .006, .004, .10, -.05, .03, .22, -.10, .10, -.14, .03, .08, (.10, .86, .16), (1.35 + .08 * k, .02), tail=(0, .10)))
METHOD = grab(23, lambda k: pose(-.052 - .004 * k, -.036, .004, -.12, .05, .04, -.16 - .02 * k, .08, .08, .12, -.05, .16, (1.50 + .08 * k, .16), (.14, -.52), tail=(0, .16)))
TAILGRAB = grab(19, lambda k: pose(-.058 - .004 * k, .006, -.026, .04, -.11, -.04, .12, -.14, -.05, -.06, -.04, -.10, (.26, .10, -.06), (1.35 + .08 * k, .10), tail=(0, .12)))
NOSEGRAB = grab(19, lambda k: pose(-.058 - .004 * k, .006, .026, .04, .11, .08, .12, .14, .08, -.06, .04, .24, (1.35 + .08 * k, .10), (.26, .10, -.06), tail=(0, .12)))
FRONTFLIP = {0: FLY, 2: air(.004, chest=-.08, head=.05, up=.78, fwd=.10, squash=-.02), 6: pose(-.076, .020, 0, .14, 0, .02, .30, 0, .02, .10, 0, .04, (.24, .74, .16), (.24, .74, .16), .015),
             13: pose(-.074, .018, 0, .13, 0, .02, .28, 0, .02, .08, 0, .06, (.26, .70, .16), (.26, .70, .16), .012), 18: air(-.006, chest=-.04, head=.02, up=.72, fwd=.10, squash=-.015), 22: FLY}
REMOUNT = {0: air(-.030, chest=.08, head=-.05, up=.10, fwd=.04), 3: air(-.072, .016, chest=.20, head=-.12, up=.02, fwd=-.22, squash=.030), 6: air(.012, -.004, chest=-.06, head=.04, up=1.35, fwd=.12, lead=.08, squash=-.030),
           10: air(-.040, .006, chest=.06, head=-.04, up=1.10, fwd=.18, lead=.05), 14: air(-.016, .002, chest=.02, head=-.02, up=.56, fwd=.14), 19: air(-.044, .012, chest=.09, head=-.07, up=.30, fwd=.14)}
def flop(up_l, up_r, fl, fr, chest, croll, head, hroll, kick, z=-.02):
    k = kick; return pose(z, 0, 0, .02, croll * .4, 0, chest, croll, 0, head, hroll, 0, (up_l, fl), (up_r, fr), footL=(-.008, -.030 * k, .018 * abs(k), .25 * k), footR=(.008, .030 * k, .018 * abs(k), -.25 * k))
WIPEOUT = {0: flop(.20, .20, .1, .1, .02, 0, 0, 0, 0), 3: flop(.95, .60, .30, -.20, -.12, .08, .14, .08, .9), 7: flop(.45, 1.00, -.20, .34, .14, -.10, -.10, -.12, -1), 11: flop(.82, .48, .26, .05, -.06, .07, .10, .09, .6),
           15: flop(.40, .62, .08, .20, .08, -.05, -.05, -.06, -.35), 20: flop(.30, .28, .12, .10, .02, .02, .03, .03, .12), 28: flop(.22, .22, .10, .10, .04, 0, .02, 0, 0)}

# ------------------------------------------------------------------ on foot
def run(t):                                             # quick waddle: hips roll over the planted foot, arms bounce out
    p = TAU * t
    def foot(ph):
        c = (t + ph) % 1
        if c < .5: u = c / .5; return (0, -.066 + .132 * u, 0, -.10 + .30 * u * u)        # planted, slides back under the body
        u = (c - .5) / .5; return (0, .066 - .132 * smooth(0, 1, u), .052 * sin(math.pi * u), .20 * (1 - 1.5 * u))
    b = cos(2 * p - 1.3)                                # up twice per cycle, highest between steps
    return pose(-.016 + .013 * b, -.010, -.016 * cos(p - .8), .06, -.060 * cos(p - .8), .06 * cos(p), .10 + .02 * b, .050 * cos(p - 1.1), -.11 * cos(p), -.13 - .02 * b, .045 * cos(p - 1.5), .05 * cos(p),
                (.40 + .08 * b, .10 - .42 * cos(p), .10), (.40 + .08 * b, .10 + .42 * cos(p), .10), .010 * -b, root=(0, 0, .010 + .010 * b), footL=foot(0), footR=foot(.5), tail=(.16 * sin(p), .05))

# ------------------------------------------------------------------ studio loops
def rest(t, breaths=2, amp=1.0):
    """Breathing and a slow shift of weight that sits under every studio move."""
    p = TAU * t; b = sin(breaths * p)
    return dict(z=-.008 + .004 * b, x=.009 * amp * sin(p), roll=.018 * amp * sin(p), chest=.012 - .014 * b, croll=-.022 * amp * sin(p - .5), head=-.010 + .012 * sin(breaths * p - .6), hroll=.012 * amp * sin(p - 1),
                breath=.013 * b, up=.035 + .030 * sin(breaths * p - .5), fwd=.03)
def mix(base, **add):
    base = dict(base); up, fwd = base.pop('up'), base.pop('fwd'); L, R = add.pop('L', (0, 0)), add.pop('R', (0, 0))
    for k, v in add.items(): base[k] = base[k] + v if k in base else v
    return pose(L=(up + L[0], fwd + L[1], *L[2:]), R=(up + R[0], fwd + R[1], *R[2:]), **base)
def idle(t):
    look = tr(t, (0, 0), (.10, 0), (.20, 1), (.38, 1), (.50, -.8), (.72, -.8), (.84, 0)); tilt = tr(t, (0, 0), (.22, 0), (.32, 1), (.40, 1), (.52, 0))
    return mix(rest(t), hyaw=.13 * look, hroll=.05 * tilt - .02 * look, cyaw=.03 * look, tail=(.10 * sin(TAU * 2 * t), 0))
def blink(t): return mix(rest(t, amp=.8), hyaw=.05 * sin(TAU * t), head=.025 * pulse(t, .30, .34, .38, .46))
def head_tilt(t):
    k = tr(t, (0, 0), (.08, 0), (.20, 1), (.42, 1), (.54, -1), (.78, -1), (.92, 0)); pop = pulse(t, .20, .24, .27, .34) + pulse(t, .54, .58, .61, .68)
    return mix(rest(t, amp=.4), hroll=.21 * k, hyaw=.09 * k, head=.05 * abs(k), croll=.05 * k, x=-.012 * k, roll=-.02 * k, z=.006 * pop, L=(.10 * max(0, k), .10 * abs(k)), R=(.10 * max(0, -k), .10 * abs(k)),
               antL=(.10 * k, .10 * pop), antR=(.10 * k, .10 * pop), tail=(.12 * k, 0))
def antenna_wiggle(t):
    on = pulse(t, .05, .12, .36, .46) + pulse(t, .54, .60, .84, .94); w = sin(TAU * 12 * t) * on; one = pulse(t, .05, .12, .36, .46)
    return mix(rest(t, amp=.5), head=-.06 * on, hroll=.030 * sin(TAU * 6 * t) * on + .05 * (one * 2 - on), hyaw=.03 * w, z=.004 * on, antL=(.26 * w, .10 * on), antR=(-.26 * w if one > .01 else .26 * w, .10 * on), L=(.06 * on, .04 * on), R=(.06 * on, .04 * on))
def tail_swish(t):                                      # a happy little hip wiggle, tail leading
    p = TAU * 4 * t; w = sin(p); on = tr(t, (0, .45), (.12, 1), (.42, 1), (.54, .45), (.64, 1), (.90, 1))
    return mix(rest(t, amp=0), x=.022 * w * on, roll=-.060 * w * on, yaw=.07 * sin(p - .3) * on, z=-.012 * on + .006 * cos(2 * p) * on, croll=.070 * sin(p - .4) * on, hroll=-.055 * sin(p - .9) * on, hyaw=.05 * sin(p - 1.1),
               L=(.16 * on + .05 * sin(p - .8), .06), R=(.16 * on - .05 * sin(p - .8), .06), tail=(.42 * sin(p - .5) * on, .06 * on))
def jump_z(t, a, b, h): u = (t - a) / (b - a); return 4 * h * u * (1 - u) if 0 < u < 1 else 0
def hop(t):
    z = jump_z(t, .20, .40, .115) + jump_z(t, .58, .72, .062)
    c = tr(t, (0, 0), (.06, 0), (.15, 1), (.20, -.35), (.30, .30), (.40, .15), (.435, 1.05), (.50, -.15), (.55, .75), (.58, -.25), (.65, .25), (.72, .10), (.755, .85), (.83, -.10), (.92, 0))
    up = tr(t, (0, 0), (.06, 0), (.15, -.04), (.24, .62), (.32, .74), (.42, .42), (.50, .16), (.55, .08), (.62, .46), (.68, .50), (.77, .24), (.90, 0))
    return mix(rest(t, amp=.3), z=-.058 * c, chest=.12 * c, head=-.07 * c, squash=.040 * c, root=(0, 0, z), L=(up, .10 * up), R=(up, .10 * up), footL=(0, 0, 0, .9 * z), footR=(0, 0, 0, .9 * z), tail=(0, .8 * z))
def wave(t):                                            # lean in, big soft wave from shoulder to paw, a little bounce with it
    k = tr(t, (0, 0), (.05, 0), (.17, 1), (.80, 1), (.94, 0)); w = TAU * 5 * (t - .17) / .63; on = pulse(t, .14, .22, .74, .82); s, l, m = sin(w) * on, sin(w - .7) * on, sin(w - 1.3) * on
    dip = pulse(t, .02, .06, .08, .14)
    return mix(rest(t, amp=.3), z=-.016 * dip - .006 * k + .006 * cos(w * 1) * on, x=-.016 * k, roll=-.035 * k + .010 * s, chest=-.02 * k, croll=-.055 * k + .022 * l, cyaw=.05 * k, hroll=.11 * k - .030 * l, hyaw=.03 * k, head=-.02 * k,
               R=(1.58 * k + .22 * s, .30 * k, .20 * l, -.45 * k, .34 * m), L=(.24 * k + .06 * l, .10 * k), tail=(.20 * sin(w - .5) * on, .04 * k), eyes=LASH * pulse(t, .34, .37, .52, .56))
def dance(t):                                           # 10 beats: side steps, both arms up, hip twist, little spin-free finish
    beat = t * 10; p = math.pi * beat; s = sin(p + math.pi / 2); bounce = abs(cos(p)) ** .8
    A = tr(t, (0, 1), (.36, 1), (.42, 0), (.92, 0)); B = tr(t, (0, 0), (.36, 0), (.42, 1), (.60, 1), (.66, 0)); T = tr(t, (0, 0), (.60, 0), (.66, 1), (.90, 1), (.97, 0))
    side = sin(p + .9); twist = sin(p + .4); lift = lambda q: .030 * max(0, q) ** 1.5 * (A + .5 * B)
    up_l = .30 + A * (.62 + .70 * side) + B * (1.55 + .20 * twist) + T * (.40 + .15 * twist); up_r = .30 + A * (.62 - .70 * side) + B * (1.55 - .20 * twist) + T * (.40 - .15 * twist)
    return pose(-.034 + .026 * bounce - .010 * T, 0, .026 * side * A + .014 * side * B, 0, .060 * side * A, .16 * twist * T, .03 - .03 * B + .03 * T, -.080 * sin(p + .5) * A + .05 * side * B, -.26 * sin(p + .1) * T,
                -.02 - .05 * B, .10 * sin(p + .2) * A - .07 * side * B, .12 * sin(p + .2) * T + .05 * side * A, (up_l, .12 + .22 * T * (1 + twist), .12), (up_r, .12 + .22 * T * (1 - twist), .12), .018 * (1 - bounce) - .006,
                footL=(0, 0, lift(side), .22 * lift(side) / .03), footR=(0, 0, lift(-side), .22 * lift(-side) / .03), tail=(.30 * sin(p + .3), .06), eyes=LASH * pulse(t, .43, .46, .57, .60))

# ------------------------------------------------------------------ brand-new moves
def happy_jump(t):
    z = jump_z(t, .22, .52, .17); c = tr(t, (0, 0), (.04, 0), (.16, 1.1), (.22, -.45), (.37, .1), (.50, 0), (.56, 1.2), (.66, -.25), (.76, .3), (.88, 0)); star = pulse(t, .22, .32, .42, .52)
    up = tr(t, (0, 0), (.04, 0), (.14, -.05), (.26, 1.65), (.40, 1.90), (.54, 1.20), (.66, .55), (.80, .15), (.92, 0)); back = pulse(t, .06, .14, .18, .24)
    return mix(rest(t, breaths=1, amp=0), z=-.062 * c, chest=.12 * c - .05 * star, head=-.08 * c - .03 * star, squash=.045 * c, root=(0, 0, z), L=(up, .10 * up - .5 * back, .1 * star), R=(up, .10 * up - .5 * back, .1 * star),
               footL=(-.034 * star, 0, 0, .12 * star), footR=(.034 * star, 0, 0, .12 * star), tail=(0, .22 * star), antL=(-.10 * star, 0), antR=(.10 * star, 0), eyes=LASH * pulse(t, .24, .29, .48, .54))
def shy_wiggle(t):                                      # paws together, twisting on the spot, peeking up
    p = TAU * 3 * t; k = tr(t, (0, .55), (.10, 1), (.86, 1)); peek = pulse(t, .52, .60, .74, .84); w = sin(p)
    return mix(rest(t, amp=0), z=-.014 * k, yaw=.13 * w * k, x=.008 * w, cyaw=.05 * sin(p - .4) * k, chest=.05 * k, head=(.13 - .16 * peek) * k, hroll=.13 * k - .05 * peek, hyaw=-.10 * sin(p - .6) * k + .02, roll=-.02 * w,
               L=(.42 * k, 1.38 * k, .34 * k), R=(.42 * k, 1.38 * k, .34 * k), footR=(0, 0, .014 * k * max(0, w), .16 * k * max(0, w)), footL=(0, 0, .010 * k * max(0, -w), .12 * k * max(0, -w)), tail=(.16 * sin(p - .5), -.02), antL=(0, .10 * k), antR=(0, .10 * k),
               eyes=LASH * (pulse(t, .16, .19, .30, .34) + pulse(t, .60, .612, .618, .635)))
def sleepy_yawn(t):                                     # nodding off, a big stretch, a shake to wake up
    nod = tr(t, (0, 0), (.05, 0), (.20, .7), (.24, .35), (.34, 1), (.38, 0)); s = pulse(t, .38, .50, .64, .74); q = pulse(t, .78, .81, .87, .92); w = sin(TAU * 15 * t) * q
    return mix(rest(t, breaths=2, amp=.4), z=-.020 * nod + .014 * s, head=.26 * nod - .20 * s, chest=.09 * nod - .13 * s, hroll=.06 * nod + .05 * s, hyaw=.10 * w, y=-.012 * s, squash=-.028 * s, breath=.020 * s,
               L=(1.85 * s, .10 * s, -.10 * s), R=(1.98 * s, .10 * s, -.10 * s), footL=(0, 0, .008 * s, .10 * s), footR=(0, 0, .008 * s, .10 * s), antL=(0, .22 * nod - .12 * s), antR=(0, .22 * nod - .12 * s), tail=(.10 * w, .16 * s - .05 * nod),
               eyes=max(.9 * tr(t, (0, 0), (.05, 0), (.18, .75), (.23, .45), (.33, 1), (.60, 1), (.72, .2), (.77, 0)), LASH * pulse(t, .78, .80, .87, .90)))
def twirl(t):                                           # wind up, spin once on tiptoe, wobble, ta-da
    wind = pulse(t, .04, .14, .17, .26); go = smooth(.17, .60, t); k = pulse(t, .17, .28, .50, .62); done = pulse(t, .60, .68, .84, .96); wob = sin(TAU * 4 * (t - .60)) * pulse(t, .58, .62, .66, .82)
    return mix(rest(t, breaths=1, amp=0), z=-.034 * wind - .030 * pulse(t, .56, .62, .63, .72), spin=TAU * go, yaw=-.30 * wind, cyaw=-.22 * wind + .10 * k, hyaw=.24 * wind + .12 * k, chest=.05 * wind, root=(0, 0, .030 * k + .012 * k * abs(sin(TAU * 2 * go))),
               roll=.05 * wob, croll=-.05 * wob, hroll=.10 * done + .04 * wob, L=(1.05 * k + 1.75 * done, .10 + .30 * wind), R=(1.05 * k + 1.15 * done, .10 - .30 * wind), footL=(0, 0, 0, .10 * k), footR=(0, 0, 0, .10 * k), tail=(-.28 * k, .10 * k), eyes=LASH * pulse(t, .66, .70, .80, .85))
def cheer(t):                                           # three alternating pumps, then both arms up with a hop
    p = TAU * 3 * t / .66; on = 1 - smooth(.60, .66, t); s = sin(p) * on; z = jump_z(t, .70, .84, .085); c = tr(t, (0, .2), (.60, .2), (.67, 1), (.70, -.35), (.77, 0), (.84, 0), (.875, .95), (.94, .1)); both = pulse(t, .66, .73, .84, .97)
    pump = lambda q: 1.60 * smooth(0, 1, max(0, q)); lift = on * smooth(0, .06, t)
    return mix(rest(t, amp=0), z=-.052 * c - .010 * abs(s), x=.012 * s, roll=.04 * s, croll=-.06 * s, hroll=.06 * s, hyaw=.05 * s, chest=.10 * c - .04 * both, head=-.05 - .05 * both, squash=.034 * c, root=(0, 0, z),
               L=(.26 * lift + pump(s) + 1.90 * both, .20 * lift, .20 * max(0, -s)), R=(.26 * lift + pump(-s) + 1.90 * both, .20 * lift, .20 * max(0, s)), footL=(-.02 * both, 0, 0, .9 * z), footR=(.02 * both, 0, 0, .9 * z), tail=(.24 * s, .10 * both), eyes=LASH * pulse(t, .71, .75, .86, .92))
def look_around(t):                                     # peeks one way, then the other, leaning on that foot
    k = tr(t, (0, 0), (.06, 0), (.18, 1), (.40, 1), (.54, -1), (.78, -1), (.92, 0)); lean = tr(t, (0, 0), (.08, 0), (.24, 1), (.40, 1), (.58, -1), (.78, -1), (.92, 0)); more = pulse(t, .26, .30, .36, .42) - pulse(t, .64, .68, .74, .80)
    return mix(rest(t, amp=0), x=.022 * lean, roll=.045 * lean, yaw=.12 * k, croll=.05 * lean, cyaw=.14 * k, hyaw=.34 * k + .08 * more, hroll=.05 * lean, head=.05 * abs(lean), z=-.010 * abs(lean), L=(.10 + .24 * max(0, lean), .16), R=(.10 + .24 * max(0, -lean), .16),
               footL=(0, 0, .012 * max(0, lean), .12 * max(0, lean)), footR=(0, 0, .012 * max(0, -lean), .12 * max(0, -lean)), tail=(-.18 * k, .03), antL=(.06 * k, .08 * abs(k)), antR=(.06 * k, .08 * abs(k)))
def giggle(t):                                          # paws on the tummy, shoulders shaking
    k = tr(t, (0, .0), (.04, 0), (.16, 1), (.78, 1), (.94, 0)); q = sin(TAU * 14 * t) * pulse(t, .16, .20, .72, .84); back = pulse(t, .18, .30, .44, .52); fwd = pulse(t, .50, .58, .70, .82)
    return mix(rest(t, breaths=1, amp=0), z=-.018 * k + .0065 * q, chest=-.10 * back + .15 * fwd + .016 * q, head=-.12 * back + .06 * fwd + .020 * q, hroll=.09 * back - .09 * fwd, squash=.010 * q, L=(.38 * k + .035 * q, 1.36 * k, .30 * k), R=(.38 * k + .035 * q, 1.36 * k, .30 * k), tail=(.10 * q, .05), eyes=LASH * pulse(t, .14, .19, .74, .82))
def big_hug(t):                                         # arms wide open, wrap up, sway with closed eyes
    o = pulse(t, .03, .16, .28, .42); h = pulse(t, .30, .44, .82, .97); sw = sin(TAU * 2 * (t - .42) / .40) * pulse(t, .42, .50, .74, .84); up = pulse(t, .02, .06, .08, .16)
    return mix(rest(t, breaths=1, amp=0), z=-.022 * up - .008 * h, y=-.014 * o, chest=-.10 * o + .08 * h, head=-.08 * o + .07 * h, hroll=.05 * o + .12 * h + .05 * sw, x=.014 * sw, roll=.045 * sw, croll=.04 * sw, squash=-.012 * o + .014 * h,
               L=(1.20 * o + .52 * h, .30 * o + 1.55 * h, .40 * h), R=(1.20 * o + .60 * h, .30 * o + 1.55 * h, .40 * h), tail=(.22 * sw, .08 * o), eyes=LASH * pulse(t, .36, .44, .80, .88))

# ------------------------------------------------------------------ clap, headstand, roll
def clap(t):                                            # six soft claps, a bounce with each, then a happy little sway
    on = pulse(t, .02, .12, .80, .94); go = pulse(t, .10, .13, .76, .79); u = (t - .12) / .66 * 6; c = (.5 - .5 * cos(TAU * u)) ** .8 * go      # c: 0 open, 1 together
    b = sin(TAU * u - .6) * go; sw = sin(TAU * u / 2) * go
    d = mix(rest(t, breaths=1, amp=0), z=-.012 * on - .012 * c, chest=.02 * on + .02 * c, head=-.03 * on + .035 * c, hroll=.07 * sw, croll=-.02 * sw, x=.006 * sw, roll=.015 * sw,
            tail=(.22 * sw, .05 * on), antL=(0, .06 * b), antR=(0, .06 * b), eyes=LASH * pulse(t, .40, .44, .72, .78))
    # The arms are too short to meet in one piece: they bend and reach (soft_arms.py). at = the middle of the paw: out, y, z
    d['paw_L'] = d['paw_R'] = dict(on=on, at=(.25 - .215 * c, .505 + .02 * c, .435 + .035 * c), lift=.90, fwd=1.45 + .45 * c, slide=(.03, .05)); return d

COM = (-.063, .62)                                      # y, z of the middle of the body, around which it rolls
def wobble(t, at, speed=5, calm=9): u = (t - at) * 5; return math.exp(-calm * u / 5) * cos(TAU * speed * u / 5) if u > 0 else 0      # a cushion that was hit
def headstand(t):                                       # half a cartwheel onto its soft head, wiggles its feet at you, and on around to its feet
    go = smooth(.09, .27, t); on = smooth(.76, .95, t); hold = pulse(t, .20, .28, .75, .84); w = sin(TAU * 5 * (t - .28) / .46) * pulse(t, .28, .34, .70, .76); bal = sin(TAU * 2 * (t - .28) / .46 + .4) * hold
    low = pulse(t, .02, .07, .09, .16); land = pulse(t, .90, .94, .95, .99); out = pulse(t, .05, .14, .86, .97); ang = math.pi * (go + on) + .05 * bal; soft = pulse(t, .235, .275, .745, .80)
    d = mix(rest(t, breaths=1, amp=0), z=-.045 * low - .045 * land, chest=.10 * low + .08 * land - .04 * hold, head=-.05 * low - .08 * hold, croll=-.10 * low + .03 * bal, hroll=-.08 * low, squash=.03 * (low + land),
            L=((1.42 + .16 * bal) * out, .26 * out), R=((1.42 - .16 * bal) * out, .26 * out),
            footL=(-.06 * hold, .13 * w, .03 * hold + .05 * w, .7 * w), footR=(.06 * hold, -.13 * w, .03 * hold - .05 * w, -.7 * w), tail=(.3 * bal, -.1 * hold), eyes=LASH * pulse(t, .44, .47, .60, .64))
    tip = pulse(t, .08, .22, .80, .94)                 # it stands on its forehead, a little over to the back, so the antennae lie free in front of the head
    d['root'] = (.30 * tip, ang, 0); d['root@'] = (-sin(ang) * COM[1], sin(.30 * tip) * COM[1], 0); d['head'] = (d['head'][0] + .14 * tip, *d['head'][1:])
    d['press'] = soft * (.09 + .06 * wobble(t, .27) - .012 * w * w); d['sink'] = soft * (.05 + .03 * wobble(t, .27)); return d
def roll_over(t):                                       # tucks in, over forwards, ta-da, over backwards to where it began
    first = t < .48; tuck = pulse(t, .05, .12, .29, .36) + pulse(t, .57, .64, .80, .87); ta = pulse(t, .36, .43, .52, .58); ball = pulse(t, .11, .16, .28, .33) + pulse(t, .63, .68, .81, .86)
    ease = smooth(.09, .35, t) if first else 1 - smooth(.60, .86, t); even = min(1, max(0, (t - .08) / .27 if first else 1 - (t - .60) / .27)); way = .5 * ease + .5 * even; ang = TAU * way
    d = mix(rest(t, breaths=1, amp=0), z=-.05 * tuck, chest=.34 * tuck - .06 * ta, head=.42 * tuck - .06 * ta, squash=.05 * tuck, hroll=.08 * ta,
            L=(.35 * tuck + 1.80 * ta, 1.15 * tuck + .1 * ta), R=(.35 * tuck + 1.35 * ta, 1.15 * tuck + .1 * ta),
            footL=(0, -.045 * tuck, .07 * tuck, -.28 * tuck), footR=(0, -.045 * tuck, .07 * tuck, -.28 * tuck), tail=(.2 * ta, -.35 * tuck), eyes=LASH * (pulse(t, .10, .14, .30, .35) + pulse(t, .62, .66, .80, .85)))
    c, s = cos(ang), sin(ang); d['root'] = (ang, 0, 0); d['root@'] = (0, COM[0] - (COM[0] * c - COM[1] * s) - 1.05 * way, 0)
    d['press'] = .07 * ball; d['sink'] = .03 * ball; return d

def tumble(t, way, turned, tuck, ball, at, **more):     # the ball of a roll on the way, in place: the game moves the friend on. `turned` = how far round (0..1), way 1 = forward, -1 = backward
    ang = way * TAU * turned; c, s = cos(ang), sin(ang); lay = 1 - tuck
    d = pose(z=-.050 * tuck + (at.get('z', 0) - .020) * lay, pitch=at.get('pitch', 0), chest=.38 * tuck + at.get('chest', 0) * lay, head=.46 * tuck + at.get('head', 0) * lay, squash=.06 * tuck + at.get('squash', 0),
             L=(.35 * tuck + at['L'][0] * lay, 1.15 * tuck + at['L'][1] * lay, at['L'][2] * lay), R=(.35 * tuck + at['R'][0] * lay, 1.15 * tuck + at['R'][1] * lay, at['R'][2] * lay),
             footL=(0, -.045 * tuck + at['footL'][0] * lay, .07 * tuck + at['footL'][1] * lay, -.28 * tuck + at['footL'][2] * lay), footR=(0, -.045 * tuck + at['footR'][0] * lay, .07 * tuck + at['footR'][1] * lay, -.28 * tuck + at['footR'][2] * lay), tail=(0, -.35 * tuck), **more)
    d['root'] = (ang, 0, 0); d['root@'] = (0, COM[0] - (COM[0] * c - COM[1] * s), 0); d['press'] = .07 * ball; d['sink'] = .03 * ball; return d
def roll_forward(t):                                    # out of a walk or a run: paws down, head in, over, and on it goes
    tuck = pulse(t, .02, .22, .72, .90); ball = pulse(t, .20, .30, .66, .77); dive = pulse(t, 0, .09, .14, .28); out = smooth(.72, .90, t); u = min(1, max(0, (t - .04) / .87)); turned = .64 * smooth(0, 1, u) + .36 * u
    one = 1 - 2 * out                                    # pushes off with one foot, comes down on the other
    at = dict(z=-.022 * dive - .030 * pulse(t, .84, .92, .93, 1), pitch=.10, chest=.10 + .10 * dive, head=-.16, L=(.55, .75 * dive - .20 * out, .20), R=(.55, .75 * dive + .25 * out, .20), footL=(.075 * one, .012, .16 * one), footR=(-.075 * one, .012, -.12 * one))
    return tumble(t, 1, turned, tuck, ball, at, eyes=LASH * pulse(t, .07, .16, .70, .82))
def roll_backward(t):                                   # out of steps backwards: sits down, over its back, and up on its feet again
    tuck = pulse(t, .04, .22, .74, .92); ball = pulse(t, .24, .34, .72, .82); low = pulse(t, 0, .12, .18, .34); land = pulse(t, .82, .90, .92, 1); u = min(1, max(0, (t - .05) / .88)); turned = .62 * smooth(0, 1, u) + .38 * u
    at = dict(z=-.050 * low - .045 * land, pitch=-.04, chest=.12 * low + .08 * land, head=-.02 + .10 * low, squash=.03 * (low + land), L=(.25 + .70 * land, .80 * low + .15 * land, .10), R=(.25 + .55 * land, .80 * low + .15 * land, .10), footL=(-.020, 0, -.10 * low), footR=(.020, 0, -.10 * low))
    return tumble(t, -1, turned, tuck, ball, at, eyes=LASH * pulse(t, .20, .30, .70, .82))

# ------------------------------------------------------------------ walking about: walk, jump, crouch, crawl
def steps(t, ph, far, planted=.56, lift=.045, heel=.34, toe=-.22):
    """One foot of a walk in place: it slides back under the body while it is planted, then swings forward. (y, z, toe pitch)"""
    c = (t + ph) % 1
    if c < planted: u = c / planted; up = smooth(.62, 1, u); return -far + 2 * far * u, .030 * up, toe * (1 - smooth(0, .22, u)) + heel * up
    u = (c - planted) / (1 - planted); return far - 2 * far * smooth(0, 1, u), .030 * (1 - u) ** 2 + lift * sin(math.pi * u), heel + (toe - heel) * smooth(0, .85, u)
def walk(t):                                            # a soft waddle: the weight rolls from foot to foot, paws and tail swing along
    p = TAU * t; b = cos(2 * p - 3.4); w = cos(p - 1.55); fl, fr = steps(t, 0, .094), steps(t, .5, .094)
    return pose(-.020 + .011 * b, -.006, -.022 * w, .03, -.065 * w, .09 * cos(p), .035 + .015 * b, .050 * cos(p - 1.9), -.13 * cos(p - .2), -.045 - .015 * cos(2 * p - 4.1), .040 * cos(p - 2.3), .05 * cos(p - .4),
                (.10 + .05 * sin(p - 1), .06 - .40 * cos(p - .25), .06), (.10 - .05 * sin(p - 1), .06 + .40 * cos(p - .25), .06), .008 * -b, footL=(0, *fl), footR=(0, *fr), tail=(.20 * sin(p - .3), .04), eyes=0)
def back_walk(t):                                       # steps backwards, toes first, peeking over one shoulder and then over the other
    k = 8 * t; p = TAU * k; b = cos(2 * p + 3.4); w = cos(p + 1.55); look = tr(t, (0, 0), (.08, 0), (.17, 1), (.42, 1), (.52, 0), (.58, 0), (.67, -1), (.92, -1), (1, 0)); fl, fr = steps(-k, 0, .142, .56, .046, .10, .20), steps(-k, .5, .142, .56, .046, .10, .20)
    return pose(-.022 + .010 * b, .004, -.020 * w, -.035, -.055 * w, .08 * cos(p) + .05 * look, .03 + .014 * b, .045 * cos(p + 1.9), -.09 * cos(p + .2) + .16 * look, -.02 - .015 * cos(2 * p + 4.1), .036 * cos(p + 2.3) - .06 * look, .46 * look,
                (.26 + .05 * sin(p) + .06 * abs(look), .10 + .26 * cos(p + .25), .10), (.26 - .05 * sin(p) + .06 * abs(look), .10 - .26 * cos(p + .25), .10), .008 * -b, footL=(0, *fl), footR=(0, *fr), tail=(.18 * sin(p + .3) - .10 * look, .06), eyes=0)
def bounds(t, ph, far, on, kick, reach, toe=-.14, heel=.34, flick=.24):
    """One foot of a run in place: down for `on` of the time, flicked up behind (kick), then stretched out in front (reach) before it comes down. (y, z, toe pitch)"""
    c = (t + ph) % 1
    if c <= on: u = c / on; up = smooth(.62, 1, u); return -far + 2 * far * u, .034 * up, toe * (1 - smooth(0, .3, u)) + heel * up
    u = (c - on) / (1 - on); v = 2 * far * (1 - on) / on * .10                                # leaves and lands as fast as the ground goes by
    y = flow(u, (0, far), (.12, far + min(reach, v)), (.86, -far - min(reach, v)), (1, -far))
    return y, .034 * (1 - u) ** 3 + kick * sin(math.pi * u) ** .8 * (1.25 - .75 * u), heel + flick * sin(math.pi * min(1, u / .5)) + (toe - heel) * smooth(.30, .86, u)
def trot(t):                                            # a brisk, bouncy walk: chest up, a small spring from foot to foot, paws swinging
    p = TAU * t; b = cos(2 * p - TAU * .78); w = cos(p - TAU * .14); fl, fr = bounds(t, 0, .115, 4 / 14, .070, .022, -.12, .24, .04), bounds(t, .5, .115, 4 / 14, .070, .022, -.12, .24, .04)
    air = max(0, 1 - abs((t % .5 - .393) / .107)); fly = 1 - (1 - air) ** 2      # between the steps
    return pose(-.018 + .012 * b, -.008, -.017 * w, .06, -.058 * w, .10 * cos(p), .045 + .016 * b, .050 * cos(p - 1.6), -.15 * cos(p - .2), -.075 - .022 * cos(2 * p - TAU * .92), .042 * cos(p - 2), .05 * cos(p - .4),
                (.34 + .08 * b, .05 - .52 * cos(p - .2), .14), (.34 + .08 * b, .05 + .52 * cos(p - .2), .14), .013 * -b, root=(0, 0, .022 * fly), footL=(0, *fl), footR=(0, *fr), tail=(.20 * sin(p - .3), .10 + .04 * b), eyes=0)
def scamper(t):                                         # a real run in long leaps: pushes off, flies, lands on the other foot; leans into it, ears and tail behind
    p = TAU * t; b = cos(2 * p - TAU * .82); w = cos(p - TAU * .09); fl, fr = bounds(t, 0, .135, 2 / 12, .105, .060), bounds(t, .5, .135, 2 / 12, .105, .060)
    air = max(0, 1 - abs((t % .5 - .333) / .167)); fly = 1 - (1 - air) ** 2      # between the steps
    return pose(-.020 + .012 * b, -.016, -.010 * w, .19, -.040 * w, .13 * cos(p), .12 + .025 * b, .040 * cos(p - 1.2), -.20 * cos(p - .2), -.25 - .035 * cos(2 * p - TAU * .94), .034 * cos(p - 1.6), .06 * cos(p - .4),
                (.86 + .12 * b, .02 - .74 * cos(p - .2), .34), (.86 + .12 * b, .02 + .74 * cos(p - .2), .34), .020 * -b, root=(0, 0, .052 * fly), footL=(0, *fl), footR=(0, *fr), tail=(.14 * sin(p - .3), .24 + .06 * b),
                antL=(0, -.16), antR=(0, -.16), eyes=0)
def ready(z=0, chest=0, head=0, up=.04, fwd=.03, squash=0, y=0, toe=0, lift=0, out=0, tail=0, eyes=0, bend=0):
    return pose(z, y, chest=chest, head=head, L=(up, fwd, bend), R=(up, fwd, bend), squash=squash, footL=(-out, 0, lift, toe), footR=(out, 0, lift, toe), tail=(0, tail), eyes=eyes)
# The game owns the height. It leaves the snow at the end of Jump_Start and is back on it at the start of Jump_Land.
JUMP_START = {0: ready(), 3: ready(-.066, .20, -.12, -.02, -.55, .050, .012, tail=-.25), 5: ready(-.060, .17, -.10, .10, -.50, .045, .010, tail=-.25), 7: ready(.012, -.04, .03, 1.05, .10, -.030, toe=.55, lift=.014, tail=-.10), 9: ready(.004, -.05, .02, 1.50, .14, -.030, toe=.50, lift=.012, out=.012, tail=-.20)}
def jump_air(t):                                        # arms out like little wings, feet dangling and paddling
    p = TAU * t; f = sin(2 * p); w = sin(p)
    return pose(.004, .006, 0, .02, .02 * w, 0, -.05 + .01 * f, -.02 * w, 0, .02, .02 * sin(p - .6), 0, (1.42 + .16 * f, .14, .06), (1.42 + .16 * f, .14, .06), -.020, footL=(-.016, -.030 * w, .020 + .010 * w, .42 + .20 * w), footR=(.016, .030 * w, .020 - .010 * w, .42 - .20 * w), tail=(.10 * w, -.20), eyes=0)
JUMP_LAND = {0: ready(-.004, .02, -.02, 1.30, .14, -.015, toe=.20, lift=.004, out=.016, tail=-.16), 2: ready(-.074, .19, -.11, 1.05, .30, .060, .014, out=.014, tail=-.30, eyes=LASH), 3: ready(-.078, .22, -.12, .80, .34, .062, .016, out=.012, tail=-.30, eyes=LASH), 7: ready(-.004, -.02, .01, .20, .08, -.022, out=.006, eyes=0), 10: ready(-.020, .04, -.03, .02, .04, .012), 14: ready()}
FLYING = dict(z=.004, y=.006, pitch=.02, chest=-.05, head=.02, squash=-.020)  # about how Jump_Air looks: the tricks in the air begin and end like that
def flip(t, way):                                       # head over heels in the air: reaches up, a ball, and open again. The game moves it up and down
    tuck = pulse(t, .08, .26, .66, .84); lay = 1 - tuck; reach = pulse(t, 0, .06, .10, .24); ta = pulse(t, .76, .88, .94, 1); u = min(1, max(0, (t - .04) / .90)); ang = way * TAU * (.55 * smooth(0, 1, u) + .45 * u)
    up, fwd = 1.42 + .30 * (reach + ta), .14; arm = (.35 * tuck + up * lay, 1.15 * tuck + fwd * lay, .06 * lay)
    d = pose(FLYING['z'] * lay - .056 * tuck, .006 * lay, pitch=.02 * lay, chest=.44 * tuck + (FLYING['chest'] - .10 * way * reach) * lay, head=.48 * tuck + (.02 - .10 * way * reach - .05 * ta) * lay, squash=.075 * tuck - .020 * lay, L=arm, R=arm,
             footL=(-.016 * lay - .030 * ta, -.060 * tuck, .092 * tuck + .020 * lay, -.32 * tuck + .42 * lay), footR=(.016 * lay + .030 * ta, -.060 * tuck, .092 * tuck + .020 * lay, -.32 * tuck + .42 * lay), tail=(0, -.35 * tuck - .20 * lay), eyes=LASH * pulse(t, .16, .24, .68, .78))
    c, s = cos(ang), sin(ang); d['root'] = (ang, 0, 0); d['root@'] = (0, COM[0] - (COM[0] * c - COM[1] * s), COM[1] - (COM[0] * s + COM[1] * c)); return d
def flip_forward(t): return flip(t, 1)
def flip_backward(t): return flip(t, -1)
def headstand_air(t):                                   # half a cartwheel in the air, hangs there upside down kicking its feet, and on around. How long it hangs is up to the game: IN_THE_AIR in components/snow360OpenMoves.js
    go, on = smooth(0, .32, t), smooth(.68, 1, t); hang = min(1, max(0, (t - .26) / .48)); hold = pulse(t, .14, .32, .68, .86); w = sin(TAU * 3 * hang) * pulse(t, .26, .34, .66, .74); ang = math.pi * (.93 * go + .14 * hang + .93 * on); lay = 1 - hold
    d = pose(.004, .006, 0, .02, 0, 0, -.05 * lay - .06 * hold, .05 * sin(ang), 0, .02 * lay - .10 * hold, .06 * sin(ang), 0, (1.42 + .12 * w, .14 + .08 * hold, .06), (1.42 - .12 * w, .14 + .08 * hold, .06), -.020,
             footL=(-.016 - .055 * hold, .11 * w, .020 + .020 * hold + .04 * w, .42 * lay + .20 * hold + .55 * w), footR=(.016 + .055 * hold, -.11 * w, .020 + .020 * hold - .04 * w, .42 * lay + .20 * hold - .55 * w), tail=(.30 * w, -.20 * lay + .05 * hold), eyes=0)
    d['root'] = (0, ang, 0); d['root@'] = (-sin(ang) * COM[1], 0, COM[1] - cos(ang) * COM[1]); return d
def low(t, dip=0):                                      # how a friend makes itself small: deep in the knees, head tucked in, paws up in front
    return dict(z=-.100 - dip, y=.030, pitch=.24, chest=.46, head=-.40, squash=.055, L=(.34, .95, .20), R=(.34, .95, .20), tail=(0, -.35))
def crouch(t):                                          # hiding: peeks one way, then the other
    p = TAU * t; b = sin(2 * p); look = tr(t, (0, 0), (.12, 0), (.24, 1), (.42, 1), (.56, -1), (.78, -1), (.90, 0)); d = low(t, .004 * b)
    return pose(**{**d, 'chest': d['chest'] - .012 * b, 'head': d['head'] + .014 * sin(2 * p - .6) - .05 * abs(look), 'hyaw': .30 * look, 'hroll': .06 * look, 'cyaw': .06 * look, 'x': .010 * look, 'roll': .02 * look, 'breath': .012 * b, 'tail': (.14 * sin(2 * p), -.35)})
def sneak(t):                                           # tiptoe, low, one careful step after the other
    p = TAU * t; b = cos(2 * p - 3.4); w = cos(p - 1.55); fl, fr = steps(t, 0, .092, .60, .042, .14, .05), steps(t, .5, .092, .60, .042, .14, .05); d = low(t)
    return pose(**{**d, 'z': d['z'] + .002 + .008 * b, 'x': -.022 * w, 'roll': -.060 * w, 'yaw': .06 * cos(p), 'chest': d['chest'] + .02 * b, 'croll': .05 * cos(p - 1.9), 'cyaw': -.09 * cos(p - .2), 'head': d['head'] - .02 * cos(2 * p - 4.1), 'hroll': .05 * cos(p - 2.3), 'hyaw': .06 * cos(p - .4),
                   'L': (.36 + .06 * sin(p), .95 - .16 * cos(p), .20), 'R': (.36 - .06 * sin(p), .95 + .16 * cos(p), .20), 'footL': (0, *fl), 'footR': (0, *fr), 'tail': (.18 * sin(p - .3), -.35), 'eyes': 0})
def crawl(t):                                           # on all fours, tummy just over the snow, looking ahead
    p = TAU * t; w = cos(p - 1.4); b = cos(2 * p - 3)
    def paw(ph): y, z, _ = steps(t, ph, .065, .58, .05); return dict(place=(.33, .068 + z, .345 - y), slide=(.0, .09, .04))
    def knee(ph): y, z, toe = steps(t, ph, .065, .58, .035, .30, .05); return (0, .13 + y, .006 + z, toe)
    d = pose(-.012 + .008 * b, .10, -.018 * w, 1.24 + .015 * b, -.05 * w, .07 * cos(p), -.06, .04 * cos(p - 1.8), -.08 * cos(p), -.80 - .02 * cos(2 * p - 3.8), .05 * cos(p - 2.2), .06 * cos(p - .4), footL=knee(.5), footR=knee(0), tail=(.22 * sin(p - .3), -.20), eyes=0)
    d['paw_L'], d['paw_R'] = paw(0), paw(.5); return d

# ------------------------------------------------------------------ climbing. The wall is WALL metres in front of the friend, the edge of the ledge LEDGE above its feet.
WALL, LEDGE, OVER = .42, .64, .75
def climb(t):                                           # tummy on the wall, one paw and the other foot at a time; the game moves it up
    p = TAU * t
    def grip(ph, lo, off):
        c = (t + ph) % 1
        if c < .62: return lo + .15 * (1 - c / .62), 0
        u = (c - .62) / .38; return lo + .15 * smooth(0, 1, u), off * sin(math.pi * u)
    (hl, al), (hr, ar), (fl, bl), (fr, br) = grip(0, .485, .07), grip(.5, .485, .07), grip(.5, .05, .06), grip(0, .05, .06)
    s = cos(TAU * (t - .31)); r = cos(TAU * (t - .42)); b = cos(2 * TAU * (t - .36))
    d = pose(.006 * b, -.030, -.022 * s, .02, -.075 * s, -.05 * r, -.03 + .02 * b, -.05 * s, -.13 * r, -.57 - .03 * b, .06 * s, .10 * r, footL=(-.02, -.24 + bl, fl, -1.2), footR=(.02, -.24 + br, fr, -1.2), tail=(.30 * sin(TAU * (t - .2)), .06), eyes=0)
    d['paw_L'], d['paw_R'] = (dict(place=(.36, h, WALL - .064 - a), slide=(.02, .08)) for h, a in ((hl, al), (hr, ar))); return d
def climb_fast(t):                                      # up a wall as fast as it runs: a short grab, paw after paw, and a long leap to the next; it wriggles like a lizard
    p = TAU * t; T, V = 18 / 24, 1.87
    def grip(ph, mid, on, off, over=.045):                         # holds on and is carried down as fast as the friend gets up, then off the wall and up to the next hold
        c = (t + ph) % 1; far = V * T * on; top = mid + far / 2
        if c < on: return top - far * c / on, 0
        u = (c - on) / (1 - on); v = min(over, V * T * (1 - on) * .12); return flow(u, (0, top - far), (.12, top - far - v), (.84, top + v), (1, top)), off * sin(math.pi * u) ** .8
    (hl, al), (hr, ar), (fl, bl), (fr, br) = grip(0, .565, .19, 1), grip(.5, .565, .19, 1), grip(.5, .112, .14, .080, .008), grip(0, .112, .14, .080, .008)
    w = cos(p - .35); s = cos(p - 1.1); b = sin(2 * p - 2.5)
    d = pose(.020 * b, -.030, -.014 * s, .03, -.060 * w, .05 * w, -.02 + .025 * b, .190 * w, .09 * w, -.61 - .03 * sin(2 * p - 3.2), -.085 * cos(p - .6), -.08 * cos(p - .6), squash=-.014 - .016 * b,
             footL=(-.025, -.24 + bl, fl, -1.2), footR=(.025, -.24 + br, fr, -1.2), tail=(.20 * cos(p - 1.5), -.16 + .06 * b), antL=(0, -.24 - .05 * b), antR=(0, -.24 - .05 * b), eyes=0)
    d['paw_L'], d['paw_R'] = (dict(place=(.42 + .10 * a, h, WALL - .071 - .055 * a), slide=(0, .06, .03 * k)) for h, a, k in ((hl, al, w), (hr, ar, -w))); return d
EDGE = dict(place=(.31, LEDGE + .060, WALL + .005), slide=(.02, .10, .05))      # both paws over the edge
def ledge_hold(t):                                      # hangs on with its chin up, looks about, feet kicking
    p = TAU * t; b = sin(2 * p); look = tr(t, (0, 0), (.12, 0), (.24, 1), (.40, 1), (.56, -1), (.74, -1), (.88, 0)); k = sin(3 * p)
    d = pose(.004 * b, -.020, .010 * sin(p), .04, .025 * sin(p), 0, .06 - .012 * b, -.02 * sin(p - .5), .03 * look, -.14 - .04 * abs(look), .05 * look, .24 * look, breath=.012 * b, footL=(0, .02 - .045 * k, .012 * abs(k), .45 + .25 * k), footR=(0, .02 + .045 * k, .012 * abs(k), .45 - .25 * k), tail=(.26 * sin(2 * p), .04))
    d['paw_L'] = d['paw_R'] = EDGE; return d
def ledge_up(t):                                        # a dip, a pull, flop on the tummy, a wriggle, and up on its feet; ends LEDGE higher and OVER further on
    up = flow(t, (0, 0), (.09, -.035), (.36, .37), (.50, .67), (.58, .68), (.70, .66), (.86, LEDGE + .005), (1, LEDGE)); front = flow(t, (0, 0), (.36, 0), (.50, .20), (.66, .40), (.86, OVER - .03), (1, OVER))
    lean = flow(t, (0, .04), (.32, .10), (.50, .95), (.64, 1.22), (.84, .06), (1, 0)); climb_ = pulse(t, .08, .14, .34, .44) * sin(TAU * 9 * t); kick = sin(TAU * 8 * t) * pulse(t, .44, .50, .62, .70)
    chest = flow(t, (0, .06), (.30, .14), (.50, .16), (.64, .04), (.84, .22), (.90, .12), (1, .01)); head = flow(t, (0, -.14), (.30, -.24), (.50, -.62), (.64, -.92), (.82, -.26), (.90, -.08), (1, 0)); squash = .045 * pulse(t, .80, .87, .88, .97)
    fy = flow(t, (0, .02), (.12, -.05), (.34, -.03), (.50, .17), (.64, .19), (.76, .07), (.86, .01), (1, 0)); fz = flow(t, (0, 0), (.12, .03), (.34, .02), (.50, .10), (.62, .14), (.71, .17), (.79, .07), (.86, .005), (1, 0)); toe = flow(t, (0, .45), (.12, -.30), (.34, .10), (.50, 1.05), (.64, 1.15), (.76, .55), (.86, 0), (1, 0))
    d = pose(-.050 * pulse(t, .78, .87, .88, .98), -.02 * (1 - smooth(.1, .3, t)), .012 * (climb_ + kick), lean, .04 * (climb_ + kick), .06 * kick, chest, -.03 * climb_, 0, head, .04 * climb_ + .05 * kick, 0, (.04, .06), (.04, .06), squash,
             footL=(0, fy - .05 * climb_ + .05 * kick, fz + .05 * max(0, climb_) + .02 * kick, toe + .3 * kick), footR=(0, fy + .05 * climb_ - .05 * kick, fz + .05 * max(0, -climb_) - .02 * kick, toe - .3 * kick), tail=(.25 * (climb_ + kick), -.25 * smooth(.35, .5, t) * (1 - smooth(.7, .85, t))), eyes=LASH * pulse(t, .20, .26, .48, .54))
    d['root@'] = (0, -front, up); d['paw_L'] = d['paw_R'] = dict(place=(.31, EDGE['place'][1], EDGE['place'][2] + flow(t, (0, 0), (.40, 0), (.58, .27), (.70, .33), (1, .36))), slide=EDGE['slide'], on=1 - smooth(.70, .82, t)); return d

# ------------------------------------------------------------------ everyday things: sit, pick up, carry, push
def sit(t):                                             # plump on the snow, feet in front; wiggles them and looks about
    p = TAU * t; b = sin(2 * p); look = tr(t, (0, 0), (.10, 0), (.22, 1), (.40, 1), (.56, -.9), (.74, -.9), (.88, 0)); k = sin(TAU * 6 * t) * pulse(t, .40, .48, .60, .70) + .3 * sin(2 * p)
    return pose(-.063 + .003 * b, .10, .006 * sin(p), -.10, .015 * sin(p), 0, .13 - .014 * b, -.02 * sin(p - .5), .05 * look, -.05 + .012 * sin(2 * p - .8) - .03 * abs(look), .05 * look, .26 * look,
                (.20 + .02 * b, .80, .12), (.20 + .02 * b, .80, .12), .035 - .004 * b, .012 * b, footL=(-.05, -.16, .108, -1.20 + .16 * k), footR=(.05, -.16, .108, -1.20 - .16 * k), tail=(.22 * sin(2 * p), -.52), eyes=0)
SIT_DOWN = {0: ready(), 5: ready(-.070, .18, -.08, .40, .10, .045, y=.02, tail=-.20), 9: pose(-.050, .085, pitch=-.10, chest=.20, head=-.08, L=(.75, .40), R=(.75, .40), squash=.02, footL=(-.03, -.08, .075, -.60), footR=(.03, -.08, .075, -.60), tail=(0, -.40), eyes=0),
            11: pose(-.070, .10, pitch=-.13, chest=.20, head=.04, L=(.70, .50), R=(.70, .50), squash=.085, footL=(-.05, -.16, .118, -1.35), footR=(.05, -.16, .118, -1.35), tail=(0, -.62), eyes=LASH),
            14: pose(-.056, .10, pitch=-.08, chest=.08, head=-.07, L=(.36, .70, .08), R=(.36, .70, .08), squash=.015, footL=(-.05, -.16, .102, -1.10), footR=(.05, -.16, .102, -1.10), tail=(0, -.50), eyes=0), 20: sit(0)}
STAND_UP = {0: sit(0), 5: pose(-.066, .10, pitch=-.16, chest=.02, head=.03, L=(.30, .30), R=(.30, .30), squash=.05, footL=(-.05, -.14, .095, -1.0), footR=(.05, -.14, .095, -1.0), tail=(0, -.62), eyes=0),
            10: pose(-.076, .055, pitch=.22, chest=.34, head=-.24, L=(.40, .95), R=(.40, .95), squash=.045, footL=(-.02, -.03, .01, -.15), footR=(.02, -.03, .01, -.15), tail=(0, -.36), eyes=0),
            15: ready(.004, -.02, .01, .50, .10, -.020, toe=.18, lift=.004, tail=-.04), 18: ready(-.016, .03, -.02, .10, .04, .010), 21: ready()}
# What it carries goes along between its paws; components/snow360OpenMoves.js says where.
def grip(out, up, front, on=1): return dict(place=(out, up, front), slide=(.03, .10, 0), on=on)
def laden(**more): return {**dict(z=-.012, y=.012, pitch=-.07, chest=-.04, head=.02, tail=(0, -.07), eyes=0), **more}
HUG = (.270, .46, .345)                                 # out, up, front: a paw on the side of the thing it carries
def pick_up(t):                                         # bends its knees, takes it between its paws, and up to the tummy
    low = flow(t, (0, 0), (.30, 1), (.46, 1), (.74, -.10), (.88, .06), (1, 0)); up = flow(t, (0, 0), (.44, 0), (.76, 1.05), (.90, .985), (1, 1)); ease = smooth(0, .1, t)
    e = laden(); mixed = lambda n, a: a * low + e[n] * up
    d = pose(mixed('z', -.108), mixed('y', .085), 0, mixed('pitch', .36), 0, 0, mixed('chest', .34), 0, 0, mixed('head', -.52), 0, 0, (.04 + .2 * low, .03 + .5 * low), (.04 + .2 * low, .03 + .5 * low), .05 * low,
             footL=(-.02 * max(0, low), 0, 0, 0), footR=(.02 * max(0, low), 0, 0, 0), tail=(0, -.14 * low - .07 * up), eyes=0)
    wide = flow(t, (0, .38), (.24, .38), (.38, .205), (.48, .205), (.76, HUG[0]), (1, HUG[0])); d['paw_L'] = d['paw_R'] = grip(wide, .27 + (HUG[1] - .27) * up, .46 + (HUG[2] - .46) * up, smooth(.04, .26, t)); return d
def put_down(t): return pick_up(1 - t)
def carry(t):                                           # has it in its arms, peeks past it, hitches it up once
    p = TAU * t; b = sin(2 * p); look = tr(t, (0, 0), (.08, 0), (.20, 1), (.36, 1), (.44, 0), (.72, 0), (.80, -.7), (.92, -.7)); h = wobble(t, .54, 3, 5) * pulse(t, .5, .54, .8, .95); hitch = pulse(t, .48, .52, .53, .58)
    e = laden(); d = pose(**{**e, 'z': e['z'] + .006 * b - .016 * hitch, 'x': .012 * sin(p), 'roll': .025 * sin(p), 'chest': e['chest'] - .010 * b - .03 * hitch, 'croll': -.03 * sin(p - .5), 'head': e['head'] - .02 * abs(look), 'hroll': .08 * look, 'hyaw': .20 * look, 'breath': .010 * b, 'tail': (.16 * sin(2 * p), -.07)})
    d['paw_L'] = d['paw_R'] = grip(HUG[0], HUG[1] + .004 * b + .020 * h - .012 * hitch, HUG[2]); return d
def carry_walk(t):                                      # short careful steps, leaning back a little
    p = TAU * t; b = cos(2 * p - 3.4); w = cos(p - 1.55); fl, fr = steps(t, 0, .112, .52, .044, .28, -.14), steps(t, .5, .112, .52, .044, .28, -.14); e = laden()
    d = pose(**{**e, 'z': -.022 + .010 * b, 'x': -.024 * w, 'roll': -.060 * w, 'yaw': .06 * cos(p), 'chest': e['chest'] + .014 * b, 'croll': .055 * cos(p - 1.9), 'cyaw': -.07 * cos(p - .2), 'head': e['head'] - .014 * cos(2 * p - 4.1), 'hroll': .035 * cos(p - 2.3), 'hyaw': .04 * cos(p - .4), 'footL': (0, *fl), 'footR': (0, *fr), 'tail': (.20 * sin(p - .3), -.09)})
    s = -.012 * cos(p - 1.8); d['paw_L'], d['paw_R'] = grip(HUG[0], HUG[1] + .008 * b - s, HUG[2]), grip(HUG[0], HUG[1] + .008 * b + s, HUG[2]); return d
def carry_run(t):                                       # runs with it, hugged to its tummy: smaller leaps than without, the chest stays calm
    p = TAU * t; b = cos(2 * p - TAU * .82); w = cos(p - TAU * .09); fl, fr = bounds(t, 0, .125, 2 / 12, .090, .050), bounds(t, .5, .125, 2 / 12, .090, .050); s = -.014 * cos(p - .6)
    air = max(0, 1 - abs((t % .5 - .333) / .167)); fly = 1 - (1 - air) ** 2      # between the steps
    d = pose(-.020 + .012 * b, 0, -.010 * w, .07, -.045 * w, .09 * cos(p), .03 + .02 * b, .045 * cos(p - 1.2), -.10 * cos(p - .2), -.17 - .03 * cos(2 * p - TAU * .94), .036 * cos(p - 1.6), .05 * cos(p - .4), squash=.018 * -b,
             root=(0, 0, .044 * fly), footL=(0, *fl), footR=(0, *fr), tail=(.16 * sin(p - .3), .20 + .06 * b), antL=(0, -.12), antR=(0, -.12), eyes=0)
    up = HUG[1] - .035 + .044 * fly + .010 * cos(2 * p - TAU * .95); d['paw_L'], d['paw_R'] = grip(HUG[0], up - s, HUG[2] + .020), grip(HUG[0], up + s, HUG[2] + .020); return d
def carry_low(t):                                       # the same under something low: deep in the knees, head tucked in over what it carries
    p = TAU * t; b = cos(2 * p - 3.4); w = cos(p - 1.55); fl, fr = steps(t, 0, .092, .60, .040, .14, .02), steps(t, .5, .092, .60, .040, .14, .02); s = -.012 * cos(p - 1.8)
    d = pose(-.122 + .007 * b, .120, -.022 * w, .20, -.055 * w, .06 * cos(p), .30 + .014 * b, .050 * cos(p - 1.9), -.07 * cos(p - .2), -.52 - .016 * cos(2 * p - 4.1), .04 * cos(p - 2.3), .05 * cos(p - .4), squash=.075,
             footL=(0, *fl), footR=(0, *fr), tail=(.18 * sin(p - .3), -.30), eyes=0)
    d['paw_L'], d['paw_R'] = grip(HUG[0], HUG[1] - .235 + .006 * b - s, HUG[2] + .085), grip(HUG[0], HUG[1] - .235 + .006 * b + s, HUG[2] + .085); return d
# Jumping with it, hugged tight: the same times as Jump_Start, Jump_Air and Jump_Land. The game owns the height.
def carry_jump_start(t):
    down = flow(t, (0, 0), (.36, 1), (.56, .92), (.80, -.12), (1, -.04)); off = smooth(.58, .84, t); up = HUG[1] - .055 * down + .025 * off
    d = pose(-.012 - .058 * down, .012 * (1 - off) + .020 * down, pitch=-.07 + .24 * down, chest=-.04 - .02 * down, head=.02 - .16 * down, squash=.045 * down - .026 * off, footL=(0, 0, .013 * off, .52 * off), footR=(0, 0, .013 * off, .52 * off), tail=(0, -.07 - .16 * down), eyes=0)
    d['paw_L'] = d['paw_R'] = grip(HUG[0], up, HUG[2] + .012 * down); return d
def carry_jump_air(t):                                  # hugs it tight, feet dangling and paddling below
    p = TAU * t; w = sin(p); c = cos(p)
    d = pose(.004, .010, 0, -.06, .02 * w, 0, -.03, -.02 * w, 0, .03 + .012 * cos(2 * p), .02 * sin(p - .6), 0, squash=-.018, footL=(-.010, -.034 * w + .016, .030 + .014 * c, .44 + .18 * w), footR=(.010, .034 * w + .016, .030 - .014 * c, .44 - .18 * w), tail=(.10 * w, -.14), eyes=0)
    d['paw_L'] = d['paw_R'] = grip(HUG[0], HUG[1] + .030 + .006 * sin(2 * p), HUG[2]); return d
def carry_jump_land(t):                                 # deep into the knees, and the thing sinks and rises a little later
    down = flow(t, (0, .10), (.16, 1), (.24, 1.06), (.54, -.08), (.76, .10), (1, 0)); late = flow(t, (0, -.55), (.22, 1), (.32, 1.05), (.62, -.10), (.82, .06), (1, 0)); toe = .20 * (1 - smooth(0, .10, t))
    d = pose(-.012 - .066 * down, .012 + .016 * down, pitch=-.07 + .25 * down, chest=-.04 - .02 * down, head=.02 - .15 * down, squash=.055 * down, footL=(-.010 * max(0, down), 0, 0, toe), footR=(.010 * max(0, down), 0, 0, toe), tail=(0, -.07 - .20 * down), eyes=LASH * max(0, min(1, down)) ** 2)
    d['paw_L'] = d['paw_R'] = grip(HUG[0], HUG[1] - .055 * late, HUG[2] + .014 * down); return d
# ------------------------------------------------------------------ from paw to paw
STRETCH = .490                                          # held out: then the thing is in the middle between two friends (GIVE.apart)
def give_gift(t):                                       # a little back, then holds it out with both arms, lets go, and a glad bounce
    e = laden(); out = flow(t, (0, 0), (.16, -.12), (.40, 1), (.60, 1), (.84, .08), (1, 0)); full = 1 - smooth(.56, .74, t); hop = pulse(t, .74, .82, .84, .97); low = pulse(t, .22, .40, .56, .74)
    d = pose(e['z'] * full - .034 * low - .010 * hop, e['y'] * full, 0, e['pitch'] * full + .20 * max(0, out) + .06 * min(0, out), 0, 0, e['chest'] * full + .10 * max(0, out), 0, .0, .02 * full - .20 * max(0, out), .10 * pulse(t, .60, .74, .84, .98), 0,
             (.10 + .16 * hop, .12), (.10 + .16 * hop, .12), .016 * hop, footL=(-.008 * low, 0, 0, 0), footR=(.008 * low, 0, 0, 0), tail=(.16 * sin(TAU * 3 * t) * smooth(.5, .7, t) * (1 - smooth(.9, 1, t)), -.07 * full), eyes=LASH * pulse(t, .72, .78, .88, .95))
    wide = HUG[0] + .10 * smooth(.58, .68, t); d['paw_L'] = d['paw_R'] = grip(wide, HUG[1] + .015 * max(0, out), HUG[2] + (STRETCH - HUG[2]) * out, 1 - smooth(.60, .80, t)); return d
def get_gift(t):                                        # a glad bounce, both arms wide, takes it, and up to its tummy
    e = laden(); hop = pulse(t, .02, .10, .12, .24); on = smooth(.10, .30, t); reach = flow(t, (0, .15), (.34, 1), (.58, 1), (.86, -.04), (1, 0)); up = smooth(.56, .92, t); lean = pulse(t, .20, .40, .58, .80); look = pulse(t, .16, .30, .60, .76)
    d = pose(-.024 * hop - .028 * lean + e['z'] * up, e['y'] * up, 0, .16 * lean + e['pitch'] * up, 0, 0, .08 * lean + e['chest'] * up, 0, 0, -.10 * look + e['head'] * up, .05 * look, 0, (.10, .10), (.10, .10), .020 * hop + .012 * pulse(t, .82, .90, .92, 1),
             footL=(-.008 * lean, 0, 0, 0), footR=(.008 * lean, 0, 0, 0), tail=(.18 * sin(TAU * 3 * t) * (1 - smooth(.8, 1, t)), -.07 * up), antL=(0, .10 * look), antR=(0, .10 * look), eyes=0)
    wide = flow(t, (0, .36), (.34, .38), (.44, .33), (.52, HUG[0]), (1, HUG[0])); d['paw_L'] = d['paw_R'] = grip(wide, .40 + (HUG[1] - .40) * smooth(.05, .36, t) + .015 * lean, HUG[2] + (STRETCH - HUG[2]) * reach, on); return d
def hug_gift(t):                                        # presses it to its tummy, cheek on it, and sways with closed eyes
    k = pulse(t, .02, .18, .82, .98); sw = sin(TAU * 2 * (t - .12) / .76) * pulse(t, .12, .22, .78, .90); b = sin(TAU * 4 * t); e = laden()
    d = pose(e['z'] - .012 * k + .004 * b * k, e['y'], .020 * sw, e['pitch'] + .05 * k, .055 * sw, .05 * sw, e['chest'] + .07 * k, .04 * sw, .06 * sw, e['head'] + .10 * k, .13 * k + .06 * sw, .10 * k, squash=.016 * k, tail=(.26 * sin(TAU * 4 * t) * k, -.07 + .05 * k), eyes=LASH * pulse(t, .12, .18, .74, .82))
    d['paw_L'], d['paw_R'] = (grip(HUG[0] - .018 * k, HUG[1] + .012 * k + side * .016 * sw, HUG[2] - .028 * k) for side in (-1, 1)); return d

# ------------------------------------------------------------------ two friends: both play the same move, face to face, APART metres from one middle to the other
APART = 1.30                                            # PAIRS.apart in components/snow360OpenMoves.js
def hug_friend(t):                                      # arms wide, a little leap towards each other, cheek to cheek, and they rock together
    o = pulse(t, .01, .10, .21, .31) + .55 * pulse(t, .80, .88, .90, .98); near = smooth(.13, .24, t) * (1 - smooth(.84, .95, t)); h = pulse(t, .16, .27, .80, .89); up = math.sin(math.pi * min(1, max(0, (t - .13) / .11))) + .7 * math.sin(math.pi * min(1, max(0, (t - .84) / .11)))
    dip = pulse(t, .03, .10, .11, .15); e = pulse(t, .27, .34, .38, .46) + pulse(t, .60, .67, .71, .79); sw = sin(TAU * 1.5 * (t - .30) / .50) * pulse(t, .30, .38, .72, .80)
    a = .075 * sw; f = .250 * near; mid = APART / 2 - f            # they turn about the middle between them, each to the same side, so it fits for both
    d = mix(rest(t, breaths=1, amp=0), z=-.030 * dip - .010 * e, root=(-.200 * near - mid * a, -f - .200 * a, .055 * up), spin=a, roll=-.07 * h, chest=-.09 * o + .03 * h + .012 * e, croll=-.09 * h, head=-.10 * o - .02 * h - .008 * e, hroll=(-.03 + .02 * e) * h, hyaw=-.34 * h,
            squash=-.014 * o + .012 * h + .016 * e, L=(1.25 * o, .30 * o), R=(1.25 * o, .30 * o), footL=(0, 0, .022 * max(0, sw), .10 * max(0, sw)), footR=(0, 0, .022 * max(0, -sw), .10 * max(0, -sw)),
            tail=(.20 * sin(TAU * 5 * t) * (o + h), .08 * o), antL=(0, -.10 * o + .05 * h), antR=(0, -.10 * o + .05 * h), eyes=LASH * pulse(t, .25, .31, .78, .84))
    # One arm goes over the other's, one under it. The places are seen from where it stands (root).
    d['paw_R'] = grip(.30, .600 + .010 * e, f + .43 + .015 * e, h); d['paw_L'] = grip(.53, .455, f + .43 + .015 * e, h); return d
HIT = 17 / 44                                           # PAIRS.meets: then the paws meet
def high_five(t):                                       # swings back, both leap up, paw against paw, and a glad bounce
    back = pulse(t, .03, .16, .18, .30); air = min(1, max(0, (t - .24) / .30)); z = 4 * air * (1 - air); near = smooth(.22, .37, t) * (1 - smooth(.42, .56, t)); on = pulse(t, .24, .355, .41, .52); hit = pulse(t, .36, .39, .39, .45)
    land = pulse(t, .53, .58, .59, .68); glad = pulse(t, .60, .70, .86, .98); w = sin(TAU * 2 * (t - .62) / .36) * glad; b = abs(sin(TAU * 1.5 * (t - .62) / .36)) * glad
    d = mix(rest(t, breaths=1, amp=0), z=-.055 * back - .045 * land - .014 * (glad - b), root=(-.23 * near, -.115 * near, .125 * z + .028 * b), yaw=.20 * back - .26 * on, cyaw=.10 * back - .22 * on, hyaw=-.26 * back + .72 * on, chest=.10 * back + .04 * on + .08 * land, head=-.10 * back - .10 * on - .05 * land,
            croll=-.06 * on, hroll=-.10 * on + .09 * w, roll=.02 * w, squash=.035 * back - .02 * on + .035 * land, R=(.35 * back + (.62 + .16 * w) * glad, -.75 * back + .25 * glad), L=(.30 * back + .75 * on + (.62 - .16 * w) * glad, .30 * back - .15 * on + .25 * glad),
            footL=(-.02 * z, 0, 0, .25 * z), footR=(.02 * z, 0, 0, .25 * z), tail=(.22 * w + .10 * on, .16 * z), antL=(0, .10 * hit), antR=(0, .10 * hit), eyes=LASH * (pulse(t, .37, .41, .47, .52) + pulse(t, .66, .71, .84, .90)))
    d['paw_R'] = dict(place=(0, .800 + .125 * z, APART / 2 - .054 + .006 * hit), slide=(.03, .10, .08), on=on, reach=.265); return d

# ------------------------------------------------------------------ treats: a big cup of bubble tea in both paws, a little cake
def sips(t):                                            # how much it drinks just now, and how much it likes it
    return pulse(t, .05, .15, .50, .60), pulse(t, .64, .72, .86, .97)
def drink_tea(t):                                       # leans to the straw with closed eyes, sips, and wiggles for joy
    sip, joy = sips(t); b = sin(TAU * 4 * t) * sip; w = sin(TAU * 4 * (t - .64)) * joy; e = laden()
    d = pose(e['z'] - .010 * sip + .003 * b, e['y'], .012 * w, e['pitch'] + .02 * sip, .035 * w, 0, e['chest'] + .03 * sip, .03 * w, 0, e['head'] + .09 * sip - .07 * joy, .11 * w, .05 * w, squash=.012 * sip + .010 * joy, breath=.016 * sip, tail=(.12 * sin(TAU * 2 * t) + .22 * w, -.07), eyes=LASH * sip)
    d['paw_L'] = d['paw_R'] = grip(HUG[0], HUG[1] + .012 * sip + .004 * b, HUG[2] - .012 * sip); return d
def seated(t, sip, joy, w, more=0):                     # sitting on a mat, feet to the front
    b = sin(TAU * 2 * t); k = .8 * w
    return pose(-.063 + .003 * b, .10, .008 * w, -.10 + .03 * sip, .02 * w, 0, .11 + .03 * sip, .02 * w, 0, -.03 + (.08 + more) * sip - .05 * joy, .11 * w, .05 * w, squash=.035 + .010 * joy, breath=.012 * b,
                footL=(-.05, -.16, .108, -1.20 + .16 * k), footR=(.05, -.16, .108, -1.20 - .16 * k), tail=(.14 * b + .16 * w, -.52), eyes=LASH * sip)
def sit_drink(t):
    sip, joy = sips(t); d = seated(t, sip, joy, sin(TAU * 4 * (t - .64)) * joy); d['paw_L'] = d['paw_R'] = grip(HUG[0], .435 + .012 * sip + .004 * sin(TAU * 4 * t) * sip, .345); return d
def sit_eat(t):                                         # three bites, and it chews with full cheeks
    bite = max(pulse(t, a, a + .05, a + .07, a + .13) for a in (.05, .34, .63)); chew = sin(TAU * 24 * t) * max(pulse(t, a, a + .03, a + .12, a + .16) for a in (.17, .46, .75)); joy = pulse(t, .78, .84, .92, .99)
    d = seated(t, bite, joy, sin(TAU * 6 * (t - .78)) * joy, .10); d['head'] = (d['head'][0] + .012 * chew, *d['head'][1:]); d['squash'] += .008 * chew
    d['paw_L'] = d['paw_R'] = grip(.205, .455 + .045 * bite + .006 * chew, .350 + .010 * bite); return d

def on_seat(t, joy=0, w=0):                             # the same place to begin from for moves with free arms: paws in the lap, feet wiggle with w
    b = sin(TAU * 2 * t); k = .8 * w
    return dict(z=-.063 + .003 * b, y=.10, pitch=-.10, chest=.12 - .012 * b, head=-.04 - .04 * joy, squash=.035 - .004 * b, breath=.012 * b, up=.20 + .02 * b, fwd=0,
                footL=(-.05, -.16, .108, -1.20 + .16 * k), footR=(.05, -.16, .108, -1.20 - .16 * k), tail=(.14 * b + .16 * w, -.52))
def sit_wave(t):                                        # the soft wave, sitting: leans over to it and wiggles its feet
    k = tr(t, (0, 0), (.04, 0), (.17, 1), (.80, 1), (.95, 0)); w = TAU * 5 * (t - .17) / .63; on = pulse(t, .14, .22, .74, .82); s, l, m = sin(w) * on, sin(w - .7) * on, sin(w - 1.3) * on
    return mix(on_seat(t, .5 * k, .6 * s), roll=-.030 * k + .008 * s, croll=-.055 * k + .020 * l, cyaw=.05 * k, hroll=.10 * k - .030 * l, hyaw=.03 * k,
               R=(1.42 * k + .22 * s, .80 - .52 * k, .12 + .20 * l, -.45 * k, .34 * m), L=(.06 * k + .05 * l, .80 - .10 * k, .12), eyes=LASH * pulse(t, .34, .37, .52, .56))
def sit_clap(t):                                        # six soft claps, sitting, and its feet wiggle along
    on = pulse(t, .02, .12, .80, .94); go = pulse(t, .10, .13, .76, .79); u = (t - .12) / .66 * 6; c = (.5 - .5 * cos(TAU * u)) ** .8 * go; sw = sin(TAU * u / 2) * go
    d = mix(on_seat(t, .4 * on, .8 * sw), chest=-.03 * on + .02 * c, head=.025 * c, hroll=.07 * sw, croll=-.02 * sw, L=(0, .80, .12), R=(0, .80, .12), eyes=LASH * pulse(t, .40, .44, .72, .78))
    d['paw_L'] = d['paw_R'] = dict(on=on, at=(.25 - .215 * c, .455 + .02 * c, .415 + .035 * c), lift=.90, fwd=1.45 + .45 * c, slide=(.03, .05)); return d
def sit_dance(t):                                       # 10 beats like Dance_Happy: one arm up after the other, then both, then a twist
    p = math.pi * t * 10; A = tr(t, (0, 1), (.36, 1), (.42, 0), (.92, 0)); B = tr(t, (0, 0), (.36, 0), (.42, 1), (.60, 1), (.66, 0)); T = tr(t, (0, 0), (.60, 0), (.66, 1), (.90, 1), (.97, 0)); A += tr(t, (0, 0), (.90, 0), (1, 1))
    side = sin(p + .9); twist = sin(p + .4); bounce = abs(cos(p)) ** .8; both = .10 + B * (1.35 + .20 * twist)
    return mix(on_seat(t, .5, sin(p + .3)), z=.006 * bounce, x=.010 * side, roll=.045 * side * (A + B), yaw=.07 * twist * T, croll=-.060 * sin(p + .5) * (A + .6 * B), cyaw=-.16 * sin(p + .1) * T, hroll=.07 * sin(p + .2) * (A + B), hyaw=.10 * sin(p + .2) * T,
               squash=.012 * (1 - bounce), L=(both + A * (.55 + .62 * side) + T * (.40 + .20 * twist), .34, .12), R=(both + A * (.55 - .62 * side) + T * (.40 - .20 * twist), .34, .12), eyes=LASH * pulse(t, .43, .46, .57, .60))

# ------------------------------------------------------------------ playing. The game says where the seat is and how it tips
def slide_down(t):                                      # leaning back, feet up, both paws in the air
    p = TAU * t; b = sin(2 * p); w = sin(3 * p); up = 1.62 + .16 * sin(3 * p + .5)
    return pose(-.063 + .004 * b, .10, .010 * sin(p), -.16, .035 * sin(p), 0, .06 - .02 * b, -.03 * sin(p - .5), .04 * sin(p), -.02 + .03 * b, .06 * sin(p - .9), .05 * sin(p), (up, .30 + .10 * w, .10), (up - .32 * sin(3 * p + .5), .30 - .10 * w, .10), .030 - .006 * b,
                footL=(-.06, -.16, .125 + .012 * w, -1.10 + .16 * w), footR=(.06, -.16, .125 - .012 * w, -1.10 - .16 * w), tail=(.12 * sin(2 * p), -.48), antL=(0, -.16 + .05 * b), antR=(0, -.16 - .05 * b), eyes=LASH * pulse(t, .30, .36, .62, .68))
def sledge_sit(t):                                      # feet to the front, paws beside it, looks about
    p = TAU * t; b = sin(2 * p); look = tr(t, (0, 0), (.12, 0), (.24, 1), (.40, 1), (.54, -1), (.72, -1), (.86, 0)); wag = sin(TAU * 4 * t)
    return pose(-.063 + .003 * b, .10, .006 * sin(p), -.06, .018 * sin(p), .04 * look, .04 - .015 * b, -.015 * sin(p), .10 * look, -.03 + .02 * b, .05 * look, .26 * look, (.26, .10), (.26, .10), .026 - .005 * b, breath=.012 * b,
                footL=(-.055, -.155, .120 + .008 * wag, -1.02 + .10 * wag), footR=(.055, -.155, .120 - .008 * wag, -1.02 - .10 * wag), tail=(.10 * sin(2 * p), -.48), antL=(0, .03 * b), antR=(0, .03 * b))
def swing(t):                                           # leans back and stretches its feet on the way there, tucks them in on the way back
    p = TAU * t; k = cos(p - .55); s = sin(p - .3)
    d = pose(-.063, .092, .004 * sin(p), -.05 - .13 * k, 0, 0, .05 + .03 * k, 0, 0, .02 + .09 * k, .03 * sin(p + .6), 0, squash=.026 + .012 * abs(s), footL=(-.055, -.13 - .045 * k, .105 + .040 * k, -.95 - .35 * k), footR=(.055, -.13 - .045 * k, .105 + .040 * k, -.95 - .35 * k), tail=(.05 * sin(p), -.46), antL=(0, -.14 * k), antR=(0, -.14 * k), eyes=0)
    d['paw_L'] = d['paw_R'] = dict(place=(.53, .575 + .012 * k, .215 + .012 * k), slide=(-.035, .05, .03)); return d      # wide: the ropes pass beside its head
def bounce_air(t):                                      # a star high in the air: arms up, feet wide, kicking for joy
    p = TAU * t; w = sin(p); b = sin(2 * p)
    return pose(.006, -.006, 0, -.05, .03 * w, 0, -.09, -.03 * w, .04 * w, .04 + .02 * b, .05 * w, 0, (1.72 + .16 * b, .16, .06), (1.72 - .16 * b, .16, .06), -.030, footL=(-.050, .030 * w, .040 + .016 * w, .42 + .22 * w), footR=(.050, -.030 * w, .040 - .016 * w, .42 - .22 * w), tail=(.24 * w, .10), antL=(-.05, -.08), antR=(.05, -.08), eyes=LASH * pulse(t, .20, .28, .62, .72))
# A rope from both paws, beside its hips, to what follows behind it
TAIL_UP = -.34                                          # its tail stays above the ropes and wags less, so it never comes between them
def rope(d, lean, up=.385, front=-.055, sway=0, tail=TAIL_UP):
    """The same move leaning into the rope: more from the hips, and the head stays up."""
    d['hips'] = (d['hips'][0] + lean, *d['hips'][1:]); d['head'] = (d['head'][0] - lean * .75, *d['head'][1:]); d['eyes'] = 0; d['tail'] = (d['tail'][0] * .4, tail)
    d['paw_L'], d['paw_R'] = dict(place=(.415, up + sway, front), slide=(-.015, -.05, 0)), dict(place=(.415, up - sway, front), slide=(-.015, -.05, 0)); return d
def pull_idle(t):
    p = TAU * t; b = sin(2 * p); look = tr(t, (0, 0), (.10, 0), (.22, 1), (.42, 1), (.56, 0), (.92, 0)); return rope(pose(-.010 + .005 * b, .004, .010 * sin(p), .03, .02 * sin(p), .10 * look, .02 - .012 * b, -.02 * sin(p), .16 * look, -.02 + .01 * b, .06 * look, .30 * look, breath=.012 * b, tail=(.16 * sin(2 * p), .02)), .05, .36 + .004 * b)
def pull_walk(t): return rope(trot(t), .15, sway=.012 * cos(TAU * t - 1.2))
def pull_run(t): return rope(scamper(t), .13, .40, -.05, .014 * cos(TAU * t - 1.2))
def pull_low(t):
    d = carry_low(t); del d['paw_L'], d['paw_R']; return rope(d, .03, .27, -.02, .01 * cos(TAU * t))
PUSH = .44                                              # what it pushes begins so far in front of it
def push(t):                                            # both paws on it, leaning in, small strong steps
    p = TAU * t; b = cos(2 * p - 2.6); w = cos(p - 1.55); fl, fr = steps(t, 0, .105, .62, .040, .36, .02), steps(t, .5, .105, .62, .040, .36, .02)
    d = pose(-.040 + .010 * b, .105, -.018 * w, .20 + .02 * b, -.045 * w, .06 * cos(p), .10 + .02 * b, .04 * cos(p - 1.9), -.06 * cos(p - .2), -.50 - .02 * b, .06 * cos(p - 2.3), .05 * cos(p - .4), squash=.012 * b,
             footL=(0, fl[0] + .13, fl[1] + .012, fl[2]), footR=(0, fr[0] + .13, fr[1] + .012, fr[2]), tail=(.24 * sin(p - .3), .05), eyes=0)
    d['paw_L'] = d['paw_R'] = dict(place=(.22, .50 + .006 * b, PUSH - .044), slide=(.05, .10)); return d
def push_low(t):                                        # the same under something low: deep in the knees, head tucked in
    p = TAU * t; b = cos(2 * p - 2.6); w = cos(p - 1.55); fl, fr = steps(t, 0, .105, .62, .040, .18, .02), steps(t, .5, .105, .62, .040, .18, .02)
    d = pose(-.124 + .007 * b, .150, -.018 * w, .18 + .015 * b, -.045 * w, .06 * cos(p), .28 + .015 * b, .04 * cos(p - 1.9), -.06 * cos(p - .2), -.50 - .015 * b, .05 * cos(p - 2.3), .05 * cos(p - .4), squash=.075 + .008 * b,
             footL=(0, fl[0] + .045, fl[1] + .000, fl[2]), footR=(0, fr[0] + .045, fr[1] + .000, fr[2]), tail=(.22 * sin(p - .3), -.30), eyes=0)
    d['paw_L'] = d['paw_R'] = dict(place=(.24, .39 + .005 * b, PUSH - .044), slide=(.05, .10)); return d
def push_trot(t):                                       # something light: jogs along behind it, leaning in a little
    p = TAU * t; b = cos(2 * p - TAU * .80); w = cos(p - TAU * .15); fl, fr = bounds(t, 0, .105, 5 / 15, .060, .020, -.10, .26, .04), bounds(t, .5, .105, 5 / 15, .060, .020, -.10, .26, .04)
    air = max(0, 1 - abs((t % .5 - .417) / .083)); fly = 1 - (1 - air) ** 2      # between the steps
    d = pose(-.034 + .010 * b, .090, -.016 * w, .20 + .015 * b, -.050 * w, .08 * cos(p), .08 + .02 * b, .045 * cos(p - 1.6), -.07 * cos(p - .2), -.46 - .02 * cos(2 * p - TAU * .92), .05 * cos(p - 2), .05 * cos(p - .4), squash=.012 * -b,
             root=(0, 0, .014 * fly), footL=(0, fl[0] + .11, fl[1], fl[2]), footR=(0, fr[0] + .11, fr[1], fr[2]), tail=(.20 * sin(p - .3), .10 + .04 * b), eyes=0)
    d['paw_L'] = d['paw_R'] = dict(place=(.22, .50 + .006 * b, PUSH - .044), slide=(.05, .10)); return d
def push_run(t):                                        # the same at a run: long leaps, ears and tail behind, both paws stay on it
    p = TAU * t; b = cos(2 * p - TAU * .82); w = cos(p - TAU * .09); fl, fr = bounds(t, 0, .122, 2 / 12, .088, .050), bounds(t, .5, .122, 2 / 12, .088, .050)
    air = max(0, 1 - abs((t % .5 - .333) / .167)); fly = 1 - (1 - air) ** 2
    d = pose(-.034 + .012 * b, .092, -.010 * w, .25, -.040 * w, .10 * cos(p), .07 + .02 * b, .040 * cos(p - 1.2), -.08 * cos(p - .2), -.50 - .03 * cos(2 * p - TAU * .94), .036 * cos(p - 1.6), .05 * cos(p - .4), squash=.018 * -b,
             root=(0, 0, .034 * fly), footL=(0, fl[0] + .10, fl[1], fl[2]), footR=(0, fr[0] + .10, fr[1], fr[2]), tail=(.15 * sin(p - .3), .22 + .06 * b), antL=(0, -.14), antR=(0, -.14), eyes=0)
    d['paw_L'] = d['paw_R'] = dict(place=(.22, .50 + .010 * b, PUSH - .044), slide=(.05, .10)); return d
def push_heavy(t):                                      # something big and heavy: leans into it with all its weight, and with every step it gives a little
    p = TAU * t; b = cos(2 * p - 2.4); w = cos(p - 1.45); e = cos(2 * p - 1.5); fl, fr = steps(t, 0, .120, .68, .040, .40, .02), steps(t, .5, .120, .68, .040, .40, .02)
    d = pose(-.036 + .014 * b, .060 - .008 * e, -.020 * w, .20 + .015 * e, -.055 * w, .07 * cos(p), -.04 + .03 * b, .05 * cos(p - 1.9), -.06 * cos(p - .2), -.86 - .04 * b, .08 * cos(p - 2.3), .05 * cos(p - .4), squash=.020 + .020 * b,
             footL=(0, fl[0] + .22, fl[1] + .010, fl[2]), footR=(0, fr[0] + .22, fr[1] + .010, fr[2]), tail=(.26 * sin(p - .3), .12), eyes=0)
    d['paw_L'] = d['paw_R'] = dict(place=(.18, .55 + .006 * b, .50), slide=(.05, .10)); return d

# ------------------------------------------------------------------ in the water and in the air. The game owns the height.
def swim(t):                                            # doggy paddle: head up, paws in turn, feet kicking
    p = TAU * t; w = cos(p - .6); b = cos(2 * p - 1)
    def paw(ph): q = TAU * (t + ph); return dict(place=(.36 + .02 * cos(q), .285 + .055 * sin(q), .385 + .060 * cos(q)), slide=(0, .05, .02))
    def kick(ph): q = TAU * (2 * t + ph); return (0, .28, .15 + .055 * sin(q), 1.05 + .25 * cos(q))
    d = pose(.02 + .010 * b, .10, .010 * w, .97 + .02 * b, .07 * w, .06 * w, -.06, .05 * cos(p - 1.2), -.06 * w, -.62 - .03 * b, -.05 * w, .05 * w, footL=kick(0), footR=kick(.5), tail=(.30 * sin(p), -.10), eyes=0)
    d['paw_L'], d['paw_R'], d['knees'] = paw(0), paw(.5), 1; return d
def float_idle(t):                                      # upright in the water: paws stroke it, feet paddle, looks about
    p = TAU * t; b = sin(2 * p); q = 3 * p; look = tr(t, (0, 0), (.12, 0), (.26, 1), (.42, 1), (.58, -1), (.76, -1), (.90, 0)); s = sin(q)
    def foot(k): return (.02 * k, -.07 * k * sin(q) , .020 + .024 * (1 + k * cos(q)), .35 + .22 * k * sin(q))
    return pose(.014 * b, 0, .008 * sin(p), .05, .035 * sin(p), .05 * look, -.02 + .015 * b, -.03 * sin(p - .5), .05 * look, -.06 - .02 * sin(2 * p - .8), .05 * look, .26 * look,
                (1.02 + .10 * cos(q), .30 + .42 * s, .10), (1.02 + .10 * cos(q), .30 + .42 * s, .10), 0, .010 * b, footL=foot(-1), footR=foot(1), tail=(.30 * sin(q), .10), eyes=0)
def swim_fast(t):                                       # front crawl: one arm after the other over the water, rolling from side to side, feet whirring
    p = TAU * t; w = cos(p); b = cos(2 * p - .8)
    def arm(ph): c = TAU * (t + ph); return (.99 + .80 * cos(c), .40 + .78 * sin(c), .10 + .10 * sin(c - .6))
    def kick(ph): q = TAU * (3 * t + ph); return (0, .305 + .010 * cos(q), .175 + .052 * sin(q), 1.10 + .28 * cos(q))
    return dict(pose(.030 + .012 * b, .085, .012 * w, 1.10 + .02 * b, .15 * w, .05 * w, -.08, .07 * cos(p - .5), -.05 * w, -.74 - .03 * b, -.10 * w, .06 * w, arm(0), arm(.5), -.012, footL=kick(0), footR=kick(.5), tail=(.26 * sin(p), -.06), antL=(0, -.22 + .04 * b), antR=(0, -.22 - .04 * b), eyes=0), knees=1)

# Under water it lies flat, and the game tips it down or up (components/snow360Dive.js).
def stretched(lay=1.28, z=.03, draw=0, wide=0, kick=0, toe=0, **more):     # draw: legs pulled up like a frog's, wide: and out to the sides, kick: both feet up (+) or down
    foot = lambda side: (side * (.012 + wide), .345 - .150 * draw + .03 * (1.28 - lay), .245 - .070 * draw + kick - .16 * (1.28 - lay), 1.22 - .45 * draw + toe)
    return dict(pose(z, .060, pitch=lay, footL=foot(-1), footR=foot(1), **more), knees=1)
def dive_swim(t):                                       # like a frog: arms sweep out and back, legs drawn up, a round kick, and a long glide
    p = TAU * t; pull = pulse(t, .18, .44, .48, .68); draw = flow(t, (0, 0), (.40, 0), (.58, 1), (.64, .96), (.76, 0), (1, 0)); wide = .075 * pulse(t, .54, .66, .68, .80); shoot = pulse(t, .64, .76, .82, 1)
    up = flow(t, (0, 1.64), (.14, 1.64), (.30, 1.25), (.46, .48), (.58, .52), (.69, 1.15), (.80, 1.66), (1, 1.64)); fwd = flow(t, (0, .28), (.14, .28), (.30, .16), (.46, .42), (.58, 1.22), (.69, .95), (.80, .30), (1, .28)); bend = .12 + .30 * pulse(t, .44, .56, .60, .74)
    return stretched(1.26 - .13 * pull + .06 * shoot, .030 + .022 * pull - .010 * shoot, draw, wide, .012 * sin(p - .4) + .020 * shoot, roll=.025 * sin(p), chest=-.05 - .09 * pull + .05 * shoot, croll=.02 * sin(p - .6), head=-.90 - .06 * pull + .10 * shoot, hroll=.03 * sin(p - .8), hyaw=.04 * sin(p), L=(up, fwd, bend), R=(up, fwd, bend),
                     squash=.020 * draw - .022 * shoot, tail=(.16 * sin(p), -.10 + .10 * shoot), antL=(0, -.14 - .16 * shoot), antR=(0, -.14 - .16 * shoot), eyes=LASH * pulse(t, .70, .75, .82, .90))
def dive_dash(t):                                       # like a mermaid: arms ahead, a wave runs through it from head to toe
    p = TAU * t; w = sin(p)
    return stretched(1.31 + .13 * sin(p - .5), .030 + .024 * sin(p + .5), .10 * (1 - cos(p - .9)), .004, .066 * sin(p - 1.9), .34 * sin(p - 2.5), chest=-.06 + .06 * sin(p + .3), head=-.86 - .03 * sin(p + .5), hroll=.02 * w, L=(1.66 + .07 * sin(p - .3), .30 + .08 * w, .08), R=(1.66 + .07 * sin(p - .3), .30 + .08 * w, .08),
                     squash=-.018 + .012 * sin(p - 1), tail=(.06 * sin(2 * p), .22 * sin(p - 1.6)), antL=(0, -.32 + .05 * w), antR=(0, -.32 + .05 * w), eyes=0)
def dive_down(t):                                       # out of the swimming: a breath, head under, over it goes, and the feet come out of the water last
    breath = pulse(t, 0, .16, .20, .40); tuck = pulse(t, .18, .42, .48, .78); go = smooth(.24, .86, t); lay = .97 - .12 * breath + .31 * go
    d = stretched(lay, .02 + .020 * breath, .55 * tuck, .03 * tuck, .03 * go * (1 - go) * 4, chest=-.06 - .06 * breath + .34 * tuck, head=-.62 - .28 * go - .10 * breath + .90 * tuck, L=(flow(t, (0, .95), (.18, .70), (.45, 1.15), (.75, 1.66), (1, 1.64)), flow(t, (0, .80), (.18, .50), (.45, 1.05), (.75, .30), (1, .28)), .12 + .20 * tuck), R=(flow(t, (0, .95), (.18, .70), (.45, 1.15), (.75, 1.66), (1, 1.64)), flow(t, (0, .80), (.18, .50), (.45, 1.05), (.75, .30), (1, .28)), .12 + .20 * tuck),
                  squash=-.020 * breath + .045 * tuck, tail=(0, -.10 - .15 * tuck), antL=(0, -.14 - .10 * go), antR=(0, -.14 - .10 * go), eyes=LASH * pulse(t, .16, .26, .60, .74)); return d
def dive_idle(t):                                       # hovers under water: leans on it, paws stroke, feet dangle behind, looks about
    p = TAU * t; b = sin(2 * p); q = 2 * p; look = tr(t, (0, 0), (.12, 0), (.26, 1), (.42, 1), (.58, -1), (.76, -1), (.90, 0)); s = sin(q)
    def foot(k): return (.012 * k, .150 - .045 * k * sin(q - .4), .055 + .022 * k * cos(q), .72 + .20 * k * sin(q))
    return dict(pose(.012 + .016 * b, .030, .012 * sin(p), .50 + .04 * b, .05 * sin(p), .06 * look, -.05 + .02 * b, -.03 * sin(p - .5), .05 * look, -.42 - .03 * sin(2 * p - .8), .07 * look, .28 * look,
                (1.10 + .16 * cos(q), .34 + .40 * s, .10), (1.10 + .16 * cos(q), .34 + .40 * s, .10), 0, .016 * b, footL=foot(-1), footR=foot(1), tail=(.30 * sin(q - .5), .06), antL=(.05 * sin(q), -.06 + .06 * b), antR=(.05 * sin(q), -.06 + .06 * b), eyes=0), knees=1)
def water_pop(t):                                       # up out of the water, a big breath, and it shakes the drops out of its ears
    out = pulse(t, 0, .10, .16, .34); shake = pulse(t, .26, .36, .66, .80); w = sin(TAU * 7 * (t - .26)) * shake; v = sin(TAU * 7 * (t - .26) - .9) * shake; joy = pulse(t, .76, .86, .90, 1); q = TAU * 2 * t
    def foot(k): return (.02 * k, -.07 * k * sin(q) * (1 - out) + .05 * out, .020 + .024 * (1 + k * cos(q)), .35 + .22 * k * sin(q) + .3 * out)
    return pose(.030 * out - .018 * shake, 0, .010 * v, .05 + .05 * out + .06 * shake, .05 * v, .10 * v, -.02 - .10 * out + .08 * shake, .06 * v, .10 * v, -.07 - .22 * out + .16 * shake - .06 * joy, .13 * v, .42 * w,
                (1.12 + .66 * out + .16 * shake + .30 * joy, .30 - .14 * shake, .10), (1.12 + .66 * out + .16 * shake + .30 * joy, .30 - .14 * shake, .10), -.022 * out + .018 * shake, footL=foot(-1), footR=foot(1), tail=(.40 * v, .10), antL=(-.16 * w, 0), antR=(.16 * w, 0), eyes=LASH * (pulse(t, .20, .27, .70, .78)))
def glide(t):                                           # flat on the air, arms wide like wings, tipping from side to side
    p = TAU * t; w = sin(p); b = sin(2 * p)
    return dict(pose(.012 * b, .06, .012 * w, 1.12 + .03 * b, .13 * w, .05 * w, -.10 + .02 * b, .05 * sin(p - .5), 0, -.80 - .03 * sin(2 * p - .6), -.07 * w, .06 * sin(p - .4), (1.42 + .16 * w + .05 * b, .10), (1.42 - .16 * w + .05 * b, .10),
                footL=(.01, .315, .188 + .018 * sin(p - .6), 1.20), footR=(-.01, .315, .188 - .018 * sin(p - .6), 1.20), tail=(.22 * sin(p - .8), .02), antL=(0, -.22 + .05 * sin(5 * p)), antR=(0, -.22 + .05 * sin(5 * p + 1)), eyes=0), knees=1)

def carry_glide(t):                                     # leans on the air with it: feet trailing, the thing level under its chin
    p = TAU * t; w = sin(p); b = sin(2 * p); k = .024 * sin(p - .6)
    d = pose(.045 + .010 * b, .115, .010 * w, .58 + .025 * b, .10 * w, .04 * w, .02 * b, .03 * sin(p - .5), 0, -.60 - .03 * sin(2 * p - .6), -.05 * w, .05 * sin(p - .4),
             footL=(.004, .285 + .4 * k, .045 + k, 1.0), footR=(-.004, .285 - .4 * k, .045 - k, 1.0), tail=(.20 * sin(p - .8), .04), antL=(0, -.16 + .05 * sin(5 * p)), antR=(0, -.16 + .05 * sin(5 * p + 1)), eyes=0)
    d['knees'] = 1; d['paw_L'] = d['paw_R'] = grip(HUG[0], .370 + .008 * sin(2 * p - .4), .440); return d

def carry_swim(t):                                      # paws on the floating thing, feet kicking behind
    p = TAU * t; b = cos(2 * p - 1)
    def kick(ph): q = TAU * (2 * t + ph); return (.004, .290 + .010 * cos(q), .060 + .052 * sin(q), 1.0 + .25 * cos(q))
    d = pose(.035 + .008 * b, .105, .008 * sin(p), .50 + .02 * b, .05 * sin(p), .05 * sin(p), .02 * b, .03 * sin(p - .5), 0, -.54 - .03 * b, -.04 * sin(p), .04 * sin(p - .4), footL=kick(0), footR=kick(.5), tail=(.30 * sin(p), -.06), eyes=0)
    d['knees'] = 1; d['paw_L'] = d['paw_R'] = grip(HUG[0], .402 + .006 * sin(2 * p - .4), .430); return d
def carry_float(t):                                     # upright, the floating thing in front of it, feet paddle, looks about
    p = TAU * t; b = sin(2 * p); q = 3 * p; look = tr(t, (0, 0), (.12, 0), (.26, 1), (.42, 1), (.58, -1), (.76, -1), (.90, 0))
    def foot(k): return (.012 * k, -.060 * k * sin(q), .022 + .022 * (1 + k * cos(q)), .38 + .20 * k * sin(q))
    d = pose(.004 + .010 * b, .012, .006 * sin(p), -.05, .025 * sin(p), .03 * look, -.03, -.02 * sin(p - .5), .03 * look, .02 - .02 * sin(2 * p - .8), .04 * look, .18 * look, footL=foot(-1), footR=foot(1), tail=(.28 * sin(q), .08), eyes=0)
    d['paw_L'] = d['paw_R'] = grip(HUG[0], HUG[1] + .020 + .006 * sin(2 * p - .6), HUG[2] + .010); return d
def in_ring(t, rock=0, **more):                         # its bottom in the hole, feet up on the front, leaning back
    p = TAU * t; b = sin(2 * p); look = more.pop('look', 0); wig = more.pop('wig', 0)
    d = pose(-.063 + .003 * b, .080, .006 * sin(p), -.17 + .02 * rock, .02 * sin(p), 0, .10 - .014 * b, -.02 * sin(p - .5), .05 * look, .02 + .012 * sin(2 * p - .8) - .03 * abs(look), .05 * look, .26 * look,
             squash=.030 - .004 * b, breath=.012 * b, footL=(-.06, -.17, .148, -1.15 + .18 * wig), footR=(.06, -.17, .148, -1.15 - .18 * wig), tail=(.14 * sin(2 * p), -.42), eyes=0)
    d.update(more); return d
def ring_sit(t):                                        # floats along, arms on the ring, wiggles its feet
    p = TAU * t; look = tr(t, (0, 0), (.10, 0), (.22, 1), (.40, 1), (.56, -.9), (.74, -.9), (.88, 0)); wig = sin(TAU * 6 * t) * pulse(t, .40, .48, .60, .70) + .3 * sin(2 * p)
    d = in_ring(t, look=look, wig=wig); d['paw_L'] = d['paw_R'] = dict(place=(.43, .205 + .004 * sin(2 * p), .06), slide=(0, .03, -.05)); return d
def ring_paddle(t):                                     # rows with both paws in turn, rocking
    p = TAU * t
    def paw(ph): q = TAU * (t + ph); return dict(place=(.46 + .02 * sin(q), .27 + .070 * sin(q), .08 + .13 * cos(q)), slide=(.02, .04, .03))
    d = in_ring(t, rock=sin(2 * p), wig=sin(2 * p)); d['hips'] = (d['hips'][0], .06 * sin(p), .07 * cos(p)); d['paw_L'], d['paw_R'] = paw(0), paw(.5); return d
def ring_carry(t):                                      # the same with something on its lap
    p = TAU * t; look = tr(t, (0, 0), (.14, 0), (.28, .8), (.44, .8), (.60, -.8), (.78, -.8), (.92, 0))
    d = in_ring(t, look=look, wig=.4 * sin(2 * p)); d['paw_L'] = d['paw_R'] = grip(HUG[0], .435 + .004 * sin(2 * p), .335); return d

def ring_whee(t):                                       # down the water slide: both arms high up, feet kicking, like on a rollercoaster
    p = TAU * t; w = sin(3 * p); b = sin(2 * p); up = 1.70 + .12 * w; d = in_ring(t, wig=w)
    d['arm_L'], d['arm_R'] = (0, -.55 + up, .24 + .08 * w), (0, .55 - (up - .24 * w), -(.24 - .08 * w)); d['forearm_L'], d['forearm_R'] = (0, .06, .10), (0, -.06, -.10)
    d['chest'] = (.02 - .02 * b, -.03 * sin(p - .5), .04 * sin(p)); d['head'] = (-.07 + .03 * b, .06 * sin(p - .9), .05 * sin(p)); d['ant_L'], d['ant_R'] = (0, -.18 + .05 * b), (0, -.18 - .05 * b); d['eyes'] = LASH * pulse(t, .22, .28, .66, .72); return d

# On to a ring: it starts RING_BACK before the middle of the ring and RING_UP below its lowest point, and ends in the seat. The game tips the ring by
# ring_tilt and turns the friend round while it sits down (components/snow360OpenMoves.js has the same numbers).
RING_BACK, RING_UP, SITS = 1., .54, .13
def ring_tilt(t): return .17 * pulse(t, .10, .20, .56, .72)
def ring_climb(t):                                      # both paws on the edge, a dip, a pull, over it on its tummy, and round into the seat
    top = RING_UP + .30; seat = RING_UP + SITS; kick = sin(TAU * 7 * t) * pulse(t, .22, .30, .52, .64); wag = sin(TAU * 4 * t) * pulse(t, .46, .52, .58, .66)
    up = flow(t, (0, 0), (.06, -.02), (.16, .27), (.21, .24), (.26, .20), (.38, .56), (.48, top - .10), (.60, top - .08), (.70, top - .06), (.78, top - .07), (.87, seat - .015), (.92, seat + .012), (1, seat))
    front = flow(t, (0, 0), (.16, .06), (.26, .06), (.38, .16), (.50, .46), (.61, .61), (.74, RING_BACK - .02), (1, RING_BACK))
    lean = flow(t, (0, 0), (.16, .22), (.26, .12), (.38, .50), (.50, 1.02), (.60, 1.08), (.73, .16), (.87, -.20), (1, -.17)); chest = flow(t, (0, -.02), (.16, .06), (.38, .16), (.50, .12), (.60, .04), (.73, .16), (.87, .20), (1, .10))
    head = flow(t, (0, -.02), (.16, -.24), (.26, -.18), (.38, -.42), (.50, -.70), (.60, -.78), (.73, -.18), (.87, .06), (.93, -.02), (1, .0114))
    fy = flow(t, (0, .02), (.16, .08), (.26, -.02), (.38, .10), (.50, .18), (.60, .17), (.72, .0), (.84, -.15), (1, -.17)); fz = flow(t, (0, .02), (.16, .04), (.38, .05), (.50, .11), (.60, .15), (.72, .16), (.84, .175), (1, .148)); toe = flow(t, (0, .4), (.16, .8), (.26, .2), (.38, .8), (.50, 1.1), (.60, 1.0), (.72, .1), (.84, -1.0), (1, -1.15))
    out = flow(t, (0, 0), (.62, 0), (.84, -.06), (1, -.06))
    d = pose(flow(t, (0, 0), (.60, 0), (.80, -.03), (.87, -.075), (1, -.063)), flow(t, (0, 0), (.70, 0), (.87, .085), (1, .08)), .010 * kick + .014 * wag, lean, .05 * wag, .05 * kick, chest, .0096 * smooth(.9, 1, t), -.04 * wag, head, .05 * wag, 0, (.20, .30), (.20, .30),
             flow(t, (0, 0), (.80, 0), (.875, .075), (.93, .010), (1, .030)), footL=(out, fy - .05 * kick, fz + .02 * kick, toe + .25 * kick), footR=(-out, fy + .05 * kick, fz - .02 * kick, toe - .25 * kick), tail=(.26 * (kick + wag), flow(t, (0, .06), (.30, -.10), (.60, -.25), (1, -.42))), eyes=LASH * pulse(t, .27, .32, .44, .50))
    dips = ring_tilt(t); walk = flow(t, (0, 0), (.44, 0), (.60, 1), (1, 1)); wide = .20 + .21 * walk; ahead = flow(t, (0, .42), (.10, .58), (.44, .60), (.60, .98), (.86, 1.04), (1, RING_BACK + .06))
    on_top = top + .062 - .34 * dips * (1 - walk); high = flow(t, (0, .44), (.07, .70), (.115, on_top + .09), (.165, on_top), (.86, on_top), (1, seat + .205)) + .035 * pulse(t, .44, .49, .54, .60)
    d['root@'] = (0, -front, up); d['paw_L'] = d['paw_R'] = dict(place=(wide + .02 * smooth(.86, 1, t), high, ahead), slide=(.02 * (1 - smooth(.6, .9, t)), .10 - .07 * smooth(.6, .9, t), .05 - .10 * smooth(.6, .9, t))); return d

# ------------------------------------------------------------------ on the ice: the game moves it on, its feet glide
def skate(t):                                           # one foot pushes out to the side and back, the other glides; then the other way round
    p = TAU * t
    def push(ph): c = (t + ph) % 1; return pulse(c, .02, .34, .40, .80), pulse(c, .33, .46, .60, .84)
    (ol, ul), (o_r, ur) = push(0), push(.5); w = ol - o_r; b = cos(2 * p - 1.1)
    return pose(-.034 + .010 * b, -.010, .034 * w, .10, .085 * w, -.10 * w, .12 + .015 * b, -.055 * sin(p - .5), .08 * w, -.14 - .015 * b, -.05 * w, .06 * w, (.62 + .10 * w, .10 + .42 * w, .16), (.62 - .10 * w, .10 - .42 * w, .16), .008 * -b,
                footL=(-.098 * ol + .012, .105 * ol - .020 * (1 - ol), .056 * ul, .50 * ul + .18 * ol), footR=(.098 * o_r - .012, .105 * o_r - .020 * (1 - o_r), .056 * ur, .50 * ur + .18 * o_r), tail=(-.20 * w, .10), antL=(0, -.08), antR=(0, -.08), eyes=0)
def skate_glide(t):                                     # glides along with its arms out like wings, and lifts one foot behind it
    p = TAU * t; k = pulse(t, .12, .30, .66, .84); w = sin(2 * p); s = sin(p)
    return pose(-.016 + .005 * w, -.012 * k, -.018 * k + .006 * s, .06 + .10 * k, -.05 * k + .02 * s, .03 * s, .02 + .10 * k, .03 * k - .02 * s, 0, -.04 - .12 * k, .05 * k + .02 * s, .04 * s, (1.12 + .10 * s + .10 * k, .10, .05), (1.12 - .10 * s + .10 * k, .10, .05), 0,
                footL=(.010 * k, -.012, 0, 0), footR=(.012 * k, .150 * k + .012, .100 * k, 1.0 * k), tail=(.14 * s, .06 + .10 * k), eyes=LASH * pulse(t, .36, .42, .60, .66))
def skate_spin(t):                                      # arms wide, then close to its body: round it whirls, three times, and ta-da
    wind = pulse(t, 0, .07, .09, .18); go = flow(t, (0, 0), (.10, -.02), (.30, .62), (.62, 2.45), (.80, 2.96), (.88, 3), (1, 3)); k = pulse(t, .20, .34, .58, .74); o = pulse(t, .06, .16, .22, .36); done = pulse(t, .74, .84, .92, 1); w = sin(TAU * 4 * t)
    return pose(-.030 * wind + .012 * k - .024 * pulse(t, .72, .79, .80, .88), 0, 0, .02 * k, 0, 0, .04 * wind - .04 * k - .05 * done, -.04 * wind, -.24 * wind, -.05 * k - .05 * done, .08 * done, .20 * wind, (1.25 * o + .42 * k + 1.60 * done + .04, .20 * o + 1.36 * k + .08 * done, .30 * k), (1.25 * o + .42 * k + 1.30 * done + .04, .20 * o + 1.36 * k + .08 * done, .30 * k), -.020 * k,
                spin=TAU * go, footL=(.016 * k, 0, .004 * k, .22 * k), footR=(-.020 * k, .02 * k, .030 * k, .55 * k), tail=(-.30 * k, .10 * k), antL=(-.10 * k, 0), antR=(.10 * k, 0), eyes=LASH * (pulse(t, .24, .32, .60, .68) + pulse(t, .82, .85, .93, .97)))

# ------------------------------------------------------------------ ball games: the ball itself is moved by the game (components/snow360BallGames.js)
KICKS = 12 / 34                                         # KICK.meets in components/snow360BallGames.js: then the foot meets the ball
def kick_ball(t):                                       # out of a little run-up: swings one foot far back, kicks, follows through leaning back, and a glad hop
    back = pulse(t, 0, .20, .24, .36); hit = pulse(t, .27, .42, .48, .70); on = pulse(t, 0, .10, .56, .74); hop = pulse(t, .74, .81, .83, .92); down = pulse(t, .66, .74, .75, .82) + .8 * pulse(t, .88, .93, .94, 1)
    d = mix(rest(t, breaths=1, amp=0), z=-.026 * back - .008 * hit - .034 * down, y=-.020 * hit, x=.040 * on, pitch=.15 * back - .21 * hit, roll=.060 * on, chest=.10 * back - .04 * hit + .06 * down, head=-.12 * back + .12 * hit - .04 * down, yaw=.16 * back - .20 * hit, cyaw=-.12 * back + .14 * hit, hyaw=-.05 * back + .07 * hit,
            root=(0, 0, .055 * hop), squash=.014 * back - .012 * hit + .026 * down, L=(.80 * back + 1.20 * hit + 1.15 * hop, -.40 * back - .34 * hit + .16 * hop), R=(1.10 * back + 1.05 * hit + 1.15 * hop, .46 * back - .40 * hit + .16 * hop),
            footL=(-.012 * on, flow(t, (0, .02), (.20, .215), (.27, .10), (KICKS, -.215), (.44, -.330), (.52, -.300), (.70, -.02), (.74, 0), (1, 0)), flow(t, (0, .01), (.20, .115), (.28, .040), (KICKS, .060), (.45, .205), (.54, .165), (.70, .012), (.74, 0), (1, 0)), flow(t, (0, .10), (.20, .80), (.29, .30), (KICKS, -.18), (.45, -.62), (.54, -.50), (.70, -.05), (.74, 0), (1, 0))),
            tail=(.16 * sin(TAU * 3 * t) * hop, -.14 * back + .14 * hit), antL=(0, -.06 * hit), antR=(0, -.06 * hit), eyes=LASH * pulse(t, .74, .80, .88, .95)); return d
THROWS = 21 / 40                                        # THROW.leaves in components/snow360BallGames.js: then the ball leaves its paws
def throw_ball(t):                                      # takes the ball in both paws, deep into its knees with it, and up: arms, tummy and toes, and it flies. Looks after it, and a glad bounce
    on = smooth(0, .15, t) * (1 - smooth(.58, .72, t)); low = pulse(t, .18, .36, .38, .50); up = pulse(t, .40, THROWS, .62, .80); air = min(1, max(0, (t - .47) / .23)); z = 4 * air * (1 - air); land = pulse(t, .68, .73, .74, .84); glad = pulse(t, .82, .88, .89, 1)
    d = mix(rest(t, breaths=1, amp=0), z=-.070 * low - .046 * land - .012 * glad, y=.030 * low - .012 * up, pitch=.10 * low + .02 * up, chest=.15 * low - .10 * up + .06 * land, head=-.14 * low - .17 * up - .02 * land, hroll=.05 * glad, root=(0, 0, .120 * z), squash=.034 * low - .024 * up + .032 * land,
            L=(.10 + .9 * pulse(t, .55, .69, .80, .98), .10), R=(.10 + .9 * pulse(t, .55, .69, .80, .98), .10), footL=(-.012 * low - .012 * z, 0, 0, .55 * z), footR=(.012 * low + .012 * z, 0, 0, .55 * z), tail=(.18 * sin(TAU * 3 * t) * glad, -.16 * low + .16 * z), antL=(0, -.08 * up), antR=(0, -.08 * up), eyes=LASH * pulse(t, .82, .87, .92, .98))
    wide = flow(t, (0, .345), (.16, .335), (.40, .325), (THROWS, .275), (.62, .300), (.80, .36), (1, .36)); high = flow(t, (0, .34), (.18, .47), (.37, .385), (.44, .49), (THROWS, .705), (.62, .685), (.80, .51), (1, .40)); far = flow(t, (0, .25), (.18, .365), (.37, .385), (.44, .40), (THROWS, .385), (.62, .37), (.80, .28), (1, .2))
    d['paw_L'] = d['paw_R'] = dict(place=(wide, high + .120 * z, far), slide=(.02, .08, .05 * up), on=on, reach=.24); return d

RACKET = (.375, .50, .30)                              # out, up, front: the paw with the racket, between two strokes; the other one is near it
def tennis_ready(t):                                    # waits for the ball: soft knees, quick little steps from foot to foot, racket up, eyes on the ball
    p = TAU * 2 * t; s = sin(p); b = abs(cos(p)); step = lambda k: .030 * max(0, k * s) ** .8 if k * s > 0 else 0
    d = mix(rest(t, breaths=2, amp=0), z=-.040 + .020 * (1 - b), y=.012, x=.016 * s, pitch=.10, roll=.030 * s, chest=.02, croll=-.034 * s, head=-.10, hroll=.03 * sin(p - .6), squash=.012 * b, footL=(-.030, 0, step(-1), .3 * step(-1) / .03), footR=(.030, 0, step(1), .3 * step(1) / .03),
            tail=(.20 * sin(p - .8), .03), antL=(0, -.03 * s), antR=(0, -.03 * s), eyes=0)
    d['paw_L'] = dict(place=(RACKET[0], RACKET[1] + .012 * b, RACKET[2]), slide=(.02, .05, .02), on=1, reach=.205); d['paw_R'] = dict(place=(.300, .46 + .012 * b, .34), slide=(.02, .05, .02), on=1, reach=.20); return d
STROKES = 11 / 26                                       # STROKE.meets in components/snow360Tennis.js: then the racket meets the ball
def tennis_swing(t):                                    # turns aside with the racket low behind it, a step in, through the ball, and up across to the other shoulder
    e = pulse(t, 0, .10, .84, 1); back = pulse(t, .02, .22, .27, .40); hit = pulse(t, .30, STROKES, .46, .66); on = pulse(t, STROKES - .02, .60, .70, .94); hop = pulse(t, .36, .46, .50, .62); r = tennis_ready(0)
    d = mix(rest(0, breaths=2, amp=0), z=-.040 - .018 * back + .030 * hop + .020 * on, y=.012 + .012 * back - .016 * hit, x=.016 * back - .020 * hit, pitch=.10 - .02 * back - .02 * on, chest=.02 + .05 * back - .04 * on, yaw=.20 * back - .14 * hit - .16 * on, cyaw=.26 * back - .16 * hit - .20 * on,
            roll=.03 * back - .03 * on, head=-.10 + .02 * back - .05 * on, hyaw=-.30 * back + .16 * hit + .26 * on, squash=.012 + .016 * back - .012 * on, footL=(-.030, .030 * back - .012 * on, .030 * on, .55 * on), footR=(.030, -.045 * smooth(.20, .36, t) * (1 - smooth(.80, .98, t)), .030 * pulse(t, .20, .28, .30, .38), 0),
            tail=(-.18 * back + .20 * on, .03 + .06 * on), antL=(0, .06 * back - .08 * hit), antR=(0, .06 * back - .08 * hit), eyes=0)
    way = lambda *k: flow(t, *k); x0, y0, z0 = RACKET
    d['paw_L'] = dict(place=(way((0, x0), (.22, .400), (STROKES, .400), (.52, .250), (.64, .080), (.76, .080), (1, x0)), way((0, y0 + .012), (.22, .430), (STROKES, .530), (.52, .640), (.64, .720), (.76, .710), (1, y0 + .012)), way((0, z0), (.22, -.030), (.32, .110), (STROKES, .340), (.52, .430), (.64, .390), (.76, .380), (1, z0))), slide=(.03, .08, .05), on=1, reach=.205)
    d['paw_R'] = dict(place=(way((0, .300), (.22, .330), (STROKES, .420), (.64, .430), (1, .300)), way((0, .472), (.22, .520), (STROKES, .480), (.64, .440), (1, .472)), way((0, .34), (.22, .380), (STROKES, .220), (.64, .080), (1, .34))), slide=(.02, .05, .02), on=1, reach=.20); return d

def step_of(n): return {'step': n}
# name: (frames, loops, pose function or keyed poses, key every n frames, antenna gain, tail gain, description)
MOVES = {
    'SnowboardIdle': (96, True, board_idle, 3, 2.2, 1.4, 'Waiting on the board, soft knees, looking down the slope'),
    'SnowboardCruise': (48, True, cruise, 3, 2.2, 1.1, 'Relaxed riding with a soft knee bounce'),
    'SnowboardTuck': (48, True, tuck, 2, 2.4, 1.2, 'Low and fast, arms swept back'),
    'SnowboardCarveLeft': (48, True, carve_left, 3, 2.2, 1.1, 'Heel-side carve, sitting back'),
    'SnowboardCarveRight': (48, True, carve_right, 3, 2.2, 1.1, 'Toe-side carve, pressing forward'),
    'SnowboardOllie': (18, False, OLLIE, 0, .17, .12, 'Pop, then tuck'),
    'SnowboardLanding': (12, False, LANDING, 0, .20, .14, 'Soft squash, rebound, settle'),
    'SnowboardIndy': (18, False, INDY, 0, .16, .11, 'Rear paw to the toe edge'),
    'SnowboardMethod': (23, False, METHOD, 0, .16, .11, 'Front paw to the heel edge, back arched'),
    'SnowboardTailgrab': (19, False, TAILGRAB, 0, .16, .11, 'Rear paw to the tail'),
    'SnowboardNosegrab': (19, False, NOSEGRAB, 0, .16, .11, 'Front paw to the nose'),
    'SnowboardFrontflip': (22, False, FRONTFLIP, 0, .16, .11, 'Tucks into a ball, opens to land'),
    'SnowboardWipeout': (28, False, WIPEOUT, 0, .11, .09, 'Floppy tumble'),
    'SnowboardRemount': (19, False, REMOUNT, 0, .18, .12, 'Crouch, spring up, settle on the board'),
    'Run': (16, True, run, 1, .6, .4, 'Quick waddle'),
    'Idle_Breathe': (120, True, idle, 3, 2.4, 1.4, 'Breathing, shifting weight, looking about'),
    'Wave_Hello': (96, True, wave, 2, .9, .5, 'Leans in for a big soft wave'),
    'Blink_Natural': (120, True, blink, 3, 2.4, 1.4, 'Calm breathing and blinks'),
    'HeadTilt_Curious': (96, True, head_tilt, 2, .42, .6, 'Curious tilt to each side'),
    'Antenna_Wiggle': (96, True, antenna_wiggle, 1, .8, 1.0, 'Antennae wiggle'),
    'Tail_Swish': (96, True, tail_swish, 2, .7, .35, 'Happy hip wiggle, tail swishing'),
    'Hop_Soft': (72, True, hop, 1, .28, .20, 'A big hop and a little one'),
    'Dance_Happy': (120, True, dance, 1, .45, .30, 'Side steps, arms up, hip twist'),
    'Happy_Jump': (48, True, happy_jump, 1, .22, .16, 'NEW: star jump'),
    'Shy_Wiggle': (96, True, shy_wiggle, 2, .8, .4, 'NEW: paws together, twisting shyly'),
    'Sleepy_Yawn': (120, True, sleepy_yawn, 1, .20, .20, 'NEW: nods off, stretches, shakes awake'),
    'Happy_Twirl': (72, True, twirl, 1, .30, .20, 'NEW: spins once, ta-da'),
    'Victory_Cheer': (72, True, cheer, 1, .22, .20, 'NEW: arm pumps and a hop'),
    'Look_Around': (108, True, look_around, 2, .9, .6, 'NEW: peeks both ways'),
    'Giggle': (72, True, giggle, 1, .30, .30, 'NEW: paws on tummy, laughing'),
    'Big_Hug': (84, True, big_hug, 2, .26, .30, 'NEW: opens arms, hugs, sways'),
    'Clap_Hands': (96, True, clap, 1, .3, .3, 'NEW: claps, the arms bend softly'),
    'Headstand': (120, True, headstand, 1, .08, .12, 'NEW: on its soft head, wiggles its feet'),
    'Roll_Over': (120, True, roll_over, 1, .06, .06, 'NEW: rolls forward, ta-da, rolls back'),
    'Roll_Forward': (30, False, roll_forward, 1, .06, .06, 'NEW: a roll on the way, out of a walk or a run and on again'),
    'Roll_Backward': (32, False, roll_backward, 1, .06, .06, 'NEW: the same backwards, out of steps backwards'),
    'Walk': (20, True, walk, 1, .7, .5, 'NEW: a soft waddle'),
    'Walk_Back': (128, True, back_walk, 1, .7, .5, 'NEW: steps backwards, looking over its shoulders'),
    'Trot': (14, True, trot, 1, .5, .4, 'NEW: a brisk, bouncy walk'),
    'Scamper': (12, True, scamper, 1, .40, .35, 'NEW: runs in long leaps, both feet off the snow between the steps'),
    'Jump_Start': (9, False, JUMP_START, 0, .16, .12, 'NEW: down, and off the snow'),
    'Jump_Air': (24, True, jump_air, 1, .8, .5, 'NEW: arms out, feet paddling'),
    'Flip_Forward': (24, False, flip_forward, 1, .06, .06, 'NEW: head over heels in the air'),
    'Flip_Backward': (24, False, flip_backward, 1, .06, .06, 'NEW: the same backwards'),
    'Headstand_Air': (36, False, headstand_air, 1, .06, .06, 'NEW: hangs upside down in the air for a moment'),
    'Jump_Land': (14, False, JUMP_LAND, 0, .18, .14, 'NEW: a soft landing'),
    'Crouch_Idle': (96, True, crouch, 2, 1.2, .8, 'NEW: hides and peeks both ways'),
    'Crouch_Walk': (28, True, sneak, 1, .7, .5, 'NEW: tiptoes, deep in the knees'),
    'Crawl': (24, True, crawl, 1, .7, .4, 'NEW: on all fours'),
    'Climb_Wall': (30, True, climb, 1, .7, .4, 'NEW: up a wall, tummy first'),
    'Climb_Fast': (18, True, climb_fast, 1, .8, .25, 'NEW: up a wall at a run, in long leaps'),
    'Ledge_Hold': (96, True, ledge_hold, 2, 1.0, .6, 'NEW: hangs on to an edge and looks about'),
    'Ledge_Up': (54, False, ledge_up, 1, .20, .16, 'NEW: pulls itself up and wriggles over'),
    'Sit_Down': (20, False, SIT_DOWN, 0, .18, .14, 'NEW: plop, on its bottom'),
    'Sit_Idle': (120, True, sit, 2, 1.4, .8, 'NEW: sits on the snow and wiggles its feet'),
    'Stand_Up': (21, False, STAND_UP, 0, .18, .14, 'NEW: up again'),
    'Pick_Up': (32, False, pick_up, 1, .20, .16, 'NEW: takes something from the snow'),
    'Carry_Idle': (96, True, carry, 2, 1.4, .8, 'NEW: holds it in its arms'),
    'Carry_Walk': (18, True, carry_walk, 1, .7, .5, 'NEW: walks with it'),
    'Carry_Run': (12, True, carry_run, 1, .40, .35, 'NEW: runs with it'),
    'Carry_Jump_Start': (9, False, carry_jump_start, 1, .16, .12, 'NEW: jumps with it'),
    'Carry_Jump_Air': (24, True, carry_jump_air, 1, .8, .5, 'NEW: in the air with it'),
    'Carry_Jump_Land': (14, False, carry_jump_land, 1, .18, .14, 'NEW: lands with it'),
    'Carry_Low': (22, True, carry_low, 1, .7, .5, 'NEW: walks with it under something low'),
    'Put_Down': (32, False, put_down, 1, .20, .16, 'NEW: puts it back on the snow'),
    'Push': (28, True, push, 1, .7, .4, 'NEW: pushes something big'),
    'Push_Low': (28, True, push_low, 1, .7, .4, 'NEW: pushes something big under something low'),
    'Push_Trot': (15, True, push_trot, 1, .7, .4, 'NEW: pushes something light, jogging'),
    'Push_Run': (12, True, push_run, 1, .45, .35, 'NEW: pushes something light, running'),
    'Push_Heavy': (32, True, push_heavy, 1, .7, .4, 'NEW: pushes something big and heavy'),
    'Swim': (28, True, swim, 1, .8, .5, 'NEW: doggy paddle'),
    'Float_Idle': (96, True, float_idle, 2, 1.2, .7, 'NEW: treads water'),
    'Carry_Swim': (28, True, carry_swim, 1, .8, .5, 'NEW: swims with a floating thing between its paws'),
    'Carry_Float': (96, True, carry_float, 2, 1.2, .7, 'NEW: treads water with it'),
    'Ring_Climb': (60, False, ring_climb, 1, .22, .2, 'NEW: grabs a floating ring, climbs over its edge and sits down in it'),
    'Ring_Sit': (120, True, ring_sit, 2, 1.4, .8, 'NEW: sits in a floating ring'),
    'Ring_Paddle': (40, True, ring_paddle, 1, .9, .6, 'NEW: rows the ring along'),
    'Ring_Carry': (120, True, ring_carry, 2, 1.4, .8, 'NEW: in the ring with a thing on its lap'),
    'Give_Gift': (40, False, give_gift, 1, .20, .16, 'NEW: holds out what it carries and lets go'),
    'Get_Gift': (40, False, get_gift, 1, .20, .16, 'NEW: opens its arms and takes it'),
    'Hug_Gift': (64, True, hug_gift, 1, .4, .3, 'NEW: hugs it and sways'),
    'Hug_Friend': (96, False, hug_friend, 1, .4, .3, 'NEW: two hug each other, cheek to cheek'),
    'High_Five': (44, False, high_five, 1, .4, .3, 'NEW: two leap up, paw against paw'),
    'Drink_Tea': (72, True, drink_tea, 1, .8, .5, 'NEW: drinks from a big cup in its paws'),
    'Sit_Drink': (72, True, sit_drink, 1, .8, .5, 'NEW: the same, sitting'),
    'Sit_Eat': (84, True, sit_eat, 1, .8, .5, 'NEW: sits and eats a little cake'),
    'Sit_Wave': (96, True, sit_wave, 2, .9, .5, 'NEW: the soft wave, sitting'),
    'Sit_Clap': (96, True, sit_clap, 1, .3, .3, 'NEW: claps, sitting'),
    'Sit_Dance': (120, True, sit_dance, 1, .45, .30, 'NEW: dances sitting, one arm up after the other'),
    'Ring_Whee': (48, True, ring_whee, 1, .8, .5, 'NEW: down the water slide in its ring, both arms up'),
    'Swim_Fast': (20, True, swim_fast, 1, .7, .4, 'NEW: front crawl, for swimming with the run button'),
    'Dive_Down': (20, False, dive_down, 1, .5, .3, 'NEW: head under and down it goes'),
    'Dive_Swim': (40, True, dive_swim, 1, .8, .5, 'NEW: swims under water like a frog'),
    'Dive_Dash': (22, True, dive_dash, 1, .6, .4, 'NEW: swims fast under water like a mermaid; also a leap out of the water, head first'),
    'Dive_Idle': (96, True, dive_idle, 2, 1.2, .7, 'NEW: hovers under water and looks about'),
    'Water_Pop': (36, False, water_pop, 1, .5, .3, 'NEW: up out of the water, and shakes itself'),
    'Skate': (30, True, skate, 1, .7, .4, 'NEW: skates on the ice, pushing with one foot and then the other'),
    'Skate_Glide': (96, True, skate_glide, 2, .9, .5, 'NEW: glides over the ice with its arms out, one foot behind it'),
    'Skate_Spin': (58, False, skate_spin, 1, .5, .3, 'NEW: whirls round three times on the ice'),
    'Slide_Down': (48, True, slide_down, 1, .8, .5, 'NEW: down a slide, paws in the air'),
    'Sledge_Sit': (120, True, sledge_sit, 2, 1.2, .7, 'NEW: sits on a sledge'),
    'Swing': (48, True, swing, 1, .9, .5, 'NEW: swings there and back'),
    'Bounce_Air': (24, True, bounce_air, 1, .6, .4, 'NEW: a star high in the air'),
    'Pull_Idle': (96, True, pull_idle, 2, 1.4, .8, 'NEW: a rope in its paws, looks back'),
    'Pull_Walk': (14, True, pull_walk, 1, .5, .4, 'NEW: pulls a sledge'),
    'Pull_Run': (12, True, pull_run, 1, .40, .35, 'NEW: pulls it at a run'),
    'Pull_Low': (22, True, pull_low, 1, .7, .5, 'NEW: pulls it under something low'),
    'Kick_Ball': (34, False, kick_ball, 1, .5, .3, 'NEW: kicks a ball: far back with its foot, through, and a glad hop'),
    'Throw_Ball': (40, False, throw_ball, 1, .5, .3, 'NEW: throws a ball with both paws, up into a hoop'),
    'Tennis_Ready': (40, True, tennis_ready, 1, .6, .4, 'NEW: waits for a tennis ball on quick little steps, racket up'),
    'Tennis_Swing': (26, False, tennis_swing, 1, .45, .3, 'NEW: hits a tennis ball, and through up to the other shoulder'),
    'Glide': (60, True, glide, 2, .9, .5, 'NEW: sails through the air, arms wide'),
    'Carry_Glide': (60, True, carry_glide, 2, .9, .5, 'NEW: sails with a thing in its arms'),
}
ON_SNOW = {'Headstand', 'Roll_Over', 'Roll_Forward', 'Roll_Backward'}                    # not only the feet touch the ground: the builder sets every frame on the snow. The same list is in components/snow360SnowFold.js
