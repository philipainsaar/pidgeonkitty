/**
 * A whole match of tennis in the snow meadow, for one: over the net a plump cloud with a face hops to and fro, breathes every ball in that it reaches, has it in its cheeks for a moment and spits it
 * back. Whoever plays runs to the ball with the usual controls, presses, and steers where it shall fly while the racket swings. A small star stands where to run to. When to press is generous, and
 * the last half step goes by itself. Who misses the ball gives the other one a point; five points win. Only numbers, a part of snow360Explorer.js; Snow360MeadowTennis.jsx draws it.
 *
 *   world.sports.tennis   { x, z, turn }: the middle of the net; `turn` = to the side where one plays
 *   friend.tennis         { ball, racket, game, best, score, goal, there, cloud, calls, wall, mouth }
 *     ball                { x, y, z, r, out, hop, shown, spin }: its middle, like the balls of snow360BallGames.js
 *     racket              { grip }: 0 = in its stand, 1 = in the paw
 *     share               how far on the stroke is, 0..1
 *     game                null, or { phase, count, open }: how many strokes in a row; `open` = now is the time to press
 *     score               { own, cloud, to }: the points, and how many win
 *     goal                null, or { ahead, side }: where to stand for the next ball; `there` = the friend is near enough
 *     cloud               { side, turn, v, hop }: how far to the side it is, where it looks (0 = over the net), how fast it goes, and how far on its hopping is
 *     wall                { push, side, up }: how deep the cloud is pressed in, and where
 *     mouth               { open, pulls, full }, each 0..1: how wide the cloud's mouth is, how much it breathes in, how full its cheeks are
 */
import { rollsAbout, spotIn } from "./snow360BallGames.js";
const { PI, sin, cos, abs, min, max, hypot, atan2, sign } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from)), near = (now, to, most) => now + clamp(to - now, -most, most);

/** The net (so high, so far to both sides), where the friend begins behind it, where the cloud stands, the stand for the racket and the ball beside it, how big the court is (to both sides, back, over there), how far out of it one may run during a match, and for how many seconds one has to go on outwards there to leave. */
export const COURT = { net: 0.5, wide: 2.8, near: 3.2, wall: -2.75, high: 1.75, stand: [1.45, 3.2], ball: [1.95, 3.25], size: [2.65, 4.6, -3.55], out: 0.45, leaves: 0.7 };
export const TENNIS_BALL = 0.104, PEARLS = 10;
/** Tennis_Swing: when the racket meets the ball (0..1), and where that is, seen from the friend. */
export const STROKE = { meets: 11 / 26, right: 0.83, ahead: 0.41, up: 0.645 };
/** The cloud's mouth, seen from the middle of the cloud: how high, how far in front its lips are, how wide it opens, where in there the ball waits, and how far before the cloud the ball is caught. */
export const MOUTH = { up: 0.8, lips: 0.42, wide: 0.25, inside: 0.14, catches: 1.15, spits: 0.64 };
/** Seconds: thrown up, over to the cloud, past the cloud, drawn into its mouth, in its cheeks, out between its lips, back to the snow, up again to the racket; so early may one press; so much quicker with every stroke, for so many strokes. */
export const RALLY = { toss: 0.86, out: 0.6, over: 0.74, sucks: 0.38, holds: 0.44, spat: 0.07, back: 0.82, up: 0.5, early: 1.15, quicker: 0.02, most: 12 };
/** The match: so many points win. */
export const MATCH = { to: 5 };
/** The friend: how fast it runs, how near it has to be for the ball, from how far the last steps go by themselves, and how fast those are. */
export const RUNNER = { fast: 3.3, reach: 0.72, helps: 0.85, steps: 2.5 };
/** The cloud: how fast it hops, how much slower with every stroke of a row (it gets tired), how far to both sides it can breathe a ball in, how much less with every stroke after the fifth, how far it goes, when it notices, and how wide the friend can aim. */
export const CLOUD = { fast: 2.6, tires: 0.14, reach: 1.1, breath: 0.07, far: 1.9, waits: 0.1, aims: 2.25, misses: 1.62 };
/** The candy canes around the court: two at the net are the posts of the net, these are at the corners and half way. */
export const canes = (court) => [-1, 1].flatMap((side) => [COURT.size[1], COURT.size[1] / 2, COURT.size[2]].map((ahead) => court.at(ahead, side * COURT.size[0])));

