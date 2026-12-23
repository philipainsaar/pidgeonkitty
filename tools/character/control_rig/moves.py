"""Every move of the Alien friends, as poses on the control rig. Edit numbers here, then run build_control_rig.py.

All six characters share one skeleton, so each move is written once. Angles are radians, distances metres.
Body axes: x = the rider's travel direction, -y = the character's front, z = up.
  pitch + leans forward, roll + leans toward +x, yaw + turns toward +x
  arms: up 0 = hanging, 1.1 = straight out, 2 = raised high; fwd + swings toward the front (1.5 = paws on the tummy)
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
def pulse(t, a, b, c, d): return smooth(a, b, t) * (1 - smooth(c, d, t))      # rise a-b, hold, fall c-d

def pose(z=0, y=0, x=0, pitch=0, roll=0, yaw=0, chest=0, croll=0, cyaw=0, head=0, hroll=0, hyaw=0,
         L=(0, 0), R=(0, 0), squash=0, breath=0, root=(0, 0, 0), spin=0, footL=(0, 0, 0, 0), footR=(0, 0, 0, 0), tail=(0, 0), antL=(0, 0), antR=(0, 0), eyes=None):
    """L / R = (up, fwd, bend, twist, hand); foot = (x, y, z, toe pitch); tail and antennae = (sideways, up / forward) on top of the springs."""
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
}
