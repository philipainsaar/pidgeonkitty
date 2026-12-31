/**
 * The football goal and the basketball hoop in the snow meadow, and their balls. The balls are things of the meadow (`play` in snow360Meadow.js): they roll
 * along before the feet of whoever runs into them, are picked up, carried in both arms and put down. Whoever stands before the goal kicks the football
 * into it, whoever stands before the hoop throws the basketball through it: out of the arms, or the ball comes along by itself from where it lies. It
 * always goes in, but from farther away it first takes its time: off the post, off the heart, round and round on the ring. A football that is only rolled
 * into the goal counts too. Only numbers, a part of snow360Explorer.js; Snow360MeadowGoals.jsx draws it.
 *
 *   world.sports    { goal: { x, z, turn }, hoop: { x, z, turn } }: the middle of the line between the posts, the middle of the ring; `turn` = where they look
 *   friend.sports   { balls, nets, busy, calls }
 *     balls         foot, basket: { kind, thing, x, y, z, r, out, grip, hop, shown }, its middle; `out` = it is played with, `grip` = how much of it is still between both
 *                   arms (1: the drawing has it where they hold it), `hop` = how high it hops while it rolls, `shown` = 0..1
 *     nets          goal { side, up, push }: how deep the ball presses the net, and where; hoop { push, swing }: how wide it is just now, and how it flies up
 *     calls         what is heard and seen of the ball: { kind, x, y, z, strong }; whoever draws it takes them out
 */
const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt, exp, ceil } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));

/** The goal inside its posts, and how deep it is on the snow and at the top; the ring, how far behind its middle the heart begins, and its net. */
export const GOAL = { wide: 3.3, high: 1.85, deep: 1.25, top: 0.5, post: 0.085 };
export const HOOP = { high: 2.2, r: 0.52, ring: 0.045, board: 0.84, pole: 1.12, net: 0.62, low: 0.34 };
export const BALL = { foot: 0.34, basket: 0.37 };
/** A ball rolls off as soon as somebody's feet are so near its side; farther away from its goal than FAR it does not come hopping, but is there again. */
const FEET = 0.3, FAR = 15, ROLLING = new Set(["ground", "land", "spring", "skate", "tumble"]);
/** Kick_Ball: when the foot meets the ball, and where that lies then. Throw_Ball: from when to when both paws have it. */
export const KICK = { meets: 12 / 34, ahead: 0.88, right: 0.21, slides: 0.16 }, THROW = { takes: 0.16, leaves: 21 / 40 };
const SLID = KICK.slides * (1 - smooth(-0.1, KICK.meets * 0.9, 0));
/** How high and how far ahead both paws have the ball: [part of the move, up, ahead]. */
const HANDS = [[0.16, 0.57, 0.75], [0.26, 0.54, 0.74], [0.36, 0.47, 0.74], [0.42, 0.56, 0.76], [0.46, 0.69, 0.76], [0.5, 0.92, 0.78], [21 / 40, 1.07, 0.8]];
export function hands(share) {
  let i = 1; while (i < HANDS.length - 1 && share > HANDS[i][0]) i++;
  const [a, b] = [HANDS[i - 1], HANDS[i]], u = clamp((share - a[0]) / (b[0] - a[0]), 0, 1); return { up: mix(a[1], b[1], u), ahead: mix(a[2], b[2], u) };
}
/** From how far it is played, and from where a shot is a far one and a very far one: one and two trick stars more. */
export const REACH = { goal: 9, hoop: 8, beside: (ahead) => 1.5 + 0.5 * ahead }, WORTH = { goal: [4, 6.5], hoop: [3, 5] };
/** Where they lie at first, and where they hop back to after a shot. */
export const HOMES = { foot: (goal) => goal.at(0.35, GOAL.wide / 2 + 0.62), basket: (hoop) => hoop.at(0.35, 1.75) };
const PULL = 11, netDepth = (up) => mix(GOAL.deep, GOAL.top, clamp(up / GOAL.high, 0, 1));

