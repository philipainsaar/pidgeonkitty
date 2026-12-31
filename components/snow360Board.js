/**
 * The snowboard in the snow meadow: the way to the slope. It stands in the snow before a little rainbow. Whoever takes it hops on, rides up the
 * small hill, through the rainbow and into the sky, and there the slope begins. Only numbers, a part of snow360Explorer.js; Snow360MeadowBoard.jsx draws it.
 *
 *   world.board    { x, z, turn }: where it stands, and which way it goes. The hill under it is a part of the ground (snow360Meadow.js)
 *   friend.board   { x, y, z, tilt, spin, on, flies, gone }: the middle of its underside; `tilt` = how far its nose points up (PI / 2: it stands);
 *                  `spin` around its own length: while it stands, its colourful underside shows; as it falls it whirls round;
 *                  `on` = 1 when somebody is on it; `flies`: it has left the snow; `gone`: high enough, now the slope may begin
 */
const { PI, sin, cos, min, max, hypot, atan, atan2 } = Math;
const smooth = (a, b, v) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const turnTo = (from, to) => atan2(sin(to - from), cos(to - from));

/** The board: how long it is, how deep it is stuck in the snow, how high paws stand on it, and how far back, so that they are in its middle. */
export const BOARD_SIZE = { long: 1.79, wide: 0.545, high: 0.184, stuck: 0.2, soles: 0.092, back: 0.12 };
/** The rainbow: how far before the board, how far its feet are from the middle, how wide those are, how high it is. */
export const BOW = { ahead: 1.75, side: 1.28, foot: 0.32, high: 2.9 };
/** Where a friend stands beside it, and from how far it can be taken. */
const BESIDE = 0.62, REACH = 1.8;
/** The ride: metres a second at its beginning, how much faster every second, at most; where it leaves the snow; how fast it goes up, and what pulls it down; when the slope begins. */
export const RIDE = { starts: 1.5, gains: 5, most: 7, leaps: 1.98, up: 3.5, pull: 1.5, shows: 0.72 };