export function createTennis(world, x) {
  const none = { modes: {}, offers: () => [], offer: () => null, extra: () => null, act() {}, step() {}, posts: [], game: null, calls: [], ball: null };
  if (!world.sports?.tennis) return none;
  const { s, ground } = x, court = spotIn(ground)(world.sports.tennis), r = TENNIS_BALL, low = (p) => ground(p.x, p.z) + r, home = court.at(...COURT.ball); home.y = low(home);
  const thing = x.things.find(({ play }) => play === "tennis") ?? { ...home, y: home.y - r, r, hold: 0 }; if (thing.by) Object.assign(thing, home, { y: home.y - r, by: null });
  const me = { ...none, court, ball: { kind: "tennis", thing, r, ...home, home, out: false, hop: 0, rises: 0, shown: 1 }, racket: { grip: 0 }, wall: { push: 0, side: 0, up: MOUTH.up, v: 0 }, mouth: { open: 0, pulls: 0, full: 0 }, cloud: { side: 0, v: 0, turn: 0, hop: 0, wants: 0, looks: 0, rate: 1.5 },
    score: { own: 0, cloud: 0, to: MATCH.to }, goal: null, there: false, calls: [], best: 0, count: 0 };
  const { ball, wall, mouth, cloud, score } = me, call = (kind, p = ball, strong = 1) => { me.calls.push({ kind, x: p.x, y: p.y, z: p.z, strong }); if (me.calls.length > 24) me.calls.shift(); };
  const faces = court.turn + PI, before = (ahead, right, up) => ({ x: s.place.x + sin(faces) * ahead - cos(faces) * right, y: s.place.y + up, z: s.place.z + cos(faces) * ahead + sin(faces) * right });
  /** Where the racket meets the ball, and where the ball is before it is thrown up. */
  const spot = () => before(STROKE.ahead, STROKE.right, STROKE.up), paw = () => before(0.42, 0.08, 0.52);
  const quick = () => 1 - RALLY.quicker * min(me.game.count, RALLY.most), lead = () => STROKE.meets * x.long("Tennis_Swing");
  const body = [-1, -0.5, 0, 0.5, 1].map((k) => ({ k, ...court.at(COURT.wall, k * 0.95), r: 0.42, top: COURT.high })), stands = () => { for (const post of body) Object.assign(post, court.at(COURT.wall - post.k * 0.95 * sin(cloud.turn), cloud.side + post.k * 0.95 * cos(cloud.turn))); };
  let seed = 11; const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** How far the friend is from where it should stand. */
  const off = () => { if (!me.goal) return 0; const { ahead, side } = court.of(s.place); return hypot(me.goal.ahead - ahead, me.goal.side - side); };

  /** The ball sets off for a place (or one that moves), so high in between, and is there after `time`. */
  function flies(phase, to, time, high, then, way = null) { Object.assign(me.game, { phase, t: 0, time, to, high, then, way, from: { x: ball.x, y: ball.y, z: ball.z } }); }
  function moves(dt) {
    const { game } = me; if (!game.time) return; game.t += dt; const u = min(1, game.t / game.time), to = typeof game.to === "function" ? game.to() : game.to, { from } = game;
    if (game.way) Object.assign(ball, game.way(u, from, to)); else { ball.x = mix(from.x, to.x, u); ball.z = mix(from.z, to.z, u); ball.y = mix(from.y, to.y, u) + 4 * game.high * u * (1 - u); }
    if (u >= 1) { const { then } = game; game.time = 0; then(); }
  }
  /** How long until the racket meets the ball, or null while it flies away. */
  const due = () => { const { game } = me, left = game.time - game.t; return game.phase === "up" || game.phase === "toss" ? left : game.phase === "back" ? left + RALLY.up * quick() : game.phase === "spat" ? left + (RALLY.back + RALLY.up) * quick() : null; };

  /** A place seen from the cloud: `far` before its middle, wherever it is and looks; and the other way round. */
  const maw = (far, side = 0, up = MOUTH.up) => { const c = cos(cloud.turn), n = sin(cloud.turn); return { ...court.at(COURT.wall + far * c - side * n, cloud.side + far * n + side * c), y: court.y + up }; };
  const seen = (p) => { const a = court.of(p), da = a.ahead - COURT.wall, ds = a.side - cloud.side, c = cos(cloud.turn), n = sin(cloud.turn); return { far: da * c + ds * n, side: ds * c - da * n }; };
  /** On the way over it gets slower and slower: the cloud breathes in against it. */
  const caught = (high) => (u, from, to) => { const k = 1 - (1 - u) ** 1.5; return { x: mix(from.x, to.x, k), z: mix(from.z, to.z, k), y: mix(from.y, to.y, k) + 4 * high * k * (1 - k) }; };
  /** Then round and round into the mouth, faster and faster; before the lips it is already in the middle. */
  const drawnIn = (from) => { const a = seen(from), high = from.y - court.y; return (u) => { const k = u ** 2.3, by = (1 - u) ** 2.2, curl = 0.3 * sin(PI * u) * (1 - u), turns = u * 4.4 * PI, p = maw(mix(a.far, MOUTH.inside, k), a.side * by + curl * sin(turns), mix(MOUTH.up, high, by) + curl * (cos(turns) - 1) * 0.5); p.y = max(p.y, low(p)); return p; }; };
  let spitting = 0; function spits() { spitting = 0.2; Object.assign(wall, { side: 0, up: MOUTH.up, v: 2.2 }); call("spit", maw(MOUTH.lips)); }
  const isIn = () => ["sucks", "in", "spat"].includes(me.game?.phase) && hypot(seen(ball).side, ball.y - court.y - MOUTH.up) < 0.4 && abs(seen(ball).far) < MOUTH.lips + r;

  // ---------------------------------------------------------------- the match
  /** The ball is in the paw: it waits until somebody presses. */
  function serves() { const { game } = me; Object.assign(game, { count: 0, phase: "serve", hit: false, swung: false, time: 0, t: 0 }); me.goal = null; }
  function toss() { const { game } = me; call("toss"); flies("toss", spot, RALLY.toss, 0.72, meets); game.hit = true; }
  /** The ball is where the racket can meet it. */
  function meets() {
    const { game } = me; if (!game.hit || off() > RUNNER.reach) { misses(); return; }
    game.hit = false; game.count++; me.count++; me.best = max(me.best, game.count); me.goal = null; call("pock");
    if (game.count % 5 === 0) { me.more = min(3, game.count / 5 - 1); x.tell("rally"); s.others?.cheers(court, 16); call("row", { ...court.at(0), y: court.y + 1 }); }
    // Where it flies: to where the stick or the keys point, or else about straight on. The cloud hops there. When it cannot be there in time, the ball is past it.
    const to = clamp(0.3 * court.of(ball).side + 1.95 * game.steer + (0.3 + 0.07 * min(game.count, 12)) * (any() - 0.5), -CLOUD.aims, CLOUD.aims), q = quick(), time = RALLY.out * q, fast = max(1.1, CLOUD.fast - CLOUD.tires * min(game.count, 10) + 0.2 * (score.own - score.cloud)), gap = abs(to - cloud.side) - max(0.5, CLOUD.reach - CLOUD.breath * max(0, game.count - 5));
    game.side = to; cloud.rate = fast; cloud.waits = CLOUD.waits; cloud.looks = 0; const past = gap > fast * (time - CLOUD.waits), from = sign(to - cloud.side) || 1;
    cloud.wants = clamp(past ? to - from * CLOUD.misses : to, -CLOUD.far, CLOUD.far);
    if (!past) { const catches = court.at(COURT.wall + MOUTH.catches, to); catches.y = court.y + 1 + 0.18 * sin(game.count * 2.1); flies("out", catches, time, 0, draws, caught(0.26)); return; }
    const lands = court.at(COURT.wall - 0.5, to + 0.12 * from); lands.y = low(lands); flies("over", lands, RALLY.over * q, 0.34, () => {
      call("bounce", ball, 0.45); scores("own"); const rests = court.at(COURT.wall - 1.05, to + 0.26 * from); rests.y = low(rests); flies("over", rests, 0.36, 0.16, () => { call("bounce", ball, 0.25); if (!won()) { flies("over", rests, 0.5, 0, fetches); } });
    });
  }
  function draws() { const { game } = me; flies("sucks", null, RALLY.sucks * quick(), 0, () => { call("gulp"); chews(RALLY.holds * quick()); }, drawnIn(ball)); game.again = false; }
  /** The cloud turns round to a ball that is behind it, breathes it in from there, and begins the next point with it. */
  function fetches() {
    const { game } = me; game.count = 0; cloud.wants = cloud.side; const a = court.of(ball); cloud.looks = atan2(a.side - cloud.side, a.ahead - COURT.wall); const lies = { x: ball.x, y: ball.y, z: ball.z };
    flies("turns", lies, 0.5, 0, () => flies("sucks", null, 0.66, 0, () => { call("gulp"); cloud.looks = 0; chews(0.72); }, drawnIn(ball)));
  }
  /** The ball is in its cheeks, and it thinks about where to spit it: to one side of the friend, so that it has to run, and the longer a row, the farther. */
  function chews(time) {
    const { game } = me, now = court.of(s.place), goes = now.side > 0.9 ? -1 : now.side < -1.2 ? 1 : any() < 0.5 ? -1 : 1, wide = min(1, 0.66 + 0.08 * game.count); cloud.wants = cloud.side;
    me.goal = { ahead: clamp(3.2 + 0.8 * wide * (2 * any() - 1), 2.3, 4.1), side: clamp(clamp(now.side + goes * wide * (0.9 + 1.5 * any()), -2.1, 1.7), now.side - 2.5, now.side + 2.5) };
    flies("in", null, time, 0, back, () => maw(MOUTH.inside));
  }
  function back() {
    const { game } = me, q = quick(), { goal } = me, meet = { ahead: goal.ahead - STROKE.ahead, side: goal.side + STROKE.right }, da = meet.ahead - COURT.wall - MOUTH.lips, ds = meet.side - cloud.side, far = hypot(da, ds), lands = court.at(meet.ahead - (da / far) * 1.4, meet.side - (ds / far) * 1.4), at = { ...court.at(meet.ahead, meet.side), y: court.y + STROKE.up }; lands.y = low(lands);
    spits(); cloud.looks = 0; Object.assign(game, { way2: { da: da / far, ds: ds / far }, bends: 0, hit: false, swung: false }); // first straight out between the lips
    flies("spat", () => maw(MOUTH.lips + 0.08), RALLY.spat, 0, () => { cloud.wants = 0; cloud.rate = 1.7; flies("back", lands, RALLY.back * q, 0.62, () => { call("bounce", ball, 0.5); flies("up", () => { const p = spot(), k = smooth(0, 1, game.bends); return { x: mix(at.x, p.x, k), y: mix(at.y, p.y, k), z: mix(at.z, p.z, k) }; }, RALLY.up * q, 0.17, meets); }); });
  }
  /** Nobody hit it: it hops past, and the cloud has a point. */
  function misses() {
    const { game } = me, { ahead, side } = court.of(ball), { da, ds } = game.way2 ?? { da: 1, ds: 0 }, goes = (far) => { const p = court.at(ahead + da * far, side + ds * far); p.y = low(p); return p; }; me.goal = null; game.hit = false;
    flies("past", goes(0.75), 0.3, 0.05, () => { call("bounce", ball, 0.45); scores("cloud"); const rests = goes(1.35); flies("past", rests, 0.32, 0.14, () => { call("bounce", ball, 0.25); if (!won()) flies("past", rests, 0.35, 0, () => flies("takes", paw, 0.6, 0.55, serves)); }); });
  }
  function scores(who) {
    const { game } = me; score[who]++; const last = score[who] >= score.to; me.more = last ? 3 : 0; call(last ? (who === "own" ? "party" : "theirs") : who === "own" ? "point" : "theirs", { ...court.at(who === "own" ? 0 : COURT.wall, who === "own" ? 0 : cloud.side), y: court.y + (who === "own" ? 1 : 1.4) });
    if (who === "own") { x.tell("rally"); s.others?.cheers(court, last ? 30 : 16); if (!last) game.glad = 1.1; }
  }
  const won = () => { if (max(score.own, score.cloud) < score.to) return false; ends(); return true; };
  /** The racket goes back into its stand, the ball hops to its place, and the friend is glad, or has to laugh about itself. */
  function ends(leaves = false) {
    const { game } = me; if (isIn()) spits(); hopsHome(); game.phase = "ends"; me.goal = null; Object.assign(cloud, { wants: 0, looks: 0, rate: 1.5 });
    if (leaves) { me.game = null; return; }
    x.play(score.own > score.cloud ? "Victory_Cheer" : "Giggle", { fade: 0.2, again: true, once: true }); s.since = 0;
  }
  let legs = [];
  function hopsHome() {
    const a = court.of(ball), b = court.of(home), stops = [], leg = (p, q) => { const n = max(1, Math.ceil(hypot(q.ahead - p.ahead, q.side - p.side) / 1.1)); for (let i = 1; i <= n; i++) stops.push({ to: court.at(mix(p.ahead, q.ahead, i / n), mix(p.side, q.side, i / n)), time: 0.27, high: 0.24 }); };
    if (a.ahead < 0.35) { // from over there first of all round the cloud, if it is behind it, and across the net
      if (a.ahead < COURT.wall + 0.4 && abs(a.side - cloud.side) < 2.1) { const round = { ahead: COURT.wall - 0.2, side: cloud.side + (a.side < cloud.side ? -2.1 : 2.1) }; leg(a, round); Object.assign(a, round); }
      const first = { ahead: -0.55, side: clamp(mix(a.side, b.side, 0.3), -2.3, 2.3) }, over = { ahead: 0.55, side: clamp(mix(a.side, b.side, 0.4), -2.3, 2.3) }; if (a.ahead < -0.9) leg(a, first); stops.push({ to: court.at(over.ahead, over.side), time: 0.5, high: 0.75 }); leg(over, b);
    } else leg(a, b);
    ball.out = true; legs = stops.map((one) => { one.to.y = low(one.to); return { ...one, t: 0, from: null }; });
  }
  function hops(dt) {
    const leg = legs[0]; leg.from ??= { x: ball.x, y: ball.y, z: ball.z }; leg.t += dt; const u = min(1, leg.t / leg.time);
    ball.x = mix(leg.from.x, leg.to.x, u); ball.z = mix(leg.from.z, leg.to.z, u); ball.y = mix(leg.from.y, leg.to.y, u) + 4 * leg.high * u * (1 - u); if (u < 1) return;
    legs.shift(); call("bounce", ball, legs.length ? 0.35 : 0.2); if (!legs.length) { ball.out = false; Object.assign(ball, home); Object.assign(thing, { x: home.x, z: home.z, y: home.y - r }); }
  }

  /** Walks to its place behind the net, takes the racket, and off it goes. */
  function starts() {
    const now = court.of(s.place), from = { ahead: clamp(now.ahead, 2.6, 3.8), side: clamp(now.side, -1.7, 1.4) }; let time = 0; const goes = (to) => (dt) => {
      const dx = to.x - s.place.x, dz = to.z - s.place.z, far = hypot(dx, dz); if (far < 0.07 || (time += dt) > 3.5) return true;
      const aside = x.face(atan2(dx, dz), dt * 9), by = aside > 0.9 ? 0 : min(far, dt * 1.9); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, "Trot"); return false;
    };
    x.errand([goes(court.at(from.ahead, from.side)), (dt) => { x.feet(0, "Trot"); return x.face(faces, dt * 7) < 0.02; }, () => {
      x.errand([]); if (hypot(court.of(s.place).ahead - from.ahead, court.of(s.place).side - from.side) > 0.5) return false; // something was in the way
      legs = []; Object.assign(ball, { x: thing.x, y: thing.y + r, z: thing.z }); if (thing.drift || hypot(thing.x - court.x, thing.z - court.z) > 12) { Object.assign(ball, home); ball.shown = 0; } ball.out = true;
      seed = 1 + Math.floor(1e6 * abs(sin(s.place.x * 12.9 + s.place.z * 78.2 + me.count))); Object.assign(score, { own: 0, cloud: 0 });
      me.game = { phase: "takes", count: 0, open: false, hit: false, side: 0, steer: 0, outwards: 0, va: 0, vs: 0, runs: false, glad: 0, swing: null, time: 0, t: 0 }; x.enter("tennis"); x.play("Tennis_Ready", { fade: 0.2 }); call("takes", { ...court.at(...COURT.stand), y: court.y + 0.5 });
      flies("takes", paw, 0.62, 0.5, serves); return false;
    }]);
  }

  /** The friend runs where it is steered to. Once it has pressed and is near enough, the last steps go by themselves, and steering only says where the ball shall fly. */
  function steers(dt, want) {
    const { game } = me, { f } = court, sx = sin(want.heading) * want.amount, sz = cos(want.heading) * want.amount, a = sx * f.x + sz * f.z, b = sx * f.z - sz * f.x, left = due(), far = off(), here = court.of(s.place);
    game.steer = near(game.steer, clamp(b * 1.25, -1, 1), dt * 9); me.there = Boolean(me.goal) && far < RUNNER.reach * 0.75;
    const holds = game.phase === "toss" || game.swing !== null && game.swing < STROKE.meets * x.long("Tennis_Swing") * 1.25, most = game.phase === "serve" ? 1.6 : RUNNER.fast, helps = me.goal && left !== null && far < RUNNER.helps && (game.hit || !want.amount);
    let va = holds ? 0 : a * most, vs = holds ? 0 : b * most;
    // At the edge of the court it stops, so that nobody leaves by mistake; whoever goes on outwards for a moment has had enough.
    const [wide, deep] = COURT.size, aside = here.side * vs > 0 && abs(here.side) > wide + COURT.out, behind = va > 0 && here.ahead > deep + COURT.out; game.outwards = (aside && abs(vs) > 0.6 * abs(va)) || (behind && va > 0.6 * abs(vs)) ? game.outwards + dt : 0; if (aside) vs = 0; if (behind) va = 0;
    if (helps) { const v = far < 0.02 ? 0 : min(RUNNER.steps, far / max(0.07, min(left - 0.04, 0.3))), k = far || 1; va = ((me.goal.ahead - here.ahead) / k) * v; vs = ((me.goal.side - here.side) / k) * v; }
    game.va = near(game.va, va, dt * 19); game.vs = near(game.vs, vs, dt * 19); if (helps && far < 0.05) { game.va = va; game.vs = vs; }
    const v = hypot(game.va, game.vs), dx = f.x * game.va + f.z * game.vs, dz = f.z * game.va - f.x * game.vs; if (v > 0.01) x.go(dx * dt, dz * dt);
    // On its way it looks where it runs; for the last steps and for the stroke it looks over the net.
    game.runs = game.swing === null && !holds && !(game.hit && far < RUNNER.helps && left !== null && left < 0.5) && game.phase !== "serve" && v > (game.runs ? 0.8 : 1.3); s.speed = game.runs ? v : 0;
    if (game.runs) { game.glad = 0; x.face(atan2(dx, dz), dt * 12); x.feet(v, v > 2.3 ? "Scamper" : "Trot"); return; }
    s.going = 0; x.face(faces, dt * 12); if (game.swing !== null) return; game.glad = want.amount ? 0 : max(0, game.glad - dt);
    const move = game.glad > 0 ? "Happy_Jump" : "Tennis_Ready"; if (s.move.name !== move) x.play(move, { fade: 0.16, again: true, once: move === "Happy_Jump" });
  }

  return Object.assign(me, {
    modes: {
      tennis(dt, want) {
        const { game } = me; s.place.y += (ground(s.place.x, s.place.z) - s.place.y) * min(1, dt * 26);
        const leaves = () => { if (me.game?.phase !== "ends") ends(true); me.game = null; s.speed = s.going = 0; x.enter("ground"); x.play("Idle_Breathe", { fade: 0.25 }); };
        if (!game) { leaves(); return; }
        if (want.extra || game.outwards > COURT.leaves || court.of(s.place).ahead < 0.1) { leaves(); return; }
        if (game.phase === "ends") { s.speed = s.going = 0; if (x.played() >= 1 || want.amount > 0.3 && s.since > 0.9) leaves(); return; }
        const press = want.press || want.jump; game.eager = press ? 0.3 : max(0, (game.eager ?? 0) - dt); if (press && game.phase === "serve") { toss(); game.eager = 0; } else if (game.eager && game.open) { game.hit = true; game.open = false; game.eager = 0; } // a little too early counts too
        game.bends = game.phase === "up" ? near(game.bends, off() < RUNNER.reach ? 1 : 0, dt * 6) : 0;
        moves(dt); if (!me.game || me.game.phase === "ends") return;
        if (game.phase === "serve") { const p = paw(), k = 1 - Math.exp(-dt * 22); ball.x += (p.x - ball.x) * k; ball.z += (p.z - ball.z) * k; ball.y = p.y + 0.014 * sin((game.t += dt) * 5); }
        steers(dt, want);
        const left = due(), long = x.long("Tennis_Swing"); game.left = left; game.open = game.phase === "serve" || left !== null && !game.hit && game.phase !== "toss" && left < RALLY.early && left > 0.03;
        if (game.swing !== null) { game.swing += dt * s.move.speed; if (game.swing >= long * (want.amount ? 0.66 : 0.97)) { game.swing = null; x.play("Tennis_Ready", { fade: 0.16, again: true }); } } // whoever runs on does not wait for the end of the stroke
        if (game.hit && !game.swung && left !== null && left <= lead()) { // late is not too late: then it swings quicker
          const speed = clamp(lead() / max(left, 0.05), 1, 1.8), from = max(0, STROKE.meets * long - left * speed); game.swung = true; game.swing = from; game.runs = false; x.play("Tennis_Swing", { speed, fade: 0.09, again: true, once: true, startAt: from / long });
        }
        if (!game.hit) game.swung = false;
      },
    },
    /** On the court, whichever way one looks; around it, looking to the net. */
    offers() {
      if (s.mode !== "ground" || s.carries || me.game || legs.length) return [];
      const { ahead, side } = court.of(s.place); if (ahead < 0.5 || ahead > 6 || abs(side) > 3.7 || !(abs(side) < COURT.size[0] + 0.2 && ahead < COURT.size[1] + 0.2) && cos(turnTo(s.heading, atan2(court.x - s.place.x, court.z - s.place.z))) < 0.35) return [];
      return [[0.62, { kind: "tennis", label: "Play tennis" }]];
    },
    /** During the match both buttons stay where they are. */
    offer() { return me.game && me.game.phase !== "ends" ? { kind: "hit", label: "Hit" } : null; },
    extra() { return s.mode === "tennis" && me.game && me.game.phase !== "ends" ? { kind: "stop", label: "Stop playing" } : null; },
    act({ kind }) { if (kind === "tennis") starts(); },
    step(dt) {
      x.dt = dt; if (me.game && s.mode !== "tennis") { if (me.game.phase !== "ends") ends(true); me.game = null; }
      if (legs.length) hops(dt); rollsAbout(x, ball, call); if (!me.goal) me.there = false;
      me.share = me.game && me.game.swing !== null ? min(1, me.game.swing / x.long("Tennis_Swing")) : 0;
      const has = me.game && me.game.phase !== "ends"; me.racket.grip = clamp(me.racket.grip + (has ? 3.4 : -2.2) * dt, 0, 1);
      wall.v += (-210 * wall.push - 9 * wall.v) * dt; wall.push += wall.v * dt; if (abs(wall.push) + abs(wall.v) < 1e-4) wall.push = wall.v = 0;
      // The cloud hops to where it wants to be, and turns to where it looks.
      cloud.waits = max(0, (cloud.waits ?? 0) - dt); const way = cloud.wants - cloud.side, v = cloud.waits > 0 ? 0 : sign(way) * min(cloud.rate, abs(way) * 9); cloud.v = near(cloud.v, v, dt * 26); const by = cloud.v * dt; cloud.side = abs(by) > abs(way) && by * way > 0 ? cloud.wants : cloud.side + by;
      cloud.hop += (abs(cloud.v) > 0.15 ? 1 : 0) * dt; if (abs(cloud.v) <= 0.15) cloud.hop = 0; cloud.turn = near(cloud.turn, cloud.looks, dt * 5.5); stands();
      // The mouth: wide open as soon as a ball comes, shut with the ball in it, and a small round one to spit.
      const { phase, t = 0, time = 1 } = me.game ?? {}, breathes = phase === "sucks" || phase === "turns" && t > 0.55 * time || (phase === "out" || phase === "over" && seen(ball).far > -0.2 && t < time) && t > 0.3 * time; spitting = max(0, spitting - dt);
      if (breathes && !me.breathes) call("vacuum", maw(MOUTH.lips)); me.breathes = breathes;
      mouth.open = near(mouth.open, breathes ? 1 : spitting > 0 ? MOUTH.spits : 0, (breathes ? 6.5 : 12) * dt); mouth.pulls = near(mouth.pulls, breathes ? 1 : 0, (breathes ? 6 : 9) * dt); mouth.full = near(mouth.full, phase === "in" ? 1 : 0, (phase === "in" ? 11 : 9) * dt);
    },
    /** What stands in the way: the net, the cloud wherever it is, the stand, and the candy canes at the corners. */
    posts: [
      ...Array.from({ length: 21 }, (_, i) => ({ ...court.at(0, (i / 20 - 0.5) * 2 * COURT.wide), r: 0.1, top: COURT.net })), { ...court.at(...COURT.stand), r: 0.2, top: 0.6 }, ...canes(court).map((p) => ({ ...p, r: 0.07, top: 0.6 })), ...body,
    ],
  });
}
