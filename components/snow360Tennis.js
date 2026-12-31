/**
 * Tennis in the snow meadow, for one: over a small net a plump cloud with a face throws every ball back. Whoever starts takes the racket out of its stand,
 * throws up the ball and hits it; then the ball comes back, bounces once, and wants to be hit again. When to press is generous, and the friend runs to the
 * right place by itself. One more pearl on the net lights up with every stroke; five in a row earn a star, ten in a row are a party. Only numbers, a part
 * of snow360Explorer.js; Snow360MeadowTennis.jsx draws it.
 *
 *   world.sports.tennis   { x, z, turn }: the middle of the net; `turn` = to the side where one plays
 *   friend.tennis         { ball, racket, game, best, lit, calls, wall }
 *     ball                { x, y, z, r, out, hop, shown, spin }: its middle, like the balls of snow360BallGames.js
 *     racket              { grip }: 0 = in its stand, 1 = in the paw
 *     share               how far on the stroke is, 0..1
 *     game                null, or { phase, count, open }: how many strokes so far; `open` = now is the time to press
 *     lit                 how many pearls on the net glow
 *     wall                { push, side, up }: how deep the ball presses the cloud, and where
 */
import { rollsAbout, spotIn } from "./snow360BallGames.js";
const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));

/** The net, where the friend stands behind it, where the cloud stands, how far to both sides one plays, the stand for the racket and the ball beside it, how big the court is (to both sides, back): there one may look anywhere. */
export const COURT = { net: 0.5, wide: 1.75, near: 2.3, wall: -2.35, high: 1.75, reach: 0.8, stand: [2.75, 2.05], ball: [2.95, 1.6], size: [1.95, 3.35] };
export const TENNIS_BALL = 0.104, PEARLS = 10;
/** Tennis_Swing: when the racket meets the ball (0..1), and where that is, seen from the friend. */
export const STROKE = { meets: 11 / 26, right: 0.83, ahead: 0.41, up: 0.645 };
/** Seconds: thrown up, over to the cloud, back to the snow, up again to the racket; so early may one press; so much quicker with every stroke, for so many strokes. */
export const RALLY = { toss: 0.86, out: 0.66, back: 0.74, up: 0.44, early: 0.98, quicker: 0.024, most: 12 };
/** Where the next ball comes, stroke by stroke: 0 = the middle, 1 = as far as one plays. */
const WAYS = [0.15, -0.55, 0.6, -0.2, 0.85, -0.8, 0.1, 0.9, -0.35, -0.95, 0.45, -0.7];