/** A place that looks to one side, and what lies before it: at(ahead, side) in the world, of(place) = { ahead, side }. */
export const spotIn = (ground) => (spot) => { const f = { x: sin(spot.turn), z: cos(spot.turn) }, y = ground(spot.x, spot.z); return { ...spot, y, f, at: (ahead, side = 0) => ({ x: spot.x + f.x * ahead + f.z * side, z: spot.z + f.z * ahead - f.x * side }), of: (p) => { const dx = p.x - spot.x, dz = p.z - spot.z; return { ahead: dx * f.x + dz * f.z, side: dx * f.z - dz * f.x }; } }; };

/**
 * A ball that lies about: it rolls off before the feet of whoever runs into it, hops a little with it, and makes room for whoever stands there. `ball.thing` is where it
 * lies on the snow; as long as `ball.out`, a game moves it, and nobody else can take it.
 */
export function rollsAbout(x, ball, call) {
  const { s } = x, { thing } = ball; ball.shown = min(1, ball.shown + x.dt * 4);
  if (ball.out) { Object.assign(thing, { x: ball.x, z: ball.z, y: ball.y - ball.r, by: "game", roll: null, drift: null, tilt: null, hold: 0 }); ball.hop = ball.rises = 0; return; }
  if (thing.by === "game") Object.assign(thing, { x: ball.x, z: ball.z, y: ball.y - ball.r, by: null });
  const mine = s.carries === thing || s.thing === thing;
  if (!mine && !thing.by && !thing.drift && !x.errands() && ROLLING.has(s.mode) && abs(thing.y - s.place.y) < 0.45) {
    const dx = thing.x - s.place.x, dz = thing.z - s.place.z, far = hypot(dx, dz) || 1e-6, reach = ball.r + FEET;
    if (far < reach) {
      const [hx, hz] = [sin(s.heading), cos(s.heading)], fast = max(0, (s.speed * (hx * dx + hz * dz)) / far), old = thing.roll ? hypot(thing.roll.x, thing.roll.z) : 0;
      if (fast > 0.25) { // most of all where the friend goes, a little to the side it was met at
        const wx = 0.62 * hx + 0.38 * (dx / far), wz = 0.62 * hz + 0.38 * (dz / far), n = hypot(wx, wz) || 1, v = 1.32 * fast + 0.75; thing.roll = { x: (wx / n) * v, z: (wz / n) * v };
        if (v > old + 0.4) { call("dribble", ball, min(1, 0.25 + 0.2 * fast)); ball.rises = 0.35 + 0.34 * fast; }
      } else if (old < 0.5) { const v = 0.35 + 5 * (reach - far); thing.roll = { x: (dx / far) * v, z: (dz / far) * v }; }
    }
  }
  if (ball.hop > 0 || ball.rises > 0) { ball.rises -= 9 * x.dt; ball.hop += ball.rises * x.dt; if (ball.hop <= 0) { ball.hop = 0; if (ball.rises < -0.7) { call("bounce", ball, min(0.6, -0.16 * ball.rises)); ball.rises *= -0.5; } else ball.rises = 0; } }
  Object.assign(ball, { x: thing.x, y: thing.y + ball.r + (mine ? 0 : ball.hop), z: thing.z });
}