export function createBoard(world, x) {
  const { s, things, ground } = x, spot = world.board;
  if (!spot) return { modes: {}, offers: () => [], act() {}, posts: [] };
  const f = { x: sin(spot.turn), z: cos(spot.turn) }, at = (ahead, side = 0) => ({ x: spot.x + f.x * ahead + f.z * side, z: spot.z + f.z * ahead - f.x * side });
  const low = ground(spot.x, spot.z), stands = low + BOARD_SIZE.long / 2 - BOARD_SIZE.stuck, sideways = spot.turn - PI / 2; // on a board one stands sideways
  const post = { x: spot.x, z: spot.z, r: 0.17, top: low + BOARD_SIZE.long - BOARD_SIZE.stuck }, feet = [-1, 1].map((side) => ({ ...at(BOW.ahead, side * BOW.side), r: BOW.foot, top: BOW.high }));
  const me = { turn: spot.turn, posts: [post, ...feet] };
  let from = null, ahead = 0, fast = 0, rise = 0, flown = 0;

  const rest = () => { Object.assign(me, { x: spot.x, y: stands, z: spot.z, tilt: PI / 2, spin: PI, on: 0, flies: false, gone: false }); Object.assign(post, { r: 0.17, top: low + BOARD_SIZE.long - BOARD_SIZE.stuck }); };
  /** The friend's place on the board, however that is tilted. */
  const seat = () => ({ x: me.x - f.x * sin(me.tilt) * BOARD_SIZE.soles + f.z * BOARD_SIZE.back, y: me.y + cos(me.tilt) * BOARD_SIZE.soles, z: me.z - f.z * sin(me.tilt) * BOARD_SIZE.soles - f.x * BOARD_SIZE.back });
  const starts = () => { from = { ...s.place, heading: s.heading }; ahead = 0.3; fast = RIDE.starts; rise = flown = 0; post.r = 0; post.top = -9; x.enter("mounts"); x.play("SnowboardRemount", { fade: 0.14, again: true, once: true }); x.tell("jump"); };

  Object.assign(me, {
    modes: {
      /** It falls over to the front, and the friend hops on. */
      mounts(dt) {
        const u = min(1, s.since / x.long("SnowboardRemount")), falls = smooth(0.05, 0.62, u) ** 1.4, goes = smooth(0.1, 0.8, u), to = at(ahead * falls), flat = at(ahead, BOARD_SIZE.back);
        Object.assign(me, { x: to.x, z: to.z, tilt: (PI / 2) * (1 - falls), spin: PI * (1 - smooth(0, 0.46, u)), on: goes }); me.y = ground(to.x, to.z) + 0.02 + sin(me.tilt) * (BOARD_SIZE.long / 2 - BOARD_SIZE.stuck * (1 - falls));
        const y = ground(flat.x, flat.z) + 0.02 + BOARD_SIZE.soles; s.heading = from.heading + turnTo(from.heading, sideways) * goes; s.speed = s.going = 0;
        s.place.x = from.x + (flat.x - from.x) * goes; s.place.z = from.z + (flat.z - from.z) * goes; s.place.y = from.y + (y - from.y) * goes + 0.3 * 4 * goes * (1 - goes); s.bank *= 1 - min(1, dt * 9); s.tip *= 1 - min(1, dt * 9);
        if (u < 1) return;
        x.tell("land"); x.enter("shreds"); x.play("SnowboardTuck", { fade: 0.16, once: false });
      },
      /** Up the little hill, through the rainbow, and off. Pressed once more it is there at once. */
      shreds(dt, want) {
        if (flown < 3) { fast = min(RIDE.most, fast + RIDE.gains * dt); ahead += fast * dt; }
        const { x: px, z: pz } = at(ahead), before = me.tilt; Object.assign(me, { x: px, z: pz, on: 1 });
        if (!me.flies) {
          const by = (far) => { const p = at(ahead + far); return ground(p.x, p.z); }; me.y = by(0) + 0.02; me.tilt = before + (atan((by(0.35) - by(-0.35)) / 0.7) - before) * min(1, dt * 14);
          // Round things that lie in the way roll off.
          for (const thing of things) if (thing.r && !thing.roll && hypot(thing.x - px, thing.z - pz) < thing.r + 0.7) { const a = atan2(thing.x - px, thing.z - pz), v = fast / (1 + (thing.weight ?? 1)); thing.roll = { x: sin(a) * v, z: cos(a) * v }; }
          if (ahead > RIDE.leaps) { me.flies = true; rise = RIDE.up; x.tell("fly"); x.play("SnowboardOllie", { fade: 0.08, again: true, once: true }); s.others?.cheers(spot, 16); }
        } else if (flown < 3) {
          rise -= RIDE.pull * dt; me.y += rise * dt; me.tilt = before + (0.75 * atan2(rise, fast) - before) * min(1, dt * 7); flown += dt;
          if (s.move.name === "SnowboardOllie" && flown > x.long("SnowboardOllie") * 0.92) x.play("SnowboardMethod", { fade: 0.2, once: true });
          if (flown > RIDE.shows) me.gone = true;
        }
        if (want.press) me.gone = true;
        s.heading = sideways; s.bank = me.tilt; s.tip = 0; s.speed = s.going = fast; Object.assign(s.place, seat());
      },
    },
    offers() {
      if (s.mode !== "ground" || s.carries || Math.abs(s.place.y - low) > 0.5) return [];
      const far = hypot(s.place.x - spot.x, s.place.z - spot.z);
      return far < REACH ? [[0.25 * far, { kind: "shred", label: "Ride the snowboard" }]] : [];
    },
    act({ kind }) {
      if (kind !== "shred") return;
      // To the side of it that is nearer; if something is in the way, it hops on from where it is.
      const side = (s.place.x - spot.x) * f.z - (s.place.z - spot.z) * f.x < 0 ? -1 : 1, to = at(-0.1, side * BESIDE); let time = 0;
      x.errand([(dt) => {
        const dx = to.x - s.place.x, dz = to.z - s.place.z, far = hypot(dx, dz); if (far > REACH + 1.5) { x.errand([]); return false; } if (far < 0.06 || (time += dt) > 1.8) return true;
        const off = x.face(atan2(dx, dz), dt * 9), by = off > 0.9 ? 0 : min(far, dt * 1.9); x.go(sin(s.heading) * by, cos(s.heading) * by); x.feet(by / dt, "Trot"); return false;
      }, (dt) => { x.feet(0, "Walk"); return x.face(spot.turn, dt * 9) < 0.05 || (time += dt) > 2.4; }, () => { x.errand([]); starts(); return false; }]);
    },
  });
  rest(); return me;
}