export function createTennis(world, x) {
  const none = { modes: {}, offers: () => [], offer: () => null, act() {}, step() {}, posts: [], game: null, calls: [], ball: null };
  if (!world.sports?.tennis) return none;
  const { s, ground } = x, court = spotIn(ground)(world.sports.tennis), r = TENNIS_BALL, low = (p) => ground(p.x, p.z) + r, home = court.at(...COURT.ball); home.y = low(home);
  const thing = x.things.find(({ play }) => play === "tennis") ?? { ...home, y: home.y - r, r, hold: 0 }; if (thing.by) Object.assign(thing, home, { y: home.y - r, by: null });
  const me = { ...none, court, ball: { kind: "tennis", thing, r, ...home, home, out: false, hop: 0, rises: 0, shown: 1 }, racket: { grip: 0 }, wall: { push: 0, side: 0, up: 1, v: 0 }, calls: [], best: 0, lit: 0, count: 0 };
  const { ball, wall } = me, call = (kind, p = ball, strong = 1) => { me.calls.push({ kind, x: p.x, y: p.y, z: p.z, strong }); if (me.calls.length > 24) me.calls.shift(); };
  const faces = court.turn + PI, spot = () => ({ x: s.place.x + sin(faces) * STROKE.ahead - cos(faces) * STROKE.right, y: s.place.y + STROKE.up, z: s.place.z + cos(faces) * STROKE.ahead + sin(faces) * STROKE.right });
  /** Where the friend has to stand so that the racket is `side` of the middle; and how much quicker it goes by now. */
  const stands = (side) => clamp(side, -1, 1) * COURT.reach - 0.25, quick = () => 1 - RALLY.quicker * min(me.game.count, RALLY.most);
  const lead = () => STROKE.meets * x.long("Tennis_Swing");

  /** The ball sets off for a place (or one that moves), so high in between, and is there after `time`. */
  function flies(phase, to, time, high, then) { Object.assign(me.game, { phase, t: 0, time, to, high, then, from: { x: ball.x, y: ball.y, z: ball.z } }); }
  function moves(dt) {
    const { game } = me; if (!game.time) return; game.t += dt; const u = min(1, game.t / game.time), to = typeof game.to === "function" ? game.to() : game.to, { from } = game;
    ball.x = mix(from.x, to.x, u); ball.z = mix(from.z, to.z, u); ball.y = mix(from.y, to.y, u) + 4 * game.high * u * (1 - u); if (u >= 1) { const { then } = game; game.time = 0; then(); }
  }
  /** How long until the racket meets the ball, or null while it flies away. */
  const due = () => { const { game } = me, left = game.time - game.t; return game.phase === "up" || game.phase === "toss" ? left : game.phase === "back" ? left + RALLY.up * quick() : null; };

  function toss() { const { game } = me; flies("toss", spot, RALLY.toss, 0.72, meets); game.hit = true; }
  /** The ball is where the racket can meet it. */
  function meets() {
    const { game } = me; if (!game.hit) { misses(); return; }
    game.hit = false; game.count++; me.count++; me.best = max(me.best, game.count); me.lit = ((game.count - 1) % PEARLS) + 1; call("pock");
    if (game.count % 5 === 0) { me.more = min(3, game.count / 5 - 1); x.tell("rally"); s.others?.cheers(court, game.count % PEARLS ? 16 : 30); call(game.count % PEARLS ? "row" : "party", { ...court.at(0), y: court.y + 1 }); }
    const side = WAYS[game.count % WAYS.length], over = clamp(0.35 * side + 0.25 * court.of(ball).side, -0.75, 0.75), high = 1.02 + 0.18 * sin(game.count * 2.1);
    game.side = side; flies("out", { ...court.at(COURT.wall + 0.42, over), y: court.y + high }, RALLY.out * quick(), 0.3, () => {
      Object.assign(wall, { side: over, up: high, v: 3.2 }); call("bonk"); const q = quick(), lands = court.at(0.92, stands(side) + STROKE.right); lands.y = low(lands);
      flies("back", lands, RALLY.back * q, 0.62, () => { call("bounce", ball, 0.5); flies("up", spot, RALLY.up * q, 0.17, meets); });
    });
  }
  /** Nobody hit it: it hops past, and that was that. */
  function misses() {
    const { side } = court.of(ball), first = court.at(COURT.near + 0.75, side + 0.1), then = court.at(COURT.near + 1.25, side + 0.16); first.y = low(first); then.y = low(then);
    flies("past", first, 0.34, 0.05, () => { call("bounce", ball, 0.45); flies("past", then, 0.3, 0.14, () => { call("bounce", ball, 0.25); ends(); }); });
  }
  /** The racket goes back into its stand, the ball hops to its place, and the friend is glad, or has to laugh about itself. */
  function ends(leaves = false) {
    const { game } = me, { count } = game; hopsHome(); game.phase = "ends"; me.lit = 0;
    if (leaves) { me.game = null; return; }
    x.play(count >= 10 ? "Victory_Cheer" : count >= 3 ? "Happy_Jump" : "Giggle", { fade: 0.2, again: true, once: true }); s.since = 0;
  }
  let legs = [];
  function hopsHome() {
    const a = court.of(ball), b = court.of(home), stops = [], leg = (p, q) => { const n = max(1, Math.ceil(hypot(q.ahead - p.ahead, q.side - p.side) / 1.1)); for (let i = 1; i <= n; i++) stops.push({ to: court.at(mix(p.ahead, q.ahead, i / n), mix(p.side, q.side, i / n)), time: 0.27, high: 0.24 }); };
    if (a.ahead < 0.35) { const over = { ahead: 0.55, side: mix(a.side, b.side, 0.3) }; stops.push({ to: court.at(over.ahead, over.side), time: 0.5, high: 0.75 }); leg(over, b); } else leg(a, b); // from over there first of all across the net
    ball.out = true; legs = stops.map((one) => { one.to.y = low(one.to); return { ...one, t: 0, from: null }; });
  }
  function hops(dt) {
    const leg = legs[0]; leg.from ??= { x: ball.x, y: ball.y, z: ball.z }; leg.t += dt; const u = min(1, leg.t / leg.time);
    ball.x = mix(leg.from.x, leg.to.x, u); ball.z = mix(leg.from.z, leg.to.z, u); ball.y = mix(leg.from.y, leg.to.y, u) + 4 * leg.high * u * (1 - u); if (u < 1) return;
    legs.shift(); call("bounce", ball, legs.length ? 0.35 : 0.2); if (!legs.length) { ball.out = false; Object.assign(ball, home); Object.assign(thing, { x: home.x, z: home.z, y: home.y - r }); }
  }

  /** Walks to its place behind the net, takes the racket, and off it goes. */
  function starts() {
    let time = 0; const goes = (to) => (dt) => {
      const dx = to.x - s.place.x, dz = to.z - s.place.z, far = hypot(dx, dz); if (far < 0.07 || (time += dt) > 3.5) return true;
      const off = x.face(atan2(dx, dz), dt * 9), by = off > 0.9 ? 0 : min(far, dt * 1.9); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, "Trot"); return false;
    };
    x.errand([goes(court.at(COURT.near, stands(WAYS[0]))), (dt) => { x.feet(0, "Trot"); return x.face(faces, dt * 7) < 0.02; }, () => {
      x.errand([]); if (abs(court.of(s.place).ahead - COURT.near) > 0.4) return false; // something was in the way
      legs = []; Object.assign(ball, { x: thing.x, y: thing.y + r, z: thing.z }); if (thing.drift || hypot(thing.x - court.x, thing.z - court.z) > 12) { Object.assign(ball, home); ball.shown = 0; } ball.out = true;
      me.game = { phase: "takes", count: 0, open: false, hit: false, side: WAYS[0], swing: null, time: 0, t: 0 }; x.enter("tennis"); x.play("Tennis_Ready", { fade: 0.2 }); call("takes", { ...court.at(...COURT.stand), y: court.y + 0.5 });
      const waits = { ...court.at(COURT.near - 0.42, stands(WAYS[0]) + 0.08) }; waits.y = court.y + 0.52; flies("takes", waits, 0.62, 0.5, () => flies("holds", waits, 0.22, 0, toss)); return false;
    }]);
  }

  return Object.assign(me, {
    modes: {
      tennis(dt, want) {
        const { game } = me; s.speed = s.going = 0; s.place.y += (ground(s.place.x, s.place.z) - s.place.y) * min(1, dt * 26);
        const leaves = () => { if (me.game?.phase !== "ends") ends(true); me.game = null; x.enter("ground"); x.play("Idle_Breathe", { fade: 0.25 }); };
        if (!game) { leaves(); return; }
        game.asks = want.amount > 0.3 ? (game.asks ?? 0) + dt : 0; if (want.jump || game.asks > (game.phase === "ends" ? 0.05 : 0.7)) { leaves(); return; } // a short push of the stick does not end it
        if (game.phase === "ends") { if (x.played() >= 1) leaves(); return; }
        game.eager = want.press ? 0.35 : max(0, (game.eager ?? 0) - dt); if (game.eager && game.open) { game.hit = true; game.open = false; game.eager = 0; } // a little too early counts too
        // To where the ball will come, on quick little steps.
        x.face(faces, dt * 8); if (["back", "up", "out"].includes(game.phase)) { const { side, ahead } = court.of(s.place), wants = stands(game.side) - side, back = COURT.near - ahead, by = clamp(wants, -dt * 2.1, dt * 2.1) * (1 - Math.exp(-dt * 60)), p = court.at(ahead + clamp(back, -dt, dt), side + by); x.go(p.x - s.place.x, p.z - s.place.z); }
        moves(dt); if (!me.game || me.game.phase === "ends") return;
        const left = due(), long = x.long("Tennis_Swing"); game.left = left; game.open = left !== null && !game.hit && game.phase !== "toss" && left < RALLY.early && left > 0.03;
        if (game.swing !== null) { game.swing += dt * s.move.speed; if (game.swing >= long * 0.97) { game.swing = null; x.play("Tennis_Ready", { fade: 0.16, again: true }); } }
        if (game.hit && !game.swung && left !== null && left <= lead()) { // late is not too late: then it swings quicker
          const speed = clamp(lead() / max(left, 0.05), 1, 1.8), from = max(0, STROKE.meets * long - left * speed); game.swung = true; game.swing = from; x.play("Tennis_Swing", { speed, fade: 0.09, again: true, once: true, startAt: from / long });
        }
        if (!game.hit) game.swung = false;
      },
    },
    /** On the court, whichever way one looks; around it, looking to the net. */
    offers() {
      if (s.mode !== "ground" || s.carries || me.game || legs.length) return [];
      const { ahead, side } = court.of(s.place); if (ahead < 0.5 || ahead > 5 || abs(side) > 2.7 || !(abs(side) < COURT.size[0] && ahead < COURT.size[1]) && cos(turnTo(s.heading, atan2(court.x - s.place.x, court.z - s.place.z))) < 0.35) return [];
      return [[0.62, { kind: "tennis", label: "Play tennis" }]];
    },
    offer() { return me.game?.open ? { kind: "hit", label: "Hit the ball" } : null; },
    act({ kind }) { if (kind === "tennis") starts(); },
    step(dt) {
      x.dt = dt; if (me.game && s.mode !== "tennis") { if (me.game.phase !== "ends") ends(true); me.game = null; }
      if (legs.length) hops(dt); rollsAbout(x, ball, call);
      me.share = me.game && me.game.swing !== null ? min(1, me.game.swing / x.long("Tennis_Swing")) : 0;
      const has = me.game && me.game.phase !== "ends"; me.racket.grip = clamp(me.racket.grip + (has ? 3.4 : -2.2) * dt, 0, 1);
      wall.v += (-210 * wall.push - 9 * wall.v) * dt; wall.push += wall.v * dt; if (abs(wall.push) + abs(wall.v) < 1e-4) wall.push = wall.v = 0;
    },
    /** What stands in the way: the net, the cloud, and the stand. */
    posts: [
      ...Array.from({ length: 13 }, (_, i) => ({ ...court.at(0, (i / 12 - 0.5) * 2 * COURT.wide), r: 0.1, top: COURT.net })), ...[-1, -0.5, 0, 0.5, 1].map((k) => ({ ...court.at(COURT.wall, k * 0.95), r: 0.42, top: COURT.high })),
      { ...court.at(...COURT.stand), r: 0.2, top: 0.6 },
    ],
  });
}