export function createBallGames(world, x) {
  const { s, ground } = x, none = { modes: {}, offers: () => [], act() {}, step() {}, posts: [], busy: false, calls: [], balls: {} };
  if (!world.sports) return none;
  const spotOf = spotIn(ground);
  const goal = spotOf(world.sports.goal), hoop = spotOf(world.sports.hoop), low = (p, r) => ground(p.x, p.z) + r;
  const lies = (kind, p) => { const r = BALL[kind], home = { ...p, y: low(p, r) }, thing = x.things.find(({ play }) => play === kind) ?? { ...home, y: home.y - r, r, hold: 0 }; if (thing.by) Object.assign(thing, home, { y: home.y - r, by: null }); return { kind, thing, r, ...home, home, out: false, grip: 0, hop: 0, rises: 0, shown: 1, legs: [], t: 0 }; };
  const balls = { foot: lies("foot", HOMES.foot(goal)), basket: lies("basket", HOMES.basket(hoop)) };
  const nets = { goal: { side: 0, up: 0.6, push: 0, v: 0, pressed: 0 }, hoop: { push: 0, swing: 0, v: 0 } };
  const me = { ...none, goal, hoop, balls, nets, calls: [], game: null, rolled: 0, count: { kick: 0, throw: 0 } };
  const call = (kind, p, strong = 1) => { me.calls.push({ kind, x: p.x, y: p.y, z: p.z, strong }); if (me.calls.length > 24) me.calls.shift(); };

  const ahead = (d, right = 0, from = s.place, h = s.heading) => ({ x: from.x + sin(h) * d - cos(h) * right, z: from.z + cos(h) * d + sin(h) * right });
  const inHands = (share) => { const { up, ahead: d } = hands(share); return { ...ahead(d), y: s.place.y + up }; };

  // ---------------------------------------------------------------- the ways a ball goes, one after the other
  /** From where it is to a place (or one that moves), so high in between. `soft` = [how it begins, how it ends]: 1 is even, less brakes. */
  const arc = (ball, to, time, high, more = {}) => { let from = null; return { time, at(u) { from ??= { x: ball.x, y: ball.y, z: ball.z }; const p = typeof to === "function" ? to() : to, k = more.brakes ? 1 - (1 - u) ** more.brakes : more.falls ? u : more.soft ? smooth(0, 1, u) : u; ball.x = mix(from.x, p.x, k); ball.z = mix(from.z, p.z, k); ball.y = mix(from.y, p.y, more.falls ? u * u : k) + 4 * high * u * (1 - u); more.also?.(u); }, then: more.then }; };
  const waits = (time, then) => ({ time, at() {}, then });
  /** Hops over the snow to a place, by itself. */
  function hops(ball, to, quick = 1) {
    const from = { x: ball.x, z: ball.z }, far = hypot(to.x - from.x, to.z - from.z), n = max(1, ceil(far / 1.7)), time = 0.32 / quick;
    return Array.from({ length: n }, (_, i) => { const p = { x: mix(from.x, to.x, (i + 1) / n), z: mix(from.z, to.z, (i + 1) / n) }; p.y = low(p, ball.r); return arc(ball, p, time, 0.24 + 0.06 * min(3, far / n), { then: () => call("bounce", ball, i === n - 1 ? 0.5 : 0.7) }); });
  }
  const sets = (ball, legs) => { ball.legs = legs; ball.t = 0; ball.out = true; me.busy = true; };
  /** Out of the arms of the friend: from here on the game moves it. */
  const freed = (ball) => { if (s.carries !== ball.thing) return false; s.carries = null; ball.thing.hold = 0; ball.grip = 1; Object.assign(ball, inHands(THROW.takes)); return true; };
  /** Back to its place in the snow. */
  function home(ball) { const legs = hops(ball, ball.home, 1.1), last = legs.at(-1), { then } = last; last.then = () => { then(); ball.out = false; me.busy = false; Object.assign(ball, ball.home); }; return legs; }
  /** A ball that comes down on the snow: bounces lower and lower, and rolls a little. `on` = metres it goes with every bounce. */
  function settles(ball, on) {
    const legs = [], one = (time, high, k, strong) => { let to = null; legs.push({ time, at(u) { to ??= { from: { x: ball.x, z: ball.z }, x: ball.x + on.x * k, z: ball.z + on.z * k }; ball.x = mix(to.from.x, to.x, u); ball.z = mix(to.from.z, to.z, u); ball.y = low(ball, ball.r) + 4 * high * u * (1 - u); }, then: () => call("bounce", ball, strong) }); };
    one(0.42, 0.34, 1, 0.6); one(0.26, 0.12, 0.7, 0.35); one(0.15, 0.035, 0.4, 0.15); return legs;
  }

  // ---------------------------------------------------------------- the shots
  const scored = (kind, far) => { const { game } = me; if (game) game.scored = true; me.more = far; x.tell(kind); s.others?.cheers(kind === "goal" ? goal : hoop, 30); };
  /** Into the goal: low or high into a corner; from farther away off the post or from under the bar. */
  function shoots(ball) {
    const n = me.count.kick++, far = me.game.more, half = GOAL.wide / 2 - GOAL.post - ball.r, from = goal.of(ball), dir = n % 2 ? 1 : -1, way = max(0.5, from.ahead);
    const style = far > 0 && n % 3 === 1 ? "post" : far > 0 && n % 3 === 2 ? "bar" : "clean", up = style === "bar" ? GOAL.high - GOAL.post - ball.r : style === "post" ? 0.75 : [0.95, ball.r + 0.04, 1.15][n % 3], side = style === "post" ? dir * half : style === "bar" ? 0.35 * dir : dir * 0.68 * half;
    const line = { ...goal.at(0, side), y: goal.y + up }, long = hypot(from.ahead, from.side - side), fast = 8.2 + 0.25 * long, slope = (side - from.side) / way, flies = arc(ball, line, long / fast, up < 0.5 ? 0.06 : 0.14 + 0.045 * long);
    const inner = style === "post" ? 0.25 * dir : clamp(side + 0.5 * slope, -half, half), high = style === "bar" ? 0.7 : max(ball.r, up - 0.06), deep = netDepth(high) - ball.r, reach = deep + 0.3, net = nets.goal, time = reach / (fast * (style === "clean" ? 0.62 : 0.5));
    const pressed = { ...goal.at(-reach, inner), y: goal.y + high }, back = { ...goal.at(-deep + 0.25, inner * 0.94) }; back.y = low(back, ball.r);
    if (style !== "clean") flies.then = () => call("ping", ball);
    const into = arc(ball, pressed, time, 0, { brakes: 1.5, also: () => { const { ahead: a, side: w } = goal.of(ball); net.side = w; net.up = ball.y - goal.y; net.pressed = max(0, -a - deep); }, then: () => { net.pressed = 0; } }), starts = into.at; let told = false;
    into.at = (u) => { if (!told && u > 0.3) { told = true; call("net", ball); scored("goal", far); } starts(u); };
    const f = goal.f; return [flies, into, arc(ball, back, 0.2 + 0.24 * high, 0, { falls: true, then: () => call("bounce", ball, 0.6) }), ...settles(ball, { x: f.x * 0.16, z: f.z * 0.16 }), waits(0.3, () => sets(ball, home(ball)))];
  }
  /** Through the ring: clean, off the heart, or round and round on the ring before it drops. */
  function flies(ball) {
    const n = me.count.throw++, far = me.game.more, from = hoop.of(ball), style = far === 0 ? "clean" : n % 3 === 0 ? "rim" : n % 3 === 1 ? "board" : far > 1 ? "rim" : "clean", ring = hoop.y + HOOP.high, reach = ball.r + HOOP.ring, dir = n % 2 ? 1 : -1, net = nets.hoop;
    const sits = (e) => ring + sqrt(max(0, reach ** 2 - (HOOP.r - e) ** 2)), wide = 0.36, begins = PI + 0.5 * dir; // on the ring: `e` from its middle, seen from above at an angle, 0 = to the front
    const first = style === "clean" ? { ...hoop.at(0), y: ring } : style === "board" ? { ...hoop.at(-(HOOP.board - ball.r), 0.12 * dir), y: ring + 0.62 } : { ...hoop.at(wide * cos(begins), wide * sin(begins)), y: sits(wide) };
    const long = hypot(first.x - ball.x, first.z - ball.z), time = 0.86 + 0.055 * long, legs = [arc(ball, first, time, (PULL * time * time) / 8, { then: style === "clean" ? undefined : () => call(style === "board" ? "bonk" : "ping", ball) })];
    if (style === "board") legs.push(arc(ball, { ...hoop.at(0), y: ring }, 0.34, 0.12));
    if (style === "rim") legs.push({ time: 1.15, at(u) { const k = 1 - (1 - u) ** 1.35, e = mix(wide, HOOP.r - reach, u ** 2.2), a = begins + dir * k * 2 * PI * 1.35, p = hoop.at(e * cos(a), e * sin(a)), q = Math.floor(k * 5.4); ball.x = p.x; ball.z = p.z; ball.y = sits(e); if (q !== this.told) { if (this.told !== undefined) call("rim", ball, 0.7); this.told = q; } } });
    const under = { ...hoop.at(0.05), y: ring - HOOP.net - 0.3 }; let told = false;
    legs.push(arc(ball, under, 0.3, 0, { soft: false, also: (u) => { const h = (ball.y - ring) / HOOP.net; net.push = smooth(0.15, -0.25, h) * (1 - smooth(-1.05, -1.45, h)); if (!told && u > 0.12) { told = true; call("swish", ball); scored("hoop", far); } }, then: () => { net.push = 0; net.v = 7; } }));
    const down = { ...hoop.at(0.28) }; down.y = low(down, ball.r);
    legs.push(arc(ball, down, 0.24, 0, { falls: true, then: () => call("bounce", ball, 0.9) }), ...settles(ball, { x: hoop.f.x * 0.34, z: hoop.f.z * 0.34 }), waits(0.25, () => sets(ball, home(ball)))); return legs;
  }

  // ---------------------------------------------------------------- what the friend does
  /** The ball for it: in the arms, or lying somewhere. One that is far away, in the water or high up is at its own place again. */
  function takes(kind, spot) {
    const ball = balls[kind], { thing } = ball; if (s.carries === thing) return ball; thing.roll = null;
    if (thing.drift || hypot(thing.x - spot.x, thing.z - spot.z) > FAR || abs(thing.y - ground(thing.x, thing.z)) > 0.3) { Object.assign(thing, { x: ball.home.x, z: ball.home.z, y: ball.home.y - ball.r, drift: null, tilt: null }); ball.shown = 0; }
    Object.assign(ball, { x: thing.x, y: thing.y + ball.r, z: thing.z, grip: 0 }); return ball;
  }
  /** Walks to a place first, when it stands too near. */
  const walks = (to) => { let time = 0; return (dt) => { const dx = to.x - s.place.x, dz = to.z - s.place.z, far = hypot(dx, dz); if (far < 0.08 || (time += dt) > 3) return true; const off = x.face(atan2(dx, dz), dt * 9), by = off > 0.9 ? 0 : min(far, dt * 1.9); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, ...(s.carries ? ["Carry_Walk", "Carry_Idle"] : ["Trot"])); return false; }; };
  const moreFrom = (from, far) => (far > from[1] ? 2 : far > from[0] ? 1 : 0);
  function kicks() {
    const here = goal.of(s.place), ball = takes("foot", goal), list = [], near = here.ahead < 3.2; let run = 0, runs = 0, start = null, time = 0;
    if (near) list.push(walks(goal.at(3.4, clamp(here.side, -1.2, 1.2))));
    list.push(() => {
      const { ahead: a, side } = goal.of(s.place), aims = goal.at(0, side * 0.35); start = { ...s.place, heading: atan2(aims.x - s.place.x, aims.z - s.place.z) }; runs = clamp(a - 2.2, 0.35, 0.95);
      const spot = ahead(runs + SLID + KICK.ahead, KICK.right, start, start.heading); spot.y = low(spot, ball.r); me.game = { kind: "kick", ball, more: moreFrom(WORTH.goal, a), gone: false, scored: false, slid: 0 };
      sets(ball, freed(ball) ? [arc(ball, spot, 0.42, 0.3, { also: (u) => { ball.grip = 1 - smooth(0, 0.35, u); }, then: () => call("bounce", ball, 0.7) }), waits(1e9)] : [...hops(ball, spot, 1.25), waits(1e9)]); return true;
    }, (dt) => { x.feet(0, "Trot"); time += dt; const left = x.face(start.heading, dt * 7); return left < 0.02 && (ball.legs[0]?.time > 1e8 || time > 3); }, (dt) => {
      const by = min(runs - run, dt * min(2.3, 0.9 + 4 * run)); run += by; x.face(start.heading, 1); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, "Trot"); if (run < runs - 1e-4) return false;
      const to = ahead(runs, 0, start, start.heading); if (hypot(to.x - s.place.x, to.z - s.place.z) > 0.25) { x.errand([]); me.game = null; sets(ball, home(ball)); return false; } // something was in the way
      return true;
    }, () => { x.errand([]); x.enter("plays"); x.play("Kick_Ball", { fade: 0.12, again: true, once: true }); return false; });
    x.errand(list);
  }
  function throws() {
    const here = hoop.of(s.place), ball = takes("basket", hoop), list = [], d = hypot(here.ahead, here.side); let time = 0;
    if (d < 1.9 || here.ahead < 0.6) list.push(walks(hoop.at(2.3, clamp(here.side, -1, 1))));
    list.push(() => {
      const far = hypot(hoop.x - s.place.x, hoop.z - s.place.z), h = atan2(hoop.x - s.place.x, hoop.z - s.place.z), spot = ahead(1.02, 0, s.place, h); spot.y = low(spot, ball.r); me.game = { kind: "throw", ball, more: moreFrom(WORTH.hoop, far), gone: false, scored: false, heading: h };
      if (s.carries !== ball.thing) sets(ball, [...hops(ball, spot, 1.25), waits(1e9)]); return true;
    }, (dt) => { x.feet(0, ...(s.carries ? ["Carry_Walk", "Carry_Idle"] : ["Trot"])); time += dt; return x.face(me.game.heading, dt * 7) < 0.02 && (s.carries === ball.thing || ball.legs[0]?.time > 1e8 || time > 3); },
    () => {
      const has = s.carries === ball.thing, from = has ? THROW.takes : 0; x.errand([]); x.enter("plays"); x.play("Throw_Ball", { fade: has ? 0.2 : 0.12, again: true, once: true, startAt: from }); s.since = from * x.long("Throw_Ball"); // both arms are round it already
      if (freed(ball)) { me.game.held = true; me.game.eases = 1; sets(ball, [waits(1e9)]); } return false;
    });
    x.errand(list);
  }

  return Object.assign(me, {
    modes: {
      /** Kicks or throws, looks after the ball, and is glad. Whoever wants to go on walks away as soon as the ball is on its way. */
      plays(dt, want) {
        const { game } = me, { ball, kind } = game, share = x.played(); s.speed = s.going = 0; s.place.y += (ground(s.place.x, s.place.z) - s.place.y) * min(1, dt * 26);
        const leaves = () => { me.game = null; x.enter("ground"); x.play("Idle_Breathe", { fade: 0.25 }); };
        if (!game.gone) {
          if (kind === "kick") {
            const by = KICK.slides * smooth(-0.1, KICK.meets * 0.9, share) - game.slid - KICK.slides * smooth(-0.1, KICK.meets * 0.9, 0); if (by > 0) { game.slid += by; x.go(sin(s.heading) * by, cos(s.heading) * by); } // still a little with the swing
            if (share < KICK.meets) return; game.gone = true; x.tell("kick"); call("kick", ball); sets(ball, shoots(ball)); return;
          }
          if (share < THROW.takes) { // from the paw, or from the snow, between both paws
            if (!game.from) { game.from = { x: ball.x, y: ball.y, z: ball.z }; ball.legs = [waits(1e9)]; ball.t = 0; ball.out = me.busy = true; }
            const u = share / THROW.takes, k = smooth(0, 1, u), to = inHands(THROW.takes), { from } = game; ball.x = mix(from.x, to.x, k); ball.z = mix(from.z, to.z, k); ball.y = mix(from.y, to.y, k) + 0.12 * sin(PI * u); return;
          }
          if (!game.held) { game.held = true; call("caught", ball); }
          ball.grip = game.eases ? (game.eases = max(0, game.eases - dt * 5)) : 0; Object.assign(ball, inHands(share)); if (share < THROW.leaves) return; game.gone = true; x.tell("throw"); call("toss", ball); sets(ball, flies(ball)); return;
        }
        const own = s.move.name.endsWith("_Ball"), shows = (name, more) => { x.enter("plays"); x.play(name, { fade: 0.2, again: true, ...more }); };
        if ((want.amount > 0.3 && (!own || share > 0.72)) || want.jump) { leaves(); return; }
        if (game.glad) { if (share >= 1) leaves(); return; }
        if (own && share < 1) return;
        if (!game.scored) { if (own) shows("Idle_Breathe", { once: false }); return; }                         // looks after it
        game.glad = true; shows(me.count[kind] % 2 ? "Victory_Cheer" : "Happy_Jump", { once: true });
      },
    },
    /** Before the goal or the hoop, looking at it: what one can do there. With a ball in its arms only what that is made for. */
    offers() {
      const has = s.carries && (s.carries.play ?? "full"); if (s.mode !== "ground" || me.busy || (has && !balls[has])) return [];
      const g = goal.of(s.place), h = hoop.of(s.place), looks = (spot) => cos(turnTo(s.heading, atan2(spot.x - s.place.x, spot.z - s.place.z))), can = [], least = has ? 0.1 : 0.45;
      if (has !== "basket" && g.ahead > 0.9 && g.ahead < REACH.goal && abs(g.side) < REACH.beside(g.ahead)) { const at = looks(goal); if (at > least) can.push([1 - at, { kind: "kick", label: "Kick the ball" }]); }
      if (has !== "foot" && h.ahead > 0.1 && hypot(h.ahead, h.side) < REACH.hoop && abs(h.side) < 1.4 + 0.75 * h.ahead) { const at = h.ahead < 1.2 ? 1 : looks(hoop); if (at > least) can.push([1 - at, { kind: "throw", label: "Throw the ball" }]); }
      return can.sort((a, b) => a[0] - b[0]).slice(0, 1).map(([, what]) => [0.6, what]);
    },
    act({ kind }) { if (kind === "kick") kicks(); if (kind === "throw") throws(); },
    step(dt) {
      x.dt = dt;
      for (const ball of Object.values(balls)) {
        let left = ball.legs.length ? dt : 0;
        while (left > 0 && ball.legs.length) { const leg = ball.legs[0], { legs } = ball, rest = leg.time - ball.t; if (left < rest) { ball.t += left; left = 0; leg.at(ball.t / leg.time); } else { left -= rest; leg.at(1); ball.t = 0; legs.shift(); leg.then?.(); } }
      }
      // Whoever does something else before the ball is played gets it back.
      if (me.game && s.mode !== "plays" && !x.errands()) { const { ball, gone } = me.game; me.game = null; if (!gone && ball.out) sets(ball, home(ball)); }
      const { foot } = balls, was = goal.of(foot); for (const ball of Object.values(balls)) rollsAbout(x, ball, call);
      // Rolled over the line, between the posts: that is a goal too. After a moment it hops out again.
      const now = goal.of(foot); if (!foot.out && !me.rolled && foot.thing.roll && was.ahead > -0.12 && now.ahead <= -0.12 && now.ahead > -0.6 && abs(now.side) < GOAL.wide / 2 - 0.2) { me.rolled = 1.7; nets.goal.side = now.side; nets.goal.up = 0.35; nets.goal.v = 1.6; call("net", foot); scored("goal", 0); }
      if (me.rolled) { me.rolled = max(0, me.rolled - dt); const inside = now.ahead < 0.2 && now.ahead > -GOAL.deep - 0.3 && abs(now.side) < GOAL.wide / 2; if (!me.rolled && inside && !foot.out && s.carries !== foot.thing && s.thing !== foot.thing) sets(foot, [arc(foot, { ...goal.at(0.6, clamp(now.side, -1, 1)), y: low(goal.at(0.6), foot.r) }, 0.4, 0.2), waits(0.1, () => sets(foot, home(foot)))]); }
      const g = nets.goal, n = nets.hoop; if (g.pressed > 0) { g.v = (g.pressed - g.push) / dt; g.push = g.pressed; } else { g.v += (-190 * g.push - 7 * g.v) * dt; g.push += g.v * dt; if (abs(g.push) + abs(g.v) < 1e-4) g.push = g.v = 0; }
      n.v += (-150 * n.swing - 8 * n.v) * dt; n.swing += n.v * dt; if (abs(n.swing) + abs(n.v) < 1e-4) n.swing = n.v = 0;
    },
    /** What stands in the way: the posts and the net behind them, and the pole. */
    posts: [
      { ...hoop.at(-HOOP.pole), r: 0.2, top: 3.2 }, ...[-1, 1].map((side) => ({ ...goal.at(0, side * GOAL.wide / 2), r: 0.13, top: GOAL.high })),
      ...[-1, 1].flatMap((side) => [0.32, 0.64, 0.96].map((d) => ({ ...goal.at(-d, side * GOAL.wide / 2), r: 0.13, top: 1.6 }))), ...Array.from({ length: 12 }, (_, i) => ({ ...goal.at(-GOAL.deep, (i / 11 - 0.5) * GOAL.wide), r: 0.13, top: 1.5 })),
    ],
  });
}
